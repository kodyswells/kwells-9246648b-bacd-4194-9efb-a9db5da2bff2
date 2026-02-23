import { TaskStatus } from '@kwells/data';

export type TaskCategory = 'Work' | 'Personal' | string;

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  status: TaskStatus;
  position: number;
  organizationId: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  accessToken: string;
}