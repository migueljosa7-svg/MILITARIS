"use client";

import { useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Campo, conError, Modal } from "@/components/comunes/basicos";
import { SelectorAdjuntos } from "@/components/comunes/adjuntos";
import { TIPOS_SOLICITUD } from "@/data/catalogos";
import { sugerencia } from "@/data/plantillas";
import { nombreDe, USUARIOS } from "@/data/usuarios";
import { guardarTramite } from "@/lib/acciones";
import { aISODia, sumarDias } from "@/lib/fechas";
import { NOMBRES_CAMPOS, validarSolicitud } from "@/lib/validacion";
import type { ErroresCampos, Solicitud, TipoSolicitud } from "@/types";

export function FormSolicitud({ inicial, revisar, onCerrar }: { inicial: Solicitud; revisar: boolean; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const [s, setS] = useState(inicial);
  const [comprobar, setComprobar] = useState(revisar);
  const [guardando, setGuardando] = useState(false);
  const errores: ErroresCampos = comprobar ? validarSolicitud(s, datos) : {};
  const cambiar = (c: Partial<Solicitud>) => setS((a) => ({ ...a, ...c }));
  const conFechas = s.tipo !== "administrativa";
  const finObligatoria = s.tipo === "vacaciones" || s.tipo === "permiso";
  const responsables = USUARIOS.filter((u) => u.rol === "mando" && u.id !== usuario.id);

  function autocompletar() {
    const texto = sugerencia(usuario, s.tipo);
    const manana = aISODia(sumarDias(new Date(), s.tipo === "incidencia" ? 0 : 1));
    setS((a) => ({
      ...a,
      titulo: a.titulo.trim() || texto.titulo,
      motivo: a.motivo.trim() || texto.motivo,
      fechaInicio: a.fechaInicio || (conFechas ? manana : ""),
      fechaFin: a.fechaFin || (finObligatoria ? a.fechaInicio || manana : ""),
      responsableId: a.responsableId || usuario.responsableId || "",
    }));
  }

  async function guardar(enviar: boolean) {
    if (enviar) {
      setComprobar(true);
      const fallos = validarSolicitud(s, datos);
      const primero = Object.keys(fallos)[0];
      if (primero) {
        document.getElementById(`s-${primero}`)?.focus();
        return;
      }
    }
    setGuardando(true);
    // La corrección conserva sus fechas sincronizadas con el día corregido.
    const final = s.correccion ? { ...s, fechaInicio: s.correccion.fecha, fechaFin: s.correccion.fecha } : s;
    const ok = await ejecutar(
      (d) => guardarTramite(d, usuario, "solicitud", final, enviar),
      enviar ? "Solicitud enviada: añadida a bandeja, calendario y auditoría" : "Borrador guardado",
    );
    setGuardando(false);
    if (ok) onCerrar();
  }

  const faltan = Object.keys(errores);

  return (
    <Modal titulo={inicial.historial.length || datos.solicitudes.some((x) => x.id === inicial.id) ? "Editar solicitud" : "Nueva solicitud"} onCerrar={onCerrar} protegido>
      <form
        noValidate
        className="grid gap-3"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void guardar(true);
        }}
      >
        {faltan.length > 0 && (
          <div role="alert" className="rounded-lg bg-aviso-fondo p-3 text-aviso">
            <p className="font-semibold">Falta revisar: {faltan.map((f) => NOMBRES_CAMPOS[f] ?? f).join(", ")}.</p>
          </div>
        )}
        {!s.correccion && (
          <Campo id="s-tipo" etiqueta="¿Qué quieres pedir?">
            <NativeSelect id="s-tipo" value={s.tipo} onChange={(e) => cambiar({ tipo: e.target.value as TipoSolicitud })}>
              {Object.entries(TIPOS_SOLICITUD).map(([id, texto]) => <NativeSelectOption key={id} value={id}>{texto}</NativeSelectOption>)}
            </NativeSelect>
          </Campo>
        )}
        <Button type="button" variant="secondary" onClick={autocompletar}>
          <Sparkles aria-hidden /> Rellenar con mis datos
        </Button>
        <Campo id="s-titulo" etiqueta="Título" error={errores.titulo}>
          <Input {...conError("s-titulo", errores.titulo)} value={s.titulo} maxLength={120} onChange={(e) => cambiar({ titulo: e.target.value })} />
        </Campo>
        {s.correccion ? (
          <div className="grid grid-cols-2 gap-3">
            {([
              ["fecha", "Día", "date"],
              ["entrada", "Entrada", "time"],
              ["salida", "Salida", "time"],
              ["pausaMinutos", "Pausa (min)", "number"],
            ] as const).map(([clave, etiqueta, tipo]) => {
              const id = `s-correccion.${clave}`;
              const error = errores[`correccion.${clave}`];
              return (
                <Campo key={clave} id={id} etiqueta={etiqueta} error={error}>
                  <Input
                    {...conError(id, error)}
                    type={tipo}
                    value={s.correccion![clave]}
                    onChange={(e) => cambiar({ correccion: { ...s.correccion!, [clave]: tipo === "number" ? Number(e.target.value) : e.target.value } })}
                  />
                </Campo>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <Campo id="s-fechaInicio" etiqueta={conFechas ? "Desde" : "Desde (opcional)"} error={errores.fechaInicio}>
              <Input
                {...conError("s-fechaInicio", errores.fechaInicio)}
                type="date"
                value={s.fechaInicio}
                onChange={(e) => cambiar({ fechaInicio: e.target.value, ...(finObligatoria && !s.fechaFin ? { fechaFin: e.target.value } : {}) })}
              />
            </Campo>
            <Campo id="s-fechaFin" etiqueta={finObligatoria ? "Hasta" : "Hasta (opcional)"} error={errores.fechaFin}>
              <Input {...conError("s-fechaFin", errores.fechaFin)} type="date" min={s.fechaInicio || undefined} value={s.fechaFin} onChange={(e) => cambiar({ fechaFin: e.target.value })} />
            </Campo>
          </div>
        )}
        <Campo id="s-motivo" etiqueta="Motivo" error={errores.motivo} ayuda="No escribas datos reales.">
          <Textarea {...conError("s-motivo", errores.motivo)} className="min-h-24" value={s.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} />
        </Campo>
        {responsables.length > 0 && (
          <p className="text-sm text-muted-foreground">Responderá: {nombreDe(s.responsableId || responsables[0].id)}</p>
        )}
        <SelectorAdjuntos tipo="solicitud" seleccion={s.adjuntos} onCambiar={(f) => setS((a) => ({ ...a, adjuntos: f(a.adjuntos) }))} />
        <div className="grid gap-2">
          <Button type="submit" size="lg" disabled={guardando}>Enviar solicitud</Button>
          <Button type="button" variant="outline" disabled={guardando} onClick={() => guardar(false)}>Guardar borrador</Button>
        </div>
      </form>
    </Modal>
  );
}
