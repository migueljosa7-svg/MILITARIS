/** Asistente SIMULADO: reglas fijas, sin servicios externos. */
import type { Datos } from "@/types";
import { normalizar } from "./busqueda";
import { NOMBRES_CAMPOS, validarComision, validarSolicitud } from "./validacion";

export type IdGuia = "vacaciones" | "permiso" | "incidencia" | "fichaje" | "comision" | "justificante" | "aviso";

export interface Guia {
  id: IdGuia;
  pregunta: string;
  claves: string[];
  pasos: string[];
  recomendacion: string;
  acciones: { texto: string; href: string }[];
}

export const GUIAS: Guia[] = [
  {
    id: "vacaciones",
    pregunta: "Pedir vacaciones",
    claves: ["vacacion", "descanso", "verano"],
    pasos: ["Abre una solicitud de vacaciones.", "Pulsa «Rellenar con mis datos» y ajusta las fechas.", "Envíala. La verás en la bandeja y en el calendario."],
    recomendacion: "no necesitas plantilla; la solicitud ya se autocompleta.",
    acciones: [{ texto: "Empezar solicitud de vacaciones", href: "/gestiones?tab=solicitudes&nueva=1&tipo=vacaciones" }],
  },
  {
    id: "permiso",
    pregunta: "Pedir un permiso",
    claves: ["permiso", "asunto", "libre", "ausen", "medico", "cita", "enferm", "baja"],
    pasos: ["Abre una solicitud de permiso.", "Indica fechas y motivo.", "Adjunta un justificante si lo tienes y envía."],
    recomendacion: "«Justificante», si tienes que explicar una ausencia.",
    acciones: [
      { texto: "Empezar solicitud de permiso", href: "/gestiones?tab=solicitudes&nueva=1&tipo=permiso" },
      { texto: "Usar plantilla de justificante", href: "/documentos?plantilla=justificante" },
    ],
  },
  {
    id: "fichaje",
    pregunta: "He fichado mal o se me olvidó",
    claves: ["fich", "hora", "olvid", "entrada", "salida", "correg"],
    pasos: ["Ve a Fichaje y toca «Corregir fichaje».", "Pon el día y las horas correctas.", "Envía: al aprobarse se actualiza tu historial."],
    recomendacion: "no hace falta; usa el formulario de corrección.",
    acciones: [{ texto: "Corregir un fichaje", href: "/fichaje?corregir=hoy" }],
  },
  {
    id: "incidencia",
    pregunta: "Comunicar una incidencia",
    claves: ["incidencia", "averia", "problema", "parte", "rot"],
    pasos: ["Rellena el «Parte de incidencia».", "Toca «A solicitud» para adjuntarlo.", "Revisa y envía."],
    recomendacion: "«Parte de incidencia».",
    acciones: [
      { texto: "Rellenar parte de incidencia", href: "/documentos?plantilla=parte" },
      { texto: "Crear la incidencia sin plantilla", href: "/gestiones?tab=solicitudes&nueva=1&tipo=incidencia" },
    ],
  },
  {
    id: "comision",
    pregunta: "Preparar una comisión y dietas",
    claves: ["comision", "dieta", "viaje", "gasto", "billete", "curso"],
    pasos: ["Abre una comisión y toca «Preparar borrador rápido».", "Ajusta destino, fechas y transporte.", "Escanea los justificantes y envía."],
    recomendacion: "el borrador rápido de comisiones.",
    acciones: [{ texto: "Nueva comisión", href: "/gestiones?tab=comisiones&nueva=1" }],
  },
  {
    id: "justificante",
    pregunta: "Conseguir un justificante de horas",
    claves: ["justificante", "certificad", "comprobante", "resumen"],
    pasos: ["Ve a Fichaje.", "En «Justificante» elige día, semana o mes.", "Imprime, descarga o guárdalo en Documentos."],
    recomendacion: "el justificante automático de Fichaje.",
    acciones: [
      { texto: "Ir a Fichaje", href: "/fichaje" },
      { texto: "Plantilla de justificante de ausencia", href: "/documentos?plantilla=justificante" },
    ],
  },
  {
    id: "aviso",
    pregunta: "Enviar un aviso o correo",
    claves: ["aviso", "avisar", "correo", "mensaje", "comunic", "retraso", "email"],
    pasos: ["Abre un mensaje nuevo.", "Elige destinatario y una plantilla.", "Pulsa «Enviar (simulado)»."],
    recomendacion: "«Comunicación previa» si necesitas un documento.",
    acciones: [
      { texto: "Escribir aviso", href: "/perfil?tab=comunicaciones&nueva=1" },
      { texto: "Plantilla de comunicación previa", href: "/documentos?plantilla=comunicacion" },
    ],
  },
];

export type Interpretacion = { tipo: IdGuia | "incompletas" } | { tipo: "documentos"; consulta: string };

export function interpretar(texto: string): Interpretacion | null {
  const t = normalizar(texto).trim();
  if (!t) return null;
  const buscar = t.match(/^(?:busca[r]?|encuentra|encontrar|donde esta)\s*(?:el |la |un |mi |mis )?(?:documentos?)?\s*(?:de |del )?(.*)$/);
  if (buscar) return { tipo: "documentos", consulta: buscar[1].replace(/[?¿]/g, "").trim() };
  // Consultar horas no es lo mismo que haber fichado mal.
  if (/(ver|consultar|cuantas|resumen)\b.*\bhoras/.test(t)) return { tipo: "justificante" };
  if (/falta|incomplet|pendiente|borrador/.test(t) && !/fich|entrada|salida/.test(t)) return { tipo: "incompletas" };
  if (t.includes("documento")) return { tipo: "documentos", consulta: "" };
  const guia = GUIAS.find((g) => g.claves.some((c) => new RegExp(`\\b${c}`).test(t)));
  return guia ? { tipo: guia.id } : null;
}

export function revisarIncompletas(datos: Datos, userId: string) {
  const abierta = (t: { userId: string; estado: string }) => t.userId === userId && (t.estado === "borrador" || t.estado === "devuelta");
  const describir = (errores: Record<string, string>) => Object.entries(errores).map(([c, m]) => `${NOMBRES_CAMPOS[c] ?? c}: ${m}`);
  return [
    ...datos.solicitudes.filter(abierta).map((s) => ({
      id: s.id,
      titulo: s.titulo || "Solicitud sin título",
      problemas: describir(validarSolicitud(s, datos)),
      href: `/gestiones?tab=solicitudes&ver=${s.id}`,
    })),
    ...datos.comisiones.filter(abierta).map((c) => ({
      id: c.id,
      titulo: `Comisión: ${c.destino || "sin destino"}`,
      problemas: describir(validarComision(c)),
      href: `/gestiones?tab=comisiones&ver=${c.id}`,
    })),
  ];
}
