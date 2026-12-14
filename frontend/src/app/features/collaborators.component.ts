import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  FormsModule,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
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
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';
import { CollaboratorsApi, ServiceOrdersApi } from '../core/api.services';
import { Collaborator, Page, ServiceOrder } from '../core/models';
import { STATUS_LABEL } from '../shared/ui';

@Component({
  selector: 'app-collaborators',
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
      <h1>Colaboradores</h1>
      <button mat-flat-button type="button" (click)="edit()">
        <mat-icon>person_add</mat-icon>Novo colaborador
      </button>
    </header>
    <form class="filters" [formGroup]="filters" (ngSubmit)="load()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Buscar por nome, e-mail ou função</mat-label>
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
            <th>Nome</th>
            <th>Função</th>
            <th>Habilidades</th>
            <th>Contato</th>
            <th>Situação</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (c of page()?.items ?? []; track c.id) {
            <tr [class.inactive]="!c.active">
              <td>
                <strong>{{ c.name }}</strong>
              </td>
              <td>{{ c.jobTitle }}</td>
              <td>{{ c.skills.join(', ') || '—' }}</td>
              <td>
                {{ c.email }}<br /><small>{{ c.phone }}</small>
              </td>
              <td>{{ c.active ? 'Ativo' : 'Inativo' }}</td>
              <td class="row-actions">
                <button mat-button type="button" (click)="edit(c)">Editar</button>
                <button mat-button type="button" (click)="toggle(c)">
                  {{ c.active ? 'Inativar' : 'Reativar' }}
                </button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="empty">
                Nenhum colaborador encontrado. Cadastre a equipe de campo para distribuir ordens.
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
export class CollaboratorsComponent implements OnInit {
  private readonly api = inject(CollaboratorsApi);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  protected readonly page = signal<Page<Collaborator> | null>(null);
  protected readonly filters = inject(NonNullableFormBuilder).group({
    search: [''],
    onlyActive: [true],
  });

  ngOnInit() {
    this.load();
  }

  load() {
    const f = this.filters.getRawValue();
    this.api
      .list({ pageSize: 100, search: f.search, active: f.onlyActive ? true : undefined })
      .subscribe((p) => this.page.set(p));
  }

  edit(c?: Collaborator) {
    this.dialog
      .open(CollaboratorFormDialog, { data: c ?? null, width: '560px', maxWidth: '96vw' })
      .afterClosed()
      .subscribe((saved) => saved && this.load());
  }

  toggle(c: Collaborator) {
    if (c.active) {
      // Inativar pode deixar OS sem responsável: o diálogo confere e oferece substituto.
      this.dialog
        .open(DeactivateCollaboratorDialog, { data: c, width: '600px', maxWidth: '96vw' })
        .afterClosed()
        .subscribe((done) => done && this.load());
      return;
    }
    this.api.reactivate(c.id).subscribe(() => {
      this.snack.open(`Reativação de ${c.name} concluída`, 'Fechar', { duration: 4000 });
      this.load();
    });
  }
}

/**
 * Confirmação de inativação. Três situações:
 * - técnico em atendimento agora → não dá para inativar (explica o porquê);
 * - técnico com OS agendadas → escolhe quem assume e transfere junto;
 * - sem pendências → só confirma.
 */
@Component({
  selector: 'app-deactivate-collaborator',
  imports: [DatePipe, FormsModule, MatDialogModule, MatButtonModule, MatSelectModule, MatFormFieldModule],
  template: `
    <h2 mat-dialog-title>Inativar {{ data.name }}</h2>
    <mat-dialog-content>
      @if (loading()) {
        <p>Conferindo as ordens de serviço de {{ firstName }}…</p>
      } @else if (busy().length) {
        <p class="block">
          {{ firstName }} está em atendimento agora. Conclua ou cancele a OS abaixo antes de
          inativar, para não interromper uma visita no meio.
        </p>
        <ul class="orders">
          @for (o of busy(); track o.id) {
            <li>
              <strong>{{ o.code }}</strong> {{ o.title }}
              <small>{{ o.customer.name }}, {{ labels[o.status].toLowerCase() }}</small>
            </li>
          }
        </ul>
      } @else if (scheduled().length) {
        <p>
          {{ firstName }} tem {{ scheduled().length }}
          {{ scheduled().length === 1 ? 'visita agendada' : 'visitas agendadas' }}. Escolha quem
          assume; o horário de cada visita continua o mesmo.
        </p>
        <ul class="orders">
          @for (o of scheduled(); track o.id) {
            <li>
              <strong>{{ o.code }}</strong> {{ o.title }}
              <small>{{ o.customer.name }}, {{ o.scheduledFor | date: "dd/MM 'às' HH:mm" }}</small>
            </li>
          }
        </ul>
        <mat-form-field appearance="outline" class="full">
          <mat-label>{{ scheduled().length === 1 ? 'Quem assume a visita' : 'Quem assume as visitas' }}</mat-label>
          <mat-select [(ngModel)]="replacementId" required>
            @for (c of candidates(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }}, {{ c.jobTitle }}</mat-option>
            } @empty {
              <mat-option disabled>Nenhum outro colaborador ativo</mat-option>
            }
          </mat-select>
        </mat-form-field>
      } @else {
        <p>{{ firstName }} não tem visitas pendentes.</p>
      }
      @if (!loading() && !busy().length) {
        <p class="note">O acesso de {{ firstName }} ao app também fica bloqueado. Dá para reativar depois.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>
        {{ busy().length ? 'Fechar' : 'Manter ativo' }}
      </button>
      @if (!loading() && !busy().length) {
        <button
          mat-flat-button
          type="button"
          class="danger-fill"
          [disabled]="saving() || (scheduled().length > 0 && !replacementId)"
          (click)="confirm()"
        >
          {{
            scheduled().length
              ? 'Inativar e transferir ' + scheduled().length + (scheduled().length === 1 ? ' visita' : ' visitas')
              : 'Inativar'
          }}
        </button>
      }
    </mat-dialog-actions>
  `,
  styles: `
    .orders {
      list-style: none;
      margin: 8px 0 16px;
      padding: 0;
      border-left: 3px solid var(--fo-amber);
    }
    .orders li {
      padding: 6px 0 6px 12px;
    }
    .orders strong {
      font-family: var(--fo-condensed);
      color: var(--fo-teal);
      margin-right: 4px;
    }
    .orders small {
      display: block;
      color: var(--fo-muted);
    }
    .block {
      color: var(--fo-ink);
    }
    .full {
      width: 100%;
    }
    .note {
      color: var(--fo-muted);
      font-size: 13px;
      margin: 0;
    }
  `,
})
export class DeactivateCollaboratorDialog {
  protected readonly data = inject<Collaborator>(MAT_DIALOG_DATA);
  private readonly api = inject(CollaboratorsApi);
  private readonly orders = inject(ServiceOrdersApi);
  private readonly ref = inject(MatDialogRef<DeactivateCollaboratorDialog>);
  private readonly snack = inject(MatSnackBar);

  protected readonly labels = STATUS_LABEL;
  protected readonly firstName = this.data.name.split(' ')[0];
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly pending = signal<ServiceOrder[]>([]);
  protected readonly candidates = signal<Collaborator[]>([]);
  protected readonly busy = computed(() => this.pending().filter((o) => o.status !== 'SCHEDULED'));
  protected readonly scheduled = computed(() =>
    this.pending().filter((o) => o.status === 'SCHEDULED'),
  );
  protected replacementId = '';

  constructor() {
    forkJoin({
      orders: this.orders.list({
        collaboratorId: this.data.id,
        status: ['SCHEDULED', 'EN_ROUTE', 'IN_PROGRESS'],
        pageSize: 100,
      }),
      team: this.api.list({ active: true, pageSize: 100 }),
    }).subscribe({
      next: ({ orders, team }) => {
        this.pending.set(orders.items);
        this.candidates.set(team.items.filter((c) => c.id !== this.data.id));
        this.loading.set(false);
      },
      error: () => this.ref.close(false),
    });
  }

  confirm() {
    this.saving.set(true);
    const moved = this.scheduled().length;
    this.api.deactivate(this.data.id, this.replacementId || undefined).subscribe({
      next: () => {
        const to = this.candidates().find((c) => c.id === this.replacementId)?.name;
        this.snack.open(
          moved
            ? `Inativação concluída. ${moved === 1 ? 'A visita passou' : `As ${moved} visitas passaram`} para ${to}.`
            : `Inativação de ${this.data.name} concluída`,
          'Fechar',
          { duration: 5000 },
        );
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}

@Component({
  selector: 'app-collaborator-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Editar colaborador' : 'Novo colaborador' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="form-grid">
        <mat-form-field appearance="outline" class="span"
          ><mat-label>Nome completo</mat-label><input matInput formControlName="name"
        /></mat-form-field>
        <mat-form-field appearance="outline"
          ><mat-label>E-mail</mat-label><input matInput type="email" formControlName="email"
        /></mat-form-field>
        <mat-form-field appearance="outline"
          ><mat-label>Telefone</mat-label><input matInput formControlName="phone"
        /></mat-form-field>
        <mat-form-field appearance="outline"
          ><mat-label>Função</mat-label
          ><input matInput formControlName="jobTitle" placeholder="Ex.: Eletricista"
        /></mat-form-field>
        <mat-form-field appearance="outline"
          ><mat-label>Habilidades</mat-label
          ><input matInput formControlName="skills" placeholder="Separadas por vírgula"
        /></mat-form-field>
        @if (!data) {
          <mat-form-field appearance="outline" class="span">
            <mat-label>Senha de acesso ao app (opcional)</mat-label>
            <input
              matInput
              type="password"
              formControlName="accessPassword"
              autocomplete="new-password"
            />
            <mat-hint
              >Com senha, o colaborador entra com o e-mail acima e vê a própria agenda. Mínimo de 8
              caracteres.</mat-hint
            >
          </mat-form-field>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Descartar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          {{ data ? 'Salvar alterações' : 'Cadastrar colaborador' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CollaboratorFormDialog {
  protected readonly data = inject<Collaborator | null>(MAT_DIALOG_DATA);
  private readonly api = inject(CollaboratorsApi);
  private readonly ref = inject(MatDialogRef<CollaboratorFormDialog>);
  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.data?.name ?? '', [Validators.required, Validators.minLength(2)]],
    email: [this.data?.email ?? '', [Validators.required, Validators.email]],
    phone: [this.data?.phone ?? ''],
    jobTitle: [this.data?.jobTitle ?? '', [Validators.required, Validators.minLength(2)]],
    skills: [this.data?.skills.join(', ') ?? ''],
    accessPassword: ['', Validators.minLength(8)],
  });

  save() {
    const v = this.form.getRawValue();
    const input = {
      name: v.name,
      email: v.email,
      phone: v.phone || undefined,
      jobTitle: v.jobTitle,
      skills: v.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    this.saving.set(true);
    const op = this.data
      ? this.api.update(this.data.id, input)
      : this.api.create({ ...input, accessPassword: v.accessPassword || undefined });
    op.subscribe({ next: () => this.ref.close(true), error: () => this.saving.set(false) });
  }
}
