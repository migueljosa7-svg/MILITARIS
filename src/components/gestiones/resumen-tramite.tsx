"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/comunes/basicos";
import { Contenido } from "@/components/documentos/vista-documento";
import { ESTADOS_TRAMITE, TIPOS_SOLICITUD, TRANSPORTES } from "@/data/catalogos";
import { nombreDe } from "@/data/usuarios";
import type { ClaseTramite } from "@/lib/acciones";
import { descargarDocumento } from "@/lib/archivos";
import { calcularComision, euros } from "@/lib/comisiones";
import { describirUbicacion } from "@/lib/ubicacion";
import { formatoMomento, formatoRango } from "@/lib/fechas";
import type { Comision, Solicitud } from "@/types";

export function DesgloseComision({ comision }: { comision: Comision }) {
  const c = calcularComision(comision);
  return (
    <div className="rounded-xl bg-secondary p-3" data-testid="calculo-comision">
      <p className="font-semibold">Cálculo orientativo (tarifas ficticias)</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 text-sm">
        <dt>Manutención · {c.dias} día(s)</dt><dd className="text-right">{euros(c.manutencion)}</dd>
        <dt>Alojamiento · {comision.alojamiento ? c.noches : 0} noche(s)</dt><dd className="text-right">{euros(c.alojamiento)}</dd>
        <dt>Kilometraje</dt><dd className="text-right">{euros(c.kilometraje)}</dd>
        <dt>Otros gastos</dt><dd className="text-right">{euros(c.otros)}</dd>
        <dt className="mt-1 border-t border-input pt-1 text-base font-bold">Total estimado</dt>
        <dd className="mt-1 border-t border-input pt-1 text-right text-base font-bold">{euros(c.total)}</dd>
      </dl>
    </div>
  );
}

export function ResumenTramite({ clase, tramite, enlazarAdjuntos = true }: { clase: ClaseTramite; tramite: Solicitud | Comision; enlazarAdjuntos?: boolean }) {
  const { datos } = useSesion();
  const [visto, setVisto] = useState<string | null>(null);
  const filas: [string, string][] = [];
  if (clase === "solicitud") {
    const s = tramite as Solicitud;
    filas.push(["Tipo", TIPOS_SOLICITUD[s.tipo]]);
    if (s.correccion) {
      filas.push(["Corrección", `Entrada ${s.correccion.entrada} · Salida ${s.correccion.salida}${s.correccion.salidaDiaSiguiente ? " (día siguiente)" : ""} · Pausa ${s.correccion.pausaMinutos} min`]);
    }
    filas.push(["Fechas", formatoRango(s.fechaInicio, s.fechaFin)], ["Motivo", s.motivo || "—"]);
    if (s.ubicacion) filas.push(["Ubicación", describirUbicacion(s.ubicacion)]);
  } else {
    const c = tramite as Comision;
    filas.push(
      ["Objeto", c.objeto || "—"],
      ["Destino", c.destino || "—"],
      ["Fechas", formatoRango(c.fechaInicio, c.fechaFin)],
      ["Transporte", c.transporte ? TRANSPORTES[c.transporte] : "—"],
    );
    if (c.observaciones) filas.push(["Observaciones", c.observaciones]);
  }
  filas.push(["Responsable", tramite.responsableId ? nombreDe(tramite.responsableId) : "Resolución simulada"]);
  const abierto = datos.documentos.find((d) => d.id === visto);
  const adjuntos = tramite.adjuntos.map((id) => datos.documentos.find((d) => d.id === id)).filter((d) => d !== undefined);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {filas.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 break-words whitespace-pre-wrap">{v}</dd>
          </div>
        ))}
      </dl>
      {clase === "comision" && <DesgloseComision comision={tramite as Comision} />}
      {adjuntos.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
          {adjuntos.map((d) => (
            <li key={d.id} className="flex min-h-12 items-center gap-2">
              <FileText className="size-4 shrink-0" aria-hidden />
              {enlazarAdjuntos ? (
                <Link href={`/documentos?ver=${d.id}`} className="flex min-h-12 min-w-0 items-center truncate underline">{d.nombre}</Link>
              ) : (
                <button type="button" className="min-h-12 min-w-0 truncate text-left underline" onClick={() => setVisto(d.id)}>
                  Ver {d.nombre}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {tramite.historial.length > 0 && (
        <ol className="grid gap-2 border-l-4 border-border pl-3 text-sm" aria-label="Seguimiento">
          {tramite.historial.map((p, i) => (
            <li key={i}>
              <p className="font-semibold">{p.estado === "pendiente" ? "Enviada" : ESTADOS_TRAMITE[p.estado]} · {formatoMomento(p.fecha)}</p>
              <p className="text-muted-foreground">{nombreDe(p.autorId)}{p.comentario ? `: «${p.comentario}»` : ""}</p>
            </li>
          ))}
        </ol>
      )}
      {abierto && (
        <Modal titulo={abierto.nombre} onCerrar={() => setVisto(null)}>
          <Contenido doc={abierto} />
          <Button variant="outline" onClick={() => descargarDocumento(abierto)}><Download aria-hidden /> Descargar</Button>
          <Button onClick={() => setVisto(null)}>Volver</Button>
        </Modal>
      )}
    </div>
  );
}
