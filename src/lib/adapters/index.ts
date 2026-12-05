/** Único punto donde se elige la implementación. En la Fase 2 se cambia aquí. */
import { auditoriaLocal } from "./audit-local";
import { authDemo } from "./auth-demo";
import { almacenLocal } from "./storage-local";
import type { AuditLogger, AuthProvider, StorageAdapter } from "./types";

export const auth: AuthProvider = authDemo;
export const almacen: StorageAdapter = almacenLocal;
export const auditoria: AuditLogger = auditoriaLocal;

export type { AuditLogger, AuthProvider, Permiso, StorageAdapter } from "./types";
