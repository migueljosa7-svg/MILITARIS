"use client";

import { useState } from "react";
import { ChevronRight, Pencil, Plus, Send, TriangleAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { BotonConfirmar, EstadoBadge, Modal, Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { ESTADOS_TRAMITE, TIPOS_SOLICITUD } from "@/data/catalogos";
import { PLANTILLAS } from "@/data/plantillas";
import { borrarBorrador, guardarTramite, nuevaComision, nuevaSolicitud, type ClaseTramite } from "@/lib/acciones";
import { calcularComision, euros } from "@/lib/comisiones";
import { formatoRango } from "@/lib/fechas";
import { NOMBRES_CAMPOS, validarComision, validarSolicitud } from "@/lib/validacion";
import type { Comision, Solicitud, TipoSolicitud } from "@/types";
import { FormComision } from "./form-comision";
import { FormSolicitud } from "./form-solicitud";
import { Resolver } from "./resolver";
import { ResumenTramite } from "./resumen-tramite";

type Tramite = Solicitud | Comision;

function Formulario({ clase, id, onCerrar }: { clase: ClaseTramite; id: string | null; onCerrar: () => void }) {
  const { datos, usuario } = useSesion();
  const { params } = useParametros();
  // El borrador inicial se calcula una sola vez, al abrir el formulario.
  const [inicial] = useState<Tramite | undefined>(() => {
    if (id) return (clase === "solicitud" ? datos.solicitudes : datos.comisiones).find((t) => t.id === id);
    const doc = datos.documentos.find((d) => d.id === params.get("doc") && d.userId === usuario.id);
    const adjuntos = doc ? [doc.id] : [];
    if (clase === "comision") return nuevaComision(usuario, { adjuntos });
    const pedido = params.get("tipo") ?? "";
    const plantilla = PLANTILLAS.find((p) => p.id === params.get("plantilla"));
    const tipo: TipoSolicitud = plantilla?.tipoSolicitud ?? (Object.hasOwn(TIPOS_SOLICITUD, pedido) ? (pedido as TipoSolicitud) : "permiso");
    return nuevaSolicitud(usuario, { tipo, adjuntos, ...(plantilla ? { titulo: plantilla.asunto, motivo: `Ver documento adjunto: ${doc?.nombre ?? plantilla.nombre}.` } : {}) });
  });
  if (!inicial || inicial.userId !== usuario.id) return null;
  const revisar = !!id;
  return clase === "solicitud" ? (
    <FormSolicitud inicial={inicial as Solicitud} revisar={revisar} onCerrar={onCerrar} />
  ) : (
    <FormComision inicial={inicial as Comision} revisar={revisar} onCerrar={onCerrar} />
  );
}

function Detalle({ clase, tramite, onCerrar, onEditar }: { clase: ClaseTramite; tramite: Tramite; onCerrar: () => void; onEditar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const editable = tramite.estado === "borrador" || tramite.estado === "devuelta";
  const errores = editable ? (clase === "solicitud" ? validarSolicitud(tramite as Solicitud, datos) : validarComision(tramite as Comision)) : {};
  const faltan = Object.keys(errores);
  const titulo = clase === "solicitud" ? (tramite as Solicitud).titulo || "Solicitud sin título" : `Comisión: ${(tramite as Comision).destino || "sin destino"}`;

  return (
    <Modal titulo={titulo} onCerrar={onCerrar}>
      <div><EstadoBadge estado={tramite.estado} /></div>
      <ResumenTramite clase={clase} tramite={tramite} />
      {editable && (
        <div className="grid gap-2">
          {faltan.length > 0 && (
            <div className="rounded-lg bg-aviso-fondo p-3 text-aviso">
              <p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-5" aria-hidden /> Antes de enviar, completa:</p>
              <ul className="list-inside list-disc">
                {faltan.map((f) => <li key={f}>{NOMBRES_CAMPOS[f] ?? f}: {errores[f]}</li>)}
              </ul>
            </div>
          )}
          <Button size="lg" onClick={onEditar}><Pencil aria-hidden /> {faltan.length ? "Completar" : "Editar"}</Button>
          {faltan.length === 0 && (
            <Button size="lg" variant="outline" onClick={() => ejecutar((d) => guardarTramite(d, usuario, clase, tramite, true), "Enviada")}>
              <Send aria-hidden /> {tramite.estado === "devuelta" ? "Volver a enviar" : "Enviar ahora"}
            </Button>
          )}
          <BotonConfirmar
            confirmar="Pulsa otra vez para borrar"
            onConfirmar={async () => {
              if (await ejecutar((d) => borrarBorrador(d, usuario.id, clase, tramite.id), "Borrado")) onCerrar();
            }}
          >
            Borrar
          </BotonConfirmar>
        </div>
      )}
      {tramite.estado === "pendiente" && (
        <details className="rounded-xl border border-dashed p-3">
          <summary className="min-h-8 font-semibold">Demo: simular la respuesta del responsable</summary>
          <div className="mt-3">
            <Resolver clase={clase} id={tramite.id} actorId={tramite.responsableId || usuario.id} />
          </div>
        </details>
      )}
    </Modal>
  );
}

export function ListaTramites({ clase }: { clase: ClaseTramite }) {
  const { datos, usuario } = useSesion();
  const { params, fijar } = useParametros();
  const [filtro, setFiltro] = useState("todas");
  const todos: Tramite[] = (clase === "solicitud" ? datos.solicitudes : datos.comisiones)
    .filter((t) => t.userId === usuario.id)
    .sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn));
  const lista = todos.filter((t) => filtro === "todas" || t.estado === filtro);
  const ver = todos.find((t) => t.id === params.get("ver"));
  const editar = params.get("editar");
  const nueva = params.get("nueva") === "1";
  const cerrar = () => fijar({ ver: null, editar: null, nueva: null, doc: null, tipo: null, plantilla: null });
  const nombre = clase === "solicitud" ? "solicitud" : "comisión";

  return (
    <Tarjeta titulo={clase === "solicitud" ? "Mis solicitudes" : "Mis comisiones y dietas"}>
      <Button size="lg" onClick={() => fijar({ nueva: "1", ver: null })}><Plus aria-hidden /> Nueva {nombre}</Button>
      {clase === "solicitud" && (
        <div className="grid grid-cols-3 gap-2">
          {(["vacaciones", "permiso", "incidencia"] as const).map((t) => (
            <Button key={t} variant="outline" className="px-2" onClick={() => fijar({ nueva: "1", tipo: t, ver: null })}>{TIPOS_SOLICITUD[t]}</Button>
          ))}
        </div>
      )}
      <NativeSelect aria-label="Filtrar por estado" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
        <NativeSelectOption value="todas">Todos los estados</NativeSelectOption>
        {Object.entries(ESTADOS_TRAMITE).map(([id, texto]) => <NativeSelectOption key={id} value={id}>{texto}</NativeSelectOption>)}
      </NativeSelect>
      {lista.length === 0 ? (
        <Vacio texto={`No hay nada aquí. Pulsa «Nueva ${nombre}».`} />
      ) : (
        <ul className="grid gap-2" data-testid={`lista-${clase}`}>
          {lista.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => fijar({ ver: t.id })} className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-accent">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {clase === "solicitud" ? (t as Solicitud).titulo || "Sin título" : (t as Comision).destino || "Sin destino"}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {clase === "solicitud" ? TIPOS_SOLICITUD[(t as Solicitud).tipo] : euros(calcularComision(t as Comision).total)} · {formatoRango(t.fechaInicio, t.fechaFin)}
                  </span>
                  <span className="mt-1 block"><EstadoBadge estado={t.estado} /></span>
                </span>
                <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {nueva && <Formulario key="nueva" clase={clase} id={null} onCerrar={cerrar} />}
      {editar && <Formulario key={editar} clase={clase} id={editar} onCerrar={cerrar} />}
      {ver && !editar && !nueva && <Detalle key={ver.id} clase={clase} tramite={ver} onCerrar={cerrar} onEditar={() => fijar({ editar: ver.id, ver: null })} />}
    </Tarjeta>
  );
}
