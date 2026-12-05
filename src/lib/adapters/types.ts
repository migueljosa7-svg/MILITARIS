/**
 * Contratos que separan la aplicación de su implementación actual (todo local, demo).
 * En la Fase 2 se sustituyen las implementaciones en «./index.ts». Ver SECURITY.md.
 */
import type { Ajustes, Datos, Operacion, RegistroAuditoria, UsuarioDemo } from "@/types";
import type { Estado, ModoAlmacen } from "../db";

export type Permiso = "panel.ver";

export interface AuthProvider {
  listarUsuarios(): readonly UsuarioDemo[];
  buscarUsuario(id: string | null | undefined): UsuarioDemo | undefined;
  /** Personas que dependen de un responsable. */
  equipoDe(responsableId: string): UsuarioDemo[];
  iniciarSesion(id: string): Promise<UsuarioDemo>;
  cerrarSesion(): Promise<void>;
  puede(usuario: UsuarioDemo, permiso: Permiso): boolean;
  puedeResolver(actorId: string, tramite: { userId: string; responsableId: string }): boolean;
}

export interface StorageAdapter {
  cargar(): Promise<{ estado: Estado; modo: ModoAlmacen }>;
  /** Limpia y valida los cambios. Lanza un error si alguno no es admisible. */
  preparar(ops: Operacion[]): Operacion[];
  aplicar(ops: Operacion[], resultante: Estado): Promise<void>;
  restablecer(usuarioActivoId: string | null, letra?: Ajustes["letra"]): Promise<void>;
  exportar(estado: Estado): string;
  comprobarCopia(contenido: string): void;
  importar(contenido: string): Promise<void>;
}

export interface AuditLogger {
  /**
   * Devuelve los cambios que deben guardarse junto a la acción auditada (misma transacción).
   * Un registro en servidor devolvería una lista vacía y lo anotaría por su cuenta.
   */
  registrar(userId: string, accion: string, detalle: string): Operacion[];
  consultar(datos: Datos): RegistroAuditoria[];
}
