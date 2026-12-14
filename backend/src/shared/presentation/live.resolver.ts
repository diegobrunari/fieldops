import { Injectable } from '@nestjs/common';
import {
  Field,
  ObjectType,
  registerEnumType,
  Resolver,
  Subscription,
} from '@nestjs/graphql';
import { PubSub } from 'graphql-subscriptions';
import { UserRole } from '../../modules/identity/domain/user.entity';
import { Roles } from '../../modules/identity/presentation/auth.decorators';
import { LiveEvents } from '../application/live-events';
import type { LiveEvent, LiveEventType } from '../application/live-events';

const TOPIC = 'liveUpdates';

enum LiveEventKind {
  ORDER_CREATED = 'ORDER_CREATED',
  ORDER_UPDATED = 'ORDER_UPDATED',
  LOCATION_UPDATED = 'LOCATION_UPDATED',
}
registerEnumType(LiveEventKind, { name: 'LiveEventType' });

@ObjectType('LiveEvent')
class LiveEventType_ {
  @Field(() => LiveEventKind) type!: LiveEventType;
  @Field() message!: string;
  @Field() at!: string;
}

/**
 * PubSub em memória: suficiente para uma instância da API. Com várias
 * instâncias, troca-se por Redis PubSub sem mexer nos casos de uso.
 */
@Injectable()
export class PubSubLiveEvents extends LiveEvents {
  readonly pubSub = new PubSub<Record<string, { liveUpdates: LiveEvent }>>();

  publish(type: LiveEventType, message: string): void {
    void this.pubSub.publish(TOPIC, {
      liveUpdates: { type, message, at: new Date().toISOString() },
    });
  }
}

@Resolver()
export class LiveResolver {
  constructor(private readonly events: PubSubLiveEvents) {}

  /** Painel do gestor escuta OS novas/alteradas e posições dos técnicos. */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Subscription(() => LiveEventType_)
  liveUpdates() {
    return this.events.pubSub.asyncIterableIterator(TOPIC);
  }
}
