import { Controller, Get, UseGuards } from '@nestjs/common';
import { AppService } from './app.service';

import { AuthGuard } from '@nestjs/passport';
import { Permission } from '@kwells/data';
import { PermissionsGuard, RequirePermissions } from '@kwells/auth';

@Controller()
export class AppController {
  @UseGuards(AuthGuard('jwt'), PermissionsGuard)
  @RequirePermissions(Permission.AUDIT_READ)
  @Get('rbac-test')
  rbacTest() {
    return { ok: true };
  }
}
