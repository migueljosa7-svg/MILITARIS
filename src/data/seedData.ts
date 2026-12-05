import type { Datos, Documento, Jornada, Marca } from "@/types";
import { aISODia, combinar, sumarDias } from "@/lib/fechas";
import { textoADataUrl } from "@/lib/archivos";
import { USUARIOS } from "./usuarios";

/**
 * Datos de ejemplo, TODOS inventados. Las fechas son relativas al día de carga
 * para que la demostración siempre parezca actual.
 */
export function crearDatosIniciales(hoy: Date = new Date()): Datos {
  const dia = (n: number) => aISODia(sumarDias(hoy, n));
  const momento = (n: number, hora: string) => combinar(dia(n), hora);
  const hhmm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

  const jornadas: Jornada[] = [];
  USUARIOS.forEach((u, indice) => {
    for (let n = -35; n < 0; n++) {
      const semana = sumarDias(hoy, n).getDay();
      if (semana === 0 || semana === 6) continue;
      const min = (Math.abs(n) * 7 + indice * 3) % 12;
      const base = u.id === "u-tropa2" ? 14 : 7;
      const marcas: Marca[] = [
        { tipo: "entrada", hora: momento(n, hhmm(base, 45 + min)) },
        { tipo: "pausa", hora: momento(n, hhmm(base + 3, 30)) },
        { tipo: "reanudar", hora: momento(n, hhmm(base + 3, 52)) },
        { tipo: "salida", hora: momento(n, hhmm(base + 8, 5 + min * 2)) },
      ];
      jornadas.push({ id: `j-${u.id}-${dia(n)}`, userId: u.id, fecha: dia(n), marcas });
    }
  });

  const documento = (
    id: string,
    userId: string,
    nombre: string,
    tipo: Documento["tipo"],
    etiquetas: string[],
    contenido: string,
    n: number,
  ): Documento => {
    const completo = `${contenido}\n\n— DOCUMENTO FICTICIO DE DEMOSTRACIÓN —`;
    return {
      id,
      userId,
      nombre,
      tipo,
      etiquetas,
      mime: "text/plain",
      tamano: new TextEncoder().encode(completo).length,
      dataUrl: textoADataUrl(completo),
      origen: "ejemplo",
      creadoEn: momento(n, "10:00"),
    };
  };

  return {
    jornadas,
    documentos: [
      documento("d-1", "u-tropa", "Justificante de cita (ejemplo).txt", "justificante", ["cita", "salud"],
        "JUSTIFICANTE DE ASISTENCIA\nCentro Médico Inventado\nSe hace constar una asistencia ficticia.", -6),
      documento("d-2", "u-tropa", "Billete de tren simulado.txt", "comision", ["transporte", "dietas"],
        "BILLETE SIMULADO\nTrayecto: Villa Prueba – Puerto Ejemplo (inventados)\nImporte: 24,50 €", -12),
      documento("d-3", "u-sub", "Parte de incidencia de material (ejemplo).txt", "parte", ["material"],
        "PARTE DE INCIDENCIA\nSe simula una avería en la impresora de un despacho ficticio.", -3),
      documento("d-4", "u-mando", "Nota interna de demostración.txt", "otro", ["nota"],
        "NOTA INTERNA\nRevisar las solicitudes pendientes del equipo ficticio.", -2),
    ],
    solicitudes: [
      {
        id: "s-1", userId: "u-tropa", tipo: "vacaciones", titulo: "Vacaciones de ejemplo",
        motivo: "Descanso anual de demostración.", fechaInicio: dia(20), fechaFin: dia(26),
        responsableId: "u-mando", adjuntos: [], estado: "pendiente",
        historial: [{ fecha: momento(-1, "09:15"), estado: "pendiente", autorId: "u-tropa" }],
        creadaEn: momento(-1, "09:15"), actualizadaEn: momento(-1, "09:15"),
      },
      {
        id: "s-2", userId: "u-tropa", tipo: "permiso", titulo: "Permiso por asunto particular",
        motivo: "Gestión personal ficticia.", fechaInicio: dia(-9), fechaFin: dia(-9),
        responsableId: "u-mando", adjuntos: ["d-1"], estado: "aprobada",
        historial: [
          { fecha: momento(-14, "08:30"), estado: "pendiente", autorId: "u-tropa" },
          { fecha: momento(-13, "12:10"), estado: "aprobada", autorId: "u-mando", comentario: "Conforme (simulado)." },
        ],
        creadaEn: momento(-14, "08:30"), actualizadaEn: momento(-13, "12:10"),
      },
      {
        id: "s-3", userId: "u-tropa", tipo: "administrativa", titulo: "Certificado de horas",
        motivo: "", fechaInicio: "", fechaFin: "",
        responsableId: "u-mando", adjuntos: [], estado: "borrador", historial: [],
        creadaEn: momento(-2, "13:00"), actualizadaEn: momento(-2, "13:00"),
      },
      {
        id: "s-4", userId: "u-tropa2", tipo: "incidencia", titulo: "Olvido de fichaje de salida",
        motivo: "Olvidé fichar al salir (ejemplo).", fechaInicio: dia(-4), fechaFin: dia(-4),
        responsableId: "u-mando", adjuntos: [], estado: "pendiente",
        correccion: { fecha: dia(-4), entrada: "14:00", salida: "21:30", pausaMinutos: 20 },
        historial: [{ fecha: momento(-3, "14:05"), estado: "pendiente", autorId: "u-tropa2" }],
        creadaEn: momento(-3, "14:05"), actualizadaEn: momento(-3, "14:05"),
      },
    ],
    comisiones: [
      {
        id: "k-1", userId: "u-sub", objeto: "Curso de formación ficticio", destino: "Puerto Ejemplo",
        fechaInicio: dia(8), fechaFin: dia(10), transporte: "tren", kilometros: 0, alojamiento: true,
        manutencion: true, otrosGastos: 18, observaciones: "Datos de ejemplo.", responsableId: "u-mando",
        adjuntos: [], estado: "pendiente",
        historial: [{ fecha: momento(-2, "11:00"), estado: "pendiente", autorId: "u-sub" }],
        creadaEn: momento(-2, "11:00"), actualizadaEn: momento(-2, "11:00"),
      },
    ],
    comunicaciones: [
      {
        id: "m-1", userId: "u-tropa", destinatarios: ["c-personal"], asunto: "Consulta sobre certificado (demo)",
        cuerpo: "Buenos días:\n\n¿Cómo puedo pedir un certificado de ejemplo?\n\nUn saludo.",
        adjuntos: [], estado: "enviada", actualizadaEn: momento(-5, "09:40"),
      },
      {
        id: "m-2", userId: "u-tropa", destinatarios: ["u-mando"], asunto: "Aviso previo (borrador)",
        cuerpo: "A sus órdenes. Le informo de que…", adjuntos: [], estado: "borrador",
        actualizadaEn: momento(-1, "18:20"),
      },
    ],
    eventos: [
      { id: "e-s-1", userId: "u-tropa", titulo: "Vacaciones de ejemplo · Pendiente", fecha: dia(20), fechaFin: dia(26), tipo: "solicitud", refId: "s-1" },
      { id: "e-k-1", userId: "u-sub", titulo: "Comisión: Puerto Ejemplo · Pendiente", fecha: dia(8), fechaFin: dia(10), tipo: "comision", refId: "k-1" },
      ...USUARIOS.flatMap((u) => [
        { id: `e-rev-${u.id}`, userId: u.id, titulo: "Revisión médica de ejemplo", fecha: dia(5), hora: "09:30", tipo: "administrativo" as const },
        { id: `e-cie-${u.id}`, userId: u.id, titulo: "Cierre de partes mensuales (demo)", fecha: dia(12), tipo: "administrativo" as const },
      ]),
    ],
    bandeja: [
      { id: "b-1", userId: "u-tropa", categoria: "solicitud", titulo: "Vacaciones de ejemplo", detalle: "Enviada. Pendiente de respuesta.", fecha: momento(-1, "09:15"), leido: true, hecho: false, href: "/gestiones?tab=solicitudes&ver=s-1", refId: "s-1" },
      { id: "b-2", userId: "u-tropa", categoria: "notificacion", titulo: "Permiso aprobado", detalle: "Tu permiso de ejemplo ha sido aprobado.", fecha: momento(-13, "12:10"), leido: false, hecho: false, href: "/gestiones?tab=solicitudes&ver=s-2", refId: "s-2" },
      { id: "b-3", userId: "u-tropa", categoria: "tarea", titulo: "Completar borrador: Certificado de horas", detalle: "Faltan datos antes de enviarlo.", fecha: momento(-2, "13:00"), leido: false, hecho: false, href: "/gestiones?tab=solicitudes&ver=s-3", refId: "s-3" },
      { id: "b-4", userId: "u-mando", categoria: "pendiente", titulo: "Revisar: Vacaciones de ejemplo", detalle: "Solicitado por Lucía Ejemplo.", fecha: momento(-1, "09:15"), leido: false, hecho: false, href: "/gestiones?tab=panel", refId: "s-1" },
      { id: "b-5", userId: "u-mando", categoria: "pendiente", titulo: "Revisar: Olvido de fichaje de salida", detalle: "Solicitado por Pablo Inventado.", fecha: momento(-3, "14:05"), leido: false, hecho: false, href: "/gestiones?tab=panel", refId: "s-4" },
      { id: "b-6", userId: "u-mando", categoria: "pendiente", titulo: "Revisar comisión: Puerto Ejemplo", detalle: "Solicitado por Marcos Muestra.", fecha: momento(-2, "11:00"), leido: false, hecho: false, href: "/gestiones?tab=panel", refId: "k-1" },
      { id: "b-7", userId: "u-sub", categoria: "notificacion", titulo: "Bienvenida a la demo", detalle: "Todos los datos de esta aplicación son ficticios.", fecha: momento(-1, "08:00"), leido: false, hecho: false, href: "/perfil?tab=asistente" },
    ],
    auditoria: [
      { id: "a-1", userId: "u-tropa", fecha: momento(-14, "08:30"), accion: "Solicitud enviada", detalle: "Permiso por asunto particular" },
      { id: "a-2", userId: "u-mando", fecha: momento(-13, "12:10"), accion: "Solicitud aprobada", detalle: "Permiso por asunto particular" },
      { id: "a-3", userId: "u-tropa2", fecha: momento(-3, "14:05"), accion: "Solicitud enviada", detalle: "Olvido de fichaje de salida" },
      { id: "a-4", userId: "u-sub", fecha: momento(-2, "11:00"), accion: "Comisión enviada", detalle: "Puerto Ejemplo" },
      { id: "a-5", userId: "u-tropa", fecha: momento(-1, "09:15"), accion: "Solicitud enviada", detalle: "Vacaciones de ejemplo" },
    ],
  };
}
