"use client";

import { useId, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { buscarUsuario } from "@/data/usuarios";
import { resuelto } from "@/lib/mensajes";
import { resolverTramite, type ClaseTramite, type Decision } from "@/lib/acciones";
import { cn } from "@/lib/utils";

/** Botones de aprobación simulada, usados por el panel del responsable y la demo individual. */
export function Resolver({ clase, id, actorId }: { clase: ClaseTramite; id: string; actorId: string }) {
  const { datos, ejecutar } = useSesion();
  const [comentario, setComentario] = useState("");
  const [falta, setFalta] = useState(false);
  const campo = useId();

  function resolver(decision: Decision) {
    if (decision !== "aprobada" && !comentario.trim()) {
      setFalta(true);
      document.getElementById(campo)?.focus();
      return;
    }
    const tramite = (clase === "solicitud" ? datos.solicitudes : datos.comisiones).find((t) => t.id === id);
    const quien = buscarUsuario(tramite?.userId)?.nombre ?? "La persona solicitante";
    void ejecutar((d) => resolverTramite(d, actorId, clase, id, decision, comentario), resuelto(decision, quien));
  }

  return (
    <div className="grid gap-2">
      <label htmlFor={campo} className="text-sm font-medium">Comentario (obligatorio para devolver o rechazar)</label>
      <Textarea
        id={campo}
        value={comentario}
        aria-invalid={falta && !comentario.trim() ? true : undefined}
        onChange={(e) => setComentario(e.target.value)}
        className={cn("bg-card")}
      />
      {falta && !comentario.trim() && <p role="alert" className="text-sm font-medium text-destructive">Escribe el motivo antes de continuar.</p>}
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
        <Button className="bg-exito hover:bg-exito/90" onClick={() => resolver("aprobada")}><Check aria-hidden /> Aprobar</Button>
        <Button variant="outline" onClick={() => resolver("devuelta")}><RotateCcw aria-hidden /> Devolver</Button>
        <Button variant="destructive" onClick={() => resolver("rechazada")}><X aria-hidden /> Rechazar</Button>
      </div>
    </div>
  );
}
