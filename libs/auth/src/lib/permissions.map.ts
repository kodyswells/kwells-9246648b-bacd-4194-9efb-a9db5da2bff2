import { Permission, Role } from '@kwells/data';

export const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
  [Role.OWNER]: new Set([
    Permission.TASK_CREATE,
    Permission.TASK_READ,
    Permission.TASK_UPDATE,
    Permission.TASK_DELETE,
    Permission.AUDIT_READ,
  ]),
  [Role.ADMIN]: new Set([
    Permission.TASK_CREATE,
    Permission.TASK_READ,
    Permission.TASK_UPDATE,
    Permission.TASK_DELETE,
    Permission.AUDIT_READ,
  ]),
  [Role.VIEWER]: new Set([Permission.TASK_READ]),
};