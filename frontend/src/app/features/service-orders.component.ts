import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CollaboratorsApi, CustomersApi, ServiceOrdersApi } from '../core/api.services';
import { Collaborator, Customer, OrderStatus, Page, ServiceOrder } from '../core/models';
import {
  ALL_STATUSES,
  PRIORITIES,
  PRIORITY_LABEL,
  PriorityFlag,
  STATUS_LABEL,
  StatusBadge,
  toLocalInput,
} from '../shared/ui';

@Component({
  selector: 'app-service-orders',
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatPaginatorModule,
    StatusBadge,
    PriorityFlag,
  ],
  template: `
    <header class="page-head">
      <h1>Ordens de serviço</h1>
      <button mat-flat-button type="button" (click)="openCreate()">
        <mat-icon>add</mat-icon>Nova ordem
      </button>
    </header>

    <form class="filters" [formGroup]="filters" (ngSubmit)="search(0)">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Buscar por título, cliente ou número</mat-label>
        <input matInput formControlName="search" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Status</mat-label>
        <mat-select formControlName="status" multiple>
          @for (s of statuses; track s) {
            <mat-option [value]="s">{{ statusLabel[s] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Colaborador</mat-label>
        <mat-select formControlName="collaboratorId">
          <mat-option value="">Todos</mat-option>
          @for (c of collaborators(); track c.id) {
            <mat-option [value]="c.id">{{ c.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <button mat-stroked-button type="submit">Filtrar</button>
    </form>

    <div class="table-scroll">
      <table class="plain rows">
        <thead>
          <tr>
            <th>Nº</th>
            <th>Ordem</th>
            <th>Cliente</th>
            <th>Colaborador</th>
            <th>Agendada para</th>
            <th>Prioridade</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          @for (o of page()?.items ?? []; track o.id) {
            <tr (click)="open(o)" tabindex="0" (keydown.enter)="open(o)">
              <td class="code">
                <a [routerLink]="['/ordens', o.id]">{{ o.code }}</a>
              </td>
              <td>{{ o.title }}</td>
              <td>{{ o.customer.name }}</td>
              <td>{{ o.collaborator?.name ?? 'Não atribuída' }}</td>
              <td>{{ (o.scheduledFor | date: 'dd/MM/yyyy HH:mm') ?? '—' }}</td>
              <td><app-priority-flag [priority]="o.priority" /></td>
              <td><app-status-badge [status]="o.status" /></td>
            </tr>
          } @empty {
            <tr>
              <td colspan="7" class="empty">Nenhuma ordem encontrada com esses filtros.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <mat-paginator
      [length]="page()?.total ?? 0"
      [pageSize]="pageSize"
      [pageIndex]="pageIndex()"
      [pageSizeOptions]="[10, 20, 50]"
      (page)="onPage($event)"
    />
  `,
  styles: `
    .filters {
      display: grid;
      grid-template-columns: 2fr 1.2fr 1.2fr auto;
      gap: 12px;
      align-items: center;
      margin-bottom: 16px;
    }
    @media (max-width: 900px) {
      .filters {
        grid-template-columns: 1fr;
      }
    }
    .code {
      font: 600 15px var(--fo-condensed);
      white-space: nowrap;
    }
  `,
})
export class ServiceOrdersComponent implements OnInit {
  private readonly api = inject(ServiceOrdersApi);
  private readonly collaboratorsApi = inject(CollaboratorsApi);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly statuses = ALL_STATUSES;
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly page = signal<Page<ServiceOrder> | null>(null);
  protected readonly collaborators = signal<Collaborator[]>([]);
  protected readonly pageIndex = signal(0);
  protected pageSize = 20;
  protected readonly filters = inject(NonNullableFormBuilder).group({
    search: [''],
    status: [[] as OrderStatus[]],
    collaboratorId: [''],
  });

  ngOnInit() {
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status) this.filters.patchValue({ status: [status as OrderStatus] });
    this.collaboratorsApi
      .list({ pageSize: 100, active: true })
      .subscribe((p) => this.collaborators.set(p.items));
    this.search(0);
  }

  search(pageIndex = this.pageIndex()) {
    this.pageIndex.set(pageIndex);
    const f = this.filters.getRawValue();
    this.api
      .list({
        page: pageIndex + 1,
        pageSize: this.pageSize,
        search: f.search,
        status: f.status,
        collaboratorId: f.collaboratorId || undefined,
      })
      .subscribe((p) => this.page.set(p));
  }

  onPage(e: PageEvent) {
    this.pageSize = e.pageSize;
    this.search(e.pageIndex);
  }

  open(o: ServiceOrder) {
    void this.router.navigate(['/ordens', o.id]);
  }

  openCreate() {
    this.dialog
      .open(ServiceOrderFormDialog, { width: '640px', maxWidth: '96vw' })
      .afterClosed()
      .subscribe(
        (created?: ServiceOrder) => created && this.router.navigate(['/ordens', created.id]),
      );
  }
}

@Component({
  selector: 'app-service-order-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Nova ordem de serviço</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="form-grid">
        <mat-form-field appearance="outline" class="span">
          <mat-label>O que precisa ser feito</mat-label>
          <input
            matInput
            formControlName="title"
            placeholder="Ex.: Manutenção preventiva do ar-condicionado"
          />
        </mat-form-field>
        <mat-form-field appearance="outline" class="span">
          <mat-label>Cliente</mat-label>
          <mat-select formControlName="customerId">
            @for (c of customers(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }} — {{ c.address.city }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Prioridade</mat-label>
          <mat-select formControlName="priority">
            @for (p of priorities; track p) {
              <mat-option [value]="p">{{ priorityLabel[p] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Duração estimada (min)</mat-label>
          <input matInput type="number" formControlName="estimatedMinutes" min="5" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Colaborador (opcional)</mat-label>
          <mat-select formControlName="collaboratorId">
            <mat-option value="">Atribuir depois</mat-option>
            @for (c of collaborators(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Data e hora da visita</mat-label>
          <input matInput type="datetime-local" formControlName="scheduledFor" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="span">
          <mat-label>Detalhes para o técnico</mat-label>
          <textarea matInput rows="3" formControlName="description"></textarea>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Descartar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          Criar ordem
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class ServiceOrderFormDialog {
  private readonly api = inject(ServiceOrdersApi);
  private readonly ref = inject(MatDialogRef<ServiceOrderFormDialog>);
  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabel = PRIORITY_LABEL;
  protected readonly customers = signal<Customer[]>([]);
  protected readonly collaborators = signal<Collaborator[]>([]);
  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    customerId: ['', Validators.required],
    priority: ['MEDIUM' as const, Validators.required],
    estimatedMinutes: [60, [Validators.required, Validators.min(5)]],
    collaboratorId: [''],
    scheduledFor: [toLocalInput(null)],
    description: [''],
  });

  constructor() {
    forkJoin({
      cu: inject(CustomersApi).list({ pageSize: 100, active: true }),
      co: inject(CollaboratorsApi).list({ pageSize: 100, active: true }),
    }).subscribe(({ cu, co }) => {
      this.customers.set(cu.items);
      this.collaborators.set(co.items);
    });
  }

  save() {
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.api
      .create({
        title: v.title,
        customerId: v.customerId,
        priority: v.priority,
        estimatedMinutes: Number(v.estimatedMinutes),
        description: v.description || undefined,
        ...(v.collaboratorId
          ? {
              collaboratorId: v.collaboratorId,
              scheduledFor: new Date(v.scheduledFor).toISOString(),
            }
          : {}),
      })
      .subscribe({ next: (o) => this.ref.close(o), error: () => this.saving.set(false) });
  }
}
