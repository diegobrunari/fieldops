import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { CollaboratorsApi, ServiceOrdersApi } from '../core/api.services';
import { ServiceOrder } from '../core/models';
import { currentPosition, PriorityFlag, StatusBadge } from '../shared/ui';

/**
 * Agenda do técnico (mobile-first): só as próprias OS em aberto, com o próximo
 * passo como botão grande. Conclusão e detalhes ficam na tela de detalhe.
 */
@Component({
  selector: 'app-my-orders',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, StatusBadge, PriorityFlag],
  template: `
    <header class="page-head">
      <h1>Minha agenda</h1>
      <button mat-stroked-button type="button" (click)="shareLocation()" [disabled]="busy()">
        <mat-icon>my_location</mat-icon>Enviar minha localização
      </button>
    </header>

    <ul class="cards">
      @for (o of orders(); track o.id) {
        <li class="card" [attr.data-status]="o.status">
          <div class="top">
            <span class="when">{{
              (o.scheduledFor | date: "dd/MM 'às' HH:mm") ?? 'Sem horário'
            }}</span>
            <app-status-badge [status]="o.status" />
          </div>
          <a class="title" [routerLink]="['/ordens', o.id]">{{ o.title }}</a>
          <p class="where">{{ o.customer.name }}<br />{{ o.customer.address }}</p>
          <div class="bottom">
            <app-priority-flag [priority]="o.priority" />
            <a mat-button [href]="mapsUrl(o)" target="_blank" rel="noopener"
              ><mat-icon>directions</mat-icon>Rota</a
            >
            @switch (o.status) {
              @case ('SCHEDULED') {
                <button mat-flat-button type="button" (click)="startRoute(o)" [disabled]="busy()">
                  Iniciar deslocamento
                </button>
              }
              @case ('EN_ROUTE') {
                <button mat-flat-button type="button" (click)="checkIn(o)" [disabled]="busy()">
                  Cheguei: fazer check-in
                </button>
              }
              @case ('IN_PROGRESS') {
                <a mat-flat-button [routerLink]="['/ordens', o.id]">Concluir atendimento</a>
              }
            }
          </div>
        </li>
      } @empty {
        <li class="empty">
          Nenhuma visita pendente. Novas ordens atribuídas a você aparecem aqui.
        </li>
      }
    </ul>
  `,
  styles: `
    .cards {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 14px;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    }
    .card {
      background: #fff;
      border: 1px solid var(--fo-line);
      border-left: 5px solid var(--fo-teal);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .card[data-status='EN_ROUTE'] {
      border-left-color: var(--fo-amber);
    }
    .card[data-status='IN_PROGRESS'] {
      border-left-color: var(--fo-asphalt);
    }
    .top,
    .bottom {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: space-between;
      flex-wrap: wrap;
    }
    .when {
      font: 600 20px var(--fo-condensed);
    }
    .title {
      font-size: 17px;
      font-weight: 600;
      color: inherit;
    }
    .where {
      margin: 0;
      color: var(--fo-muted);
      font-size: 14px;
    }
    .bottom button,
    .bottom a[mat-flat-button] {
      min-height: 44px;
    }
    .empty {
      color: var(--fo-muted);
    }
  `,
})
export class MyOrdersComponent implements OnInit {
  private readonly api = inject(ServiceOrdersApi);
  private readonly collaborators = inject(CollaboratorsApi);
  private readonly snack = inject(MatSnackBar);
  protected readonly orders = signal<ServiceOrder[]>([]);
  protected readonly busy = signal(false);

  ngOnInit() {
    this.load();
  }

  load() {
    this.api
      .list({ status: ['SCHEDULED', 'EN_ROUTE', 'IN_PROGRESS'], pageSize: 50 })
      .subscribe((p) => this.orders.set(p.items));
  }

  mapsUrl(o: ServiceOrder) {
    const dest =
      o.customer.latitude != null
        ? `${o.customer.latitude},${o.customer.longitude}`
        : o.customer.address;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  }

  startRoute(o: ServiceOrder) {
    this.busy.set(true);
    this.api
      .startRoute(o.id)
      .subscribe({
        next: () => this.done('Bom trajeto! Deslocamento registrado.'),
        error: () => this.busy.set(false),
      });
    void this.shareLocation(true);
  }

  async checkIn(o: ServiceOrder) {
    this.busy.set(true);
    const pos = await currentPosition();
    this.api
      .checkIn(o.id, pos)
      .subscribe({
        next: () => this.done('Check-in registrado'),
        error: () => this.busy.set(false),
      });
  }

  async shareLocation(silent = false) {
    const pos = await currentPosition();
    if (pos.latitude == null || pos.longitude == null) {
      if (!silent)
        this.snack.open(
          'Não foi possível obter sua localização. Verifique a permissão de GPS.',
          'Fechar',
          { duration: 5000 },
        );
      return;
    }
    this.collaborators.reportMyLocation(pos.latitude, pos.longitude).subscribe(() => {
      if (!silent) this.snack.open('Localização enviada', 'Fechar', { duration: 3000 });
    });
  }

  private done(msg: string) {
    this.busy.set(false);
    this.snack.open(msg, 'Fechar', { duration: 3000 });
    this.load();
  }
}
