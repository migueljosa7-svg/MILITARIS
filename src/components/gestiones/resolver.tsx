"use client";

import { useId, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Pregunta } from "@/components/comunes/basicos";
import { buscarUsuario } from "@/data/usuarios";
import { resolverTramite, type ClaseTramite, type Decision } from "@/lib/acciones";
import { resuelto } from "@/lib/mensajes";

const MOTIVOS = ["Falta el justificante", "Revisa las fechas", "Faltan datos", "No es posible en esas fechas"];

/** Botones de aprobación simulada, usados por el panel del responsable y la demo individual. */
export function Resolver({ clase, id, actorId }: { clase: ClaseTramite; id: string; actorId: string }) {
  const { datos, ejecutar } = useSesion();
  const [comentario, setComentario] = useState("");
  const [falta, setFalta] = useState(false);
  const [confirmar, setConfirmar] = useState<"aprobada" | "rechazada" | null>(null);
  const campo = useId();
  const tramite = (clase === "solicitud" ? datos.solicitudes : datos.comisiones).find((t) => t.id === id);
  const quien = buscarUsuario(tramite?.userId)?.nombre ?? "la persona solicitante";
  const sinMotivo = falta && !comentario.trim();

  const aplicar = (decision: Decision) => void ejecutar((d) => resolverTramite(d, actorId, clase, id, decision, comentario), resuelto(decision, quien));

  function elegir(decision: Decision) {
    if (decision !== "aprobada" && !comentario.trim()) {
      setFalta(true);
      document.getElementById(campo)?.focus();
      return;
    }
    // Aprobar y rechazar no tienen vuelta atrás; devolver sí (se puede reenviar).
    if (decision === "devuelta") aplicar(decision);
    else setConfirmar(decision);
  }

  return (
    <div className="grid gap-3">
      <label htmlFor={campo} className="font-medium">Comentario (necesario para devolver o rechazar)</label>
      <div className="flex flex-wrap gap-2">
        {MOTIVOS.map((m) => (
          <Button key={m} type="button" variant={comentario === m ? "default" : "outline"} aria-pressed={comentario === m} className="h-auto min-h-12 rounded-full py-2 whitespace-normal" onClick={() => setComentario(comentario === m ? "" : m)}>
            {m}
          </Button>
        ))}
      </div>
      <Textarea id={campo} className="bg-card" value={comentario} aria-invalid={sinMotivo || undefined} onChange={(e) => setComentario(e.target.value)} />
      {sinMotivo && <p role="alert" className="font-medium text-destructive">Escribe o toca un motivo antes de continuar.</p>}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
        <Button className="bg-exito hover:bg-exito/90" onClick={() => elegir("aprobada")}><Check aria-hidden /> Aprobar</Button>
        <Button variant="outline" onClick={() => elegir("devuelta")}><RotateCcw aria-hidden /> Devolver</Button>
        <Button variant="destructive" onClick={() => elegir("rechazada")}><X aria-hidden /> Rechazar</Button>
      </div>
      {confirmar && (
        <Pregunta
          titulo={confirmar === "aprobada" ? `¿Aprobar la petición de ${quien}?` : `¿Rechazar la petición de ${quien}?`}
          detalle="Se le avisará y no se puede deshacer."
          onCerrar={() => setConfirmar(null)}
        >
          <Button
            size="lg"
            variant={confirmar === "aprobada" ? "default" : "destructive"}
            onClick={() => {
              setConfirmar(null);
              aplicar(confirmar);
            }}
          >
            {confirmar === "aprobada" ? "Sí, aprobar" : "Sí, rechazar"}
          </Button>
          <Button size="lg" variant="outline" onClick={() => setConfirmar(null)}>No, volver</Button>
        </Pregunta>
      )}
    </div>
  );
}
