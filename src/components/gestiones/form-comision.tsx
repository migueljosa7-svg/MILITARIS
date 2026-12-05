"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Car, Plane, Send, Sparkles, TrainFront, Truck } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Campo, conError, Modal } from "@/components/comunes/basicos";
import { CampoImporte } from "@/components/comunes/importe";
import { CabeceraPaso, Opciones } from "@/components/comunes/pasos";
import { SelectorAdjuntos } from "@/components/comunes/adjuntos";
import { useRescate } from "@/components/comunes/hooks";
import { TRANSPORTES } from "@/data/catalogos";
import { nombreCompleto, nombreDe } from "@/data/usuarios";
import { guardarTramite } from "@/lib/acciones";
import { aISODia, formatoRango, sumarDias } from "@/lib/fechas";
import { enviado, GUARDADO_PARA_LUEGO, RESCATADO } from "@/lib/mensajes";
import { NOMBRES_CAMPOS, validarComision } from "@/lib/validacion";
import type { Comision, ErroresCampos, Transporte } from "@/types";
import { DesgloseComision } from "./resumen-tramite";

type Paso = 1 | 2 | 3;

const PASO_DE: Record<string, Paso> = {
  objeto: 1, destino: 1, fechaInicio: 1, fechaFin: 1,
  transporte: 2, kilometros: 2, otrosGastos: 2,
};

const TITULOS: Record<Paso, string> = { 1: "adónde y cuándo", 2: "cómo viajas", 3: "revisa y envía" };

const ICONOS: Record<Transporte, typeof Car> = { "vehiculo-oficial": Truck, "vehiculo-propio": Car, tren: TrainFront, avion: Plane };

const primerPaso = (e: ErroresCampos): Paso => (Object.keys(e).length ? (Math.min(...Object.keys(e).map((c) => PASO_DE[c] ?? 3)) as Paso) : 3);

