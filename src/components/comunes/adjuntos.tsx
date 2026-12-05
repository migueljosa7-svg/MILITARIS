"use client";

import { useRef, useState } from "react";
import { Camera, FileText, Paperclip, TriangleAlert, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSesion } from "@/components/store/app-store";
import { guardarDocumento } from "@/lib/acciones";
import { leerArchivo } from "@/lib/archivos";
import { nuevoId } from "@/lib/ids";
import type { Documento, TipoDocumento } from "@/types";

export interface Problema {
  archivo: string;
  motivo: string;
}

/** Convierte archivos elegidos (o fotos) en documentos guardados. */
export function useSubirDocumentos() {
  const { usuario, ejecutar, avisar } = useSesion();
  const [subiendo, setSubiendo] = useState(false);
  const [problemas, setProblemas] = useState<Problema[]>([]);

  async function subir(
    archivos: File[],
    opciones: { tipo: TipoDocumento; etiquetas: string[]; origen: Documento["origen"] },
  ): Promise<string[]> {
    const ids: string[] = [];
    const fallos: Problema[] = [];
    setProblemas([]);
    setSubiendo(true);
    try {
      for (const archivo of archivos) {
        try {
          const leido = await leerArchivo(archivo);
          const doc: Documento = {
            ...leido,
            ...opciones,
            id: nuevoId("d"),
            userId: usuario.id,
            creadoEn: new Date().toISOString(),
          };
          const mensaje = { titulo: "Documento guardado", detalle: `«${doc.nombre}» ya está en tus documentos.` };
          if (await ejecutar((d) => guardarDocumento(d, doc), mensaje)) ids.push(doc.id);
          else fallos.push({ archivo: archivo.name, motivo: "No se ha podido guardar. Puede que falte espacio en el móvil." });
        } catch (error) {
          const conocido = error instanceof Error && error.name === "Error";
          fallos.push({
            archivo: archivo.name || "El archivo",
            motivo: conocido ? (error as Error).message : "No se ha podido leer. Prueba otra vez o haz una foto del documento.",
          });
        }
      }
    } finally {
      setSubiendo(false);
    }
    if (fallos.length) {
      setProblemas(fallos);
      avisar(
        { titulo: fallos.length === 1 ? "No se ha podido subir" : `No se han podido subir ${fallos.length} archivos`, detalle: `${fallos[0].archivo}: ${fallos[0].motivo}` },
        "error",
      );
    }
    return ids;
  }

  return { subir, subiendo, problemas };
}

export function BotonesCaptura({
  onArchivos,
  subiendo,
  problemas = [],
}: {
  onArchivos: (archivos: File[], origen: "camara" | "subida") => void;
  subiendo: boolean;
  problemas?: Problema[];
}) {
  const camara = useRef<HTMLInputElement>(null);
  const fichero = useRef<HTMLInputElement>(null);
  const elegir = (entrada: HTMLInputElement, origen: "camara" | "subida") => {
    // Se copia la lista antes de vaciar el campo: así se puede volver a elegir el mismo archivo.
    const archivos = Array.from(entrada.files ?? []);
    entrada.value = "";
    if (archivos.length) onArchivos(archivos, origen);
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
        <Button type="button" size="lg" className="h-auto min-h-14 py-3 whitespace-normal" disabled={subiendo} onClick={() => camara.current?.click()}>
          <Camera aria-hidden /> Hacer foto
        </Button>
        <Button type="button" size="lg" variant="outline" className="h-auto min-h-14 py-3 whitespace-normal" disabled={subiendo} onClick={() => fichero.current?.click()}>
          <Upload aria-hidden /> Elegir archivo
        </Button>
      </div>
      {subiendo && <p role="status" className="rounded-lg bg-secondary p-3 font-semibold">Guardando, espera un momento…</p>}
      {problemas.length > 0 && (
        <ul role="alert" className="grid gap-2 rounded-lg bg-aviso-fondo p-3 text-aviso">
          {problemas.map((p, i) => (
            <li key={i} className="flex gap-2">
              <TriangleAlert className="mt-1 size-5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words"><strong>{p.archivo}</strong>: {p.motivo}</span>
            </li>
          ))}
        </ul>
      )}
      {/* En el móvil abre la cámara; en el ordenador, el selector de archivos. */}
      <input ref={camara} type="file" accept="image/*" capture="environment" hidden data-testid="entrada-camara" onChange={(e) => elegir(e.target, "camara")} />
      <input ref={fichero} type="file" accept="image/*,.heic,.heif,application/pdf,.pdf,text/plain,.txt" multiple hidden data-testid="entrada-archivo" onChange={(e) => elegir(e.target, "subida")} />
    </div>
  );
}

export function SelectorAdjuntos({
  seleccion,
  onCambiar,
  tipo = "otro",
}: {
  seleccion: string[];
  onCambiar: (ids: (actual: string[]) => string[]) => void;
  tipo?: TipoDocumento;
}) {
  const { datos, usuario } = useSesion();
  const { subir, subiendo, problemas } = useSubirDocumentos();
  const propios = datos.documentos
    .filter((d) => d.userId === usuario.id)
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  const elegidos = propios.filter((d) => seleccion.includes(d.id));
  const resto = propios.filter((d) => !seleccion.includes(d.id));

  return (
    <fieldset className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <legend className="mb-2 flex items-center gap-2 font-semibold">
        <Paperclip className="size-5" aria-hidden /> Adjuntos ({elegidos.length})
      </legend>
      {elegidos.length > 0 && (
        <ul className="grid gap-2" data-testid="adjuntos-elegidos">
          {elegidos.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-lg border bg-accent px-3 py-1">
              <FileText className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{d.nombre}</span>
              <Button type="button" variant="ghost" onClick={() => onCambiar((a) => a.filter((x) => x !== d.id))}>
                <X aria-hidden /> Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <BotonesCaptura
        subiendo={subiendo}
        problemas={problemas}
        onArchivos={async (archivos, origen) => {
          const ids = await subir(archivos, { tipo, etiquetas: [], origen });
          if (ids.length) onCambiar((actual) => [...actual, ...ids]);
        }}
      />
      {resto.length > 0 && (
        <details className="rounded-lg border bg-card">
          <summary className="px-3 font-semibold">Usar uno que ya tengo ({resto.length})</summary>
          <ul className="max-h-60 overflow-y-auto border-t">
            {resto.map((d) => (
              <li key={d.id}>
                <button type="button" className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent" onClick={() => onCambiar((a) => [...a, d.id])}>
                  <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{d.nombre}</span>
                  <span className="font-semibold text-primary">Añadir</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </fieldset>
  );
}
