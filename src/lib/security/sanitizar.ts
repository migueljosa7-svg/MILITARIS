/** Limpieza de textos y nombres de archivo antes de guardarlos o descargarlos. */

/** Caracteres de control (salvo tabulador y salto de línea) y marcas que invierten el sentido del texto. */
const PELIGROSOS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩]/g;

/** Longitud máxima de cada campo de texto. */
const LIMITES: Record<string, number> = {
  titulo: 300,
  nombre: 200,
  asunto: 200,
  accion: 200,
  objeto: 200,
  destino: 100,
  motivo: 2000,
  detalle: 2000,
  observaciones: 2000,
  comentario: 2000,
  cuerpo: 10_000,
  etiquetas: 40,
  ubicacionSimulada: 200,
};

export function limpiarTexto(texto: string, maximo = 10_000): string {
  return texto.replace(/\r\n?/g, "\n").replace(PELIGROSOS, "").slice(0, maximo);
}

/**
 * Recorre un elemento y limpia todos sus textos. Los identificadores, fechas, rutas
 * y el contenido de archivos no se tocan: los comprueba el esquema y, si no valen, se rechazan.
 */
export function sanear<T>(valor: T, clave = ""): T {
  if (typeof valor === "string") {
    return (Object.hasOwn(LIMITES, clave) ? limpiarTexto(valor, LIMITES[clave]) : valor) as T;
  }
  if (Array.isArray(valor)) return valor.map((v) => sanear(v, clave)) as T;
  if (typeof valor === "object" && valor !== null) {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, sanear(v, k)])) as T;
  }
  return valor;
}

const EXTENSIONES: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "application/pdf": ["pdf"],
  "text/plain": ["txt"],
};

/** Nombre sin rutas ni caracteres especiales y con la extensión que corresponde a su contenido. */
export function nombreSeguro(nombre: string, mime: string): string {
  const validas = EXTENSIONES[mime] ?? ["bin"];
  const limpio = limpiarTexto(nombre, 150).replace(/[\\/:*?"<>|\n\t]/g, "-").replace(/^\.+/, "").trim() || "documento";
  const extension = limpio.split(".").pop()!.toLowerCase();
  return limpio.includes(".") && validas.includes(extension) ? limpio : `${limpio}.${validas[0]}`;
}
