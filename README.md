# MILITARIS (demostración)

PWA para resolver gestiones administrativas cotidianas en pocos pasos, desde el móvil o el ordenador.

> **Entorno de demostración.** Todas las personas, unidades, destinos, tarifas y documentos son ficticios.
> No hay backend, ni autenticación real, ni cifrado, ni conexión con ningún sistema oficial. La ubicación (GPS)
> es opcional, está apagada de serie y solo se usa si la persona la activa.
> No introduzcas información real. Ver [SECURITY.md](SECURITY.md).

## 1. Qué incluye

| Sección | Funciones |
|---|---|
| **Inicio** `/` | Cambio de perfil demo, estado de jornada y botón de fichaje protagonistas, 4 acciones y ayuda, novedades y pendientes, instalación |
| **Fichaje** `/fichaje` | Entrada, pausa, reanudar y salida; correcciones con aprobación; resumen semanal y mensual; justificante (pantalla, imprimir/PDF, descarga HTML, guardar en Documentos); historial filtrable |
| **Gestiones** `/gestiones` | Bandeja única, solicitudes (borrador, envío, seguimiento, adjuntos), comisiones y dietas con cálculo orientativo, calendario con recordatorios, panel de responsables (aprobaciones, personal, informes CSV, auditoría) |
| **Documentos** `/documentos` | Subida y captura con cámara en 2 pasos, 4 plantillas, tipos y etiquetas, búsqueda, vista previa, reutilización en solicitudes, comisiones y correos |
| **Perfil** `/perfil` | Datos ficticios, mensajes simulados, ayuda guiada (reglas fijas, sin IA externa) y Ajustes: tamaño de letra, ubicación, instalación y copias |

**Automatizaciones simuladas:** al enviar una solicitud o comisión se crean la entrada en la bandeja (solicitante y responsable), el hito en el calendario y el registro de auditoría. Al resolverla se avisa al solicitante; si es una corrección aprobada, se actualiza el historial de fichajes. Al fichar salida se actualiza el resumen y se ofrece el justificante.

**Pensada para quien se agobia:** solicitudes en 2 pasos y viajes en 3 con textos ya escritos, botones de al menos 48 px, y después de cada acción un mensaje que dice qué ha pasado.

**Ubicación opcional:** apagada de serie. Se activa en Fichaje o en Perfil → Ajustes. Se pide solo al fichar o al pulsar un botón (nunca en segundo plano), se guarda redondeada (unos 100 m) y se borra en un toque. Si se deniega o falla, se ficha igual.

**Letra:** normal, grande o muy grande. Antes de borrar algo o de salir con cambios sin guardar, la app pregunta; si un formulario desaparece por el botón «atrás», se guarda como borrador.

**Red de seguridad:** un fichaje se puede deshacer durante 5 minutos; aprobar y rechazar piden confirmación. Las correcciones admiten turnos de noche, y una guardia de 24 h no se da por olvidada (el límite son 26 h).

**Perfiles de prueba:** Lucía (Tropa/Marinería), Marcos (Suboficial/Oficial), Elena (Mando/Responsable) y Pablo (Tropa).

## 2. Estructura

```
public/            manifest.webmanifest · sw.js · icons/
scripts/           generar-iconos.mjs (regenera los PNG desde el SVG)
src/
  app/             layout, estilos y las 5 rutas
  types/           modelos TypeScript
  data/            seedData · usuarios · catálogos · plantillas
  lib/             db (IndexedDB) · copia (validación de JSON) · acciones (lógica y automatizaciones)
                   validacion · fichaje · fechas · comisiones · justificante · mensajes · pwa
                   asistente · busqueda · archivos · ubicacion · ids · utils
  lib/adapters/    AuthProvider · StorageAdapter · AuditLogger (sustituibles en la Fase 2)
  lib/security/    esquemas · saneado de textos · comprobación de archivos
  components/
    ui/            shadcn/ui (ajustados para uso táctil)
    store/         estado global y persistencia
    layout/        cabecera, navegación inferior/lateral, selector de perfil
    comunes/       formularios, diálogos, adjuntos, hooks
    inicio/ fichaje/ gestiones/ documentos/ perfil/
```

## 3. Ejecución en local

Requiere Node.js 20.9 o superior.

