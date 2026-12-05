/**
 * Lógica de negocio y automatizaciones simuladas.
 * Cada función recibe los datos actuales y devuelve la lista de cambios,
 * que se guardan juntos en una sola transacción.
 */
import type {
  Comision,
  Comunicacion,
  CorreccionFichaje,
  Datos,
  Documento,
  ElementoBandeja,
  EstadoTramite,
  EventoCalendario,
  Jornada,
  Marca,
  Operacion,
  Solicitud,
  TipoMarca,
  Ubicacion,
  UsuarioDemo,
} from "@/types";
import { auditoria, auth } from "./adapters";
import { ESTADOS_TRAMITE, MARCAS, TIPOS_SOLICITUD } from "@/data/catalogos";
import { buscarUsuario, nombreCompleto, nombreDe } from "@/data/usuarios";
import { aISODia, combinar, desdeISODia, formatoDia, formatoDuracion, formatoHora, formatoRango, sumarDias } from "./fechas";
import { estadoDe, jornadaActual, minutosDe, minutosEntre, rangoPeriodo, TRANSICIONES } from "./fichaje";
import { nuevoId } from "./ids";
import { validarComision, validarSolicitud } from "./validacion";

export type ClaseTramite = "solicitud" | "comision";

type NuevoElemento = Omit<ElementoBandeja, "id" | "fecha" | "leido" | "hecho"> &
  Partial<Pick<ElementoBandeja, "leido" | "hecho">>;

function bandeja(datos: Datos, e: NuevoElemento): Operacion {
  // Los avisos siempre son nuevos; el resto se actualiza si ya existe para la misma gestión.
  const previo =
    e.categoria === "notificacion"
      ? undefined
      : datos.bandeja.find((b) => b.userId === e.userId && b.refId === e.refId && b.categoria !== "notificacion");
  return {
    accion: "guardar",
    coleccion: "bandeja",
    item: { leido: false, hecho: false, ...e, id: previo?.id ?? nuevoId("b"), fecha: new Date().toISOString() },
  };
}

function borrarBandejaDe(datos: Datos, refId: string): Operacion[] {
  return datos.bandeja
    .filter((b) => b.refId === refId)
    .map((b) => ({ accion: "borrar", coleccion: "bandeja", id: b.id }));
}

/* ───────── Fichaje ───────── */

export function fichar(datos: Datos, usuario: UsuarioDemo, tipo: TipoMarca) {
  const ahora = new Date();
  const actual = jornadaActual(datos.jornadas, usuario.id, ahora);
  if (!TRANSICIONES[estadoDe(actual)].includes(tipo)) {
    throw new Error("Ese fichaje ya estaba hecho. Mira el estado de arriba y pulsa el botón que aparece.");
  }
  // El fichaje se guarda al instante; la ubicación, si está activada, se añade después.
  const marca: Marca = { tipo, hora: ahora.toISOString() };
  const jornada: Jornada =
    tipo === "entrada" || !actual
      ? { id: nuevoId("j"), userId: usuario.id, fecha: aISODia(ahora), marcas: [marca] }
      : { ...actual, marcas: [...actual.marcas, marca] };

  const ops: Operacion[] = [
    { accion: "guardar", coleccion: "jornadas", item: jornada },
    ...auditoria.registrar(usuario.id, `Fichaje: ${MARCAS[tipo]}`, `${formatoDia(jornada.fecha)} a las ${formatoHora(marca.hora)}`),
  ];

  let resumen: { hoy: number; semana: number } | undefined;
  if (tipo === "salida") {
    const todas = [...datos.jornadas.filter((j) => j.id !== jornada.id), jornada];
    const { desde, hasta } = rangoPeriodo("semana", ahora);
    resumen = {
      hoy: minutosDe(jornada, ahora).trabajados,
      semana: minutosEntre(todas, usuario.id, desde, hasta, ahora),
    };
    ops.push(
      bandeja(datos, {
        userId: usuario.id,
        categoria: "notificacion",
        titulo: "Salida registrada",
        detalle: `Jornada de ${formatoDuracion(resumen.hoy)}. Justificante disponible.`,
        href: `/fichaje?justificante=${jornada.fecha}`,
        refId: jornada.id,
      }),
    );
  }
  return { ops, jornada, marca, resumen };
}

