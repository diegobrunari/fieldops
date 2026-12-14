import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ServiceOrdersApi } from '../core/api.services';
import { AuthService } from '../core/auth.service';
import { ServiceOrderDetail } from '../core/models';
import { currentPosition } from '../shared/ui';

/**
 * Encerramento da OS em duas etapas:
 * 1. o técnico registra o que fez, quem acompanhou e confirma a conferência;
 * 2. revisa um comprovante com tudo o que vai ficar registrado e confirma.
 * Nada é enviado antes da confirmação final.
 */
@Component({
  selector: 'app-complete-order',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    @if (summary(); as s) {
      <h2 mat-dialog-title>Confira antes de encerrar</h2>
      <mat-dialog-content>
        <article class="receipt" aria-label="Comprovante de atendimento">
          <header>
            <span class="code">{{ order.code }}</span>
            <span class="title">{{ order.title }}</span>
          </header>
          <dl>
            <dt>Cliente</dt>
            <dd>
              {{ order.customer.name }}<small>{{ order.customer.address }}</small>
            </dd>
            <dt>Técnico</dt>
            <dd>{{ order.collaborator?.name ?? auth.user()?.name }}</dd>
            <dt>Chegada</dt>
            <dd>{{ (order.checkIn?.at | date: 'dd/MM HH:mm') ?? 'sem check-in' }}</dd>
            <dt>Encerramento</dt>
            <dd>{{ s.at | date: 'dd/MM HH:mm' }}</dd>
            @if (minutes() !== null) {
              <dt>Tempo no local</dt>
              <dd>{{ minutes() }} min</dd>
            }
          </dl>
          <div class="stub">
            <p class="notes">{{ s.notes }}</p>
            <p class="sign">
              Acompanhado por <strong>{{ s.receivedBy }}</strong>
            </p>
          </div>
        </article>
        <p class="gps">A sua localização é registrada junto, se o GPS estiver liberado.</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="summary.set(null)" [disabled]="saving()">
          Corrigir
        </button>
        <button mat-flat-button type="button" (click)="confirm()" [disabled]="saving()">
          {{ saving() ? 'Encerrando…' : 'Confirmar encerramento' }}
        </button>
      </mat-dialog-actions>
    } @else {
      <h2 mat-dialog-title>Encerrar {{ order.code }}</h2>
      <form [formGroup]="form" (ngSubmit)="review()">
        <mat-dialog-content class="fields">
          <mat-form-field appearance="outline">
            <mat-label>O que foi feito</mat-label>
            <textarea
              matInput
              rows="4"
              formControlName="notes"
              placeholder="Ex.: troquei o disjuntor do quadro 2 e testei as tomadas da cozinha"
            ></textarea>
            @if (form.controls.notes.invalid) {
              <mat-error>Conte em poucas palavras o serviço feito.</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Quem acompanhou no local</mat-label>
            <input matInput formControlName="receivedBy" autocomplete="off" />
            <mat-hint>Nome de quem recebeu o serviço no cliente.</mat-hint>
          </mat-form-field>
          <mat-checkbox formControlName="checked">
            Conferi o serviço com o cliente e deixei o local em ordem.
          </mat-checkbox>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
          <button mat-button type="button" mat-dialog-close>Voltar à OS</button>
          <button mat-flat-button type="submit" [disabled]="form.invalid">
            Revisar encerramento
          </button>
        </mat-dialog-actions>
      </form>
    }
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding-top: 8px;
    }
    /* Comprovante: papel branco com picote separando o canhoto do relato. */
    .receipt {
      background: #fff;
      border: 1px solid var(--fo-line);
      border-top: 6px solid var(--fo-teal);
      padding: 16px 20px 0;
      overflow: hidden;
    }
    .receipt header {
      display: flex;
      flex-direction: column;
      margin-bottom: 12px;
    }
    .receipt .code {
      font: 600 26px/1 var(--fo-condensed);
      color: var(--fo-teal);
    }
    .receipt .title {
      color: var(--fo-ink);
      font-weight: 600;
    }
    .receipt dl {
      display: grid;
      grid-template-columns: 112px 1fr;
      gap: 6px 12px;
      margin: 0 0 16px;
    }
    .receipt dt {
      color: var(--fo-muted);
    }
    .receipt dd {
      margin: 0;
    }
    .receipt dd small {
      display: block;
      color: var(--fo-muted);
    }
    .stub {
      position: relative;
      margin: 0 -20px;
      padding: 16px 20px;
      border-top: 2px dashed var(--fo-line);
      background: var(--fo-paper);
    }
    /* Os dois "furos" do picote, nas bordas. */
    .stub::before,
    .stub::after {
      content: '';
      position: absolute;
      top: -9px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--mat-dialog-container-color, #fff);
      border: 1px solid var(--fo-line);
    }
    .stub::before {
      left: -9px;
    }
    .stub::after {
      right: -9px;
    }
    .notes {
      white-space: pre-line;
      margin: 0 0 12px;
    }
    .sign {
      margin: 0;
      color: var(--fo-muted);
    }
    .sign strong {
      color: var(--fo-ink);
    }
    .gps {
      font-size: 13px;
      color: var(--fo-muted);
      margin: 12px 0 0;
    }
    @media (max-width: 600px) {
      .receipt dl {
        grid-template-columns: 1fr;
      }
      .receipt dt {
        margin-top: 4px;
      }
    }
  `,
})
export class CompleteOrderDialog {
  protected readonly order = inject<ServiceOrderDetail>(MAT_DIALOG_DATA);
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ServiceOrdersApi);
  private readonly ref = inject(MatDialogRef<CompleteOrderDialog, ServiceOrderDetail>);

  protected readonly saving = signal(false);
  /** Preenchido ao revisar: é o que aparece no comprovante e o que será enviado. */
  protected readonly summary = signal<{ notes: string; receivedBy: string; at: Date } | null>(
    null,
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    notes: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(4000)]],
    receivedBy: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    checked: [false, Validators.requiredTrue],
  });

  protected readonly minutes = computed(() => {
    const s = this.summary();
    const at = this.order.checkIn?.at;
    if (!s || !at) return null;
    return Math.max(0, Math.round((s.at.getTime() - new Date(at).getTime()) / 60_000));
  });

  review() {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.summary.set({ notes: v.notes.trim(), receivedBy: v.receivedBy.trim(), at: new Date() });
  }

  async confirm() {
    const s = this.summary();
    if (!s) return;
    this.saving.set(true);
    const pos = await currentPosition();
    this.api.complete(this.order.id, s.notes, s.receivedBy, pos).subscribe({
      next: (updated) => this.ref.close(updated),
      error: () => this.saving.set(false),
    });
  }
}
