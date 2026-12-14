/**
 * Avisos "ao vivo" para o painel do gestor (mapa e contadores).
 * Os casos de uso só dizem O QUE aconteceu; como o aviso chega ao navegador
 * (hoje, GraphQL subscription via WebSocket) é detalhe da camada de apresentação.
 */
export type LiveEventType =
  'ORDER_CREATED' | 'ORDER_UPDATED' | 'LOCATION_UPDATED';

export interface LiveEvent {
  type: LiveEventType;
  /** Frase curta, já em português, para mostrar no painel. */
  message: string;
  at: string;
}

export abstract class LiveEvents {
  abstract publish(type: LiveEventType, message: string): void;
}
