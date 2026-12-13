import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { CollaboratorsApi, ServiceOrdersApi } from '../core/api.services';
import { Collaborator, ServiceOrderDetail } from '../core/models';
import {
  currentPosition,
  PriorityFlag,
  STATUS_LABEL,
  StatusBadge,
  toLocalInput,
} from '../shared/ui';

type Panel = 'assign' | 'cancel' | 'complete' | null;

/** Detalhe da OS: dados, ações permitidas pelo status atual e linha do tempo. */
@Component({
  selector: 'app-service-order-detail',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    StatusBadge,
    PriorityFlag,
  ],
  template: `
    @if (order(); as o) {
      <a class="back" [routerLink]="auth.isManager() ? '/ordens' : '/minhas-ordens'"
        ><mat-icon>arrow_back</mat-icon>Voltar</a
      >
      <header class="page-head">
        <div>
          <h1>
            <span class="code">{{ o.code }}</span> {{ o.title }}
          </h1>
          <p class="sub">
            <app-status-badge [status]="o.status" />
            <app-priority-flag [priority]="o.priority" /> Estimativa de {{ o.estimatedMinutes }} min
          </p>
        </div>
      </header>

      <div class="cols">
        <section>
          <dl class="facts">
            <dt>Cliente</dt>
            <dd>
              {{ o.customer.name }}<br /><small>{{ o.customer.address }}</small>
              @if (o.customer.phone) {
                <br /><small>{{ o.customer.phone }}</small>
              }
            </dd>
            <dt>Colaborador</dt>
            <dd>{{ o.collaborator?.name ?? 'Não atribuída' }}</dd>
            <dt>Agendada para</dt>
            <dd>{{ (o.scheduledFor | date: "dd/MM/yyyy 'às' HH:mm") ?? '—' }}</dd>
            @if (o.description) {
              <dt>Detalhes</dt>
              <dd class="pre">{{ o.description }}</dd>
            }
            @if (o.checkIn) {
              <dt>Check-in</dt>
              <dd>
                {{ o.checkIn.at | date: 'dd/MM HH:mm' }}
                @if (o.checkIn.distanceMeters !== null) {
                  <small [class.warn]="o.checkIn.distanceMeters > 500">
                    · {{ o.checkIn.distanceMeters }} m do endereço do cliente</small
                  >
                } @else if (o.checkIn.latitude === null) {
                  <small> · sem GPS</small>
                }
              </dd>
            }
            @if (o.checkOut) {
              <dt>Conclusão</dt>
              <dd>
                {{ o.checkOut.at | date: 'dd/MM HH:mm' }} · {{ o.workedMinutes }} min em atendimento
              </dd>
            }
            @if (o.completionNotes) {
              <dt>Relato</dt>
              <dd class="pre">{{ o.completionNotes }}</dd>
            }
            @if (o.cancellationReason) {
              <dt>Motivo do cancelamento</dt>
              <dd>{{ o.cancellationReason }}</dd>
            }
          </dl>

          <div class="actions">
            @if (can.assign()) {
              <button mat-flat-button type="button" (click)="openPanel('assign')">
                {{ o.collaborator ? 'Reagendar ou trocar colaborador' : 'Atribuir colaborador' }}
              </button>
            }
            @if (can.startRoute()) {
              <button mat-flat-button type="button" (click)="runWithGps('startRoute')">
                Iniciar deslocamento
              </button>
            }
            @if (can.checkIn()) {
              <button mat-flat-button type="button" (click)="runWithGps('checkIn')">
                Fazer check-in
              </button>
            }
            @if (can.complete()) {
              <button mat-flat-button type="button" (click)="openPanel('complete')">
                Concluir atendimento
              </button>
            }
            @if (can.cancel()) {
              <button mat-button type="button" class="danger" (click)="openPanel('cancel')">
                Cancelar ordem
              </button>
            }
          </div>

          @switch (panel()) {
            @case ('assign') {
              <form class="inline" (ngSubmit)="assign()">
                <mat-form-field appearance="outline">
                  <mat-label>Colaborador</mat-label>
                  <mat-select [(ngModel)]="assignTo" name="assignTo" required>
                    @for (c of collaborators(); track c.id) {
                      <mat-option [value]="c.id">{{ c.name }} — {{ c.jobTitle }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Data e hora</mat-label>
                  <input
                    matInput
                    type="datetime-local"
                    [(ngModel)]="assignAt"
                    name="assignAt"
                    required
                  />
                </mat-form-field>
                <button mat-flat-button type="submit" [disabled]="!assignTo || busy()">
                  Salvar agendamento
                </button>
              </form>
            }
            @case ('complete') {
              <form class="inline col" (ngSubmit)="complete()">
                <mat-form-field appearance="outline">
                  <mat-label>O que foi feito</mat-label>
                  <textarea matInput rows="4" [(ngModel)]="notes" name="notes" required></textarea>
                </mat-form-field>
                <button
                  mat-flat-button
                  type="submit"
                  [disabled]="notes.trim().length < 3 || busy()"
                >
                  Concluir atendimento
                </button>
              </form>
            }
            @case ('cancel') {
              <form class="inline col" (ngSubmit)="cancel()">
                <mat-form-field appearance="outline">
                  <mat-label>Motivo do cancelamento</mat-label>
                  <input matInput [(ngModel)]="reason" name="reason" required />
                </mat-form-field>
                <button
                  mat-flat-button
                  type="submit"
                  class="danger-fill"
                  [disabled]="reason.trim().length < 3 || busy()"
                >
                  Cancelar ordem
                </button>
              </form>
            }
          }
        </section>

        <section>
          <h2>Linha do tempo</h2>
          <ol class="timeline">
            @for (h of o.history; track h.id) {
              <li>
                <span class="t-when">{{ h.at | date: 'dd/MM HH:mm' }}</span>
                <span class="t-what"
                  ><strong>{{ labels[h.to] }}</strong> por {{ h.byUser }}
                  @if (h.note) {
                    <small>{{ h.note }}</small>
                  }
                </span>
              </li>
            }
          </ol>
        </section>
      </div>
    } @else {
      <p>Carregando…</p>
    }
  `,
  styles: `
    .back {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--fo-muted);
      text-decoration: none;
      margin-bottom: 8px;
    }
    .code {
      color: var(--fo-teal);
    }
    .sub {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .cols {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 40px;
    }
    @media (max-width: 960px) {
      .cols {
        grid-template-columns: 1fr;
      }
    }
    .facts {
      display: grid;
      grid-template-columns: 160px 1fr;
      gap: 10px 16px;
      margin: 0 0 24px;
    }
    .facts dt {
      color: var(--fo-muted);
    }
    .facts dd {
      margin: 0;
    }
    .facts small {
      color: var(--fo-muted);
    }
    .facts .warn {
      color: var(--fo-red);
    }
    .pre {
      white-space: pre-line;
    }
    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .danger {
      color: var(--fo-red);
    }
    .inline {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 16px;
      padding: 16px;
      background: #fff;
      border: 1px solid var(--fo-line);
    }
    .inline.col {
      flex-direction: column;
      align-items: stretch;
    }
    .timeline {
      list-style: none;
      margin: 0;
      padding: 0 0 0 18px;
      border-left: 3px solid var(--fo-line);
    }
    .timeline li {
      position: relative;
      padding: 0 0 18px 12px;
      display: flex;
      flex-direction: column;
    }
    .timeline li::before {
      content: '';
      position: absolute;
      left: -26px;
      top: 4px;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: var(--fo-teal);
      border: 2px solid var(--fo-paper);
    }
    .timeline li:last-child::before {
      background: var(--fo-amber);
    }
    .t-when {
      font: 600 14px var(--fo-condensed);
      color: var(--fo-muted);
    }
    .t-what small {
      display: block;
      color: var(--fo-muted);
    }
    @media (max-width: 600px) {
      .facts {
        grid-template-columns: 1fr;
      }
      .facts dt {
        margin-top: 6px;
      }
    }
  `,
})
export class ServiceOrderDetailComponent implements OnInit {
  /** Vem do parâmetro de rota via withComponentInputBinding(). */
  readonly id = input.required<string>();
  protected readonly api = inject(ServiceOrdersApi);
  protected readonly auth = inject(AuthService);
  private readonly collaboratorsApi = inject(CollaboratorsApi);
  private readonly snack = inject(MatSnackBar);

