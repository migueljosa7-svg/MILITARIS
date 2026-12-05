/** Comprobación del contenido REAL de los archivos: no se confía en el nombre ni en el tipo declarado. */

export const TAMANO_MAXIMO = 4 * 1024 * 1024;
/** Foto original del móvil antes de reducirla. */
export const TAMANO_MAXIMO_ORIGINAL = 25 * 1024 * 1024;

export const MIMES_PERMITIDOS = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "text/plain"];

const ascii = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return s;
};

const empiezaPor = (b: Uint8Array, firma: number[], desde = 0) => firma.every((v, i) => b[desde + i] === v);

/** Devuelve el motivo del rechazo, o null si el contenido corresponde al tipo indicado. */
export function revisarContenido(bytes: Uint8Array, mime: string): string | null {
  if (!MIMES_PERMITIDOS.includes(mime)) return "Formato no admitido. Usa una foto (JPG, PNG, WEBP), un PDF o un texto.";
  if (bytes.length === 0) return "El archivo está vacío.";
  const NO_COINCIDE = "El contenido del archivo no coincide con su tipo.";
  switch (mime) {
    case "image/jpeg":
      return empiezaPor(bytes, [0xff, 0xd8, 0xff]) ? null : NO_COINCIDE;
    case "image/png":
      return empiezaPor(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? null : NO_COINCIDE;
    case "image/gif":
      return empiezaPor(bytes, [0x47, 0x49, 0x46, 0x38]) ? null : NO_COINCIDE;
    case "image/webp":
      return empiezaPor(bytes, [0x52, 0x49, 0x46, 0x46]) && empiezaPor(bytes, [0x57, 0x45, 0x42, 0x50], 8) ? null : NO_COINCIDE;
    case "application/pdf": {
      if (!empiezaPor(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return NO_COINCIDE;
      // Filtro básico: no detecta contenido comprimido ni ofuscado.
      return /\/(JavaScript|JS|Launch|EmbeddedFile)\b/.test(ascii(bytes))
        ? "Este PDF contiene elementos activos (scripts o archivos incrustados) y no se admite."
        : null;
    }
    default: {
      if (bytes.includes(0)) return NO_COINCIDE;
      try {
        new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        return null;
      } catch {
        return "El texto debe estar en formato UTF-8.";
      }
    }
  }
}

/** ¿La imagen lleva metadatos (EXIF/XMP), donde las cámaras guardan, por ejemplo, la posición GPS? */
export function tieneMetadatos(bytes: Uint8Array): boolean {
  return /Exif\0\0|http:\/\/ns\.adobe\.com\/xap|eXIf|XMP |EXIF/.test(ascii(bytes));
}
