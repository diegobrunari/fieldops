/** Tipos espelhando o schema GraphQL da API (backend/schema.gql). */

export type UserRole = 'ADMIN' | 'MANAGER' | 'TECHNICIAN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  collaboratorId: string | null;
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Collaborator {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  jobTitle: string;
  skills: string[];
  active: boolean;
  hasAccess?: boolean;
  lastLocation: { latitude: number; longitude: number; at: string } | null;
}

export interface CollaboratorInput {
  name: string;
  email: string;
  phone?: string;
  jobTitle: string;
  skills?: string[];
  accessPassword?: string;
}

export interface Address {
  street: string;
  number: string;
  complement: string | null;
  district: string;
  city: string;
  state: string;
  zipCode: string;
  latitude: number | null;
  longitude: number | null;
}

export interface Customer {
  id: string;
  name: string;
  document: string | null;
  documentType: 'CPF' | 'CNPJ' | null;
  email: string | null;
  phone: string | null;
  address: Address;
  notes: string | null;
  active: boolean;
}

export interface CustomerInput {
  name: string;
  document?: string;
  email?: string;
  phone?: string;
  notes?: string;
  address: {
    street: string;
    number: string;
    complement?: string;
    district: string;
    city: string;
    state: string;
    zipCode: string;
    latitude?: number;
    longitude?: number;
  };
}

export type OrderStatus =
  'OPEN' | 'SCHEDULED' | 'EN_ROUTE' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type OrderPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface ServiceOrder {
  id: string;
  number: number;
  code: string;
  title: string;
  description: string | null;
  priority: OrderPriority;
  status: OrderStatus;
  estimatedMinutes: number;
  scheduledFor: string | null;
  customer: {
    id: string;
    name: string;
    phone: string | null;
    address: string;
    latitude: number | null;
    longitude: number | null;
  };
  collaborator: { id: string; name: string } | null;
  checkIn: {
    at: string;
    latitude: number | null;
    longitude: number | null;
    distanceMeters: number | null;
  } | null;
  checkOut: { at: string; latitude: number | null; longitude: number | null } | null;
  workedMinutes: number | null;
  completionNotes: string | null;
  completionReceivedBy: string | null;
  cancellationReason: string | null;
  createdAt: string;
}

export interface ServiceOrderDetail extends ServiceOrder {
  history: {
    id: string;
    from: OrderStatus | null;
    to: OrderStatus;
    at: string;
    byUser: string;
    note: string | null;
  }[];
}

export interface ServiceOrderInput {
  title: string;
  description?: string;
  customerId: string;
  priority: OrderPriority;
  estimatedMinutes: number;
  collaboratorId?: string;
  scheduledFor?: string;
}

export interface Dashboard {
  countsByStatus: Record<OrderStatus, number>;
  today: { scheduled: number; completed: number; late: number };
  avgWorkedMinutesLast30Days: number | null;
  workload: { collaboratorId: string; name: string; open: number; completedToday: number }[];
  upcoming: ServiceOrder[];
}

/** Erro já normalizado pelo errorInterceptor. */
export interface ApiError {
  code: string;
  message: string;
}

export interface GraphqlResponse {
  data?: unknown;
  errors?: { message: string; extensions?: { code?: string; status?: number } }[];
}

/** Aviso do servidor para o painel ao vivo (GraphQL subscription). */
export interface LiveEvent {
  type: 'ORDER_CREATED' | 'ORDER_UPDATED' | 'LOCATION_UPDATED';
  message: string;
  at: string;
}
