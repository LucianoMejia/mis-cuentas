# Guía para montar Mis cuentas

Esta guía te lleva de cero a tener:

- **La página en GitHub Pages**, que es lo que abres en el celular, la tablet o el computador.
- **El servidor en Pterodactyl**: la API, las cuentas y los datos.
- **Actualizaciones automáticas**: cada `git push` publica la página y actualiza el servidor.

```
Celular / PC ──▶ Página en GitHub Pages ──https──▶ api.tudominio.com (proxy) ──▶ Pterodactyl ──▶ mis-cuentas ──▶ data/
                 lucianomejia.github.io/…                                        (IP:puerto)

git push a main ──▶ GitHub Actions ──┬─▶ publica la página en GitHub Pages
                                     └─▶ pruebas → compila → Release → sube a Pterodactyl → reinicia
```

Tiempo estimado: unos 45 minutos la primera vez.

> ¿Prefieres todo en Pterodactyl, sin GitHub Pages? Haz los pasos 1 a 5 y 7 a 10, deja vacía la variable «Página web (GitHub Pages)» y entra directamente por la dirección de tu servidor.

---

## 0. Lo que necesitas

- [ ] Un panel **Pterodactyl** (o Pelican) con acceso de **administrador** y al menos un nodo (Wings).
- [ ] Un **dominio** para el servidor, por ejemplo `api.tudominio.com`. GitHub Pages necesita que la API tenga **https**.
- [ ] Tu cuenta de **GitHub** con acceso a `LucianoMejia/mis-cuentas`.
- [ ] Saber si tu nodo es **x86 (amd64)** o **ARM (arm64)**. Si no sabes, casi seguro es amd64.

Recursos del servidor: **256 MB de RAM**, **1 GB de disco** y **50% de CPU**.

### Antes de empezar: ¿dónde vivirá la página?

El repositorio `mis-cuentas` es **privado**, y GitHub Pages en un repositorio privado **solo funciona con GitHub Pro** (o Team/Enterprise). Elige una opción; la configuras en el paso 6.

| Opción | Cuándo | Dirección de la página |
|---|---|---|
| **A. Repositorio aparte para la página** (recomendada si no tienes Pro) | Quieres que el código del servidor siga privado | `https://lucianomejia.github.io/mis-cuentas-web/` |
| **B. GitHub Pro** | Ya pagas Pro | `https://lucianomejia.github.io/mis-cuentas/` |
| **C. Hacer público este repositorio** | No te importa que el código sea visible (no contiene contraseñas ni datos) | `https://lucianomejia.github.io/mis-cuentas/` |

Con cualquiera de las tres puedes usar después un **dominio propio** para la página, como `cuentas.tudominio.com` (paso 6.4). Te lo recomiendo por seguridad.

---

## 1. Token de GitHub para que Pterodactyl descargue el código

Pterodactyl necesita un token **solo de lectura** para compilar el servidor al instalar.

1. GitHub → tu foto → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Token name:** `pterodactyl-mis-cuentas` · **Expiration:** 1 año.
3. **Repository access:** *Only select repositories* → `LucianoMejia/mis-cuentas`.
4. **Repository permissions → Contents:** `Read-only`. Nada más.
5. **Generate token** y copia el valor (`github_pat_...`).

> Solo se usa al **instalar o reinstalar**. Las actualizaciones automáticas no lo necesitan.

---

## 2. Importar el egg en Pterodactyl (una sola vez)

1. En GitHub abre `pterodactyl/egg-mis-cuentas.json` → **Download raw file**.
2. Panel → **Admin** → **Nests** → (opcional: **Create New** → `Apps`).
3. **Import Egg** → elige el archivo → **Associated Nest:** `Apps` → **Import**.

---

## 3. Crear el servidor

Panel → **Admin** → **Servers** → **Create New**.

- **Server Name:** `Mis cuentas` · **Owner:** tu usuario.
- **Node** y **Default Allocation:** un puerto libre, por ejemplo `IP:8080`. Anótalo.
- **Resources:** Memory `256` · Disk `1024` · CPU `50`.
- **Nest:** `Apps` · **Egg:** `Mis cuentas` · **Docker Image:** `Debian (ptero-eggs)`. Si tu panel es antiguo y no descarga la imagen, usa la de parkervcp.
- Deja **Skip Egg Install Script** sin marcar.

