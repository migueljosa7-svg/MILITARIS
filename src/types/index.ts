/** Modelos de datos de MILITARIS (demostración: todos los datos son ficticios). */

export type Rol = "tropa" | "suboficial" | "mando";

export interface UsuarioDemo {
  id: string;
  nombre: string;
  apellidos: string;
  empleo: string;
  rol: Rol;
  identificador: string;
  unidad: string;
  destino: string;
  regimen: string;
  turno: string;
  email: string;
  horasSemanales: number;
  responsableId: string | null;
}

/* ───────── Fichaje ───────── */

export type TipoMarca = "entrada" | "pausa" | "reanudar" | "salida";

/** Ubicación aproximada, capturada solo con permiso y de forma puntual. */
export interface Ubicacion {
  lat: number;
  lon: number;
  /** Margen de error en metros. */
  margen: number;
  tomadaEn: string;
}

export interface Marca {
  tipo: TipoMarca;
  /** Fecha y hora en formato ISO. */
  hora: string;
  ubicacion?: Ubicacion;
  /** Texto inventado de versiones anteriores de la demo. */
  ubicacionSimulada?: string;
}

export interface Jornada {
  id: string;
  userId: string;
  /** Día de la jornada, YYYY-MM-DD (hora local). */
  fecha: string;
  marcas: Marca[];
  corregida?: boolean;
}

export type EstadoJornada = "sin-iniciar" | "trabajando" | "pausa" | "finalizada";

/* ───────── Solicitudes y comisiones ───────── */

export type EstadoTramite = "borrador" | "pendiente" | "aprobada" | "rechazada" | "devuelta";

export interface PasoHistorial {
  fecha: string;
  estado: EstadoTramite;
  autorId: string;
  comentario?: string;
}

interface Tramite {
  id: string;
  userId: string;
  fechaInicio: string;
  fechaFin: string;
  responsableId: string;
  /** Identificadores de documentos adjuntos. */
  adjuntos: string[];
  estado: EstadoTramite;
  historial: PasoHistorial[];
  creadaEn: string;
  actualizadaEn: string;
}

export type TipoSolicitud = "permiso" | "vacaciones" | "incidencia" | "administrativa";

export interface CorreccionFichaje {
  fecha: string;
  entrada: string;
  salida: string;
  pausaMinutos: number;
  /** Turno de noche o guardia: la salida es del día siguiente. */
  salidaDiaSiguiente?: boolean;
}

export interface Solicitud extends Tramite {
  tipo: TipoSolicitud;
  titulo: string;
  motivo: string;
  correccion?: CorreccionFichaje;
  ubicacion?: Ubicacion;
}

export type Transporte = "vehiculo-oficial" | "vehiculo-propio" | "tren" | "avion";

export interface Comision extends Tramite {
  objeto: string;
  destino: string;
  transporte: Transporte | "";
  kilometros: number;
  alojamiento: boolean;
  manutencion: boolean;
  otrosGastos: number;
  observaciones: string;
}

/* ───────── Documentos ───────── */

export type TipoDocumento = "justificante" | "solicitud" | "comision" | "parte" | "personal" | "otro";

export interface Documento {
  id: string;
  userId: string;
  nombre: string;
  tipo: TipoDocumento;
  etiquetas: string[];
  mime: string;
  tamano: number;
  /** Contenido como data URL (imagen, PDF o texto). */
  dataUrl: string;
  origen: "subida" | "camara" | "plantilla" | "fichaje" | "ejemplo";
  creadoEn: string;
}

/* ───────── Comunicaciones ───────── */

export interface Contacto {
  id: string;
  nombre: string;
  email: string;
}

export interface Comunicacion {
  id: string;
  userId: string;
  destinatarios: string[];
  asunto: string;
  cuerpo: string;
  adjuntos: string[];
  estado: "borrador" | "enviada";
  actualizadaEn: string;
}

/* ───────── Calendario, bandeja y auditoría ───────── */

export type TipoEvento = "administrativo" | "recordatorio" | "solicitud" | "comision";

export interface EventoCalendario {
  id: string;
  userId: string;
  titulo: string;
  detalle?: string;
  fecha: string;
  fechaFin?: string;
  hora?: string;
  tipo: TipoEvento;
  refId?: string;
  completado?: boolean;
}

/** Elemento de la bandeja única. La categoría «notificacion» alimenta los avisos. */
export type CategoriaBandeja =
  | "pendiente"
  | "notificacion"
  | "solicitud"
  | "documento"
  | "tarea"
  | "recordatorio";

export interface ElementoBandeja {
  id: string;
  userId: string;
  categoria: CategoriaBandeja;
  titulo: string;
  detalle: string;
  fecha: string;
  leido: boolean;
  hecho: boolean;
  /** Ruta interna de la aplicación. */
  href: string;
  refId?: string;
}

export interface RegistroAuditoria {
  id: string;
  userId: string;
  fecha: string;
  accion: string;
  detalle: string;
}

export type TamanoLetra = "normal" | "grande" | "muy-grande";

export interface Ajustes {
  usuarioActivoId: string | null;
  /** Guardar la ubicación aproximada al fichar. Desactivado hasta que la persona lo encienda. */
  ubicacionActivada: boolean;
  letra: TamanoLetra;
}

export interface Datos {
  jornadas: Jornada[];
  solicitudes: Solicitud[];
  comisiones: Comision[];
  documentos: Documento[];
  comunicaciones: Comunicacion[];
  eventos: EventoCalendario[];
  bandeja: ElementoBandeja[];
  auditoria: RegistroAuditoria[];
}

export type Coleccion = keyof Datos;

export type Operacion = {
  [C in Coleccion]:
    | { accion: "guardar"; coleccion: C; item: Datos[C][number] }
    | { accion: "borrar"; coleccion: C; id: string };
}[Coleccion];

export type ErroresCampos = Record<string, string>;
