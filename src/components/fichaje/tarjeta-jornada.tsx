"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Coffee, LogIn, LogOut, MapPin, Play, TriangleAlert, Undo2 } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BotonConfirmar, Modal } from "@/components/comunes/basicos";
import { useAhora } from "@/components/comunes/hooks";
import { MARCAS } from "@/data/catalogos";
import { deshacerFichaje, fichar, sePuedeDeshacer } from "@/lib/acciones";
import { aISODia, formatoDia, formatoDuracion, formatoHora } from "@/lib/fechas";
import { estadoDe, jornadaActual, jornadaOlvidada, minutosDe, minutosEntre } from "@/lib/fichaje";
import { cn } from "@/lib/utils";
import { LineaUbicacion, useUbicacionAlFichar } from "./ubicacion";
import type { EstadoJornada, TipoMarca } from "@/types";

const ACCIONES: Record<EstadoJornada, { principal: TipoMarca; secundaria?: TipoMarca }> = {
  "sin-iniciar": { principal: "entrada" },
  trabajando: { principal: "salida", secundaria: "pausa" },
  pausa: { principal: "reanudar", secundaria: "salida" },
  finalizada: { principal: "entrada" },
};

const ICONOS = { entrada: LogIn, pausa: Coffee, reanudar: Play, salida: LogOut };

const TEXTOS: Record<TipoMarca, string> = {
  entrada: "Fichar entrada ahora",
  pausa: "Empezar una pausa",
  reanudar: "Volver al trabajo",
  salida: "Fichar salida ahora",
};

const CONFIRMACION: Record<TipoMarca, { titulo: string; detalle: string }> = {
  entrada: { titulo: "Entrada registrada", detalle: "Cuando termines, pulsa «Fichar salida ahora»." },
  pausa: { titulo: "Pausa iniciada", detalle: "Al volver, pulsa «Volver al trabajo»." },
  reanudar: { titulo: "Ya estás trabajando otra vez", detalle: "Cuando termines, pulsa «Fichar salida ahora»." },
  salida: { titulo: "Salida registrada", detalle: "Tus horas ya están sumadas." },
};

const ESTADO_CLARO: Record<EstadoJornada, { titulo: string; fondo: string }> = {
  "sin-iniciar": { titulo: "Aún no has fichado hoy", fondo: "border-primary bg-card" },
  trabajando: { titulo: "Estás trabajando", fondo: "border-exito bg-[#dcecd3]" },
  pausa: { titulo: "Estás en pausa", fondo: "border-aviso bg-aviso-fondo" },
  finalizada: { titulo: "Has terminado por hoy", fondo: "border-input bg-secondary" },
};