**Service Variables**

| Variable | Qué poner |
|---|---|
| Repositorio Git | `https://github.com/LucianoMejia/mis-cuentas` |
| Rama | `main` |
| Usuario de GitHub | `LucianoMejia` |
| Token de GitHub | el `github_pat_...` del paso 1 |
| Usuario administrador | `admin` (o el que prefieras) |
| Contraseña del administrador | 10 o más caracteres con letras y números (vacía = se genera y sale en la consola) |
| Dirección pública del servidor (https) | `https://api.tudominio.com` |
| Página web (GitHub Pages) | `https://lucianomejia.github.io`, o tu dominio propio del paso 6.4. **Solo esquema y dominio, sin ruta ni `/` final.** |
| Detrás de un proxy | `true` |
| Contacto para notificaciones | `mailto:tu-correo@ejemplo.com` |
| Zona horaria | `America/Bogota` |

**Create Server**. La instalación compila la app desde GitHub y tarda de 1 a 3 minutos.

---

## 4. Primer arranque

**Console** → **Start**. Debes ver:

```
 Cuenta de administrador creada
   Usuario:    admin
[Mis cuentas] Versión … lista en el puerto 8080 · https://api.tudominio.com
[Mis cuentas] Página web permitida en: https://lucianomejia.github.io
```

Prueba rápida: `http://IP:8080/salud` debe responder `{"ok":true,…}`.

> Si dejaste la contraseña vacía, cópiala de la consola **ahora**: no se vuelve a mostrar.

---

## 5. Dominio con https para el servidor

GitHub Pages es https, y el navegador **no deja** que una página https hable con un servidor `http://`. La API necesita su propio dominio con https. Elige **una** opción.

### Opción A: Cloudflare Tunnel (recomendada, sin abrir puertos)

Requisito: tu dominio usa los DNS de Cloudflare.

1. Cloudflare → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared** → nombre `mis-cuentas`.
2. Copia el comando de **Docker** y ejecútalo en el nodo (o en una máquina que llegue a `IP:8080`):
   ```bash
   docker run -d --restart unless-stopped --network host cloudflare/cloudflared:latest tunnel --no-autoupdate run --token TU_TOKEN
   ```
3. **Public Hostname:** subdominio `api`, dominio `tudominio.com`, **Service** `HTTP`, URL `IP:8080` (o `127.0.0.1:8080` si cloudflared corre en el mismo nodo).

### Opción B: Nginx Proxy Manager

1. DNS: registro **A** `api` → IP pública del servidor con Nginx Proxy Manager.
2. **Proxy Hosts → Add Proxy Host:** dominio `api.tudominio.com`, esquema `http`, IP del nodo, puerto `8080`, marca **Block Common Exploits**.
3. Pestaña **SSL:** **Request a new SSL Certificate**, **Force SSL** y **HTTP/2** → **Save**.

### Opción C: Caddy

```
api.tudominio.com {
    reverse_proxy IP_DEL_NODO:8080
}
```

### Comprobar

`https://api.tudominio.com/salud` debe responder `{"ok":true,…}` con candado. Si cambiaste alguna variable, **Restart** del servidor.

---

## 6. Publicar la página en GitHub Pages

### 6.1 Preparar dónde se publica

**Opción A: repositorio aparte (`mis-cuentas-web`)**

1. GitHub → **New repository** → nombre `mis-cuentas-web` → **Public** → marca **Add a README file** → **Create repository**.
2. En `mis-cuentas-web` → **Settings** → **Pages** → **Source:** *Deploy from a branch* → **Branch:** `main` / `/ (root)` → **Save**.
3. Crea un token para que `mis-cuentas` pueda publicar ahí: **Fine-grained tokens** → **Generate new token** → nombre `publicar-pagina` → **Only select repositories:** `mis-cuentas-web` → **Contents:** `Read and write` → **Generate**.
4. En `mis-cuentas` → **Settings** → **Secrets and variables** → **Actions**:
   - **Secrets** → `WEB_REPO_TOKEN` = el token del punto 3.
   - **Variables** → `WEB_REPO` = `LucianoMejia/mis-cuentas-web`.

