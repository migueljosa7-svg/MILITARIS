"use client";

import { useRef, useState } from "react";
import { LoaderCircle, MapPin, Trash2, TriangleAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tarjeta } from "@/components/comunes/basicos";
import { adjuntarUbicacion, borrarUbicaciones, contarUbicaciones } from "@/lib/acciones";
import { aISODia } from "@/lib/fechas";
import { jornadasDe } from "@/lib/fichaje";
import { describirUbicacion, obtenerUbicacion } from "@/lib/ubicacion";
import type { Ubicacion } from "@/types";

export type EstadoUbicacion =
  | { fase: "buscando" }
  | { fase: "hecho"; texto: string }
  | { fase: "fallo"; texto: string }
  | null;

export function LineaUbicacion({ estado }: { estado: EstadoUbicacion }) {
  if (!estado) return null;
  const Icono = estado.fase === "buscando" ? LoaderCircle : estado.fase === "fallo" ? TriangleAlert : MapPin;
  return (
    <p role="status" data-testid="estado-ubicacion" className={`flex gap-2 rounded-lg p-3 text-left ${estado.fase === "fallo" ? "bg-aviso-fondo text-aviso" : "bg-card"}`}>
      <Icono className={`mt-1 size-5 shrink-0 ${estado.fase === "buscando" ? "animate-spin" : ""}`} aria-hidden />
      <span className="min-w-0">{estado.fase === "buscando" ? "Buscando dónde estás… tu fichaje ya está guardado." : estado.texto}</span>
    </p>
  );
}

/** Añade la ubicación a un fichaje YA guardado: nunca retrasa ni impide fichar. */
export function useUbicacionAlFichar() {
  const { ejecutar, leerAjustes } = useSesion();
  const [estado, setEstado] = useState<EstadoUbicacion>(null);
  const turno = useRef(0);

  async function capturar(jornadaId: string, hora: string) {
    const miTurno = ++turno.current;
    if (!leerAjustes().ubicacionActivada) return setEstado(null);
    setEstado({ fase: "buscando" });
    const r = await obtenerUbicacion();
    const vigente = miTurno === turno.current;
    // Si mientras tanto se ha desactivado, no se guarda nada.
    if (!leerAjustes().ubicacionActivada) return vigente ? setEstado(null) : undefined;
    if (!r.ok) {
      if (vigente) setEstado({ fase: "fallo", texto: `Tu fichaje está guardado, sin ubicación. ${r.mensaje}` });
      return;
    }
    const ok = await ejecutar((d) => adjuntarUbicacion(d, jornadaId, hora, r.ubicacion));
    if (miTurno === turno.current) setEstado(ok ? { fase: "hecho", texto: `Ubicación añadida. ${describirUbicacion(r.ubicacion)}.` } : null);
  }

  return { estado, capturar, limpiar: () => { turno.current++; setEstado(null); } };
}

