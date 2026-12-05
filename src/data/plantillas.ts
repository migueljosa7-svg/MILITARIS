import type { TipoDocumento, TipoSolicitud, UsuarioDemo } from "@/types";
import { nombreCompleto, nombreDe } from "./usuarios";

export interface Plantilla {
  id: string;
  nombre: string;
  descripcion: string;
  tipoDocumento: TipoDocumento;
  tipoSolicitud: TipoSolicitud;
  asunto: string;
  cuerpo: string;
}

export const PLANTILLAS: Plantilla[] = [
  {
    id: "solicitud",
    nombre: "Solicitud genérica",
    descripcion: "Para pedir cualquier gestión administrativa.",
    tipoDocumento: "solicitud",
    tipoSolicitud: "administrativa",
    asunto: "Solicitud administrativa",
    cuerpo: "EXPONE: que necesita realizar la siguiente gestión: [describe la gestión].\n\nSOLICITA: que se tramite según corresponda.",
  },
  {
    id: "justificante",
    nombre: "Justificante",
    descripcion: "Para justificar una ausencia o un retraso.",
    tipoDocumento: "justificante",
    tipoSolicitud: "permiso",
    asunto: "Justificación de ausencia",
    cuerpo: "Se hace constar que el día [fecha] no pude cumplir mi horario por el siguiente motivo: [motivo].\n\nSe adjunta la documentación disponible.",
  },
  {
    id: "comunicacion",
    nombre: "Comunicación previa",
    descripcion: "Para avisar con antelación de una circunstancia.",
    tipoDocumento: "solicitud",
    tipoSolicitud: "administrativa",
    asunto: "Comunicación previa",
    cuerpo: "Le comunico con antelación que el día [fecha] está previsto: [circunstancia].\n\nQuedo a su disposición.",
  },
  {
    id: "parte",
    nombre: "Parte de incidencia",
    descripcion: "Para dejar constancia de una incidencia.",
    tipoDocumento: "parte",
    tipoSolicitud: "incidencia",
    asunto: "Parte de incidencia",
    cuerpo: "Fecha y hora: [fecha y hora].\nLugar (ficticio): [lugar].\nDescripción de lo ocurrido: [descripción].\nMedidas tomadas: [medidas].",
  },
];

export function componerDocumento(u: UsuarioDemo, asunto: string, cuerpo: string): string {
  return [
    "*** DOCUMENTO FICTICIO DE DEMOSTRACIÓN — SIN VALIDEZ ***",
    "",
    `De: ${u.empleo} ${nombreCompleto(u)} (${u.identificador})`,
    `Unidad: ${u.unidad}`,
    `Destino: ${u.destino}`,
    `Para: ${u.responsableId ? nombreDe(u.responsableId) : "Jefatura (ficticia)"}`,
    `Fecha: ${new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}`,
    "",
    `ASUNTO: ${asunto}`,
    "",
    cuerpo,
    "",
    "Firma (simulada):",
    nombreCompleto(u),
  ].join("\n");
}

export const PLANTILLAS_CORREO = [
  { id: "retraso", nombre: "Aviso de retraso", asunto: "Aviso de retraso (demo)", cuerpo: "Buenos días:\n\nLe informo de que hoy me incorporaré con retraso. Hora prevista: [hora].\n\nUn saludo." },
  { id: "consulta", nombre: "Consulta administrativa", asunto: "Consulta administrativa (demo)", cuerpo: "Buenos días:\n\nQuería consultar lo siguiente: [consulta].\n\nGracias y un saludo." },
  { id: "documentacion", nombre: "Envío de documentación", asunto: "Remisión de documentación (demo)", cuerpo: "Buenos días:\n\nAdjunto la documentación solicitada.\n\nUn saludo." },
];

/** Texto sugerido al autocompletar una solicitud desde el perfil. */
export function sugerencia(u: UsuarioDemo, tipo: TipoSolicitud): { titulo: string; motivo: string } {
  const quien = `${u.empleo} ${nombreCompleto(u)} (${u.identificador}), de ${u.unidad}`;
  const textos: Record<TipoSolicitud, { titulo: string; motivo: string }> = {
    permiso: { titulo: "Permiso por asunto particular", motivo: `${quien}, solicita un permiso por un asunto particular (demo).` },
    vacaciones: { titulo: "Vacaciones", motivo: `${quien}, solicita el disfrute de vacaciones en las fechas indicadas.` },
    incidencia: { titulo: "Comunicación de incidencia", motivo: `${quien}, comunica la siguiente incidencia (demo): ` },
    administrativa: { titulo: "Solicitud administrativa", motivo: `${quien}, con régimen «${u.regimen}», solicita la siguiente gestión (demo): ` },
  };
  return textos[tipo];
}
