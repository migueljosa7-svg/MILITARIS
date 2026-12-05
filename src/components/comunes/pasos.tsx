"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CabeceraPaso({ paso, total, titulo }: { paso: number; total: number; titulo: string }) {
  return (
    <div className="grid gap-2">
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-2 flex-1 rounded-full", i < paso ? "bg-primary" : "bg-secondary")} />
        ))}
      </div>
      <h3 className="text-lg font-bold" aria-live="polite">
        Paso {paso} de {total}: {titulo}
      </h3>
    </div>
  );
}

/** Elección con botones grandes en lugar de listas desplegables. */
export function Opciones<T extends string>({
  id,
  etiqueta,
  opciones,
  valor,
  onElegir,
  error,
}: {
  id: string;
  etiqueta: string;
  opciones: { id: T; texto: string; icono?: ReactNode }[];
  valor: T | "";
  onElegir: (id: T) => void;
  error?: string;
}) {
  return (
    <fieldset id={id} tabIndex={-1} aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-2 font-semibold">{etiqueta}</legend>
      <div className="grid grid-cols-2 gap-3">
        {opciones.map((o) => {
          const elegida = o.id === valor;
          return (
            <Button
              key={o.id}
              type="button"
              variant={elegida ? "default" : "outline"}
              aria-pressed={elegida}
              className="h-auto min-h-16 flex-col gap-1 rounded-xl border-2 py-3 text-base leading-tight whitespace-normal"
              onClick={() => onElegir(o.id)}
            >
              {o.icono}
              <span className="flex items-center gap-1">
                {elegida && <Check aria-hidden />}
                {o.texto}
              </span>
            </Button>
          );
        })}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1 font-medium text-destructive">{error}</p>}
    </fieldset>
  );
}