export function TarjetaUbicacion() {
  const { datos, usuario, ajustes, ejecutar, cambiarAjustes, avisar, leerAjustes } = useSesion();
  const [estado, setEstado] = useState<EstadoUbicacion>(null);
  const [vista, setVista] = useState<Ubicacion | null>(null);
  const turno = useRef(0);
  const guardadas = contarUbicaciones(datos, usuario.id);
  const deHoy = jornadasDe(datos.jornadas, usuario.id).find((j) => j.fecha === aISODia(new Date()));

  async function pedir(alActivar: boolean) {
    const miTurno = ++turno.current;
    setVista(null);
    setEstado({ fase: "buscando" });
    const r = await obtenerUbicacion();
    if (miTurno !== turno.current) return;
    if (!r.ok) {
      // Sin permiso no tiene sentido dejarlo encendido.
      if (alActivar && r.denegado && leerAjustes().ubicacionActivada) cambiarAjustes({ ubicacionActivada: false });
      setEstado({ fase: "fallo", texto: `${r.mensaje} Puedes fichar igual.` });
      return;
    }
    setVista(r.ubicacion);
    setEstado(null);
  }

  function conmutar(activar: boolean) {
    cambiarAjustes({ ubicacionActivada: activar });
    if (activar) void pedir(true);
    else {
      turno.current++;
      setVista(null);
      setEstado(null);
      avisar({ titulo: "Ubicación desactivada", detalle: "Ya no se añadirá a tus fichajes." });
    }
  }

  return (
    <Tarjeta titulo="Mi ubicación (opcional)">
      <label className="flex min-h-16 items-center justify-between gap-3 rounded-xl border p-3">
        <span>
          <span className="block font-semibold">Guardar dónde estoy al fichar</span>
          <span className="block text-sm text-muted-foreground">{ajustes.ubicacionActivada ? "Activado" : "Desactivado"}</span>
        </span>
        <Switch checked={ajustes.ubicacionActivada} onCheckedChange={conmutar} aria-label="Guardar dónde estoy al fichar" />
      </label>
      <p className="text-sm text-muted-foreground">
        Es tu ubicación <strong>real</strong>, aproximada (unos 100 m). Solo se pide al fichar o cuando tú pulsas, se queda en este
        móvil y no se envía a ningún sitio.
      </p>
      <Button variant="outline" disabled={estado?.fase === "buscando"} onClick={() => pedir(false)}>
        <MapPin aria-hidden /> Ver dónde estoy ahora
      </Button>
      {estado?.fase === "buscando" ? <p role="status" className="rounded-lg bg-secondary p-3">Buscando dónde estás…</p> : <LineaUbicacion estado={estado} />}
      {vista && (
        <div className="grid gap-3 rounded-xl border-2 border-primary p-3" data-testid="ubicacion-vista">
          <p>{describirUbicacion(vista)}.</p>
          {deHoy ? (
            <Button
              onClick={async () => {
                const marca = deHoy.marcas[deHoy.marcas.length - 1];
                if (await ejecutar((d) => adjuntarUbicacion(d, deHoy.id, marca.hora, vista), "Ubicación guardada en tu fichaje de hoy")) setVista(null);
              }}
            >
              Guardar en mi último fichaje
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">Cuando fiches hoy podrás guardarla.</p>
          )}
          <Button variant="outline" onClick={() => setVista(null)}>No guardar</Button>
        </div>
      )}
      {guardadas > 0 && (
        <div className="grid gap-2 border-t pt-3">
          <p>Tienes {guardadas} {guardadas === 1 ? "ubicación guardada" : "ubicaciones guardadas"}.</p>
          <Button variant="outline" className="text-destructive" onClick={() => ejecutar((d) => borrarUbicaciones(d, usuario.id), "Ubicaciones borradas")}>
            <Trash2 aria-hidden /> Borrar todas mis ubicaciones
          </Button>
        </div>
      )}
    </Tarjeta>
  );
}

/** Ubicación puntual dentro de una solicitud (por ejemplo, una incidencia). */
export function UbicacionSolicitud({ valor, onCambiar }: { valor: Ubicacion | undefined; onCambiar: (u: Ubicacion | undefined) => void }) {
  const [estado, setEstado] = useState<EstadoUbicacion>(null);
  if (valor) {
    return (
      <div className="grid gap-2 rounded-xl border p-3">
        <p>{describirUbicacion(valor)}.</p>
        <p className="text-sm text-muted-foreground">La verá quien revise la solicitud.</p>
        <Button type="button" variant="outline" onClick={() => onCambiar(undefined)}><Trash2 aria-hidden /> Quitar ubicación</Button>
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-12 py-2 whitespace-normal"
        disabled={estado?.fase === "buscando"}
        onClick={async () => {
          setEstado({ fase: "buscando" });
          const r = await obtenerUbicacion();
          if (!r.ok) return setEstado({ fase: "fallo", texto: `${r.mensaje} Puedes enviar la solicitud igual.` });
          setEstado(null);
          onCambiar(r.ubicacion);
        }}
      >
        <MapPin aria-hidden /> Añadir dónde estoy (opcional)
      </Button>
      {estado?.fase === "buscando" ? <p role="status">Buscando dónde estás…</p> : <LineaUbicacion estado={estado} />}
    </div>
  );
}
