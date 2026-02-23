import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Role } from '@kwells/data';
import { CreateTaskDto, UpdateTaskDto } from '@kwells/data';

import { Task } from '../entities/task.entity';
import { Organization } from '../entities/organization.entity';

// TODO: create this entity + service in your project
// import { AuditLog } from '../entities/audit-log.entity';
import { AuditService } from '../audit/audit.service'; // adjust import path to your structure

type AuthUser = {
  sub: string;   // userId
  role: Role;
  orgId: string;
};

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly taskRepo: Repository<Task>,
    @InjectRepository(Organization) private readonly orgRepo: Repository<Organization>,
    private readonly auditService: AuditService, // <-- inject audit service
  ) {}

  /**
   * Returns the set of organization IDs the user is allowed to access.
   *
   * Viewer: only their org
   * Admin/Owner: their org + direct child orgs (2-level hierarchy per assessment)
   */
  private async getAccessibleOrgIds(user: AuthUser): Promise<string[]> {
    const ids = [user.orgId];

    // Only OWNER/ADMIN can see child organizations.
    const canSeeChildren = user.role === Role.OWNER || user.role === Role.ADMIN;
    if (!canSeeChildren) return ids;

    // 2-level hierarchy: fetch only direct children.
    const children = await this.orgRepo.find({
      where: { parentId: user.orgId },
      select: { id: true },
    });

    for (const c of children) ids.push(c.id);
    return ids;
  }

  /**
   * Creates a task in the user's organization.
   *
   * RBAC enforcement (create permission) should be done by controller guards.
   * This method assumes it is called only when user is authorized.
   */
  async create(user: AuthUser, dto: CreateTaskDto): Promise<Task> {
    const task = this.taskRepo.create({
      title: dto.title,
      description: dto.description ?? null,
      category: dto.category ?? null,
      status: dto.status ?? undefined,
      position: dto.position ?? 0,

      // Org scoping: tasks belong to the creator's org by default.
      organizationId: user.orgId,

      // Ownership marker: creator user id
      createdByUserId: user.sub,
    });

    const saved = await this.taskRepo.save(task);

    // Audit log: record successful create
    await this.auditService.log({
      ctx: { userId: user.sub, orgId: user.orgId, role: user.role },
      action: 'TASK_CREATE',
      resourceType: 'task',
      resourceId: saved.id,
      result: 'success',
      metadata: {
        title: saved.title,
        category: saved.category,
        status: saved.status,
      },
    });

    return saved;
  }

  /**
   * Lists tasks visible to the user within org scope.
   *
   * Viewer: tasks in their org
   * Admin/Owner: tasks in their org and direct child orgs
   */
  async list(user: AuthUser): Promise<Task[]> {
    const orgIds = await this.getAccessibleOrgIds(user);

    return await this.taskRepo.find({
      where: { organizationId: In(orgIds) },
      order: { position: 'ASC', createdAt: 'DESC' },
    });
  }

  /**
   * Updates a task if it is within the user's accessible organization scope.
   *
   * NOTE:
   * - Permission to update should be enforced by controller guards.
   * - This method still enforces org scoping to prevent cross-org updates.
   */
  async update(user: AuthUser, id: string, dto: UpdateTaskDto): Promise<Task> {
    const task = await this.taskRepo.findOne({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');

    // Enforce org scoping: user must have visibility into the task's org.
    const orgIds = await this.getAccessibleOrgIds(user);
    if (!orgIds.includes(task.organizationId)) {
      // Optionally also audit denied here (but guard-level denied logging is cleaner)
      throw new ForbiddenException('Not allowed');
    }

    // Apply partial updates only when fields are provided.
    if (dto.title !== undefined) task.title = dto.title;
    if (dto.description !== undefined) task.description = dto.description;
    if (dto.category !== undefined) task.category = dto.category;
    if (dto.status !== undefined) task.status = dto.status;
    if (dto.position !== undefined) task.position = dto.position;

    const saved = await this.taskRepo.save(task);

    // Audit log: record successful update
    await this.auditService.log({
      ctx: { userId: user.sub, orgId: user.orgId, role: user.role },
      action: 'TASK_UPDATE',
      resourceType: 'task',
      resourceId: saved.id,
      result: 'success',
      metadata: {
        updatedFields: Object.keys(dto).filter((k) => (dto as any)[k] !== undefined),
      },
    });

    return saved;
  }

  /**
   * Deletes a task if it is within the user's accessible organization scope.
   *
   * NOTE:
   * - Permission to delete should be enforced by controller guards.
   * - This method still enforces org scoping to prevent cross-org deletes.
   */
  async remove(user: AuthUser, id: string): Promise<void> {
    const task = await this.taskRepo.findOne({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');

    // Enforce org scoping
    const orgIds = await this.getAccessibleOrgIds(user);
    if (!orgIds.includes(task.organizationId)) {
      throw new ForbiddenException('Not allowed');
    }

    await this.taskRepo.delete({ id });

    // Audit log: record successful delete
    await this.auditService.log({
      ctx: { userId: user.sub, orgId: user.orgId, role: user.role },
      action: 'TASK_DELETE',
      resourceType: 'task',
      resourceId: id,
      result: 'success',
      metadata: {
        title: task.title,
        category: task.category,
      },
    });
  }
}