  protected readonly labels = STATUS_LABEL;
  protected readonly order = signal<ServiceOrderDetail | null>(null);
  protected readonly collaborators = signal<Collaborator[]>([]);
  protected readonly panel = signal<Panel>(null);
  protected readonly busy = signal(false);
  protected assignTo = '';
  protected assignAt = '';
  protected notes = '';
  protected reason = '';

  /** Regras de exibição espelham a máquina de estados do backend (que é quem valida). */
  protected readonly can = (() => {
    const s = computed(() => this.order()?.status);
    const mgr = computed(() => this.auth.isManager());
    const mine = computed(
      () => mgr() || this.order()?.collaborator?.id === this.auth.user()?.collaboratorId,
    );
    return {
      assign: computed(
        () => mgr() && (s() === 'OPEN' || s() === 'SCHEDULED' || s() === 'EN_ROUTE'),
      ),
      startRoute: computed(() => mine() && s() === 'SCHEDULED'),
      checkIn: computed(() => mine() && (s() === 'SCHEDULED' || s() === 'EN_ROUTE')),
      complete: computed(() => mine() && s() === 'IN_PROGRESS'),
      cancel: computed(() => mgr() && !!s() && s() !== 'COMPLETED' && s() !== 'CANCELLED'),
    };
  })();

