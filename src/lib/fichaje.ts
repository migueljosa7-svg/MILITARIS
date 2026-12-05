import type { EstadoJornada, Jornada, TipoMarca } from "@/types";
import { aISODia, inicioSemana, sumarDias } from "./fechas";

/** Una jornada abierta más de este tiempo se considera olvidada (deja margen a una guardia de 24 h). */
const MAX_JORNADA_ABIERTA_MS = 26 * 3_600_000;

export function estadoDe(j: Jornada | undefined): EstadoJornada {
  const ultima = j?.marcas[j.marcas.length - 1];
  if (!ultima) return "sin-iniciar";
  if (ultima.tipo === "salida") return "finalizada";
  if (ultima.tipo === "pausa") return "pausa";
  return "trabajando";
}

export function jornadasDe(jornadas: Jornada[], userId: string): Jornada[] {
  return jornadas
    .filter((j) => j.userId === userId && j.marcas.length > 0)
    .sort((a, b) => b.marcas[0].hora.localeCompare(a.marcas[0].hora));
}

/**
 * Jornada que gobierna el botón de fichaje: la abierta o, si no hay, la última de hoy.
 * Las jornadas olvidadas se excluyen: solo se arreglan con una corrección.
 */
export function jornadaActual(jornadas: Jornada[], userId: string, ahora: Date): Jornada | undefined {
  const propias = jornadasDe(jornadas, userId).filter((j) => !estaOlvidada(j, ahora));
  const abierta = propias.find((j) => estadoDe(j) !== "finalizada");
  return abierta ?? propias.find((j) => j.fecha === aISODia(ahora));
}

export function jornadaOlvidada(jornadas: Jornada[], userId: string, ahora: Date): Jornada | undefined {
  return jornadasDe(jornadas, userId).find((j) => estaOlvidada(j, ahora));
}

export function estaOlvidada(j: Jornada, ahora: Date): boolean {
  return (
    estadoDe(j) !== "finalizada" &&
    ahora.getTime() - new Date(j.marcas[0].hora).getTime() > MAX_JORNADA_ABIERTA_MS
  );
}

export function minutosDe(j: Jornada, ahora: Date): { trabajados: number; pausa: number } {
  let trabajados = 0;
  let pausa = 0;
  for (let i = 0; i < j.marcas.length; i++) {
    const actual = j.marcas[i];
    if (actual.tipo === "salida") continue;
    const siguiente = j.marcas[i + 1];
    if (!siguiente && estaOlvidada(j, ahora)) continue;
    const fin = siguiente ? new Date(siguiente.hora) : ahora;
    const min = Math.max(0, (fin.getTime() - new Date(actual.hora).getTime()) / 60_000);
    if (actual.tipo === "pausa") pausa += min;
    else trabajados += min;
  }
  return { trabajados, pausa };
}

export const TRANSICIONES: Record<EstadoJornada, TipoMarca[]> = {
  "sin-iniciar": ["entrada"],
  trabajando: ["salida", "pausa"],
  pausa: ["reanudar", "salida"],
  finalizada: ["entrada"],
};

export function minutosEntre(
  jornadas: Jornada[],
  userId: string,
  desde: string,
  hasta: string,
  ahora: Date,
): number {
  return jornadas
    .filter((j) => j.userId === userId && j.fecha >= desde && j.fecha <= hasta)
    .reduce((total, j) => total + minutosDe(j, ahora).trabajados, 0);
}

export function resumenSemana(jornadas: Jornada[], userId: string, ahora: Date) {
  const lunes = inicioSemana(ahora);
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = aISODia(sumarDias(lunes, i));
    return { fecha, minutos: minutosEntre(jornadas, userId, fecha, fecha, ahora) };
  });
}

export type Periodo = "dia" | "semana" | "mes";

export function rangoPeriodo(periodo: Periodo, ref: Date): { desde: string; hasta: string } {
  if (periodo === "dia") return { desde: aISODia(ref), hasta: aISODia(ref) };
  if (periodo === "semana") {
    const lunes = inicioSemana(ref);
    return { desde: aISODia(lunes), hasta: aISODia(sumarDias(lunes, 6)) };
  }
  return {
    desde: aISODia(new Date(ref.getFullYear(), ref.getMonth(), 1)),
    hasta: aISODia(new Date(ref.getFullYear(), ref.getMonth() + 1, 0)),
  };
}
