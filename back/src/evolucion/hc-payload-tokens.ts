/**
 * Tokens del payload serializado Ceere en Diagnóstico Específico:
 *   |||…|T3|edad|False|…|T9|dd/MM/yyyy|False|…
 *
 * Corrige en aplicación (Lite) antes del INSERT/UPDATE — sin triggers en BD.
 */

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Fecha local → dd/MM/yyyy (estilo Ceere / SQL 103). */
export function formatFechaCeere(d: Date): string {
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Sustituye el valor de |Token|valor|flag| dejando el flag intacto. */
export function replaceHcToken(
  payload: string,
  token: string,
  newValue: string,
): string {
  if (!payload || !token) return payload;
  const needle = `|${token}|`;
  const pos = payload.indexOf(needle);
  if (pos < 0) return payload;
  const afterName = pos + needle.length;
  const pipeValueEnd = payload.indexOf('|', afterName);
  if (pipeValueEnd < 0) return payload;
  return (
    payload.slice(0, afterName) + newValue + payload.slice(pipeValueEnd)
  );
}

export function corregirT3T9EnPayload(
  payload: string,
  opts: { edad?: number | string | null; fechaNacimiento?: Date | null },
): string {
  if (!payload) return payload;
  let out = payload;
  if (
    opts.edad != null &&
    String(opts.edad).trim() !== '' &&
    out.includes('|T3|')
  ) {
    out = replaceHcToken(out, 'T3', String(opts.edad).trim());
  }
  if (opts.fechaNacimiento && !Number.isNaN(opts.fechaNacimiento.getTime()) && out.includes('|T9|')) {
    out = replaceHcToken(out, 'T9', formatFechaCeere(opts.fechaNacimiento));
  }
  return out;
}
