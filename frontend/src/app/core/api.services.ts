import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  Collaborator,
  CollaboratorInput,
  Customer,
  CustomerInput,
  Dashboard,
  OrderStatus,
  Page,
  ServiceOrder,
  ServiceOrderDetail,
  ServiceOrderInput,
} from './models';

export const GRAPHQL_URL = '/api/graphql';

/**
 * Cliente GraphQL mínimo: um POST com { query, variables }. Não usamos Apollo
 * Client no front porque não precisamos de cache normalizado nem subscriptions;
 * o HttpClient + interceptors já cobrem token e erros.
 * Erros GraphQL (HTTP 200 com `errors`) são convertidos no errorInterceptor.
 */
@Injectable({ providedIn: 'root' })
export class GraphqlClient {
  private readonly http = inject(HttpClient);

  /** Executa a operação e devolve o primeiro campo de `data` (cada operação aqui tem um só). */
  request<T>(query: string, variables: Record<string, unknown> = {}): Observable<T> {
    return this.http
      .post<{ data: Record<string, T> }>(GRAPHQL_URL, { query, variables: clean(variables) })
      .pipe(map((res) => Object.values(res.data)[0]));
  }
}

/** Remove null/'' para não mandar campos vazios (o backend valida o que chega). */
function clean(obj: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(
    JSON.stringify(obj, (_k, v: unknown) => (v === '' || v === null ? undefined : v)),
  ) as Record<string, unknown>;
}

// ---------- Seleções de campos (espelham models.ts) ----------

const CUSTOMER = `id name document documentType email phone notes active
  address { street number complement district city state zipCode latitude longitude }`;

const COLLABORATOR = `id name email phone jobTitle skills active
  lastLocation { latitude longitude at }`;

const ORDER = `id number code title description priority status estimatedMinutes scheduledFor
  customer { id name phone address latitude longitude }
  collaborator { id name }
  checkIn { at latitude longitude distanceMeters }
  checkOut { at latitude longitude }
  workedMinutes completionNotes completionReceivedBy cancellationReason createdAt`;

const ORDER_DETAIL = `${ORDER} history { id from to at byUser note }`;

const page = (fields: string) => `items { ${fields} } total page pageSize`;

export interface ListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  active?: boolean;
}

@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly gql = inject(GraphqlClient);

  list(filter: ListQuery = {}) {
    return this.gql.request<Page<Customer>>(
      `query($filter: CustomerFilter) { customers(filter: $filter) { ${page(CUSTOMER)} } }`,
      { filter },
    );
  }
  create(input: CustomerInput) {
    return this.gql.request<Customer>(
      `mutation($input: CustomerInput!) { createCustomer(input: $input) { ${CUSTOMER} } }`,
      { input },
    );
  }
  update(id: string, input: CustomerInput) {
    return this.gql.request<Customer>(
      `mutation($id: ID!, $input: CustomerInput!) { updateCustomer(id: $id, input: $input) { ${CUSTOMER} } }`,
      { id, input },
    );
  }
  setActive(id: string, active: boolean) {
    return this.gql.request<Customer>(
      `mutation($id: ID!, $active: Boolean!) { setCustomerActive(id: $id, active: $active) { ${CUSTOMER} } }`,
      { id, active },
    );
  }
}

@Injectable({ providedIn: 'root' })
export class CollaboratorsApi {
  private readonly gql = inject(GraphqlClient);

