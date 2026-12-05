"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { Check, Download, Mail, Plane, Plus, Save, Send, Trash2 } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BotonConfirmar, Campo, Modal } from "@/components/comunes/basicos";
import { Opciones } from "@/components/comunes/pasos";
import { TIPOS_DOCUMENTO } from "@/data/catalogos";
import { borrarDocumento, guardarDocumento, vincularDocumento } from "@/lib/acciones";
import { dataUrlABlob, dataUrlATexto, descargarDocumento, formatoTamano } from "@/lib/archivos";
import { formatoMomento, formatoRango } from "@/lib/fechas";
import type { Documento, TipoDocumento } from "@/types";

const CLASES: TipoDocumento[] = ["justificante", "comision", "solicitud", "otro", "parte"];
const SUGERIDAS = ["cita", "tren", "hotel", "comida", "ticket"];

export const separarEtiquetas = (s: string) =>
  [...new Set(s.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, 8);

export function Contenido({ doc }: { doc: Documento }) {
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

/** Elegir en qué comisión se usa el documento. */
function ElegirViaje({ doc, onCerrar, onNuevo }: { doc: Documento; onCerrar: () => void; onNuevo: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const viajes = datos.comisiones.filter((c) => c.userId === usuario.id && c.estado !== "aprobada" && c.estado !== "rechazada");
  return (
    <Modal titulo="¿En qué comisión?" onCerrar={onCerrar}>
      <ul className="grid gap-3">
        {viajes.map((c) => {
          const ya = c.adjuntos.includes(doc.id);
          return (
            <li key={c.id}>
              <Button
                variant="outline"
                disabled={ya}
                className="h-auto min-h-16 w-full justify-start py-3 text-left whitespace-normal"
                onClick={async () => {
                  const ok = await ejecutar((d) => vincularDocumento(d, c.id, doc.id), {
                    titulo: "Añadido a la comisión",
                    detalle: `Va en la comisión a «${c.destino || "destino sin indicar"}».`,
                    accion: { texto: "Ver la comisión", href: `/gestiones?tab=comisiones&ver=${c.id}` },
                  });
                  if (ok) onCerrar();
                }}
              >
                <Plane aria-hidden />
                <span className="min-w-0">
                  <span className="block font-bold">{c.destino || "Comisión sin destino"}</span>
                  <span className="block text-sm">{ya ? "Ya está añadido" : formatoRango(c.fechaInicio, c.fechaFin)}</span>
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
      <Button size="lg" onClick={onNuevo}><Plus aria-hidden /> Crear una comisión nueva</Button>
    </Modal>
  );
}

export function VistaDocumento({ doc, onCerrar }: { doc: Documento; onCerrar: () => void }) {
  const { ejecutar } = useSesion();
  const router = useRouter();
  const [nombre, setNombre] = useState(doc.nombre);
  const [tipo, setTipo] = useState<TipoDocumento>(doc.tipo);
  const [etiquetas, setEtiquetas] = useState(doc.etiquetas.join(", "));
  const [guardado, setGuardado] = useState(false);
  const [viaje, setViaje] = useState(false);
  const puestas = separarEtiquetas(etiquetas);
  const cambiado = nombre !== doc.nombre || tipo !== doc.tipo || etiquetas !== doc.etiquetas.join(", ");

  async function guardar(clase: TipoDocumento = tipo): Promise<boolean> {
    const limpio = nombre.trim() || doc.nombre;
    const nuevas = separarEtiquetas(etiquetas);
    const ok = await ejecutar((d) => guardarDocumento(d, { ...doc, nombre: limpio, tipo: clase, etiquetas: nuevas }), {
      titulo: "Cambios guardados",
      detalle: `Clasificado como «${TIPOS_DOCUMENTO[clase]}».`,
    });
    if (ok) {
      setNombre(limpio);
      setTipo(clase);
      setEtiquetas(nuevas.join(", "));
      setGuardado(true);
    }
    return ok;
  }

  /** Antes de saltar a otra pantalla se guardan los cambios, para no perderlos. */
  async function irA(ruta: string, clase: TipoDocumento = tipo) {
    if ((cambiado || clase !== doc.tipo) && !(await guardar(clase))) return;
    router.push(ruta);
  }

  const alternar = (e: string) => {
    setGuardado(false);
    setEtiquetas((puestas.includes(e) ? puestas.filter((x) => x !== e) : [...puestas, e]).join(", "));
  };

  return (
    <Modal titulo={doc.nombre} descripcion={`${TIPOS_DOCUMENTO[doc.tipo]} · ${formatoTamano(doc.tamano)} · ${formatoMomento(doc.creadoEn)}`} onCerrar={onCerrar} sinGuardar={cambiado} onGuardar={() => guardar()}>
      <Contenido doc={doc} />
      <Button variant="outline" onClick={() => descargarDocumento(doc)}><Download aria-hidden /> Descargar</Button>

      <form
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void guardar();
        }}
        className="grid grid-cols-[minmax(0,1fr)] gap-4 border-t pt-4"
      >
        <Opciones
          id="d-tipo"
          etiqueta="¿Qué es este documento?"
          valor={tipo}
          onElegir={(t) => { setGuardado(false); setTipo(t); }}
          opciones={(CLASES.includes(doc.tipo) ? CLASES : [...CLASES, doc.tipo]).map((id) => ({ id, texto: TIPOS_DOCUMENTO[id] }))}
        />
        <Campo id="d-nombre" etiqueta="Nombre">
          <Input id="d-nombre" value={nombre} onChange={(e) => { setGuardado(false); setNombre(e.target.value); }} />
        </Campo>
        <Campo id="d-etiquetas" etiqueta="Palabras para encontrarlo (opcional)">
          <div className="flex flex-wrap gap-2">
            {SUGERIDAS.map((e) => (
              <Button key={e} type="button" variant={puestas.includes(e) ? "default" : "outline"} aria-pressed={puestas.includes(e)} className="rounded-full" onClick={() => alternar(e)}>
                {puestas.includes(e) && <Check aria-hidden />} {e}
              </Button>
            ))}
          </div>
          <Input id="d-etiquetas" placeholder="Otras, separadas por comas" value={etiquetas} onChange={(e) => { setGuardado(false); setEtiquetas(e.target.value); }} />
        </Campo>
        <Button type="submit" size="lg" className={guardado && !cambiado ? "bg-exito hover:bg-exito/90" : ""}>
          {guardado && !cambiado ? <><Check aria-hidden /> Cambios guardados</> : <><Save aria-hidden /> Guardar cambios</>}
        </Button>
        {cambiado && <p role="status" className="text-center font-semibold text-aviso">Todavía no has guardado los cambios.</p>}
      </form>

      <section className="grid gap-3 border-t pt-4" aria-labelledby="d-usar">
        <h3 id="d-usar" className="font-bold">Usarlo en…</h3>
        <Button variant="outline" onClick={() => setViaje(true)}><Plane aria-hidden /> Comisión y dietas</Button>
        <Button variant="outline" onClick={() => irA(`/gestiones?tab=solicitudes&nueva=1&tipo=administrativa&doc=${doc.id}`)}><Send aria-hidden /> Permiso o solicitud</Button>
        <Button variant="outline" onClick={() => irA(`/perfil?tab=comunicaciones&nueva=1&doc=${doc.id}`)}><Mail aria-hidden /> Un mensaje</Button>
      </section>

      <div className="grid border-t pt-4">
        <BotonConfirmar
          pregunta={`¿Eliminar «${doc.nombre}»?`}
          detalle="Se borrará de este móvil y no se puede recuperar."
          si="Sí, eliminar"
          onConfirmar={async () => {
            if (await ejecutar((d) => borrarDocumento(d, doc.id), "Documento eliminado")) onCerrar();
          }}
        >
          <Trash2 aria-hidden /> Eliminar documento
        </BotonConfirmar>
      </div>
      {viaje && <ElegirViaje doc={doc} onCerrar={() => setViaje(false)} onNuevo={() => irA(`/gestiones?tab=comisiones&nueva=1&doc=${doc.id}`, "comision")} />}
    </Modal>
  );
}
