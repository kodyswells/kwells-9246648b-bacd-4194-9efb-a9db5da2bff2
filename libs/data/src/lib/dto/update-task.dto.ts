import { TaskStatus } from '../task-status';

export class UpdateTaskDto {
  title?: string;
  description?: string | null;
  category?: string | null;
  status?: TaskStatus;
  position?: number;
}