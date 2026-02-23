import { Body, Controller, Delete, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { CreateTaskDto, Permission, UpdateTaskDto } from '@kwells/data';
import { PermissionsGuard, RequirePermissions } from '@kwells/auth';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TasksService } from './tasks.service';

@Controller('tasks')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post()
  @RequirePermissions(Permission.TASK_CREATE)
  create(@Req() req: any, @Body() dto: CreateTaskDto) {
    return this.tasks.create(req.user, dto);
  }

  @Get()
  @RequirePermissions(Permission.TASK_READ)
  list(@Req() req: any) {
    return this.tasks.list(req.user);
  }

  @Put(':id')
  @RequirePermissions(Permission.TASK_UPDATE)
  update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.tasks.update(req.user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.TASK_DELETE)
  async remove(@Req() req: any, @Param('id') id: string) {
    await this.tasks.remove(req.user, id);
    return { ok: true };
  }
}