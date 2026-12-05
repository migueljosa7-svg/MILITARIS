"use client";

import type { CorreccionFichaje } from "@/types";

/** Solo aparece cuando hace falta: si la salida queda «antes» que la entrada. */
export function CasillaNoche({ valor, onCambiar }: { valor: Omit<CorreccionFichaje, "fecha">; onCambiar: (marcada: boolean) => void }) {
  const hacia = !!valor.entrada && !!valor.salida && valor.salida <= valor.entrada;
  if (!hacia && !valor.salidaDiaSiguiente) return null;
  return (
    <label className="col-span-full flex min-h-14 items-center gap-3 rounded-xl border bg-card px-3">
      <input type="checkbox" className="size-6 shrink-0 accent-primary" checked={!!valor.salidaDiaSiguiente} onChange={(e) => onCambiar(e.target.checked)} />
      <span>Salí al día siguiente (turno de noche o guardia)</span>
    </label>
  );
}