export function FormComision({ inicial, revisar, onCerrar }: { inicial: Comision; revisar: boolean; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const existe = datos.comisiones.some((x) => x.id === inicial.id);
  const [c, setC] = useState(inicial);
  const [paso, setPaso] = useState<Paso>(() => (existe ? primerPaso(validarComision(inicial)) : 1));
  const [comprobado, setComprobado] = useState<number>(revisar ? 3 : 0);
  const [guardando, setGuardando] = useState(false);
  const todos = validarComision(c);
  const errores: ErroresCampos = Object.fromEntries(Object.entries(todos).filter(([k]) => (PASO_DE[k] ?? 3) <= comprobado));
  const enPantalla = Object.keys(errores).filter((k) => PASO_DE[k] === paso);
  const cambiar = (x: Partial<Comision>) => setC((a) => ({ ...a, ...x }));
  const [inicialJson] = useState(() => JSON.stringify(inicial));
  const sinGuardar = JSON.stringify(c) !== inicialJson;
  const enfocar = (campo: string) => setTimeout(() => document.getElementById(`k-${campo}`)?.focus(), 0);

  function rellenarEjemplo() {
    setC((a) => ({
      ...a,
      objeto: a.objeto.trim() || "Asistencia a curso ficticio",
      destino: a.destino.trim() || "Puerto Ejemplo (inventado)",
      fechaInicio: a.fechaInicio || aISODia(sumarDias(new Date(), 7)),
      fechaFin: a.fechaFin || aISODia(sumarDias(new Date(), 8)),
      transporte: a.transporte || "tren",
      alojamiento: true,
    }));
  }

  function continuar() {
    setComprobado((x) => Math.max(x, paso));
    const fallo = Object.keys(todos).find((k) => PASO_DE[k] === paso);
    if (fallo) return enfocar(fallo);
    setPaso((paso + 1) as Paso);
  }

  const cierreVoluntario = useRescate(sinGuardar, () => {
    void ejecutar((d) => guardarTramite(d, usuario, "comision", c, false), RESCATADO);
  });
  const cerrar = () => {
    cierreVoluntario();
    onCerrar();
  };

  async function guardar(enviar: boolean): Promise<boolean> {
    if (enviar) {
      setComprobado(3);
      const fallo = Object.keys(todos)[0];
      if (fallo) {
        setPaso(primerPaso(todos));
        enfocar(fallo);
        return false;
      }
    }
    setGuardando(true);
    cierreVoluntario();
    const ok = await ejecutar((d) => guardarTramite(d, usuario, "comision", c, enviar), enviar ? enviado("comision", !!c.responsableId) : GUARDADO_PARA_LUEGO);
    setGuardando(false);
    if (ok) onCerrar();
    else cierreVoluntario(false);
    return ok;
  }

  return (
    <Modal titulo={existe ? "Terminar tu comisión" : "Nueva comisión y dietas"} onCerrar={cerrar} protegido sinGuardar={sinGuardar} onGuardar={() => guardar(false)}>
      <form noValidate className="grid grid-cols-[minmax(0,1fr)] gap-5" onSubmit={(e: FormEvent) => { e.preventDefault(); if (paso < 3) continuar(); else void guardar(true); }}>
        <CabeceraPaso paso={paso} total={3} titulo={TITULOS[paso]} />
        {enPantalla.length > 0 && (
          <p role="alert" className="rounded-lg bg-aviso-fondo p-3 font-semibold text-aviso">
            Falta revisar: {enPantalla.map((f) => NOMBRES_CAMPOS[f] ?? f).join(", ")}.
          </p>
        )}

        {paso === 1 && (
          <>
            <p className="rounded-xl bg-accent p-3">
              Vas como <strong>{usuario.empleo} {nombreCompleto(usuario)}</strong>. Tus datos ya van incluidos.
            </p>
            {!existe && (
              <Button type="button" variant="secondary" onClick={rellenarEjemplo}><Sparkles aria-hidden /> Rellenar un ejemplo</Button>
            )}
            <Campo id="k-destino" etiqueta="¿Adónde vas? (lugar inventado)" error={errores.destino}>
              <Input {...conError("k-destino", errores.destino)} value={c.destino} maxLength={80} onChange={(e) => cambiar({ destino: e.target.value })} />
            </Campo>
            <Campo id="k-objeto" etiqueta="¿Para qué?" error={errores.objeto}>
              <Input {...conError("k-objeto", errores.objeto)} value={c.objeto} maxLength={150} onChange={(e) => cambiar({ objeto: e.target.value })} />
            </Campo>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <Campo id="k-fechaInicio" etiqueta="Día de salida" error={errores.fechaInicio}>
                <Input {...conError("k-fechaInicio", errores.fechaInicio)} type="date" value={c.fechaInicio} onChange={(e) => cambiar({ fechaInicio: e.target.value, ...(c.fechaFin ? {} : { fechaFin: e.target.value }) })} />
              </Campo>
              <Campo id="k-fechaFin" etiqueta="Día de vuelta" error={errores.fechaFin}>
                <Input {...conError("k-fechaFin", errores.fechaFin)} type="date" min={c.fechaInicio || undefined} value={c.fechaFin} onChange={(e) => cambiar({ fechaFin: e.target.value })} />
              </Campo>
            </div>
          </>
        )}

        {paso === 2 && (
          <>
            <Opciones
              id="k-transporte"
              etiqueta="¿Cómo vas?"
              error={errores.transporte}
              valor={c.transporte}
              onElegir={(t) => cambiar({ transporte: t })}
              opciones={(Object.keys(TRANSPORTES) as Transporte[]).map((id) => {
                const Icono = ICONOS[id];
                return { id, texto: TRANSPORTES[id], icono: <Icono aria-hidden /> };
              })}
            />
            {c.transporte === "vehiculo-propio" && (
              <Campo id="k-kilometros" etiqueta="Kilómetros (ida y vuelta)" error={errores.kilometros}>
                <CampoImporte id="k-kilometros" error={errores.kilometros} valor={c.kilometros} onValor={(n) => cambiar({ kilometros: n })} />
              </Campo>
            )}
            <label className="flex min-h-14 items-center justify-between gap-3 rounded-xl border px-3">Necesito dormir fuera<Switch checked={c.alojamiento} onCheckedChange={(v) => cambiar({ alojamiento: v })} /></label>
            <label className="flex min-h-14 items-center justify-between gap-3 rounded-xl border px-3">Pido dietas de comida<Switch checked={c.manutencion} onCheckedChange={(v) => cambiar({ manutencion: v })} /></label>
            <Campo id="k-otrosGastos" etiqueta="Otros gastos en euros (si los hay)" error={errores.otrosGastos}>
              <CampoImporte id="k-otrosGastos" error={errores.otrosGastos} valor={c.otrosGastos} onValor={(n) => cambiar({ otrosGastos: n })} />
            </Campo>
          </>
        )}

        {paso === 3 && (
          <>
            <p className="rounded-xl bg-secondary p-3">
              <strong>{c.destino || "Sin destino"}</strong> · {formatoRango(c.fechaInicio, c.fechaFin)}<br />
              {c.transporte ? TRANSPORTES[c.transporte] : "Sin transporte"}
              {c.responsableId && <><br />Se enviará a <strong>{nombreDe(c.responsableId)}</strong>.</>}
            </p>
            <DesgloseComision comision={c} />
            <SelectorAdjuntos tipo="comision" seleccion={c.adjuntos} onCambiar={(f) => setC((a) => ({ ...a, adjuntos: f(a.adjuntos) }))} />
            {c.adjuntos.length === 0 && <p className="text-aviso">Puedes enviarlo ya o añadir antes los tickets.</p>}
            <details className="rounded-xl border px-3">
              <summary className="font-semibold">Añadir una nota (opcional)</summary>
              <Textarea aria-label="Nota" maxLength={2000} className="mb-3" value={c.observaciones} onChange={(e) => cambiar({ observaciones: e.target.value })} />
            </details>
          </>
        )}

        <div className="grid gap-3">
          {paso < 3 ? (
            <Button key="continuar" type="submit" size="lg">Continuar <ArrowRight aria-hidden /></Button>
          ) : (
            <Button key="enviar" type="submit" size="lg" disabled={guardando}><Send aria-hidden /> Enviar comisión</Button>
          )}
          <Button type="button" variant="outline" disabled={guardando} onClick={() => guardar(false)}>Guardar para luego</Button>
          {paso > 1 && <Button type="button" variant="ghost" onClick={() => setPaso((paso - 1) as Paso)}><ArrowLeft aria-hidden /> Paso anterior</Button>}
        </div>
      </form>
    </Modal>
  );
}