  ngOnInit() {
    this.reload();
  }

  private reload() {
    this.api.get(this.id()).subscribe((o) => this.order.set(o));
  }

  openPanel(p: Panel) {
    this.panel.set(this.panel() === p ? null : p);
    if (p === 'assign') {
      const o = this.order()!;
      this.assignTo = o.collaborator?.id ?? '';
      this.assignAt = toLocalInput(o.scheduledFor);
      if (!this.collaborators().length) {
        this.collaboratorsApi
          .list({ pageSize: 100, active: true })
          .subscribe((r) => this.collaborators.set(r.items));
      }
    }
  }

  protected run(op: Observable<ServiceOrderDetail>, message: string) {
    this.busy.set(true);
    op.subscribe({
      next: (o) => {
        this.order.set(o);
        this.panel.set(null);
        this.busy.set(false);
        this.snack.open(message, 'Fechar', { duration: 3000 });
      },
      error: () => this.busy.set(false),
    });
  }

  async runWithGps(action: 'startRoute' | 'checkIn') {
    const id = this.order()!.id;
    if (action === 'startRoute') return this.run(this.api.startRoute(id), 'Deslocamento iniciado');
    const pos = await currentPosition();
    this.run(
      this.api.checkIn(id, pos),
      pos.latitude ? 'Check-in registrado' : 'Check-in registrado sem GPS',
    );
  }

  assign() {
    this.run(
      this.api.assign(this.order()!.id, this.assignTo, new Date(this.assignAt).toISOString()),
      'Ordem agendada',
    );
  }

  async complete() {
    const pos = await currentPosition();
    this.run(this.api.complete(this.order()!.id, this.notes.trim(), pos), 'Atendimento concluído');
  }

  cancel() {
    this.run(this.api.cancel(this.order()!.id, this.reason.trim()), 'Ordem cancelada');
  }
}