/** Margen para arrepentirse de un fichaje pulsado sin querer. */
export const MINUTOS_PARA_DESHACER = 5;

export function sePuedeDeshacer(j: Jornada | undefined, ahora: Date): boolean {
  const ultima = j?.marcas.at(-1);
  return !!ultima && !j!.corregida && ahora.getTime() - new Date(ultima.hora).getTime() < MINUTOS_PARA_DESHACER * 60_000;
}

export function deshacerFichaje(datos: Datos, userId: string, jornadaId: string, hora: string): Operacion[] {
  const j = datos.jornadas.find((x) => x.id === jornadaId && x.userId === userId);
  const ultima = j?.marcas.at(-1);
  if (!j || !ultima || ultima.hora !== hora || !sePuedeDeshacer(j, new Date())) {
    throw new Error("Ya no se puede deshacer. Si la hora está mal, usa «Corregir fichaje».");
  }
  return [
    j.marcas.length === 1
      ? { accion: "borrar", coleccion: "jornadas", id: j.id }
      : { accion: "guardar", coleccion: "jornadas", item: { ...j, marcas: j.marcas.slice(0, -1) } },
    // El aviso de «salida registrada» deja de tener sentido.
    ...(ultima.tipo === "salida" ? borrarBandejaDe(datos, j.id) : []),
    ...auditoria.registrar(userId, `Fichaje deshecho: ${MARCAS[ultima.tipo]}`, `${formatoDia(j.fecha)} a las ${formatoHora(ultima.hora)}`),
  ];
}

/* ───────── Ubicación ───────── */

export function adjuntarUbicacion(datos: Datos, jornadaId: string, hora: string, ubicacion: Ubicacion): Operacion[] {
  const jornada = datos.jornadas.find((j) => j.id === jornadaId);
  // Si el fichaje se ha deshecho mientras se buscaba la ubicación, no hay nada que guardar.
  if (!jornada?.marcas.some((m) => m.hora === hora)) return [];
  return [
    { accion: "guardar", coleccion: "jornadas", item: { ...jornada, marcas: jornada.marcas.map((m) => (m.hora === hora ? { ...m, ubicacion } : m)) } },
    ...auditoria.registrar(jornada.userId, "Ubicación añadida a un fichaje", formatoDia(jornada.fecha)),
  ];
}

const sinUbicacion = <T extends object>(x: T): T => {
  const copia = { ...x } as T & { ubicacion?: unknown; ubicacionSimulada?: unknown };
  delete copia.ubicacion;
  delete copia.ubicacionSimulada;
  return copia;
};

const conUbicacion = (j: Jornada) => j.marcas.some((m) => m.ubicacion || m.ubicacionSimulada);

export function contarUbicaciones(datos: Datos, userId: string): number {
  return (
    datos.jornadas.filter((j) => j.userId === userId).reduce((n, j) => n + j.marcas.filter((m) => m.ubicacion || m.ubicacionSimulada).length, 0) +
    datos.solicitudes.filter((s) => s.userId === userId && s.ubicacion).length
  );
}

/** Borra las ubicaciones guardadas de una persona: todas, o solo las de una jornada. */
export function borrarUbicaciones(datos: Datos, userId: string, jornadaId?: string): Operacion[] {
  const jornadas = datos.jornadas.filter((j) => j.userId === userId && (!jornadaId || j.id === jornadaId) && conUbicacion(j));
  const solicitudes = jornadaId ? [] : datos.solicitudes.filter((s) => s.userId === userId && s.ubicacion);
  return [
    ...jornadas.map((j): Operacion => ({ accion: "guardar", coleccion: "jornadas", item: { ...j, marcas: j.marcas.map(sinUbicacion) } })),
    ...solicitudes.map((s): Operacion => ({ accion: "guardar", coleccion: "solicitudes", item: sinUbicacion(s) })),
    ...auditoria.registrar(userId, "Ubicación borrada", jornadaId ? "De una jornada" : "Todas las guardadas"),
  ];
}

