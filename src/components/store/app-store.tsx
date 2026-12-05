"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Ajustes, Datos, Operacion, UsuarioDemo } from "@/types";
import { almacen, auth } from "@/lib/adapters";
import type { Estado, ModoAlmacen } from "@/lib/db";
import { registrarServiceWorker } from "@/lib/pwa";
import { nuevoId } from "@/lib/ids";
import type { Mensaje } from "@/lib/mensajes";

export interface Aviso extends Mensaje {
  id: string;
  tipo: "ok" | "error";
}

interface Contexto {
  cargando: boolean;
  errorCarga: boolean;
  datos: Datos;
  ajustes: Ajustes;
  usuario: UsuarioDemo | undefined;
  modo: ModoAlmacen;
  /** Ajustes más recientes, para comprobarlos al terminar una tarea lenta. */
  leerAjustes: () => Ajustes;
  avisar: (mensaje: string | Mensaje, tipo?: Aviso["tipo"]) => void;
  cerrarAviso: () => void;
  /**
   * Calcula los cambios sobre los datos MÁS RECIENTES y los guarda.
   * Devuelve false (y muestra el motivo) si la acción no es válida o no se pudo guardar.
   */
  ejecutar: (accion: (datos: Datos) => Operacion[], mensajeOk?: string | Mensaje) => Promise<boolean>;
  cambiarAjustes: (cambios: Partial<Ajustes>) => void;
  iniciarSesion: (id: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
  restablecer: () => Promise<void>;
  exportar: () => string;
  importar: (texto: string) => Promise<void>;
}

const AppContext = createContext<Contexto | null>(null);
const AvisoContext = createContext<Aviso | null>(null);

export const useAviso = () => useContext(AvisoContext);

const VACIO: Estado = {
  datos: { jornadas: [], solicitudes: [], comisiones: [], documentos: [], comunicaciones: [], eventos: [], bandeja: [], auditoria: [] },
  ajustes: { usuarioActivoId: null, ubicacionActivada: false, letra: "normal" },
};

function aplicar(datos: Datos, ops: Operacion[]): Datos {
  const siguiente = { ...datos };
  for (const op of ops) {
    const lista = siguiente[op.coleccion] as { id: string }[];
    let nueva: { id: string }[];
    if (op.accion === "borrar") nueva = lista.filter((x) => x.id !== op.id);
    else if (lista.some((x) => x.id === op.item.id)) nueva = lista.map((x) => (x.id === op.item.id ? op.item : x));
    else nueva = [...lista, op.item];
    (siguiente as Record<string, unknown>)[op.coleccion] = nueva;
  }
  return siguiente;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(VACIO);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [modo, setModo] = useState<ModoAlmacen>("indexeddb");
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Copia síncrona: evita duplicados con dobles pulsaciones antes de volver a pintar.
  const actual = useRef<Estado>(VACIO);
  const canal = useRef<BroadcastChannel | null>(null);

  const fijar = useCallback((e: Estado) => {
    actual.current = e;
    setEstado(e);
  }, []);

  const cerrarAviso = useCallback(() => {
    clearTimeout(temporizador.current);
    setAviso(null);
  }, []);

  // Un solo mensaje a la vez, con tiempo de sobra para leerlo.
  const avisar = useCallback<Contexto["avisar"]>((mensaje, tipo = "ok") => {
    const datos = typeof mensaje === "string" ? { titulo: mensaje } : mensaje;
    clearTimeout(temporizador.current);
    setAviso({ ...datos, tipo, id: nuevoId("t") });
    // Los errores se quedan hasta que la persona los cierra.
    if (tipo !== "error") temporizador.current = setTimeout(() => setAviso(null), datos.detalle ? 10_000 : 6000);
  }, []);

  const recargar = useCallback(async () => {
    try {
      const r = await almacen.cargar();
      fijar(r.estado);
      setModo(r.modo);
      setErrorCarga(false);
    } catch (error) {
      console.error(error);
      setErrorCarga(true);
    } finally {
      setCargando(false);
    }
  }, [fijar]);

  useEffect(() => {
    registrarServiceWorker();
    let vivo = true;
    almacen.cargar().then(
      (r) => {
        if (!vivo) return;
        fijar(r.estado);
        setModo(r.modo);
        setCargando(false);
      },
      (error) => {
        console.error(error);
        if (!vivo) return;
        setErrorCarga(true);
        setCargando(false);
      },
    );
    if ("BroadcastChannel" in window) {
      canal.current = new BroadcastChannel("militaris-demo");
      canal.current.onmessage = () => void recargar();
    }
    return () => {
      vivo = false;
      canal.current?.close();
      canal.current = null;
    };
  }, [fijar, recargar]);

  const guardar = useCallback(
    async (ops: Operacion[], siguiente: Estado) => {
      fijar(siguiente);
      try {
        await almacen.aplicar(ops, siguiente);
        canal.current?.postMessage("cambio");
        return true;
      } catch (error) {
        console.error(error);
        avisar({ titulo: "No se ha podido guardar", detalle: "Puede que al móvil le quede poco espacio. Borra algún documento y prueba otra vez." }, "error");
        await recargar();
        return false;
      }
    },
    [fijar, avisar, recargar],
  );

  const ejecutar = useCallback<Contexto["ejecutar"]>(
    async (accion, mensajeOk) => {
      let ops: Operacion[];
      try {
        ops = almacen.preparar(accion(actual.current.datos));
      } catch (error) {
        avisar(error instanceof Error ? error.message : "No se pudo completar la acción.", "error");
        return false;
      }
      const ok = await guardar(ops, { ...actual.current, datos: aplicar(actual.current.datos, ops) });
      if (ok && mensajeOk) avisar(mensajeOk);
      return ok;
    },
    [guardar, avisar],
  );

  const cambiarAjustes = useCallback(
    (cambios: Partial<Ajustes>) => {
      void guardar([], { ...actual.current, ajustes: { ...actual.current.ajustes, ...cambios } });
    },
    [guardar],
  );

  const restablecer = useCallback(async () => {
    try {
      await almacen.restablecer(actual.current.ajustes.usuarioActivoId, actual.current.ajustes.letra);
      await recargar();
      canal.current?.postMessage("cambio");
      avisar({ titulo: "Datos de demostración restablecidos", detalle: "Todo está como al principio." });
    } catch (error) {
      console.error(error);
      avisar("No se pudieron restablecer los datos.", "error");
    }
  }, [recargar, avisar]);

  const importar = useCallback(
    async (texto: string) => {
      await almacen.importar(texto);
      await recargar();
      canal.current?.postMessage("cambio");
    },
    [recargar],
  );

  const exportar = useCallback(() => almacen.exportar(actual.current), []);

  const iniciarSesion = useCallback(
    async (id: string) => {
      try {
        const u = await auth.iniciarSesion(id);
        cambiarAjustes({ usuarioActivoId: u.id });
      } catch (error) {
        avisar(error instanceof Error ? error.message : "No se pudo entrar.", "error");
      }
    },
    [cambiarAjustes, avisar],
  );

  const cerrarSesion = useCallback(async () => {
    await auth.cerrarSesion();
    cambiarAjustes({ usuarioActivoId: null });
  }, [cambiarAjustes]);

  const leerAjustes = useCallback(() => actual.current.ajustes, []);

  useEffect(() => {
    document.documentElement.dataset.letra = estado.ajustes.letra;
  }, [estado.ajustes.letra]);

  const valor = useMemo<Contexto>(
    () => ({
      cargando,
      errorCarga,
      datos: estado.datos,
      ajustes: estado.ajustes,
      usuario: auth.buscarUsuario(estado.ajustes.usuarioActivoId),
      modo,
      leerAjustes,
      avisar,
      cerrarAviso,
      ejecutar,
      cambiarAjustes,
      iniciarSesion,
      cerrarSesion,
      restablecer,
      exportar,
      importar,
    }),
    [cargando, errorCarga, estado, modo, leerAjustes, avisar, cerrarAviso, ejecutar, cambiarAjustes, iniciarSesion, cerrarSesion, restablecer, exportar, importar],
  );

  return (
    <AppContext.Provider value={valor}>
      <AvisoContext.Provider value={aviso}>{children}</AvisoContext.Provider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const c = useContext(AppContext);
  if (!c) throw new Error("useApp debe usarse dentro de AppProvider");
  return c;
}

/** Para las pantallas, que solo se muestran con un perfil elegido. */
export function useSesion() {
  const app = useApp();
  if (!app.usuario) throw new Error("No hay perfil de demostración activo");
  return { ...app, usuario: app.usuario };
}
