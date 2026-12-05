"use client";

import { Check, Download, X } from "lucide-react";
import { useApp } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Tarjeta } from "@/components/comunes/basicos";
import { usePWA } from "@/components/comunes/hooks";
import { instalarAplicacion, type Plataforma } from "@/lib/pwa";

const GUIAS: Record<Plataforma, { titulo: string; pasos: string[]; nota: string }> = {
  ios: {
    titulo: "iPhone / iPad (Safari)",
    pasos: [
      "Abre esta página en Safari.",
      "Toca el botón Compartir (cuadrado con una flecha hacia arriba).",
      "Desliza y elige «Añadir a pantalla de inicio».",
      "Toca «Añadir». Abre MILITARIS desde el nuevo icono.",
    ],
    nota: "En iPhone no existe botón automático de instalación. La app instalada guarda sus datos aparte de Safari: usa exportar/importar para llevarlos.",
  },
  android: {
    titulo: "Android (Chrome u otros)",
    pasos: ["Abre el menú ⋮ del navegador.", "Elige «Instalar aplicación» o «Añadir a pantalla de inicio».", "Confirma."],
    nota: "En Samsung Internet: menú ☰ → «Añadir página a» → «Pantalla de inicio».",
  },
  escritorio: {
    titulo: "Ordenador",
    pasos: [
      "Chrome o Edge: pulsa el icono de instalar en la barra de direcciones, o Menú → «Instalar MILITARIS».",
      "Safari en Mac: Archivo → «Añadir al Dock».",
      "Firefox de escritorio no permite instalarla: usa Chrome o Edge.",
    ],
    nota: "Tras instalarla se abre en su propia ventana.",
  },
};

export function BotonInstalar() {
  const pwa = usePWA();
  const { avisar } = useApp();
  if (!pwa.instalable || pwa.instalada) return null;
  return (
    <Button
      size="lg"
      data-testid="instalar"
      onClick={async () => {
        try {
          if (await instalarAplicacion()) avisar("Aplicación instalada");
        } catch {
          avisar("El navegador no ha podido abrir la instalación.", "error");
        }
      }}
    >
      <Download aria-hidden /> Instalar aplicación
    </Button>
  );
}

export function GestorPWA() {
  const pwa = usePWA();
  if (!pwa.listo) return null;
  const orden: Plataforma[] = [pwa.plataforma, ...(["ios", "android", "escritorio"] as const).filter((p) => p !== pwa.plataforma)];
  const comprobaciones: [string, boolean][] = [
    ["Conexión segura", pwa.contextoSeguro],
    ["Puede funcionar sin internet", pwa.soportaServiceWorker],
    ["Preparada para usar sin internet", pwa.serviceWorkerActivo],
    ["Puede guardar en este dispositivo", pwa.soportaIndexedDB],
  ];

  return (
    <Tarjeta titulo="Instalar la aplicación">
      <p className="rounded-xl bg-secondary p-3 font-semibold" data-testid="estado-pwa">
        {pwa.instalada ? "✓ MILITARIS está instalada en este dispositivo." : pwa.instalable ? "Lista para instalar." : "Instálala siguiendo los pasos de tu dispositivo."}
      </p>
      <BotonInstalar />
      {pwa.plataforma === "ios" && pwa.navegador !== "safari" && !pwa.instalada && (
        <p className="rounded-lg bg-aviso-fondo p-3 text-aviso">Para instalarla en iPhone, abre esta dirección en <strong>Safari</strong>.</p>
      )}
      {orden.map((p, i) => (
        <details key={p} open={i === 0} className="rounded-xl border p-3">
          <summary className="font-semibold">{GUIAS[p].titulo}{i === 0 ? " — tu dispositivo" : ""}</summary>
          <ol className="mt-2 list-inside list-decimal space-y-1">{GUIAS[p].pasos.map((x) => <li key={x}>{x}</li>)}</ol>
          <p className="mt-2 text-sm text-muted-foreground">{GUIAS[p].nota}</p>
        </details>
      ))}
      <details className="rounded-xl border px-3">
      <summary className="font-semibold">Comprobaciones</summary>
      <ul className="grid gap-1 pb-3 text-sm">
        {comprobaciones.map(([texto, ok]) => (
          <li key={texto} className="flex items-center gap-2">
            {ok ? <Check className="size-4 text-exito" aria-label="Sí" /> : <X className="size-4 text-destructive" aria-label="No" />}
            {texto}
          </li>
        ))}
      </ul>
      </details>
      {process.env.NODE_ENV !== "production" && (
        <p className="text-sm text-aviso">Modo desarrollo: el service worker solo se activa con «npm run build» y «npm start», o en el despliegue.</p>
      )}
    </Tarjeta>
  );
}
