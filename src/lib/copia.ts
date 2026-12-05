/** Validación de las copias JSON antes de importarlas: nada se escribe si algo no cuadra. */
import type { Estado } from "./db";
import { buscarUsuario } from "@/data/usuarios";
import { esObjeto, ESQUEMAS, lista } from "./security/esquemas";
import { sanear } from "./security/sanitizar";

export const TAMANO_MAXIMO_COPIA = 60 * 1024 * 1024;

export function validarCopia(contenido: string): Estado {
  if (contenido.length > TAMANO_MAXIMO_COPIA) throw new Error("El archivo es demasiado grande para la demo.");
  let json: unknown;
  try {
    json = JSON.parse(contenido);
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  if (!esObjeto(json) || json.app !== "MILITARIS-DEMO" || json.version !== 1 || !esObjeto(json.datos)) {
    throw new Error("El archivo no es una copia de MILITARIS (demo).");
  }
  const origen = json.datos;
  // Solo se copian las colecciones conocidas; cualquier otra clave se descarta.
  const datos = Object.fromEntries(
    Object.entries(ESQUEMAS).map(([coleccion, regla]) => {
      const elementos = sanear(origen[coleccion]);
      const idsUnicos = Array.isArray(elementos) && new Set(elementos.map((e) => (esObjeto(e) ? e.id : e))).size === elementos.length;
      if (!lista(regla)(elementos) || !idsUnicos) {
        throw new Error(`La copia tiene datos incorrectos en «${coleccion}». No se ha cambiado nada.`);
      }
      return [coleccion, elementos];
    }),
  ) as unknown as Estado["datos"];
  const ajustes = esObjeto(json.ajustes) ? json.ajustes : {};
  const activo = typeof ajustes.usuarioActivoId === "string" ? ajustes.usuarioActivoId : null;
  return {
    datos,
    ajustes: {
      usuarioActivoId: buscarUsuario(activo)?.id ?? null,
      ubicacionSimulada: ajustes.ubicacionSimulada === true,
    },
  };
}
