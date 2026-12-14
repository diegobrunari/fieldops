import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityModule } from '../identity/identity.module';
import {
  CreateCollaboratorUseCase,
  ListCollaboratorsUseCase,
  ReportLocationUseCase,
  SetCollaboratorActiveUseCase,
  UpdateCollaboratorUseCase,
} from './application/use-cases';
import { CollaboratorRepository } from './domain/collaborator.repository';
import {
  CollaboratorOrmEntity,
  TypeOrmCollaboratorRepository,
} from './infrastructure/collaborator.persistence';
import { CollaboratorsResolver } from './presentation/collaborators.resolver';

/** Equipe de campo (colaboradores). */
@Module({
  imports: [TypeOrmModule.forFeature([CollaboratorOrmEntity]), IdentityModule],
  providers: [
    CollaboratorsResolver,
    {
      provide: CollaboratorRepository,
      useClass: TypeOrmCollaboratorRepository,
    },
    CreateCollaboratorUseCase,
    UpdateCollaboratorUseCase,
    ListCollaboratorsUseCase,
    SetCollaboratorActiveUseCase,
    ReportLocationUseCase,
  ],
  exports: [
    CollaboratorRepository,
    CreateCollaboratorUseCase,
    ReportLocationUseCase,
    SetCollaboratorActiveUseCase,
  ],
})
export class WorkforceModule {}
