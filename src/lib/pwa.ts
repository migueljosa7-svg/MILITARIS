"use client";

/** Utilidades PWA: registro del service worker, instalación y detección de plataforma. */

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type Plataforma = "ios" | "android" | "escritorio";

export interface EstadoPWA {
  listo: boolean;
  instalada: boolean;
  instalable: boolean;
  plataforma: Plataforma;
  navegador: "safari" | "chrome" | "edge" | "firefox" | "otro";
  contextoSeguro: boolean;
  soportaServiceWorker: boolean;
  soportaIndexedDB: boolean;
  serviceWorkerActivo: boolean;
}

const ESTADO_SERVIDOR: EstadoPWA = {
  listo: false,
  instalada: false,
  instalable: false,
  plataforma: "escritorio",
  navegador: "otro",
  contextoSeguro: true,
  soportaServiceWorker: false,
  soportaIndexedDB: false,
  serviceWorkerActivo: false,
};

let evento: EventoInstalacion | null = null;
let recienInstalada = false;
let swActivo = false;
let cache: EstadoPWA | null = null;
const oyentes = new Set<() => void>();

function notificar() {
  cache = null;
  oyentes.forEach((f) => f());
}

if (typeof window !== "undefined") {
  // Se registra al cargar el módulo para no perder el evento.
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    evento = e as EventoInstalacion;
    notificar();
  });
  window.addEventListener("appinstalled", () => {
    evento = null;
    recienInstalada = true;
    notificar();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener("change", notificar);
}

export function detectarPlataforma(ua: string, puntosTactiles: number): Pick<EstadoPWA, "plataforma" | "navegador"> {
  // iPadOS se identifica como Macintosh: se distingue por la pantalla táctil.
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && puntosTactiles > 1);
  const plataforma: Plataforma = ios ? "ios" : /Android/.test(ua) ? "android" : "escritorio";
  const navegador = /Edg|EdgiOS/.test(ua)
    ? "edge"
    : /Firefox|FxiOS/.test(ua)
      ? "firefox"
      : /Chrome|CriOS/.test(ua)
        ? "chrome"
        : /Safari/.test(ua)
          ? "safari"
          : "otro";
  return { plataforma, navegador };
}

function leerEstado(): EstadoPWA {
  cache ??= {
    listo: true,
    instalada:
      recienInstalada ||
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    instalable: evento !== null,
    ...detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints),
    contextoSeguro: window.isSecureContext,
    soportaServiceWorker: "serviceWorker" in navigator,
    soportaIndexedDB: "indexedDB" in window,
    serviceWorkerActivo: swActivo,
  };
  return cache;
}

export const almacenPWA = {
  suscribir(f: () => void) {
    oyentes.add(f);
    return () => {
      oyentes.delete(f);
    };
  },
  leer: leerEstado,
  leerServidor: () => ESTADO_SERVIDOR,
};

export async function instalarAplicacion(): Promise<boolean> {
  if (!evento) return false;
  const e = evento;
  await e.prompt();
  const { outcome } = await e.userChoice;
  // El aviso del navegador solo puede usarse una vez.
  evento = null;
  notificar();
  return outcome === "accepted";
}

export function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production") return;
  const registrar = () =>
    navigator.serviceWorker
      .register(`/sw.js?v=${process.env.NEXT_PUBLIC_VERSION_APP}`)
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        swActivo = true;
        notificar();
      })
      .catch((error) => console.warn("No se pudo registrar el service worker.", error));
  // La precarga para usar sin conexión espera a que la primera pantalla esté lista.
  if (document.readyState === "complete") void registrar();
  else window.addEventListener("load", () => void registrar(), { once: true });
}
