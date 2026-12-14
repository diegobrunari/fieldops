import { inject, Injectable, signal } from '@angular/core';
import { createClient } from 'graphql-ws';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { LiveEvent } from './models';

export type LiveStatus = 'connecting' | 'live' | 'offline';

/**
 * Avisos em tempo real do servidor (GraphQL subscription sobre WebSocket,
 * protocolo graphql-ws). O token vai no connectionParams, já que WebSocket no
 * navegador não aceita cabeçalho Authorization. Se a conexão cair, o cliente
 * tenta de novo sozinho; `status` mostra o estado na tela.
 */
@Injectable({ providedIn: 'root' })
export class LiveUpdates {
  private readonly auth = inject(AuthService);
  readonly status = signal<LiveStatus>('connecting');

  events(): Observable<LiveEvent> {
    return new Observable<LiveEvent>((subscriber) => {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      const client = createClient({
        url: `${protocol}://${location.host}/api/graphql`,
        connectionParams: () => ({ authorization: `Bearer ${this.auth.token() ?? ''}` }),
        retryAttempts: Number.POSITIVE_INFINITY,
        shouldRetry: () => true,
        on: {
          connecting: () => this.status.set('connecting'),
          connected: () => this.status.set('live'),
          closed: () => this.status.set('offline'),
        },
      });
      const unsubscribe = client.subscribe<{ liveUpdates: LiveEvent }>(
        { query: 'subscription { liveUpdates { type message at } }' },
        {
          next: (res) => {
            if (res.data) subscriber.next(res.data.liveUpdates);
          },
          error: () => this.status.set('offline'),
          complete: () => subscriber.complete(),
        },
      );
      return () => {
        unsubscribe();
        void client.dispose();
      };
    });
  }
}
