/** Auditoría ILUSTRATIVA en el propio navegador: puede modificarse o borrarse. */
import { nuevoId } from "../ids";
import type { AuditLogger } from "./types";

export const auditoriaLocal: AuditLogger = {
  registrar: (userId, accion, detalle) => [
    {
      accion: "guardar",
      coleccion: "auditoria",
      item: { id: nuevoId("a"), userId, fecha: new Date().toISOString(), accion, detalle },
    },
  ],
  consultar: (datos) => [...datos.auditoria].sort((a, b) => b.fecha.localeCompare(a.fecha)),
};
