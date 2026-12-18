# Guía para montar Mis cuentas

Esta guía va de cero a tener la app funcionando en tu Pterodactyl, con dominio https, actualizaciones automáticas desde GitHub e instalada en tu celular.

**No necesitas otro repositorio.** Todo vive en `LucianoMejia/mis-cuentas`: el servidor en Go, la app web, el egg de Pterodactyl y el despliegue automático.

```
Tu celular / PC ──https──▶ Proxy (Cloudflare / Nginx Proxy Manager / Caddy) ──▶ Pterodactyl (IP:puerto) ──▶ mis-cuentas
                                                                                                         └─ data/  (tus datos)
GitHub (push a main) ──▶ Actions: pruebas → compila → Release → sube a Pterodactyl → reinicia
```

Tiempo estimado: 30 a 45 minutos la primera vez.

---

## 0. Lo que necesitas

- [ ] Un panel **Pterodactyl** (o Pelican) con acceso de **administrador** y al menos un nodo (Wings).
- [ ] Un **dominio** (por ejemplo `tudominio.com`) donde puedas crear un subdominio como `cuentas.tudominio.com`.
- [ ] Tu cuenta de **GitHub** con acceso a `LucianoMejia/mis-cuentas`.
- [ ] Saber si tu nodo es **x86 (amd64)** o **ARM (arm64)**. Si no sabes, casi seguro es amd64. Los servidores ARM son, por ejemplo, Oracle Ampere o Raspberry Pi.

Recursos recomendados para el servidor: **256 MB de RAM**, **1 GB de disco** y **50% de CPU**. La app consume muy poco.

---

## 1. Token de GitHub para que Pterodactyl descargue el código

El repositorio es **privado**, así que Pterodactyl necesita un token **solo de lectura** para compilarlo al instalar.

1. GitHub → tu foto → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Token name:** `pterodactyl-mis-cuentas`.
3. **Expiration:** 1 año (o la que prefieras).
4. **Repository access:** *Only select repositories* → `LucianoMejia/mis-cuentas`.
5. **Permissions → Repository permissions → Contents:** `Read-only`. No marques nada más.
6. **Generate token** y copia el valor (empieza por `github_pat_...`). Guárdalo, no se vuelve a mostrar.

> El token solo se usa al **instalar o reinstalar**. Las actualizaciones automáticas no lo necesitan, porque GitHub sube el ejecutable directamente.

---

## 2. Importar el egg en Pterodactyl (una sola vez)

1. Descarga el egg: en GitHub abre `pterodactyl/egg-mis-cuentas.json` → botón **Download raw file**.
2. Panel → **Admin** (ícono de engranaje) → **Nests**.
3. (Opcional) **Create New** → nombre `Apps` para tenerlo ordenado.
4. Botón **Import Egg** → elige el archivo `egg-mis-cuentas.json` → **Associated Nest:** `Apps` (o el que quieras) → **Import**.

Verás el egg «Mis cuentas» con 10 variables y el comando de inicio:

```
if [ -f mis-cuentas.new ]; then mv -f mis-cuentas.new mis-cuentas; fi; chmod +x mis-cuentas; ./mis-cuentas
```

---

## 3. Crear el servidor

Panel → **Admin** → **Servers** → **Create New**.

**Core Details**
- **Server Name:** `Mis cuentas`
- **Server Owner:** tu usuario del panel

**Allocation Management**
- **Node:** tu nodo
- **Default Allocation:** un puerto libre, por ejemplo `IP:8080`. Anótalo; lo usarás en el paso 5.

**Application Feature Limits:** puedes dejar `0` bases de datos y `1` backup o más.

**Resource Management**
- Memory: `256` MB · Disk: `1024` MB · CPU: `50` %

**Nest Configuration**
- **Nest:** `Apps` · **Egg:** `Mis cuentas`
- **Docker Image:** `Debian (ptero-eggs)`. Si tu panel es antiguo y falla al descargar la imagen, usa `Debian (parkervcp, paneles antiguos)`.
- Deja **Skip Egg Install Script** sin marcar.

