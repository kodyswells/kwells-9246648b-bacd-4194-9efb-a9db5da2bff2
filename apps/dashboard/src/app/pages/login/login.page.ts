import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  standalone: true,
  selector: 'app-login-page',
  imports: [CommonModule, FormsModule],
  templateUrl: './login.page.html',
})
export class LoginPage {
  protected readonly email = signal('owner@example.com');
  protected readonly password = signal('Password123!');
  protected readonly error = signal<string | null>(null);
  protected readonly isSubmitting = signal(false);

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  async submit(): Promise<void> {
    this.error.set(null);
    this.isSubmitting.set(true);

    try {
      await this.auth.login(this.email(), this.password());
      await this.router.navigateByUrl('/tasks');
    } catch {
      this.error.set('Login failed. Check email/password and try again.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}