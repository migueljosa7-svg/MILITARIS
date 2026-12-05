/** Almacenamiento local en IndexedDB, sin cifrar. */
import { validarCopia } from "../copia";
import { cargarEstado, exportarJSON, importarJSON, persistir, restablecerDemo } from "../db";
import { prepararOperaciones } from "../security/esquemas";
import type { StorageAdapter } from "./types";

export const almacenLocal: StorageAdapter = {
  cargar: cargarEstado,
  preparar: prepararOperaciones,
  aplicar: persistir,
  restablecer: restablecerDemo,
  exportar: exportarJSON,
  comprobarCopia: (contenido) => void validarCopia(contenido),
  importar: importarJSON,
};
