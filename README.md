# Mis cuentas

App personal de finanzas: anotas ingresos y gastos en segundos (escribiendo o por voz), ves estadísticas del mes y recibes avisos.

Es un **monolito en Go** que se compila en **un solo ejecutable** con la app web incluida. No usa librerías externas, solo la librería estándar de Go. Está pensado para **Pterodactyl**, se usa desde el navegador y se puede **instalar como app** en celular, tablet y computador.

- Solo el administrador crea cuentas (no hay registro público).
- Cada persona ve únicamente sus propios movimientos.
- Sin base de datos aparte: los datos se guardan en archivos dentro de `data/`, con escritura atómica.

Se puede montar de dos formas:

| Modo | Página | Servidor (API y datos) |
|---|---|---|
| **Separado** (recomendado) | GitHub Pages | Pterodactyl |
| Todo en uno | Pterodactyl | Pterodactyl |

En el modo separado la sesión viaja como token (`Authorization: Bearer`) y el servidor solo acepta la página que pongas en `ALLOWED_ORIGINS`. En el modo todo en uno se usa una cookie `HttpOnly`.

> **¿Primera vez?** Sigue la [guía paso a paso para montarlo todo](docs/GUIA.md): Pterodactyl, dominio https, despliegue automático y app en el celular.

## Qué incluye

| Área | Detalle |
|---|---|
| Anotar | Monto, categoría con un toque, nota y fecha. Dictado por voz: «gasté 25 mil en almuerzo». Borrar con deshacer. |
| Inicio | Disponible del mes, ingresos, gastos, barra de presupuesto, lista por día. |
| Estadísticas | Promedio diario, estimado al cierre, comparación con el mes anterior, tasa de ahorro, racha, últimos 6 meses, gasto por día, por categoría y por día de la semana. |
| Seguridad | Contraseñas con PBKDF2-SHA256 (600.000 iteraciones), cookie `HttpOnly`/`SameSite=Strict`, límite de intentos, PIN para bloquear la app, bloqueo automático, ocultar montos, registro de accesos con equipo e IP, cerrar sesiones a distancia. |
| Avisos | Notificaciones push (presupuesto al 80% y 100%, recordatorio diario si no anotaste nada) y avisos dentro de la app. |
| Administración | Crear cuentas, restablecer contraseñas, desactivar o borrar cuentas, actividad reciente. También por comandos en la consola del servidor. |
| Datos | Descarga en CSV para Excel. |

## Desplegar en Pterodactyl

### 1. Importar el egg (una sola vez)

En el panel de administración: **Nests → Import Egg** y sube [`pterodactyl/egg-mis-cuentas.json`](pterodactyl/egg-mis-cuentas.json).

El egg:
- Al **instalar**, descarga el código de GitHub y compila el ejecutable. No necesitas Go en tu máquina.
- Al **arrancar**, si hay una versión nueva subida por el despliegue automático (`mis-cuentas.new`), la pone en su lugar y la ejecuta.
- Usa la imagen `ghcr.io/ptero-eggs/yolks:debian`.

### 2. Crear el servidor

1. **Create Server** con el egg «Mis cuentas».
2. Asígnale un puerto (allocation). La app lo lee sola de `SERVER_PORT`.
3. Llena las variables de la pestaña **Startup**:

| Variable | Valor |
|---|---|
| Repositorio Git | `https://github.com/LucianoMejia/mis-cuentas` |
| Rama | `main` |
| Usuario / Token de GitHub | Solo si el repositorio es privado (token con permiso de lectura) |
| Usuario administrador | `admin` (o el que quieras) |
| Contraseña del administrador | Mínimo 10 caracteres con letras y números. Si la dejas vacía, se genera una. |
| Dirección pública (https) | `https://cuentas.tudominio.com` |
| Detrás de un proxy | `true` si usas Cloudflare, Nginx Proxy Manager o Caddy |
| Contacto para notificaciones | `mailto:tu-correo@ejemplo.com` |
| Zona horaria | `America/Bogota` |

4. Espera a que termine la instalación y pulsa **Start**. Verás:

```
 Cuenta de administrador creada
   Usuario:    admin
   Contraseña: (la de ADMIN_PASSWORD, o una generada)
[Mis cuentas] Versión v1.0.x lista en el puerto 25565
```

Si se generó la contraseña, aparece **una sola vez** y te pedirá cambiarla al entrar.

### 3. Ponerle https

Pterodactyl expone `IP:puerto`. Para tener `https://cuentas.tudominio.com`:

- **Cloudflare Tunnel** (sin abrir puertos): apunta el túnel a `http://IP:puerto`.
- **Nginx Proxy Manager** o **Caddy**: proxy hacia `IP:puerto` con certificado Let's Encrypt.

Después pon la dirección en «Dirección pública» y «Detrás de un proxy» en `true`, y reinicia.

> Sin https la app funciona, pero el navegador no permite notificaciones, ni instalarla como app, ni usar el micrófono.

### 4. Despliegue automático (cada `git push`)

El flujo [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), en cada push a `main`:

1. Corre las pruebas (`go vet` y `go test -race`).
2. Compila el ejecutable para Linux `amd64` y `arm64` y lo publica en **Releases**.
3. Si configuraste Pterodactyl, sube el ejecutable nuevo al servidor y lo reinicia.

