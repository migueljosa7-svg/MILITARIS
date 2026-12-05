import type { Comision } from "@/types";
import { TARIFAS_DEMO } from "@/data/catalogos";
import { diasEntre, esDiaValido } from "./fechas";

export const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });

/** Cálculo ORIENTATIVO con tarifas inventadas. */
export function calcularComision(c: Comision) {
  const fechasOk = esDiaValido(c.fechaInicio) && esDiaValido(c.fechaFin) && c.fechaFin >= c.fechaInicio;
  const dias = fechasOk ? diasEntre(c.fechaInicio, c.fechaFin) : 0;
  const noches = Math.max(0, dias - 1);
  const manutencion = c.manutencion ? dias * TARIFAS_DEMO.manutencionDia : 0;
  const alojamiento = c.alojamiento ? noches * TARIFAS_DEMO.alojamientoNoche : 0;
  const kilometraje = c.transporte === "vehiculo-propio" ? Math.max(0, c.kilometros) * TARIFAS_DEMO.kilometro : 0;
  const otros = Math.max(0, c.otrosGastos);
  return { dias, noches, manutencion, alojamiento, kilometraje, otros, total: manutencion + alojamiento + kilometraje + otros };
}
