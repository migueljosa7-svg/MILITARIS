"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Ajustes, Datos, Operacion, UsuarioDemo } from "@/types";
import { buscarUsuario } from "@/data/usuarios";
import {
  cargarEstado,
  exportarJSON,
  importarJSON,
  persistir,
  restablecerDemo,
  type Estado,
  type ModoAlmacen,
} from "@/lib/db";
import { registrarServiceWorker } from "@/lib/pwa";
import { nuevoId } from "@/lib/ids";

export interface Aviso {
  id: string;
  texto: string;
  tipo: "ok" | "error";
}

interface Contexto {
  cargando: boolean;
  errorCarga: boolean;
  datos: Datos;
  ajustes: Ajustes;
  usuario: UsuarioDemo | undefined;
  modo: ModoAlmacen;
  avisos: Aviso[];
  avisar: (texto: string, tipo?: Aviso["tipo"]) => void;
  /**
   * Calcula los cambios sobre los datos MÁS RECIENTES y los guarda.
   * Devuelve false (y muestra el motivo) si la acción no es válida o no se pudo guardar.
   */
  ejecutar: (accion: (datos: Datos) => Operacion[], mensajeOk?: string) => Promise<boolean>;
  cambiarAjustes: (cambios: Partial<Ajustes>) => void;
  restablecer: () => Promise<void>;
  exportar: () => string;
  importar: (texto: string) => Promise<void>;
}

const AppContext = createContext<Contexto | null>(null);

const VACIO: Estado = {
  datos: { jornadas: [], solicitudes: [], comisiones: [], documentos: [], comunicaciones: [], eventos: [], bandeja: [], auditoria: [] },
  ajustes: { usuarioActivoId: null, ubicacionSimulada: false },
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
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  // Copia síncrona: evita duplicados con dobles pulsaciones antes de volver a pintar.
  const actual = useRef<Estado>(VACIO);
  const canal = useRef<BroadcastChannel | null>(null);

  const fijar = useCallback((e: Estado) => {
    actual.current = e;
    setEstado(e);
  }, []);

  const avisar = useCallback((texto: string, tipo: Aviso["tipo"] = "ok") => {
    const id = nuevoId("t");
    setAvisos((a) => [...a.slice(-1), { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === "error" ? 6000 : 3500);
  }, []);

  const recargar = useCallback(async () => {
    try {
      const r = await cargarEstado();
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
    cargarEstado().then(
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
        await persistir(ops, siguiente);
        canal.current?.postMessage("cambio");
        return true;
      } catch (error) {
        console.error(error);
        avisar("No se pudo guardar en el navegador (¿espacio lleno?). Se deshace el cambio.", "error");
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
        ops = accion(actual.current.datos);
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
      await restablecerDemo(actual.current.ajustes.usuarioActivoId);
      await recargar();
      canal.current?.postMessage("cambio");
      avisar("Datos de demostración restablecidos.");
    } catch (error) {
      console.error(error);
      avisar("No se pudieron restablecer los datos.", "error");
    }
  }, [recargar, avisar]);

  const importar = useCallback(
    async (texto: string) => {
      await importarJSON(texto);
      await recargar();
      canal.current?.postMessage("cambio");
    },
    [recargar],
  );

  const exportar = useCallback(() => exportarJSON(actual.current), []);

  const valor = useMemo<Contexto>(
    () => ({
      cargando,
      errorCarga,
      datos: estado.datos,
      ajustes: estado.ajustes,
      usuario: buscarUsuario(estado.ajustes.usuarioActivoId),
      modo,
      avisos,
      avisar,
      ejecutar,
      cambiarAjustes,
      restablecer,
      exportar,
      importar,
    }),
    [cargando, errorCarga, estado, modo, avisos, avisar, ejecutar, cambiarAjustes, restablecer, exportar, importar],
  );

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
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
