import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { GraphqlClient } from './api.services';
import { LoginResponse, User, UserRole } from './models';

const STORAGE_KEY = 'fieldops.session';

interface Session {
  token: string;
  user: User;
}

/**
 * Estado de autenticação com signals. O token fica em localStorage para
 * sobreviver ao F5.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly gql = inject(GraphqlClient);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly isManager = computed(() => ['ADMIN', 'MANAGER'].includes(this.user()?.role ?? ''));

  async login(email: string, password: string): Promise<User> {
    const res = await firstValueFrom(
      this.gql.request<LoginResponse>(
        `mutation($input: LoginInput!) {
          login(input: $input) { accessToken user { id name email role active collaboratorId } }
        }`,
        { input: { email, password } },
      ),
    );
    const session = { token: res.accessToken, user: res.user };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
    return res.user;
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
    void this.router.navigate(['/login']);
  }

  hasRole(...roles: UserRole[]): boolean {
    const role = this.user()?.role;
    return !!role && roles.includes(role);
  }

  /** Página inicial depende do perfil: gestor vê o painel, técnico vê a agenda. */
  homeRoute(): string {
    return this.isManager() ? '/painel' : '/minhas-ordens';
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as Session;
      const payload = JSON.parse(atob(session.token.split('.')[1]));
      // Token expirado → descarta já no boot em vez de esperar um 401.
      return payload.exp * 1000 > Date.now() ? session : null;
    } catch {
      return null;
    }
  }
}
