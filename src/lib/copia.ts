/** Validación de las copias JSON antes de importarlas: nada se escribe si algo no cuadra. */
import { normalizarAjustes, type Estado } from "./db";
import { buscarUsuario } from "@/data/usuarios";
import { esObjeto, ESQUEMAS, lista } from "./security/esquemas";
import { sanear } from "./security/sanitizar";

export const TAMANO_MAXIMO_COPIA = 300 * 1024 * 1024;

export function validarCopia(contenido: string): Estado {
  if (contenido.length > TAMANO_MAXIMO_COPIA) throw new Error("Ese archivo es demasiado grande para ser una copia de MILITARIS.");
  let json: unknown;
  try {
    json = JSON.parse(contenido);
  } catch {
    throw new Error("Ese archivo no es una copia de MILITARIS. Elige el que guardaste con «Guardar una copia».");
  }
  if (!esObjeto(json) || json.app !== "MILITARIS-DEMO" || json.version !== 1 || !esObjeto(json.datos)) {
    throw new Error("Ese archivo no es una copia de MILITARIS. Elige el que guardaste con «Guardar una copia».");
  }
  const origen = json.datos;
  // Solo se copian las colecciones conocidas; cualquier otra clave se descarta.
  const datos = Object.fromEntries(
    Object.entries(ESQUEMAS).map(([coleccion, regla]) => {
      const elementos = sanear(origen[coleccion]);
      const idsUnicos = Array.isArray(elementos) && new Set(elementos.map((e) => (esObjeto(e) ? e.id : e))).size === elementos.length;
      if (!lista(regla)(elementos) || !idsUnicos) {
        throw new Error(`La copia está dañada o modificada (apartado «${coleccion}»). No se ha cambiado nada.`);
      }
      return [coleccion, elementos];
    }),
  ) as unknown as Estado["datos"];
  const ajustes = normalizarAjustes(json.ajustes);
  return {
    datos,
    // Una copia nunca enciende la ubicación: el permiso lo da cada persona en su móvil.
    ajustes: { ...ajustes, usuarioActivoId: buscarUsuario(ajustes.usuarioActivoId)?.id ?? null, ubicacionActivada: false },
  };
}
