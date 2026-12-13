import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <div class="login">
      <section class="pitch" aria-hidden="true">
        <span class="lane"></span>
        <p class="pitch-title">Cada visita no lugar certo, na hora certa.</p>
        <p class="pitch-sub">
          Distribua ordens de serviço, acompanhe a equipe no mapa e registre cada atendimento com
          check-in georreferenciado.
        </p>
      </section>

      <form class="panel" [formGroup]="form" (ngSubmit)="submit()">
        <h1>Entrar no FieldOps</h1>
        <mat-form-field appearance="outline">
          <mat-label>E-mail</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="username" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Senha</mat-label>
          <input
            matInput
            type="password"
            formControlName="password"
            autocomplete="current-password"
          />
        </mat-form-field>
        <button mat-flat-button type="submit" [disabled]="form.invalid || loading()">
          {{ loading() ? 'Entrando…' : 'Entrar' }}
        </button>

        <details class="demo">
          <summary>Contas de demonstração</summary>
          <ul>
            <li>
              <button type="button" (click)="fill('admin@fieldops.local', 'Admin@123')">
                Administrador
              </button>
            </li>
            <li>
              <button type="button" (click)="fill('gestor@fieldops.local', 'Gestor@123')">
                Gestora
              </button>
            </li>
            <li>
              <button type="button" (click)="fill('carlos@fieldops.local', 'Tecnico@123')">
                Técnico (Carlos)
              </button>
            </li>
          </ul>
        </details>
      </form>
    </div>
  `,
  styles: `
    .login {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 1.1fr 1fr;
    }
    .pitch {
      background: var(--fo-asphalt);
      color: #e8eef1;
      padding: 64px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      position: relative;
      overflow: hidden;
    }
    .lane {
      position: absolute;
      left: 64px;
      top: 0;
      bottom: 0;
      width: 6px;
      background: repeating-linear-gradient(180deg, var(--fo-amber) 0 40px, transparent 40px 70px);
    }
    .pitch-title {
      font: 600 clamp(36px, 4.4vw, 60px)/1.02 var(--fo-condensed);
      margin: 0 0 16px 32px;
      max-width: 14ch;
      color: #fff;
    }
    .pitch-sub {
      margin: 0 0 0 32px;
      max-width: 44ch;
      font-size: 16px;
      line-height: 1.55;
      opacity: 0.8;
    }
    .panel {
      align-self: center;
      justify-self: center;
      width: min(380px, 100% - 32px);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    h1 {
      font: 600 32px/1.1 var(--fo-condensed);
      margin: 0 0 20px;
    }
    button[type='submit'] {
      height: 48px;
      margin-top: 4px;
    }
    .demo {
      margin-top: 24px;
      font-size: 14px;
      color: var(--fo-muted);
    }
    .demo ul {
      list-style: none;
      padding: 0;
      margin: 8px 0 0;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .demo li button {
      border: 1px solid var(--fo-line);
      background: #fff;
      padding: 6px 10px;
      cursor: pointer;
      font: inherit;
    }
    .demo li button:hover {
      border-color: var(--fo-teal);
    }
    @media (max-width: 860px) {
      .login {
        grid-template-columns: 1fr;
      }
      .pitch {
        display: none;
      }
    }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly loading = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  fill(email: string, password: string) {
    this.form.setValue({ email, password });
  }

  async submit() {
    if (this.form.invalid) return;
    this.loading.set(true);
    try {
      const { email, password } = this.form.getRawValue();
      await this.auth.login(email, password);
      await this.router.navigateByUrl(this.auth.homeRoute());
    } catch {
      // Mensagem já exibida pelo errorInterceptor.
    } finally {
      this.loading.set(false);
    }
  }
}
