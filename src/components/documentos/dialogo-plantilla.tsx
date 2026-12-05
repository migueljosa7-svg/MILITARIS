"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Mail, Save, Send } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, conError, Modal } from "@/components/comunes/basicos";
import { componerDocumento, type Plantilla } from "@/data/plantillas";
import { guardarDocumento } from "@/lib/acciones";
import { textoADataUrl } from "@/lib/archivos";
import { aISODia } from "@/lib/fechas";
import { nuevoId } from "@/lib/ids";

export function DialogoPlantilla({ plantilla, onCerrar }: { plantilla: Plantilla; onCerrar: () => void }) {
  const { usuario, ejecutar } = useSesion();
  const router = useRouter();
  const [asunto, setAsunto] = useState(plantilla.asunto);
  const [cuerpo, setCuerpo] = useState(plantilla.cuerpo);
  const [intentado, setIntentado] = useState(false);
  const guardando = useRef(false);
  const huecos = cuerpo.match(/\[[^\]\n]*\]/g) ?? [];
  const errorAsunto = intentado && asunto.trim().length < 3 ? "Escribe un asunto." : undefined;
  const errorCuerpo = intentado && cuerpo.trim().length < 10 ? "Escribe el contenido." : undefined;

  async function guardar(destino?: "solicitud" | "correo") {
    setIntentado(true);
    if (asunto.trim().length < 3 || cuerpo.trim().length < 10 || guardando.current) return;
    guardando.current = true;
    const texto = componerDocumento(usuario, asunto.trim(), cuerpo.trim());
    const id = nuevoId("d");
    const ok = await ejecutar(
      (d) =>
        guardarDocumento(d, {
          id,
          userId: usuario.id,
          nombre: `${asunto.trim()} ${aISODia(new Date())}.txt`,
          tipo: plantilla.tipoDocumento,
          etiquetas: ["plantilla", plantilla.nombre.toLowerCase()],
          mime: "text/plain",
          tamano: new TextEncoder().encode(texto).length,
          dataUrl: textoADataUrl(texto),
          origen: "plantilla",
          creadoEn: new Date().toISOString(),
        }),
      { titulo: "Documento creado", detalle: "Está en «Mis documentos», listo para adjuntarlo." },
    );
    guardando.current = false;
    if (!ok) return;
    onCerrar();
    if (destino === "solicitud") router.push(`/gestiones?tab=solicitudes&nueva=1&plantilla=${plantilla.id}&doc=${id}`);
    if (destino === "correo") router.push(`/perfil?tab=comunicaciones&nueva=1&doc=${id}`);
  }

  return (
    <Modal titulo={plantilla.nombre} descripcion="Tus datos de perfil ya van incluidos." onCerrar={onCerrar} protegido sinGuardar={asunto !== plantilla.asunto || cuerpo !== plantilla.cuerpo}>
      <Campo id="p-asunto" etiqueta="Asunto" error={errorAsunto}>
        <Input {...conError("p-asunto", errorAsunto)} value={asunto} maxLength={100} onChange={(e) => setAsunto(e.target.value)} />
      </Campo>
      <Campo id="p-cuerpo" etiqueta="Texto" error={errorCuerpo} ayuda="Sustituye lo que está [entre corchetes].">
        <Textarea {...conError("p-cuerpo", errorCuerpo)} className="min-h-36" maxLength={8000} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} />
      </Campo>
      {huecos.length > 0 && <p className="rounded-lg bg-aviso-fondo p-3 text-sm text-aviso">Huecos por rellenar: {huecos.join(", ")}</p>}
      <details className="rounded-lg border p-3">
        <summary className="font-medium">Ver cómo queda</summary>
        <pre className="mt-2 text-sm break-words whitespace-pre-wrap">{componerDocumento(usuario, asunto, cuerpo)}</pre>
      </details>
      <div className="grid gap-2">
        <Button size="lg" onClick={() => guardar()}><Save aria-hidden /> Guardar en Documentos</Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => guardar("solicitud")}><Send aria-hidden /> A solicitud</Button>
          <Button variant="outline" onClick={() => guardar("correo")}><Mail aria-hidden /> A correo</Button>
        </div>
      </div>
    </Modal>
  );
}
