"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, Bell, CheckCircle2, ShieldCheck, WifiOff } from "lucide-react";
import { useApp } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { bandejaDe } from "@/lib/acciones";
import { cn } from "@/lib/utils";
import { BarraInferior, MenuLateral } from "./navegacion";
import { DialogoPerfiles, iniciales, ListaPerfiles } from "./selector-perfil";

function useConexion() {
  const [enLinea, setEnLinea] = useState(true);
  useEffect(() => {
    const comprobar = () => setEnLinea(navigator.onLine);
    window.addEventListener("online", comprobar);
    window.addEventListener("offline", comprobar);
    const id = setTimeout(comprobar, 0);
    return () => {
      clearTimeout(id);
      window.removeEventListener("online", comprobar);
      window.removeEventListener("offline", comprobar);
    };
  }, []);
  return enLinea;
}

function Avisos() {
  const { avisos } = useApp();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-[70] flex flex-col items-center gap-2 px-4">
      {avisos.map((a) => (
        <div
          key={a.id}
          role={a.tipo === "error" ? "alert" : "status"}
          className={cn(
            "flex max-w-md items-center gap-2 rounded-xl px-4 py-3 font-medium text-white shadow-lg animate-in fade-in slide-in-from-top-2",
            a.tipo === "error" ? "bg-destructive" : "bg-exito",
          )}
        >
          {a.tipo === "error" ? <AlertTriangle className="size-5 shrink-0" aria-hidden /> : <CheckCircle2 className="size-5 shrink-0" aria-hidden />}
          {a.texto}
        </div>
      ))}
    </div>
  );
}

function Cabecera() {
  const { usuario, datos } = useApp();
  const [perfiles, setPerfiles] = useState(false);
  if (!usuario) return null;
  const sinLeer = bandejaDe(datos, usuario.id).filter((b) => b.categoria === "notificacion" && !b.leido).length;
  return (
    <header className="sticky top-0 z-30 border-b bg-primary pt-[env(safe-area-inset-top)] text-primary-foreground">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-wide">
          <ShieldCheck className="size-6" aria-hidden />
          <span>MILITARIS</span>
        </Link>
        <span className="rounded-full bg-aviso-fondo px-2 py-0.5 text-xs font-bold text-aviso">DEMO</span>
        <div className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" className="relative hover:bg-white/15 hover:text-white">
            <Link href="/gestiones?tab=bandeja&filtro=notificacion" aria-label={`Notificaciones: ${sinLeer} sin leer`}>
              <Bell className="size-5" />
              {sinLeer > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-aviso-fondo px-1 text-xs font-bold text-aviso">{sinLeer}</span>
              )}
            </Link>
          </Button>
          <Button
            variant="ghost"
            className="px-2 hover:bg-white/15 hover:text-white"
            onClick={() => setPerfiles(true)}
            aria-label={`Cambiar perfil. Activo: ${usuario.nombre} ${usuario.apellidos}`}
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-bold text-primary">
              {iniciales(usuario.nombre, usuario.apellidos)}
            </span>
            <span className="hidden sm:inline">{usuario.nombre}</span>
          </Button>
        </div>
      </div>
      {perfiles && <DialogoPerfiles onCerrar={() => setPerfiles(false)} />}
    </header>
  );
}

function Bienvenida() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 p-5">
      <div className="text-center">
        <ShieldCheck className="mx-auto size-14 text-primary" aria-hidden />
        <h1 className="text-3xl font-bold tracking-wide">MILITARIS</h1>
        <p className="text-muted-foreground">Tus gestiones, en pocos pasos.</p>
      </div>
      <p className="rounded-xl bg-aviso-fondo p-3 text-sm text-aviso">
        <strong>Entorno de demostración.</strong> Todos los datos son ficticios, no hay conexión con sistemas
        oficiales y no se usa tu ubicación. No escribas información real.
      </p>
      <h2 className="text-lg font-semibold">¿Con qué perfil quieres entrar?</h2>
      <ListaPerfiles />
    </main>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { cargando, errorCarga, usuario, modo } = useApp();
  const enLinea = useConexion();
  const ruta = usePathname();

  let contenido: ReactNode;
  if (cargando) {
    contenido = (
      <div className="grid min-h-dvh place-content-center gap-3 text-center text-muted-foreground" role="status">
        <ShieldCheck className="mx-auto size-12 animate-pulse text-primary" aria-hidden />
        Cargando MILITARIS…
      </div>
    );
  } else if (errorCarga) {
    contenido = (
      <div className="mx-auto grid min-h-dvh max-w-md place-content-center gap-3 p-6 text-center">
        <p className="font-semibold">No se han podido cargar los datos guardados.</p>
        <Button onClick={() => window.location.reload()}>Volver a intentarlo</Button>
      </div>
    );
  } else if (!usuario) {
    contenido = <Bienvenida />;
  } else {
    contenido = (
      <>
        <Cabecera />
        <div className="mx-auto flex w-full max-w-6xl gap-6">
          <MenuLateral />
          <main className="min-w-0 flex-1 space-y-4 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
            {modo === "memoria" && (
              <p className="rounded-xl bg-aviso-fondo p-3 text-aviso" role="alert">
                Tu navegador no permite guardar datos (¿modo privado?). Los cambios se perderán al cerrar.
              </p>
            )}
            {!enLinea && (
              <p className="flex items-center gap-2 rounded-xl bg-secondary p-3" role="status">
                <WifiOff className="size-5 shrink-0" aria-hidden /> Sin conexión. Puedes seguir trabajando: todo se guarda en este dispositivo.
              </p>
            )}
            {/* La clave reinicia formularios y filtros al cambiar de perfil o de sección. */}
            <Suspense fallback={<p className="text-muted-foreground">Cargando…</p>}>
              <div key={`${usuario.id}${ruta}`} className="space-y-4">{children}</div>
            </Suspense>
          </main>
        </div>
        <BarraInferior />
      </>
    );
  }

  return (
    <>
      {contenido}
      <Avisos />
    </>
  );
}
