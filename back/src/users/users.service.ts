import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { CreateEntidadDto } from './dto/create-entidad.dto';
import { PatientUserResponseDto } from './dto/patient-user-response.dto';

function trimOrNull(v?: string | null): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function strOrEmpty(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

function numOrEmpty(v: unknown): string {
  if (v == null || v === '') return '';
  const n = Number(v);
  return Number.isNaN(n) ? '' : String(n);
}

function toDateInput(v: unknown): string {
  if (v == null || v === '') return '';
  const d = v instanceof Date ? v : new Date(String(v));
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function calcEdad(fecha: Date): number {
  const hoy = new Date();
  let edad = hoy.getFullYear() - fecha.getFullYear();
  const m = hoy.getMonth() - fecha.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < fecha.getDate())) edad--;
  return edad < 0 ? 0 : edad;
}

function nombreCompleto(dto: CreateEntidadDto): string {
  return [
    dto.primerNombre,
    dto.segundoNombre,
    dto.primerApellido,
    dto.segundoApellido,
  ]
    .map((p) => trimOrNull(p))
    .filter(Boolean)
    .join(' ');
}

@Injectable()
export class UsersService {
  private readonly staticImagesPath: string;

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {
    this.staticImagesPath =
      this.config.getOrThrow<string>('STATIC_IMAGES_PATH');
  }

  private resolveAvatarUrl(fileName: string | null): string {
    const base = this.config
      .getOrThrow<string>('API_PUBLIC_BASE_URL')
      .replace(/\/$/, '');
    if (!fileName) {
      return `${base}/static-images/AvatarPorDefecto.png`;
    }
    const avatarPath = path.join(this.staticImagesPath, fileName);
    if (fs.existsSync(avatarPath)) {
      const stamp = fs.statSync(avatarPath).mtimeMs;
      return `${base}/static-images/${encodeURIComponent(fileName)}?t=${stamp}`;
    }
    return `${base}/static-images/AvatarPorDefecto.png`;
  }

  private mapPatientRow(
    row: Record<string, string | number | null>,
  ): PatientUserResponseDto {
    const fileName = row.avatar != null ? String(row.avatar) : null;
    const baseName = fileName
      ? path.basename(fileName.replace(/\\/g, '/'))
      : null;
    return {
      id2: String(row.id2 ?? ''),
      id: String(row.id ?? ''),
      name: String(row.name ?? ''),
      role: String(row.role ?? ''),
      team: String(row.team ?? ''),
      status: String(row.status ?? ''),
      age: row.age != null ? Number(row.age) : null,
      avatar: this.resolveAvatarUrl(baseName),
      email: row.email != null ? String(row.email) : null,
      tipoentidad: String(row.tipoentidad ?? 'N/A'),
    };
  }