Para activar el paso 3, en GitHub → **Settings → Secrets and variables → Actions**:

- **Secrets**
  - `PTERO_URL`: la dirección de tu panel, por ejemplo `https://panel.tudominio.com`
  - `PTERO_API_KEY`: una **Client API Key** (Panel → Account → API Credentials)
  - `PTERO_SERVER_ID`: el identificador corto del servidor (aparece en la URL del panel, por ejemplo `1a2b3c4d`)
- **Variables**
  - `PTERO_ENABLED` = `true`
  - `PTERO_ARCH` = `arm64` solo si tu nodo es ARM (por defecto `amd64`)

Sin esto, el flujo solo prueba y publica el Release. Otra forma de actualizar: **Settings → Reinstall Server** en el panel (vuelve a compilar desde GitHub y no toca `data/`).

### 5. Comandos en la consola

Escríbelos en la consola de Pterodactyl mientras la app corre:

| Comando | Qué hace |
|---|---|
| `ayuda` | Lista los comandos |
| `usuarios` | Muestra las cuentas |
| `crear <usuario> [admin]` | Crea una cuenta con contraseña temporal |
| `clave <usuario>` | Restablece la contraseña (genera una temporal y quita el PIN) |
| `desactivar <usuario>` / `activar <usuario>` | Bloquea o permite el acceso |
| `sesiones` | Sesiones abiertas |
| `version` | Versión instalada |
| `stop` | Apaga la app |

Si olvidas la contraseña del administrador: `clave admin`.

### 6. Copias de seguridad

Todo está en la carpeta `data/`:

```
data/core.json          cuentas, sesiones, notificaciones, configuración
data/eventos.json       registro de actividad
data/mov/<id>.json      movimientos de cada cuenta
```

Las copias de seguridad de Pterodactyl la incluyen. Para restaurar: detén el servidor, reemplaza `data/` y arranca.

## Instalar en celular, tablet o computador

Abre tu dirección pública y entra con tu cuenta:

- **Android (Chrome):** Ajustes de la app → «Instalar», o menú ⋮ → «Instalar app».
- **iPhone / iPad (Safari):** Compartir → «Agregar a pantalla de inicio». En iPhone las notificaciones funcionan solo al abrirla desde ese ícono (iOS 16.4 o superior).
- **Computador (Chrome / Edge):** ícono de instalar en la barra de direcciones.

Luego activa las notificaciones en **Ajustes → Notificaciones en este equipo**.

## Otras formas de correrla

```bash
# Con Go instalado
go run .                         # http://localhost:3000

# Ejecutable de Releases
chmod +x mis-cuentas-linux-amd64 && ./mis-cuentas-linux-amd64

# Docker
cp .env.example .env && docker compose up -d --build
```

## Desarrollo

```bash
go test ./...        # pruebas
go vet ./...
go build -o mis-cuentas .
```

| Archivo | Qué hace |
|---|---|
| `main.go` | Arranque, apagado ordenado y primer administrador |
| `config.go` | Variables de entorno y `.env` |
| `store.go` | Almacenamiento en archivos JSON con escritura atómica |
| `security.go` | Contraseñas, sesiones, límites, cabeceras y protección CSRF |
| `api.go` | API REST (`/api/...`) y administración |
| `push.go` | Notificaciones Web Push (RFC 8291 + VAPID) y recordatorio diario |
| `console.go` | Comandos de la consola |
| `web.go` | Sirve la app web incluida en el ejecutable |
| `public/` | App web instalable: HTML, CSS, JS, service worker e íconos |
| `pterodactyl/` | Egg para importar en el panel |
| `scripts/build-pages.sh` | Arma la página para GitHub Pages con la dirección de la API |
| `.github/workflows/pages.yml` | Publica la página en GitHub Pages |
| `.github/workflows/deploy.yml` | Prueba, compila y despliega el servidor en Pterodactyl |

## Cómo está protegida

- Contraseñas y PIN guardados con **PBKDF2-SHA256** (600.000 iteraciones) y sal aleatoria, nunca en texto plano.
- Sesión en cookie `HttpOnly`, `SameSite=Strict` y `Secure` (todo en uno) o token en cabecera `Authorization` (página en GitHub Pages). En el servidor el token se guarda solo como hash.
- CORS cerrado: solo la página de `ALLOWED_ORIGINS` puede llamar a la API; nunca se aceptan cookies entre sitios.
- En GitHub Pages la página lleva su propia política de seguridad (CSP) que solo permite hablar con tu API.
- Protección CSRF: cabecera propia obligatoria y verificación de origen.
- Límite de intentos: 5 por usuario y 20 por IP cada 15 minutos. Cinco PIN fallidos cierran la sesión y obligan a usar la contraseña.
- Cabeceras estrictas: CSP sin scripts externos, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` y HSTS con https.
- Las cuentas nuevas y las contraseñas restablecidas obligan a crear una contraseña propia al entrar.
- Registro de actividad: inicios de sesión, fallos, cambios de PIN y de contraseña, con equipo e IP.
- Los archivos de datos se crean con permisos `600` (solo el dueño los lee).
- El CSV protege contra fórmulas inyectadas al abrirlo en Excel.