function aplicarCorreccion(datos: Datos, userId: string, c: CorreccionFichaje): Operacion[] {
  const previas = datos.jornadas.filter((j) => j.userId === userId && j.fecha === c.fecha);
  const entrada = new Date(combinar(c.fecha, c.entrada));
  const diaSalida = c.salidaDiaSiguiente ? aISODia(sumarDias(desdeISODia(c.fecha), 1)) : c.fecha;
  const salida = new Date(combinar(diaSalida, c.salida));
  const marcas: Marca[] = [{ tipo: "entrada", hora: entrada.toISOString() }];
  if (c.pausaMinutos > 0) {
    const inicio = new Date((entrada.getTime() + salida.getTime() - c.pausaMinutos * 60_000) / 2);
    marcas.push(
      { tipo: "pausa", hora: inicio.toISOString() },
      { tipo: "reanudar", hora: new Date(inicio.getTime() + c.pausaMinutos * 60_000).toISOString() },
    );
  }
  marcas.push({ tipo: "salida", hora: salida.toISOString() });
  return [
    ...previas.map((j): Operacion => ({ accion: "borrar", coleccion: "jornadas", id: j.id })),
    { accion: "guardar", coleccion: "jornadas", item: { id: nuevoId("j"), userId, fecha: c.fecha, marcas, corregida: true } },
  ];
}

/* ───────── Solicitudes y comisiones ───────── */

export function nuevaSolicitud(usuario: UsuarioDemo, base: Partial<Solicitud> = {}): Solicitud {
  const ahora = new Date().toISOString();
  return {
    id: nuevoId("s"),
    userId: usuario.id,
    tipo: "permiso",
    titulo: "",
    motivo: "",
    fechaInicio: "",
    fechaFin: "",
    responsableId: usuario.responsableId ?? "",
    adjuntos: [],
    estado: "borrador",
    historial: [],
    creadaEn: ahora,
    actualizadaEn: ahora,
    ...base,
  };
}

export function nuevaComision(usuario: UsuarioDemo, base: Partial<Comision> = {}): Comision {
  const ahora = new Date().toISOString();
  return {
    id: nuevoId("k"),
    userId: usuario.id,
    objeto: "",
    destino: "",
    fechaInicio: "",
    fechaFin: "",
    transporte: "",
    kilometros: 0,
    alojamiento: false,
    manutencion: true,
    otrosGastos: 0,
    observaciones: "",
    responsableId: usuario.responsableId ?? "",
    adjuntos: [],
    estado: "borrador",
    historial: [],
    creadaEn: ahora,
    actualizadaEn: ahora,
    ...base,
  };
}

const tituloDe = (clase: ClaseTramite, t: Solicitud | Comision) =>
  clase === "solicitud"
    ? (t as Solicitud).titulo.trim() || `${TIPOS_SOLICITUD[(t as Solicitud).tipo]} sin título`
    : `Comisión: ${(t as Comision).destino.trim() || "sin destino"}`;

const rutaDe = (clase: ClaseTramite, id: string) =>
  `/gestiones?tab=${clase === "solicitud" ? "solicitudes" : "comisiones"}&ver=${id}`;

const guardarTramiteOp = (clase: ClaseTramite, t: Solicitud | Comision): Operacion =>
  clase === "solicitud"
    ? { accion: "guardar", coleccion: "solicitudes", item: t as Solicitud }
    : { accion: "guardar", coleccion: "comisiones", item: t as Comision };

