"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ESTADOS_TRAMITE } from "@/data/catalogos";
import type { EstadoTramite } from "@/types";

export function Titulo({ texto, ayuda, accion }: { texto: string; ayuda?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{texto}</h1>
        {ayuda && <p className="text-muted-foreground">{ayuda}</p>}
      </div>
      {accion}
    </div>
  );
}

export function Tarjeta({ titulo, accion, children, className }: { titulo?: string; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("gap-3 p-4 sm:p-5", className)}>
      {(titulo || accion) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          {accion}
        </div>
      )}
      {children}
    </Card>
  );
}

export function Vacio({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-6 text-center text-muted-foreground">
      <p>{texto}</p>
      {children}
    </div>
  );
}

const COLOR_ESTADO: Record<EstadoTramite, string> = {
  borrador: "bg-secondary text-secondary-foreground",
  pendiente: "bg-aviso-fondo text-aviso",
  aprobada: "bg-exito text-white",
  rechazada: "bg-destructive text-white",
  devuelta: "bg-aviso text-white",
};

export function EstadoBadge({ estado }: { estado: EstadoTramite }) {
  return <Badge className={cn("text-sm", COLOR_ESTADO[estado])}>{ESTADOS_TRAMITE[estado]}</Badge>;
}

export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id} className="text-base">{etiqueta}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">{error}</p>
      ) : (
        ayuda && <p className="text-sm text-muted-foreground">{ayuda}</p>
      )}
    </div>
  );
}

/** Atributos de accesibilidad para un control con posible error. */
export const conError = (id: string, error?: string) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

export function Modal({
  titulo,
  descripcion,
  onCerrar,
  protegido,
  sinGuardar,
  onGuardar,
  children,
}: {
  titulo: string;
  descripcion?: string;
  onCerrar: () => void;
  /** En formularios: un toque fuera no cierra ni pierde lo escrito. */
  protegido?: boolean;
  /** Hay cambios sin guardar: al cerrar se pregunta antes. */
  sinGuardar?: boolean;
  /** Si se indica, la pregunta ofrece guardar. Devuelve false si no se pudo. */
  onGuardar?: () => Promise<boolean>;
  children: ReactNode;
}) {
  const [preguntar, setPreguntar] = useState(false);
  // Recargar o cerrar la pestaña con cambios: el navegador pide confirmación.
  useEffect(() => {
    if (!sinGuardar) return;
    const avisarAntes = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisarAntes);
    return () => window.removeEventListener("beforeunload", avisarAntes);
  }, [sinGuardar]);
  const cerrar = () => (sinGuardar ? setPreguntar(true) : onCerrar());
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent
        onInteractOutside={(e) => {
          // Tocar el mensaje de confirmación nunca cierra el diálogo.
          if (protegido || sinGuardar || (e.target as Element | null)?.closest?.("[data-aviso]")) e.preventDefault();
        }}
        {...(descripcion ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle className="text-xl leading-snug break-words">{titulo}</DialogTitle>
          {descripcion && <DialogDescription className="text-base">{descripcion}</DialogDescription>}
        </DialogHeader>
        {children}
        {preguntar && (
          <Pregunta titulo="Tienes cambios sin guardar" detalle="Si sales ahora, se perderá lo que has escrito." onCerrar={() => setPreguntar(false)}>
            <Button size="lg" onClick={() => setPreguntar(false)}>Seguir aquí</Button>
            {onGuardar && (
              <Button
                size="lg"
                variant="outline"
                onClick={async () => {
                  setPreguntar(false);
                  if (await onGuardar()) onCerrar();
                }}
              >
                Guardar y salir
              </Button>
            )}
            <Button variant="ghost" className="text-destructive" onClick={onCerrar}>Salir sin guardar</Button>
          </Pregunta>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function Pregunta({ titulo, detalle, onCerrar, children }: { titulo: string; detalle?: string; onCerrar: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent {...(detalle ? {} : { "aria-describedby": undefined })} data-testid="pregunta">
        <DialogHeader>
          <DialogTitle className="text-xl leading-snug break-words">{titulo}</DialogTitle>
          {detalle && <DialogDescription className="text-base">{detalle}</DialogDescription>}
        </DialogHeader>
        <div className="grid gap-4">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** Antes de borrar algo se pregunta con palabras claras; lo seguro va primero. */
export function BotonConfirmar({
  children,
  pregunta,
  detalle = "No se puede deshacer.",
  si,
  onConfirmar,
  className,
  etiqueta,
}: {
  children: ReactNode;
  pregunta: string;
  detalle?: string;
  si: string;
  onConfirmar: () => void;
  className?: string;
  etiqueta?: string;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" className={cn("text-destructive", className)} aria-label={etiqueta} onClick={() => setAbierta(true)}>
        {children}
      </Button>
      {abierta && (
        <Pregunta titulo={pregunta} detalle={detalle} onCerrar={() => setAbierta(false)}>
          <Button size="lg" onClick={() => setAbierta(false)}>No, dejarlo como está</Button>
          <Button
            size="lg"
            variant="destructive"
            className="mt-2"
            onClick={() => {
              setAbierta(false);
              onConfirmar();
            }}
          >
            {si}
          </Button>
        </Pregunta>
      )}
    </>
  );
}

export function Pestanas<T extends string>({
  opciones,
  activa,
  onCambiar,
  etiqueta,
}: {
  opciones: { id: T; texto: string; contador?: number }[];
  activa: T;
  onCambiar: (id: T) => void;
  etiqueta: string;
}) {
  return (
    <nav
      aria-label={etiqueta}
      className={cn("grid gap-2 sm:flex sm:flex-wrap", opciones.length === 3 ? "grid-cols-3" : "grid-cols-2")}
    >
      {opciones.map((o) => (
        <Button
          key={o.id}
          type="button"
          variant={o.id === activa ? "default" : "outline"}
          aria-current={o.id === activa ? "page" : undefined}
          className={cn(
            "h-auto min-h-12 rounded-xl px-2 py-2 leading-tight whitespace-normal",
            opciones.length > 3 && opciones.length % 2 === 1 && "last:col-span-2",
          )}
          onClick={() => onCambiar(o.id)}
        >
          {o.texto}
          {!!o.contador && (
            <span className="rounded-full bg-aviso-fondo px-2 text-xs font-bold text-aviso">{o.contador}</span>
          )}
        </Button>
      ))}
    </nav>
  );
}