**Opción B (GitHub Pro) u Opción C (repositorio público)**

1. Para la opción C: `mis-cuentas` → **Settings** → **General** → al final, **Change repository visibility** → **Public**.
2. `mis-cuentas` → **Settings** → **Pages** → **Source:** **GitHub Actions**.

### 6.2 Decirle a la página dónde está el servidor

`mis-cuentas` → **Settings** → **Secrets and variables** → **Actions** → **Variables** → **New repository variable**:

| Nombre | Valor |
|---|---|
| `API_URL` | `https://api.tudominio.com` (sin `/` al final) |

### 6.3 Publicar

`mis-cuentas` → **Actions** → **Publicar página (GitHub Pages)** → **Run workflow** → `main`.

Cuando termine en verde, abre la dirección de la página:
- Opción A: `https://lucianomejia.github.io/mis-cuentas-web/`
- Opciones B y C: `https://lucianomejia.github.io/mis-cuentas/`

A partir de ahí se republica sola cada vez que cambies algo en `public/`.

### 6.4 (Recomendado) Dominio propio para la página

Todas las páginas de GitHub Pages de tu cuenta comparten el mismo origen, `lucianomejia.github.io`. Si algún día publicas otra página ahí, podría leer la sesión guardada de Mis cuentas. Un dominio propio la aísla.

1. DNS: registro **CNAME** `cuentas` → `lucianomejia.github.io` (en Cloudflare, con la nube en **gris**, «DNS only»).
2. `mis-cuentas` → **Variables** → `PAGES_CNAME` = `cuentas.tudominio.com`.
3. Vuelve a correr **Publicar página**.
4. En el repositorio que sirve la página (`mis-cuentas-web` o `mis-cuentas`) → **Settings → Pages** → **Custom domain:** `cuentas.tudominio.com` → **Save** → espera y marca **Enforce HTTPS**.
5. En Pterodactyl → **Startup** → **Página web (GitHub Pages)** = `https://cuentas.tudominio.com` → **Restart**.

---

## 7. Despliegue automático del servidor

Con esto, cada push a `main` prueba, compila, publica un Release y actualiza Pterodactyl.

1. **Llave de API del panel:** Panel (vista de usuario) → tu ícono → **API Credentials** → descripción `GitHub Actions` → **Create** → copia `ptlc_...`.
   > Para más seguridad, crea un usuario aparte del panel con acceso solo a este servidor (como subusuario con permisos de *File* y *Control*) y genera la llave con él.
2. **ID del servidor:** en la URL del panel, `…/server/1a2b3c4d` → `1a2b3c4d`.
3. `mis-cuentas` → **Settings** → **Secrets and variables** → **Actions**:

| Tipo | Nombre | Valor |
|---|---|---|
| Secret | `PTERO_URL` | `https://panel.tudominio.com` (sin `/` final) |
| Secret | `PTERO_API_KEY` | `ptlc_...` |
| Secret | `PTERO_SERVER_ID` | `1a2b3c4d` |
| Variable | `PTERO_ENABLED` | `true` |
| Variable | `PTERO_ARCH` | solo si el nodo es ARM: `arm64` |

4. **Actions** → **Probar, publicar y desplegar** → **Run workflow**. Deben salir en verde **pruebas → compilar → desplegar**.

> El panel debe ser accesible desde internet. Si no lo es, actualiza con **Settings → Reinstall Server** (no borra `data/`).

---

## 8. Entrar y crear las cuentas

1. Abre la **página** (paso 6) → entra con el administrador.
2. **Ajustes:** cambia la contraseña si era temporal, activa el **PIN** y define tu **presupuesto**.
3. **Admin → Crear cuenta** para cada persona: usuario, nombre y **Generar** contraseña. Compártela por un medio privado; al entrar se le pedirá crear la suya.

Desde la consola de Pterodactyl también puedes usar `crear maria`.

---

## 9. Instalarla en el celular, la tablet y el computador

Siempre desde la **dirección de la página**.

**Android (Chrome):** menú ⋮ → **Instalar app** → ábrela desde el ícono → **Ajustes → Notificaciones en este equipo → Activar**.

