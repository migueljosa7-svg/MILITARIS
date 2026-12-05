"use client";

import { useState } from "react";
import { Download, ShieldAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EstadoBadge, Pestanas, Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useAhora } from "@/components/comunes/hooks";
import { ESTADOS_JORNADA, ROLES, TIPOS_SOLICITUD } from "@/data/catalogos";
import { nombreCompleto, nombreDe, USUARIOS } from "@/data/usuarios";
import type { ClaseTramite } from "@/lib/acciones";
import { descargar } from "@/lib/archivos";
import { aISODia, formatoDuracion, formatoMomento } from "@/lib/fechas";
import { estadoDe, jornadaActual, minutosEntre, rangoPeriodo } from "@/lib/fichaje";
import type { Comision, Solicitud } from "@/types";
import { Resolver } from "./resolver";
import { ResumenTramite } from "./resumen-tramite";

type Vista = "revisar" | "personal" | "informes" | "auditoria";

export function PanelResponsable() {
  const { datos, usuario, cambiarAjustes, avisar } = useSesion();
  const ahora = useAhora(30_000);
  const [vista, setVista] = useState<Vista>("revisar");
  const [limite, setLimite] = useState(15);

  if (usuario.rol !== "mando") {
    return (
      <Tarjeta titulo="Panel de responsables">
        <div className="flex flex-col items-center gap-3 rounded-xl bg-secondary p-5 text-center">
          <ShieldAlert className="size-10 text-primary" aria-hidden />
          <p>Este panel es para el rol <strong>{ROLES.mando}</strong>. En la demo puedes cambiar de perfil para probar las aprobaciones.</p>
          <Button
            size="lg"
            onClick={() => {
              cambiarAjustes({ usuarioActivoId: "u-mando" });
              avisar("Ahora usas el perfil de Mando (demo)");
            }}
          >
            Probar como Mando
          </Button>
        </div>
      </Tarjeta>
    );
  }

  const equipo = USUARIOS.filter((u) => u.responsableId === usuario.id);
  const ids = new Set(equipo.map((u) => u.id));
  const todos: { clase: ClaseTramite; t: Solicitud | Comision }[] = [
    ...datos.solicitudes.map((t) => ({ clase: "solicitud" as const, t })),
    ...datos.comisiones.map((t) => ({ clase: "comision" as const, t })),
  ].filter((x) => ids.has(x.t.userId) && x.t.estado !== "borrador");
  const pendientes = todos.filter((x) => x.t.estado === "pendiente").sort((a, b) => a.t.actualizadaEn.localeCompare(b.t.actualizadaEn));
  const resueltos = todos.filter((x) => x.t.estado !== "pendiente").sort((a, b) => b.t.actualizadaEn.localeCompare(a.t.actualizadaEn)).slice(0, 5);
  const semana = rangoPeriodo("semana", ahora);
  const mes = rangoPeriodo("mes", ahora);
  const informe = equipo.map((u) => ({
    u,
    semana: minutosEntre(datos.jornadas, u.id, semana.desde, semana.hasta, ahora),
    mes: minutosEntre(datos.jornadas, u.id, mes.desde, mes.hasta, ahora),
    pendientes: pendientes.filter((x) => x.t.userId === u.id).length,
  }));
  const auditoria = [...datos.auditoria].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const nombreTramite = (clase: ClaseTramite, t: Solicitud | Comision) =>
    clase === "solicitud" ? (t as Solicitud).titulo : `Comisión: ${(t as Comision).destino}`;

  function descargarInforme() {
    const filas = [["Persona (ficticia)", "Horas semana", "Horas mes", "Pendientes"], ...informe.map((i) => [nombreCompleto(i.u), (i.semana / 60).toFixed(2), (i.mes / 60).toFixed(2), String(i.pendientes)])];
    const csv = "﻿" + filas.map((f) => f.map((v) => `"${v.replace(/"/g, '""')}"`).join(";")).join("\r\n");
    descargar(`informe-demo-${aISODia(ahora)}.csv`, new Blob([csv], { type: "text/csv" }));
  }

  return (
    <Tarjeta titulo="Panel de responsables">
      <Pestanas
        etiqueta="Secciones del panel"
        activa={vista}
        onCambiar={setVista}
        opciones={[
          { id: "revisar", texto: "Revisar", contador: pendientes.length },
          { id: "personal", texto: "Personal" },
          { id: "informes", texto: "Informes" },
          { id: "auditoria", texto: "Auditoría" },
        ]}
      />

      {vista === "revisar" && (
        <>
          {pendientes.length === 0 && <Vacio texto="No hay nada pendiente de revisar." />}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3" data-testid="por-revisar">
            {pendientes.map(({ clase, t }) => (
              <li key={t.id} className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border-2 p-3">
                <div>
                  <p className="text-sm text-muted-foreground">{nombreDe(t.userId)}</p>
                  <p className="text-lg font-semibold">{nombreTramite(clase, t)}</p>
                </div>
                <ResumenTramite clase={clase} tramite={t} enlazarAdjuntos={false} />
                <Resolver clase={clase} id={t.id} actorId={usuario.id} />
              </li>
            ))}
          </ul>
          {resueltos.length > 0 && (
            <>
              <h3 className="font-semibold">Últimas respuestas</h3>
              <ul className="divide-y">
                {resueltos.map(({ clase, t }) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{nombreTramite(clase, t)}</span>
                      <span className="block text-sm text-muted-foreground">{nombreDe(t.userId)}</span>
                    </span>
                    <EstadoBadge estado={t.estado} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {vista === "personal" && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {equipo.map((u) => {
            const estado = estadoDe(jornadaActual(datos.jornadas, u.id, ahora));
            return (
              <li key={u.id} className="rounded-xl border p-3">
                <p className="font-semibold">{nombreCompleto(u)}</p>
                <p className="text-sm text-muted-foreground">{u.empleo} · {u.identificador}</p>
                <p className="text-sm text-muted-foreground">{u.turno}</p>
                <Badge className="mt-2" variant={estado === "trabajando" ? "default" : "secondary"}>{ESTADOS_JORNADA[estado]}</Badge>
              </li>
            );
          })}
        </ul>
      )}

      {vista === "informes" && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {([["Pendientes", pendientes.length], ["Aprobadas", todos.filter((x) => x.t.estado === "aprobada").length], ["Personal", equipo.length]] as const).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-secondary p-3">
                <p className="text-2xl font-bold">{v}</p>
                <p className="text-sm text-muted-foreground">{k}</p>
              </div>
            ))}
          </div>
          <h3 className="font-semibold">Horas registradas</h3>
          <ul className="divide-y">
            {informe.map((i) => (
              <li key={i.u.id} className="py-2">
                <p className="font-medium">{nombreCompleto(i.u)}</p>
                <p className="text-sm text-muted-foreground">Semana: {formatoDuracion(i.semana)} · Mes: {formatoDuracion(i.mes)} · Pendientes: {i.pendientes}</p>
              </li>
            ))}
          </ul>
          <h3 className="font-semibold">Solicitudes por tipo</h3>
          <ul className="grid grid-cols-2 gap-2">
            {Object.entries(TIPOS_SOLICITUD).map(([tipo, texto]) => (
              <li key={tipo} className="flex justify-between gap-2 rounded-lg border p-2">
                <span>{texto}</span>
                <strong>{todos.filter((x) => x.clase === "solicitud" && (x.t as Solicitud).tipo === tipo).length}</strong>
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={descargarInforme}><Download aria-hidden /> Descargar informe (CSV)</Button>
        </>
      )}

      {vista === "auditoria" && (
        <>
          <p className="text-sm text-muted-foreground">Registro de demostración. No es una auditoría segura: los datos locales pueden modificarse.</p>
          <ol className="divide-y" data-testid="auditoria">
            {auditoria.slice(0, limite).map((a) => (
              <li key={a.id} className="py-2">
                <p className="font-medium">{a.accion}</p>
                <p className="text-sm break-words text-muted-foreground">{a.detalle}</p>
                <p className="text-xs text-muted-foreground">{formatoMomento(a.fecha)} · {nombreDe(a.userId)}</p>
              </li>
            ))}
          </ol>
          {auditoria.length > limite && <Button variant="outline" onClick={() => setLimite(limite + 30)}>Ver más</Button>}
        </>
      )}
    </Tarjeta>
  );
}
