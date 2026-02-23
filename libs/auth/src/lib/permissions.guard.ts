import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission, Role } from '@kwells/data';
import { REQUIRED_PERMISSIONS_KEY } from './require-permissions.decorator';
import { ROLE_PERMISSIONS } from './permissions.map';

type JwtUser = {
  sub: string;
  email: string;
  role: Role;
  orgId: string;
};

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<Permission[]>(REQUIRED_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (required.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user = req.user as JwtUser | undefined;
    if (!user) throw new ForbiddenException('Missing user context');

    const allowed = ROLE_PERMISSIONS[user.role] ?? new Set<Permission>();
    const ok = required.every((p) => allowed.has(p));
    if (!ok) throw new ForbiddenException('Insufficient permissions');

    return true;
  }
}