import { detectarTipo, revisarContenido, TAMANO_MAXIMO, TAMANO_MAXIMO_ORIGINAL } from "./security/contenido";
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

/** Abre la imagen respetando su orientación; con un plan B para navegadores antiguos. */
async function abrirImagen(original: Blob): Promise<{ origen: CanvasImageSource; ancho: number; alto: number; cerrar: () => void }> {
  try {
    const mapa = await createImageBitmap(original, { imageOrientation: "from-image" });
    return { origen: mapa, ancho: mapa.width, alto: mapa.height, cerrar: () => mapa.close() };
  } catch {
    const url = URL.createObjectURL(original);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    return { origen: img, ancho: img.naturalWidth, alto: img.naturalHeight, cerrar: () => URL.revokeObjectURL(url) };
  }
}

/**
 * Vuelve a dibujar la foto: la reduce y elimina TODOS sus metadatos (EXIF, incluida la posición GPS).
 * Si no se puede procesar, se rechaza: nunca se guarda la original.
 */
export async function limpiarImagen(original: Blob): Promise<Blob> {
  const NO_SE_PUEDE = new Error("No se ha podido abrir la foto. Haz una captura de pantalla de la imagen y súbela.");
  const imagen = await abrirImagen(original).catch(() => null);
  if (!imagen || !imagen.ancho || !imagen.alto) throw NO_SE_PUEDE;
  const escala = Math.min(1, 1600 / Math.max(imagen.ancho, imagen.alto));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(imagen.ancho * escala));
  lienzo.height = Math.max(1, Math.round(imagen.alto * escala));
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw NO_SE_PUEDE;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen.origen, 0, 0, lienzo.width, lienzo.height);
  imagen.cerrar();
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

/** Los textos antiguos de Windows no vienen en UTF-8: se convierten en lugar de rechazarlos. */
function aTextoUtf8(bytes: Uint8Array<ArrayBuffer>): Blob {
  let texto: string;
  try {
    texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder("windows-1252").decode(bytes);
  }
  return new Blob([texto], { type: "text/plain" });
}

export async function leerArchivo(archivo: File): Promise<ArchivoLeido> {
  if (archivo.size === 0) throw new Error("El archivo está vacío. Elige otro o haz una foto.");
  if (archivo.size > TAMANO_MAXIMO_ORIGINAL) {
    throw new Error(`Pesa demasiado (${formatoTamano(archivo.size)}). Haz una foto del documento o envíalo en varias partes.`);
  }
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = detectarTipo(bytes);
  const esTexto = tipo === "otro" && (archivo.type === "text/plain" || /\.txt$/i.test(archivo.name)) && !bytes.includes(0);

  let blob: Blob;
  let mime: string;
  if (tipo === "imagen" || tipo === "heic") {
    try {
      blob = await limpiarImagen(archivo);
    } catch (error) {
      if (tipo !== "heic") throw error;
      throw new Error("Este formato de foto del iPhone (HEIC) no se puede abrir aquí. Haz una captura de pantalla de la foto y súbela.");
    }
    mime = "image/jpeg";
  } else if (tipo === "pdf" || esTexto) {
    mime = tipo === "pdf" ? "application/pdf" : "text/plain";
    blob = tipo === "pdf" ? archivo : aTextoUtf8(bytes);
    if (blob.size > TAMANO_MAXIMO) {
      throw new Error(`Pesa ${formatoTamano(blob.size)} y el máximo son ${formatoTamano(TAMANO_MAXIMO)}. Haz una foto de cada página.`);
    }
    const fallo = revisarContenido(new Uint8Array(await blob.arrayBuffer()), mime);
    if (fallo) throw new Error(fallo);
  } else {
    throw new Error(
      /\.(docx?|odt|xlsx?|pptx?|pages)$/i.test(archivo.name)
        ? "Los documentos de Word o Excel no se pueden subir. Guárdalo como PDF o haz una foto."
        : "Solo se pueden subir fotos y PDF. Conviértelo a PDF o haz una foto.",
    );
  }
  if (blob.size > TAMANO_MAXIMO) throw new Error("La foto sigue pesando demasiado. Haz una captura de pantalla y súbela.");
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
