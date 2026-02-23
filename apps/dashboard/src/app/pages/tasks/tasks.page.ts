import { CommonModule } from '@angular/common';
import { Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import { TaskStatus, UpdateTaskDto } from '@kwells/data';

import { AuthService } from '../../core/auth/auth.service';
import { TasksService } from '../../core/tasks/tasks.service';
import { Task } from '../../shared/models';

@Component({
  standalone: true,
  selector: 'app-tasks-page',
  imports: [CommonModule, FormsModule, DragDropModule],
  templateUrl: './tasks.page.html',
})
export class TasksPage {
  protected readonly isLoading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly tasks = signal<Task[]>([]);

  protected readonly q = signal('');
  protected readonly category = signal<string>('');
  protected readonly status = signal<string>('');
  protected readonly sort = signal<'position' | 'createdAt' | 'title'>('position');

  protected readonly newTitle = signal('');
  protected readonly newDescription = signal('');
  protected readonly newCategory = signal<'Work' | 'Personal'>('Work');

  protected readonly TaskStatus = TaskStatus;

  // UI toggles
  protected readonly view = signal<'list' | 'board'>('list');
  protected readonly theme = signal<'light' | 'dark'>(this.loadTheme());

  protected readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    const cat = this.category();
    const st = this.status();
    const sort = this.sort();

    let list = this.tasks().slice();

    if (q) {
      list = list.filter((t) => {
        const hay = `${t.title} ${t.description ?? ''} ${t.category ?? ''}`.toLowerCase();
        return hay.includes(q);
      });
    }

    if (cat) list = list.filter((t) => (t.category ?? '') === cat);
    if (st) list = list.filter((t) => t.status === st);

    if (sort === 'position') list.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    else if (sort === 'createdAt') list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    else list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  });

  protected readonly categories = computed(() => {
    const set = new Set<string>();
    for (const t of this.tasks()) if (t.category) set.add(t.category);
    return Array.from(set).sort();
  });

  // Board lists use filtered() so board respects filters/search.
  protected readonly todoList = computed(() =>
    this.filtered()
      .filter((t) => t.status === TaskStatus.TODO)
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  );

  protected readonly inProgressList = computed(() =>
    this.filtered()
      .filter((t) => t.status === TaskStatus.IN_PROGRESS)
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  );

  protected readonly doneList = computed(() =>
    this.filtered()
      .filter((t) => t.status === TaskStatus.DONE)
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  );

  constructor(
    private readonly tasksApi: TasksService,
    private readonly auth: AuthService
  ) {
    this.applyThemeClass(this.theme());
    void this.load();

    // Keep this if you want reactive hooks, otherwise it can be removed.
    effect(() => {
      this.tasks();
    });
  }

  // Theme
  toggleTheme(): void {
    const next = this.theme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  }

  setTheme(next: 'light' | 'dark'): void {
    this.theme.set(next);
    localStorage.setItem('theme', next);
    this.applyThemeClass(next);
  }

  private loadTheme(): 'light' | 'dark' {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;

    // Default to system preference.
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    return prefersDark ? 'dark' : 'light';
  }

  private applyThemeClass(theme: 'light' | 'dark'): void {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }

  // View
  toggleView(): void {
    this.view.set(this.view() === 'list' ? 'board' : 'list');
  }

  // Data
  async load(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      this.tasks.set(await this.tasksApi.list());
    } catch {
      this.error.set('Failed to load tasks. Are you logged in?');
    } finally {
      this.isLoading.set(false);
    }
  }

  async create(): Promise<void> {
    const title = this.newTitle().trim();
    if (!title) return;

    try {
      const created = await this.tasksApi.create({
        title,
        description: this.newDescription().trim() || null,
        category: this.newCategory(),
        status: TaskStatus.TODO,
        position: this.nextPositionForStatus(TaskStatus.TODO),
      });

      this.tasks.set([created, ...this.tasks()]);
      this.newTitle.set('');
      this.newDescription.set('');
    } catch {
      this.error.set('Failed to create task.');
    }
  }

  async updateTask(task: Task, patch: UpdateTaskDto): Promise<void> {
    try {
      const updated = await this.tasksApi.update(task.id, patch);
      this.tasks.set(this.tasks().map((t) => (t.id === task.id ? updated : t)));
    } catch {
      this.error.set('Failed to update task.');
    }
  }

  async deleteTask(task: Task): Promise<void> {
    try {
      await this.tasksApi.remove(task.id);
      this.tasks.set(this.tasks().filter((t) => t.id !== task.id));
    } catch {
      this.error.set('Failed to delete task.');
    }
  }

  // List reordering (existing)
  async onDrop(ev: CdkDragDrop<Task[]>): Promise<void> {
    const sorted = this.tasks().slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    moveItemInArray(sorted, ev.previousIndex, ev.currentIndex);

    const next = sorted.map((t, idx) => ({ ...t, position: idx }));
    this.tasks.set(next);

    await Promise.all(
      next.map((t) =>
        this.tasksApi
          .update(t.id, { position: t.position })
          .then(() => void 0)
          .catch(() => void 0)
      )
    );
  }

  // Board drag and drop
  async onBoardDrop(targetStatus: TaskStatus, ev: CdkDragDrop<Task[]>): Promise<void> {
    // The CDK provides array references through cdkDropListData.
    const prev = ev.previousContainer.data.slice();
    const curr = ev.container.data.slice();

    if (ev.previousContainer === ev.container) {
      moveItemInArray(curr, ev.previousIndex, ev.currentIndex);
      await this.applyBoardOrdering({
        [targetStatus]: curr,
      });
      return;
    }

    // Move across columns.
    transferArrayItem(prev, curr, ev.previousIndex, ev.currentIndex);

    // Update moved task status to the target status.
    // curr[ev.currentIndex] is the moved task after transfer.
    const moved = curr[ev.currentIndex];
    const movedWithStatus: Task = { ...moved, status: targetStatus };

    // Replace in curr.
    curr[ev.currentIndex] = movedWithStatus;

    // Identify previous status by the container id.
    const prevStatus = this.statusFromDropListId(ev.previousContainer.id);

    const changes: Partial<Record<TaskStatus, Task[]>> = {
      [targetStatus]: curr,
    };

    if (prevStatus) {
      changes[prevStatus] = prev;
    }

    await this.applyBoardOrdering(changes);
  }

  private statusFromDropListId(id: string): TaskStatus | null {
    if (id === 'todoList') return TaskStatus.TODO;
    if (id === 'inProgressList') return TaskStatus.IN_PROGRESS;
    if (id === 'doneList') return TaskStatus.DONE;
    return null;
  }

  /**
   * Recalculate sequential positions within each provided status list,
   * update the tasks() signal, then persist status/position deltas.
   */
  private async applyBoardOrdering(changedLists: Partial<Record<TaskStatus, Task[]>>): Promise<void> {
    const current = this.tasks();
    const map = new Map<string, Task>(current.map((t) => [t.id, t]));

    const changedTasks: Task[] = [];

    for (const [statusKey, list] of Object.entries(changedLists)) {
      const status = statusKey as TaskStatus;
      for (let i = 0; i < (list?.length ?? 0); i++) {
        const t = list[i];
        const prev = map.get(t.id);
        if (!prev) continue;

        const next: Task = {
          ...prev,
          status,
          position: i,
        };

        // Track changes only if something actually changed.
        if (prev.status !== next.status || (prev.position ?? 0) !== (next.position ?? 0)) {
          map.set(next.id, next);
          changedTasks.push(next);
        }
      }
    }

    // Update local state first for snappy UI.
    this.tasks.set(Array.from(map.values()));

    // Persist changes. Failures are swallowed, but UI remains updated.
    await Promise.all(
      changedTasks.map((t) =>
        this.tasksApi
          .update(t.id, { status: t.status, position: t.position })
          .then(() => void 0)
          .catch(() => void 0)
      )
    );
  }

  logout(): void {
    this.auth.logout();
  }

  private nextPositionForStatus(status: TaskStatus): number {
    const max = this.tasks()
      .filter((t) => t.status === status)
      .reduce((m, t) => Math.max(m, t.position ?? 0), 0);

    return max + 1;
  }
}