**Service Variables**

| Variable | Qué poner |
|---|---|
| Repositorio Git | `https://github.com/LucianoMejia/mis-cuentas` |
| Rama | `main` |
| Usuario de GitHub | `LucianoMejia` |
| Token de GitHub | el `github_pat_...` del paso 1 |
| Usuario administrador | `admin` (o el nombre que quieras usar para entrar) |
| Contraseña del administrador | Una contraseña de **10 o más caracteres con letras y números**. Si la dejas vacía, se genera una y aparece en la consola. |
| Dirección pública (https) | `https://cuentas.tudominio.com` (el dominio del paso 5) |
| Detrás de un proxy | `true` |
| Contacto para notificaciones | `mailto:tu-correo@ejemplo.com` |
| Zona horaria | `America/Bogota` |

Pulsa **Create Server**. La instalación compila la app desde GitHub y tarda de 1 a 3 minutos. Puedes ver el progreso en la consola del servidor.

---

## 4. Primer arranque

1. Entra al servidor (vista de usuario) → **Console** → **Start**.
2. Debes ver algo así:

```
==============================================================
 Cuenta de administrador creada
   Usuario:    admin
   Contraseña: (la de la variable ADMIN_PASSWORD)
==============================================================
[Mis cuentas] Versión 877b3ca lista en el puerto 8080 · https://cuentas.tudominio.com
[Mis cuentas] Escribe «ayuda» en esta consola para ver los comandos de administración.
```

3. El panel marcará el servidor como **Running** (detecta el texto «lista en el puerto»).
4. Prueba rápida, todavía sin dominio: abre `http://IP:8080` en el navegador. Debe aparecer la pantalla de inicio de sesión.

> Si dejaste la contraseña vacía, cópiala de la consola **ahora**: no se vuelve a mostrar. Al entrar, la app te pedirá cambiarla.

---

## 5. Dominio con https

Sin https la app funciona, pero el navegador **no permite** notificaciones, instalarla como app ni usar el micrófono. Elige **una** de estas opciones.

### Opción A: Cloudflare Tunnel (recomendada, sin abrir puertos)

Requisito: tu dominio usa los DNS de Cloudflare.

1. Cloudflare → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → tipo **Cloudflared** → nombre `mis-cuentas`.
2. Elige **Docker** y copia el comando. En la máquina del nodo (o cualquier máquina que llegue a `IP:8080`) ejecuta:
   ```bash
   docker run -d --restart unless-stopped --network host cloudflare/cloudflared:latest tunnel --no-autoupdate run --token TU_TOKEN
   ```
3. **Public Hostname:**
   - Subdomain: `cuentas` · Domain: `tudominio.com`
   - Service: **HTTP** · URL: `IP:8080` (la IP y el puerto de la asignación; si cloudflared corre en el mismo nodo, también sirve `127.0.0.1:8080` cuando la asignación usa `0.0.0.0`)
4. Guarda. En un minuto `https://cuentas.tudominio.com` abre la app.

### Opción B: Nginx Proxy Manager

1. En el DNS de tu dominio crea un registro **A**: `cuentas` → IP pública del servidor donde corre Nginx Proxy Manager.
2. Nginx Proxy Manager → **Hosts** → **Proxy Hosts** → **Add Proxy Host**:
   - Domain Names: `cuentas.tudominio.com`
   - Scheme: `http` · Forward Hostname/IP: IP del nodo · Forward Port: `8080`
   - Marca **Block Common Exploits**.
3. Pestaña **SSL** → **Request a new SSL Certificate** → marca **Force SSL** y **HTTP/2 Support** → acepta los términos → **Save**.

### Opción C: Caddy

DNS: registro **A** `cuentas` → IP del servidor con Caddy. En el `Caddyfile`:

```
cuentas.tudominio.com {
    reverse_proxy IP_DEL_NODO:8080
}
```

Recarga Caddy (`caddy reload`). El certificado se obtiene solo.