function eventoDe(clase: ClaseTramite, t: Solicitud | Comision, estado: EstadoTramite): EventoCalendario | null {
  const correccion = clase === "solicitud" ? (t as Solicitud).correccion : undefined;
  // Sin fechas propias, el hito se coloca el día del envío.
  const fecha = correccion?.fecha || t.fechaInicio || aISODia(new Date(t.historial[0]?.fecha ?? Date.now()));
  return {
    id: `e-${t.id}`,
    userId: t.userId,
    titulo: `${tituloDe(clase, t)} · ${ESTADOS_TRAMITE[estado]}`,
    fecha,
    ...(t.fechaFin && t.fechaFin > fecha ? { fechaFin: t.fechaFin } : {}),
    tipo: clase,
    refId: t.id,
  };
}

export function guardarTramite(
  datos: Datos,
  usuario: UsuarioDemo,
  clase: ClaseTramite,
  borrador: Solicitud | Comision,
  enviar: boolean,
): Operacion[] {
  const coleccion: (Solicitud | Comision)[] = clase === "solicitud" ? datos.solicitudes : datos.comisiones;
  const previo = coleccion.find((t) => t.id === borrador.id);
  if (previo && previo.estado !== "borrador" && previo.estado !== "devuelta") {
    throw new Error("Esta gestión ya está enviada y no se puede modificar.");
  }
  if (enviar) {
    const errores =
      clase === "solicitud" ? validarSolicitud(borrador as Solicitud, datos) : validarComision(borrador as Comision);
    if (Object.keys(errores).length) throw new Error("Revisa los campos marcados antes de enviar.");
  }

  const ahora = new Date().toISOString();
  const estado: EstadoTramite = enviar ? "pendiente" : (previo?.estado ?? "borrador");
  const tramite = {
    ...borrador,
    estado,
    actualizadaEn: ahora,
    historial: enviar ? [...borrador.historial, { fecha: ahora, estado, autorId: usuario.id }] : borrador.historial,
  };
  const titulo = tituloDe(clase, tramite);
  const nombre = clase === "solicitud" ? "Solicitud" : "Comisión";
  const ops: Operacion[] = [guardarTramiteOp(clase, tramite)];

  if (!enviar) {
    ops.push(
      bandeja(datos, {
        userId: usuario.id,
        categoria: "tarea",
        titulo: `Completar borrador: ${titulo}`,
        detalle: "Guardado sin enviar.",
        href: rutaDe(clase, tramite.id),
        refId: tramite.id,
      }),
      ...auditoria.registrar(usuario.id, `${nombre}: borrador guardado`, titulo),
    );
    return ops;
  }

  // Automatización: bandeja del solicitante, bandeja del responsable, calendario y auditoría.
  ops.push(
    bandeja(datos, {
      userId: usuario.id,
      categoria: "solicitud",
      titulo,
      detalle: "Enviada. Pendiente de respuesta.",
      href: rutaDe(clase, tramite.id),
      refId: tramite.id,
      leido: true,
    }),
  );
  if (tramite.responsableId && tramite.responsableId !== usuario.id) {
    ops.push(
      bandeja(datos, {
        userId: tramite.responsableId,
        categoria: "pendiente",
        titulo: `Revisar: ${titulo}`,
        detalle: `Solicitado por ${nombreCompleto(usuario)}.`,
        href: "/gestiones?tab=panel",
        refId: tramite.id,
      }),
    );
  }
  const evento = eventoDe(clase, tramite, estado);
  if (evento) ops.push({ accion: "guardar", coleccion: "eventos", item: evento });
  ops.push(...auditoria.registrar(usuario.id, `${nombre} enviada`, titulo));
  return ops;
}

export type Decision = "aprobada" | "rechazada" | "devuelta";

