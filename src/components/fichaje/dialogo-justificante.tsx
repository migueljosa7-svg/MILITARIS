"use client";

import { useState } from "react";
import { Download, FolderPlus, Printer } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Modal, Pestanas } from "@/components/comunes/basicos";
import { guardarDocumento } from "@/lib/acciones";
import { descargar, textoADataUrl } from "@/lib/archivos";
import { desdeISODia } from "@/lib/fechas";
import type { Periodo } from "@/lib/fichaje";
import { nuevoId } from "@/lib/ids";
import { AVISO_JUSTIFICANTE, crearJustificante, documentoHTML, imprimirJustificante, textoJustificante } from "@/lib/justificante";

export function DialogoJustificante({ fecha, periodoInicial, onCerrar }: { fecha: string; periodoInicial: Periodo; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial);
  const j = crearJustificante(usuario, datos.jornadas, periodo, desdeISODia(fecha));
  const archivo = `justificante-${periodo}-${fecha}`;

  function guardar() {
    const texto = textoJustificante(j);
    void ejecutar(
      (d) =>
        guardarDocumento(d, {
          id: nuevoId("d"),
          userId: usuario.id,
          nombre: `${archivo}.txt`,
          tipo: "justificante",
          etiquetas: ["fichaje"],
          mime: "text/plain",
          tamano: new TextEncoder().encode(texto).length,
          dataUrl: textoADataUrl(texto),
          origen: "fichaje",
          creadoEn: new Date().toISOString(),
        }),
      { titulo: "Justificante guardado", detalle: "Lo tienes en Documentos.", accion: { texto: "Ver documentos", href: "/documentos" } },
    );
  }

  return (
    <Modal titulo={j.titulo} descripcion={j.periodo} onCerrar={onCerrar}>
      <Pestanas
        etiqueta="Periodo del justificante"
        activa={periodo}
        onCambiar={setPeriodo}
        opciones={[
          { id: "dia", texto: "Día" },
          { id: "semana", texto: "Semana" },
          { id: "mes", texto: "Mes" },
        ]}
      />
      <div className="rounded-xl border bg-card p-3 text-sm" data-testid="justificante">
        <p className="mb-2 rounded-lg bg-aviso-fondo p-2 font-semibold text-aviso">{AVISO_JUSTIFICANTE}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3">
          {j.persona.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 divide-y border-y">
          {j.filas.length === 0 && <li className="py-2">Sin fichajes en el periodo.</li>}
          {j.filas.map((f, i) => (
            <li key={i} className="py-2">
              <p className="flex justify-between gap-2 font-semibold">
                <span>{f.dia}</span>
                <span>{f.trabajado}</span>
              </p>
              <p className="text-muted-foreground">{f.marcas}</p>
              {f.notas && <p className="text-aviso">{f.notas}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-2 flex justify-between text-base font-bold">
          <span>Total</span>
          <span>{j.total}</span>
        </p>
      </div>
      <div className="grid gap-2">
        <Button size="lg" onClick={() => imprimirJustificante(j)}>
          <Printer aria-hidden /> Imprimir / Guardar PDF
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => descargar(`${archivo}.html`, new Blob([documentoHTML(j)], { type: "text/html" }))}>
            <Download aria-hidden /> Descargar
          </Button>
          <Button variant="outline" onClick={guardar}>
            <FolderPlus aria-hidden /> A Documentos
          </Button>
        </div>
      </div>
    </Modal>
  );
}
