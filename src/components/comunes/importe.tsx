"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { conError } from "./basicos";

/** Convierte «12,50», «12.50» o «1.234,50». Devuelve -1 si no es un número. */
export function aNumero(texto: string): number {
  if (!texto.trim()) return 0;
  const limpio = texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto;
  return /^\d+(\.\d*)?$|^\.\d+$/.test(limpio) ? Number(limpio) : -1;
}

/** Campo numérico que respeta lo tecleado (incluida la coma decimal). */
export function CampoImporte({ id, valor, onValor, error }: { id: string; valor: number; onValor: (n: number) => void; error?: string }) {
  const [texto, setTexto] = useState(() => (valor > 0 ? String(valor).replace(".", ",") : ""));
  return (
    <Input
      {...conError(id, error)}
      inputMode="decimal"
      maxLength={12}
      value={texto}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setTexto(t);
        onValor(aNumero(t));
      }}
    />
  );
}