```bash
npm install
npm run dev       # desarrollo en http://localhost:3000 (sin service worker)

npm run lint
npm run build
npm start         # producción en http://localhost:3000 (PWA completa)
```

## 4. Probar la PWA

El service worker y la instalación exigen **HTTPS o `localhost`**, y solo se activan en producción.

**Ordenador (Chrome / Edge)**
1. `npm run build` y `npm start`, abre `http://localhost:3000`.
2. Instala desde el botón «Instalar aplicación» o el icono de la barra de direcciones.
3. En DevTools → *Application* revisa el manifest y el service worker. En *Network* marca *Offline* y recarga.

**Móvil**
Abrir la IP de tu PC (`http://192.168.x.x:3000`) sirve para ver la interfaz, pero **no** permite instalar ni usar sin conexión. Para eso usa el despliegue en Vercel (HTTPS).
- **Android / Chrome:** botón «Instalar aplicación», o menú ⋮ → «Instalar aplicación».
- **iPhone / Safari:** Compartir → «Añadir a pantalla de inicio».

## 5. Desplegar en Vercel

Con la CLI, desde la carpeta del proyecto:

```bash
npx vercel          # primera vez: inicia sesión y crea el proyecto (vista previa)
npx vercel --prod   # publica en producción
```

O desde la web: sube el proyecto a un repositorio de GitHub, en vercel.com pulsa *Add New → Project*, impórtalo y pulsa *Deploy* (detecta Next.js; no hacen falta variables de entorno).

La URL desplegada es accesible para quien la tenga salvo que actives *Deployment Protection*. La app pide no ser indexada por buscadores.
La política de contenido bloquea la barra de comentarios que Vercel añade a las vistas previas; no afecta a la app.

## 6. Lista de comprobación funcional

- [ ] Elegir perfil en la bienvenida y cambiarlo desde Inicio, cabecera y Perfil.
- [ ] Fichar entrada → pausa → volver → salida y ver el justificante.
- [ ] Imprimir o guardar en PDF el justificante.
- [ ] Cerrar el navegador, reabrir y comprobar que los datos siguen.
- [ ] Pedir una corrección con salida anterior a la entrada (debe avisar) y después una válida.
- [ ] Crear vacaciones con fin anterior al inicio y con fechas solapadas (deben avisar).
- [ ] Enviar una solicitud y verla en Bandeja, Calendario y Auditoría.
- [ ] Como Mando: aprobar, devolver y rechazar (las dos últimas exigen comentario).
- [ ] Preparar un viaje con vehículo propio y revisar el cálculo.
- [ ] Hacer una foto con el móvil, subir un PDF, buscar y previsualizar.
- [ ] Intentar subir un Word: debe explicar que hay que pasarlo a PDF o hacer una foto.
- [ ] Cambiar la clasificación de un documento, guardar y usarlo en un viaje.
- [ ] Activar la ubicación, aceptar el permiso, fichar y borrarla. Repetir denegando el permiso.
- [ ] Poner la letra «Muy grande» y recorrer las secciones.
- [ ] Fichar salida y deshacerla.
- [ ] Empezar una solicitud y pulsar «atrás»: debe quedar como borrador.
- [ ] Corregir un turno de 22:00 a 06:00.
- [ ] Como Mando, aprobar (pide confirmación) y ver un adjunto.
- [ ] Usar una plantilla en una solicitud y en un correo.
- [ ] Preguntar al asistente «quiero vacaciones» y revisar datos que faltan.
- [ ] Crear un recordatorio y marcarlo como hecho.
- [ ] Exportar JSON, restablecer e importar la copia.
- [ ] Instalar la app, activar modo avión y recorrer las 5 secciones.

## 7. Límites de esta versión

- Los datos viven solo en el navegador, **sin cifrar**. Borrar los datos del sitio los elimina.
- La app instalada en iPhone guarda sus datos aparte de Safari.
- Los roles son un selector: no protegen nada.
- La auditoría es ilustrativa y puede modificarse.
- Máximo 8 MB por archivo. Las fotos se reducen y se guardan como JPG sin metadatos.
- Correos, aprobaciones, tarifas y asistente son simulados. La ubicación, si se activa, es real.

Antes de usar datos reales haría falta, como mínimo: backend, autenticación robusta, control de permisos en servidor, cifrado, auditoría inalterable y las autorizaciones y homologaciones que exija la organización.
