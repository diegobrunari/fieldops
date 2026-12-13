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
import { MatSnackBar } from '@angular/material/snack-bar';
import { CollaboratorsApi } from '../core/api.services';
import { Collaborator, Page } from '../core/models';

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
                  {{ c.active ? 'Desativar' : 'Reativar' }}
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
    this.api.setActive(c.id, !c.active).subscribe(() => {
      this.snack.open(
        c.active
          ? 'Colaborador desativado (o acesso dele também foi bloqueado)'
          : 'Colaborador reativado',
        'Fechar',
        { duration: 4000 },
      );
      this.load();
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
