"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { almacenPWA } from "@/lib/pwa";

/**
 * Si un formulario con cambios desaparece sin que la persona lo cierre
 * (botón «atrás» del móvil, un enlace…), se guarda como borrador.
 * Devuelve la función para indicar que el cierre es voluntario.
 */
export function useRescate(sinGuardar: boolean, rescatar: () => void) {
  const estado = useRef({ sinGuardar, rescatar, voluntario: false });
  useEffect(() => {
    estado.current.sinGuardar = sinGuardar;
    estado.current.rescatar = rescatar;
  });
  useEffect(() => {
    const e = estado.current;
    return () => {
      if (e.sinGuardar && !e.voluntario) e.rescatar();
    };
  }, []);
  return useCallback((voluntario = true) => {
    estado.current.voluntario = voluntario;
  }, []);
}

/** Reloj que se actualiza cada cierto tiempo y al volver a la aplicación. */
export function useAhora(intervaloMs = 15_000) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const tic = () => setAhora(new Date());
    const id = setInterval(tic, intervaloMs);
    document.addEventListener("visibilitychange", tic);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tic);
    };
  }, [intervaloMs]);
  return ahora;
}

export function usePWA() {
  return useSyncExternalStore(almacenPWA.suscribir, almacenPWA.leer, almacenPWA.leerServidor);
}

/**
 * Estado guardado en la URL (?tab=…): permite enlaces directos a cada pantalla.
 * Usa la API History (integrada con Next) para no pedir nada al servidor: funciona sin conexión.
 */
export function useParametros() {
  const params = useSearchParams();
  const fijar = useCallback((nuevos: Record<string, string | null>, opciones?: { limpiar?: boolean }) => {
    const p = new URLSearchParams(opciones?.limpiar ? "" : window.location.search);
    for (const [k, v] of Object.entries(nuevos)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    const q = p.toString();
    window.history.replaceState(null, "", q ? `${window.location.pathname}?${q}` : window.location.pathname);
  }, []);
  return { params, fijar };
}
