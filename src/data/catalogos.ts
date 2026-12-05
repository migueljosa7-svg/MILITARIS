import type {
  CategoriaBandeja,
  Contacto,
  EstadoJornada,
  EstadoTramite,
  Rol,
  TipoDocumento,
  TipoEvento,
  TipoMarca,
  TipoSolicitud,
  Transporte,
} from "@/types";

export const ROLES: Record<Rol, string> = {
  tropa: "Tropa / Marinería",
  suboficial: "Suboficial / Oficial",
  mando: "Mando / Responsable",
};

export const ESTADOS_TRAMITE: Record<EstadoTramite, string> = {
  borrador: "Borrador",
  pendiente: "Pendiente",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  devuelta: "Devuelta para corregir",
};

export const TIPOS_SOLICITUD: Record<TipoSolicitud, string> = {
  permiso: "Permiso",
  vacaciones: "Vacaciones",
  incidencia: "Incidencia",
  administrativa: "Solicitud administrativa",
};

export const ESTADOS_JORNADA: Record<EstadoJornada, string> = {
  "sin-iniciar": "Sin fichar",
  trabajando: "En jornada",
  pausa: "En pausa",
  finalizada: "Jornada finalizada",
};

export const MARCAS: Record<TipoMarca, string> = {
  entrada: "Entrada",
  pausa: "Pausa",
  reanudar: "Reanudar",
  salida: "Salida",
};

export const TIPOS_DOCUMENTO: Record<TipoDocumento, string> = {
  justificante: "Justificante",
  solicitud: "Solicitud",
  comision: "Comisión / dietas",
  parte: "Parte de incidencia",
  personal: "Personal",
  otro: "Otro",
};

export const TIPOS_EVENTO: Record<TipoEvento, string> = {
  administrativo: "Administrativo",
  recordatorio: "Recordatorio",
  solicitud: "Solicitud",
  comision: "Comisión",
};

export const CATEGORIAS_BANDEJA: Record<CategoriaBandeja, string> = {
  pendiente: "Pendiente",
  notificacion: "Aviso",
  solicitud: "Solicitud",
  documento: "Documento",
  tarea: "Tarea",
  recordatorio: "Recordatorio",
};

export const TRANSPORTES: Record<Transporte, string> = {
  "vehiculo-oficial": "Vehículo oficial",
  "vehiculo-propio": "Vehículo propio",
  tren: "Tren",
  avion: "Avión",
};

/** Importes INVENTADOS: sirven solo para ilustrar el cálculo. */
export const TARIFAS_DEMO = { manutencionDia: 30, alojamientoNoche: 60, kilometro: 0.2 };

export const UBICACION_FICTICIA = "Ubicación simulada: Base de Pruebas «El Roble» (sin GPS)";

export const CONTACTOS: Contacto[] = [
  { id: "c-personal", nombre: "Oficina de Personal (ficticia)", email: "personal@militaris.invalid" },
  { id: "c-habilitacion", nombre: "Habilitación (ficticia)", email: "habilitacion@militaris.invalid" },
  { id: "c-sanidad", nombre: "Botiquín (ficticio)", email: "botiquin@militaris.invalid" },
  { id: "u-tropa", nombre: "Sdo. Lucía Ejemplo (demo)", email: "lucia.ejemplo@militaris.invalid" },
  { id: "u-tropa2", nombre: "Mro. Pablo Inventado (demo)", email: "pablo.inventado@militaris.invalid" },
  { id: "u-sub", nombre: "Sgto. Marcos Muestra (demo)", email: "marcos.muestra@militaris.invalid" },
  { id: "u-mando", nombre: "Cap. Elena Ficticia (demo)", email: "elena.ficticia@militaris.invalid" },
];
