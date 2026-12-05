const pad = (n: number) => String(n).padStart(2, "0");

/** Fecha local en formato YYYY-MM-DD (sin desfases de zona horaria). */
export function aISODia(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function desdeISODia(s: string): Date {
  const [a, m, d] = s.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export function esDiaValido(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && aISODia(desdeISODia(s)) === s;
}

export function sumarDias(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function inicioSemana(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return sumarDias(r, -((r.getDay() + 6) % 7));
}

/** Número de días naturales, ambos incluidos. */
export function diasEntre(inicio: string, fin: string): number {
  return Math.round((desdeISODia(fin).getTime() - desdeISODia(inicio).getTime()) / 86_400_000) + 1;
}

/** Combina un día YYYY-MM-DD y una hora HH:MM en ISO. */
export function combinar(dia: string, hora: string): string {
  const d = desdeISODia(dia);
  const [h, m] = hora.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function formatoDia(s: string, opciones?: Intl.DateTimeFormatOptions): string {
  if (!esDiaValido(s)) return "Sin fecha";
  return desdeISODia(s).toLocaleDateString("es-ES", opciones ?? { day: "numeric", month: "short", year: "numeric" });
}

export function formatoRango(inicio: string, fin?: string): string {
  if (!inicio) return "Sin fecha";
  if (!fin || fin === inicio) return formatoDia(inicio);
  return `${formatoDia(inicio, { day: "numeric", month: "short" })} – ${formatoDia(fin)}`;
}

export function formatoHora(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

export function formatoMomento(iso: string): string {
  return new Date(iso).toLocaleString("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatoDuracion(minutos: number): string {
  const m = Math.abs(Math.floor(minutos));
  return `${minutos < 0 && m > 0 ? "−" : ""}${Math.floor(m / 60)} h ${pad(m % 60)} min`;
}
