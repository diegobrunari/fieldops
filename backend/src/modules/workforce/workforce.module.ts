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
import { CollaboratorsController } from './presentation/collaborators.controller';

/** Equipe de campo (colaboradores). */
@Module({
  imports: [TypeOrmModule.forFeature([CollaboratorOrmEntity]), IdentityModule],
  controllers: [CollaboratorsController],
  providers: [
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
  ],
})
export class WorkforceModule {}
