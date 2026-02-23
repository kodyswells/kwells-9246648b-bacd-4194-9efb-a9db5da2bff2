# Secure Task Management System (NX Monorepo)

This repository implements the Secure Task Management System from the Revised Full Stack Assessment.

It is an NX monorepo with:

- NestJS + TypeORM + SQLite backend
- Angular + TailwindCSS frontend
- JWT authentication
- Role-Based Access Control (RBAC)
- Organization-level scoping (2-level hierarchy)
- Audit logging
- Automated Jest test coverage (auth, RBAC, org scope, endpoints)

---

# Monorepo Layout

```
apps/
  api/        NestJS backend (TypeORM + SQLite, JWT auth, RBAC, audit log)
  dashboard/  Angular frontend (TailwindCSS, login, task UI w/ drag-and-drop)

libs/
  data/       Shared enums + DTOs (Role, Permission, TaskStatus)
  auth/       Reusable RBAC decorators + guards (RequirePermissions + PermissionsGuard)
```

Why NX:
- Shared RBAC and DTO logic across backend and frontend
- Clear separation of apps and libraries
- Independent build/test targets

---

# Quick Start

## Prerequisites
- Node.js 18+
- npm

## Install
```bash
npm install
```

## Run Backend
```bash
npx nx serve api
```

API Base URL:
http://localhost:3000/api

## Run Frontend
```bash
npx nx serve dashboard
```

Dashboard URL:
http://localhost:4200

---

# Environment Configuration

apps/api/.env

```
JWT_SECRET=your-secret
JWT_EXPIRES_IN_SECONDS=3600
DB_PATH=./taskmgr.sqlite
```

Note:
- TypeORM synchronize: true is enabled for assessment convenience.
- Production systems should use migrations instead.

---

# Dev Seed Data

On API startup, the system seeds:

Organizations:
- ParentOrg
  - ChildOrg
- OtherOrg

Users (Password123!):
- owner@example.com (OWNER, ParentOrg)
- admin@example.com (ADMIN, ParentOrg)
- viewer@example.com (VIEWER, ParentOrg)
- childadmin@example.com (ADMIN, ChildOrg)
- otheradmin@example.com (ADMIN, OtherOrg)

---

# Data Model

## Entities

Organization
- id (uuid)
- name (unique)
- parentId (nullable)

User
- id (uuid)
- email (unique)
- passwordHash (bcrypt)
- role (OWNER | ADMIN | VIEWER)
- organizationId

Task
- id (uuid)
- title
- description
- category
- status (TODO | IN_PROGRESS | DONE)
- position
- organizationId
- createdByUserId
- createdAt
- updatedAt

AuditLog
- id (uuid)
- createdAt
- actorUserId
- actorOrgId
- actorRole
- action
- resourceType
- resourceId
- result
- metadata

---

# Access Control

## JWT Authentication
- All protected endpoints require Bearer token
- JwtAuthGuard validates token
- /auth/login issues signed JWT
- /auth/whoami returns validated claims

## Roles

OWNER
- Full task CRUD
- Audit read

ADMIN
- Full task CRUD
- Audit read

VIEWER
- Task read only

## Organization Scope

VIEWER:
- Can read only tasks in their own org

ADMIN / OWNER:
- Can read/write tasks in:
  - Their org
  - Direct child orgs (2-level hierarchy)

Cross-organization access is denied (403).

---

# API Endpoints

## Authentication

POST /auth/login
```
{ "email": "...", "password": "..." }
```

GET /auth/whoami

## Tasks

POST /tasks  
GET /tasks  
PUT /tasks/:id  
DELETE /tasks/:id  

## Audit

GET /audit-log?limit=200

- Limit capped at 500
- Only ADMIN and OWNER may access

---

# Testing

## Backend (Jest e2e)

Run:
```bash
npx nx test api-e2e
```

Coverage includes:

Authentication
- 401 without token
- 401 with malformed token
- Login success/failure
- whoami validation

RBAC
- VIEWER cannot create/update/delete
- VIEWER cannot read audit log
- ADMIN/OWNER allowed appropriately

Organization Scope
- Parent admin sees Parent + Child
- Parent admin cannot access OtherOrg
- Cross-org update/delete denied
- Org injection attempts do not bypass tenant boundaries

Audit Logging
- Task mutations create audit records
- Audit endpoint restricted to ADMIN/OWNER

## Frontend

```bash
npx nx test dashboard
```

---

# Gaps / Tradeoffs

- Role inheritance is implemented via role → permission mapping (not dynamic hierarchy)
- Permissions are enum-based, not database-driven
- Guard-level denials are not logged in audit log
- ValidationPipe not globally enforced
- synchronize: true used for assessment simplicity

---

# Production Hardening (Future Work)

- Replace synchronize with migrations
- Add ValidationPipe + class-validator
- Add denied-access audit logging
- Add refresh tokens
- Add login rate limiting
- Replace SQLite with Postgres
- Pagination + cursor-based queries for large datasets

---

# Conclusion

This implementation satisfies:

- JWT authentication requirement
- Secure RBAC enforcement
- 2-level org hierarchy
- Task CRUD endpoints
- Audit logging endpoint
- NX monorepo architecture
- Automated Jest test coverage for backend security behavior
