import { Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { CustomersApi } from '../core/api.services';
import { Customer, CustomerInput, Page } from '../core/models';

function formatDocument(d: string | null): string {
  if (!d) return '—';
  return d.length === 11
    ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    : d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

@Component({
  selector: 'app-customers',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  template: `
    <header class="page-head">
      <h1>Clientes</h1>
      <button mat-flat-button type="button" (click)="edit()">
        <mat-icon>add_business</mat-icon>Novo cliente
      </button>
    </header>
    <form class="filters" [formGroup]="filters" (ngSubmit)="load()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Buscar por nome, cidade ou CPF/CNPJ</mat-label>
        <input matInput formControlName="search" />
      </mat-form-field>
      <mat-slide-toggle formControlName="onlyActive" (change)="load()"
        >Somente ativos</mat-slide-toggle
      >
    </form>
    <div class="table-scroll">
      <table class="plain rows">
        <thead>
          <tr>
            <th>Cliente</th>
            <th>CPF/CNPJ</th>
            <th>Endereço</th>
            <th>Contato</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (c of page()?.items ?? []; track c.id) {
            <tr [class.inactive]="!c.active">
              <td>
                <strong>{{ c.name }}</strong>
              </td>
              <td>{{ doc(c.document) }}</td>
              <td>
                {{ c.address.street }}, {{ c.address.number }} — {{ c.address.district
                }}<br /><small>{{ c.address.city }}/{{ c.address.state }}</small>
              </td>
              <td>
                {{ c.phone ?? '—' }}<br /><small>{{ c.email }}</small>
              </td>
              <td class="row-actions">
                <button mat-button type="button" (click)="edit(c)">Editar</button>
                <button mat-button type="button" (click)="toggle(c)">
                  {{ c.active ? 'Desativar' : 'Reativar' }}
                </button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="5" class="empty">
                Nenhum cliente encontrado. Cadastre onde os serviços serão executados.
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      gap: 16px;
      align-items: center;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .filters mat-form-field {
      flex: 1;
      min-width: 240px;
    }
    .inactive {
      opacity: 0.55;
    }
    .row-actions {
      white-space: nowrap;
      text-align: right;
    }
  `,
})
export class CustomersComponent implements OnInit {
  private readonly api = inject(CustomersApi);
  private readonly dialog = inject(MatDialog);
  protected readonly page = signal<Page<Customer> | null>(null);
  protected readonly filters = inject(NonNullableFormBuilder).group({
    search: [''],
    onlyActive: [true],
  });
  protected readonly doc = formatDocument;

  ngOnInit() {
    this.load();
  }

  load() {
    const f = this.filters.getRawValue();
    this.api
      .list({ pageSize: 100, search: f.search, active: f.onlyActive ? true : undefined })
      .subscribe((p) => this.page.set(p));
  }

  edit(c?: Customer) {
    this.dialog
      .open(CustomerFormDialog, { data: c ?? null, width: '720px', maxWidth: '96vw' })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  toggle(c: Customer) {
    this.api.setActive(c.id, !c.active).subscribe(() => this.load());
  }
}

@Component({
  selector: 'app-customer-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Editar cliente' : 'Novo cliente' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="form-grid three">
        <mat-form-field appearance="outline" class="span2"
          ><mat-label>Nome ou razão social</mat-label><input matInput formControlName="name"
        /></mat-form-field>
        <mat-form-field appearance="outline"
          ><mat-label>CPF/CNPJ</mat-label><input matInput formControlName="document"
        /></mat-form-field>
        <mat-form-field appearance="outline"
          ><mat-label>Telefone</mat-label><input matInput formControlName="phone"
        /></mat-form-field>
        <mat-form-field appearance="outline" class="span2"
          ><mat-label>E-mail</mat-label><input matInput type="email" formControlName="email"
        /></mat-form-field>
        <ng-container formGroupName="address">
          <mat-form-field appearance="outline"
            ><mat-label>CEP</mat-label><input matInput formControlName="zipCode"
          /></mat-form-field>
          <mat-form-field appearance="outline" class="span2"
            ><mat-label>Logradouro</mat-label><input matInput formControlName="street"
          /></mat-form-field>
          <mat-form-field appearance="outline"
            ><mat-label>Número</mat-label><input matInput formControlName="number"
          /></mat-form-field>
          <mat-form-field appearance="outline"
            ><mat-label>Complemento</mat-label><input matInput formControlName="complement"
          /></mat-form-field>
          <mat-form-field appearance="outline"
            ><mat-label>Bairro</mat-label><input matInput formControlName="district"
          /></mat-form-field>
          <mat-form-field appearance="outline" class="span2"
            ><mat-label>Cidade</mat-label><input matInput formControlName="city"
          /></mat-form-field>
          <mat-form-field appearance="outline"
            ><mat-label>UF</mat-label><input matInput formControlName="state" maxlength="2"
          /></mat-form-field>
          <mat-form-field appearance="outline"
            ><mat-label>Latitude</mat-label
            ><input matInput type="number" step="any" formControlName="latitude"
          /></mat-form-field>
          <mat-form-field appearance="outline"
            ><mat-label>Longitude</mat-label
            ><input matInput type="number" step="any" formControlName="longitude"
          /></mat-form-field>
        </ng-container>
        <p class="span3 hint">
          Latitude e longitude são opcionais, mas permitem mostrar o cliente no mapa e medir a
          distância do check-in.
        </p>
        <mat-form-field appearance="outline" class="span3"
          ><mat-label>Observações</mat-label
          ><textarea matInput rows="2" formControlName="notes"></textarea>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Descartar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          {{ data ? 'Salvar alterações' : 'Cadastrar cliente' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .hint {
      color: var(--fo-muted);
      font-size: 13px;
      margin: -4px 0 8px;
    }
  `,
})
export class CustomerFormDialog {
  protected readonly data = inject<Customer | null>(MAT_DIALOG_DATA);
  private readonly api = inject(CustomersApi);
  private readonly ref = inject(MatDialogRef<CustomerFormDialog>);
  protected readonly saving = signal(false);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    name: [this.data?.name ?? '', [Validators.required, Validators.minLength(2)]],
    document: [this.data?.document ?? ''],
    email: [this.data?.email ?? '', Validators.email],
    phone: [this.data?.phone ?? ''],
    notes: [this.data?.notes ?? ''],
    address: this.fb.group({
      zipCode: [
        this.data?.address.zipCode ?? '',
        [Validators.required, Validators.pattern(/^\d{5}-?\d{3}$/)],
      ],
      street: [this.data?.address.street ?? '', Validators.required],
      number: [this.data?.address.number ?? '', Validators.required],
      complement: [this.data?.address.complement ?? ''],
      district: [this.data?.address.district ?? '', [Validators.required, Validators.minLength(2)]],
      city: [this.data?.address.city ?? '', [Validators.required, Validators.minLength(2)]],
      state: [
        this.data?.address.state ?? '',
        [Validators.required, Validators.pattern(/^[A-Za-z]{2}$/)],
      ],
      latitude: [this.data?.address.latitude ?? (null as number | null)],
      longitude: [this.data?.address.longitude ?? (null as number | null)],
    }),
  });

  save() {
    const v = this.form.getRawValue();
    const input: CustomerInput = {
      name: v.name,
      document: v.document || undefined,
      email: v.email || undefined,
      phone: v.phone || undefined,
      notes: v.notes || undefined,
      address: {
        ...v.address,
        complement: v.address.complement || undefined,
        latitude: v.address.latitude ?? undefined,
        longitude: v.address.longitude ?? undefined,
      },
    };
    this.saving.set(true);
    const op = this.data ? this.api.update(this.data.id, input) : this.api.create(input);
    op.subscribe({ next: () => this.ref.close(true), error: () => this.saving.set(false) });
  }
}
