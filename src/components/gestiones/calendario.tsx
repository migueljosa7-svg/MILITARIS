"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { BotonConfirmar, Campo, conError, Modal, Pestanas, Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { TIPOS_EVENTO } from "@/data/catalogos";
import { borrarEvento, completarEvento, crearRecordatorio } from "@/lib/acciones";
import { aISODia, desdeISODia, esDiaValido, formatoDia, formatoRango, inicioSemana, sumarDias } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { ErroresCampos, EventoCalendario } from "@/types";

const ocupa = (e: EventoCalendario, dia: string) => e.fecha <= dia && (e.fechaFin ?? e.fecha) >= dia;

function FormRecordatorio({ fechaInicial, onCerrar }: { fechaInicial: string; onCerrar: () => void }) {
  const { usuario, ejecutar } = useSesion();
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState(fechaInicial);
  const [hora, setHora] = useState("");
  const [errores, setErrores] = useState<ErroresCampos>({});

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const fallos: ErroresCampos = {};
    if (titulo.trim().length < 3) fallos.titulo = "Escribe qué quieres recordar.";
    if (!esDiaValido(fecha)) fallos.fecha = "Indica la fecha.";
    else if (fecha < aISODia(new Date())) fallos.fecha = "Elige hoy o una fecha futura.";
    setErrores(fallos);
    if (Object.keys(fallos).length) return;
    if (await ejecutar((d) => crearRecordatorio(d, usuario.id, { titulo: titulo.trim(), fecha, ...(hora ? { hora } : {}) }), { titulo: "Recordatorio creado", detalle: "Ya aparece en tu Calendario y en «Mis pendientes»." })) onCerrar();
  }

  return (
    <Modal titulo="Nuevo recordatorio" onCerrar={onCerrar} protegido sinGuardar={titulo.trim() !== ""}>
      <form noValidate onSubmit={guardar} className="grid gap-3">
        <Campo id="r-titulo" etiqueta="¿Qué quieres recordar?" error={errores.titulo}>
          <Input {...conError("r-titulo", errores.titulo)} value={titulo} maxLength={100} onChange={(e) => setTitulo(e.target.value)} />
        </Campo>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <Campo id="r-fecha" etiqueta="Fecha" error={errores.fecha}>
            <Input {...conError("r-fecha", errores.fecha)} type="date" min={aISODia(new Date())} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Campo>
          <Campo id="r-hora" etiqueta="Hora (opcional)">
            <Input id="r-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </Campo>
        </div>
        <Button type="submit" size="lg">Crear recordatorio</Button>
      </form>
    </Modal>
  );
}

function Evento({ e }: { e: EventoCalendario }) {
  const { ejecutar } = useSesion();
  const gestion = e.refId && (e.tipo === "solicitud" || e.tipo === "comision");
  return (
    <li className={cn("rounded-xl border p-3", e.completado && "opacity-65")}>
      <p className={cn("font-semibold", e.completado && "line-through")}>{e.titulo}</p>
      <p className="text-sm text-muted-foreground">{formatoRango(e.fecha, e.fechaFin)}{e.hora ? ` · ${e.hora}` : ""}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{TIPOS_EVENTO[e.tipo]}</Badge>
        {gestion && (
          <Button asChild size="sm" variant="outline" className="ml-auto">
            <Link href={`/gestiones?tab=${e.tipo === "solicitud" ? "solicitudes" : "comisiones"}&ver=${e.refId}`}>Ver gestión</Link>
          </Button>
        )}
        {e.tipo === "recordatorio" && (
          <span className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" onClick={() => ejecutar((d) => completarEvento(d, e.id, !e.completado))}>{e.completado ? "Reabrir" : "Hecho"}</Button>
            <BotonConfirmar className="h-12" etiqueta="Borrar recordatorio" pregunta={`¿Borrar «${e.titulo}»?`} si="Sí, borrar" onConfirmar={() => ejecutar((d) => borrarEvento(d, e.id), "Recordatorio borrado")}>
              <Trash2 className="size-5" aria-hidden />
            </BotonConfirmar>
          </span>
        )}
      </div>
    </li>
  );
}

