import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, MssqlParameter } from 'typeorm';
import type { JwtPayload } from '../auth/auth.service';
import { uploadedFileBuffer, type UploadedFotoFile } from '../entidad-foto';
import {
  buildOdontogramaJpgName,
  fileDocumento,
  isJpegBuffer,
  isSafeLeafName,
  jsonNameForJpg,
  odontogramaStamp,
  sanitizeChart,
  type ChartState,
} from './chart-state';

const TIPO_ODONTOGRAMA = 2;
const ID_ESTADO_ACTIVADO = 7;

export type OdontogramaHistorialItem = {
  id: number;
  fecha: string;
  archivo: string;
};

type SqlRow = Record<string, unknown>;

function col(row: SqlRow, name: string): unknown {
  if (name in row) return row[name];
  const found = Object.keys(row).find(
    (key) => key.toLowerCase() === name.toLowerCase(),
  );
  return found ? row[found] : undefined;
}

function fechaIso(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  const parsed = new Date(String(value ?? ''));
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString();
}

@Injectable()
export class OdontogramaService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  async getEstado(documento: string): Promise<{
    archivo: string | null;
    chart: ChartState;
    tieneJson: boolean;
  }> {
    const doc = this.assertDocumento(documento);
    const archivo = await this.vigenteArchivo(doc);
    if (!archivo) return { archivo: null, chart: {}, tieneJson: false };
    const loaded = this.readChart(archivo);
    return { archivo, chart: loaded.chart, tieneJson: loaded.tieneJson };
  }

  async listar(documento: string): Promise<OdontogramaHistorialItem[]> {
    const doc = this.assertDocumento(documento);
    const rows = await this.seleccionarTodos(doc);
    const items: OdontogramaHistorialItem[] = [];
    for (const row of rows) {
      if (Number(col(row, 'Id Tipo Foto')) !== TIPO_ODONTOGRAMA) continue;
      const id = Number(col(row, 'Id Evaluación Entidad Odontograma'));
      const archivo = this.registeredFileName(
        col(row, 'Nombre Archivo Evaluación Entidad Odontograma'),
      );
      if (!Number.isFinite(id) || id <= 0 || !archivo) continue;
      if (!archivo.toLowerCase().endsWith('.jpg')) continue;
      items.push({
        id,
        fecha: fechaIso(col(row, 'Fecha Evaluación Entidad Odontograma')),
        archivo,
      });
    }
    items.sort((a, b) => b.id - a.id);
    return items;
  }

  async getImagen(
    documento: string,
    id: number,
  ): Promise<{ fullPath: string; fileName: string }> {
    const doc = this.assertDocumento(documento);
    const item = (await this.listar(doc)).find((row) => row.id === id);
    if (!item) throw new NotFoundException('Odontograma no encontrado');
    const fullPath = this.assertReadableFile(item.archivo);
    return { fullPath, fileName: item.archivo };
  }

  async guardar(
    user: JwtPayload,
    documento: string,
    documentoEmpresa: string | undefined,
    file: UploadedFotoFile | undefined,
    chartRaw: string,
  ): Promise<{
    id: number | null;
    archivo: string;
    fecha: string;
    chart: ChartState;
  }> {
    const doc = this.assertDocumento(documento);
    const docUsuario = String(user?.documentoEntidad ?? '').trim();
    if (!docUsuario) throw new BadRequestException('Usuario sin documento');
    if (docUsuario.length > 50) {
      throw new BadRequestException('Documento de usuario demasiado largo');
    }
    const docEmpresa = await this.resolveEmpresa(documentoEmpresa);
    const buf = uploadedFileBuffer(file);
    if (!buf.length) throw new BadRequestException('La imagen está vacía');
    if (buf.length > 8 * 1024 * 1024) {
      throw new BadRequestException('La imagen es demasiado grande');
    }
    if (!isJpegBuffer(buf)) {
      throw new BadRequestException('La imagen debe ser un JPG del odontograma');
    }
    const chart = this.parseChart(chartRaw);
    const jpgName = this.allocateJpgName(fileDocumento(doc) || 'pac');
    const jpgPath = this.resolveInside(jpgName);
    const jsonPath = this.resolveInside(jsonNameForJpg(jpgName));
    const idTerminal = await this.resolveIdTerminal(docUsuario);

    fs.writeFileSync(jpgPath, buf);
    try {
      fs.writeFileSync(jsonPath, JSON.stringify({ chart }));
      await this.insertar({
        doc,
        jpgName,
        docUsuario,
        docEmpresa,
        idTerminal,
      });
    } catch (err) {
      this.removeQuiet(jpgPath);
      this.removeQuiet(jsonPath);
      throw err;
    }

    const saved = (await this.listar(doc)).find((item) => item.archivo === jpgName);
    return {
      id: saved?.id ?? null,
      archivo: jpgName,
      fecha: saved?.fecha || new Date().toISOString(),
      chart,
    };
  }

  private parseChart(chartRaw: string): ChartState {
    const raw = String(chartRaw ?? '');
    if (!raw.trim()) {
      throw new BadRequestException('Falta el estado del odontograma');
    }
    if (raw.length > 400_000) {
      throw new BadRequestException('El estado del odontograma es demasiado grande');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new BadRequestException('El estado del odontograma no es válido');
    }
    const source =
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      'chart' in parsed
        ? (parsed as { chart: unknown }).chart
        : parsed;
    return sanitizeChart(source);
  }

  private assertDocumento(documento: string): string {
    const doc = String(documento ?? '').trim();
    if (!doc) {
      throw new BadRequestException('documento del paciente es obligatorio');
    }
    if (doc.length > 50) {
      throw new BadRequestException('documento del paciente es demasiado largo');
    }
    return doc;
  }

  private registeredFileName(value: unknown): string | null {
    const name = String(value ?? '').trim();
    if (!isSafeLeafName(name) || name.length > 50) return null;
    return name;
  }

  private async vigenteArchivo(documento: string): Promise<string | null> {
    const rows = await this.dataSource.query<SqlRow[]>(
      `SELECT TOP 1 [Nombre Archivo Evaluación Entidad Odontograma]
       FROM dbo.[Lite Cnsta OdontogramaFotoVigente]
       WHERE [Documento Entidad] = @0`,
      [documento],
    );
    return this.registeredFileName(
      col(rows[0] ?? {}, 'Nombre Archivo Evaluación Entidad Odontograma'),
    );
  }

  private async seleccionarTodos(documento: string): Promise<SqlRow[]> {
    return this.dataSource.query<SqlRow[]>(
      `SELECT [Id Evaluación Entidad Odontograma],
              [Fecha Evaluación Entidad Odontograma],
              [Nombre Archivo Evaluación Entidad Odontograma],
              [Id Tipo Foto]
       FROM dbo.[Lite Cnsta OdontogramaHistorial]
       WHERE [Documento Entidad] = @0
       ORDER BY [Id Evaluación Entidad Odontograma] DESC`,
      [documento],
    );
  }

  /**
   * PA Evaluación Entidad Odontograma Insertar, opción Todos.
   * @Item paciente, @Item2 archivo, @Item3 diagnóstico, @Item4 usuario,
   * @Item5 empresa, @ItemFecha, @ItemBit inicial, @IdItem estado,
   * @IdItem2 terminal, @IdItem3 imagen, @IdItem4 estado imagen,
   * @IdItem5 tipo foto, @ConOrden.
   */
  private async insertar(input: {
    doc: string;
    jpgName: string;
    docUsuario: string;
    docEmpresa: string;
    idTerminal: number;
  }): Promise<void> {
    await this.dataSource.query(
      `EXEC dbo.[PA Evaluación Entidad Odontograma Insertar]
        @0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11, @12, @13`,
      [
        new MssqlParameter('Todos', 'nvarchar', 100),
        new MssqlParameter(input.doc, 'nvarchar', 50),
        new MssqlParameter(input.jpgName, 'nvarchar', 50),
        new MssqlParameter(null, 'nvarchar', 250),
        new MssqlParameter(input.docUsuario, 'nvarchar', 50),
        new MssqlParameter(input.docEmpresa, 'nvarchar', 50),
        new MssqlParameter(new Date(), 'datetime'),
        new MssqlParameter(false, 'bit'),
        new MssqlParameter(ID_ESTADO_ACTIVADO, 'int'),
        new MssqlParameter(input.idTerminal, 'int'),
        new MssqlParameter(1, 'int'),
        new MssqlParameter(1, 'int'),
        new MssqlParameter(TIPO_ODONTOGRAMA, 'int'),
        new MssqlParameter(false, 'bit'),
      ],
    );
  }

  private readChart(jpgName: string): { chart: ChartState; tieneJson: boolean } {
    const jsonName = jsonNameForJpg(jpgName);
    if (!isSafeLeafName(jsonName)) return { chart: {}, tieneJson: false };
    const jsonPath = this.resolveInside(jsonName);
    if (!fs.existsSync(jsonPath)) return { chart: {}, tieneJson: false };
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const source =
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        'chart' in parsed
          ? (parsed as { chart: unknown }).chart
          : parsed;
      return { chart: sanitizeChart(source), tieneJson: true };
    } catch {
      return { chart: {}, tieneJson: false };
    }
  }

  private fotoRoot(): string {
    const configured = this.config.getOrThrow<string>('FOTO_TRATAMIENTO_PATH');
    const root = path.resolve(configured);
    if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });
    if (!fs.statSync(root).isDirectory()) {
      throw new BadRequestException('La carpeta de fotos de tratamiento no es válida');
    }
    return root;
  }

  private resolveInside(fileName: string): string {
    if (!isSafeLeafName(fileName)) {
      throw new NotFoundException('Archivo de odontograma no válido');
    }
    const root = this.fotoRoot();
    const full = path.resolve(root, fileName);
    const prefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
    if (!full.toLowerCase().startsWith(prefix.toLowerCase())) {
      throw new NotFoundException('Archivo de odontograma no válido');
    }
    return full;
  }

  private assertReadableFile(fileName: string): string {
    const full = this.resolveInside(fileName);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      throw new NotFoundException('No se encontró la foto del odontograma');
    }
    const rootReal = fs.realpathSync(this.fotoRoot());
    const fileReal = fs.realpathSync(full);
    const prefix = rootReal.endsWith(path.sep) ? rootReal : `${rootReal}${path.sep}`;
    if (!fileReal.toLowerCase().startsWith(prefix.toLowerCase())) {
      throw new NotFoundException('Archivo de odontograma no válido');
    }
    return fileReal;
  }

  private allocateJpgName(documento: string): string {
    const base = odontogramaStamp();
    for (let n = 0; n < 50; n += 1) {
      const stamp = n === 0 ? base : `${base}${n}`;
      const jpg = buildOdontogramaJpgName(documento, stamp);
      if (!jpg.toLowerCase().endsWith('.jpg') || jpg.length > 50) continue;
      const jsonName = jsonNameForJpg(jpg);
      if (!isSafeLeafName(jpg) || !isSafeLeafName(jsonName)) continue;
      const jpgPath = this.resolveInside(jpg);
      const jsonPath = this.resolveInside(jsonName);
      if (!fs.existsSync(jpgPath) && !fs.existsSync(jsonPath)) return jpg;
    }
    throw new BadRequestException('No se pudo asignar un nombre de archivo');
  }

  private async resolveEmpresa(explicit: string | undefined): Promise<string> {
    const given = String(explicit ?? '').trim();
    let value = given;
    if (!value) {
      const rows = await this.dataSource.query<{ DocumentoEmpresa: string }[]>(
        `SELECT TOP 1 DocumentoEmpresa
         FROM dbo.[Lite Cnsta Empresa]
         WHERE LTRIM(RTRIM(ISNULL(DocumentoEmpresa, N''))) <> N''
         ORDER BY DocumentoEmpresa`,
      );
      value = String(rows[0]?.DocumentoEmpresa ?? '').trim();
    }
    if (!value) throw new NotFoundException('No hay empresa en catálogo');
    if (value.length > 50) {
      throw new BadRequestException('Documento de empresa demasiado largo');
    }
    return value;
  }

  /** Si el profesional no tiene terminal, se usa 1, igual que en la evolución. */
  private async resolveIdTerminal(documentoEntidad: string): Promise<number> {
    const rows = await this.dataSource.query<{ idTerminal: number | null }[]>(
      `SELECT TOP 1 [Id Terminal] AS idTerminal
       FROM Entidad
       WHERE [Documento Entidad] = @0`,
      [documentoEntidad],
    );
    const n = rows[0]?.idTerminal != null ? Number(rows[0].idTerminal) : 0;
    if (!Number.isFinite(n) || n === 0) return 1;
    return n;
  }

  private removeQuiet(fullPath: string): void {
    try {
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    } catch {
      /* el archivo queda para revisión si el disco no deja borrarlo */
    }
  }
}
