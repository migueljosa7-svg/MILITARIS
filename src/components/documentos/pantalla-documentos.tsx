"use client";

import { useState } from "react";
import { ClipboardList, FileCheck2, FilterX, FileImage, FileText, FileType2, LayoutTemplate, Receipt, Search } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { BotonesCaptura, useSubirDocumentos } from "@/components/comunes/adjuntos";
import { Modal, Tarjeta, Titulo, Vacio } from "@/components/comunes/basicos";
import { Opciones } from "@/components/comunes/pasos";
import { useParametros } from "@/components/comunes/hooks";
import { TIPOS_DOCUMENTO } from "@/data/catalogos";
import { PLANTILLAS } from "@/data/plantillas";
import { formatoTamano } from "@/lib/archivos";
import { formatoMomento } from "@/lib/fechas";
import { buscarDocumentos } from "@/lib/busqueda";
import type { TipoDocumento } from "@/types";
import { DialogoPlantilla } from "./dialogo-plantilla";
import { separarEtiquetas, VistaDocumento } from "./vista-documento";

const CLASES: { id: TipoDocumento; texto: string; icono: React.ReactNode }[] = [
  { id: "justificante", texto: "Justificante", icono: <FileCheck2 aria-hidden /> },
  { id: "comision", texto: "Comisión y dietas", icono: <Receipt aria-hidden /> },
  { id: "solicitud", texto: "Permiso o solicitud", icono: <ClipboardList aria-hidden /> },
  { id: "otro", texto: "General", icono: <FileText aria-hidden /> },
];

function Subida({ onSubido }: { onSubido: (ids: string[]) => void }) {
  const { subir, subiendo, problemas } = useSubirDocumentos();
  const [tipo, setTipo] = useState<TipoDocumento>("justificante");
  const [etiquetas, setEtiquetas] = useState("");
  return (
    <div className="grid gap-5">
      <Opciones id="u-tipo" etiqueta="Paso 1: ¿Qué vas a guardar?" opciones={CLASES} valor={tipo} onElegir={setTipo} />
      <div className="grid gap-2">
        <p className="font-semibold">Paso 2: Haz una foto o elige el archivo</p>
        <BotonesCaptura
          subiendo={subiendo}
          problemas={problemas}
          onArchivos={async (archivos, origen) => {
            const ids = await subir(archivos, { tipo, etiquetas: separarEtiquetas(etiquetas), origen });
            if (ids.length) setEtiquetas("");
            // Si algo ha fallado, se queda aquí para que se lea la explicación.
            if (ids.length && ids.length === archivos.length) onSubido(ids);
          }}
        />
      </div>
      <details className="rounded-xl border px-3">
        <summary className="font-semibold">Añadir palabras para encontrarlo (opcional)</summary>
        <Input aria-label="Etiquetas separadas por comas" className="mb-3" maxLength={200} placeholder="cita, tren…" value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} />
      </details>
      <p className="text-sm text-muted-foreground">Valen fotos y PDF (hasta 8 MB). Se quedan en este móvil. No uses documentos reales.</p>
    </div>
  );
}

export function PantallaDocumentos() {
  const { datos, usuario } = useSesion();
  const { params, fijar } = useParametros();
  const [busqueda, setBusqueda] = useState(params.get("q") ?? "");
  const [tipo, setTipo] = useState("todos");
  const propios = datos.documentos.filter((d) => d.userId === usuario.id).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  const lista = buscarDocumentos(propios, busqueda).filter((d) => tipo === "todos" || d.tipo === tipo);
  const ver = propios.find((d) => d.id === params.get("ver"));
  const plantilla = PLANTILLAS.find((p) => p.id === params.get("plantilla"));
  const accion = params.get("accion");

  return (
    <>
      <Titulo texto="Documentos" ayuda="Guarda un papel haciéndole una foto." />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-4">
          <Tarjeta titulo="Añadir documento">
            <Subida onSubido={(ids) => fijar({ ver: ids[0], accion: null })} />
          </Tarjeta>
        </div>

        <Tarjeta titulo={`Mis documentos (${propios.length})`}>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label="Buscar documentos" placeholder="Buscar…" className="pl-10" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </div>
          <NativeSelect aria-label="Filtrar por tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <NativeSelectOption value="todos">Todos los tipos</NativeSelectOption>
            {Object.entries(TIPOS_DOCUMENTO).map(([id, t]) => <NativeSelectOption key={id} value={id}>{t}</NativeSelectOption>)}
          </NativeSelect>
          {(busqueda !== "" || tipo !== "todos") && (
            <Button variant="outline" onClick={() => { setBusqueda(""); setTipo("todos"); }}><FilterX aria-hidden /> Quitar filtros</Button>
          )}
          {lista.length === 0 ? (
            <Vacio texto={propios.length ? "Nada coincide con la búsqueda." : "Aún no tienes documentos. Haz una foto con el primer botón."} />
          ) : (
            <ul className="grid gap-2" data-testid="documentos">
              {lista.map((d) => {
                const Icono = d.mime.startsWith("image/") ? FileImage : d.mime === "application/pdf" ? FileType2 : FileText;
                return (
                  <li key={d.id}>
                    <button type="button" onClick={() => fijar({ ver: d.id })} className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-accent">
                      <Icono className="size-6 shrink-0 text-primary" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{d.nombre}</span>
                        <span className="block text-sm text-muted-foreground">{TIPOS_DOCUMENTO[d.tipo]} · {formatoTamano(d.tamano)} · {formatoMomento(d.creadoEn)}</span>
                        {d.etiquetas.length > 0 && (
                          <span className="mt-1 flex flex-wrap gap-1">{d.etiquetas.map((e) => <Badge key={e} variant="secondary">{e}</Badge>)}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Tarjeta>
        <details className="rounded-xl border bg-card px-4 lg:col-start-1" open={accion === "plantillas"}>
          <summary className="text-lg font-semibold">Escritos ya preparados</summary>
          <div className="pb-4">
          <>
            <ul className="grid gap-2 sm:grid-cols-2">
              {PLANTILLAS.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => fijar({ plantilla: p.id, accion: null })} className="flex h-full w-full items-start gap-3 rounded-xl border p-3 text-left hover:bg-accent">
                    <LayoutTemplate className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <span>
                      <span className="block font-semibold">{p.nombre}</span>
                      <span className="block text-sm text-muted-foreground">{p.descripcion}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
          </div>
        </details>
      </div>

      {accion === "subir" && (
        <Modal titulo="Subir un documento" onCerrar={() => fijar({ accion: null })}>
          <Subida onSubido={(ids) => fijar({ ver: ids[0], accion: null })} />
        </Modal>
      )}
      {ver && <VistaDocumento key={ver.id} doc={ver} onCerrar={() => fijar({ ver: null })} />}
      {plantilla && <DialogoPlantilla key={plantilla.id} plantilla={plantilla} onCerrar={() => fijar({ plantilla: null })} />}
    </>
  );
}