  list(filter: ListQuery = {}) {
    return this.gql.request<Page<Collaborator>>(
      `query($filter: CollaboratorFilter) { collaborators(filter: $filter) { ${page(COLLABORATOR)} } }`,
      { filter },
    );
  }
  locations() {
    return this.gql.request<Collaborator[]>(`{ collaboratorLocations { ${COLLABORATOR} } }`);
  }
  create(input: CollaboratorInput) {
    return this.gql.request<Collaborator>(
      `mutation($input: CreateCollaboratorInput!) { createCollaborator(input: $input) { ${COLLABORATOR} } }`,
      { input },
    );
  }
  update(id: string, input: CollaboratorInput) {
    // accessPassword só existe na criação.
    const { accessPassword: _ignored, ...data } = input;
    return this.gql.request<Collaborator>(
      `mutation($id: ID!, $input: CollaboratorInput!) { updateCollaborator(id: $id, input: $input) { ${COLLABORATOR} } }`,
      { id, input: data },
    );
  }
  reactivate(id: string) {
    return this.gql.request<Collaborator>(
      `mutation($id: ID!) { reactivateCollaborator(id: $id) { ${COLLABORATOR} } }`,
      { id },
    );
  }
  /** Inativa; se houver OS agendadas, `replacementId` diz quem assume. */
  deactivate(id: string, replacementId?: string) {
    return this.gql.request<Collaborator>(
      `mutation($id: ID!, $replacementId: ID) {
        deactivateCollaborator(id: $id, replacementId: $replacementId) { ${COLLABORATOR} }
      }`,
      { id, replacementId },
    );
  }
  reportMyLocation(latitude: number, longitude: number) {
    return this.gql.request<boolean>(
      `mutation($input: LocationInput!) { reportMyLocation(input: $input) }`,
      { input: { latitude, longitude } },
    );
  }
}

export interface OrderQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: OrderStatus[];
  collaboratorId?: string;
  from?: string;
  to?: string;
}

export interface Coords {
  latitude?: number;
  longitude?: number;
}

@Injectable({ providedIn: 'root' })
export class ServiceOrdersApi {
  private readonly gql = inject(GraphqlClient);

  list(filter: OrderQuery = {}) {
    return this.gql.request<Page<ServiceOrder>>(
      `query($filter: ServiceOrderFilter) { serviceOrders(filter: $filter) { ${page(ORDER)} } }`,
      { filter: { ...filter, status: filter.status?.length ? filter.status : undefined } },
    );
  }
  get(id: string) {
    return this.gql.request<ServiceOrderDetail>(
      `query($id: ID!) { serviceOrder(id: $id) { ${ORDER_DETAIL} } }`,
      { id },
    );
  }
  dashboard() {
    return this.gql.request<Dashboard>(
      `query($tz: Int!) { dashboard(tzOffset: $tz) {
        countsByStatus { OPEN SCHEDULED EN_ROUTE IN_PROGRESS COMPLETED CANCELLED }
        today { scheduled completed late }
        avgWorkedMinutesLast30Days
        workload { collaboratorId name open completedToday }
        upcoming { ${ORDER} }
      } }`,
      { tz: new Date().getTimezoneOffset() },
    );
  }
  create(input: ServiceOrderInput) {
    return this.gql.request<ServiceOrderDetail>(
      `mutation($input: CreateServiceOrderInput!) { createServiceOrder(input: $input) { ${ORDER_DETAIL} } }`,
      { input },
    );
  }
  assign(id: string, collaboratorId: string, scheduledFor: string) {
    return this.gql.request<ServiceOrderDetail>(
      `mutation($id: ID!, $input: AssignInput!) { assignServiceOrder(id: $id, input: $input) { ${ORDER_DETAIL} } }`,
      { id, input: { collaboratorId, scheduledFor } },
    );
  }
  startRoute(id: string) {
    return this.gql.request<ServiceOrderDetail>(
      `mutation($id: ID!) { startRoute(id: $id) { ${ORDER_DETAIL} } }`,
      { id },
    );
  }
  checkIn(id: string, coords: Coords) {
    return this.gql.request<ServiceOrderDetail>(
      `mutation($id: ID!, $coords: CoordsInput) { checkIn(id: $id, coords: $coords) { ${ORDER_DETAIL} } }`,
      { id, coords },
    );
  }
  complete(id: string, notes: string, receivedBy: string, coords: Coords) {
    return this.gql.request<ServiceOrderDetail>(
      `mutation($id: ID!, $input: CompleteInput!) { completeServiceOrder(id: $id, input: $input) { ${ORDER_DETAIL} } }`,
      { id, input: { notes, receivedBy, ...coords } },
    );
  }
  cancel(id: string, reason: string) {
    return this.gql.request<ServiceOrderDetail>(
      `mutation($id: ID!, $input: CancelInput!) { cancelServiceOrder(id: $id, input: $input) { ${ORDER_DETAIL} } }`,
      { id, input: { reason } },
    );
  }
}
