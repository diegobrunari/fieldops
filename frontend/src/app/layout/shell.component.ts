import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { UserRole } from '../core/models';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  roles: UserRole[];
}

const NAV: NavItem[] = [
  { path: '/painel', label: 'Painel', icon: 'map', roles: ['ADMIN', 'MANAGER'] },
  { path: '/ordens', label: 'Ordens de serviço', icon: 'assignment', roles: ['ADMIN', 'MANAGER'] },
  {
    path: '/colaboradores',
    label: 'Colaboradores',
    icon: 'engineering',
    roles: ['ADMIN', 'MANAGER'],
  },
  { path: '/clientes', label: 'Clientes', icon: 'storefront', roles: ['ADMIN', 'MANAGER'] },
  { path: '/minhas-ordens', label: 'Minha agenda', icon: 'event_note', roles: ['TECHNICIAN'] },
];

const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  MANAGER: 'Gestor',
  TECHNICIAN: 'Técnico de campo',
};

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
  ],
  template: `
    <mat-sidenav-container class="shell">
      <mat-sidenav
        class="rail"
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="!isMobile()"
        #drawer
      >
        <div class="brand">
          <span class="brand-mark" aria-hidden="true"></span>
          <span class="brand-name">FieldOps</span>
        </div>
        <nav aria-label="Navegação principal">
          @for (item of nav(); track item.path) {
            <a
              class="nav-link"
              [routerLink]="item.path"
              routerLinkActive="active"
              (click)="isMobile() && drawer.close()"
            >
              <mat-icon aria-hidden="true">{{ item.icon }}</mat-icon>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>
        <div class="who">
          <strong>{{ auth.user()?.name }}</strong>
          <span>{{ roleLabel() }}</span>
          <button mat-stroked-button type="button" (click)="auth.logout()">Sair</button>
        </div>
      </mat-sidenav>

      <mat-sidenav-content>
        @if (isMobile()) {
          <mat-toolbar class="topbar">
            <button mat-icon-button type="button" (click)="drawer.toggle()" aria-label="Abrir menu">
              <mat-icon>menu</mat-icon>
            </button>
            <span>FieldOps</span>
          </mat-toolbar>
        }
        <main class="content">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    .shell {
      height: 100vh;
    }
    .rail {
      width: 248px;
      background: var(--fo-asphalt);
      color: #dfe6ea;
      border-right: 0;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 22px 20px 26px;
    }
    .brand-mark {
      width: 14px;
      height: 28px;
      background: repeating-linear-gradient(180deg, var(--fo-amber) 0 6px, transparent 6px 10px);
    }
    .brand-name {
      font: 600 26px/1 var(--fo-condensed);
      color: #fff;
    }
    nav {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 0 10px;
    }
    .nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      color: inherit;
      text-decoration: none;
      border-left: 3px solid transparent;
      font-weight: 500;
    }
    .nav-link:hover {
      background: rgba(255, 255, 255, 0.06);
    }
    .nav-link.active {
      border-left-color: var(--fo-amber);
      background: rgba(242, 169, 0, 0.12);
      color: #fff;
    }
    .nav-link:focus-visible {
      outline: 2px solid var(--fo-amber);
      outline-offset: -2px;
    }
    .who {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 18px 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }
    .who span {
      font-size: 13px;
      opacity: 0.7;
      margin-bottom: 10px;
    }
    .who button {
      color: #dfe6ea;
      border-color: rgba(255, 255, 255, 0.3);
    }
    .topbar {
      background: var(--fo-asphalt);
      color: #fff;
      position: sticky;
      top: 0;
      z-index: 2;
    }
    .content {
      padding: 28px 32px 48px;
      max-width: 1360px;
    }
    @media (max-width: 720px) {
      .content {
        padding: 16px;
      }
    }
  `,
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 900px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  protected readonly nav = computed(() =>
    NAV.filter((i) => i.roles.includes(this.auth.user()?.role ?? 'TECHNICIAN')),
  );
  protected readonly roleLabel = computed(() => ROLE_LABEL[this.auth.user()?.role ?? 'TECHNICIAN']);
}
