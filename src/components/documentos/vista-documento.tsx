"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Download, Mail, Save, Send, Trash2 } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { BotonConfirmar, Campo, Modal } from "@/components/comunes/basicos";
import { TIPOS_DOCUMENTO } from "@/data/catalogos";
import { borrarDocumento, guardarDocumento } from "@/lib/acciones";
import { dataUrlABlob, dataUrlATexto, descargar, formatoTamano } from "@/lib/archivos";
import { formatoMomento } from "@/lib/fechas";
import type { Documento, TipoDocumento } from "@/types";

export const separarEtiquetas = (s: string) =>
  [...new Set(s.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, 8);

function Contenido({ doc }: { doc: Documento }) {
  // El PDF se muestra mediante una URL temporal que se libera al cerrar.
  const montarPdf = useCallback(
    (marco: HTMLIFrameElement | null) => {
      if (!marco) return;
      const url = URL.createObjectURL(dataUrlABlob(doc.dataUrl, "application/pdf"));
      marco.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [doc.dataUrl],
  );
  if (doc.mime.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- imagen local en data URL, sin optimización posible
    return <img src={doc.dataUrl} alt={`Vista previa de ${doc.nombre}`} className="max-h-[45dvh] w-full rounded-lg border bg-card object-contain" />;
  }
  if (doc.mime === "application/pdf") {
    return (
      <>
        <iframe ref={montarPdf} title={`Vista previa de ${doc.nombre}`} className="h-[45dvh] w-full rounded-lg border bg-card" />
        <p className="text-sm text-muted-foreground">Si el móvil no muestra el PDF, usa «Descargar».</p>
      </>
    );
  }
  return <pre className="max-h-[45dvh] overflow-auto rounded-lg border bg-card p-3 text-sm break-words whitespace-pre-wrap">{dataUrlATexto(doc.dataUrl)}</pre>;
}

export function VistaDocumento({ doc, onCerrar }: { doc: Documento; onCerrar: () => void }) {
  const { ejecutar } = useSesion();
  const [nombre, setNombre] = useState(doc.nombre);
  const [tipo, setTipo] = useState<TipoDocumento>(doc.tipo);
  const [etiquetas, setEtiquetas] = useState(doc.etiquetas.join(", "));
  const cambiado = nombre !== doc.nombre || tipo !== doc.tipo || etiquetas !== doc.etiquetas.join(", ");

  function guardar(e: FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim() || doc.nombre;
    setNombre(limpio);
    const nuevas = separarEtiquetas(etiquetas);
    setEtiquetas(nuevas.join(", "));
    void ejecutar((d) => guardarDocumento(d, { ...doc, nombre: limpio, tipo, etiquetas: nuevas }), "Cambios guardados");
  }

  return (
    <Modal titulo={doc.nombre} descripcion={`${TIPOS_DOCUMENTO[doc.tipo]} · ${formatoTamano(doc.tamano)} · ${formatoMomento(doc.creadoEn)}`} onCerrar={onCerrar}>
      <Contenido doc={doc} />
      <div className="grid grid-cols-2 gap-3">
        <Button asChild><Link href={`/gestiones?tab=solicitudes&nueva=1&tipo=administrativa&doc=${doc.id}`}><Send aria-hidden /> En solicitud</Link></Button>
        <Button asChild><Link href={`/perfil?tab=comunicaciones&nueva=1&doc=${doc.id}`}><Mail aria-hidden /> En correo</Link></Button>
        <Button asChild variant="outline"><Link href={`/gestiones?tab=comisiones&nueva=1&doc=${doc.id}`}>En comisión</Link></Button>
        <Button variant="outline" onClick={() => descargar(doc.nombre, dataUrlABlob(doc.dataUrl, doc.mime))}><Download aria-hidden /> Descargar</Button>
      </div>
      <details className="rounded-xl border px-3 pb-1">
        <summary className="font-semibold">Clasificar y renombrar</summary>
        <form onSubmit={guardar} className="mt-3 grid gap-3">
          <Campo id="d-nombre" etiqueta="Nombre"><Input id="d-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
          <Campo id="d-tipo" etiqueta="Tipo">
            <NativeSelect id="d-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>
              {Object.entries(TIPOS_DOCUMENTO).map(([id, t]) => <NativeSelectOption key={id} value={id}>{t}</NativeSelectOption>)}
            </NativeSelect>
          </Campo>
          <Campo id="d-etiquetas" etiqueta="Etiquetas" ayuda="Separadas por comas"><Input id="d-etiquetas" value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} /></Campo>
          <Button type="submit" disabled={!cambiado}><Save aria-hidden /> Guardar cambios</Button>
        </form>
      </details>
      <BotonConfirmar
        confirmar="Pulsa otra vez para eliminar"
        onConfirmar={async () => {
          if (await ejecutar((d) => borrarDocumento(d, doc.id), "Documento eliminado")) onCerrar();
        }}
      >
        <Trash2 aria-hidden /> Eliminar
      </BotonConfirmar>
    </Modal>
  );
}
