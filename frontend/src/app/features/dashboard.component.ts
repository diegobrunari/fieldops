import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, forkJoin, tap } from 'rxjs';
import { LiveUpdates } from '../core/live-updates.service';
import { CollaboratorsApi, ServiceOrdersApi } from '../core/api.services';
import { Collaborator, Dashboard, LiveEvent } from '../core/models';
import { PriorityFlag, STATUS_FLOW, STATUS_LABEL, StatusBadge } from '../shared/ui';
import { buildMarkers } from './map-markers';

/** Centro padrão do mapa (São José do Rio Preto) quando ainda não há pontos. */
const DEFAULT_CENTER: L.LatLngTuple = [-20.8113, -49.3758];

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, StatusBadge, PriorityFlag],
  template: `
    <header class="page-head">
      <div>
        <h1>Painel de operação</h1>
        <p class="sub">{{ today | date: "EEEE, d 'de' MMMM" }}</p>
      </div>
      <button mat-stroked-button type="button" (click)="load()">
        <mat-icon>refresh</mat-icon>Atualizar
      </button>
    </header>

    @if (data(); as d) {
      <!-- Faixa da estrada: o ciclo de vida da OS como trecho de rodovia. -->
      <section class="road" aria-label="Ordens por etapa">
        @for (s of flow; track s; let last = $last) {
          <a
            class="stop"
            [routerLink]="['/ordens']"
            [queryParams]="{ status: s }"
            [attr.data-status]="s"
          >
            <span class="count">{{ d.countsByStatus[s] }}</span>
            <span class="name">{{ labels[s] }}</span>
          </a>
        }
        <a class="stop off" [routerLink]="['/ordens']" [queryParams]="{ status: 'CANCELLED' }">
          <span class="count">{{ d.countsByStatus.CANCELLED }}</span>
          <span class="name">Canceladas</span>
        </a>
      </section>

      <section class="today" aria-label="Resumo de hoje">
        <p>
          <strong>{{ d.today.scheduled }}</strong> visitas agendadas para hoje
        </p>
        <p>
          <strong>{{ d.today.completed }}</strong> concluídas hoje
        </p>
        <p [class.alert]="d.today.late > 0">
          <strong>{{ d.today.late }}</strong> atrasadas (horário passou e ainda não começou)
        </p>
        <p>
          <strong>{{ d.avgWorkedMinutesLast30Days ?? '—' }}</strong> min de atendimento em média (30
          dias)
        </p>
      </section>

      <div class="grid">
        <section class="map-wrap">
          <div class="map-head">
            <h2>Equipe e próximos atendimentos</h2>
            <p class="live" [attr.data-status]="live.status()" aria-live="polite">
              <span class="signal" [class.blink]="blink()"></span>
              @switch (live.status()) {
                @case ('live') {
                  @if (lastEvent(); as e) {
                    {{ e.message }} <time>{{ e.at | date: 'HH:mm' }}</time>
                  } @else {
                    Atualiza sozinho
                  }
                }
                @case ('connecting') { Conectando… }
                @case ('offline') { Sem conexão ao vivo, tentando de novo }
              }
            </p>
          </div>
          <div
            #map
            class="map"
            role="img"
            aria-label="Mapa com a posição dos colaboradores e dos clientes"
          ></div>
          <p class="legend">
            <span class="dot amber"></span>Colaborador (última posição)
            <span class="dot teal"></span>Visita agendada
            <span class="dot coral"></span>Visita iniciada
          </p>
        </section>

        <section>
          <h2>Carga por colaborador</h2>
          <table class="plain">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th class="num">Em aberto</th>
                <th class="num">Concluídas hoje</th>
              </tr>
            </thead>
            <tbody>
              @for (w of d.workload; track w.collaboratorId) {
                <tr>
                  <td>{{ w.name }}</td>
                  <td class="num">{{ w.open }}</td>
                  <td class="num">{{ w.completedToday }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="3">Cadastre colaboradores para distribuir ordens.</td>
                </tr>
              }
            </tbody>
          </table>

          <h2 class="gap">Próximos atendimentos</h2>
          <ul class="upcoming">
            @for (o of d.upcoming; track o.id) {
              <li>
                <a [routerLink]="['/ordens', o.id]">
                  <span class="when">{{ o.scheduledFor | date: 'dd/MM HH:mm' }}</span>
                  <span class="what"
                    >{{ o.title
                    }}<small>{{ o.customer.name }} · {{ o.collaborator?.name }}</small></span
                  >
                  <app-priority-flag [priority]="o.priority" />
                  <app-status-badge [status]="o.status" />
                </a>
              </li>
            } @empty {
              <li class="empty">
                Nenhuma visita agendada. Crie uma ordem e atribua a um colaborador.
              </li>
            }
          </ul>
        </section>
      </div>
    } @else {
      <p>Carregando…</p>
    }
  `,
  styles: `
    .road {
      display: grid;
      grid-template-columns: repeat(5, 1fr) 0.7fr;
      background: var(--fo-asphalt);
      margin: 8px 0 20px;
      position: relative;
    }
    .road::before {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: 3px;
      background: repeating-linear-gradient(90deg, var(--fo-amber) 0 28px, transparent 28px 46px);
      opacity: 0.55;
      pointer-events: none;
    }
    .stop {
      position: relative;
      padding: 16px 18px;
      color: #fff;
      text-decoration: none;
      display: flex;
      flex-direction: column;
      gap: 2px;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
    }
    .stop:hover,
    .stop:focus-visible {
      background: rgba(255, 255, 255, 0.07);
      outline: none;
    }
    .stop .count {
      font: 600 44px/1 var(--fo-condensed);
      background: var(--fo-asphalt);
      align-self: flex-start;
      padding-right: 8px;
    }
    .stop .name {
      font-size: 14px;
      opacity: 0.8;
      background: var(--fo-asphalt);
      align-self: flex-start;
      padding-right: 8px;
      margin-top: 10px;
    }
    .stop[data-status='EN_ROUTE'] .count {
      color: var(--fo-amber);
    }
    .stop.off {
      opacity: 0.6;
    }
    .today {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 32px;
      margin: 0 0 24px;
    }
    .today p {
      margin: 0;
      color: var(--fo-muted);
    }
    .today strong {
      font: 600 22px var(--fo-condensed);
      color: var(--fo-ink);
      margin-right: 4px;
    }
    .today .alert strong {
      color: var(--fo-red);
    }
    .grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 28px;
    }
    .map-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
    }
    .live {
      margin: 0 0 8px;
      font-size: 13px;
      color: var(--fo-muted);
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .live time {
      font-family: var(--fo-condensed);
      font-weight: 600;
    }
    /* Sinal de trânsito: verde ao vivo, âmbar conectando, vermelho sem conexão. */
    .signal {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--fo-amber);
    }
    .live[data-status='live'] .signal {
      background: #2f9e44;
    }
    .live[data-status='offline'] .signal {
      background: var(--fo-red);
    }
    /* Pisca uma vez quando chega um aviso (resposta a um evento, não decoração). */
    .signal.blink {
      animation: blink 0.9s ease-out;
    }
    @keyframes blink {
      0% {
        box-shadow: 0 0 0 0 rgb(47 158 68 / 0.6);
      }
      100% {
        box-shadow: 0 0 0 10px rgb(47 158 68 / 0);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .signal.blink {
        animation: none;
      }
    }
    .map {
      height: 440px;
      border: 1px solid var(--fo-line);
    }
    .legend {
      font-size: 13px;
      color: var(--fo-muted);
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      display: inline-block;
      margin-left: 8px;
    }
    .dot.amber {
      background: var(--fo-amber);
    }
    .dot.teal {
      background: var(--fo-teal);
    }
    .dot.coral {
      background: #d9480f;
    }
    .gap {
      margin-top: 28px;
    }
    .upcoming {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .upcoming a {
      display: grid;
      grid-template-columns: 82px 1fr auto auto;
      gap: 10px;
      align-items: center;
      padding: 10px 0;
      border-bottom: 1px solid var(--fo-line);
      color: inherit;
      text-decoration: none;
    }
    .upcoming a:hover .what {
      text-decoration: underline;
    }
    .when {
      font: 600 16px var(--fo-condensed);
    }
    .what small {
      display: block;
      color: var(--fo-muted);
      font-size: 13px;
    }
    .empty {
      color: var(--fo-muted);
      padding: 12px 0;
    }
    @media (max-width: 1100px) {
      .grid {
        grid-template-columns: 1fr;
      }
      .road {
        grid-template-columns: repeat(3, 1fr);
      }
    }
  `,
})
export class DashboardComponent implements OnDestroy {
  private readonly orders = inject(ServiceOrdersApi);
  private readonly collaborators = inject(CollaboratorsApi);
  private readonly mapEl = viewChild<ElementRef<HTMLElement>>('map');
  private map?: L.Map;
  private layer = L.layerGroup();

