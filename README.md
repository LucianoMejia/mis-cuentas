# Mis cuentas

App personal de finanzas: anotas ingresos y gastos en segundos (escribiendo o por voz), ves estadísticas del mes y recibes avisos.

Es un **monolito en Go**: **un solo servidor en Pterodactyl** sirve la página y la API desde el mismo ejecutable. Se usa desde el navegador y se puede **instalar como app** en celular, tablet y computador. La página es responsive: se adapta del celular más pequeño (360 px) al computador.

- Solo el administrador crea cuentas (no hay registro público).
- Cada persona ve únicamente sus propios movimientos.
- **Página pública en GitHub Pages** (`https://lucianomejia.github.io/mis-cuentas/`) y **monolito en el panel**: el servidor abre solo un túnel https gratis de Cloudflare (sin cuenta ni dominio) y la página lo usa. Tus datos siguen en el panel y piden usuario y contraseña.
- También se puede entrar directo al panel (`http://IP:puerto`), aunque sin https no hay micrófono, notificaciones ni instalación.

> **¿Primera vez?** Sigue la [guía paso a paso](docs/GUIA.md): Pterodactyl, dominio gratis con https, despliegue automático y app en el celular.

## Qué incluye

| Área | Detalle |
|---|---|
| Anotar | Monto, categoría con un toque, nota y fecha. Dictado por voz: «gasté 25 mil en almuerzo». Borrar con deshacer. |
| Inicio | Disponible del mes, ingresos, gastos, barra de presupuesto, lista por día. Selector de mes y año arriba para saltar a cualquier mes (los meses con movimientos llevan un punto). |
| Filtros | Búsqueda por nota o categoría, tipo (gastos o ingresos), categoría, periodo (mes, últimos 3 meses, año, todo o fechas), rango de montos y orden. Muestra los totales de lo filtrado y permite exportarlo a CSV. |
| Créditos | Préstamos, tarjetas y dinero que te deben: cuota calculada con la tasa efectiva anual, saldo pendiente, cuotas pagadas, próxima fecha de pago, historial de pagos. Cada pago puede anotarse solo como movimiento. Se cierran solos al terminar de pagar. |
| Estadísticas | Promedio diario, estimado al cierre, comparación con el mes anterior, tasa de ahorro, racha, últimos 6 meses, gasto por día, por categoría y por día de la semana. |
| Seguridad | Contraseñas con PBKDF2-SHA256, cookie `HttpOnly`/`SameSite=Strict`, límite de intentos, PIN, bloqueo automático, ocultar montos, registro de accesos con equipo e IP, cerrar sesiones a distancia. |
| Avisos | Notificaciones push (presupuesto al 80% y 100%, cuotas que vencen hoy o mañana, recordatorio diario si no anotaste nada) y avisos dentro de la app (también cuotas vencidas o que vencen en 3 días). |
| Administración | Crear cuentas, restablecer contraseñas, desactivar o borrar cuentas, actividad reciente. También por comandos en la consola del servidor. |
| Datos | Descarga en CSV para Excel. |

## Tecnologías

| Parte | Tecnología |
|---|---|
| Servidor | **Go 1.24**, solo la librería estándar (sin dependencias externas). Compila a un único ejecutable estático de ~7 MB. |
| Web | `net/http` de Go: la página va **incrustada en el ejecutable** (`embed`) y se sirve junto a la API REST en `/api`. |
| Datos | Archivos **JSON** en la carpeta `data/`, con escritura atómica (ver abajo). |
| Contraseñas y PIN | **PBKDF2-SHA256** con 600.000 iteraciones y sal aleatoria (`crypto/pbkdf2`). |
| Sesiones | Token aleatorio de 256 bits en cookie `HttpOnly`, `SameSite=Strict`, `Secure`; en el servidor se guarda solo su hash SHA-256. |
| Notificaciones | **Web Push** implementado a mano: cifrado RFC 8291 (ECDH P-256 + HKDF + AES-128-GCM) y firma VAPID (ECDSA P-256). |
| Página | HTML, CSS y JavaScript sin frameworks. **PWA** instalable: manifest y service worker (funciona sin conexión para abrir la app). |
| Voz | Web Speech API del navegador (dictado y lectura en voz alta). |
| Despliegue | Egg de **Pterodactyl** que compila desde GitHub; **GitHub Actions** prueba, compila, publica Releases y actualiza el servidor. |

