# Seguridad de MILITARIS

> **Esta versión es una demostración.** No está preparada para información oficial, personal ni clasificada,
> y **no cumple ni está certificada según el ENS** (Esquema Nacional de Seguridad).

## Qué protege ya esta versión

| Medida | Detalle |
|---|---|
| Política de contenido (CSP) | Todo desde el propio origen. `connect-src 'self'` impide que la app envíe datos a terceros; sin `object`, sin marcos externos |
| Cabeceras HTTP | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS, `Cross-Origin-Opener-Policy`; sin `X-Powered-By` |
| Permisos del navegador | Geolocalización, micrófono, pagos y USB bloqueados; cámara solo en el propio origen |
| Validación de escrituras | Cada cambio se limpia y pasa un esquema estricto (sin campos de más) antes de guardarse |
| Textos | Límites de longitud; se eliminan caracteres de control y de inversión de texto; React escapa la salida |
| Archivos | Máximo 4 MB; se comprueba el contenido real, no solo la extensión |
| Fotos | Se redibujan antes de guardarse: se eliminan los metadatos EXIF, incluida la posición GPS |
| PDF | Se rechazan los que declaran JavaScript, acciones de ejecución o archivos incrustados |
| Copias JSON | Tamaño máximo, esquema estricto, identificadores únicos, solo rutas internas; si algo falla no se cambia nada |
| Descargas | Nombres sin rutas y con la extensión que corresponde al contenido |
| Ubicación | Nunca se usa el GPS. El interruptor solo añade un texto inventado |

## Qué **no** protege (riesgos aceptados en la demo)

- **No hay autenticación.** Cualquiera puede elegir cualquier perfil.
- **Los permisos se comprueban solo en el navegador** y se pueden saltar con las herramientas de desarrollo.
- **Los datos no están cifrados** en IndexedDB ni en las copias JSON exportadas.
- **La auditoría no es inmutable:** se puede editar, borrar o sustituir importando una copia.
- La CSP permite `'unsafe-inline'` en scripts y estilos (necesario para las páginas estáticas), lo que reduce su protección frente a XSS.
- El filtro de PDF es básico: no detecta contenido comprimido u ofuscado. Los PDF e imágenes no pasan por antivirus y los metadatos de los PDF se conservan.
- La URL desplegada es pública salvo que se active la protección de despliegues en el alojamiento.

## Arquitectura preparada para la Fase 2

Los puntos de sustitución están en `src/lib/adapters/` y se eligen en `index.ts`:

| Contrato | Hoy (demo) | Fase 2 |
|---|---|---|
| `AuthProvider` | Selector de perfiles ficticios | Identidad centralizada (OIDC/SAML), doble factor, sesiones con caducidad |
| `StorageAdapter` | IndexedDB sin cifrar | API en servidor, cifrado en tránsito y en reposo, gestión de claves |
| `AuditLogger` | Registros en el navegador | Registro en servidor, solo de añadido, firmado y con retención |

Cambiar los adaptadores **no basta por sí solo**. En la Fase 2 además habrá que:

1. Llevar al servidor la lógica de `src/lib/acciones.ts` y repetir allí la validación (`src/lib/security/esquemas.ts`) y los permisos (**RBAC en servidor**).
2. Hacer asíncrona la consulta del directorio de personas: hoy `AuthProvider` la devuelve de memoria y parte de la interfaz usa `src/data/usuarios.ts` para mostrar nombres.
3. Sustituir `'unsafe-inline'` por una CSP con `nonce`.
4. Añadir análisis antimalware de archivos, limitación de peticiones, copias de seguridad y gestión de incidentes.
5. Categorizar el sistema, hacer el análisis de riesgos, redactar la declaración de aplicabilidad y superar la **auditoría ENS**; revisar además RGPD/LOPDGDD y el alojamiento autorizado por la organización.

## Comunicar un problema

Comunícalo en privado a quien mantiene el repositorio, no en una incidencia pública. No incluyas datos reales.
