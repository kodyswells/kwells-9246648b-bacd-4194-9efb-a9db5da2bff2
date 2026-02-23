import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CreateTaskDto, UpdateTaskDto } from '@kwells/data';
import { Task } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class TasksService {
  constructor(private readonly http: HttpClient) {}

  list(): Promise<Task[]> {
    return firstValueFrom(this.http.get<Task[]>('/api/tasks'));
  }

  create(dto: CreateTaskDto): Promise<Task> {
    return firstValueFrom(this.http.post<Task>('/api/tasks', dto));
  }

  update(id: string, dto: UpdateTaskDto): Promise<Task> {
    return firstValueFrom(this.http.put<Task>(`/api/tasks/${id}`, dto));
  }

  async remove(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/tasks/${id}`));
  }
}