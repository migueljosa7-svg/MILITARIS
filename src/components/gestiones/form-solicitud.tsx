"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarOff, FileText, Send, TreePalm, TriangleAlert } from "lucide-react";
import { useSesion } from "@/components/store/app-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, conError, Modal } from "@/components/comunes/basicos";
import { CabeceraPaso, Opciones } from "@/components/comunes/pasos";
import { SelectorAdjuntos } from "@/components/comunes/adjuntos";
import { CasillaNoche } from "@/components/fichaje/casilla-noche";
import { useRescate } from "@/components/comunes/hooks";
import { UbicacionSolicitud } from "@/components/fichaje/ubicacion";
import { TIPOS_SOLICITUD } from "@/data/catalogos";
import { sugerencia } from "@/data/plantillas";
import { nombreDe } from "@/data/usuarios";
import { guardarTramite } from "@/lib/acciones";
import { aISODia, formatoRango, sumarDias } from "@/lib/fechas";
import { enviado, GUARDADO_PARA_LUEGO, RESCATADO } from "@/lib/mensajes";
import { NOMBRES_CAMPOS, validarSolicitud } from "@/lib/validacion";
import type { ErroresCampos, Solicitud, TipoSolicitud } from "@/types";

const TIPOS: { id: TipoSolicitud; texto: string; icono: React.ReactNode }[] = [
  { id: "permiso", texto: "Un permiso", icono: <CalendarOff aria-hidden /> },
  { id: "vacaciones", texto: "Vacaciones", icono: <TreePalm aria-hidden /> },
  { id: "incidencia", texto: "Una incidencia", icono: <TriangleAlert aria-hidden /> },
  { id: "administrativa", texto: "Otra gestión", icono: <FileText aria-hidden /> },
];

const DE_FECHAS = ["fechaInicio", "fechaFin"];

