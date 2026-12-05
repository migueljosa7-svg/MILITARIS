"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Clock, FolderOpen, Home, UserRound } from "lucide-react";
import { useApp } from "@/components/store/app-store";
import { bandejaDe, esPendiente } from "@/lib/acciones";
import { cn } from "@/lib/utils";

const SECCIONES = [
  { href: "/", texto: "Inicio", Icono: Home },
  { href: "/fichaje", texto: "Fichaje", Icono: Clock },
  { href: "/gestiones", texto: "Gestiones", Icono: ClipboardList },
  { href: "/documentos", texto: "Documentos", Icono: FolderOpen },
  { href: "/perfil", texto: "Perfil", Icono: UserRound },
] as const;

function usePendientes() {
  const { datos, usuario } = useApp();
  return usuario ? bandejaDe(datos, usuario.id).filter(esPendiente).length : 0;
}

function Contador({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="min-w-5 rounded-full bg-aviso px-1 text-center text-xs font-bold text-white">
      {n}<span className="sr-only"> pendientes</span>
    </span>
  );
}

export function BarraInferior() {
  const ruta = usePathname();
  const pendientes = usePendientes();
  return (
    <nav aria-label="Secciones principales" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {SECCIONES.map(({ href, texto, Icono }) => {
          const activa = ruta === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={activa ? "page" : undefined}
                className={cn("relative flex h-16 flex-col items-center justify-center gap-0.5 text-[length:clamp(10.5px,3vw,0.8rem)]", activa ? "font-bold text-primary" : "text-muted-foreground")}
              >
                <span className={cn("rounded-full px-3 py-1", activa && "bg-accent")}>
                  <Icono className="size-6" aria-hidden />
                </span>
                {texto}
                {href === "/gestiones" && <span className="absolute top-1 left-1/2 ml-2"><Contador n={pendientes} /></span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MenuLateral() {
  const ruta = usePathname();
  const pendientes = usePendientes();
  return (
    <nav aria-label="Secciones principales" className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-56 shrink-0 border-r py-4 pr-3 pl-4 md:block">
      <ul className="grid gap-1">
        {SECCIONES.map(({ href, texto, Icono }) => {
          const activa = ruta === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={activa ? "page" : undefined}
                className={cn("flex h-12 items-center gap-3 rounded-lg px-3 font-medium hover:bg-accent", activa && "bg-primary text-primary-foreground hover:bg-primary")}
              >
                <Icono className="size-5" aria-hidden />
                {texto}
                {href === "/gestiones" && <span className="ml-auto"><Contador n={pendientes} /></span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-xs text-muted-foreground">Demostración con datos ficticios. Sin conexión con sistemas oficiales.</p>
    </nav>
  );
}
