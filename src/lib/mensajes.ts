/** Confirmaciones: qué ha pasado y cuál es el siguiente paso, en lenguaje llano. */
import type { ClaseTramite, Decision } from "./acciones";

export interface Mensaje {
  titulo: string;
  detalle?: string;
  accion?: { texto: string; href: string };
}

const VER_PENDIENTES = { texto: "Ver mis pendientes", href: "/gestiones?tab=bandeja" };

export function enviado(clase: ClaseTramite, tieneResponsable: boolean): Mensaje {
  return {
    titulo: clase === "solicitud" ? "Solicitud enviada" : "Comisión enviada",
    detalle: `Ya aparece en tu Bandeja y en tu Calendario. ${tieneResponsable ? "Te avisaremos cuando respondan." : "Puedes simular la respuesta al abrirla."}`,
    accion: { texto: "Ver calendario", href: "/gestiones?tab=calendario" },
  };
}

export const GUARDADO_PARA_LUEGO: Mensaje = {
  titulo: "Guardado para luego",
  detalle: "No se ha enviado. Lo tienes en «Mis pendientes» para terminarlo.",
  accion: VER_PENDIENTES,
};

export const RESCATADO: Mensaje = {
  titulo: "He guardado lo que estabas escribiendo",
  detalle: "No se ha enviado. Lo tienes en «Mis pendientes».",
  accion: VER_PENDIENTES,
};

export function resuelto(decision: Decision, nombre: string): Mensaje {
  const textos: Record<Decision, string> = { aprobada: "Aprobada", rechazada: "Rechazada", devuelta: "Devuelta para corregir" };
  return {
    titulo: textos[decision],
    detalle: `${nombre} ya tiene el aviso. Puedes seguir con la siguiente.`,
  };
}
