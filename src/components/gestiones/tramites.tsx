"use client";

import { useState } from "react";
import { ChevronRight, Copy, Pencil, Plus, Send, TriangleAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { BotonConfirmar, EstadoBadge, Modal, Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { BotonesCaptura, useSubirDocumentos } from "@/components/comunes/adjuntos";
import { ESTADOS_TRAMITE, TIPOS_SOLICITUD } from "@/data/catalogos";
import { PLANTILLAS } from "@/data/plantillas";
import { borrarBorrador, guardarTramite, nuevaComision, nuevaSolicitud, vincularDocumento, type ClaseTramite } from "@/lib/acciones";
import { calcularComision, euros } from "@/lib/comisiones";
import { formatoRango } from "@/lib/fechas";
import { enviado } from "@/lib/mensajes";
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
    // «Hacer otra igual»: se copian los datos, nunca las fechas, los importes sueltos ni los adjuntos.
    const origen = params.get("copiar");
    if (origen && clase === "comision") {
      const c = datos.comisiones.find((x) => x.id === origen && x.userId === usuario.id);
      if (c) {
        const { objeto, destino, transporte, kilometros, alojamiento, manutencion, observaciones } = c;
        return nuevaComision(usuario, { objeto, destino, transporte, kilometros, alojamiento, manutencion, observaciones });
      }
    }
    if (origen && clase === "solicitud") {
      const s = datos.solicitudes.find((x) => x.id === origen && x.userId === usuario.id);
      if (s) return nuevaSolicitud(usuario, { tipo: s.tipo, titulo: s.titulo, motivo: s.motivo });
    }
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

/** Los tickets suelen aparecer después: se pueden añadir mientras la comisión no esté resuelta. */
function AnadirJustificante({ comisionId }: { comisionId: string }) {
  const { ejecutar } = useSesion();
  const { subir, subiendo, problemas } = useSubirDocumentos();
  return (
    <div className="grid gap-2 rounded-xl border p-3">
      <p className="font-semibold">¿Tienes otro ticket o justificante?</p>
      <BotonesCaptura
        subiendo={subiendo}
        problemas={problemas}
        onArchivos={async (archivos, origen) => {
          for (const id of await subir(archivos, { tipo: "comision", etiquetas: [], origen })) {
            await ejecutar((d) => vincularDocumento(d, comisionId, id), { titulo: "Justificante añadido a la comisión", detalle: "Quien lo revise ya puede verlo." });
          }
        }}
      />
    </div>
  );
}

function Detalle({ clase, tramite, onCerrar, onEditar, onRepetir }: { clase: ClaseTramite; tramite: Tramite; onCerrar: () => void; onEditar: () => void; onRepetir: () => void }) {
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
        <div className="grid gap-3">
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
            <Button size="lg" variant="outline" onClick={() => ejecutar((d) => guardarTramite(d, usuario, clase, tramite, true), enviado(clase, !!tramite.responsableId))}>
              <Send aria-hidden /> {tramite.estado === "devuelta" ? "Volver a enviar" : "Enviar ahora"}
            </Button>
          )}
          <BotonConfirmar
            pregunta={`¿Borrar «${titulo}»?`}
            si="Sí, borrar"
            onConfirmar={async () => {
              if (await ejecutar((d) => borrarBorrador(d, usuario.id, clase, tramite.id), "Borrador borrado")) onCerrar();
            }}
          >
            Borrar borrador
          </BotonConfirmar>
        </div>
      )}
      {!editable && !(tramite as Solicitud).correccion && (
        <Button variant="outline" onClick={onRepetir}><Copy aria-hidden /> Hacer otra igual</Button>
      )}
      {clase === "comision" && tramite.estado === "pendiente" && <AnadirJustificante comisionId={tramite.id} />}
      {tramite.estado === "pendiente" && (
        <details className="rounded-xl border border-dashed p-3">
          <summary className="font-semibold">Demo: simular la respuesta del responsable</summary>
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
  const cerrar = () => fijar({ ver: null, editar: null, nueva: null, doc: null, tipo: null, plantilla: null, copiar: null });

  return (
    <Tarjeta titulo={clase === "solicitud" ? "Mis permisos y solicitudes" : "Mis comisiones y dietas"}>
      <Button size="lg" className="h-auto min-h-16 py-3 text-lg whitespace-normal" onClick={() => fijar({ nueva: "1", ver: null })}>
        <Plus aria-hidden /> {clase === "solicitud" ? "Pedir permiso, vacaciones u otra cosa" : "Nueva comisión de servicio"}
      </Button>
      {todos.length > 4 && (
        <NativeSelect aria-label="Filtrar por estado" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <NativeSelectOption value="todas">Ver todas</NativeSelectOption>
          {Object.entries(ESTADOS_TRAMITE).map(([id, texto]) => <NativeSelectOption key={id} value={id}>{texto}</NativeSelectOption>)}
        </NativeSelect>
      )}
      {lista.length === 0 ? (
        <Vacio texto="Todavía no hay nada. Usa el botón de arriba." />
      ) : (
        <ul className="grid gap-3" data-testid={`lista-${clase}`}>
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
      {ver && !editar && !nueva && <Detalle key={ver.id} clase={clase} tramite={ver} onCerrar={cerrar} onEditar={() => fijar({ editar: ver.id, ver: null })} onRepetir={() => fijar({ nueva: "1", copiar: ver.id, ver: null })} />}
    </Tarjeta>
  );
}