### Cómo se guardan los datos

Todo vive **en tu servidor**, dentro de la carpeta `data/`:

```
data/
├── core.json        cuentas, ajustes, sesiones, suscripciones de notificaciones, claves del servidor
├── eventos.json     registro de actividad (últimos 5.000 eventos)
├── mov/
│   ├── 1.json       movimientos de la cuenta 1
│   └── 2.json       movimientos de la cuenta 2
└── cred/
    └── 1.json       créditos y pagos de la cuenta 1
```

- Mientras la app corre, los datos están en memoria. Cada cambio se escribe a disco al instante con **escritura atómica**: primero un archivo temporal, luego `fsync` y al final se renombra sobre el original. Así un apagón nunca deja un archivo a medias.
- Los archivos se crean con permisos `600`: solo el usuario del servidor puede leerlos.
- Las contraseñas y el PIN **no se guardan**, solo su hash. Tampoco se guardan los tokens de sesión, solo su hash.
- Los movimientos borrados se conservan 30 días (para poder deshacer) y luego se eliminan.
- **En el navegador no se guarda ningún dato financiero.** El service worker solo guarda los archivos de la página para abrirla rápido, y la sesión va en una cookie que el código de la página no puede leer.
- Copia de seguridad = copiar la carpeta `data/`. Las copias de seguridad de Pterodactyl ya la incluyen.

Este formato está pensado para uso personal o familiar: decenas de cuentas y miles de movimientos.

## Estructura del código

| Archivo | Qué hace |
|---|---|
| `main.go` | Arranque, apagado ordenado y primer administrador |
| `config.go` | Variables de entorno y `.env` |
| `store.go` | Almacenamiento en archivos JSON con escritura atómica |
| `security.go` | Contraseñas, sesiones, límite de intentos, cabeceras y protección CSRF |
| `api.go` | API REST (`/api/...`) y administración |
| `credits.go` | Créditos: cuota, pagos, saldo, vencimientos y avisos |
| `push.go` | Notificaciones Web Push y recordatorio diario |
| `console.go` | Comandos de la consola de Pterodactyl |
| `web.go` | Sirve la página incrustada en el ejecutable |
| `public/` | Página: HTML, CSS, JS, service worker, manifest e íconos |
| `pterodactyl/egg-mis-cuentas.json` | Egg para importar en el panel |
| `.github/workflows/deploy.yml` | Prueba, compila, publica el Release y actualiza Pterodactyl |
| `docs/GUIA.md` | Guía de instalación paso a paso |

## Desarrollo

```bash
go run .                 # http://localhost:3000
go test ./...            # pruebas
go vet ./...
go build -o mis-cuentas .
```

## Cómo está protegida

- Contraseñas y PIN con **PBKDF2-SHA256** (600.000 iteraciones) y sal aleatoria; nunca en texto plano.
- Sesión solo en cookie `HttpOnly`, `SameSite=Strict` y `Secure` (con https). El token se guarda solo como hash.
- La API no acepta llamadas desde otros sitios (sin CORS) y exige una cabecera propia más verificación de origen (protección CSRF).
- Límite de intentos: 5 por usuario y 20 por IP cada 15 minutos. Cinco PIN fallidos cierran la sesión.
- Cabeceras estrictas: CSP sin scripts externos, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` y HSTS con https.
- Las cuentas nuevas y las contraseñas restablecidas obligan a crear una contraseña propia al entrar.
- Registro de actividad con equipo e IP; puedes cerrar tus sesiones en otros equipos.
- El CSV protege contra fórmulas inyectadas al abrirlo en Excel.
