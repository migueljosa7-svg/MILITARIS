"use client";

import { useState, type FormEvent } from "react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, conError, Modal } from "@/components/comunes/basicos";
import { guardarTramite, nuevaSolicitud } from "@/lib/acciones";
import { aISODia, formatoDia } from "@/lib/fechas";
import { minutosDe } from "@/lib/fichaje";
import { validarSolicitud } from "@/lib/validacion";
import { nombreDe } from "@/data/usuarios";
import type { CorreccionFichaje, ErroresCampos, Jornada, Solicitud } from "@/types";
import { CasillaNoche } from "./casilla-noche";

const MOTIVOS = ["Olvidé fichar la entrada", "Olvidé fichar la salida", "La hora registrada no es correcta", "Fallo del dispositivo"];

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function propuesta(jornadas: Jornada[], userId: string, fecha: string): Omit<CorreccionFichaje, "fecha"> {
  const delDia = jornadas
    .filter((j) => j.userId === userId && j.fecha === fecha && j.marcas.length)
    .sort((a, b) => a.marcas[0].hora.localeCompare(b.marcas[0].hora));
  if (!delDia.length) return { entrada: "", salida: "", pausaMinutos: 0 };
  const ultima = delDia[delDia.length - 1].marcas.at(-1)!;
  return {
    entrada: hhmm(delDia[0].marcas[0].hora),
    salida: ultima.tipo === "salida" ? hhmm(ultima.hora) : "",
    pausaMinutos: Math.round(delDia.reduce((t, j) => t + minutosDe(j, new Date()).pausa, 0)),
  };
}

export function DialogoCorreccion({ fechaInicial, onCerrar }: { fechaInicial: string; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const [fecha, setFecha] = useState(fechaInicial);
  const [horas, setHoras] = useState(() => propuesta(datos.jornadas, usuario.id, fechaInicial));
  const [motivo, setMotivo] = useState("");
  const [errores, setErrores] = useState<ErroresCampos>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const solicitud: Solicitud = nuevaSolicitud(usuario, {
      tipo: "incidencia",
      titulo: `Corrección de fichaje ${formatoDia(fecha)}`,
      motivo,
      fechaInicio: fecha,
      fechaFin: fecha,
      correccion: { fecha, ...horas },
    });
    const fallos = validarSolicitud(solicitud, datos);
    setErrores(fallos);
    if (Object.keys(fallos).length) return;
    setEnviando(true);
    const ok = await ejecutar((d) => guardarTramite(d, usuario, "solicitud", solicitud, true), { titulo: "Corrección enviada", detalle: "Si la aprueban, tu historial se actualizará solo.", accion: { texto: "Ver mis pendientes", href: "/gestiones?tab=bandeja" } });
    setEnviando(false);
    if (ok) onCerrar();
  }

  const err = (c: string) => errores[`correccion.${c}`];
  const habitual = usuario.turno.match(/(\d{2}:\d{2}) a (\d{2}:\d{2})/);

  return (
    <Modal
      titulo="Arreglar un fichaje"
      descripcion={`Si se aprueba, sustituirá los fichajes de ese día. Responde: ${usuario.responsableId ? nombreDe(usuario.responsableId) : "resolución simulada"}.`}
      onCerrar={onCerrar}
      protegido
      sinGuardar={motivo.trim() !== ""}
    >
      <form onSubmit={enviar} noValidate className="grid gap-3">
        <Campo id="c-fecha" etiqueta="Día" error={err("fecha")}>
          <Input
            {...conError("c-fecha", err("fecha"))}
            type="date"
            max={aISODia(new Date())}
            value={fecha}
            onChange={(e) => {
              setFecha(e.target.value);
              setHoras(propuesta(datos.jornadas, usuario.id, e.target.value));
            }}
          />
        </Campo>
        {habitual && (
          <Button
            type="button"
            variant="secondary"
            className="h-auto min-h-12 py-2 whitespace-normal"
            onClick={() => setHoras({ entrada: habitual[1], salida: habitual[2], pausaMinutos: horas.pausaMinutos })}
          >
            Poner mi horario habitual ({habitual[1]} a {habitual[2]})
          </Button>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo id="c-entrada" etiqueta="Entrada" error={err("entrada")}>
            <Input {...conError("c-entrada", err("entrada"))} type="time" value={horas.entrada} onChange={(e) => setHoras({ ...horas, entrada: e.target.value })} />
          </Campo>
          <Campo id="c-salida" etiqueta="Salida" error={err("salida")}>
            <Input {...conError("c-salida", err("salida"))} type="time" value={horas.salida} onChange={(e) => setHoras({ ...horas, salida: e.target.value, salidaDiaSiguiente: false })} />
          </Campo>
          <CasillaNoche valor={horas} onCambiar={(salidaDiaSiguiente) => setHoras({ ...horas, salidaDiaSiguiente })} />
        </div>
        <Campo id="c-pausa" etiqueta="Minutos de pausa" error={err("pausaMinutos")}>
          <Input
            {...conError("c-pausa", err("pausaMinutos"))}
            type="number"
            inputMode="numeric"
            min={0}
            value={horas.pausaMinutos}
            onChange={(e) => setHoras({ ...horas, pausaMinutos: Number(e.target.value) })}
          />
        </Campo>
        <Campo id="c-motivo" etiqueta="¿Qué ha pasado?" error={errores.motivo}>
          <div className="flex flex-wrap gap-2">
            {MOTIVOS.map((m) => (
              <Button key={m} type="button" size="sm" variant={motivo === m ? "default" : "outline"} className="h-auto min-h-12 rounded-full py-2 whitespace-normal" onClick={() => setMotivo(m)}>
                {m}
              </Button>
            ))}
          </div>
          <Textarea {...conError("c-motivo", errores.motivo)} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Toca una opción o escríbelo" />
        </Campo>
        <Button type="submit" size="lg" disabled={enviando}>Enviar corrección</Button>
      </form>
    </Modal>
  );
}
