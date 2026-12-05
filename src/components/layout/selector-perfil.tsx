"use client";

import { Check, ChevronRight } from "lucide-react";
import { useApp } from "@/components/store/app-store";
import { Modal } from "@/components/comunes/basicos";
import { ROLES } from "@/data/catalogos";
import { nombreCompleto } from "@/data/usuarios";
import { auth } from "@/lib/adapters";
import { cn } from "@/lib/utils";

export function iniciales(nombre: string, apellidos: string) {
  return `${nombre[0]}${apellidos[0]}`;
}

export function ListaPerfiles({ onElegido }: { onElegido?: () => void }) {
  const { ajustes, iniciarSesion, avisar } = useApp();
  return (
    <ul className="grid gap-2">
      {auth.listarUsuarios().map((u) => {
        const activo = u.id === ajustes.usuarioActivoId;
        return (
          <li key={u.id}>
            <button
              type="button"
              aria-pressed={activo}
              data-testid={`perfil-${u.id}`}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left hover:bg-accent",
                activo && "border-2 border-primary",
              )}
              onClick={() => {
                void iniciarSesion(u.id);
                if (!activo) avisar(`Perfil demo activo: ${nombreCompleto(u)}`);
                onElegido?.();
              }}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                {iniciales(u.nombre, u.apellidos)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{nombreCompleto(u)}</span>
                <span className="block text-sm text-muted-foreground">{u.empleo} · {ROLES[u.rol]}</span>
              </span>
              {activo ? <Check className="text-primary" aria-hidden /> : <ChevronRight className="text-muted-foreground" aria-hidden />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function DialogoPerfiles({ onCerrar }: { onCerrar: () => void }) {
  return (
    <Modal titulo="Cambiar perfil / Demo" descripcion="Elige con quién quieres probar la aplicación." onCerrar={onCerrar}>
      <ListaPerfiles onElegido={onCerrar} />
    </Modal>
  );
}
