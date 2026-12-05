/**
 * Esquema estricto de todo lo que se guarda: ni campos de más, ni tipos distintos.
 * Lo usan tanto cada escritura como la importación de copias JSON.
 */
import type { Coleccion, Operacion } from "@/types";
import {
  CATEGORIAS_BANDEJA,
  CONTACTOS,
  ESTADOS_TRAMITE,
  MARCAS,
  TIPOS_DOCUMENTO,
  TIPOS_EVENTO,
  TIPOS_SOLICITUD,
  TRANSPORTES,
} from "@/data/catalogos";
import { buscarUsuario } from "@/data/usuarios";
import { dataUrlABytes } from "../archivos";
import { esDiaValido } from "../fechas";
import { revisarContenido, TAMANO_MAXIMO } from "./contenido";
import { sanear } from "./sanitizar";

export type Objeto = Record<string, unknown>;
export type Regla = (v: unknown) => boolean;

export const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null && !Array.isArray(v);

const texto = (maximo: number): Regla => (v) => typeof v === "string" && v.length <= maximo;
const id: Regla = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(v);
const numero: Regla = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1_000_000;
const logico: Regla = (v) => typeof v === "boolean";
const momento: Regla = (v) => typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v));
const dia: Regla = (v) => typeof v === "string" && esDiaValido(v);
const diaOVacio: Regla = (v) => v === "" || dia(v);
const hora: Regla = (v) => typeof v === "string" && (v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v));
const opcional = (r: Regla): Regla => (v) => v === undefined || r(v);
const en = (catalogo: object): Regla => (v) => typeof v === "string" && Object.hasOwn(catalogo, v);
const uno = (...valores: string[]): Regla => (v) => typeof v === "string" && valores.includes(v);
export const lista = (r: Regla, maximo = 20_000): Regla => (v) => Array.isArray(v) && v.length <= maximo && v.every(r);
const forma = (reglas: Record<string, Regla>): Regla => (v) =>
  esObjeto(v) &&
  Object.keys(v).every((k) => Object.hasOwn(reglas, k)) &&
  Object.entries(reglas).every(([k, r]) => r(v[k]));

const usuario: Regla = (v) => typeof v === "string" && !!buscarUsuario(v);
const usuarioOVacio: Regla = (v) => v === "" || usuario(v);
const contacto: Regla = (v) => CONTACTOS.some((c) => c.id === v);
const rutaInterna: Regla = (v) => typeof v === "string" && v.length <= 300 && /^\/(fichaje|gestiones|documentos|perfil)?(\?[^\\\s]*)?$/.test(v);

const entre = (min: number, max: number): Regla => (v) => typeof v === "number" && v >= min && v <= max;
const ubicacion = forma({ lat: entre(-90, 90), lon: entre(-180, 180), margen: entre(0, 1_000_000), tomadaEn: momento });

const paso = forma({ fecha: momento, estado: en(ESTADOS_TRAMITE), autorId: usuario, comentario: opcional(texto(2000)) });
const tramite = {
  id,
  userId: usuario,
  fechaInicio: diaOVacio,
  fechaFin: diaOVacio,
  responsableId: usuarioOVacio,
  adjuntos: lista(id, 50),
  estado: en(ESTADOS_TRAMITE),
  historial: lista(paso, 200),
  creadaEn: momento,
  actualizadaEn: momento,
};

const documentoBase = forma({
  id,
  userId: usuario,
  nombre: texto(200),
  tipo: en(TIPOS_DOCUMENTO),
  etiquetas: lista(texto(40), 8),
  mime: texto(40),
  tamano: (v) => typeof v === "number" && v >= 0 && v <= TAMANO_MAXIMO,
  dataUrl: texto(Math.ceil((TAMANO_MAXIMO * 4) / 3) + 200),
  origen: uno("subida", "camara", "plantilla", "fichaje", "ejemplo"),
  creadoEn: momento,
});

/** El contenido del archivo debe coincidir con el tipo declarado y respetar el tamaño máximo. */
const documento: Regla = (v) => {
  if (!documentoBase(v)) return false;
  const d = v as { mime: string; dataUrl: string };
  if (!d.dataUrl.startsWith(`data:${d.mime};base64,`)) return false;
  try {
    const bytes = dataUrlABytes(d.dataUrl);
    return bytes.length <= TAMANO_MAXIMO && revisarContenido(bytes, d.mime) === null;
  } catch {
    return false;
  }
};

export const ESQUEMAS: Record<Coleccion, Regla> = {
  jornadas: forma({
    id,
    userId: usuario,
    fecha: dia,
    marcas: lista(forma({ tipo: en(MARCAS), hora: momento, ubicacion: opcional(ubicacion), ubicacionSimulada: opcional(texto(200)) }), 100),
    corregida: opcional(logico),
  }),
  solicitudes: forma({
    ...tramite,
    tipo: en(TIPOS_SOLICITUD),
    titulo: texto(300),
    motivo: texto(2000),
    ubicacion: opcional(ubicacion),
    correccion: opcional(forma({ fecha: diaOVacio, entrada: hora, salida: hora, pausaMinutos: numero, salidaDiaSiguiente: opcional(logico) })),
  }),
  comisiones: forma({
    ...tramite,
    objeto: texto(200),
    destino: texto(100),
    transporte: (v) => v === "" || en(TRANSPORTES)(v),
    kilometros: numero,
    alojamiento: logico,
    manutencion: logico,
    otrosGastos: numero,
    observaciones: texto(2000),
  }),
  documentos: documento,
  comunicaciones: forma({
    id,
    userId: usuario,
    destinatarios: lista(contacto, 20),
    asunto: texto(200),
    cuerpo: texto(10_000),
    adjuntos: lista(id, 50),
    estado: uno("borrador", "enviada"),
    actualizadaEn: momento,
  }),
  eventos: forma({
    id,
    userId: usuario,
    titulo: texto(300),
    detalle: opcional(texto(2000)),
    fecha: dia,
    fechaFin: opcional(diaOVacio),
    hora: opcional(hora),
    tipo: en(TIPOS_EVENTO),
    refId: opcional(id),
    completado: opcional(logico),
  }),
  bandeja: forma({
    id,
    userId: usuario,
    categoria: en(CATEGORIAS_BANDEJA),
    titulo: texto(300),
    detalle: texto(2000),
    fecha: momento,
    leido: logico,
    hecho: logico,
    href: rutaInterna,
    refId: opcional(id),
  }),
  auditoria: forma({ id, userId: usuario, fecha: momento, accion: texto(200), detalle: texto(2000) }),
};

/** Limpia y valida cada cambio antes de aplicarlo. Si algo no cumple, no se guarda nada. */
export function prepararOperaciones(ops: Operacion[]): Operacion[] {
  return ops.map((op) => {
    if (op.accion === "borrar") return op;
    const item = sanear(op.item);
    if (!ESQUEMAS[op.coleccion](item)) {
      throw new Error("No se ha guardado porque hay un dato que no vale. Revisa las fechas y los números y prueba otra vez.");
    }
    return { ...op, item } as Operacion;
  });
}
