import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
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

/** Remove undefined/'' para não poluir a query string. */
function params(obj: Record<string, unknown>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === '') continue;
    p = p.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  return p;
}

export interface ListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  active?: boolean;
}

@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/customers';

  list(q: ListQuery = {}) {
    return this.http.get<Page<Customer>>(this.base, { params: params({ ...q }) });
  }
  create(input: CustomerInput) {
    return this.http.post<Customer>(this.base, input);
  }
  update(id: string, input: CustomerInput) {
    return this.http.put<Customer>(`${this.base}/${id}`, input);
  }
  setActive(id: string, active: boolean) {
    return this.http.patch<Customer>(`${this.base}/${id}/active`, { active });
  }
}

@Injectable({ providedIn: 'root' })
export class CollaboratorsApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/collaborators';

  list(q: ListQuery = {}) {
    return this.http.get<Page<Collaborator>>(this.base, { params: params({ ...q }) });
  }
  locations() {
    return this.http.get<Collaborator[]>(`${this.base}/locations`);
  }
  create(input: CollaboratorInput) {
    return this.http.post<Collaborator>(this.base, input);
  }
  update(id: string, input: CollaboratorInput) {
    return this.http.put<Collaborator>(`${this.base}/${id}`, input);
  }
  setActive(id: string, active: boolean) {
    return this.http.patch<Collaborator>(`${this.base}/${id}/active`, { active });
  }
  reportMyLocation(latitude: number, longitude: number) {
    return this.http.post<void>(`${this.base}/me/location`, { latitude, longitude });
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
  private readonly http = inject(HttpClient);
  private readonly base = '/api/service-orders';

  list(q: OrderQuery = {}) {
    return this.http.get<Page<ServiceOrder>>(this.base, { params: params({ ...q }) });
  }
  get(id: string) {
    return this.http.get<ServiceOrderDetail>(`${this.base}/${id}`);
  }
  dashboard() {
    return this.http.get<Dashboard>(`${this.base}/dashboard`, {
      params: params({ tzOffset: new Date().getTimezoneOffset() }),
    });
  }
  create(input: ServiceOrderInput) {
    return this.http.post<ServiceOrderDetail>(this.base, input);
  }
  assign(id: string, collaboratorId: string, scheduledFor: string) {
    return this.http.post<ServiceOrderDetail>(`${this.base}/${id}/assign`, {
      collaboratorId,
      scheduledFor,
    });
  }
  startRoute(id: string) {
    return this.http.post<ServiceOrderDetail>(`${this.base}/${id}/start-route`, {});
  }
  checkIn(id: string, coords: Coords) {
    return this.http.post<ServiceOrderDetail>(`${this.base}/${id}/check-in`, coords);
  }
  complete(id: string, notes: string, coords: Coords) {
    return this.http.post<ServiceOrderDetail>(`${this.base}/${id}/complete`, { notes, ...coords });
  }
  cancel(id: string, reason: string) {
    return this.http.post<ServiceOrderDetail>(`${this.base}/${id}/cancel`, { reason });
  }
}