### Después de cualquier opción

1. Confirma que en **Startup** quedaron `Dirección pública = https://cuentas.tudominio.com` y `Detrás de un proxy = true`.
2. **Restart** del servidor.
3. (Recomendado) En el firewall del nodo, cierra el acceso directo al puerto `8080` desde internet y deja solo el proxy. Con Cloudflare Tunnel no necesitas abrir ningún puerto.

---

## 6. Despliegue automático desde GitHub

Con esto, cada `git push` a `main` prueba, compila, publica un Release y **actualiza tu servidor solo**.

### 6.1 Crear la llave de API del panel

1. Panel (vista de usuario) → tu ícono arriba a la derecha → **API Credentials**.
2. **Description:** `GitHub Actions mis-cuentas`. Deja **Allowed IPs** vacío (GitHub usa IPs variables).
3. **Create** y copia la llave (empieza por `ptlc_...`).

> Esta llave tiene los mismos permisos que tu usuario sobre tus servidores. Si te preocupa, crea un usuario aparte en el panel, dale acceso solo a este servidor como **subusuario** (permisos de *File* y *Control*) y genera la llave con ese usuario.

### 6.2 Encontrar el ID del servidor

Abre el servidor en el panel. La dirección se ve así: `https://panel.tudominio.com/server/1a2b3c4d`. El ID es **`1a2b3c4d`**.

### 6.3 Configurar GitHub

En `github.com/LucianoMejia/mis-cuentas` → **Settings** → **Secrets and variables** → **Actions**.

Pestaña **Secrets** → **New repository secret**:

| Nombre | Valor |
|---|---|
| `PTERO_URL` | `https://panel.tudominio.com` (sin `/` al final) |
| `PTERO_API_KEY` | `ptlc_...` |
| `PTERO_SERVER_ID` | `1a2b3c4d` |

Pestaña **Variables** → **New repository variable**:

| Nombre | Valor |
|---|---|
| `PTERO_ENABLED` | `true` |
| `PTERO_ARCH` | solo si tu nodo es ARM: `arm64` |

### 6.4 Probarlo

GitHub → **Actions** → **Probar, publicar y desplegar** → **Run workflow** → `main`.

Debes ver los tres pasos en verde: **pruebas → compilar → desplegar**. En la consola de Pterodactyl aparecerá el reinicio y la nueva versión: `Versión v1.0.N lista en el puerto…`.

> El panel debe ser accesible desde internet para que GitHub pueda subir el archivo. Si tu panel solo está en una red privada, usa la opción **Reinstall Server** del panel para actualizar (vuelve a compilar desde GitHub y no toca tus datos).

---

## 7. Entrar y crear las cuentas

1. Abre `https://cuentas.tudominio.com` → entra con el administrador.
2. **Ajustes:**
   - **Contraseña → Cambiar** si usaste una temporal.
   - **PIN de la app → Activar** (4 dígitos).
   - **Presupuesto** del mes.
3. Pestaña **Admin → Crear cuenta** para cada persona: usuario, nombre y **Generar** contraseña temporal. Comparte usuario y contraseña por un medio privado. Al entrar, se le pedirá crear su propia contraseña.

También puedes crear cuentas desde la consola de Pterodactyl con `crear maria`.

---

## 8. Instalarla en el celular, la tablet y el computador

**Android (Chrome)**
1. Abre `https://cuentas.tudominio.com` e inicia sesión.
2. Menú ⋮ → **Instalar app** (o **Ajustes → Instalar en este equipo**).
3. Ábrela desde el ícono → **Ajustes → Notificaciones en este equipo → Activar** → Permitir.

**iPhone / iPad (Safari, iOS 16.4 o superior)**
1. Abre la dirección en **Safari** e inicia sesión.
2. Botón **Compartir** → **Agregar a pantalla de inicio** → **Agregar**.
3. **Abre la app desde ese ícono** (no desde Safari) → **Ajustes → Notificaciones → Activar** → Permitir.

