export const TAMANO_MAXIMO = 4 * 1024 * 1024;

const MIMES_PERMITIDOS = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "text/plain"];

export function textoADataUrl(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (let i = 0; i < bytes.length; i++) binario += String.fromCharCode(bytes[i]);
  return `data:text/plain;base64,${btoa(binario)}`;
}

export function dataUrlABytes(dataUrl: string): Uint8Array<ArrayBuffer> {
  const coma = dataUrl.indexOf(",");
  const cabecera = dataUrl.slice(0, coma);
  const cuerpo = dataUrl.slice(coma + 1);
  if (!cabecera.includes(";base64")) return new TextEncoder().encode(decodeURIComponent(cuerpo));
  const binario = atob(cuerpo);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

export function dataUrlATexto(dataUrl: string): string {
  try {
    return new TextDecoder().decode(dataUrlABytes(dataUrl));
  } catch {
    return "No se puede mostrar el contenido.";
  }
}

export function dataUrlABlob(dataUrl: string, mime: string): Blob {
  return new Blob([dataUrlABytes(dataUrl)], { type: mime });
}

export function descargarDocumento(doc: { nombre: string; mime: string; dataUrl: string }) {
  descargar(doc.nombre, dataUrlABlob(doc.dataUrl, doc.mime));
}

export function formatoTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function leerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result));
    lector.onerror = () => reject(new Error("No se ha podido leer el archivo."));
    lector.readAsDataURL(blob);
  });
}

/** Reduce las fotos grandes del móvil para que quepan en el navegador. */
async function reducirImagen(archivo: File): Promise<Blob> {
  try {
    const mapa = await createImageBitmap(archivo);
    const escala = Math.min(1, 1600 / Math.max(mapa.width, mapa.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(mapa.width * escala);
    lienzo.height = Math.round(mapa.height * escala);
    const ctx = lienzo.getContext("2d");
    if (!ctx) return archivo;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
    mapa.close();
    return await new Promise((resolve) => lienzo.toBlob((b) => resolve(b ?? archivo), "image/jpeg", 0.82));
  } catch {
    return archivo;
  }
}

export interface ArchivoLeido {
  nombre: string;
  mime: string;
  tamano: number;
  dataUrl: string;
}

export async function leerArchivo(archivo: File): Promise<ArchivoLeido> {
  const mime = archivo.type || (archivo.name.toLowerCase().endsWith(".txt") ? "text/plain" : "");
  if (!MIMES_PERMITIDOS.includes(mime)) {
    throw new Error("Formato no admitido. Usa una foto (JPG, PNG, WEBP), un PDF o un texto.");
  }
  let blob: Blob = archivo;
  let nombre = archivo.name || "foto.jpg";
  if (mime.startsWith("image/") && mime !== "image/gif" && archivo.size > 600 * 1024) {
    blob = await reducirImagen(archivo);
    if (blob !== archivo) nombre = nombre.replace(/\.\w+$/, "") + ".jpg";
  }
  if (blob.size > TAMANO_MAXIMO) {
    throw new Error(`El archivo ocupa ${formatoTamano(blob.size)}. El máximo en la demo es 4 MB.`);
  }
  const tipo = blob.type || mime;
  const dataUrl = (await leerComoDataUrl(blob)).replace(/^data:[^;,]*/, `data:${tipo}`);
  return { nombre, mime: tipo, tamano: blob.size, dataUrl };
}

export function descargar(nombre: string, contenido: Blob) {
  const url = URL.createObjectURL(contenido);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
