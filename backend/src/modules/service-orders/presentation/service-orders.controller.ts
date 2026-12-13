import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../identity/domain/user.entity';
import {
  type AuthUser,
  CurrentUser,
  Roles,
} from '../../identity/presentation/auth.decorators';
import {
  Actor,
  ServiceOrderCommands,
  ServiceOrderQueries,
} from '../application/use-cases';
import {
  AssignDto,
  CancelDto,
  CompleteDto,
  CreateServiceOrderDto,
  LocationDto,
  ServiceOrderListQuery,
} from './service-order.dto';

const toActor = (u: AuthUser): Actor => ({
  userId: u.id,
  role: u.role,
  collaboratorId: u.collaboratorId,
});

@ApiTags('service-orders')
@ApiBearerAuth()
@Controller('service-orders')
export class ServiceOrdersController {
  constructor(
    private readonly commands: ServiceOrderCommands,
    private readonly queries: ServiceOrderQueries,
  ) {}

  @Get()
  list(@Query() q: ServiceOrderListQuery, @CurrentUser() user: AuthUser) {
    return this.queries.list(
      {
        page: q.page,
        pageSize: q.pageSize,
        search: q.search,
        status: q.status,
        collaboratorId: q.collaboratorId,
        from: q.from ? new Date(q.from) : undefined,
        to: q.to ? new Date(q.to) : undefined,
      },
      toActor(user),
    );
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get('dashboard')
  dashboard(
    @Query('tzOffset', new DefaultValuePipe(180), ParseIntPipe)
    tzOffset: number,
  ) {
    return this.queries.dashboard(tzOffset);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.queries.get(id, toActor(user));
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post()
  create(@Body() dto: CreateServiceOrderDto, @CurrentUser() user: AuthUser) {
    return this.commands.create(dto, toActor(user));
  }

  @Post(':id/assign')
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(id, { type: 'assign', ...dto }, toActor(user));
  }

  @Post(':id/start-route')
  startRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(id, { type: 'start-route' }, toActor(user));
  }

  @Post(':id/check-in')
  checkIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LocationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(
      id,
      { type: 'check-in', coords: dto },
      toActor(user),
    );
  }

  @Post(':id/complete')
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(
      id,
      { type: 'complete', notes: dto.notes, coords: dto },
      toActor(user),
    );
  }

  @Post(':id/cancel')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commands.run(
      id,
      { type: 'cancel', reason: dto.reason },
      toActor(user),
    );
  }
}
