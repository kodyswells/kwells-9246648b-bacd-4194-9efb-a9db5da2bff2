import { TaskStatus } from '../task-status';

export class CreateTaskDto {
  title!: string;
  description?: string | null;
  category?: string | null;
  status?: TaskStatus;
  position?: number;
}