/** Validación de las copias JSON antes de importarlas: nada se escribe si algo no cuadra. */
import type { Coleccion } from "@/types";
import type { Estado } from "./db";
import { esDiaValido } from "./fechas";
import { buscarUsuario } from "@/data/usuarios";
import {
  CATEGORIAS_BANDEJA,
  ESTADOS_TRAMITE,
  MARCAS,
  TIPOS_DOCUMENTO,
  TIPOS_EVENTO,
  TIPOS_SOLICITUD,
  TRANSPORTES,
} from "@/data/catalogos";

type Objeto = Record<string, unknown>;
type Regla = (v: unknown) => boolean;

const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null && !Array.isArray(v);
const texto: Regla = (v) => typeof v === "string";
const numero: Regla = (v) => typeof v === "number" && Number.isFinite(v);
const logico: Regla = (v) => typeof v === "boolean";
const momento: Regla = (v) => typeof v === "string" && !Number.isNaN(Date.parse(v));
const dia: Regla = (v) => typeof v === "string" && esDiaValido(v);
const diaOpcional: Regla = (v) => v === undefined || v === "" || dia(v);
const en = (catalogo: object): Regla => (v) => typeof v === "string" && Object.hasOwn(catalogo, v);
const lista = (r: Regla): Regla => (v) => Array.isArray(v) && v.every(r);
const forma = (reglas: Record<string, Regla>): Regla => (v) =>
  esObjeto(v) && Object.entries(reglas).every(([k, r]) => r(v[k]));
const rutaInterna: Regla = (v) => typeof v === "string" && /^\/(?!\/)/.test(v) && !v.includes("\\");
const dataUrl: Regla = (v) =>
  typeof v === "string" && /^data:(image\/(jpeg|png|webp|gif)|application\/pdf|text\/plain)[;,]/.test(v);

const paso = forma({ fecha: momento, estado: en(ESTADOS_TRAMITE), autorId: texto });
const tramite = {
  id: texto,
  userId: texto,
  fechaInicio: diaOpcional,
  fechaFin: diaOpcional,
  responsableId: texto,
  adjuntos: lista(texto),
  estado: en(ESTADOS_TRAMITE),
  historial: lista(paso),
  creadaEn: momento,
  actualizadaEn: momento,
};

const ESQUEMAS: Record<Coleccion, Regla> = {
  jornadas: forma({ id: texto, userId: texto, fecha: dia, marcas: lista(forma({ tipo: en(MARCAS), hora: momento })) }),
  solicitudes: forma({
    ...tramite,
    tipo: en(TIPOS_SOLICITUD),
    titulo: texto,
    motivo: texto,
    correccion: (v) => v === undefined || forma({ fecha: dia, entrada: texto, salida: texto, pausaMinutos: numero })(v),
  }),
  comisiones: forma({
    ...tramite,
    objeto: texto,
    destino: texto,
    transporte: (v) => v === "" || en(TRANSPORTES)(v),
    kilometros: numero,
    alojamiento: logico,
    manutencion: logico,
    otrosGastos: numero,
    observaciones: texto,
  }),
  documentos: forma({
    id: texto, userId: texto, nombre: texto, tipo: en(TIPOS_DOCUMENTO), etiquetas: lista(texto),
    mime: texto, tamano: numero, dataUrl, origen: texto, creadoEn: momento,
  }),
  comunicaciones: forma({
    id: texto, userId: texto, destinatarios: lista(texto), asunto: texto, cuerpo: texto,
    adjuntos: lista(texto), estado: (v) => v === "borrador" || v === "enviada", actualizadaEn: momento,
  }),
  eventos: forma({ id: texto, userId: texto, titulo: texto, fecha: dia, fechaFin: diaOpcional, tipo: en(TIPOS_EVENTO) }),
  bandeja: forma({
    id: texto, userId: texto, categoria: en(CATEGORIAS_BANDEJA), titulo: texto, detalle: texto,
    fecha: momento, leido: logico, hecho: logico, href: rutaInterna,
  }),
  auditoria: forma({ id: texto, userId: texto, fecha: momento, accion: texto, detalle: texto }),
};

export function validarCopia(contenido: string): Estado {
  let json: unknown;
  try {
    json = JSON.parse(contenido);
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  if (!esObjeto(json) || json.app !== "MILITARIS-DEMO" || json.version !== 1 || !esObjeto(json.datos)) {
    throw new Error("El archivo no es una copia de MILITARIS (demo).");
  }
  const datos = json.datos;
  for (const [coleccion, regla] of Object.entries(ESQUEMAS)) {
    if (!lista(regla)(datos[coleccion])) {
      throw new Error(`La copia tiene datos incorrectos en «${coleccion}». No se ha cambiado nada.`);
    }
  }
  const ajustes = esObjeto(json.ajustes) ? json.ajustes : {};
  const activo = typeof ajustes.usuarioActivoId === "string" ? ajustes.usuarioActivoId : null;
  return {
    datos: Object.fromEntries(Object.keys(ESQUEMAS).map((c) => [c, datos[c]])) as unknown as Estado["datos"],
    ajustes: {
      usuarioActivoId: buscarUsuario(activo)?.id ?? null,
      ubicacionSimulada: ajustes.ubicacionSimulada === true,
    },
  };
}
