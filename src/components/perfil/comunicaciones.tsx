"use client";

import { useState, type FormEvent } from "react";
import { Copy, Plus, Send } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SelectorAdjuntos } from "@/components/comunes/adjuntos";
import { BotonConfirmar, Campo, conError, Modal, Tarjeta, Vacio } from "@/components/comunes/basicos";
import { useParametros, useRescate } from "@/components/comunes/hooks";
import { CONTACTOS } from "@/data/catalogos";
import { PLANTILLAS_CORREO } from "@/data/plantillas";
import { nombreCompleto } from "@/data/usuarios";
import { borrarComunicacion, guardarComunicacion } from "@/lib/acciones";
import { formatoMomento } from "@/lib/fechas";
import { RESCATADO } from "@/lib/mensajes";
import { nuevoId } from "@/lib/ids";
import type { Comunicacion, ErroresCampos } from "@/types";

const nombreContacto = (id: string) => CONTACTOS.find((c) => c.id === id)?.nombre ?? "Contacto ficticio";

function FormCorreo({ inicial, onCerrar }: { inicial: Comunicacion; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const [m, setM] = useState(inicial);
  const [errores, setErrores] = useState<ErroresCampos>({});
  const [guardando, setGuardando] = useState(false);
  const esBorradorGuardado = datos.comunicaciones.some((x) => x.id === inicial.id);
  const firma = `\n\n${usuario.empleo} ${nombreCompleto(usuario)}\n${usuario.unidad}`;

  const [inicialJson] = useState(() => JSON.stringify(inicial));
  const sinGuardar = JSON.stringify(m) !== inicialJson;

  const cierreVoluntario = useRescate(sinGuardar, () => {
    void ejecutar((d) => guardarComunicacion(d, usuario, m, false), RESCATADO);
  });
  const cerrar = () => {
    cierreVoluntario();
    onCerrar();
  };

  async function guardar(enviar: boolean): Promise<boolean> {
    const fallos: ErroresCampos = {};
    if (enviar) {
      if (!m.destinatarios.length) fallos.destinatarios = "Elige al menos un destinatario.";
      if (m.asunto.trim().length < 3) fallos.asunto = "Escribe el asunto.";
      if (m.cuerpo.trim().length < 5) fallos.cuerpo = "Escribe el mensaje.";
    }
    setErrores(fallos);
    if (Object.keys(fallos).length) return false;
    setGuardando(true);
    cierreVoluntario();
    const ok = await ejecutar((d) => guardarComunicacion(d, usuario, m, enviar), enviar
      ? { titulo: "Mensaje enviado (simulado)", detalle: "Queda guardado en Mensajes. No ha salido ningún correo real." }
      : { titulo: "Guardado para luego", detalle: "Lo tienes en Mensajes y en «Mis pendientes»." });
    setGuardando(false);
    if (ok) onCerrar();
    else cierreVoluntario(false);
    return ok;
  }

  return (
    <Modal titulo={esBorradorGuardado ? "Borrador" : "Nuevo aviso / correo"} descripcion="Simulado: nunca se envía nada fuera de este dispositivo." onCerrar={cerrar} protegido sinGuardar={sinGuardar} onGuardar={() => guardar(false)}>
      <form noValidate className="grid gap-3" onSubmit={(e: FormEvent) => { e.preventDefault(); void guardar(true); }}>
        <Campo id="m-plantilla" etiqueta="Usar plantilla (opcional)">
          <NativeSelect
            id="m-plantilla"
            value=""
            onChange={(e) => {
              const p = PLANTILLAS_CORREO.find((x) => x.id === e.target.value);
              if (p) setM((a) => ({ ...a, asunto: p.asunto, cuerpo: p.cuerpo + firma }));
            }}
          >
            <NativeSelectOption value="">Elige…</NativeSelectOption>
            {PLANTILLAS_CORREO.map((p) => <NativeSelectOption key={p.id} value={p.id}>{p.nombre}</NativeSelectOption>)}
          </NativeSelect>
        </Campo>
        <fieldset aria-describedby={errores.destinatarios ? "m-dest-error" : undefined}>
          <legend className="mb-1 font-medium">Para (ficticios)</legend>
          <div className="flex flex-wrap gap-2">
            {CONTACTOS.filter((c) => c.id !== usuario.id).map((c) => {
              const marcado = m.destinatarios.includes(c.id);
              return (
                <Button
                  key={c.id}
                  type="button"
                  size="sm"
                  aria-pressed={marcado}
                  variant={marcado ? "default" : "outline"}
                  className="h-auto min-h-12 rounded-full py-2 whitespace-normal"
                  onClick={() => setM((a) => ({ ...a, destinatarios: marcado ? a.destinatarios.filter((x) => x !== c.id) : [...a.destinatarios, c.id] }))}
                >
                  {c.nombre}
                </Button>
              );
            })}
          </div>
          {errores.destinatarios && <p id="m-dest-error" role="alert" className="mt-1 text-sm font-medium text-destructive">{errores.destinatarios}</p>}
        </fieldset>
        <Campo id="m-asunto" etiqueta="Asunto" error={errores.asunto}>
          <Input {...conError("m-asunto", errores.asunto)} value={m.asunto} maxLength={120} onChange={(e) => setM({ ...m, asunto: e.target.value })} />
        </Campo>
        <Campo id="m-cuerpo" etiqueta="Mensaje" error={errores.cuerpo}>
          <Textarea {...conError("m-cuerpo", errores.cuerpo)} className="min-h-32" maxLength={10000} value={m.cuerpo} onChange={(e) => setM({ ...m, cuerpo: e.target.value })} />
        </Campo>
        <SelectorAdjuntos seleccion={m.adjuntos} onCambiar={(f) => setM((a) => ({ ...a, adjuntos: f(a.adjuntos) }))} />
        <div className="grid gap-2">
          <Button type="submit" size="lg" disabled={guardando}><Send aria-hidden /> Enviar (simulado)</Button>
          <Button type="button" variant="outline" disabled={guardando} onClick={() => guardar(false)}>Guardar borrador</Button>
          {esBorradorGuardado && (
            <BotonConfirmar pregunta="¿Borrar este borrador?" si="Sí, borrar" onConfirmar={async () => { if (await ejecutar((d) => borrarComunicacion(d, usuario.id, m.id), "Borrador descartado")) cerrar(); }}>
              Borrar borrador
            </BotonConfirmar>
          )}
        </div>
      </form>
    </Modal>
  );
}

export function Comunicaciones() {
  const { datos, usuario, avisar } = useSesion();
  const { params, fijar } = useParametros();
  const propias = datos.comunicaciones.filter((m) => m.userId === usuario.id).sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn));
  const recibidas = datos.comunicaciones.filter((m) => m.estado === "enviada" && m.destinatarios.includes(usuario.id)).sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn));
  const ver = [...propias, ...recibidas].find((m) => m.id === params.get("ver"));
  const nueva = params.get("nueva") === "1";
  const cerrar = () => fijar({ ver: null, nueva: null, doc: null });

  const nuevoMensaje = (base: Partial<Comunicacion> = {}): Comunicacion => ({
    id: nuevoId("m"),
    userId: usuario.id,
    destinatarios: usuario.responsableId ? [usuario.responsableId] : [],
    asunto: "",
    cuerpo: "",
    adjuntos: [],
    estado: "borrador",
    actualizadaEn: new Date().toISOString(),
    ...base,
  });

  const lista = (mensajes: Comunicacion[], recibida: boolean) => (
    <ul className="grid gap-2">
      {mensajes.map((m) => (
        <li key={m.id}>
          <button type="button" onClick={() => fijar({ ver: m.id })} className="w-full rounded-xl border p-3 text-left hover:bg-accent">
            <span className="flex items-start justify-between gap-2">
              <span className="font-semibold break-words">{m.asunto || "(sin asunto)"}</span>
              <Badge variant={m.estado === "borrador" ? "secondary" : "default"}>{recibida ? "Recibido" : m.estado === "borrador" ? "Borrador" : "Enviado"}</Badge>
            </span>
            <span className="block text-sm text-muted-foreground">
              {recibida ? `De: ${nombreContacto(m.userId)}` : `Para: ${m.destinatarios.map(nombreContacto).join(", ") || "—"}`} · {formatoMomento(m.actualizadaEn)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <Tarjeta titulo="Mensajes (simulados)">
      <Button size="lg" onClick={() => fijar({ nueva: "1", ver: null })}><Plus aria-hidden /> Escribir un mensaje</Button>
      {propias.length === 0 ? <Vacio texto="No has escrito ningún mensaje." /> : lista(propias, false)}
      {recibidas.length > 0 && (
        <>
          <h3 className="font-semibold">Recibidos</h3>
          {lista(recibidas, true)}
        </>
      )}
      {nueva && (
        <FormCorreo
          key="nuevo"
          inicial={nuevoMensaje(
            (() => {
              const doc = datos.documentos.find((d) => d.id === params.get("doc") && d.userId === usuario.id);
              return doc ? { adjuntos: [doc.id], asunto: `Remisión: ${doc.nombre}`, cuerpo: "Buenos días:\n\nAdjunto el documento indicado.\n\nUn saludo." } : {};
            })(),
          )}
          onCerrar={cerrar}
        />
      )}
      {!nueva && ver && ver.userId === usuario.id && ver.estado === "borrador" && <FormCorreo key={ver.id} inicial={ver} onCerrar={cerrar} />}
      {!nueva && ver && !(ver.userId === usuario.id && ver.estado === "borrador") && (
        <Modal titulo={ver.asunto} descripcion={formatoMomento(ver.actualizadaEn)} onCerrar={cerrar}>
          <p className="text-sm text-muted-foreground">De: {nombreContacto(ver.userId)}<br />Para: {ver.destinatarios.map(nombreContacto).join(", ")}</p>
          <p className="rounded-xl bg-secondary p-3 break-words whitespace-pre-wrap">{ver.cuerpo}</p>
          {ver.adjuntos.length > 0 && (
            <p className="text-sm">Adjuntos: {ver.adjuntos.map((id) => datos.documentos.find((d) => d.id === id)?.nombre ?? "documento no disponible").join(", ")}</p>
          )}
          <Button variant="outline" onClick={() => fijar({ nueva: "1", ver: null })}><Plus aria-hidden /> Escribir otro</Button>
          <Button
            variant="ghost"
            onClick={() =>
              void (navigator.clipboard?.writeText(`${ver.asunto}\n\n${ver.cuerpo}`) ?? Promise.reject()).then(
                () => avisar("Texto copiado"),
                () => avisar("Tu navegador no permite copiar aquí.", "error"),
              )
            }
          >
            <Copy aria-hidden /> Copiar texto
          </Button>
        </Modal>
      )}
    </Tarjeta>
  );
}
