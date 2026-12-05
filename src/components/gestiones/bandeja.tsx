"use client";

import Link from "next/link";
import { Bell, CalendarClock, Check, ClipboardList, FileText, Inbox, ListTodo, Undo2 } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { CATEGORIAS_BANDEJA } from "@/data/catalogos";
import { bandejaDe, esPendiente, marcarBandeja } from "@/lib/acciones";
import { formatoMomento } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { CategoriaBandeja, ElementoBandeja } from "@/types";

export const ICONOS_BANDEJA: Record<CategoriaBandeja, typeof Bell> = {
  pendiente: Inbox,
  notificacion: Bell,
  solicitud: ClipboardList,
  documento: FileText,
  tarea: ListTodo,
  recordatorio: CalendarClock,
};

export function ElementoLista({ item, acciones = true }: { item: ElementoBandeja; acciones?: boolean }) {
  const { ejecutar } = useSesion();
  const Icono = ICONOS_BANDEJA[item.categoria];
  const marcar = (cambios: { leido?: boolean; hecho?: boolean }, mensaje?: string) =>
    ejecutar((d) => marcarBandeja(d, item.id, cambios), mensaje);
  return (
    <li className={cn("flex gap-3 rounded-xl border p-3", !item.leido && "border-primary bg-accent/50", item.hecho && "opacity-65")}>
      <Icono className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <Link href={item.href} className="block" onClick={() => !item.leido && marcar({ leido: true })}>
          <span className={cn("block break-words", !item.leido && "font-bold", item.hecho && "line-through")}>{item.titulo}</span>
          <span className="block text-sm break-words text-muted-foreground">{item.detalle}</span>
          <span className="block text-xs text-muted-foreground">{CATEGORIAS_BANDEJA[item.categoria]} · {formatoMomento(item.fecha)}{!item.leido && " · Nuevo"}</span>
        </Link>
        {acciones && (
          <div className="mt-2 flex flex-wrap gap-2">
            <Button asChild size="sm"><Link href={item.href} onClick={() => !item.leido && marcar({ leido: true })}>Abrir</Link></Button>
            {item.categoria === "notificacion" || item.categoria === "documento" ? (
              !item.leido && <Button size="sm" variant="outline" onClick={() => marcar({ leido: true })}><Check aria-hidden /> Leído</Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => marcar({ hecho: !item.hecho, leido: true }, item.hecho ? "Reabierto" : "Marcado como hecho")}>
                {item.hecho ? <Undo2 aria-hidden /> : <Check aria-hidden />} {item.hecho ? "Reabrir" : "Hecho"}
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export function Bandeja() {
  const { datos, usuario, ejecutar } = useSesion();
  const { params, fijar } = useParametros();
  const filtro = params.get("filtro") ?? "pendientes";
  const todos = bandejaDe(datos, usuario.id);
  const lista = todos.filter((b) => (filtro === "todo" ? true : filtro === "pendientes" ? esPendiente(b) : b.categoria === filtro));
  const sinLeer = lista.filter((b) => !b.leido);

  return (
    <Tarjeta
      titulo="Bandeja única"
      accion={
        sinLeer.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => ejecutar((d) => sinLeer.flatMap((b) => marcarBandeja(d, b.id, { leido: true })), "Todo marcado como leído")}>
            Marcar leído ({sinLeer.length})
          </Button>
        )
      }
    >
      <NativeSelect aria-label="Filtrar la bandeja" value={filtro} onChange={(e) => fijar({ filtro: e.target.value })}>
        <NativeSelectOption value="pendientes">Lo que tengo pendiente ({todos.filter(esPendiente).length})</NativeSelectOption>
        <NativeSelectOption value="todo">Todo ({todos.length})</NativeSelectOption>
        {Object.entries(CATEGORIAS_BANDEJA).map(([id, texto]) => (
          <NativeSelectOption key={id} value={id}>{texto} ({todos.filter((b) => b.categoria === id).length})</NativeSelectOption>
        ))}
      </NativeSelect>
      {lista.length === 0 ? (
        <Vacio texto={filtro === "pendientes" ? "¡Todo al día! No tienes pendientes." : "No hay elementos en este filtro."} />
      ) : (
        <ul className="grid gap-2" data-testid="bandeja">
          {lista.map((b) => <ElementoLista key={b.id} item={b} />)}
        </ul>
      )}
    </Tarjeta>
  );
}