  protected readonly flow = STATUS_FLOW;
  protected readonly labels = STATUS_LABEL;
  protected readonly today = new Date();
  protected readonly data = signal<Dashboard | null>(null);
  private locations: Collaborator[] = [];
  /** Enquadra os pontos só na primeira carga; depois respeita o zoom do usuário. */
  private fitted = false;

  protected readonly live = inject(LiveUpdates);
  protected readonly lastEvent = signal<LiveEvent | null>(null);
  protected readonly blink = signal(false);

  constructor() {
    afterNextRender(() => this.load());
    // Cada aviso do servidor (OS nova, mudança de etapa, posição) recarrega o
    // painel. O debounce junta rajadas (ex.: transferência de várias OS).
    this.live
      .events()
      .pipe(
        tap((e) => {
          this.lastEvent.set(e);
          this.blink.set(false);
          setTimeout(() => this.blink.set(true));
        }),
        debounceTime(400),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.load());
  }

  load() {
    forkJoin({ d: this.orders.dashboard(), l: this.collaborators.locations() }).subscribe(
      ({ d, l }) => {
        this.locations = l;
        this.data.set(d);
        // O <div #map> só existe depois que o @if renderiza com dados.
        setTimeout(() => this.renderMap());
      },
    );
  }

  private renderMap() {
    const el = this.mapEl()?.nativeElement;
    const d = this.data();
    if (!el || !d) return;
    if (!this.map || this.map.getContainer() !== el) {
      this.map?.remove();
      this.map = L.map(el, { zoomControl: true }).setView(DEFAULT_CENTER, 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
      this.fitted = false;
    }
    this.layer.clearLayers();
    const points: L.LatLngTuple[] = [];
    for (const m of buildMarkers(d.upcoming, this.locations)) {
      const p: L.LatLngTuple = [m.latitude, m.longitude];
      points.push(p);
      L.circleMarker(p, {
        radius: m.radius,
        color: m.kind === 'collaborator' ? '#1F2A33' : m.color,
        fillColor: m.color,
        fillOpacity: m.kind === 'collaborator' ? 1 : 0.9,
        weight: m.kind === 'collaborator' ? 3 : 2,
      })
        .bindPopup(m.popup)
        .addTo(this.layer);
    }
    if (points.length && !this.fitted) {
      this.map.fitBounds(L.latLngBounds(points).pad(0.2), { maxZoom: 15 });
      this.fitted = true;
    }
  }

  ngOnDestroy() {
    this.map?.remove();
  }
}