export function resolverTramite(
  datos: Datos,
  actorId: string,
  clase: ClaseTramite,
  id: string,
  decision: Decision,
  comentario: string,
): Operacion[] {
  const coleccion: (Solicitud | Comision)[] = clase === "solicitud" ? datos.solicitudes : datos.comisiones;
  const previo = coleccion.find((t) => t.id === id);
  if (!previo || previo.estado !== "pendiente") throw new Error("Esta gestión ya no está pendiente.");
  // Comprobación de demostración: en la Fase 2 la debe repetir el servidor.
  if (!auth.puedeResolver(actorId, previo)) throw new Error("No tienes permiso para responder a esta gestión.");
  if (decision !== "aprobada" && !comentario.trim()) {
    throw new Error("Escribe un comentario para explicar la decisión.");
  }
  const ahora = new Date().toISOString();
  const tramite = {
    ...previo,
    estado: decision,
    actualizadaEn: ahora,
    historial: [
      ...previo.historial,
      { fecha: ahora, estado: decision, autorId: actorId, comentario: comentario.trim() || undefined },
    ],
  };
  const titulo = tituloDe(clase, tramite);
  const resultado = ESTADOS_TRAMITE[decision];
  const ops: Operacion[] = [
    guardarTramiteOp(clase, tramite),
    bandeja(datos, {
      userId: tramite.userId,
      categoria: decision === "devuelta" ? "tarea" : "solicitud",
      titulo: decision === "devuelta" ? `Corregir: ${titulo}` : titulo,
      detalle: `${resultado} por ${nombreDe(actorId)} (simulado).`,
      href: rutaDe(clase, id),
      refId: id,
      hecho: decision !== "devuelta",
      leido: true,
    }),
    bandeja(datos, {
      userId: tramite.userId,
      categoria: "notificacion",
      titulo: `${resultado}: ${titulo}`,
      detalle: comentario.trim() || "Respuesta simulada del responsable.",
      href: rutaDe(clase, id),
      refId: id,
    }),
  ];
  for (const b of datos.bandeja) {
    if (b.refId === id && b.categoria === "pendiente") {
      ops.push({ accion: "guardar", coleccion: "bandeja", item: { ...b, hecho: true, leido: true } });
    }
  }
  if (decision === "rechazada") ops.push({ accion: "borrar", coleccion: "eventos", id: `e-${id}` });
  else {
    const evento = eventoDe(clase, tramite, decision);
    if (evento) ops.push({ accion: "guardar", coleccion: "eventos", item: evento });
  }
  const correccion = clase === "solicitud" ? (tramite as Solicitud).correccion : undefined;
  if (decision === "aprobada" && correccion) ops.push(...aplicarCorreccion(datos, tramite.userId, correccion));
  ops.push(...auditoria.registrar(actorId, `${clase === "solicitud" ? "Solicitud" : "Comisión"}: ${resultado.toLowerCase()}`, `${titulo} (de ${buscarUsuario(tramite.userId)?.nombre ?? "usuario demo"})`));
  return ops;
}

export function borrarBorrador(datos: Datos, userId: string, clase: ClaseTramite, id: string): Operacion[] {
  const coleccion: (Solicitud | Comision)[] = clase === "solicitud" ? datos.solicitudes : datos.comisiones;
  const t = coleccion.find((x) => x.id === id);
  if (!t || (t.estado !== "borrador" && t.estado !== "devuelta")) throw new Error("Solo se pueden borrar borradores.");
  return [
    { accion: "borrar", coleccion: clase === "solicitud" ? "solicitudes" : "comisiones", id },
    { accion: "borrar", coleccion: "eventos", id: `e-${id}` },
    ...borrarBandejaDe(datos, id),
    ...auditoria.registrar(userId, "Borrador eliminado", tituloDe(clase, t)),
  ];
}

