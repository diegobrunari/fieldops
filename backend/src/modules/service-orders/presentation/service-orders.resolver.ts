import { ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  Field,
  Float,
  ID,
  InputType,
  Int,
  Mutation,
  ObjectType,
  Query,
  registerEnumType,
  Resolver,
} from '@nestjs/graphql';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Paginated } from '../../../shared/presentation/graphql';
import { UserRole } from '../../identity/domain/user.entity';
import {
  type AuthUser,
  CurrentUser,
  Roles,
} from '../../identity/presentation/auth.decorators';
import { CollaboratorType } from '../../workforce/presentation/collaborators.resolver';
import {
  Actor,
  CollaboratorHandover,
  ServiceOrderCommands,
  ServiceOrderQueries,
} from '../application/use-cases';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from '../domain/service-order-status';

registerEnumType(ServiceOrderStatus, { name: 'ServiceOrderStatus' });
registerEnumType(ServiceOrderPriority, { name: 'ServiceOrderPriority' });

// ---------- Tipos de saída ----------

@ObjectType()
class OrderCustomer {
  @Field(() => ID) id!: string;
  @Field() name!: string;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field() address!: string;
  @Field(() => Float, { nullable: true }) latitude!: number | null;
  @Field(() => Float, { nullable: true }) longitude!: number | null;
}

@ObjectType()
class OrderCollaborator {
  @Field(() => ID) id!: string;
  @Field() name!: string;
}

@ObjectType()
class CheckIn {
  @Field() at!: string;
  @Field(() => Float, { nullable: true }) latitude!: number | null;
  @Field(() => Float, { nullable: true }) longitude!: number | null;
  @Field(() => Int, {
    nullable: true,
    description: 'Distância (m) entre o check-in e o cliente',
  })
  distanceMeters!: number | null;
}

@ObjectType()
class CheckOut {
  @Field() at!: string;
  @Field(() => Float, { nullable: true }) latitude!: number | null;
  @Field(() => Float, { nullable: true }) longitude!: number | null;
}

@ObjectType('ServiceOrder')
class ServiceOrderType {
  @Field(() => ID) id!: string;
  @Field(() => Int) number!: number;
  @Field({ description: 'Ex.: OS-000123' }) code!: string;
  @Field() title!: string;
  @Field(() => String, { nullable: true }) description!: string | null;
  @Field(() => ServiceOrderPriority) priority!: ServiceOrderPriority;
  @Field(() => ServiceOrderStatus) status!: ServiceOrderStatus;
  @Field(() => Int) estimatedMinutes!: number;
  @Field(() => String, { nullable: true }) scheduledFor!: string | null;
  @Field(() => OrderCustomer) customer!: OrderCustomer;
  @Field(() => OrderCollaborator, { nullable: true })
  collaborator!: OrderCollaborator | null;
  @Field(() => CheckIn, { nullable: true }) checkIn!: CheckIn | null;
  @Field(() => CheckOut, { nullable: true }) checkOut!: CheckOut | null;
  @Field(() => Int, { nullable: true }) workedMinutes!: number | null;
  @Field(() => String, { nullable: true }) completionNotes!: string | null;
  @Field(() => String, {
    nullable: true,
    description: 'Quem acompanhou o atendimento no cliente',
  })
  completionReceivedBy!: string | null;
  @Field(() => String, { nullable: true }) cancellationReason!: string | null;
  @Field() createdAt!: string;
  @Field() updatedAt!: string;
}

@ObjectType()
class HistoryEntry {
  @Field(() => ID) id!: string;
  @Field(() => ServiceOrderStatus, { nullable: true })
  from!: ServiceOrderStatus | null;
  @Field(() => ServiceOrderStatus) to!: ServiceOrderStatus;
  @Field() at!: string;
  @Field() byUser!: string;
  @Field(() => String, { nullable: true }) note!: string | null;
}

@ObjectType('ServiceOrderDetail')
class ServiceOrderDetailType extends ServiceOrderType {
  @Field(() => [HistoryEntry]) history!: HistoryEntry[];
}

@ObjectType()
class ServiceOrderPage extends Paginated(ServiceOrderType) {}

@ObjectType()
class StatusCounts {
  @Field(() => Int) OPEN!: number;
  @Field(() => Int) SCHEDULED!: number;
  @Field(() => Int) EN_ROUTE!: number;
  @Field(() => Int) IN_PROGRESS!: number;
  @Field(() => Int) COMPLETED!: number;
  @Field(() => Int) CANCELLED!: number;
}

@ObjectType()
class TodayStats {
  @Field(() => Int) scheduled!: number;
  @Field(() => Int) completed!: number;
  @Field(() => Int) late!: number;
}

@ObjectType()
class Workload {
  @Field(() => ID) collaboratorId!: string;
  @Field() name!: string;
  @Field(() => Int) open!: number;
  @Field(() => Int) completedToday!: number;
}

@ObjectType()
class Dashboard {
  @Field(() => StatusCounts) countsByStatus!: StatusCounts;
  @Field(() => TodayStats) today!: TodayStats;
  @Field(() => Int, { nullable: true })
  avgWorkedMinutesLast30Days!: number | null;
  @Field(() => [Workload]) workload!: Workload[];
  @Field(() => [ServiceOrderType]) upcoming!: ServiceOrderType[];
}