**Computador (Chrome o Edge)**
1. Abre la dirección → ícono de **Instalar** en la barra de direcciones.
2. **Ajustes → Notificaciones → Activar**.

Prueba: en **Ajustes**, el botón de notificaciones pasa a decir **Probar** y envía una de ejemplo.

---

## 9. Uso diario y mantenimiento

**Comandos en la consola de Pterodactyl**

| Comando | Qué hace |
|---|---|
| `ayuda` | Lista de comandos |
| `usuarios` | Cuentas existentes |
| `crear <usuario> [admin]` | Crea una cuenta con contraseña temporal |
| `clave <usuario>` | Nueva contraseña temporal (y quita el PIN) |
| `desactivar <usuario>` / `activar <usuario>` | Bloquea o permite el acceso |
| `sesiones` | Quién tiene sesión abierta y desde dónde |
| `version` | Versión instalada |

**Copias de seguridad**
- Panel → **Backups** → **Create Backup**. Programa una diaria en **Schedules**: *Create Backup*, todos los días a las 3:00.
- Todos los datos están en `data/` (`core.json`, `eventos.json` y la carpeta `mov/`).
- Para restaurar: **Stop** → restaura el backup (o reemplaza `data/` en **Files**) → **Start**.

**Actualizar la app**
- Automático: cada push a `main` (si configuraste el paso 6).
- Manual: **Settings → Reinstall Server**. Recompila desde GitHub y **no borra `data/`**.

**Renovar el token de GitHub:** cuando venza, crea uno nuevo (paso 1) y cámbialo en **Startup → Token de GitHub**. Solo se usa al reinstalar.

---

## 10. Solución de problemas

| Síntoma | Qué revisar |
|---|---|
| La instalación falla en `git clone` | Token de GitHub vencido o sin permiso *Contents: Read-only* sobre el repositorio; usuario mal escrito. |
| El servidor queda en «Starting» para siempre | Revisa la consola: si dice «No se pudo abrir el puerto», la asignación está en uso. Cambia la asignación. |
| `./mis-cuentas: cannot execute binary file` | El nodo es ARM: pon `PTERO_ARCH=arm64` en GitHub y vuelve a desplegar, o usa **Reinstall** (compila para la arquitectura correcta). |
| El despliegue falla con 401 o 403 | `PTERO_API_KEY` incorrecta o sin acceso al servidor; `PTERO_URL` con `/` al final. |
| El despliegue falla en «Subir» | El panel o Wings no son accesibles desde internet, o el certificado de Wings no es válido. Usa **Reinstall** para actualizar. |
| No aparece la opción de instalar o de notificaciones | Estás entrando por `http://` o por la IP. Usa la dirección `https://`. |
| En iPhone no llegan notificaciones | Debe estar agregada a la pantalla de inicio y abierta desde ese ícono, con iOS 16.4 o superior. |
| «Origen no permitido» al iniciar sesión | La «Dirección pública» no coincide con el dominio que usas, o el proxy cambia el `Host`. Revisa que sea exactamente `https://cuentas.tudominio.com`. |
| En «Actividad» todas las IP son la del proxy | Pon «Detrás de un proxy» en `true` y reinicia. |
| Olvidé la contraseña del administrador | Consola: `clave admin` → copia la temporal → entra y cámbiala. |
| Alguien olvidó su PIN | Que pulse **Salir** en la pantalla del PIN y entre con su contraseña; desde **Ajustes** puede quitarlo o cambiarlo. |

---

## 11. Lista de verificación final

- [ ] `https://cuentas.tudominio.com` abre con candado.
- [ ] Entré como administrador y cambié la contraseña.
- [ ] PIN activado.
- [ ] Notificaciones activadas en el celular y el botón **Probar** funcionó.
- [ ] Creé las cuentas de las demás personas.
- [ ] GitHub Actions en verde con el paso **desplegar**.
- [ ] Backup diario programado en el panel.
- [ ] Puerto directo cerrado en el firewall (o usando Cloudflare Tunnel).
