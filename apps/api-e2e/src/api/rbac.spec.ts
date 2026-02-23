import axios, { AxiosError } from 'axios';

type LoginResponse = { accessToken: string };
type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

type Task = {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  status: TaskStatus;
  position: number;
  organizationId?: string; // depending on your API serializer
  createdByUserId?: string;
  createdAt?: string;
  updatedAt?: string;
};

function isAxiosError(e: unknown): e is AxiosError {
  return typeof e === 'object' && e !== null && (e as any).isAxiosError === true;
}

async function login(email: string, password: string): Promise<string> {
  const res = await axios.post<LoginResponse>('/api/auth/login', { email, password });
  expect(res.status).toBe(201); // Nest often returns 201 for POST
  expect(typeof res.data.accessToken).toBe('string');
  expect(res.data.accessToken.length).toBeGreaterThan(10);
  return res.data.accessToken;
}

function auth(token: string) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

async function expectStatus(p: Promise<any>, status: number) {
  try {
    await p;
    throw new Error(`Expected HTTP ${status} but request succeeded`);
  } catch (e) {
    if (!isAxiosError(e)) throw e;
    expect(e.response?.status).toBe(status);
  }
}

async function createTask(token: string, input: Partial<Task>) {
  const res = await axios.post<Task>(
    '/api/tasks',
    {
      title: input.title ?? 't',
      description: input.description ?? null,
      category: input.category ?? null,
      status: input.status ?? 'TODO',
      position: input.position ?? 0,
    },
    auth(token),
  );
  expect(res.status).toBe(201);
  expect(res.data).toBeTruthy();
  expect(typeof res.data.id).toBe('string');
  expect(res.data.title).toBeTruthy();
  return res.data;
}

