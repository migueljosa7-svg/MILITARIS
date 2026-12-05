"use client";

import { useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Campo, conError, Modal } from "@/components/comunes/basicos";
import { SelectorAdjuntos } from "@/components/comunes/adjuntos";
import { TRANSPORTES } from "@/data/catalogos";
import { guardarTramite } from "@/lib/acciones";
import { aISODia, sumarDias } from "@/lib/fechas";
import { NOMBRES_CAMPOS, validarComision } from "@/lib/validacion";
import type { Comision, ErroresCampos, Transporte } from "@/types";
import { DesgloseComision } from "./resumen-tramite";

export function FormComision({ inicial, revisar, onCerrar }: { inicial: Comision; revisar: boolean; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const [c, setC] = useState(inicial);
  const [comprobar, setComprobar] = useState(revisar);
  const [guardando, setGuardando] = useState(false);
  const errores: ErroresCampos = comprobar ? validarComision(c) : {};
  const cambiar = (x: Partial<Comision>) => setC((a) => ({ ...a, ...x }));
  const existe = datos.comisiones.some((x) => x.id === inicial.id);

  function prepararRapido() {
    const inicio = aISODia(sumarDias(new Date(), 7));
    setC((a) => ({
      ...a,
      objeto: a.objeto.trim() || "Asistencia a curso ficticio",
      destino: a.destino.trim() || "Puerto Ejemplo (inventado)",
      fechaInicio: a.fechaInicio || inicio,
      fechaFin: a.fechaFin || aISODia(sumarDias(new Date(), 8)),
      transporte: a.transporte || "tren",
      alojamiento: true,
      observaciones: a.observaciones || `Solicitante: ${usuario.empleo}, ${usuario.unidad}.`,
    }));
  }

  async function guardar(enviar: boolean) {
    if (enviar) {
      setComprobar(true);
      const primero = Object.keys(validarComision(c))[0];
      if (primero) {
        document.getElementById(`k-${primero}`)?.focus();
        return;
      }
    }
    setGuardando(true);
    const ok = await ejecutar((d) => guardarTramite(d, usuario, "comision", c, enviar), enviar ? "Comisión enviada" : "Borrador guardado");
    setGuardando(false);
    if (ok) onCerrar();
  }

  const faltan = Object.keys(errores);
  const numero = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <Modal titulo={existe ? "Editar comisión" : "Nueva comisión y dietas"} onCerrar={onCerrar} protegido>
      <form noValidate className="grid gap-3" onSubmit={(e: FormEvent) => { e.preventDefault(); void guardar(true); }}>
        {faltan.length > 0 && (
          <p role="alert" className="rounded-lg bg-aviso-fondo p-3 font-semibold text-aviso">
            Falta revisar: {faltan.map((f) => NOMBRES_CAMPOS[f] ?? f).join(", ")}.
          </p>
        )}
        <Button type="button" variant="secondary" onClick={prepararRapido}><Sparkles aria-hidden /> Preparar borrador rápido</Button>
        <Campo id="k-objeto" etiqueta="¿Para qué?" error={errores.objeto}>
          <Input {...conError("k-objeto", errores.objeto)} value={c.objeto} maxLength={150} onChange={(e) => cambiar({ objeto: e.target.value })} />
        </Campo>
        <Campo id="k-destino" etiqueta="Destino (inventado)" error={errores.destino}>
          <Input {...conError("k-destino", errores.destino)} value={c.destino} maxLength={80} onChange={(e) => cambiar({ destino: e.target.value })} />
        </Campo>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <Campo id="k-fechaInicio" etiqueta="Salida" error={errores.fechaInicio}>
            <Input {...conError("k-fechaInicio", errores.fechaInicio)} type="date" value={c.fechaInicio} onChange={(e) => cambiar({ fechaInicio: e.target.value, ...(c.fechaFin ? {} : { fechaFin: e.target.value }) })} />
          </Campo>
          <Campo id="k-fechaFin" etiqueta="Regreso" error={errores.fechaFin}>
            <Input {...conError("k-fechaFin", errores.fechaFin)} type="date" min={c.fechaInicio || undefined} value={c.fechaFin} onChange={(e) => cambiar({ fechaFin: e.target.value })} />
          </Campo>
        </div>
        <Campo id="k-transporte" etiqueta="Transporte" error={errores.transporte}>
          <NativeSelect {...conError("k-transporte", errores.transporte)} value={c.transporte} onChange={(e) => cambiar({ transporte: e.target.value as Transporte | "" })}>
            <NativeSelectOption value="">Elige…</NativeSelectOption>
            {Object.entries(TRANSPORTES).map(([id, texto]) => <NativeSelectOption key={id} value={id}>{texto}</NativeSelectOption>)}
          </NativeSelect>
        </Campo>
        {c.transporte === "vehiculo-propio" && (
          <Campo id="k-kilometros" etiqueta="Kilómetros (ida y vuelta)" error={errores.kilometros}>
            <Input {...conError("k-kilometros", errores.kilometros)} type="number" inputMode="numeric" min={0} value={c.kilometros || ""} onChange={(e) => cambiar({ kilometros: numero(e.target.value) })} />
          </Campo>
        )}
        <label className="flex min-h-11 items-center justify-between gap-3">Necesito alojamiento<Switch checked={c.alojamiento} onCheckedChange={(v) => cambiar({ alojamiento: v })} /></label>
        <label className="flex min-h-11 items-center justify-between gap-3">Solicito manutención<Switch checked={c.manutencion} onCheckedChange={(v) => cambiar({ manutencion: v })} /></label>
        <Campo id="k-otrosGastos" etiqueta="Otros gastos (€)" error={errores.otrosGastos}>
          <Input {...conError("k-otrosGastos", errores.otrosGastos)} type="number" inputMode="decimal" min={0} step="0.01" value={c.otrosGastos || ""} onChange={(e) => cambiar({ otrosGastos: numero(e.target.value) })} />
        </Campo>
        <Campo id="k-observaciones" etiqueta="Observaciones (opcional)">
          <Textarea id="k-observaciones" value={c.observaciones} onChange={(e) => cambiar({ observaciones: e.target.value })} />
        </Campo>
        <DesgloseComision comision={c} />
        <SelectorAdjuntos tipo="comision" seleccion={c.adjuntos} onCambiar={(f) => setC((a) => ({ ...a, adjuntos: f(a.adjuntos) }))} />
        {c.adjuntos.length === 0 && <p className="text-sm text-aviso">Todavía no has adjuntado justificantes.</p>}
        <div className="grid gap-2">
          <Button type="submit" size="lg" disabled={guardando}>Enviar comisión</Button>
          <Button type="button" variant="outline" disabled={guardando} onClick={() => guardar(false)}>Guardar borrador</Button>
        </div>
      </form>
    </Modal>
  );
}
