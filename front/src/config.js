const rawApiBase = String(import.meta.env.VITE_API_BASE_URL ?? '').trim();
if (!rawApiBase) {
  throw new Error('Falta VITE_API_BASE_URL en front/.env');
}

/**
 * Puerto/protocolo salen de VITE_API_BASE_URL.
 * El hostname se toma de la barra del navegador (localhost o IP LAN).
 * Así el mismo .env sirve para http://localhost:5173 y http://IP:5173
 * sin romper cookies (mismo host front↔API).
 *
 * Nest debe escuchar en 0.0.0.0 y CORS_ORIGIN incluir ambos origins.
 */
export function getApiOrigin() {
  const trimmed = rawApiBase.replace(/\/$/, '');
  try {
    const u = new URL(trimmed);
    if (typeof window !== 'undefined' && window.location?.hostname) {
      u.hostname = window.location.hostname;
    }
    return u.origin;
  } catch {
    return trimmed;
  }
}

export function getApiV1() {
  return `${getApiOrigin()}/api/v1`;
}

/** @deprecated prefer getApiOrigin() — valor al cargar el módulo */
export const API_ORIGIN = getApiOrigin();
/** @deprecated prefer getApiV1() */
export const API_V1 = getApiV1();
