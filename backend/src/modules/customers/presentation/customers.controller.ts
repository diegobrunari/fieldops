import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../identity/domain/user.entity';
import { Roles } from '../../identity/presentation/auth.decorators';
import {
  CreateCustomerUseCase,
  GetCustomerUseCase,
  ListCustomersUseCase,
  SetCustomerActiveUseCase,
  UpdateCustomerUseCase,
} from '../application/use-cases';
import { CustomerDto, CustomerListQuery, SetActiveDto } from './customer.dto';

@ApiTags('customers')
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.MANAGER)
@Controller('customers')
export class CustomersController {
  constructor(
    private readonly createUc: CreateCustomerUseCase,
    private readonly updateUc: UpdateCustomerUseCase,
    private readonly getUc: GetCustomerUseCase,
    private readonly listUc: ListCustomersUseCase,
    private readonly setActiveUc: SetCustomerActiveUseCase,
  ) {}

  @Get()
  list(@Query() q: CustomerListQuery) {
    return this.listUc.execute({
      page: q.page,
      pageSize: q.pageSize,
      search: q.search,
      active: q.active,
    });
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.getUc.execute(id);
  }

  @Post()
  create(@Body() dto: CustomerDto) {
    return this.createUc.execute(dto);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CustomerDto) {
    return this.updateUc.execute(id, dto);
  }

  @Patch(':id/active')
  setActive(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetActiveDto) {
    return this.setActiveUc.execute(id, dto.active);
  }
}
