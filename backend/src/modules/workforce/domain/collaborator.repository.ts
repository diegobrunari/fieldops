import { PageQuery, Paginated } from '../../../shared/application/pagination';
import { Collaborator } from './collaborator.entity';

export interface CollaboratorFilter extends PageQuery {
  search?: string;
  active?: boolean;
}

export abstract class CollaboratorRepository {
  abstract findById(id: string): Promise<Collaborator | null>;
  abstract findByEmail(email: string): Promise<Collaborator | null>;
  abstract list(filter: CollaboratorFilter): Promise<Paginated<Collaborator>>;
  abstract listWithLocation(): Promise<Collaborator[]>;
  abstract save(collaborator: Collaborator): Promise<void>;
}