  /**
   * Listado paginado de pacientes (vista Lite Cnsta ListaPaciente).
   * No carga las ~50k filas de una sola vez (evita timeout del driver).
   */
  async listPatientsPaged(opts: {
    q?: string;
    tipo?: string;
    estado?: string;
    page?: number;
    perPage?: number;
  }): Promise<{
    items: PatientUserResponseDto[];
    total: number;
    page: number;
    perPage: number;
    tipos: string[];
    estados: string[];
  }> {
    const page = Math.max(1, Number(opts.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(opts.perPage) || 10));
    const offset = (page - 1) * perPage;

    const q = String(opts.q ?? '')
      .trim()
      .replace(/[%_[\]]/g, '');
    const tipo = String(opts.tipo ?? '').trim();
    const estado = String(opts.estado ?? '').trim();

    const where: string[] = [];
    const params: unknown[] = [];
    let i = 0;
    if (q) {
      where.push(
        `(name LIKE @${i} OR id LIKE @${i} OR id2 LIKE @${i} OR ISNULL(email, N'') LIKE @${i})`,
      );
      params.push(`%${q}%`);
      i += 1;
    }
    if (tipo) {
      where.push(`tipoentidad = @${i}`);
      params.push(tipo);
      i += 1;
    }
    if (estado) {
      where.push(`status = @${i}`);
      params.push(estado);
      i += 1;
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countRows = await this.dataSource.query<{ total: number }[]>(
      `
      SELECT COUNT_BIG(1) AS total
      FROM dbo.[Lite Cnsta ListaPaciente]
      ${whereSql}
      `,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const offsetParam = i;
    const limitParam = i + 1;
    const pageParams = [...params, offset, perPage];

    const rows = await this.dataSource.query<
      Record<string, string | number | null>[]
    >(
      `
      SELECT id2, id, name, role, team, status, age, avatar, email, tipoentidad
      FROM dbo.[Lite Cnsta ListaPaciente]
      ${whereSql}
      ORDER BY name ASC
      OFFSET @${offsetParam} ROWS FETCH NEXT @${limitParam} ROWS ONLY
      `,
      pageParams,
    );

    const [tipoRows, estadoRows] = await Promise.all([
      this.dataSource.query<{ label: string }[]>(
        `
        SELECT [Descripción Tipo Entidad] AS label
        FROM dbo.[Tipo Entidad]
        WHERE NULLIF(LTRIM(RTRIM([Descripción Tipo Entidad])), N'') IS NOT NULL
        ORDER BY [Descripción Tipo Entidad]
        `,
      ),
      this.dataSource.query<{ label: string }[]>(
        `
        SELECT [Estado Entidad] AS label
        FROM dbo.[Estado Entidad]
        WHERE NULLIF(LTRIM(RTRIM([Estado Entidad])), N'') IS NOT NULL
        ORDER BY [Estado Entidad]
        `,
      ),
    ]);

    return {
      items: rows.map((row) => this.mapPatientRow(row)),
      total,
      page,
      perPage,
      tipos: tipoRows.map((r) => String(r.label)).filter(Boolean),
      estados: estadoRows.map((r) => String(r.label)).filter(Boolean),
    };
  }

  /** @deprecated Prefer listPatientsPaged — carga completa y puede timeout. */
  async listPatientsForAgenda(): Promise<PatientUserResponseDto[]> {
    const page = await this.listPatientsPaged({ page: 1, perPage: 100 });
    return page.items;
  }

  /**
   * Alta CeereSio: Entidad + roles + empresa/función/estado + romanas + 1888.
   * No toca Evaluación* (historia clínica).
   */
  async createEntidad(dto: CreateEntidadDto): Promise<{
    success: boolean;
    message: string;
    documento: string;
    nombreCompleto: string;
  }> {
    const documento = String(dto.documento ?? '').trim();
    const empresa = String(dto.documentoEmpresa ?? '').trim();
    const profesional = String(dto.documentoProfesional ?? '').trim();

    if (!documento) {
      throw new BadRequestException('El documento es obligatorio');
    }
    if (!empresa) {
      throw new BadRequestException('La empresa activa es obligatoria');
    }
    if (!profesional) {
      throw new BadRequestException('El profesional en sesión es obligatorio');
    }

    const existing = await this.dataSource.query<{ n: number }[]>(
      `
      SELECT COUNT(*) AS n
      FROM [dbo].[Entidad]
      WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))
      `,
      [documento],
    );
    if (Number(existing[0]?.n ?? 0) > 0) {
      throw new ConflictException(
        `Ya existe una entidad con documento ${documento}`,
      );
    }

    let fechaNacimiento: Date | null = null;
    if (trimOrNull(dto.fechaNacimiento)) {
      fechaNacimiento = new Date(dto.fechaNacimiento!);
      if (Number.isNaN(fechaNacimiento.getTime())) {
        throw new BadRequestException('fechaNacimiento no es válida');
      }
    }

    const edad =
      dto.edad != null && !Number.isNaN(Number(dto.edad))
        ? Number(dto.edad)
        : fechaNacimiento
          ? calcEdad(fechaNacimiento)
          : null;

    const codigo = trimOrNull(dto.codigoHistoria) ?? documento;
    const completo = nombreCompleto(dto);
    const idCiudad = dto.idCiudadExpedicion ?? 1;

    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      await qr.query(
        `
        INSERT INTO [dbo].[Entidad] (
          [Documento Entidad], [Id Tipo de Documento], [Fecha Expedición Entidad], [Id Ciudad],
          [Primer Apellido Entidad], [Segundo Apellido Entidad],
          [Primer Nombre Entidad], [Segundo Nombre Entidad],
          [Fecha Inscripción Entidad], [Fecha Expiración Entidad], [Código Entidad],
          [Observaciones Entidad], [No Contrato Entidad], [Registro Médico],
          [Id Estado], [Id Terminal], [Id Estado Web],
          [Nombre Completo Entidad], [Entidad Modificada], [AplicarOrden], [Sincronizar], [Id Tipo Tarifa]
        ) VALUES (
          @0, @1, GETDATE(), @2,
          @3, @4, @5, @6,
          GETDATE(), GETDATE(), @7,
          @8, @9, @10,
          1, 1, 2,
          @11, 0, 0, 1, 1
        )
        `,
        [
          documento,
          dto.idTipoDocumento,
          idCiudad,
          dto.primerApellido.trim(),
          trimOrNull(dto.segundoApellido),
          dto.primerNombre.trim(),
          trimOrNull(dto.segundoNombre),
          codigo,
          trimOrNull(dto.observaciones),
          trimOrNull(dto.noContrato),
          trimOrNull(dto.registroMedico),
          completo,
        ],
      );

      await qr.query(
        `INSERT INTO [dbo].[Entidad Responsable] ([Documento Entidad]) VALUES (@0)`,
        [documento],
      );
      await qr.query(
        `INSERT INTO [dbo].[Entidad Que Antendio] ([Documento Entidad]) VALUES (@0)`,
        [documento],
      );
      await qr.query(
        `INSERT INTO [dbo].[Entidad Personal] ([Documento Entidad]) VALUES (@0)`,
        [documento],
      );
      await qr.query(
        `INSERT INTO [dbo].[Entidad Entidad Primaria] ([Documento Entidad]) VALUES (@0)`,
        [documento],
      );
      await qr.query(
        `INSERT INTO [dbo].[Entidad Usuario] ([Documento Entidad]) VALUES (@0)`,
        [documento],
      );
      await qr.query(
        `INSERT INTO [dbo].[Entidad Beneficiario] ([Documento Entidad]) VALUES (@0)`,
        [documento],
      );

      await qr.query(
        `
        INSERT INTO [dbo].[Empresa Por Entidad] ([Documento Empresa], [Documento Entidad])
        VALUES (@0, @1)
        `,
        [empresa, documento],
      );
      await qr.query(
        `
        INSERT INTO [dbo].[Función Por Entidad] ([Documento Entidad], [Id Función])
        VALUES (@0, 3)
        `,
        [documento],
      );
      await qr.query(
        `
        INSERT INTO [dbo].[Entidad Estado] (
          [Documento Entidad], [Documento Profesional],
          [Id Estado Entidad], [Id Estado EntidadII],
          [Fecha Estado Entidad], [Fecha Próxima Estado Entidad]
        ) VALUES (@0, @1, 1, 1, GETDATE(), GETDATE())
        `,
        [documento, profesional],
      );

      /* EntidadII — Dirección Personal */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadII] (
          [Documento Entidad], [Dirección EntidadII],
          [Teléfono No 1 EntidadII], [Teléfono No 2 EntidadII],
          [Teléfono Celular EntidadII], [E-mail Nro 1 EntidadII], [Id Ciudad]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.direccion),
          trimOrNull(dto.telefono1),
          trimOrNull(dto.telefono2),
          trimOrNull(dto.telefonoCelular),
          trimOrNull(dto.email),
          dto.idCiudadDireccion ?? null,
        ],
      );

