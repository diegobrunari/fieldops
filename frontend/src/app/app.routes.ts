import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';
import { ShellComponent } from './layout/shell.component';

/**
 * Todas as telas são lazy-loaded (loadComponent): o bundle inicial carrega só
 * login + casca, e cada área baixa seu código quando é aberta.
 */
export const routes: Routes = [
  {
    path: 'login',
    canMatch: [guestGuard],
    title: 'Entrar · FieldOps',
    loadComponent: () => import('./features/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canMatch: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      {
        path: 'painel',
        canMatch: [roleGuard('ADMIN', 'MANAGER')],
        title: 'Painel · FieldOps',
        loadComponent: () =>
          import('./features/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'ordens',
        canMatch: [roleGuard('ADMIN', 'MANAGER')],
        title: 'Ordens de serviço · FieldOps',
        loadComponent: () =>
          import('./features/service-orders.component').then((m) => m.ServiceOrdersComponent),
      },
      {
        path: 'ordens/:id',
        title: 'Ordem de serviço · FieldOps',
        loadComponent: () =>
          import('./features/service-order-detail.component').then(
            (m) => m.ServiceOrderDetailComponent,
          ),
      },
      {
        path: 'colaboradores',
        canMatch: [roleGuard('ADMIN', 'MANAGER')],
        title: 'Colaboradores · FieldOps',
        loadComponent: () =>
          import('./features/collaborators.component').then((m) => m.CollaboratorsComponent),
      },
      {
        path: 'clientes',
        canMatch: [roleGuard('ADMIN', 'MANAGER')],
        title: 'Clientes · FieldOps',
        loadComponent: () =>
          import('./features/customers.component').then((m) => m.CustomersComponent),
      },
      {
        path: 'minhas-ordens',
        canMatch: [roleGuard('TECHNICIAN')],
        title: 'Minha agenda · FieldOps',
        loadComponent: () =>
          import('./features/my-orders.component').then((m) => m.MyOrdersComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