export function FormSolicitud({ inicial, revisar, onCerrar }: { inicial: Solicitud; revisar: boolean; onCerrar: () => void }) {
  const { datos, usuario, ejecutar } = useSesion();
  const existe = datos.solicitudes.some((x) => x.id === inicial.id);
  // En una solicitud nueva, título y motivo llegan ya escritos desde el perfil.
  const [s, setS] = useState<Solicitud>(() => {
    if (existe) return inicial;
    const texto = sugerencia(inicial.tipo);
    return { ...inicial, titulo: inicial.titulo || texto.titulo, motivo: inicial.motivo || texto.motivo };
  });
  const [escrito, setEscrito] = useState({ titulo: existe || !!inicial.titulo, motivo: existe || !!inicial.motivo });
  const [paso, setPaso] = useState<1 | 2>(() => {
    if (inicial.correccion) return 2;
    if (!existe) return 1;
    return Object.keys(validarSolicitud(inicial, datos)).some((c) => DE_FECHAS.includes(c)) ? 1 : 2;
  });
  const [comprobar, setComprobar] = useState({ 1: revisar, 2: revisar });
  const [guardando, setGuardando] = useState(false);

  const [inicialJson] = useState(() => JSON.stringify(s));
  const sinGuardar = JSON.stringify(s) !== inicialJson;
  const todos = validarSolicitud(s, datos);
  const errores: ErroresCampos = Object.fromEntries(
    Object.entries(todos).filter(([c]) => comprobar[DE_FECHAS.includes(c) ? 1 : 2]),
  );
  const enPantalla = Object.keys(errores).filter((c) => (paso === 1) === DE_FECHAS.includes(c));
  const cambiar = (c: Partial<Solicitud>) => setS((a) => ({ ...a, ...c }));
  const finObligatoria = s.tipo === "vacaciones" || s.tipo === "permiso";
  const conFechas = s.tipo !== "administrativa";

  function elegirTipo(tipo: TipoSolicitud) {
    const texto = sugerencia(tipo);
    cambiar({
      tipo,
      ...(escrito.titulo ? {} : { titulo: texto.titulo }),
      ...(escrito.motivo ? {} : { motivo: texto.motivo }),
      ...(tipo === "administrativa" ? { fechaInicio: "", fechaFin: "" } : {}),
    });
  }

  const ponerInicio = (dia: string) =>
    setS((a) => ({ ...a, fechaInicio: dia, fechaFin: finObligatoria && (!a.fechaFin || a.fechaFin < dia) ? dia : a.fechaFin }));

  const enfocar = (campo: string) => setTimeout(() => document.getElementById(`s-${campo}`)?.focus(), 0);

  function continuar() {
    setComprobar((c) => ({ ...c, 1: true }));
    const fallo = Object.keys(todos).find((c) => DE_FECHAS.includes(c));
    if (fallo) return enfocar(fallo);
    setPaso(2);
  }

  const cierreVoluntario = useRescate(sinGuardar, () => {
    void ejecutar((d) => guardarTramite(d, usuario, "solicitud", s, false), RESCATADO);
  });
  const cerrar = () => {
    cierreVoluntario();
    onCerrar();
  };

  async function guardar(enviar: boolean): Promise<boolean> {
    if (enviar) {
      setComprobar({ 1: true, 2: true });
      const fallo = Object.keys(todos)[0];
      if (fallo) {
        setPaso(DE_FECHAS.includes(fallo) ? 1 : 2);
        enfocar(fallo);
        return false;
      }
    }
    setGuardando(true);
    cierreVoluntario();
    // La corrección conserva sus fechas sincronizadas con el día corregido.
    const final = s.correccion ? { ...s, fechaInicio: s.correccion.fecha, fechaFin: s.correccion.fecha } : s;
    const ok = await ejecutar(
      (d) => guardarTramite(d, usuario, "solicitud", final, enviar),
      enviar ? enviado("solicitud", !!final.responsableId) : GUARDADO_PARA_LUEGO,
    );
    setGuardando(false);
    if (ok) onCerrar();
    else cierreVoluntario(false);
    return ok;
  }

  const destinatario = s.responsableId ? nombreDe(s.responsableId) : null;

  return (
    <Modal titulo={existe ? "Terminar tu solicitud" : "Nueva solicitud"} onCerrar={cerrar} protegido sinGuardar={sinGuardar} onGuardar={() => guardar(false)}>
      <form
        noValidate
        className="grid grid-cols-[minmax(0,1fr)] gap-5"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (paso === 1) continuar();
          else void guardar(true);
        }}
      >
        {!s.correccion && <CabeceraPaso paso={paso} total={2} titulo={paso === 1 ? "elige qué y cuándo" : "revisa y envía"} />}
        {enPantalla.length > 0 && (
          <p role="alert" className="rounded-lg bg-aviso-fondo p-3 font-semibold text-aviso">
            Falta revisar: {enPantalla.map((f) => NOMBRES_CAMPOS[f] ?? f).join(", ")}.
          </p>
        )}

        {paso === 1 ? (
          <>
            <Opciones id="s-tipo" etiqueta="¿Qué necesitas pedir?" opciones={TIPOS} valor={s.tipo} onElegir={elegirTipo} />
            {conFechas ? (
              <div className="grid gap-3">
                <Campo id="s-fechaInicio" etiqueta="¿Desde qué día?" error={errores.fechaInicio}>
                  <div className="grid grid-cols-2 gap-3">
                    <Button type="button" variant="secondary" onClick={() => ponerInicio(aISODia(new Date()))}>Hoy</Button>
                    <Button type="button" variant="secondary" onClick={() => ponerInicio(aISODia(sumarDias(new Date(), 1)))}>Mañana</Button>
                  </div>
                  <Input {...conError("s-fechaInicio", errores.fechaInicio)} type="date" value={s.fechaInicio} onChange={(e) => ponerInicio(e.target.value)} />
                </Campo>
                <Campo id="s-fechaFin" etiqueta={finObligatoria ? "¿Hasta qué día?" : "¿Hasta qué día? (si dura más de uno)"} error={errores.fechaFin}>
                  <Input {...conError("s-fechaFin", errores.fechaFin)} type="date" min={s.fechaInicio || undefined} value={s.fechaFin} onChange={(e) => cambiar({ fechaFin: e.target.value })} />
                </Campo>
              </div>
            ) : (
              <p className="rounded-lg bg-secondary p-3">Esta gestión no necesita fechas. Pulsa «Continuar».</p>
            )}
            <Button type="submit" size="lg">Continuar <ArrowRight aria-hidden /></Button>
          </>
        ) : (
          <>
            {!s.correccion && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary p-3">
                <p><strong>{TIPOS_SOLICITUD[s.tipo]}</strong><br />{s.fechaInicio ? formatoRango(s.fechaInicio, s.fechaFin) : "Sin fechas"}</p>
                <Button type="button" variant="outline" onClick={() => setPaso(1)}>Cambiar</Button>
              </div>
            )}
            <Campo id="s-titulo" etiqueta="Título" error={errores.titulo}>
              <Input {...conError("s-titulo", errores.titulo)} value={s.titulo} maxLength={120} onChange={(e) => { setEscrito((x) => ({ ...x, titulo: true })); cambiar({ titulo: e.target.value }); }} />
            </Campo>
            {s.correccion && (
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
                <CasillaNoche valor={s.correccion} onCambiar={(salidaDiaSiguiente) => cambiar({ correccion: { ...s.correccion!, salidaDiaSiguiente } })} />
              </div>
            )}
            <Campo
              id="s-motivo"
              etiqueta="Cuéntalo en una frase"
              error={errores.motivo}
              ayuda={escrito.motivo ? "No escribas datos reales." : "Ya está escrito por ti. Cámbialo si quieres."}
            >
              <Textarea
                {...conError("s-motivo", errores.motivo)}
                className="min-h-24"
                maxLength={2000}
                placeholder="Por ejemplo: la impresora del despacho no funciona"
                value={s.motivo}
                onChange={(e) => { setEscrito((x) => ({ ...x, motivo: true })); cambiar({ motivo: e.target.value }); }}
              />
            </Campo>
            {(s.tipo === "incidencia" || s.ubicacion) && !s.correccion && (
              <UbicacionSolicitud valor={s.ubicacion} onCambiar={(ubicacion) => setS((a) => ({ ...a, ubicacion }))} />
            )}
            <details className="rounded-xl border px-3" open={s.adjuntos.length > 0}>
              <summary className="font-semibold">Añadir foto o documento (opcional){s.adjuntos.length > 0 && ` · ${s.adjuntos.length}`}</summary>
              <div className="pb-3">
                <SelectorAdjuntos tipo="solicitud" seleccion={s.adjuntos} onCambiar={(f) => setS((a) => ({ ...a, adjuntos: f(a.adjuntos) }))} />
              </div>
            </details>
            <p className="rounded-xl bg-accent p-3">
              {destinatario ? <>Se enviará a <strong>{destinatario}</strong>.</> : "Como mando, podrás simular la respuesta."} Tu empleo y unidad ya van incluidos.
            </p>
            <div className="grid gap-3">
              <Button type="submit" size="lg" disabled={guardando}><Send aria-hidden /> Enviar solicitud</Button>
              <Button type="button" variant="outline" disabled={guardando} onClick={() => guardar(false)}>Guardar para luego</Button>
              {!s.correccion && <Button type="button" variant="ghost" onClick={() => setPaso(1)}><ArrowLeft aria-hidden /> Volver al paso 1</Button>}
            </div>
          </>
        )}
        {paso === 1 && <Button type="button" variant="ghost" disabled={guardando} onClick={() => guardar(false)}>Guardar para luego</Button>}
      </form>
    </Modal>
  );
}
