import type { Jornada, UsuarioDemo } from "@/types";
import { MARCAS } from "@/data/catalogos";
import { nombreCompleto } from "@/data/usuarios";
import { formatoDia, formatoDuracion, formatoHora, formatoRango } from "./fechas";
import { estadoDe, minutosDe, rangoPeriodo, type Periodo } from "./fichaje";

export interface Justificante {
  titulo: string;
  periodo: string;
  persona: [string, string][];
  filas: { dia: string; marcas: string; pausa: string; trabajado: string; notas: string }[];
  total: string;
  emitido: string;
}

export const AVISO_JUSTIFICANTE =
  "DOCUMENTO DE DEMOSTRACIÓN CON DATOS FICTICIOS. No tiene validez oficial ni acredita presencia real.";

export function crearJustificante(u: UsuarioDemo, jornadas: Jornada[], periodo: Periodo, ref: Date): Justificante {
  const ahora = new Date();
  const { desde, hasta } = rangoPeriodo(periodo, ref);
  const propias = jornadas
    .filter((j) => j.userId === u.id && j.fecha >= desde && j.fecha <= hasta && j.marcas.length > 0)
    .sort((a, b) => a.marcas[0].hora.localeCompare(b.marcas[0].hora));
  const total = propias.reduce((t, j) => t + minutosDe(j, ahora).trabajados, 0);
  return {
    titulo: "Justificante de jornada (demo)",
    periodo: formatoRango(desde, hasta),
    persona: [
      ["Nombre", nombreCompleto(u)],
      ["Empleo", u.empleo],
      ["Identificador", u.identificador],
      ["Unidad", u.unidad],
    ],
    filas: propias.map((j) => {
      const m = minutosDe(j, ahora);
      return {
        dia: formatoDia(j.fecha, { weekday: "short", day: "numeric", month: "short" }),
        marcas: j.marcas.map((x) => `${MARCAS[x.tipo]} ${formatoHora(x.hora)}`).join(" · "),
        pausa: formatoDuracion(m.pausa),
        trabajado: formatoDuracion(m.trabajados),
        notas: [
          j.corregida ? "Corregida" : "",
          estadoDe(j) !== "finalizada" ? "Sin cerrar" : "",
          j.marcas.some((x) => x.ubicacion || x.ubicacionSimulada) ? "Con ubicación" : "",
        ].filter(Boolean).join(", "),
      };
    }),
    total: formatoDuracion(total),
    emitido: ahora.toLocaleString("es-ES"),
  };
}

const escapar = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function cuerpoHTML(j: Justificante): string {
  const celda = "border:1px solid #999;padding:6px;text-align:left;vertical-align:top";
  return `
<h1 style="font-size:20px;margin:0 0 4px">MILITARIS · ${escapar(j.titulo)}</h1>
<p style="margin:0 0 12px;color:#a52a22;font-weight:bold">${escapar(AVISO_JUSTIFICANTE)}</p>
<p>${j.persona.map(([k, v]) => `<strong>${escapar(k)}:</strong> ${escapar(v)}`).join("<br>")}<br><strong>Periodo:</strong> ${escapar(j.periodo)}</p>
<table style="border-collapse:collapse;width:100%;font-size:12px">
<thead><tr>${["Día", "Fichajes", "Pausa", "Trabajado", "Notas"].map((t) => `<th style="${celda}">${t}</th>`).join("")}</tr></thead>
<tbody>${j.filas.length ? j.filas.map((f) => `<tr>${[f.dia, f.marcas, f.pausa, f.trabajado, f.notas].map((v) => `<td style="${celda}">${escapar(v)}</td>`).join("")}</tr>`).join("") : `<tr><td style="${celda}" colspan="5">Sin fichajes en el periodo.</td></tr>`}</tbody>
</table>
<p style="font-size:15px"><strong>Total trabajado:</strong> ${escapar(j.total)}</p>
<p style="font-size:11px;color:#555">Emitido: ${escapar(j.emitido)}</p>`;
}

export const documentoHTML = (j: Justificante) =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(j.titulo)}</title></head><body style="font-family:system-ui,sans-serif;max-width:800px;margin:24px auto;padding:0 16px">${cuerpoHTML(j)}</body></html>`;

export function textoJustificante(j: Justificante): string {
  return [
    `MILITARIS · ${j.titulo}`,
    AVISO_JUSTIFICANTE,
    "",
    ...j.persona.map(([k, v]) => `${k}: ${v}`),
    `Periodo: ${j.periodo}`,
    "",
    ...(j.filas.length ? j.filas.map((f) => `${f.dia} | ${f.marcas} | Trabajado ${f.trabajado}${f.notas ? ` | ${f.notas}` : ""}`) : ["Sin fichajes en el periodo."]),
    "",
    `Total trabajado: ${j.total}`,
    `Emitido: ${j.emitido}`,
  ].join("\n");
}

/** Abre el diálogo de impresión del sistema (permite «Guardar como PDF»). */
export function imprimirJustificante(j: Justificante) {
  document.querySelector(".zona-impresion")?.remove();
  const zona = document.createElement("div");
  zona.className = "zona-impresion";
  zona.innerHTML = cuerpoHTML(j);
  document.body.appendChild(zona);
  window.print();
}
