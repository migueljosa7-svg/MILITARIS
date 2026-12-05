import type { Comision, CorreccionFichaje, Datos, ErroresCampos, Solicitud } from "@/types";
import { aISODia, desdeISODia, esDiaValido, formatoRango, sumarDias } from "./fechas";

export const NOMBRES_CAMPOS: Record<string, string> = {
  titulo: "Título",
  motivo: "Motivo",
  fechaInicio: "Fecha de inicio",
  fechaFin: "Fecha de fin",
  objeto: "Objeto de la comisión",
  destino: "Destino",
  transporte: "Medio de transporte",
  kilometros: "Kilómetros",
  otrosGastos: "Otros gastos",
  "correccion.fecha": "Día a corregir",
  "correccion.entrada": "Hora de entrada",
  "correccion.salida": "Hora de salida",
  "correccion.pausaMinutos": "Minutos de pausa",
};

const anioRaro = (d: string) => d < "2000-01-01" || d > "2100-12-31";

function validarFechas(e: ErroresCampos, inicio: string, fin: string, finObligatoria: boolean) {
  if (!inicio) e.fechaInicio = "Indica la fecha de inicio.";
  else if (!esDiaValido(inicio) || anioRaro(inicio)) e.fechaInicio = "Revisa la fecha de inicio: el año no parece correcto.";
  if (finObligatoria && !fin) e.fechaFin = "Indica la fecha de fin.";
  else if (fin && (!esDiaValido(fin) || anioRaro(fin))) e.fechaFin = "Revisa la fecha de fin: el año no parece correcto.";
  else if (fin && inicio && fin < inicio) e.fechaFin = "La fecha de fin no puede ser anterior a la de inicio.";
}

export function validarCorreccion(c: CorreccionFichaje, ahora: Date = new Date()): ErroresCampos {
  const e: ErroresCampos = {};
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
  const hoy = aISODia(ahora);
  if (!esDiaValido(c.fecha)) e["correccion.fecha"] = "Indica el día que quieres corregir.";
  else if (c.fecha > hoy) e["correccion.fecha"] = "No se pueden corregir días futuros.";
  if (!hora.test(c.entrada)) e["correccion.entrada"] = "Indica la hora de entrada.";
  if (!hora.test(c.salida)) e["correccion.salida"] = "Indica la hora de salida.";
  if (hora.test(c.entrada) && hora.test(c.salida) && !e["correccion.fecha"]) {
    const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
    const duracion = min(c.salida) - min(c.entrada) + (c.salidaDiaSiguiente ? 1440 : 0);
    if (duracion <= 0) e["correccion.salida"] = "La salida es anterior a la entrada. Si saliste al día siguiente, marca la casilla.";
    else if (!(c.pausaMinutos >= 0 && c.pausaMinutos < duracion))
      e["correccion.pausaMinutos"] = "La pausa debe ser menor que la jornada.";
    const diaSalida = c.salidaDiaSiguiente ? aISODia(sumarDias(desdeISODia(c.fecha), 1)) : c.fecha;
    const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
    if (diaSalida > hoy || (diaSalida === hoy && min(c.salida) > ahoraMin))
      e["correccion.salida"] = "Esa hora de salida todavía no ha llegado.";
  }
  return e;
}

export function validarSolicitud(s: Solicitud, datos: Datos, ahora: Date = new Date()): ErroresCampos {
  const e: ErroresCampos = {};
  if (s.titulo.trim().length < 3) e.titulo = "Escribe un título corto (mínimo 3 letras).";
  if (s.motivo.trim().length < 5) e.motivo = "Explica el motivo en una frase.";
  if (s.correccion) {
    const fallos = validarCorreccion(s.correccion, ahora);
    const repetida = datos.solicitudes.some(
      (o) => o.id !== s.id && o.userId === s.userId && o.estado === "pendiente" && o.correccion?.fecha === s.correccion!.fecha,
    );
    if (repetida) fallos["correccion.fecha"] = "Ya pediste corregir ese día y está esperando respuesta.";
    return { ...e, ...fallos };
  }

  const ausencia = s.tipo === "vacaciones" || s.tipo === "permiso";
  if (ausencia || s.tipo === "incidencia") validarFechas(e, s.fechaInicio, s.fechaFin, ausencia);
  else if (s.fechaFin) validarFechas(e, s.fechaInicio, s.fechaFin, false);

  if (s.tipo === "vacaciones" && !e.fechaInicio && s.fechaInicio < aISODia(ahora)) {
    e.fechaInicio = "Las vacaciones no pueden empezar en el pasado.";
  }
  if (ausencia && !e.fechaInicio && !e.fechaFin) {
    const otra = datos.solicitudes.find(
      (o) =>
        o.id !== s.id &&
        o.userId === s.userId &&
        (o.tipo === "vacaciones" || o.tipo === "permiso") &&
        (o.estado === "pendiente" || o.estado === "aprobada") &&
        o.fechaInicio <= s.fechaFin &&
        o.fechaFin >= s.fechaInicio,
    );
    if (otra) e.fechaInicio = `Se solapa con «${otra.titulo}» (${formatoRango(otra.fechaInicio, otra.fechaFin)}).`;
  }
  return e;
}

export function validarComision(c: Comision): ErroresCampos {
  const e: ErroresCampos = {};
  if (c.objeto.trim().length < 3) e.objeto = "Indica para qué es la comisión.";
  if (c.destino.trim().length < 2) e.destino = "Indica el destino (inventado).";
  validarFechas(e, c.fechaInicio, c.fechaFin, true);
  if (!c.transporte) e.transporte = "Elige el medio de transporte.";
  if (c.transporte === "vehiculo-propio" && c.kilometros === 0) e.kilometros = "Indica los kilómetros previstos.";
  if (c.kilometros < 0 || c.kilometros > 20_000) e.kilometros = "Escribe solo el número de kilómetros, por ejemplo 120.";
  if (c.otrosGastos < 0 || c.otrosGastos > 100_000) e.otrosGastos = "Escribe solo el importe, por ejemplo 12,50.";
  return e;
}