describe('Backend requirements: JWT auth + RBAC + org scoping + endpoints', () => {
  describe('Authentication guard behavior (JWT required on endpoints)', () => {
    it('GET /tasks without token returns 401', async () => {
      await expectStatus(axios.get('/api/tasks'), 401);
    });

    it('GET /audit-log without token returns 401', async () => {
      await expectStatus(axios.get('/api/audit-log?limit=5'), 401);
    });

    it('Requests with malformed token return 401', async () => {
      await expectStatus(
        axios.get('/api/tasks', { headers: { Authorization: 'Bearer not-a-real-jwt' } }),
        401,
      );
    });

    it('Login with wrong password fails (401 or 403 depending on implementation)', async () => {
      // Many implementations return 401. Some return 403.
      try {
        await axios.post('/api/auth/login', { email: 'owner@example.com', password: 'wrong' });
        throw new Error('Expected login to fail');
      } catch (e) {
        if (!isAxiosError(e)) throw e;
        expect([401, 403]).toContain(e.response?.status);
      }
    });

    it('GET /auth/whoami works with valid token', async () => {
      const token = await login('owner@example.com', 'Password123!');
      const res = await axios.get('/api/auth/whoami', auth(token));
      expect(res.status).toBe(200);
      expect(res.data).toBeTruthy();
      // Do not overfit exact payload shape, but ensure key claims exist.
      expect(res.data.email).toBe('owner@example.com');
      expect(typeof res.data.role).toBe('string');
      expect(typeof res.data.orgId).toBe('string');
      expect(typeof res.data.sub).toBe('string');
    });
  });

  describe('RBAC: Viewer is read-only, cannot access audit log', () => {
    it('VIEWER can read tasks, cannot create, cannot update, cannot delete, cannot read audit log', async () => {
      const viewerToken = await login('viewer@example.com', 'Password123!');

      // can read
      const listRes = await axios.get<Task[]>('/api/tasks', auth(viewerToken));
      expect(listRes.status).toBe(200);
      expect(Array.isArray(listRes.data)).toBe(true);

      // cannot create
      await expectStatus(
        axios.post('/api/tasks', { title: 'viewer should fail' }, auth(viewerToken)),
        403,
      );

      // create a task as admin to test viewer update/delete denial
      const adminToken = await login('admin@example.com', 'Password123!');
      const adminTask = await createTask(adminToken, { title: 'admin task for viewer denial' });

      // cannot update
      await expectStatus(
        axios.put(
          `/api/tasks/${adminTask.id}`,
          { title: 'viewer update should fail' },
          auth(viewerToken),
        ),
        403,
      );

      // cannot delete
      await expectStatus(axios.delete(`/api/tasks/${adminTask.id}`, auth(viewerToken)), 403);

      // cannot read audit log (Owner/Admin only)
      await expectStatus(axios.get('/api/audit-log?limit=10', auth(viewerToken)), 403);
    });
  });

  describe('Org scoping: 2-level hierarchy enforced on reads and writes', () => {
    it('ADMIN (ParentOrg) sees Parent + Child tasks, not Other; can update Child; cannot update/delete Other', async () => {
      const parentAdmin = await login('admin@example.com', 'Password123!');
      const childAdmin = await login('childadmin@example.com', 'Password123!');
      const otherAdmin = await login('otheradmin@example.com', 'Password123!');

      // Create one task per org
      const parentTask = await createTask(parentAdmin, { title: 'parent task', status: 'TODO', position: 0 });
      const childTask = await createTask(childAdmin, { title: 'child task', status: 'TODO', position: 0 });
      const otherTask = await createTask(otherAdmin, { title: 'other task', status: 'TODO', position: 0 });

      // Parent admin list includes parent + child but not other
      const listRes = await axios.get<Task[]>('/api/tasks', auth(parentAdmin));
      expect(listRes.status).toBe(200);

      const titles = listRes.data.map((t) => t.title);
      expect(titles).toContain('parent task');
      expect(titles).toContain('child task');
      expect(titles).not.toContain('other task');

      // Parent admin can update child task (2-level visibility)
      const upd = await axios.put<Task>(
        `/api/tasks/${childTask.id}`,
        { status: 'IN_PROGRESS', position: 5 },
        auth(parentAdmin),
      );
      expect(upd.status).toBe(200);
      expect(upd.data.status).toBe('IN_PROGRESS');
      expect(upd.data.position).toBe(5);

      // Parent admin cannot update other org task
      await expectStatus(
        axios.put(`/api/tasks/${otherTask.id}`, { title: 'should fail' }, auth(parentAdmin)),
        403,
      );

      // Parent admin cannot delete other org task
      await expectStatus(axios.delete(`/api/tasks/${otherTask.id}`, auth(parentAdmin)), 403);

      // Parent admin can delete parent org task
      const del = await axios.delete(`/api/tasks/${parentTask.id}`, auth(parentAdmin));
      expect([200, 204]).toContain(del.status);
    });

    it('Task creation is scoped to caller org (cannot create into another org even if you try)', async () => {
      const parentAdmin = await login('admin@example.com', 'Password123!');
      const otherAdmin = await login('otheradmin@example.com', 'Password123!');

      // If your API ignores client-provided orgId (best practice), this should still create
      // in the caller org, not the passed org. We just ensure it does not allow cross-tenant injection.
      const otherTask = await createTask(otherAdmin, { title: 'other org task for orgId injection test' });

      const res = await axios.post<Task>(
        '/api/tasks',
        {
          title: 'attempt injected orgId',
          // If your DTO does not allow orgId, Nest will ignore it.
          organizationId: (otherTask as any).organizationId ?? 'some-other-org-id',
          status: 'TODO',
          position: 0,
        } as any,
        auth(parentAdmin),
      );

      expect(res.status).toBe(201);
      // Ensure parent admin still cannot delete the other org task (scope enforced)
      await expectStatus(axios.delete(`/api/tasks/${otherTask.id}`, auth(parentAdmin)), 403);
    });
  });

  describe('Audit log endpoint is restricted and logs task mutations (basic audit)', () => {
    it('OWNER can read audit log; creating/updating/deleting tasks produces audit records', async () => {
      const ownerToken = await login('owner@example.com', 'Password123!');

      // Baseline audit count (do not assume schema, just list length)
      const before = await axios.get<any[]>('/api/audit-log?limit=200', auth(ownerToken));
      expect(before.status).toBe(200);
      expect(Array.isArray(before.data)).toBe(true);

      // Perform mutations
      const t = await createTask(ownerToken, { title: 'audit create', status: 'TODO', position: 0 });
      const u = await axios.put<Task>(`/api/tasks/${t.id}`, { title: 'audit update' }, auth(ownerToken));
      expect(u.status).toBe(200);

      const d = await axios.delete(`/api/tasks/${t.id}`, auth(ownerToken));
      expect([200, 204]).toContain(d.status);

      // Audit should have new rows. Some implementations log multiple rows per action.
      const after = await axios.get<any[]>('/api/audit-log?limit=200', auth(ownerToken));
      expect(after.status).toBe(200);
      expect(after.data.length).toBeGreaterThan(before.data.length);

      // Loose checks: ensure at least one record mentions "task" resourceType or TASK_* action.
      const serialized = JSON.stringify(after.data).toLowerCase();
      expect(serialized).toContain('task');
    });

    it('ADMIN can read audit log; VIEWER cannot', async () => {
      const adminToken = await login('admin@example.com', 'Password123!');
      const viewerToken = await login('viewer@example.com', 'Password123!');

      const adminRes = await axios.get('/api/audit-log?limit=10', auth(adminToken));
      expect(adminRes.status).toBe(200);

      await expectStatus(axios.get('/api/audit-log?limit=10', auth(viewerToken)), 403);
    });
  });
});