// ---------- Entradas ----------

@InputType()
class CreateServiceOrderInput {
  @Field() @IsString() @Length(3, 160) title!: string;
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 4000)
  description?: string;
  @Field(() => ID) @IsUUID() customerId!: string;
  @Field(() => ServiceOrderPriority)
  @IsEnum(ServiceOrderPriority)
  priority!: ServiceOrderPriority;
  @Field(() => Int) @IsInt() @Min(5) @Max(24 * 60) estimatedMinutes!: number;
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  collaboratorId?: string;
  @Field({ nullable: true })
  @IsOptional()
  @IsDateString()
  scheduledFor?: string;
}

@InputType()
class AssignInput {
  @Field(() => ID) @IsUUID() collaboratorId!: string;
  @Field() @IsDateString() scheduledFor!: string;
}

/** GPS do aparelho; opcional porque o técnico pode negar a permissão. */
@InputType()
class CoordsInput {
  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsLatitude()
  latitude?: number;
  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsLongitude()
  longitude?: number;
}

@InputType()
class CompleteInput extends CoordsInput {
  @Field() @IsString() @Length(3, 4000) notes!: string;
  @Field({ description: 'Quem acompanhou o atendimento no cliente' })
  @IsString()
  @Length(2, 120)
  receivedBy!: string;
}

@InputType()
class CancelInput {
  @Field() @IsString() @Length(3, 1000) reason!: string;
}

@InputType()
class ServiceOrderFilter {
  @Field(() => Int, { defaultValue: 1 }) @IsInt() @Min(1) page = 1;
  @Field(() => Int, { defaultValue: 20 })
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
  @Field({ nullable: true }) @IsOptional() @IsString() search?: string;
  @Field(() => [ServiceOrderStatus], { nullable: true })
  @IsOptional()
  @IsEnum(ServiceOrderStatus, { each: true })
  status?: ServiceOrderStatus[];
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  collaboratorId?: string;
  @Field({ nullable: true }) @IsOptional() @IsDateString() from?: string;
  @Field({ nullable: true }) @IsOptional() @IsDateString() to?: string;
}

const toActor = (u: AuthUser): Actor => ({
  userId: u.id,
  role: u.role,
  collaboratorId: u.collaboratorId,
});

// ---------- Resolver ----------

@Resolver(() => ServiceOrderType)
export class ServiceOrdersResolver {
  constructor(
    private readonly commands: ServiceOrderCommands,
    private readonly queries: ServiceOrderQueries,
    private readonly handover: CollaboratorHandover,
  ) {}

  @Query(() => ServiceOrderPage)
  serviceOrders(
    @Args('filter', { type: () => ServiceOrderFilter, nullable: true })
    filter: ServiceOrderFilter | null,
    @CurrentUser() user: AuthUser,
  ) {
    const f = filter ?? new ServiceOrderFilter();
    return this.queries.list(
      {
        page: f.page,
        pageSize: f.pageSize,
        search: f.search,
        status: f.status,
        collaboratorId: f.collaboratorId,
        from: f.from ? new Date(f.from) : undefined,
        to: f.to ? new Date(f.to) : undefined,
      },
      toActor(user),
    );
  }

  @Query(() => ServiceOrderDetailType)
  serviceOrder(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.queries.get(id, toActor(user));
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Query(() => Dashboard)
  dashboard(
    @Args('tzOffset', {
      type: () => Int,
      defaultValue: 180,
      description: 'Date.getTimezoneOffset() do navegador',
    })
    tzOffset: number,
  ) {
    return this.queries.dashboard(tzOffset);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Mutation(() => ServiceOrderDetailType)
  createServiceOrder(
    @Args('input') input: CreateServiceOrderInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.create(input, toActor(user));
  }

  @Mutation(() => ServiceOrderDetailType)
  assignServiceOrder(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: AssignInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(id, { type: 'assign', ...input }, toActor(user));
  }

  @Mutation(() => ServiceOrderDetailType)
  startRoute(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(id, { type: 'start-route' }, toActor(user));
  }

  @Mutation(() => ServiceOrderDetailType)
  checkIn(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('coords', { type: () => CoordsInput, nullable: true })
    coords: CoordsInput | null,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(
      id,
      { type: 'check-in', coords: coords ?? {} },
      toActor(user),
    );
  }

  @Mutation(() => ServiceOrderDetailType)
  completeServiceOrder(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: CompleteInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(
      id,
      {
        type: 'complete',
        notes: input.notes,
        receivedBy: input.receivedBy,
        coords: input,
      },
      toActor(user),
    );
  }

  @Mutation(() => ServiceOrderDetailType)
  cancelServiceOrder(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: CancelInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(
      id,
      { type: 'cancel', reason: input.reason },
      toActor(user),
    );
  }

  /**
   * Inativa o técnico. Se ele tiver OS agendadas, `replacementId` indica quem
   * assume; se estiver em atendimento, a operação é recusada.
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Mutation(() => CollaboratorType)
  deactivateCollaborator(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('replacementId', { type: () => ID, nullable: true })
    replacementId: string | null,
    @CurrentUser() user: AuthUser,
  ) {
    return this.handover.deactivate(
      id,
      replacementId ?? undefined,
      toActor(user),
    );
  }
}
