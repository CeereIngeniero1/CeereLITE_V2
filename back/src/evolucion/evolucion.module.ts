import { Module } from '@nestjs/common';
import { OdontogramaService } from '../odontograma/odontograma.service';
import { EvolucionController } from './evolucion.controller';
import { EvolucionService } from './evolucion.service';
import { FormatosHcService } from './formatos-hc.service';

@Module({
  controllers: [EvolucionController],
  providers: [EvolucionService, FormatosHcService, OdontogramaService],
})
export class EvolucionModule {}
