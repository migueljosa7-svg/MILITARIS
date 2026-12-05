"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Coffee, LogIn, LogOut, MapPin, Play, TriangleAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/comunes/basicos";
import { useAhora } from "@/components/comunes/hooks";
import { ESTADOS_JORNADA, MARCAS, UBICACION_FICTICIA } from "@/data/catalogos";
import { fichar } from "@/lib/acciones";
import { aISODia, formatoDia, formatoDuracion, formatoHora } from "@/lib/fechas";
import { estadoDe, jornadaActual, jornadaOlvidada, minutosEntre, rangoPeriodo } from "@/lib/fichaje";
import { cn } from "@/lib/utils";
import type { EstadoJornada, TipoMarca } from "@/types";

const ACCIONES: Record<EstadoJornada, { principal: TipoMarca; secundaria?: TipoMarca }> = {
  "sin-iniciar": { principal: "entrada" },
  trabajando: { principal: "salida", secundaria: "pausa" },
  pausa: { principal: "reanudar", secundaria: "salida" },
  finalizada: { principal: "entrada" },
};

const ICONOS = { entrada: LogIn, pausa: Coffee, reanudar: Play, salida: LogOut };

const TEXTOS: Record<TipoMarca, string> = {
  entrada: "Fichar entrada",
  pausa: "Hacer una pausa",
  reanudar: "Reanudar jornada",
  salida: "Fichar salida",
};

const CONFIRMACION: Record<TipoMarca, string> = {
  entrada: "Entrada registrada",
  pausa: "Pausa iniciada",
  reanudar: "Jornada reanudada",
  salida: "Salida registrada",
};

const FONDO: Record<EstadoJornada, string> = {
  "sin-iniciar": "bg-card",
  trabajando: "bg-[#e3efdb]",
  pausa: "bg-aviso-fondo",
  finalizada: "bg-secondary",
};

export function TarjetaJornada() {
  const { datos, usuario, ajustes, ejecutar } = useSesion();
  const reloj = useAhora(10_000);
  const [bloqueado, setBloqueado] = useState(false);
  const enCurso = useRef(false);
  const [salida, setSalida] = useState<{ fecha: string; hoy: number; semana: number } | null>(null);

  // La hora de la última marca puede ser posterior al último tic del reloj.
  const propia = jornadaActual(datos.jornadas, usuario.id, reloj);
  const ultimaMarca = propia?.marcas[propia.marcas.length - 1];
  const ahora = ultimaMarca && new Date(ultimaMarca.hora) > reloj ? new Date(ultimaMarca.hora) : reloj;

  const estado = estadoDe(propia);
  const olvidada = jornadaOlvidada(datos.jornadas, usuario.id, ahora);
  const hoy = aISODia(ahora);
  const minutosHoy = minutosEntre(datos.jornadas, usuario.id, hoy, hoy, ahora);
  const semana = rangoPeriodo("semana", ahora);
  const minutosSemana = minutosEntre(datos.jornadas, usuario.id, semana.desde, semana.hasta, ahora);
  const { principal, secundaria } = ACCIONES[estado];

  async function marcar(tipo: TipoMarca) {
    if (enCurso.current) return;
    enCurso.current = true;
    // Pausa breve para que un doble toque no fiche entrada y salida seguidas.
    setBloqueado(true);
    setTimeout(() => {
      enCurso.current = false;
      setBloqueado(false);
    }, 1200);
    let resultado: ReturnType<typeof fichar> | undefined;
    const ok = await ejecutar(
      (d) => (resultado = fichar(d, usuario, tipo, ajustes)).ops,
      `${CONFIRMACION[tipo]} a las ${formatoHora(new Date().toISOString())}`,
    );
    if (ok && resultado?.resumen) setSalida({ fecha: resultado.jornada.fecha, ...resultado.resumen });
  }

  const IconoPrincipal = ICONOS[principal];
  const IconoSecundario = secundaria ? ICONOS[secundaria] : null;

  return (
    <Card className={cn("gap-4 p-4 sm:p-5", FONDO[estado])}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Estado de jornada · {formatoDia(hoy, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <p className="text-2xl font-bold" data-testid="estado-jornada">{ESTADOS_JORNADA[estado]}</p>
          {ultimaMarca && (
            <p className="text-sm">
              Último fichaje: {MARCAS[ultimaMarca.tipo].toLowerCase()} a las {formatoHora(ultimaMarca.hora)}
              {propia && propia.fecha !== hoy && ` (${formatoDia(propia.fecha)})`}
            </p>
          )}
        </div>
        <div className="sm:text-right">
          <p className="text-3xl font-bold tabular-nums">{formatoDuracion(minutosHoy)}</p>
          <p className="text-sm text-muted-foreground">hoy · semana {formatoDuracion(minutosSemana)}</p>
        </div>
      </div>

      {olvidada && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-aviso-fondo p-3 text-aviso">
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          <p className="flex-1">Tienes una jornada sin cerrar del {formatoDia(olvidada.fecha)}.</p>
          <Button asChild variant="outline" size="sm">
            <Link href={`/fichaje?corregir=${olvidada.fecha}`}>Corregir hora</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-2">
        <Button
          size="lg"
          disabled={bloqueado}
          data-testid="boton-fichaje"
          className={cn("h-24 text-2xl font-bold [&_svg:not([class*='size-'])]:size-8", principal === "salida" && "bg-[#7c2d12] hover:bg-[#6a260f]")}
          onClick={() => marcar(principal)}
        >
          <IconoPrincipal aria-hidden /> {TEXTOS[principal]}
        </Button>
        {secundaria && IconoSecundario && (
          <Button size="lg" variant="outline" disabled={bloqueado} data-testid="boton-fichaje-secundario" className="h-14 bg-card text-lg" onClick={() => marcar(secundaria)}>
            <IconoSecundario aria-hidden /> {TEXTOS[secundaria]}
          </Button>
        )}
      </div>

      {ajustes.ubicacionSimulada && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden /> {UBICACION_FICTICIA}
        </p>
      )}

      {salida && (
        <Modal titulo="Salida registrada" descripcion="El resumen horario ya está actualizado." onCerrar={() => setSalida(null)}>
          <dl className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-secondary p-3">
              <dt className="text-sm text-muted-foreground">Esta jornada</dt>
              <dd className="text-xl font-bold">{formatoDuracion(salida.hoy)}</dd>
            </div>
            <div className="rounded-xl bg-secondary p-3">
              <dt className="text-sm text-muted-foreground">Esta semana</dt>
              <dd className="text-xl font-bold">{formatoDuracion(salida.semana)}</dd>
            </div>
          </dl>
          <Button asChild size="lg">
            <Link href={`/fichaje?justificante=${salida.fecha}`} onClick={() => setSalida(null)}>Generar justificante</Link>
          </Button>
          <Button size="lg" variant="outline" onClick={() => setSalida(null)}>Ahora no</Button>
        </Modal>
      )}
    </Card>
  );
}
