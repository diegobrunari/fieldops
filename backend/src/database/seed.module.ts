import {
  Injectable,
  Logger,
  Module,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/env.validation';
import { CreateCustomerUseCase } from '../modules/customers/application/use-cases';
import { CustomersModule } from '../modules/customers/customers.module';
import {
  CreateUserUseCase,
  EnsureAdminUseCase,
} from '../modules/identity/application/use-cases';
import { UserRepository } from '../modules/identity/domain/ports';
import { UserRole } from '../modules/identity/domain/user.entity';
import { IdentityModule } from '../modules/identity/identity.module';
import {
  Actor,
  ServiceOrderCommands,
} from '../modules/service-orders/application/use-cases';
import { ServiceOrderPriority as P } from '../modules/service-orders/domain/service-order-status';
import { ServiceOrdersModule } from '../modules/service-orders/service-orders.module';
import {
  CreateCollaboratorUseCase,
  ReportLocationUseCase,
} from '../modules/workforce/application/use-cases';
import { WorkforceModule } from '../modules/workforce/workforce.module';

/**
 * Na primeira subida (banco sem usuários) cria o admin e, se SEED_DEMO_DATA=true,
 * dados de demonstração usando os próprios casos de uso.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Seed');

  constructor(
    private readonly config: ConfigService<AppConfig, true>,
    private readonly ensureAdmin: EnsureAdminUseCase,
    private readonly users: UserRepository,
    private readonly createUser: CreateUserUseCase,
    private readonly createCustomer: CreateCustomerUseCase,
    private readonly createCollaborator: CreateCollaboratorUseCase,
    private readonly reportLocation: ReportLocationUseCase,
    private readonly orders: ServiceOrderCommands,
  ) {}

  async onApplicationBootstrap() {
    const email = this.config.get('ADMIN_EMAIL', { infer: true });
    const created = await this.ensureAdmin.execute(
      email,
      this.config.get('ADMIN_PASSWORD', { infer: true }),
    );
    if (!created || !this.config.get('SEED_DEMO_DATA', { infer: true })) return;
    const admin = (await this.users.findByEmail(email))!;
    await this.seedDemo({
      userId: admin.id,
      role: UserRole.ADMIN,
      collaboratorId: null,
    });
    this.logger.log('Admin e dados de demonstração criados');
  }

  private async seedDemo(actor: Actor) {
    await this.createUser.execute({
      name: 'Gestora Marina',
      email: 'gestor@fieldops.local',
      password: 'Gestor@123',
      role: UserRole.MANAGER,
    });

    const customer = (
      name: string,
      street: string,
      district: string,
      zipCode: string,
      latitude: number,
      longitude: number,
    ) =>
      this.createCustomer.execute({
        name,
        phone: '(11) 3333-1000',
        address: {
          street,
          number: '100',
          district,
          city: 'São Paulo',
          state: 'SP',
          zipCode,
          latitude,
          longitude,
        },
      });
    const padaria = await customer(
      'Padaria Pão Dourado',
      'Av. Paulista',
      'Bela Vista',
      '01310-200',
      -23.5614,
      -46.6559,
    );
    const clinica = await customer(
      'Clínica Sorriso',
      'Rua Augusta',
      'Consolação',
      '01304-001',
      -23.554,
      -46.658,
    );
    const mercado = await customer(
      'Mercado Bom Preço',
      'Rua dos Pinheiros',
      'Pinheiros',
      '05422-001',
      -23.5671,
      -46.6927,
    );
    const escritorio = await customer(
      'Escritório Alfa Contabilidade',
      'Rua da Mooca',
      'Mooca',
      '03104-002',
      -23.5587,
      -46.5996,
    );

    const tech = (name: string, email: string, jobTitle: string) =>
      this.createCollaborator.execute({
        name,
        email,
        jobTitle,
        accessPassword: 'Tecnico@123',
      });
    const carlos = await tech(
      'Carlos Silva',
      'carlos@fieldops.local',
      'Técnico de refrigeração',
    );
    const ana = await tech('Ana Souza', 'ana@fieldops.local', 'Eletricista');
    const joao = await tech(
      'João Pereira',
      'joao@fieldops.local',
      'Técnico de redes',
    );
    await this.reportLocation.execute(carlos.id, -23.5605, -46.6533);
    await this.reportLocation.execute(ana.id, -23.5689, -46.6481);
    await this.reportLocation.execute(joao.id, -23.5505, -46.6333);

    const inHours = (h: number) =>
      new Date(Date.now() + h * 3600_000).toISOString();
    const order = (
      title: string,
      customerId: string,
      priority: P,
      collaboratorId?: string,
      hours = 1,
    ) =>
      this.orders.create(
        {
          title,
          customerId,
          priority,
          estimatedMinutes: 60,
          collaboratorId,
          scheduledFor: collaboratorId ? inHours(hours) : undefined,
        },
        actor,
      );

    await order('Instalação de ponto de rede', escritorio.id, P.LOW);
    await order(
      'Manutenção preventiva do ar-condicionado',
      padaria.id,
      P.MEDIUM,
      carlos.id,
      2,
    );

    const enRoute = await order(
      'Câmara fria sem refrigerar',
      mercado.id,
      P.URGENT,
      carlos.id,
      0.5,
    );
    await this.orders.run(enRoute.id, { type: 'start-route' }, actor);

    const inProgress = await order(
      'Wi-Fi caindo no escritório',
      escritorio.id,
      P.HIGH,
      joao.id,
      -0.5,
    );
    await this.orders.run(
      inProgress.id,
      { type: 'check-in', coords: { latitude: -23.5589, longitude: -46.5999 } },
      actor,
    );

    const done = await order(
      'Revisão elétrica geral',
      clinica.id,
      P.MEDIUM,
      ana.id,
      -3,
    );
    await this.orders.run(done.id, { type: 'check-in', coords: {} }, actor);
    await this.orders.run(
      done.id,
      { type: 'complete', notes: 'Dois disjuntores substituídos.', coords: {} },
      actor,
    );
  }
}

@Module({
  imports: [
    IdentityModule,
    CustomersModule,
    WorkforceModule,
    ServiceOrdersModule,
  ],
  providers: [SeedService],
})
export class SeedModule {}
