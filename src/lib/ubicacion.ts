/**
 * Ubicación REAL, opcional y puntual: solo se pide cuando la persona la activa o la solicita.
 * No hay seguimiento continuo (nunca se usa watchPosition) ni se envía a ningún servidor.
 */
import type { Ubicacion } from "@/types";

export type ResultadoUbicacion = { ok: true; ubicacion: Ubicacion } | { ok: false; mensaje: string; denegado?: boolean };

/** Decimales que se guardan: 3 ≈ una zona de unos 100 metros, no la puerta exacta. */
const DECIMALES = 3;
const MARGEN_MINIMO_M = 100;
const ESPERA_GPS_MS = 12_000;
/** Tope absoluto: cubre el caso de que nadie conteste a la pregunta de permiso. */
const ESPERA_TOTAL_MS = 30_000;

const redondear = (n: number) => Math.round(n * 10 ** DECIMALES) / 10 ** DECIMALES;

const MENSAJES = {
  sinFuncion: "Este navegador no sabe dar la ubicación. Puedes seguir sin ella.",
  inseguro: "La ubicación solo funciona en una dirección segura (https). Puedes seguir sin ella.",
  denegado: "No has dado permiso de ubicación. Si cambias de idea, actívalo en los ajustes del navegador para esta web.",
  sinSenal: "No se encuentra señal de ubicación. Comprueba que el GPS está encendido o prueba cerca de una ventana.",
  tarde: "La ubicación está tardando demasiado. Puedes intentarlo otra vez más tarde.",
};

export function obtenerUbicacion(): Promise<ResultadoUbicacion> {
  const fallo = (mensaje: string): ResultadoUbicacion => ({ ok: false, mensaje });
  if (typeof window !== "undefined" && !window.isSecureContext) return Promise.resolve(fallo(MENSAJES.inseguro));
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(fallo(MENSAJES.sinFuncion));

  return new Promise((resolve) => {
    const tope = setTimeout(() => resolve(fallo(MENSAJES.tarde)), ESPERA_TOTAL_MS);
    const terminar = (r: ResultadoUbicacion) => {
      clearTimeout(tope);
      resolve(r);
    };
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return terminar(fallo(MENSAJES.sinSenal));
          terminar({
            ok: true,
            ubicacion: {
              lat: redondear(coords.latitude),
              lon: redondear(coords.longitude),
              margen: Math.min(1_000_000, Math.max(MARGEN_MINIMO_M, Math.round(coords.accuracy || 0))),
              tomadaEn: new Date().toISOString(),
            },
          });
        },
        (error) =>
          terminar(
            error.code === 1
              ? { ok: false, mensaje: MENSAJES.denegado, denegado: true }
              : fallo(error.code === 3 ? MENSAJES.tarde : MENSAJES.sinSenal),
          ),
        { enableHighAccuracy: false, timeout: ESPERA_GPS_MS, maximumAge: 60_000 },
      );
    } catch {
      terminar(fallo(MENSAJES.sinFuncion));
    }
  });
}

const grados = (n: number, positivo: string, negativo: string) =>
  `${Math.abs(n).toLocaleString("es-ES", { minimumFractionDigits: DECIMALES, maximumFractionDigits: DECIMALES })}° ${n >= 0 ? positivo : negativo}`;

export function describirUbicacion(u: Ubicacion): string {
  const margen = u.margen >= 1000 ? `${Math.round(u.margen / 100) / 10} km`.replace(".", ",") : `${u.margen} m`;
  return `Zona aproximada: ${grados(u.lat, "N", "S")}, ${grados(u.lon, "E", "O")} (margen de ${margen})`;
}