**iPhone / iPad (Safari, iOS 16.4 o superior):** **Compartir → Agregar a pantalla de inicio** → ábrela **desde ese ícono** → **Ajustes → Notificaciones → Activar**.

**Computador (Chrome / Edge):** ícono de **Instalar** en la barra de direcciones → **Ajustes → Notificaciones → Activar**.

En **Ajustes**, el botón de notificaciones pasa a **Probar** y envía una de ejemplo.

---

## 10. Mantenimiento

**Comandos en la consola de Pterodactyl:** `ayuda`, `usuarios`, `crear <usuario> [admin]`, `clave <usuario>`, `desactivar <usuario>`, `activar <usuario>`, `sesiones`, `version`.

**Copias de seguridad:** Panel → **Schedules** → nueva tarea diaria (por ejemplo a las 3:00) con la acción **Create Backup**. Todos los datos están en `data/`. Para restaurar: **Stop**, restaura el backup, **Start**.

**Actualizar:** automático con cada push (pasos 6 y 7). Manual: **Reinstall Server** para el servidor y **Run workflow** en *Publicar página* para la página.

**Renovar tokens:** el de Pterodactyl (paso 1) solo se usa al reinstalar. El de `WEB_REPO_TOKEN` (opción A) se usa en cada publicación de la página: renuévalo antes de que venza.

---

## 11. Solución de problemas

| Síntoma | Qué revisar |
|---|---|
| La página dice «No hay conexión con el servidor» | 1) `API_URL` en GitHub es exactamente la dirección https del servidor. 2) «Página web (GitHub Pages)» en Pterodactyl es el origen de la página **sin ruta** (`https://lucianomejia.github.io`, no `…/mis-cuentas-web/`). 3) `https://api.tudominio.com/salud` abre con candado. Reinicia el servidor tras cambiar variables y vuelve a publicar la página tras cambiar `API_URL`. |
| «Origen no permitido» | Misma causa: el origen de la página no está en «Página web (GitHub Pages)». |
| El workflow de la página no corre | Falta la variable `API_URL`. Sin ella, el flujo no hace nada. |
| `publicar-en-otro-repo` falla con 403 | El token `WEB_REPO_TOKEN` no tiene **Contents: Read and write** sobre `mis-cuentas-web`, o venció. |
| `publicar` falla con «Pages not enabled» | En **Settings → Pages** del repositorio, la fuente debe ser **GitHub Actions** (opciones B y C). |
| La página carga sin estilos (404 en `styles.css`) | Espera 1 o 2 minutos tras publicar; si sigue, revisa que Pages sirva desde `main` / `root` (opción A). |
| La instalación en Pterodactyl falla en `git clone` | Token del paso 1 vencido o sin *Contents: Read-only*. |
| El servidor queda en «Starting» | Mira la consola; «No se pudo abrir el puerto» = asignación ocupada. |
| `cannot execute binary file` | Nodo ARM: `PTERO_ARCH=arm64` o **Reinstall**. |
| El despliegue del servidor falla con 401 o 403 | `PTERO_API_KEY` o `PTERO_SERVER_ID` incorrectos; `PTERO_URL` con `/` final. |
| No sale la opción de instalar o de notificaciones | Estás entrando por `http://` o por la IP. Usa la dirección https de la página. |
| En iPhone no llegan notificaciones | Agrégala a la pantalla de inicio y ábrela desde ese ícono (iOS 16.4 o superior). |
| En la actividad aparece siempre la IP del proxy | «Detrás de un proxy» = `true` y reinicia. |
| Olvidé la contraseña del administrador | Consola: `clave admin`. |

---

## 12. Lista de verificación final

- [ ] `https://api.tudominio.com/salud` responde con candado.
- [ ] La página abre desde GitHub Pages (o tu dominio propio) y puedo entrar.
- [ ] Cambié la contraseña del administrador y activé el PIN.
- [ ] Notificaciones activadas en el celular y **Probar** funcionó.
- [ ] Creé las cuentas de las demás personas.
- [ ] En **Actions**, los dos flujos en verde: *Publicar página* y *Probar, publicar y desplegar*.
- [ ] Backup diario programado en el panel.
- [ ] Puerto directo cerrado en el firewall (o usando Cloudflare Tunnel).
