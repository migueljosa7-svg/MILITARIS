"use client";

import Link from "next/link";
import { useState } from "react";
import { FileCheck2, FilterX, PencilLine, Trash2, TriangleAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { EstadoBadge, Tarjeta, Titulo, Vacio } from "@/components/comunes/basicos";
import { useAhora, useParametros } from "@/components/comunes/hooks";
import { MARCAS } from "@/data/catalogos";
import { borrarUbicaciones } from "@/lib/acciones";
import { describirUbicacion } from "@/lib/ubicacion";
import { TarjetaUbicacion } from "./ubicacion";
import { aISODia, esDiaValido, formatoDia, formatoDuracion, formatoHora } from "@/lib/fechas";
import { estadoDe, jornadasDe, minutosDe, minutosEntre, rangoPeriodo, resumenSemana, type Periodo } from "@/lib/fichaje";
import { TarjetaJornada } from "./tarjeta-jornada";
import { DialogoCorreccion } from "./dialogo-correccion";
import { DialogoJustificante } from "./dialogo-justificante";

type Filtro = "semana" | "mes" | "mes-anterior" | "todo" | "rango";

function Resumen({ onJustificante }: { onJustificante: (p: Periodo) => void }) {
  const { datos, usuario } = useSesion();
  const ahora = useAhora(30_000);
  const dias = resumenSemana(datos.jornadas, usuario.id, ahora);
  const totalSemana = dias.reduce((t, d) => t + d.minutos, 0);
  const mes = rangoPeriodo("mes", ahora);
  const totalMes = minutosEntre(datos.jornadas, usuario.id, mes.desde, mes.hasta, ahora);
  const objetivo = usuario.horasSemanales * 60;
  const maximo = Math.max(540, ...dias.map((d) => d.minutos));

  return (
    <Tarjeta titulo="Resumen horario">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-secondary p-3">
          <p className="text-sm text-muted-foreground">Esta semana</p>
          <p className="text-xl font-bold" data-testid="total-semana">{formatoDuracion(totalSemana)}</p>
          <p className="text-sm text-muted-foreground">de {usuario.horasSemanales.toLocaleString("es-ES")} h previstas</p>
        </div>
        <div className="rounded-xl bg-secondary p-3">
          <p className="text-sm text-muted-foreground">{ahora.toLocaleDateString("es-ES", { month: "long" })}</p>
          <p className="text-xl font-bold">{formatoDuracion(totalMes)}</p>
          <p className="text-sm text-muted-foreground">acumulado del mes</p>
        </div>
      </div>
      <progress className="h-3 w-full accent-primary" max={objetivo} value={Math.min(totalSemana, objetivo)} aria-label="Progreso de horas semanales" />
      <ul className="grid grid-cols-7 items-end gap-1 text-center text-xs">
        {dias.map((d) => (
          <li key={d.fecha} title={`${formatoDia(d.fecha)}: ${formatoDuracion(d.minutos)}`}>
            <span className="block text-muted-foreground">{d.minutos ? (d.minutos / 60).toLocaleString("es-ES", { maximumFractionDigits: 1 }) : "–"}</span>
            <span className="flex h-20 items-end justify-center">
              <span className="w-full max-w-8 rounded-t bg-primary" style={{ height: `${(d.minutos / maximo) * 100}%` }} />
            </span>
            <span className={d.fecha === aISODia(ahora) ? "font-bold" : ""}>{formatoDia(d.fecha, { weekday: "narrow" })}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm font-medium">Justificante</p>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={() => onJustificante("dia")}>De hoy</Button>
        <Button variant="outline" onClick={() => onJustificante("semana")}>Semana</Button>
        <Button variant="outline" onClick={() => onJustificante("mes")}>Mes</Button>
      </div>
    </Tarjeta>
  );
}

function Historial() {
  const { datos, usuario, ejecutar } = useSesion();
  const { fijar } = useParametros();
  const ahora = useAhora(30_000);
  const [filtro, setFiltro] = useState<Filtro>("semana");
  const [soloIncidencias, setSoloIncidencias] = useState(false);
  const [rango, setRango] = useState(() => ({ ...rangoPeriodo("mes", new Date()) }));
  const [limite, setLimite] = useState(10);

  const limites =
    filtro === "semana"
      ? rangoPeriodo("semana", ahora)
      : filtro === "mes"
        ? rangoPeriodo("mes", ahora)
        : filtro === "mes-anterior"
          ? rangoPeriodo("mes", new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1))
          : filtro === "rango"
            ? rango
            : { desde: "", hasta: "9999-12-31" };

  const lista = jornadasDe(datos.jornadas, usuario.id).filter(
    (j) =>
      j.fecha >= limites.desde &&
      j.fecha <= (limites.hasta || "9999-12-31") &&
      (!soloIncidencias || j.corregida || (estadoDe(j) !== "finalizada" && j.fecha < aISODia(ahora))),
  );

  const quitarFiltros = () => {
    setFiltro("semana");
    setSoloIncidencias(false);
    setLimite(10);
  };

  return (
    <Tarjeta titulo="Historial">
      <div className="grid gap-2 sm:grid-cols-2">
        <NativeSelect aria-label="Periodo del historial" value={filtro} onChange={(e) => { setFiltro(e.target.value as Filtro); setLimite(10); }}>
          <NativeSelectOption value="semana">Esta semana</NativeSelectOption>
          <NativeSelectOption value="mes">Este mes</NativeSelectOption>
          <NativeSelectOption value="mes-anterior">Mes anterior</NativeSelectOption>
          <NativeSelectOption value="rango">Elegir fechas</NativeSelectOption>
          <NativeSelectOption value="todo">Todo</NativeSelectOption>
        </NativeSelect>
        <label className="flex min-h-12 items-center gap-3 rounded-md border bg-card px-3">
          <input type="checkbox" className="size-5 accent-primary" checked={soloIncidencias} onChange={(e) => setSoloIncidencias(e.target.checked)} />
          Solo corregidos o sin cerrar
        </label>
        {filtro === "rango" && (
          <>
            <label className="grid gap-1 text-sm">Desde<Input type="date" value={rango.desde} onChange={(e) => setRango({ ...rango, desde: e.target.value })} /></label>
            <label className="grid gap-1 text-sm">Hasta<Input type="date" value={rango.hasta} min={rango.desde} onChange={(e) => setRango({ ...rango, hasta: e.target.value })} /></label>
          </>
        )}
      </div>
      {(filtro !== "semana" || soloIncidencias) && (
        <Button variant="ghost" onClick={quitarFiltros}><FilterX aria-hidden /> Quitar filtros</Button>
      )}
      {lista.length === 0 ? (
        <Vacio texto="No hay fichajes con este filtro.">
          {filtro !== "todo" && <Button variant="outline" onClick={() => { setFiltro("todo"); setSoloIncidencias(false); }}>Ver todo el historial</Button>}
        </Vacio>
      ) : (
        <ul className="divide-y" data-testid="historial">
          {lista.slice(0, limite).map((j) => {
            const m = minutosDe(j, ahora);
            const abierta = estadoDe(j) !== "finalizada";
            return (
              <li key={j.id} className="space-y-1 py-3">
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold first-letter:uppercase">{formatoDia(j.fecha, { weekday: "long", day: "numeric", month: "short" })}</span>
                  <span className="font-bold tabular-nums">{formatoDuracion(m.trabajados)}</span>
                </p>
                <p className="text-sm text-muted-foreground">{j.marcas.map((x) => `${MARCAS[x.tipo]} ${formatoHora(x.hora)}`).join(" · ")}</p>
                {j.marcas.some((x) => x.ubicacion || x.ubicacionSimulada) && (
                  <details className="rounded-lg border px-3">
                    <summary className="font-medium">Ver ubicación guardada</summary>
                    <ul className="grid gap-1 pb-2 text-sm">
                      {j.marcas.filter((x) => x.ubicacion).map((x) => <li key={x.hora}><strong>{MARCAS[x.tipo]}:</strong> {describirUbicacion(x.ubicacion!)}</li>)}
                      {j.marcas.some((x) => x.ubicacionSimulada) && <li>Texto de ejemplo de una versión anterior.</li>}
                    </ul>
                  </details>
                )}
                {j.marcas.some((x) => x.ubicacion || x.ubicacionSimulada) && (
                  <Button variant="outline" size="sm" className="text-destructive" onClick={() => ejecutar((d) => borrarUbicaciones(d, usuario.id, j.id), "Ubicación borrada")}>
                    <Trash2 aria-hidden /> Borrar ubicación
                  </Button>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {j.corregida && <Badge variant="secondary">Corregida</Badge>}
                  {abierta && <Badge className="bg-aviso-fondo text-aviso">{j.fecha === aISODia(ahora) ? "En curso" : "Sin cerrar"}</Badge>}
                  {j.marcas.some((x) => x.ubicacion || x.ubicacionSimulada) && <Badge variant="outline">Con ubicación</Badge>}
                  <span className="ml-auto flex flex-wrap gap-3">
                    <Button variant="ghost" size="sm" onClick={() => fijar({ corregir: j.fecha })}><PencilLine aria-hidden /> Corregir</Button>
                    <Button variant="ghost" size="sm" onClick={() => fijar({ justificante: j.fecha })}><FileCheck2 aria-hidden /> Justificante</Button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {lista.length > limite && <Button variant="outline" onClick={() => setLimite(limite + 15)}>Ver más ({lista.length - limite})</Button>}
    </Tarjeta>
  );
}

export function PantallaFichaje() {
  const { datos, usuario } = useSesion();
  const { params, fijar } = useParametros();
  const [periodo, setPeriodo] = useState<Periodo>("dia");
  const hoy = aISODia(new Date());
  const corregir = params.get("corregir");
  const justificante = params.get("justificante");
  const correcciones = datos.solicitudes
    .filter((s) => s.userId === usuario.id && s.correccion)
    .sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn))
    .slice(0, 3);

  return (
    <>
      <Titulo texto="Fichaje" ayuda="Ficha, mira tus horas o arregla un error." />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-4">
          <TarjetaJornada />
          <Tarjeta titulo="¿Algo no cuadra?">
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" variant="outline" className="whitespace-normal" onClick={() => fijar({ corregir: hoy })}>
                <PencilLine aria-hidden /> Corregir fichaje
              </Button>
              <Button asChild size="lg" variant="outline" className="whitespace-normal">
                <Link href="/gestiones?tab=solicitudes&nueva=1&tipo=incidencia">
                  <TriangleAlert aria-hidden /> Otra incidencia
                </Link>
              </Button>
            </div>
            {correcciones.length > 0 && (
              <ul className="divide-y">
                {correcciones.map((s) => (
                  <li key={s.id}>
                    <Link href={`/gestiones?tab=solicitudes&ver=${s.id}`} className="flex min-h-12 items-center justify-between gap-2 py-2">
                      <span>{s.titulo}</span>
                      <EstadoBadge estado={s.estado} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
          <TarjetaUbicacion />
        </div>
        <Resumen
          onJustificante={(p) => {
            setPeriodo(p);
            fijar({ justificante: hoy });
          }}
        />
      </div>
      <Historial />

      {corregir && <DialogoCorreccion fechaInicial={esDiaValido(corregir) ? corregir : hoy} onCerrar={() => fijar({ corregir: null })} />}
      {justificante && esDiaValido(justificante) && (
        <DialogoJustificante
          fecha={justificante}
          periodoInicial={periodo}
          onCerrar={() => {
            setPeriodo("dia");
            fijar({ justificante: null });
          }}
        />
      )}
    </>
  );
}