/** Añade un documento a un viaje que aún no se ha resuelto (los tickets suelen llegar después). */
export function vincularDocumento(datos: Datos, comisionId: string, documentoId: string): Operacion[] {
  const c = datos.comisiones.find((x) => x.id === comisionId);
  const doc = datos.documentos.find((d) => d.id === documentoId);
  if (!c || !doc) throw new Error("No se ha encontrado la comisión o el documento.");
  if (c.estado === "aprobada" || c.estado === "rechazada") throw new Error("Esa comisión ya está resuelta. Elige otra o crea una nueva.");
  if (c.adjuntos.includes(documentoId)) throw new Error("Ese documento ya estaba en esta comisión.");
  return [
    { accion: "guardar", coleccion: "comisiones", item: { ...c, adjuntos: [...c.adjuntos, documentoId], actualizadaEn: new Date().toISOString() } },
    ...(doc.tipo === "comision" ? [] : [{ accion: "guardar", coleccion: "documentos", item: { ...doc, tipo: "comision" } } as Operacion]),
    ...auditoria.registrar(c.userId, "Justificante añadido a una comisión", `${doc.nombre} · ${tituloDe("comision", c)}`),
  ];
}

/* ───────── Documentos ───────── */

export function guardarDocumento(datos: Datos, doc: Documento): Operacion[] {
  const esNuevo = !datos.documentos.some((d) => d.id === doc.id);
  return [
    { accion: "guardar", coleccion: "documentos", item: doc },
    bandeja(datos, {
      userId: doc.userId,
      categoria: "documento",
      titulo: doc.nombre,
      detalle: esNuevo ? "Documento añadido." : "Documento actualizado.",
      href: `/documentos?ver=${doc.id}`,
      refId: doc.id,
      leido: true,
    }),
    ...auditoria.registrar(doc.userId, esNuevo ? "Documento añadido" : "Documento actualizado", doc.nombre),
  ];
}

export function borrarDocumento(datos: Datos, id: string): Operacion[] {
  const doc = datos.documentos.find((d) => d.id === id);
  if (!doc) return [];
  const usa = (t: { adjuntos: string[] }) => t.adjuntos.includes(id);
  const sin = <T extends { adjuntos: string[] }>(t: T): T => ({ ...t, adjuntos: t.adjuntos.filter((a) => a !== id) });
  const editable = (t: { estado: string }) => t.estado === "borrador" || t.estado === "devuelta";
  const enviados = [...datos.solicitudes, ...datos.comisiones].some((t) => usa(t) && !editable(t));
  if (enviados || datos.comunicaciones.some((m) => usa(m) && m.estado === "enviada")) {
    throw new Error("Este documento va dentro de algo que ya enviaste, por eso no se puede borrar.");
  }
  return [
    { accion: "borrar", coleccion: "documentos", id },
    ...datos.solicitudes.filter(usa).map((s): Operacion => ({ accion: "guardar", coleccion: "solicitudes", item: sin(s) })),
    ...datos.comisiones.filter(usa).map((c): Operacion => ({ accion: "guardar", coleccion: "comisiones", item: sin(c) })),
    ...datos.comunicaciones.filter(usa).map((m): Operacion => ({ accion: "guardar", coleccion: "comunicaciones", item: sin(m) })),
    ...borrarBandejaDe(datos, id),
    ...auditoria.registrar(doc.userId, "Documento eliminado", doc.nombre),
  ];
}

/* ───────── Comunicaciones ───────── */

export function guardarComunicacion(
  datos: Datos,
  usuario: UsuarioDemo,
  mensaje: Comunicacion,
  enviar: boolean,
): Operacion[] {
  if (datos.comunicaciones.find((m) => m.id === mensaje.id)?.estado === "enviada") {
    throw new Error("Este correo ya se envió.");
  }
  const item: Comunicacion = { ...mensaje, estado: enviar ? "enviada" : "borrador", actualizadaEn: new Date().toISOString() };
  const asunto = item.asunto.trim() || "(sin asunto)";
  const ops: Operacion[] = [{ accion: "guardar", coleccion: "comunicaciones", item }];
  if (enviar) {
    ops.push(...borrarBandejaDe(datos, item.id));
    for (const destino of item.destinatarios) {
      if (destino !== usuario.id && buscarUsuario(destino)) {
        ops.push(
          bandeja(datos, {
            userId: destino,
            categoria: "notificacion",
            titulo: `Mensaje: ${asunto}`,
            detalle: `De ${nombreCompleto(usuario)} (simulado).`,
            href: `/perfil?tab=comunicaciones&ver=${item.id}`,
            refId: item.id,
          }),
        );
      }
    }
  } else {
    ops.push(
      bandeja(datos, {
        userId: usuario.id,
        categoria: "tarea",
        titulo: `Borrador de correo: ${asunto}`,
        detalle: "Pendiente de enviar.",
        href: `/perfil?tab=comunicaciones&ver=${item.id}`,
        refId: item.id,
      }),
    );
  }
  ops.push(...auditoria.registrar(usuario.id, enviar ? "Correo simulado enviado" : "Correo guardado como borrador", asunto));
  return ops;
}