      /* EntidadIII — Complementaria */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadIII] (
          [Documento Entidad], [Id Apóstrofe], [Id Categoría], [Id Estilo Social],
          [Id Estado Entidad], [Id Tipo Entidad], [Fecha Nacimiento EntidadIII], [Id Ciudad],
          [Edad EntidadIII], [Id Unidad de Medida Edad], [Id Sexo], [Id Estado Civil], [Id Zona Residencia],
          [Acompañante EntidadIII], [Tel Acompañante EntidadIII], [Id Visita], [Id Motivo Consulta],
          [Documento Responsable], [Id Parentesco], [Documento Profesional], [Documento Empresa], [Id Etnia]
        ) VALUES (
          @0, 1, 1, 1,
          1, 5, @1, @2,
          @3, 2, @4, @5, @6,
          @7, @8, 1, 2,
          @9, @10, @11, @12, @13
        )
        `,
        [
          documento,
          fechaNacimiento,
          dto.idMunicipioResidencia ?? idCiudad,
          edad,
          dto.idSexo ?? null,
          dto.idEstadoCivil ?? 1,
          dto.idZonaResidencia ?? 1,
          trimOrNull(dto.acompanante),
          trimOrNull(dto.telAcompanante),
          trimOrNull(dto.documentoResponsable) ?? documento,
          dto.idParentescoResponsable ?? 6,
          profesional,
          empresa,
          dto.idEtnia ?? 1,
        ],
      );

      /* EntidadIV — Laboral */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadIV] (
          [Documento Entidad], [Dirección EntidadIV], [Id Ciudad],
          [Teléfono EntidadIV], [Teléfono Fax EntidadIV],
          [E-mail EntidadIV], [Código Postal EntidadIV]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.laboralDireccion),
          dto.laboralIdCiudad ?? null,
          trimOrNull(dto.laboralTelefono),
          trimOrNull(dto.laboralFax),
          trimOrNull(dto.laboralEmail),
          trimOrNull(dto.laboralCodigoPostal),
        ],
      );

      /* EntidadV — Académica */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadV] (
          [Documento Entidad], [Dirección EntidadV], [Id Ciudad],
          [Teléfono EntidadV], [Teléfono Fax EntidadV],
          [E-mail EntidadV], [Código Postal EntidadV]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.academicaDireccion),
          dto.academicaIdCiudad ?? null,
          trimOrNull(dto.academicaTelefono),
          trimOrNull(dto.academicaFax),
          trimOrNull(dto.academicaEmail),
          trimOrNull(dto.academicaCodigoPostal),
        ],
      );

      /* EntidadVI — Medio que remite */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadVI] (
          [Documento Entidad], [Nombre EntidadVI], [Dirección EntidadVI],
          [Id Ciudad], [Teléfono EntidadVI], [E-mail EntidadVI], [Id Ocupación]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.remiteNombre),
          trimOrNull(dto.remiteDireccion),
          dto.remiteIdCiudad ?? null,
          trimOrNull(dto.remiteTelefono),
          trimOrNull(dto.remiteEmail),
          dto.remiteIdOcupacion ?? null,
        ],
      );

      /* EntidadVII — Grupo familiar */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadVII] (
          [Documento Entidad], [Documento EntidadVII], [Id Tipo de Documento],
          [Primer Apellido EntidadVII], [Segundo Apellido EntidadVII],
          [Primer Nombre EntidadVII], [Segundo Nombre EntidadVII],
          [Teléfono Residencia EntidadVII], [E-mail EntidadVII],
          [Id Parentesco], [Observaciones EntidadVII]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10)
        `,
        [
          documento,
          trimOrNull(dto.familiarDocumento),
          dto.familiarIdTipoDocumento ?? null,
          trimOrNull(dto.familiarPrimerApellido),
          trimOrNull(dto.familiarSegundoApellido),
          trimOrNull(dto.familiarPrimerNombre),
          trimOrNull(dto.familiarSegundoNombre),
          trimOrNull(dto.familiarTelefono),
          trimOrNull(dto.familiarEmail),
          dto.familiarIdParentesco ?? null,
          trimOrNull(dto.familiarObservaciones),
        ],
      );

      /* EntidadVIII — EPS */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadVIII] (
          [Documento Entidad], [Documento EntidadVIII], [Id Tipo de Documento],
          [Nombres EntidadVIII], [Teléfono EntidadVIII],
          [Dirección EntidadVIII], [Id Ciudad], [E-mail EntidadVIII]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7)
        `,
        [
          documento,
          trimOrNull(dto.epsDocumento),
          dto.epsIdTipoDocumento ?? null,
          trimOrNull(dto.epsNombres),
          trimOrNull(dto.epsTelefono),
          trimOrNull(dto.epsDireccion),
          dto.epsIdCiudad ?? null,
          trimOrNull(dto.epsEmail),
        ],
      );

      /* EntidadIX — Prepago */
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadIX] (
          [Documento Entidad], [Documento EntidadIX], [Id Tipo de Documento],
          [Nombres EntidadIX], [Teléfono Residencia EntidadIX],
          [Dirección EntidadIX], [Id Ciudad], [E-mail EntidadIX], [Empresa EntidadIX]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8)
        `,
        [
          documento,
          trimOrNull(dto.prepagoDocumento),
          dto.prepagoIdTipoDocumento ?? null,
          trimOrNull(dto.prepagoNombres),
          trimOrNull(dto.prepagoTelefono),
          trimOrNull(dto.prepagoDireccion),
          dto.prepagoIdCiudad ?? null,
          trimOrNull(dto.prepagoEmail),
          trimOrNull(dto.prepagoEmpresa),
        ],
      );

      /* Extensiones romanas restantes (solo documento / bits) */
      const soloDoc = [
        'EntidadX',
        'EntidadXI',
        'EntidadXII',
        'EntidadXIII',
        'EntidadXIV',
        'EntidadXV',
        'EntidadXVI',
        'EntidadXVII',
        'EntidadXVIII',
        'EntidadXIX',
        'EntidadXXI',
        'EntidadXXII',
        'EntidadXXIII',
        'EntidadXXIV',
        'EntidadXXV',
        'EntidadXXVI',
        'EntidadXXVII',
      ];
      for (const tabla of soloDoc) {
        await qr.query(
          `INSERT INTO [dbo].[${tabla}] ([Documento Entidad]) VALUES (@0)`,
          [documento],
        );
      }
      await qr.query(
        `
        INSERT INTO [dbo].[EntidadXX] (
          [Documento Entidad], [Gran Contribuyente EntidadXX], [Autorretenedor EntidadXX]
        ) VALUES (@0, 0, 0)
        `,
        [documento],
      );

      await qr.query(
        `
        INSERT INTO [dbo].[Entidad1888] (
          [Documento Entidad], [Id Identidad Genero], [Talla], [Peso], [Id Etnia],
          [Comunidad Etnica], [Id Discapacidad], [Alergias], [Alergeno],
          [Id Pais Nacionalidad], [Id Pais Recidencia], [Id Municipio Recidencia]
        ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11)
        `,
        [
          documento,
          dto.idIdentidadGenero ?? null,
          trimOrNull(dto.talla),
          trimOrNull(dto.peso),
          dto.idEtnia ?? null,
          trimOrNull(dto.comunidadEtnica) ?? 'No',
          dto.idDiscapacidad ?? null,
          trimOrNull(dto.alergias) ?? 'No',
          trimOrNull(dto.alergeno),
          dto.idPaisNacionalidad ?? null,
          dto.idPaisResidencia ?? null,
          dto.idMunicipioResidencia ?? null,
        ],
      );

      const obs = trimOrNull(dto.observaciones);
      if (obs) {
        await qr.query(
          `
          INSERT INTO [dbo].[Entidad Observacion] (
            [Fecha Nota Aclaratoria], [Observacion],
            [Documento Usuario], [Documento Usuario Sistema], [Id Terminal], [Id Estado]
          ) VALUES (GETDATE(), @0, @1, @2, 1, 1)
          `,
          [obs, documento, profesional],
        );
      }

      await qr.commitTransaction();
    } catch (err) {
      await qr.rollbackTransaction();
      throw err;
    } finally {
      await qr.release();
    }

    return {
      success: true,
      message: 'Entidad creada correctamente',
      documento,
      nombreCompleto: completo,
    };
  }

  /** Carga ficha completa para editar en el mismo módulo de alta. */
  async getEntidad(documentoParam: string): Promise<Record<string, unknown>> {
    const documento = String(documentoParam ?? '').trim();
    if (!documento) {
      throw new BadRequestException('Documento obligatorio');
    }

    const entRows = await this.dataSource.query<Record<string, unknown>[]>(
      `
      SELECT TOP (1)
        [Documento Entidad], [Id Tipo de Documento],
        [Primer Apellido Entidad], [Segundo Apellido Entidad],
        [Primer Nombre Entidad], [Segundo Nombre Entidad],
        [Código Entidad], [Observaciones Entidad],
        [No Contrato Entidad], [Registro Médico], [Foto Entidad],
        [Nombre Completo Entidad]
      FROM [dbo].[Entidad]
      WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))
      `,
      [documento],
    );
    if (!entRows.length) {
      throw new NotFoundException(`No existe la entidad ${documento}`);
    }
    const ent = entRows[0];

    const [ii, iii, iv, v, vi, vii, viii, ix, e1888] = await Promise.all([
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadII] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadIII] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadIV] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadV] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadVI] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadVII] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadVIII] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[EntidadIX] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT TOP (1) * FROM [dbo].[Entidad1888] WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))`,
        [documento],
      ),
    ]);

    const r2 = ii[0] ?? {};
    const r3 = iii[0] ?? {};
    const r4 = iv[0] ?? {};
    const r5 = v[0] ?? {};
    const r6 = vi[0] ?? {};
    const r7 = vii[0] ?? {};
    const r8 = viii[0] ?? {};
    const r9 = ix[0] ?? {};
    const r88 = e1888[0] ?? {};

    const fotoFile =
      ent['Foto Entidad'] != null ? String(ent['Foto Entidad']) : null;
    const fotoBase = fotoFile
      ? path.basename(fotoFile.replace(/\\/g, '/'))
      : null;

    const fechaNac = r3['Fecha Nacimiento EntidadIII'];
    const edadRaw = r3['Edad EntidadIII'];

    return {
      documento: strOrEmpty(ent['Documento Entidad']),
      idTipoDocumento: numOrEmpty(ent['Id Tipo de Documento']),
      primerApellido: strOrEmpty(ent['Primer Apellido Entidad']),
      segundoApellido: strOrEmpty(ent['Segundo Apellido Entidad']),
      primerNombre: strOrEmpty(ent['Primer Nombre Entidad']),
      segundoNombre: strOrEmpty(ent['Segundo Nombre Entidad']),
      codigoHistoria: strOrEmpty(ent['Código Entidad']),
      observaciones: strOrEmpty(ent['Observaciones Entidad']),
      noContrato: strOrEmpty(ent['No Contrato Entidad']),
      registroMedico: strOrEmpty(ent['Registro Médico']),
      nombreCompleto: strOrEmpty(ent['Nombre Completo Entidad']),
      fotoUrl: this.resolveAvatarUrl(fotoBase),
      fechaNacimiento: toDateInput(fechaNac),
      edad:
        edadRaw != null && !Number.isNaN(Number(edadRaw))
          ? String(Math.trunc(Number(edadRaw)))
          : fechaNac
            ? String(calcEdad(new Date(String(fechaNac))))
            : '',
      idSexo: numOrEmpty(r3['Id Sexo']),
      idEstadoCivil: numOrEmpty(r3['Id Estado Civil']),
      idZonaResidencia: numOrEmpty(r3['Id Zona Residencia']),
      acompanante: strOrEmpty(r3['Acompañante EntidadIII']),
      telAcompanante: strOrEmpty(r3['Tel Acompañante EntidadIII']),
      documentoResponsable: strOrEmpty(r3['Documento Responsable']),
      idParentescoResponsable: numOrEmpty(r3['Id Parentesco']),
      idEtnia: numOrEmpty(r88['Id Etnia'] ?? r3['Id Etnia']),
      idIdentidadGenero: numOrEmpty(r88['Id Identidad Genero']),
      talla: strOrEmpty(r88.Talla),
      peso: strOrEmpty(r88.Peso),
      idDiscapacidad: numOrEmpty(r88['Id Discapacidad']),
      comunidadEtnica: strOrEmpty(r88['Comunidad Etnica']),
      alergias: strOrEmpty(r88.Alergias),
      alergeno: strOrEmpty(r88.Alergeno),
      idPaisNacionalidad: numOrEmpty(r88['Id Pais Nacionalidad']),
      idPaisResidencia: numOrEmpty(r88['Id Pais Recidencia']),
      idMunicipioResidencia: numOrEmpty(r88['Id Municipio Recidencia']),
      direccion: strOrEmpty(r2['Dirección EntidadII']),
      telefono1: strOrEmpty(r2['Teléfono No 1 EntidadII']),
      telefono2: strOrEmpty(r2['Teléfono No 2 EntidadII']),
      telefonoCelular: strOrEmpty(r2['Teléfono Celular EntidadII']),
      email: strOrEmpty(r2['E-mail Nro 1 EntidadII']),
      idCiudadDireccion: numOrEmpty(r2['Id Ciudad']),
      laboralDireccion: strOrEmpty(r4['Dirección EntidadIV']),
      laboralTelefono: strOrEmpty(r4['Teléfono EntidadIV']),
      laboralFax: strOrEmpty(r4['Teléfono Fax EntidadIV']),
      laboralEmail: strOrEmpty(r4['E-mail EntidadIV']),
      laboralCodigoPostal: strOrEmpty(r4['Código Postal EntidadIV']),
      laboralIdCiudad: numOrEmpty(r4['Id Ciudad']),
      academicaDireccion: strOrEmpty(r5['Dirección EntidadV']),
      academicaTelefono: strOrEmpty(r5['Teléfono EntidadV']),
      academicaFax: strOrEmpty(r5['Teléfono Fax EntidadV']),
      academicaEmail: strOrEmpty(r5['E-mail EntidadV']),
      academicaCodigoPostal: strOrEmpty(r5['Código Postal EntidadV']),
      academicaIdCiudad: numOrEmpty(r5['Id Ciudad']),
      remiteNombre: strOrEmpty(r6['Nombre EntidadVI']),
      remiteDireccion: strOrEmpty(r6['Dirección EntidadVI']),
      remiteTelefono: strOrEmpty(r6['Teléfono EntidadVI']),
      remiteEmail: strOrEmpty(r6['E-mail EntidadVI']),
      remiteIdCiudad: numOrEmpty(r6['Id Ciudad']),
      remiteIdOcupacion: numOrEmpty(r6['Id Ocupación']),
      familiarDocumento: strOrEmpty(r7['Documento EntidadVII']),
      familiarIdTipoDocumento: numOrEmpty(r7['Id Tipo de Documento']),
      familiarPrimerApellido: strOrEmpty(r7['Primer Apellido EntidadVII']),
      familiarSegundoApellido: strOrEmpty(r7['Segundo Apellido EntidadVII']),
      familiarPrimerNombre: strOrEmpty(r7['Primer Nombre EntidadVII']),
      familiarSegundoNombre: strOrEmpty(r7['Segundo Nombre EntidadVII']),
      familiarTelefono: strOrEmpty(r7['Teléfono Residencia EntidadVII']),
      familiarEmail: strOrEmpty(r7['E-mail EntidadVII']),
      familiarIdParentesco: numOrEmpty(r7['Id Parentesco']),
      familiarObservaciones: strOrEmpty(r7['Observaciones EntidadVII']),
      epsDocumento: strOrEmpty(r8['Documento EntidadVIII']),
      epsIdTipoDocumento: numOrEmpty(r8['Id Tipo de Documento']),
      epsNombres: strOrEmpty(r8['Nombres EntidadVIII']),
      epsTelefono: strOrEmpty(r8['Teléfono EntidadVIII']),
      epsDireccion: strOrEmpty(r8['Dirección EntidadVIII']),
      epsEmail: strOrEmpty(r8['E-mail EntidadVIII']),
      epsIdCiudad: numOrEmpty(r8['Id Ciudad']),
      prepagoDocumento: strOrEmpty(r9['Documento EntidadIX']),
      prepagoIdTipoDocumento: numOrEmpty(r9['Id Tipo de Documento']),
      prepagoNombres: strOrEmpty(r9['Nombres EntidadIX']),
      prepagoTelefono: strOrEmpty(r9['Teléfono Residencia EntidadIX']),
      prepagoDireccion: strOrEmpty(r9['Dirección EntidadIX']),
      prepagoEmail: strOrEmpty(r9['E-mail EntidadIX']),
      prepagoEmpresa: strOrEmpty(r9['Empresa EntidadIX']),
      prepagoIdCiudad: numOrEmpty(r9['Id Ciudad']),
    };
  }

  /** Actualiza ficha en tablas de alta (mismas secciones del módulo). */
  async updateEntidad(
    documentoParam: string,
    dto: CreateEntidadDto,
  ): Promise<{
    success: boolean;
    message: string;
    documento: string;
    nombreCompleto: string;
  }> {
    const documento = String(documentoParam ?? '').trim();
    if (!documento) {
      throw new BadRequestException('Documento obligatorio');
    }
    if (String(dto.documento ?? '').trim() !== documento) {
      throw new BadRequestException(
        'El documento no se puede cambiar desde esta pantalla',
      );
    }

    const exists = await this.dataSource.query<{ n: number }[]>(
      `
      SELECT COUNT(*) AS n FROM [dbo].[Entidad]
      WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))
      `,
      [documento],
    );
    if (Number(exists[0]?.n ?? 0) === 0) {
      throw new NotFoundException(`No existe la entidad ${documento}`);
    }

    let fechaNacimiento: Date | null = null;
    if (trimOrNull(dto.fechaNacimiento)) {
      fechaNacimiento = new Date(dto.fechaNacimiento!);
      if (Number.isNaN(fechaNacimiento.getTime())) {
        throw new BadRequestException('fechaNacimiento no es válida');
      }
    }
    const edad =
      dto.edad != null && !Number.isNaN(Number(dto.edad))
        ? Number(dto.edad)
        : fechaNacimiento
          ? calcEdad(fechaNacimiento)
          : null;
    const completo = nombreCompleto(dto);

    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    try {
      await qr.query(
        `
        UPDATE [dbo].[Entidad]
        SET [Id Tipo de Documento] = @1,
            [Primer Apellido Entidad] = @2,
            [Segundo Apellido Entidad] = @3,
            [Primer Nombre Entidad] = @4,
            [Segundo Nombre Entidad] = @5,
            [Código Entidad] = @6,
            [Observaciones Entidad] = @7,
            [No Contrato Entidad] = @8,
            [Registro Médico] = @9,
            [Nombre Completo Entidad] = @10,
            [Entidad Modificada] = 1
        WHERE LTRIM(RTRIM([Documento Entidad])) = LTRIM(RTRIM(@0))
        `,
        [
          documento,
          dto.idTipoDocumento,
          dto.primerApellido.trim(),
          trimOrNull(dto.segundoApellido),
          dto.primerNombre.trim(),
          trimOrNull(dto.segundoNombre),
          trimOrNull(dto.codigoHistoria) ?? documento,
          trimOrNull(dto.observaciones),
          trimOrNull(dto.noContrato),
          trimOrNull(dto.registroMedico),
          completo,
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadII] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadII]
          SET [Dirección EntidadII] = @1,
              [Teléfono No 1 EntidadII] = @2,
              [Teléfono No 2 EntidadII] = @3,
              [Teléfono Celular EntidadII] = @4,
              [E-mail Nro 1 EntidadII] = @5,
              [Id Ciudad] = @6
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadII] (
            [Documento Entidad], [Dirección EntidadII],
            [Teléfono No 1 EntidadII], [Teléfono No 2 EntidadII],
            [Teléfono Celular EntidadII], [E-mail Nro 1 EntidadII], [Id Ciudad]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.direccion),
          trimOrNull(dto.telefono1),
          trimOrNull(dto.telefono2),
          trimOrNull(dto.telefonoCelular),
          trimOrNull(dto.email),
          dto.idCiudadDireccion ?? null,
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadIII] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadIII]
          SET [Fecha Nacimiento EntidadIII] = @1,
              [Edad EntidadIII] = @2,
              [Id Sexo] = @3,
              [Id Estado Civil] = ISNULL(@4, [Id Estado Civil]),
              [Id Zona Residencia] = ISNULL(@5, [Id Zona Residencia]),
              [Acompañante EntidadIII] = @6,
              [Tel Acompañante EntidadIII] = @7,
              [Documento Responsable] = ISNULL(@8, [Documento Responsable]),
              [Id Parentesco] = ISNULL(@9, [Id Parentesco]),
              [Id Etnia] = ISNULL(@10, [Id Etnia]),
              [Id Ciudad] = ISNULL(@11, [Id Ciudad])
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadIII] (
            [Documento Entidad], [Fecha Nacimiento EntidadIII], [Edad EntidadIII],
            [Id Sexo], [Id Estado Civil], [Id Zona Residencia],
            [Acompañante EntidadIII], [Tel Acompañante EntidadIII],
            [Documento Responsable], [Id Parentesco], [Id Etnia], [Id Ciudad],
            [Id Apóstrofe], [Id Categoría], [Id Estilo Social],
            [Id Estado Entidad], [Id Tipo Entidad], [Id Unidad de Medida Edad]
          ) VALUES (
            @0, @1, @2, @3, ISNULL(@4, 1), ISNULL(@5, 1),
            @6, @7, ISNULL(@8, @0), ISNULL(@9, 6), ISNULL(@10, 1), ISNULL(@11, 1),
            1, 1, 1, 1, 5, 2
          )
        `,
        [
          documento,
          fechaNacimiento,
          edad,
          dto.idSexo ?? null,
          dto.idEstadoCivil ?? null,
          dto.idZonaResidencia ?? null,
          trimOrNull(dto.acompanante),
          trimOrNull(dto.telAcompanante),
          trimOrNull(dto.documentoResponsable),
          dto.idParentescoResponsable ?? null,
          dto.idEtnia ?? null,
          dto.idMunicipioResidencia ?? null,
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadIV] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadIV]
          SET [Dirección EntidadIV] = @1, [Id Ciudad] = @2,
              [Teléfono EntidadIV] = @3, [Teléfono Fax EntidadIV] = @4,
              [E-mail EntidadIV] = @5, [Código Postal EntidadIV] = @6
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadIV] (
            [Documento Entidad], [Dirección EntidadIV], [Id Ciudad],
            [Teléfono EntidadIV], [Teléfono Fax EntidadIV],
            [E-mail EntidadIV], [Código Postal EntidadIV]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.laboralDireccion),
          dto.laboralIdCiudad ?? null,
          trimOrNull(dto.laboralTelefono),
          trimOrNull(dto.laboralFax),
          trimOrNull(dto.laboralEmail),
          trimOrNull(dto.laboralCodigoPostal),
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadV] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadV]
          SET [Dirección EntidadV] = @1, [Id Ciudad] = @2,
              [Teléfono EntidadV] = @3, [Teléfono Fax EntidadV] = @4,
              [E-mail EntidadV] = @5, [Código Postal EntidadV] = @6
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadV] (
            [Documento Entidad], [Dirección EntidadV], [Id Ciudad],
            [Teléfono EntidadV], [Teléfono Fax EntidadV],
            [E-mail EntidadV], [Código Postal EntidadV]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.academicaDireccion),
          dto.academicaIdCiudad ?? null,
          trimOrNull(dto.academicaTelefono),
          trimOrNull(dto.academicaFax),
          trimOrNull(dto.academicaEmail),
          trimOrNull(dto.academicaCodigoPostal),
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadVI] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadVI]
          SET [Nombre EntidadVI] = @1, [Dirección EntidadVI] = @2,
              [Id Ciudad] = @3, [Teléfono EntidadVI] = @4,
              [E-mail EntidadVI] = @5, [Id Ocupación] = @6
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadVI] (
            [Documento Entidad], [Nombre EntidadVI], [Dirección EntidadVI],
            [Id Ciudad], [Teléfono EntidadVI], [E-mail EntidadVI], [Id Ocupación]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6)
        `,
        [
          documento,
          trimOrNull(dto.remiteNombre),
          trimOrNull(dto.remiteDireccion),
          dto.remiteIdCiudad ?? null,
          trimOrNull(dto.remiteTelefono),
          trimOrNull(dto.remiteEmail),
          dto.remiteIdOcupacion ?? null,
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadVII] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadVII]
          SET [Documento EntidadVII] = @1, [Id Tipo de Documento] = @2,
              [Primer Apellido EntidadVII] = @3, [Segundo Apellido EntidadVII] = @4,
              [Primer Nombre EntidadVII] = @5, [Segundo Nombre EntidadVII] = @6,
              [Teléfono Residencia EntidadVII] = @7, [E-mail EntidadVII] = @8,
              [Id Parentesco] = @9, [Observaciones EntidadVII] = @10
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadVII] (
            [Documento Entidad], [Documento EntidadVII], [Id Tipo de Documento],
            [Primer Apellido EntidadVII], [Segundo Apellido EntidadVII],
            [Primer Nombre EntidadVII], [Segundo Nombre EntidadVII],
            [Teléfono Residencia EntidadVII], [E-mail EntidadVII],
            [Id Parentesco], [Observaciones EntidadVII]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10)
        `,
        [
          documento,
          trimOrNull(dto.familiarDocumento),
          dto.familiarIdTipoDocumento ?? null,
          trimOrNull(dto.familiarPrimerApellido),
          trimOrNull(dto.familiarSegundoApellido),
          trimOrNull(dto.familiarPrimerNombre),
          trimOrNull(dto.familiarSegundoNombre),
          trimOrNull(dto.familiarTelefono),
          trimOrNull(dto.familiarEmail),
          dto.familiarIdParentesco ?? null,
          trimOrNull(dto.familiarObservaciones),
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadVIII] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadVIII]
          SET [Documento EntidadVIII] = @1, [Id Tipo de Documento] = @2,
              [Nombres EntidadVIII] = @3, [Teléfono EntidadVIII] = @4,
              [Dirección EntidadVIII] = @5, [Id Ciudad] = @6, [E-mail EntidadVIII] = @7
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadVIII] (
            [Documento Entidad], [Documento EntidadVIII], [Id Tipo de Documento],
            [Nombres EntidadVIII], [Teléfono EntidadVIII],
            [Dirección EntidadVIII], [Id Ciudad], [E-mail EntidadVIII]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7)
        `,
        [
          documento,
          trimOrNull(dto.epsDocumento),
          dto.epsIdTipoDocumento ?? null,
          trimOrNull(dto.epsNombres),
          trimOrNull(dto.epsTelefono),
          trimOrNull(dto.epsDireccion),
          dto.epsIdCiudad ?? null,
          trimOrNull(dto.epsEmail),
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[EntidadIX] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[EntidadIX]
          SET [Documento EntidadIX] = @1, [Id Tipo de Documento] = @2,
              [Nombres EntidadIX] = @3, [Teléfono Residencia EntidadIX] = @4,
              [Dirección EntidadIX] = @5, [Id Ciudad] = @6,
              [E-mail EntidadIX] = @7, [Empresa EntidadIX] = @8
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[EntidadIX] (
            [Documento Entidad], [Documento EntidadIX], [Id Tipo de Documento],
            [Nombres EntidadIX], [Teléfono Residencia EntidadIX],
            [Dirección EntidadIX], [Id Ciudad], [E-mail EntidadIX], [Empresa EntidadIX]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8)
        `,
        [
          documento,
          trimOrNull(dto.prepagoDocumento),
          dto.prepagoIdTipoDocumento ?? null,
          trimOrNull(dto.prepagoNombres),
          trimOrNull(dto.prepagoTelefono),
          trimOrNull(dto.prepagoDireccion),
          dto.prepagoIdCiudad ?? null,
          trimOrNull(dto.prepagoEmail),
          trimOrNull(dto.prepagoEmpresa),
        ],
      );

      await qr.query(
        `
        IF EXISTS (SELECT 1 FROM [dbo].[Entidad1888] WHERE [Documento Entidad] = @0)
          UPDATE [dbo].[Entidad1888]
          SET [Id Identidad Genero] = @1, [Talla] = @2, [Peso] = @3, [Id Etnia] = @4,
              [Comunidad Etnica] = @5, [Id Discapacidad] = @6, [Alergias] = @7,
              [Alergeno] = @8, [Id Pais Nacionalidad] = @9,
              [Id Pais Recidencia] = @10, [Id Municipio Recidencia] = @11
          WHERE [Documento Entidad] = @0
        ELSE
          INSERT INTO [dbo].[Entidad1888] (
            [Documento Entidad], [Id Identidad Genero], [Talla], [Peso], [Id Etnia],
            [Comunidad Etnica], [Id Discapacidad], [Alergias], [Alergeno],
            [Id Pais Nacionalidad], [Id Pais Recidencia], [Id Municipio Recidencia]
          ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11)
        `,
        [
          documento,
          dto.idIdentidadGenero ?? null,
          trimOrNull(dto.talla),
          trimOrNull(dto.peso),
          dto.idEtnia ?? null,
          trimOrNull(dto.comunidadEtnica),
          dto.idDiscapacidad ?? null,
          trimOrNull(dto.alergias),
          trimOrNull(dto.alergeno),
          dto.idPaisNacionalidad ?? null,
          dto.idPaisResidencia ?? null,
          dto.idMunicipioResidencia ?? null,
        ],
      );

      await qr.commitTransaction();
    } catch (err) {
      await qr.rollbackTransaction();
      throw err;
    } finally {
      await qr.release();
    }

    return {
      success: true,
      message: 'Paciente actualizado correctamente',
      documento,
      nombreCompleto: completo,
    };
  }
}
