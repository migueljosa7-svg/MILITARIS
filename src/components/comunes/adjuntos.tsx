"use client";

import { useRef, useState } from "react";
import { Camera, FileText, Paperclip, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSesion } from "@/components/store/app-store";
import { guardarDocumento } from "@/lib/acciones";
import { leerArchivo } from "@/lib/archivos";
import { nuevoId } from "@/lib/ids";
import type { Documento, TipoDocumento } from "@/types";

/** Convierte archivos elegidos (o fotos) en documentos guardados. */
export function useSubirDocumentos() {
  const { usuario, ejecutar, avisar } = useSesion();
  const [subiendo, setSubiendo] = useState(false);

  async function subir(
    archivos: FileList | null,
    opciones: { tipo: TipoDocumento; etiquetas: string[]; origen: Documento["origen"] },
  ): Promise<string[]> {
    const ids: string[] = [];
    setSubiendo(true);
    try {
      for (const archivo of Array.from(archivos ?? [])) {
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
        } catch (error) {
          avisar(error instanceof Error ? error.message : "No se pudo leer el archivo.", "error");
        }
      }
    } finally {
      setSubiendo(false);
    }
    return ids;
  }

  return { subir, subiendo };
}

export function BotonesCaptura({
  onArchivos,
  subiendo,
}: {
  onArchivos: (archivos: FileList | null, origen: "camara" | "subida") => void;
  subiendo: boolean;
}) {
  const camara = useRef<HTMLInputElement>(null);
  const fichero = useRef<HTMLInputElement>(null);
  return (
    <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
      <Button type="button" size="lg" disabled={subiendo} onClick={() => camara.current?.click()}>
        <Camera aria-hidden /> Hacer foto
      </Button>
      <Button type="button" size="lg" variant="outline" disabled={subiendo} onClick={() => fichero.current?.click()}>
        <Upload aria-hidden /> {subiendo ? "Guardando…" : "Elegir archivo"}
      </Button>
      {/* En el móvil abre la cámara; en el ordenador, el selector de archivos. */}
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-testid="entrada-camara"
        onChange={(e) => {
          onArchivos(e.target.files, "camara");
          e.target.value = "";
        }}
      />
      <input
        ref={fichero}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain"
        multiple
        hidden
        data-testid="entrada-archivo"
        onChange={(e) => {
          onArchivos(e.target.files, "subida");
          e.target.value = "";
        }}
      />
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
  const { subir, subiendo } = useSubirDocumentos();
  const propios = datos.documentos
    .filter((d) => d.userId === usuario.id)
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));

  return (
    <fieldset className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <legend className="mb-1 flex items-center gap-2 font-medium">
        <Paperclip className="size-4" aria-hidden /> Adjuntos ({seleccion.length})
      </legend>
      <BotonesCaptura
        subiendo={subiendo}
        onArchivos={async (archivos, origen) => {
          const ids = await subir(archivos, { tipo, etiquetas: [], origen });
          if (ids.length) onCambiar((actual) => [...actual, ...ids]);
        }}
      />
      {propios.length > 0 && (
        <details open={seleccion.length > 0} className="rounded-lg border bg-card">
          <summary className="p-3 font-medium">Elegir entre mis documentos ({propios.length})</summary>
          <ul className="max-h-48 overflow-y-auto border-t">
            {propios.map((d) => (
              <li key={d.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-accent">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-primary"
                    checked={seleccion.includes(d.id)}
                    onChange={(e) =>
                      onCambiar((actual) => (e.target.checked ? [...actual, d.id] : actual.filter((x) => x !== d.id)))
                    }
                  />
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 truncate">{d.nombre}</span>
                </label>
              </li>
            ))}
          </ul>
        </details>
      )}
    </fieldset>
  );
}
