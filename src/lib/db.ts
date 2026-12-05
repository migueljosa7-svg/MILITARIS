/** Persistencia local en IndexedDB, con respaldo en memoria si el navegador no la permite. */
import { openDB, type IDBPDatabase } from "idb";
import type { Ajustes, Coleccion, Datos, Operacion } from "@/types";
import { crearDatosIniciales } from "@/data/seedData";
import { blobADataUrl, dataUrlABlob, dataUrlABytes, limpiarImagen } from "./archivos";
import { validarCopia } from "./copia";
import { tieneMetadatos } from "./security/contenido";
import { nombreSeguro } from "./security/sanitizar";

const NOMBRE_BD = "militaris-demo";
const VERSION_BD = 1;
const META = "meta";

export const COLECCIONES: Coleccion[] = [
  "jornadas",
  "solicitudes",
  "comisiones",
  "documentos",
  "comunicaciones",
  "eventos",
  "bandeja",
  "auditoria",
];

export const AJUSTES_INICIALES: Ajustes = { usuarioActivoId: null, ubicacionActivada: false, letra: "normal" };

/** Reconstruye los ajustes solo con claves conocidas y valores válidos. */
export function normalizarAjustes(v: unknown): Ajustes {
  const a = (typeof v === "object" && v !== null ? v : {}) as Partial<Record<keyof Ajustes, unknown>>;
  return {
    usuarioActivoId: typeof a.usuarioActivoId === "string" ? a.usuarioActivoId : null,
    ubicacionActivada: a.ubicacionActivada === true,
    letra: a.letra === "grande" || a.letra === "muy-grande" ? a.letra : "normal",
  };
}

export interface Estado {
  datos: Datos;
  ajustes: Ajustes;
}

export type ModoAlmacen = "indexeddb" | "memoria";

let conexion: Promise<IDBPDatabase> | null = null;
let modo: ModoAlmacen = "indexeddb";
let memoria: Estado | null = null;

function abrir(): Promise<IDBPDatabase> {
  conexion ??= openDB(NOMBRE_BD, VERSION_BD, {
    upgrade(bd) {
      for (const c of COLECCIONES) {
        if (!bd.objectStoreNames.contains(c)) bd.createObjectStore(c, { keyPath: "id" });
      }
      if (!bd.objectStoreNames.contains(META)) bd.createObjectStore(META);
    },
    blocking() {
      // Otra pestaña trae una versión más nueva de la base de datos: se cede el paso.
      void conexion?.then((bd) => bd.close());
      conexion = null;
    },
    terminated() {
      conexion = null;
    },
  });
  return conexion;
}

function estadoInicial(): Estado {
  return { datos: crearDatosIniciales(), ajustes: { ...AJUSTES_INICIALES } };
}

async function escribirTodo(bd: IDBPDatabase, estado: Estado) {
  const tx = bd.transaction([...COLECCIONES, META], "readwrite");
  const tareas: Promise<unknown>[] = [];
  for (const c of COLECCIONES) {
    const almacen = tx.objectStore(c);
    tareas.push(almacen.clear());
    for (const item of estado.datos[c]) tareas.push(almacen.put(item));
  }
  tareas.push(tx.objectStore(META).put(estado.ajustes, "ajustes"));
  tareas.push(tx.objectStore(META).put(true, "inicializado"));
  await Promise.all([...tareas, tx.done]);
}

async function leerTodo(bd: IDBPDatabase): Promise<Estado> {
  const tx = bd.transaction([...COLECCIONES, META], "readonly");
  const [listas, ajustes] = await Promise.all([
    Promise.all(COLECCIONES.map((c) => tx.objectStore(c).getAll())),
    tx.objectStore(META).get("ajustes"),
  ]);
  await tx.done;
  const datos = Object.fromEntries(COLECCIONES.map((c, i) => [c, listas[i]])) as unknown as Datos;
  return { datos, ajustes: normalizarAjustes(ajustes) };
}

export async function cargarEstado(): Promise<{ estado: Estado; modo: ModoAlmacen }> {
  if (modo === "indexeddb") {
    try {
      const bd = await abrir();
      if (!(await bd.get(META, "inicializado"))) await escribirTodo(bd, estadoInicial());
      return { estado: await leerTodo(bd), modo };
    } catch (error) {
      console.warn("IndexedDB no disponible; se trabaja en memoria.", error);
      modo = "memoria";
      conexion = null;
    }
  }
  memoria ??= estadoInicial();
  return { estado: memoria, modo };
}

/** Aplica un conjunto de cambios en una única transacción (todo o nada). */
export async function persistir(ops: Operacion[], resultante: Estado): Promise<void> {
  if (modo === "memoria") {
    memoria = resultante;
    return;
  }
  const bd = await abrir();
  const tx = bd.transaction([...COLECCIONES, META], "readwrite");
  const tareas: Promise<unknown>[] = [tx.done];
  try {
    for (const op of ops) {
      tareas.push(
        op.accion === "guardar"
          ? tx.objectStore(op.coleccion).put(op.item)
          : tx.objectStore(op.coleccion).delete(op.id),
      );
    }
    tareas.push(tx.objectStore(META).put(resultante.ajustes, "ajustes"));
  } catch (error) {
    tx.abort();
    await Promise.allSettled(tareas);
    throw error;
  }
  await Promise.all(tareas);
}

async function reemplazarEstado(estado: Estado): Promise<void> {
  if (modo === "memoria") {
    memoria = estado;
    return;
  }
  await escribirTodo(await abrir(), estado);
}

export async function restablecerDemo(usuarioActivoId: string | null, letra: Ajustes["letra"] = "normal"): Promise<void> {
  const estado = estadoInicial();
  estado.ajustes = { ...estado.ajustes, usuarioActivoId, letra };
  await reemplazarEstado(estado);
}

export function exportarJSON(estado: Estado): string {
  return JSON.stringify(
    { app: "MILITARIS-DEMO", version: 1, exportadoEn: new Date().toISOString(), ...estado },
    null,
    2,
  );
}

export async function importarJSON(texto: string): Promise<void> {
  const estado = validarCopia(texto);
  estado.datos.documentos = await Promise.all(
    estado.datos.documentos.map(async (doc) => {
      if (!doc.mime.startsWith("image/") || !tieneMetadatos(dataUrlABytes(doc.dataUrl))) return doc;
      const limpia = await limpiarImagen(dataUrlABlob(doc.dataUrl, doc.mime));
      return { ...doc, mime: "image/jpeg", nombre: nombreSeguro(doc.nombre, "image/jpeg"), tamano: limpia.size, dataUrl: await blobADataUrl(limpia, "image/jpeg") };
    }),
  );
  await reemplazarEstado(estado);
}