export function borrarComunicacion(datos: Datos, userId: string, id: string): Operacion[] {
  return [
    { accion: "borrar", coleccion: "comunicaciones", id },
    ...borrarBandejaDe(datos, id),
    ...auditoria.registrar(userId, "Borrador de correo eliminado", datos.comunicaciones.find((m) => m.id === id)?.asunto || "(sin asunto)"),
  ];
}

/* ───────── Calendario y bandeja ───────── */

export function crearRecordatorio(datos: Datos, userId: string, e: Pick<EventoCalendario, "titulo" | "fecha" | "hora" | "detalle">): Operacion[] {
  const id = nuevoId("e");
  return [
    { accion: "guardar", coleccion: "eventos", item: { ...e, id, userId, tipo: "recordatorio" } },
    bandeja(datos, {
      userId,
      categoria: "recordatorio",
      titulo: e.titulo,
      detalle: `${formatoRango(e.fecha)}${e.hora ? ` a las ${e.hora}` : ""}`,
      href: `/gestiones?tab=calendario&dia=${e.fecha}`,
      refId: id,
    }),
    ...auditoria.registrar(userId, "Recordatorio creado", e.titulo),
  ];
}

export function borrarEvento(datos: Datos, id: string): Operacion[] {
  return [{ accion: "borrar", coleccion: "eventos", id }, ...borrarBandejaDe(datos, id)];
}

export function marcarBandeja(datos: Datos, id: string, cambios: Partial<Pick<ElementoBandeja, "leido" | "hecho">>): Operacion[] {
  const b = datos.bandeja.find((x) => x.id === id);
  if (!b) return [];
  const ops: Operacion[] = [{ accion: "guardar", coleccion: "bandeja", item: { ...b, ...cambios } }];
  if (b.categoria === "recordatorio" && cambios.hecho !== undefined) {
    const evento = datos.eventos.find((e) => e.id === b.refId);
    if (evento) ops.push({ accion: "guardar", coleccion: "eventos", item: { ...evento, completado: cambios.hecho } });
  }
  return ops;
}

export function completarEvento(datos: Datos, id: string, completado: boolean): Operacion[] {
  const evento = datos.eventos.find((e) => e.id === id);
  if (!evento) return [];
  return [
    { accion: "guardar", coleccion: "eventos", item: { ...evento, completado } },
    ...datos.bandeja
      .filter((b) => b.refId === id)
      .map((b): Operacion => ({ accion: "guardar", coleccion: "bandeja", item: { ...b, hecho: completado, leido: true } })),
  ];
}

/* ───────── Consultas ───────── */

/** Depende de la persona: revisar, completar o recordar algo. */
export const esPendiente = (b: ElementoBandeja) =>
  !b.hecho && (b.categoria === "pendiente" || b.categoria === "tarea" || b.categoria === "recordatorio");

/** Ya enviado: no hay nada que hacer salvo esperar. */
export const esEnEspera = (b: ElementoBandeja) => !b.hecho && b.categoria === "solicitud";

export function bandejaDe(datos: Datos, userId: string): ElementoBandeja[] {
  return datos.bandeja.filter((b) => b.userId === userId).sort((a, b) => b.fecha.localeCompare(a.fecha));
}
