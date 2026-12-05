"use client";

import Link from "next/link";
import { Bell, CalendarClock, Check, ClipboardList, FileText, Inbox, ListTodo, Undo2 } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Pestanas, Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { CATEGORIAS_BANDEJA } from "@/data/catalogos";
import { bandejaDe, esEnEspera, esPendiente, marcarBandeja } from "@/lib/acciones";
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

/** «simple» (en Inicio): solo título y detalle, sin botones ni etiquetas. */
export function ElementoLista({ item, simple = false }: { item: ElementoBandeja; simple?: boolean }) {
  const { ejecutar } = useSesion();
  const Icono = ICONOS_BANDEJA[item.categoria];
  const marcar = (cambios: { leido?: boolean; hecho?: boolean }, mensaje?: string) =>
    ejecutar((d) => marcarBandeja(d, item.id, cambios), mensaje);
  return (
    <li className={cn("flex gap-3 rounded-xl border p-3", !item.leido && "border-primary bg-accent/50", item.hecho && "opacity-65")}>
      <Icono className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <Link href={item.href} className="block min-h-12" onClick={() => !item.leido && marcar({ leido: true })}>
          <span className={cn("block break-words", !item.leido && "font-bold", item.hecho && "line-through")}>{item.titulo}</span>
          <span className="block text-sm break-words text-muted-foreground">{item.detalle}</span>
          {!simple && <span className="block text-sm text-muted-foreground">{CATEGORIAS_BANDEJA[item.categoria]} · {formatoMomento(item.fecha)}{!item.leido && " · Nuevo"}</span>}
        </Link>
        {!simple && (
          <div className="mt-3 flex flex-wrap gap-3">
            <Button asChild size="sm"><Link href={item.href} onClick={() => !item.leido && marcar({ leido: true })}>Abrir</Link></Button>
            {item.categoria !== "recordatorio" ? (
              // Revisiones, borradores y solicitudes se cierran solos al resolverlos o enviarlos.
              (item.categoria === "notificacion" || item.categoria === "documento") && !item.leido && (
                <Button size="sm" variant="outline" onClick={() => marcar({ leido: true })}><Check aria-hidden /> Leído</Button>
              )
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
  const pedido = params.get("filtro");
  const filtro = pedido === "notificacion" || pedido === "todo" ? pedido : "pendientes";
  const todos = bandejaDe(datos, usuario.id);
  const lista = todos.filter((b) => (filtro === "todo" ? true : filtro === "pendientes" ? esPendiente(b) : b.categoria === filtro));
  const esperando = filtro === "pendientes" ? todos.filter(esEnEspera) : [];
  const sinLeer = lista.filter((b) => !b.leido);

  return (
    <Tarjeta titulo="Mis pendientes y avisos">
      <Pestanas
        etiqueta="Qué quieres ver"
        activa={filtro}
        onCambiar={(f) => fijar({ filtro: f })}
        opciones={[
          { id: "pendientes", texto: "Por hacer", contador: todos.filter(esPendiente).length },
          { id: "notificacion", texto: "Avisos", contador: todos.filter((b) => b.categoria === "notificacion" && !b.leido).length },
          { id: "todo", texto: "Todo" },
        ]}
      />
      <div className="grid gap-3" data-testid="bandeja">
        {lista.length === 0 ? (
          <Vacio texto={filtro === "pendientes" ? "¡Todo al día! No tienes que hacer nada." : "Aquí no hay nada todavía."}>
            {filtro !== "todo" && <Button variant="outline" onClick={() => fijar({ filtro: "todo" })}>Ver todo</Button>}
          </Vacio>
        ) : (
          <ul className="grid gap-3">{lista.map((b) => <ElementoLista key={b.id} item={b} />)}</ul>
        )}
        {esperando.length > 0 && (
          <section className="grid gap-3 border-t pt-3" data-testid="esperando">
            <h3 className="font-bold">Enviado, esperando respuesta ({esperando.length})</h3>
            <p className="text-sm text-muted-foreground">No tienes que hacer nada.</p>
            <ul className="grid gap-3">{esperando.map((b) => <ElementoLista key={b.id} item={b} />)}</ul>
          </section>
        )}
      </div>
      {sinLeer.length > 0 && (
        <Button variant="ghost" onClick={() => ejecutar((d) => sinLeer.flatMap((b) => marcarBandeja(d, b.id, { leido: true })), "Todo marcado como leído")}>
          <Check aria-hidden /> Marcar todo como leído
        </Button>
      )}
    </Tarjeta>
  );
}
