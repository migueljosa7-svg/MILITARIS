import { MIMES_PERMITIDOS, revisarContenido, TAMANO_MAXIMO, TAMANO_MAXIMO_ORIGINAL } from "./security/contenido";
import { nombreSeguro } from "./security/sanitizar";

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
  descargar(nombreSeguro(doc.nombre, doc.mime), dataUrlABlob(doc.dataUrl, doc.mime));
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

/**
 * Vuelve a dibujar la foto: la reduce y elimina TODOS sus metadatos (EXIF, incluida la posición GPS).
 * Si no se puede procesar, se rechaza: nunca se guarda la original.
 */
export async function limpiarImagen(original: Blob): Promise<Blob> {
  const NO_SE_PUEDE = new Error("No se ha podido procesar la imagen. Prueba con otra foto.");
  const mapa = await createImageBitmap(original).catch(() => null);
  if (!mapa) throw NO_SE_PUEDE;
  const escala = Math.min(1, 1600 / Math.max(mapa.width, mapa.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(mapa.width * escala));
  lienzo.height = Math.max(1, Math.round(mapa.height * escala));
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw NO_SE_PUEDE;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  mapa.close();
  const salida = await new Promise<Blob | null>((resolve) => lienzo.toBlob(resolve, "image/jpeg", 0.85));
  if (!salida) throw NO_SE_PUEDE;
  return salida;
}

export async function blobADataUrl(blob: Blob, mime: string): Promise<string> {
  return (await leerComoDataUrl(blob)).replace(/^data:[^,]*;base64,/, `data:${mime};base64,`);
}

export interface ArchivoLeido {
  nombre: string;
  mime: string;
  tamano: number;
  dataUrl: string;
}

export async function leerArchivo(archivo: File): Promise<ArchivoLeido> {
  let mime = archivo.type || (archivo.name.toLowerCase().endsWith(".txt") ? "text/plain" : "");
  if (!MIMES_PERMITIDOS.includes(mime)) {
    throw new Error("Formato no admitido. Usa una foto (JPG, PNG, WEBP), un PDF o un texto.");
  }
  if (archivo.size > TAMANO_MAXIMO_ORIGINAL) throw new Error("El archivo es demasiado grande.");
  const fallo = revisarContenido(new Uint8Array(await archivo.arrayBuffer()), mime);
  if (fallo) throw new Error(fallo);
  let blob: Blob = archivo;
  if (mime.startsWith("image/")) {
    blob = await limpiarImagen(archivo);
    mime = "image/jpeg";
  }
  if (blob.size > TAMANO_MAXIMO) {
    throw new Error(`El archivo ocupa ${formatoTamano(blob.size)}. El máximo en la demo es 4 MB.`);
  }
  return { nombre: nombreSeguro(archivo.name || "foto", mime), mime, tamano: blob.size, dataUrl: await blobADataUrl(blob, mime) };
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
