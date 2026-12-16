import * as path from 'path';

const SURFACE_IDS = ['mesial', 'distal', 'vestibular', 'lingual', 'oclusal'] as const;
type SurfaceId = (typeof SURFACE_IDS)[number];

const SURFACE_FINDINGS = [
  'resinaIndicada',
  'resinaBuenEstado',
  'resinaDesadaptada',
  'amalgamaBuenEstado',
  'amalgamaDesadaptada',
  'caries',
  'obturacion',
  'sellante',
] as const;
type SurfaceFinding = (typeof SURFACE_FINDINGS)[number];

const TOOTH_FINDINGS = [
  'endodonciaIndicada',
  'ausente',
  'restoRadicular',
  'fractura',
  'coronaDesadaptada',
  'corona',
  'sano',
  'clinicamenteAusente',
  'extraccionIndicada',
  'endodoncia',
  'implante',
] as const;
type ToothFinding = (typeof TOOTH_FINDINGS)[number];

const SURFACE_SET = new Set<string>(SURFACE_FINDINGS);
const TOOTH_SET = new Set<string>(TOOTH_FINDINGS);
const CLEARS_SURFACES = new Set<ToothFinding>([
  'ausente',
  'implante',
  'clinicamenteAusente',
  'restoRadicular',
  'sano',
]);

const ALL_TEETH = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46,
  45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38, 55, 54, 53, 52, 51, 61,
  62, 63, 64, 65, 85, 84, 83, 82, 81, 71, 72, 73, 74, 75,
];
const KNOWN_TEETH = new Set(ALL_TEETH);

export type ToothRecord = {
  surfaces: Partial<Record<SurfaceId, SurfaceFinding>>;
  whole: ToothFinding | null;
};

export type ChartState = Record<string, ToothRecord>;

const INVALID_FILE_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;
const JPG_MAX = 50;

export function sanitizeChart(value: unknown): ChartState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: ChartState = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const fdi = Number(key);
    if (!KNOWN_TEETH.has(fdi) || !raw || typeof raw !== 'object') continue;
    const record = raw as { surfaces?: unknown; whole?: unknown };
    const surfaces: ToothRecord['surfaces'] = {};
    if (record.surfaces && typeof record.surfaces === 'object') {
      for (const id of SURFACE_IDS) {
        const finding = (record.surfaces as Record<string, unknown>)[id];
        if (typeof finding !== 'string' || !SURFACE_SET.has(finding)) continue;
        if (finding === 'sellante' && id !== 'oclusal') continue;
        surfaces[id] = finding as SurfaceFinding;
      }
    }
    const whole =
      typeof record.whole === 'string' && TOOTH_SET.has(record.whole)
        ? (record.whole as ToothFinding)
        : null;
    if (whole && CLEARS_SURFACES.has(whole)) {
      result[String(fdi)] = { surfaces: {}, whole };
    } else if (whole || Object.keys(surfaces).length > 0) {
      result[String(fdi)] = { surfaces, whole };
    }
  }
  return result;
}

export function fileDocumento(documento: string): string {
  return String(documento ?? '')
    .trim()
    .replace(INVALID_FILE_CHARS, '');
}

/** `{documento}-{sello}.jpg`, máximo 50. Si no cabe, recorta el sello desde la izquierda. */
export function buildOdontogramaJpgName(documento: string, stamp: string): string {
  const ext = '.jpg';
  let doc = fileDocumento(documento);
  let mark = String(stamp ?? '').replace(/\D/g, '');
  if (!doc) doc = 'pac';
  if (!mark) mark = '000000';
  const compose = (d: string, s: string) => `${d}-${s}${ext}`;
  if (compose(doc, mark).length <= JPG_MAX) return compose(doc, mark);

  const minStamp = 6;
  const overflow = compose(doc, mark).length - JPG_MAX;
  if (mark.length - overflow >= minStamp) {
    return compose(doc, mark.slice(overflow));
  }
  mark = mark.slice(-minStamp);
  const maxDoc = JPG_MAX - ext.length - 1 - mark.length;
  doc = doc.slice(0, Math.max(1, maxDoc));
  const name = compose(doc, mark);
  if (name.length <= JPG_MAX) return name;
  return `${name.slice(0, JPG_MAX - ext.length)}${ext}`;
}

export function jsonNameForJpg(jpgName: string): string {
  return jpgName.replace(/\.jpg$/i, '.json');
}

export function odontogramaStamp(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

export function isSafeLeafName(fileName: string): boolean {
  const name = String(fileName ?? '');
  if (!name || name.length > 80) return false;
  if (name !== path.basename(name)) return false;
  if (name.includes('..')) return false;
  return /^[^\\/:*?"<>|\u0000-\u001f]+\.(jpg|json)$/i.test(name);
}

export function isJpegBuffer(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}
