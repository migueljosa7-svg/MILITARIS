import type { Comision, CorreccionFichaje, Datos, ErroresCampos, Solicitud } from "@/types";
import { aISODia, esDiaValido, formatoRango } from "./fechas";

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

function validarFechas(e: ErroresCampos, inicio: string, fin: string, finObligatoria: boolean) {
  if (!inicio) e.fechaInicio = "Indica la fecha de inicio.";
  else if (!esDiaValido(inicio)) e.fechaInicio = "La fecha de inicio no es válida.";
  if (finObligatoria && !fin) e.fechaFin = "Indica la fecha de fin.";
  else if (fin && !esDiaValido(fin)) e.fechaFin = "La fecha de fin no es válida.";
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
  if (hora.test(c.entrada) && hora.test(c.salida)) {
    const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
    const duracion = min(c.salida) - min(c.entrada);
    if (duracion <= 0) e["correccion.salida"] = "La salida debe ser posterior a la entrada (mismo día).";
    else if (!(c.pausaMinutos >= 0 && c.pausaMinutos < duracion))
      e["correccion.pausaMinutos"] = "La pausa debe ser menor que la jornada.";
    const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
    if (c.fecha === hoy && min(c.salida) > ahoraMin) e["correccion.salida"] = "La salida no puede estar en el futuro.";
  }
  return e;
}

export function validarSolicitud(s: Solicitud, datos: Datos, ahora: Date = new Date()): ErroresCampos {
  const e: ErroresCampos = {};
  if (s.titulo.trim().length < 3) e.titulo = "Escribe un título corto (mínimo 3 letras).";
  if (s.motivo.trim().length < 5) e.motivo = "Explica el motivo en una frase.";
  if (s.correccion) return { ...e, ...validarCorreccion(s.correccion, ahora) };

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
  if (c.transporte === "vehiculo-propio" && !(c.kilometros > 0)) e.kilometros = "Indica los kilómetros previstos.";
  if (c.kilometros < 0) e.kilometros = "Los kilómetros no pueden ser negativos.";
  if (c.otrosGastos < 0) e.otrosGastos = "El importe no puede ser negativo.";
  return e;
}
