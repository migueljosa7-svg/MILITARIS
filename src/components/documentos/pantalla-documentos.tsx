"use client";

import { useState } from "react";
import { FileImage, FileText, FileType2, LayoutTemplate, Search } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { BotonesCaptura, useSubirDocumentos } from "@/components/comunes/adjuntos";
import { Campo, Modal, Tarjeta, Titulo, Vacio } from "@/components/comunes/basicos";
import { useParametros } from "@/components/comunes/hooks";
import { TIPOS_DOCUMENTO } from "@/data/catalogos";
import { PLANTILLAS } from "@/data/plantillas";
import { formatoTamano } from "@/lib/archivos";
import { formatoMomento } from "@/lib/fechas";
import { buscarDocumentos } from "@/lib/busqueda";
import type { TipoDocumento } from "@/types";
import { DialogoPlantilla } from "./dialogo-plantilla";
import { separarEtiquetas, VistaDocumento } from "./vista-documento";

function Subida({ onSubido }: { onSubido: (ids: string[]) => void }) {
  const { subir, subiendo } = useSubirDocumentos();
  const [tipo, setTipo] = useState<TipoDocumento>("justificante");
  const [etiquetas, setEtiquetas] = useState("");
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id="u-tipo" etiqueta="Guardar como">
          <NativeSelect id="u-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>
            {Object.entries(TIPOS_DOCUMENTO).map(([id, t]) => <NativeSelectOption key={id} value={id}>{t}</NativeSelectOption>)}
          </NativeSelect>
        </Campo>
        <Campo id="u-etiquetas" etiqueta="Etiquetas (opcional)">
          <Input id="u-etiquetas" placeholder="cita, transporte…" value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} />
        </Campo>
      </div>
      <BotonesCaptura
        subiendo={subiendo}
        onArchivos={async (archivos, origen) => {
          const ids = await subir(archivos, { tipo, etiquetas: separarEtiquetas(etiquetas), origen });
          if (ids.length) {
            setEtiquetas("");
            onSubido(ids);
          }
        }}
      />
      <p className="text-sm text-muted-foreground">Fotos, PDF o texto (máx. 4 MB). Se guardan solo en este dispositivo. No uses documentos reales.</p>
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
      <Titulo texto="Documentos" ayuda="Escanea, guarda y reutiliza." />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-4">
          <Tarjeta titulo="Añadir documento">
            <Subida onSubido={(ids) => fijar({ ver: ids[0], accion: null })} />
          </Tarjeta>
          <Tarjeta titulo="Plantillas">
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
          </Tarjeta>
        </div>

        <Tarjeta titulo={`Mis documentos (${propios.length})`}>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label="Buscar documentos" placeholder="Buscar por nombre o etiqueta" className="pl-10" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </div>
          <NativeSelect aria-label="Filtrar por tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <NativeSelectOption value="todos">Todos los tipos</NativeSelectOption>
            {Object.entries(TIPOS_DOCUMENTO).map(([id, t]) => <NativeSelectOption key={id} value={id}>{t}</NativeSelectOption>)}
          </NativeSelect>
          {lista.length === 0 ? (
            <Vacio texto={propios.length ? "Nada coincide con la búsqueda." : "Aún no tienes documentos."}>
              {propios.length > 0 && <Button variant="outline" onClick={() => { setBusqueda(""); setTipo("todos"); }}>Quitar filtros</Button>}
            </Vacio>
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
      </div>

      {accion === "subir" && (
        <Modal titulo="Escanear o subir documento" onCerrar={() => fijar({ accion: null })}>
          <Subida onSubido={(ids) => fijar({ ver: ids[0], accion: null })} />
        </Modal>
      )}
      {ver && <VistaDocumento key={ver.id} doc={ver} onCerrar={() => fijar({ ver: null })} />}
      {plantilla && <DialogoPlantilla key={plantilla.id} plantilla={plantilla} onCerrar={() => fijar({ plantilla: null })} />}
    </>
  );
}