export function TarjetaJornada() {
  const { datos, usuario, ajustes, ejecutar, cambiarAjustes } = useSesion();
  const ubicacion = useUbicacionAlFichar();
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
  const { principal, secundaria } = ACCIONES[estado];
  const deshacible = propia && sePuedeDeshacer(propia, ahora) ? propia : undefined;
  // Un turno que empezó ayer sigue contando aunque haya pasado la medianoche.
  const turnoDeAyer = propia && propia.fecha !== hoy && estado !== "finalizada" ? propia : undefined;

  async function deshacer() {
    const marca = deshacible?.marcas.at(-1);
    if (!deshacible || !marca) return;
    ubicacion.limpiar();
    if (await ejecutar((d) => deshacerFichaje(d, usuario.id, deshacible.id, marca.hora), { titulo: "Fichaje deshecho", detalle: "Todo está como antes de pulsar." })) {
      setSalida(null);
    }
  }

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
    const { titulo, detalle } = CONFIRMACION[tipo];
    // La salida abre su propio resumen; el resto confirma con un mensaje.
    const ok = await ejecutar(
      (d) => (resultado = fichar(d, usuario, tipo)).ops,
      tipo === "salida" ? undefined : { titulo: `${titulo} a las ${formatoHora(new Date().toISOString())}`, detalle },
    );
    if (!ok || !resultado) return;
    if (resultado.resumen) setSalida({ fecha: resultado.jornada.fecha, ...resultado.resumen });
    void ubicacion.capturar(resultado.jornada.id, resultado.marca.hora);
  }

  const IconoPrincipal = ICONOS[principal];
  const IconoSecundario = secundaria ? ICONOS[secundaria] : null;

  return (
    <Card className={cn("gap-4 border-4 p-4 sm:p-5", ESTADO_CLARO[estado].fondo)}>
      <div className="text-center">
        <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">
          {formatoDia(hoy, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <p className="text-3xl leading-tight font-extrabold text-balance" data-testid="estado-jornada">{ESTADO_CLARO[estado].titulo}</p>
        <p className="mt-1 text-lg">
          {turnoDeAyer ? "En este turno llevas " : "Hoy llevas "}
          <strong className="tabular-nums">{formatoDuracion(turnoDeAyer ? minutosDe(turnoDeAyer, ahora).trabajados : minutosHoy)}</strong>
        </p>
        {ultimaMarca && (
          <p className="text-muted-foreground">
            Último fichaje: {MARCAS[ultimaMarca.tipo].toLowerCase()} a las {formatoHora(ultimaMarca.hora)}
            {propia && propia.fecha !== hoy && ` (${formatoDia(propia.fecha)})`}
          </p>
        )}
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

      {/* Separación amplia para que no se pulse el botón equivocado. */}
      <div className="grid gap-4">
        <Button
          size="lg"
          disabled={bloqueado}
          data-testid="boton-fichaje"
          variant={estado === "finalizada" ? "outline" : "default"}
          className={cn(
            "h-auto min-h-28 flex-col gap-2 py-4 text-2xl font-extrabold whitespace-normal [&_svg:not([class*='size-'])]:size-10",
            principal === "salida" && "bg-[#7c2d12] hover:bg-[#6a260f]",
            estado === "finalizada" && "min-h-14 flex-row bg-card text-lg [&_svg:not([class*='size-'])]:size-6",
          )}
          onClick={() => marcar(principal)}
        >
          <IconoPrincipal aria-hidden /> {estado === "finalizada" ? "Volver a fichar entrada" : TEXTOS[principal]}
        </Button>
        {secundaria && IconoSecundario && (
          <Button size="lg" variant="outline" disabled={bloqueado} data-testid="boton-fichaje-secundario" className="h-auto min-h-14 border-2 bg-card py-3 text-lg whitespace-normal" onClick={() => marcar(secundaria)}>
            <IconoSecundario aria-hidden /> {TEXTOS[secundaria]}
          </Button>
        )}
      </div>

      {deshacible && (
        <BotonConfirmar
          className="h-auto min-h-12 bg-card py-2 whitespace-normal text-foreground"
          pregunta={`¿Deshacer «${MARCAS[deshacible.marcas.at(-1)!.tipo].toLowerCase()}» de las ${formatoHora(deshacible.marcas.at(-1)!.hora)}?`}
          detalle="Se quitará ese fichaje y volverás a como estabas."
          si="Sí, deshacer"
          onConfirmar={deshacer}
        >
          <Undo2 aria-hidden /> Me he equivocado: deshacer
        </BotonConfirmar>
      )}

      <LineaUbicacion estado={ubicacion.estado} />
      {ajustes.ubicacionActivada && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2"><MapPin className="size-5 shrink-0" aria-hidden /> Ubicación al fichar: activada</p>
          <Button
            variant="outline"
            className="bg-card"
            onClick={() => {
              cambiarAjustes({ ubicacionActivada: false });
              ubicacion.limpiar();
            }}
          >
            Desactivar
          </Button>
        </div>
      )}

      {salida && (
        <Modal titulo="¡Listo! Salida registrada" descripcion="Tus horas ya están sumadas. Si lo necesitas, puedes sacar un justificante." onCerrar={() => setSalida(null)}>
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
          <LineaUbicacion estado={ubicacion.estado} />
          <Button asChild size="lg">
            <Link href={`/fichaje?justificante=${salida.fecha}`} onClick={() => setSalida(null)}>Ver mi justificante</Link>
          </Button>
          <Button size="lg" variant="outline" onClick={() => setSalida(null)}>Terminar</Button>
          <Button variant="ghost" className="h-auto min-h-12 py-2 whitespace-normal" onClick={deshacer}>
            <Undo2 aria-hidden /> No quería salir: deshacer
          </Button>
        </Modal>
      )}
    </Card>
  );
}
