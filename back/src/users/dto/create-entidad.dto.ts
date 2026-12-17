import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Alta de paciente/entidad compatible con CeereSio (tablas Entidad*). */
export class CreateEntidadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  documentoEmpresa: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  documentoProfesional: string;

  /* —— Información General (Entidad) —— */
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  documento: string;

  @Type(() => Number)
  @IsInt()
  idTipoDocumento: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  primerApellido: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  segundoApellido?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  primerNombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  segundoNombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  codigoHistoria?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  observaciones?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  noContrato?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  registroMedico?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idCiudadExpedicion?: number;

  /* —— Información Complementaria (EntidadIII + 1888) —— */
  @IsOptional()
  @IsString()
  fechaNacimiento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  edad?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idSexo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idEstadoCivil?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idZonaResidencia?: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  acompanante?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  telAcompanante?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idParentescoResponsable?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  documentoResponsable?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idEtnia?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idIdentidadGenero?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  talla?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  peso?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idDiscapacidad?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  comunidadEtnica?: string;

  @IsOptional()
  @IsString()
  @MaxLength(90)
  alergias?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  alergeno?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idPaisNacionalidad?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idPaisResidencia?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idMunicipioResidencia?: number;

  /* —— Dirección Personal (EntidadII) —— */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  direccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  telefono1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  telefono2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  telefonoCelular?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  email?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idCiudadDireccion?: number;

  /* —— Información Laboral (EntidadIV) —— */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  laboralDireccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  laboralTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  laboralFax?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  laboralEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  laboralCodigoPostal?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  laboralIdCiudad?: number;

  /* —— Información Académica (EntidadV) —— */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  academicaDireccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  academicaTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  academicaFax?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  academicaEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  academicaCodigoPostal?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  academicaIdCiudad?: number;

  /* —— Medio Que Remite (EntidadVI) —— */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  remiteNombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  remiteDireccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  remiteTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  remiteEmail?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  remiteIdCiudad?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  remiteIdOcupacion?: number;

  /* —— Grupo Familiar (EntidadVII) —— */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  familiarDocumento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  familiarIdTipoDocumento?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  familiarPrimerApellido?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  familiarSegundoApellido?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  familiarPrimerNombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  familiarSegundoNombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  familiarTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  familiarEmail?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  familiarIdParentesco?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  familiarObservaciones?: string;

  /* —— Entidad EPS (EntidadVIII) —— */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  epsDocumento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  epsIdTipoDocumento?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  epsNombres?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  epsTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  epsDireccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  epsEmail?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  epsIdCiudad?: number;

  /* —— Entidad Prepago (EntidadIX) —— */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  prepagoDocumento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  prepagoIdTipoDocumento?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  prepagoNombres?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  prepagoTelefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  prepagoDireccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  prepagoEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  prepagoEmpresa?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  prepagoIdCiudad?: number;
}
