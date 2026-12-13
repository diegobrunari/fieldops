import { ServiceOrder } from './service-order.entity';

/** Repositório de escrita: carrega/salva o agregado inteiro (com histórico). */
export abstract class ServiceOrderRepository {
  abstract findById(id: string): Promise<ServiceOrder | null>;
  abstract save(order: ServiceOrder): Promise<void>;
}
