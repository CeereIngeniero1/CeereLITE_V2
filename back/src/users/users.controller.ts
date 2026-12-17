import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CreateEntidadDto } from './dto/create-entidad.dto';
import { ListPatientsQueryDto } from './dto/list-patients-query.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * Listado paginado de pacientes.
   * Query: q, tipo, estado, page, perPage
   */
  @Get()
  list(@Query() query: ListPatientsQueryDto) {
    return this.usersService.listPatientsPaged({
      q: query.q,
      tipo: query.tipo,
      estado: query.estado,
      page: query.page,
      perPage: query.perPage,
    });
  }

  /** Ficha completa para editar en el módulo de alta */
  @Get('entidad/:documento')
  getEntidad(@Param('documento') documento: string) {
    return this.usersService.getEntidad(documento);
  }

  /** Alta de entidad/paciente estilo CeereSio (tablas Entidad*) */
  @Post('entidad')
  createEntidad(@Body() dto: CreateEntidadDto) {
    return this.usersService.createEntidad(dto);
  }

  /** Actualización de ficha (mismas secciones del módulo) */
  @Put('entidad/:documento')
  updateEntidad(
    @Param('documento') documento: string,
    @Body() dto: CreateEntidadDto,
  ) {
    return this.usersService.updateEntidad(documento, dto);
  }
}