export function Calendario() {
  const { datos, usuario } = useSesion();
  const { params, fijar } = useParametros();
  const hoy = aISODia(new Date());
  const pedido = params.get("dia");
  const dia = pedido && esDiaValido(pedido) ? pedido : null;
  const [vista, setVista] = useState<"mes" | "lista">("mes");
  const [mes, setMes] = useState(() => {
    const d = desdeISODia(dia ?? hoy);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [creando, setCreando] = useState(false);

  const eventos = datos.eventos
    .filter((e) => e.userId === usuario.id)
    .sort((a, b) => `${a.fecha}${a.hora ?? ""}`.localeCompare(`${b.fecha}${b.hora ?? ""}`));
  const primero = inicioSemana(mes);
  const casillas = Array.from({ length: 42 }, (_, i) => sumarDias(primero, i));
  const semanas = casillas[35].getMonth() === mes.getMonth() ? 42 : 35;
  const finMes = aISODia(new Date(mes.getFullYear(), mes.getMonth() + 1, 0));
  const visibles = dia
    ? eventos.filter((e) => ocupa(e, dia))
    : vista === "lista"
      ? eventos.filter((e) => (e.fechaFin ?? e.fecha) >= hoy)
      : eventos.filter((e) => e.fecha <= finMes && (e.fechaFin ?? e.fecha) >= aISODia(mes));
  const moverMes = (n: number) => {
    setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
    fijar({ dia: null });
  };

  return (
    <Tarjeta titulo="Calendario" accion={<Button onClick={() => setCreando(true)}><Plus aria-hidden /> Recordatorio</Button>}>
      <Pestanas etiqueta="Vista del calendario" activa={vista} onCambiar={(v) => { setVista(v); fijar({ dia: null }); }} opciones={[{ id: "mes", texto: "Mes" }, { id: "lista", texto: "Próximos" }]} />
      {vista === "mes" && (
        <>
          <div className="flex items-center justify-between">
            <Button variant="outline" size="icon" aria-label="Mes anterior" onClick={() => moverMes(-1)}><ChevronLeft /></Button>
            <p className="font-semibold first-letter:uppercase" aria-live="polite">{mes.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</p>
            <Button variant="outline" size="icon" aria-label="Mes siguiente" onClick={() => moverMes(1)}><ChevronRight /></Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d} className="text-xs font-bold text-muted-foreground" aria-hidden>{d}</span>)}
            {casillas.slice(0, semanas).map((d) => {
              const iso = aISODia(d);
              const n = eventos.filter((e) => ocupa(e, iso)).length;
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={dia === iso}
                  aria-label={`${formatoDia(iso)}${n ? `, ${n} evento(s)` : ""}`}
                  onClick={() => fijar({ dia: dia === iso ? null : iso })}
                  className={cn(
                    "flex h-12 flex-col items-center justify-center rounded-lg border text-sm hover:bg-accent",
                    d.getMonth() !== mes.getMonth() && "text-muted-foreground/60",
                    iso === hoy && "border-2 border-primary font-bold",
                    dia === iso && "bg-primary text-primary-foreground hover:bg-primary",
                  )}
                >
                  {d.getDate()}
                  <span className={cn("size-1.5 rounded-full", n ? (dia === iso ? "bg-white" : "bg-aviso") : "bg-transparent")} />
                </button>
              );
            })}
          </div>
        </>
      )}
      <h3 className="font-semibold">
        {dia ? `Día ${formatoDia(dia)}` : vista === "lista" ? "Próximos eventos" : "Eventos del mes"}
      </h3>
      {visibles.length === 0 ? (
        <Vacio texto="No hay eventos.">
          {(!dia || dia >= hoy) && <Button variant="outline" onClick={() => setCreando(true)}>Crear recordatorio</Button>}
        </Vacio>
      ) : (
        <ul className="grid gap-2" data-testid="eventos">{visibles.map((e) => <Evento key={e.id} e={e} />)}</ul>
      )}
      {creando && <FormRecordatorio fechaInicial={dia && dia >= hoy ? dia : hoy} onCerrar={() => setCreando(false)} />}
    </Tarjeta>
  );
}
