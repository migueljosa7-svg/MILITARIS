/* MILITARIS (demo) · Service worker: caché de la estructura de la app para usarla sin conexión.
   La aplicación registra «/sw.js?v=<compilación>», así cada despliegue renueva la caché. */
const VERSION = `militaris-${new URL(self.location.href).searchParams.get("v") ?? "1"}`;
const PAGINAS = ["/", "/fichaje", "/gestiones", "/documentos", "/perfil"];
const ARCHIVOS = [
  "/manifest.webmanifest",
  "/icons/icono.svg",
  "/icons/icono-192.png",
  "/icons/icono-512.png",
  "/icons/icono-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

/** Descarga cada página y todos los archivos de código y estilo que menciona. */
async function precargar() {
  const cache = await caches.open(VERSION);
  const recursos = new Set(ARCHIVOS);
  for (const ruta of PAGINAS) {
    const respuesta = await fetch(ruta, { cache: "reload" });
    if (!respuesta.ok) throw new Error(`No se pudo precargar ${ruta}`);
    const html = await respuesta.clone().text();
    for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s<>)]+\.(?:js|css|woff2?)/g)) recursos.add(m[0]);
    await cache.put(ruta, respuesta);
  }
  await cache.addAll([...recursos]);
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(precargar().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

/**
 * Red primero; si no llega en 3 s, la copia guardada.
 * La copia NO se actualiza aquí: solo al instalar una versión, junto con todos sus archivos.
 * Sustituirla en caliente dejaría sin conexión una página nueva sin su código.
 */
async function redPrimero(evento, ruta) {
  const cache = await caches.open(VERSION);
  const guardada = await cache.match(ruta);
  const red = fetch(evento.request);
  if (!guardada) {
    return red.catch(async (error) => {
      const reserva = await cache.match("/");
      if (reserva) return reserva;
      throw error;
    });
  }
  evento.waitUntil(red.catch(() => {}));
  const espera = new Promise((resolve) => setTimeout(() => resolve(guardada), 3000));
  return Promise.race([red, espera]).catch(() => guardada);
}

async function cachePrimero(peticion) {
  const cache = await caches.open(VERSION);
  const guardada = await cache.match(peticion);
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok) await cache.put(peticion, respuesta.clone());
  return respuesta;
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // La consulta (?tab=…) no cambia el HTML: se guarda y se busca solo por la ruta.
    if (PAGINAS.includes(url.pathname)) evento.respondWith(redPrimero(evento, url.pathname));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || ARCHIVOS.includes(url.pathname)) {
    evento.respondWith(cachePrimero(request));
  }
  // El resto (datos de navegación de Next) va siempre a la red; sin conexión,
  // Next recarga la página completa y se sirve la copia guardada.
});
