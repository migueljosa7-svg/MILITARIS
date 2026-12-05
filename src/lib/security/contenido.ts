/** Comprobación del contenido REAL de los archivos: no se confía en el nombre ni en el tipo declarado. */

export const TAMANO_MAXIMO = 8 * 1024 * 1024;
/** Foto original del móvil antes de reducirla. */
export const TAMANO_MAXIMO_ORIGINAL = 40 * 1024 * 1024;

/** Tipos que pueden quedar guardados. Las fotos en otros formatos se convierten a JPG. */
export const MIMES_PERMITIDOS = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "text/plain"];

export type TipoDetectado = "imagen" | "heic" | "pdf" | "otro";

const ascii = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return s;
};

const empiezaPor = (b: Uint8Array, firma: number[], desde = 0) => firma.every((v, i) => b[desde + i] === v);

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const GIF = [0x47, 0x49, 0x46, 0x38];
const esWebp = (b: Uint8Array) => empiezaPor(b, [0x52, 0x49, 0x46, 0x46]) && empiezaPor(b, [0x57, 0x45, 0x42, 0x50], 8);
// Algunos programas anteponen bytes a la cabecera; los visores la admiten en el primer kilobyte.
const esPdf = (b: Uint8Array) => ascii(b.subarray(0, 1024)).includes("%PDF-");

/** Reconoce el archivo por sus primeros bytes, aunque el móvil no declare su tipo. */
export function detectarTipo(b: Uint8Array): TipoDetectado {
  if (empiezaPor(b, JPEG) || empiezaPor(b, PNG) || empiezaPor(b, GIF) || esWebp(b) || empiezaPor(b, [0x42, 0x4d])) return "imagen";
  if (ascii(b.subarray(4, 8)) === "ftyp") {
    const marca = ascii(b.subarray(8, 12));
    if (/^(avif|avis)$/.test(marca)) return "imagen";
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(marca)) return "heic";
  }
  return esPdf(b) ? "pdf" : "otro";
}

/**
 * Quita los datos comprimidos de un PDF antes de buscar elementos activos: son bytes casi
 * aleatorios en los que «/JS» aparece por casualidad y hacía rechazar documentos normales.
 */
function sinDatosComprimidos(pdf: string): string {
  const partes: string[] = [];
  let copiado = 0;
  let desde = 0;
  for (;;) {
    const i = pdf.indexOf("stream", desde);
    if (i < 0) break;
    desde = i + 6;
    if (pdf.slice(i - 3, i) === "end" || !/^[\r\n]/.test(pdf.slice(i + 6, i + 7))) continue;
    const fin = pdf.indexOf("endstream", i + 6);
    if (fin < 0) break;
    const antes = pdf.slice(Math.max(copiado, i - 2000), i);
    if (/\/Filter\b/.test(antes.slice(antes.lastIndexOf(" obj") + 1))) {
      partes.push(pdf.slice(copiado, i + 6));
      copiado = fin;
    }
    desde = fin + 9;
  }
  partes.push(pdf.slice(copiado));
  return partes.join("\n");
}

const NO_COINCIDE = "El archivo parece estar dañado. Vuelve a descargarlo o haz una foto del documento.";

/** Devuelve el motivo del rechazo, o null si el contenido corresponde al tipo indicado. */
export function revisarContenido(bytes: Uint8Array, mime: string): string | null {
  if (!MIMES_PERMITIDOS.includes(mime)) return "Ese tipo de archivo no se puede guardar. Conviértelo a PDF o haz una foto.";
  if (bytes.length === 0) return "El archivo está vacío. Elige otro o haz una foto.";
  switch (mime) {
    case "image/jpeg":
      return empiezaPor(bytes, JPEG) ? null : NO_COINCIDE;
    case "image/png":
      return empiezaPor(bytes, PNG) ? null : NO_COINCIDE;
    case "image/gif":
      return empiezaPor(bytes, GIF) ? null : NO_COINCIDE;
    case "image/webp":
      return esWebp(bytes) ? null : NO_COINCIDE;
    case "application/pdf": {
      if (!esPdf(bytes)) return NO_COINCIDE;
      // Filtro básico: no inspecciona el interior de las partes comprimidas.
      return /\/(JavaScript|JS|Launch|EmbeddedFile)\b/.test(sinDatosComprimidos(ascii(bytes)))
        ? "Por seguridad no se admiten PDF con programas o archivos dentro. Ábrelo y usa «Imprimir → Guardar como PDF», o haz una foto."
        : null;
    }
    default: {
      if (bytes.includes(0)) return NO_COINCIDE;
      try {
        new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        return null;
      } catch {
        return NO_COINCIDE;
      }
    }
  }
}

/** ¿La imagen lleva metadatos (EXIF/XMP), donde las cámaras guardan, por ejemplo, la posición GPS? */
export function tieneMetadatos(bytes: Uint8Array): boolean {
  return /Exif\0\0|http:\/\/ns\.adobe\.com\/xap|eXIf|XMP |EXIF/.test(ascii(bytes));
}
