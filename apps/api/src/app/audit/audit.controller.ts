import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditLog } from '../entities/audit-log.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '@kwells/auth';
import { Permission } from '@kwells/data';

@Controller('audit-log')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AuditController {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  @Get()
  @RequirePermissions(Permission.AUDIT_READ)
  async list(@Query('limit') limit?: string) {
    const take = Math.min(parseInt(limit ?? '200', 10) || 200, 500);

    return this.auditRepo.find({
      order: { createdAt: 'DESC' },
      take,
    });
  }
}