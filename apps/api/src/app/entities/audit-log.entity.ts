import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export type AuditResult = 'success' | 'denied' | 'error';

@Entity('audit_logs')
@Index(['actorOrgId', 'createdAt'])
@Index(['action', 'createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @Column()
  actorUserId!: string;

  @Column()
  actorOrgId!: string;

  // Keep as string so you don't fight enum compatibility across SQLite/Postgres
  @Column()
  actorRole!: string;

  // Ex: TASK_CREATE, TASK_UPDATE, TASK_DELETE, AUDIT_READ
  @Column()
  action!: string;

  // Ex: "task"
  @Column()
  resourceType!: string;

  // Ex: taskId, can be null for list endpoints
  @Column({ nullable: true })
  resourceId?: string | null;

  @Column()
  result!: AuditResult;

  // SQLite compatible; for Postgres you'd typically use jsonb, but this is fine for the assessment
  @Column({ type: 'simple-json', nullable: true })
  metadata?: Record<string, any> | null;
}