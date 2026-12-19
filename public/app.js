'use strict';
(() => {
const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const ICON_TRASH = '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>';

/* ================= tema ================= */
const mq = matchMedia('(prefers-color-scheme: dark)');
const theme = () => document.body.classList.toggle('dark', mq.matches);
theme(); mq.addEventListener?.('change', theme);

/* ================= datos fijos ================= */
/* Categorías: las de siempre, o las tuyas (Ajustes → Categorías). */
const DEF_KW = {
  g: {
    Comida: 'comida comid comer comi almor desayun cena cene restaura rappi domicil cafe tinto pizza hamburgues perro corrientazo empanad arepa onces pan panaderia pandebono bunuelo galguer mecato snack helado postre pollo pollito frisby kfc mcdonald burger subway crepes sushi asado bandeja menu lonchera merienda jugo gaseosa almuerzo',
    Mercado: 'mercado mercad supermercad exito d1 carulla olimpica jumbo fruver tienda ara isimo makro surtimax euro mercaderia viveres verdura fruta carne huevo leche arroz',
    Transporte: 'transporte uber didi taxi bus buseta transmilenio sitp metro metrocable gasolin tanque peaje parqueader parqueo pasaje moto cabify indriver picap beat bicicleta patineta tren vuelo avion tiquete aerolinea soat tecnomecanica lavada lavadero llanta taller mecanico',
    Casa: 'casa arriendo arrend hipoteca administracion apartamento aseo muebl electrodomest ferreteria reparacion plomero cerrajero decoracion sabanas cocina',
    Servicios: 'servicio luz agua gas internet celular recibo factura claro movistar tigo wom etb energia enel epm vanti acueducto plan datos recarga minutos telefono',
    Salud: 'salud drogueria farmacia medic medicina eps odontolog dentista cita examen laboratorio clinica hospital pastilla remedio gafas optica terapia psicolog vacuna gimnasio gym',
    Salidas: 'salida salir cine fiesta bar cerveza pola guaro aguardiente trago rumba discoteca concierto viaje paseo hotel boleta entrada teatro parque juego bolos karaoke',
    Ropa: 'ropa zapato tenis camisa camiseta pantalon jean vestido chaqueta buzo medias falda peluqueria barberia corte manicure unas maquillaje perfume accesorio',
    Suscripciones: 'suscripcion netflix spotify disney youtube prime amazon icloud chatgpt claude hbo max paramount crunchyroll xbox playstation apple deezer canva office',
    Deudas: 'deuda tarjeta cuota prestamo credito abono banco interes',
    Ahorro: 'ahorro ahorre ahorrar cdt inversion invert bolsillo alcancia fondo',
  },
  i: {
    Salario: 'salario sueldo nomina quincena prima pago mensual',
    Extra: 'extra freelance honorario bono trabajo propina comision regalo premio reembolso devolucion',
    Ventas: 'vendi venta vender vendimos',
  },
};
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (s) => plain(s).split(/[^a-z0-9ñ]+/).filter(Boolean);
const DEF_CATS = {
  g: [['Comida', '#FF375F'], ['Mercado', '#30B0C7'], ['Transporte', '#0071E3'], ['Casa', '#AF52DE'], ['Servicios', '#FF9F0A'], ['Salud', '#34C759'], ['Salidas', '#FF453A'], ['Ropa', '#BF5AF2'], ['Suscripciones', '#5E5CE6'], ['Deudas', '#8E8E93'], ['Ahorro', '#248A3D'], ['Otros', '#A2845E']],
  i: [['Salario', '#248A3D'], ['Extra', '#30B0C7'], ['Ventas', '#0071E3'], ['Otros', '#A2845E']],
};
const defaultCats = () => ['g', 'i'].flatMap((t) => DEF_CATS[t].map(([nombre, color]) => ({ nombre, tipo: t, color, icono: ICONS.iconFor('', nombre), palabras: (DEF_KW[t] || {})[nombre] || '' })));
const catList = (t) => ((S.aj && S.aj.categorias && S.aj.categorias.length) ? S.aj.categorias : defaultCats()).filter((c) => !t || c.tipo === t);
const CATS = { get g() { return catList('g').map((c) => [c.nombre, c.color]); }, get i() { return catList('i').map((c) => [c.nombre, c.color]); } };
// Las categorías que creaste tú se revisan primero: si dices «gym» y tienes «Gimnasio», gana la tuya.
const isDefaultCat = (t, n) => DEF_CATS[t].some(([x]) => x === n);
// Palabras que se reconocen solas para una categoría nueva, según su nombre: crear «Tutoría» ya entiende «clase», «alumno», «enseñé»…
const AUTO_KW = [
  [/tutor|clase|profe|ensen|docen|curso|alumn|monitor/, 'tutoria tutorias tutor clase clases profe profesor ensene ensenar alumno alumnos estudiante estudiantes curso cursos monitoria asesoria refuerzo'],
  [/gym|gimnas|deport|fitness|crossfit|pesas|entren/, 'gym gimnasio pesas crossfit entreno entrenamiento entrenador deporte mensualidad proteina cancha futbol natacion'],
  [/mascot|perr|gat|veterin/, 'mascota perro perra gato gata veterinario veterinaria concentrado purina croquetas arena peluqueria vacuna'],
  [/estudi|univer|colegi|educa|matricul|semestre/, 'universidad u colegio matricula semestre libros fotocopias cuaderno estudio pension curso'],
  [/viaj|vacacion|turism|paseo|hotel|vuelo/, 'viaje vacaciones paseo hotel hostal vuelo tiquete tiquetes avion airbnb maleta'],
  [/carro|moto|vehicul|gasolin|parque|taller/, 'carro moto gasolina tanqueada tanquear parqueadero peaje taller lavada soat aceite llantas mecanico'],
  [/beb|hij|ninos|panal|guarder/, 'bebe hijo hija ninos panales panal guarderia jardin leche formula juguetes'],
  [/regal|cumple|navidad|detalle/, 'regalo regalos cumpleanos cumple navidad detalle sorpresa aguinaldo'],
  [/belleza|pelo|peluq|unas|barber|cuidado/, 'peluqueria barberia corte pelo unas manicure maquillaje crema cuidado'],
  [/tecno|celular|compu|internet|plan|datos/, 'celular computador portatil internet datos plan recarga audifonos cargador'],
  [/freelanc|proyecto|cliente|diseno|program|consult|honorar/, 'freelance proyecto cliente clientes diseno programacion pagina consultoria honorarios factura'],
  [/arriend|renta|alquil|inquilin/, 'arriendo renta alquiler inquilino inquilinos arrendatario canon'],
  [/invers|accion|cripto|bitcoin|cdt|rendim|dividend|interes/, 'inversion inversiones acciones cripto bitcoin cdt rendimiento rendimientos dividendos intereses'],
  [/negoci|venta|tienda|emprend|producto/, 'negocio ventas venta vendi tienda emprendimiento producto productos pedido pedidos cliente'],
  [/famil|mama|papa|herman/, 'familia mama papa hermano hermana abuela abuelo tia tio'],
  [/donac|iglesia|diezmo|ofrend|caridad/, 'donacion iglesia diezmo ofrenda caridad fundacion'],
  [/impuest|dian|predial|tribut/, 'impuesto impuestos dian predial renta declaracion'],
  [/segur|poliza/, 'seguro poliza soat seguros'],
  [/bar|rumba|trago|cerve|fiesta/, 'bar rumba trago tragos cerveza cervezas fiesta discoteca guaro'],
  [/caf|panad|snack|onces|antoj/, 'cafe tinto panaderia pan onces snack antojo galletas empanada'],
  [/music|guitarr|instrument|concierto/, 'musica guitarra instrumento clases concierto spotify'],
  [/libro|lectura|libreri/, 'libro libros lectura libreria kindle'],
  [/jueg|gamer|videojueg|consola|steam/, 'juego juegos videojuego consola steam playstation xbox nintendo'],
];
const STOPW = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'o', 'u', 'en', 'con', 'para', 'por', 'mi', 'mis', 'un', 'una', 'al', 'a']);
const autoWords = (nombre) => { const n = plainName(nombre); return AUTO_KW.filter(([re]) => re.test(n)).map(([, w]) => w).join(' '); };
const nameWords = (nombre) => plainName(nombre).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !STOPW.has(w)).join(' ');
const kwFor = (t) => Object.fromEntries(catList(t).slice().sort((a, b) => isDefaultCat(t, a.nombre) - isDefaultCat(t, b.nombre)).map((c) => [c.nombre, [c.palabras || '', nameWords(c.nombre), isDefaultCat(t, c.nombre) ? '' : autoWords(c.nombre)].join(' ').replace(/\s+/g, ' ').trim()]));
const KW = { get g() { return kwFor('g'); }, get i() { return kwFor('i'); } };
const plainName = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const catIcon = (t, n) => { const c = catList(t).find((x) => x.nombre === n) || catList().find((x) => x.nombre === n); return ICONS.iconFor(c?.icono, n); };
const color = (t, c) => (CATS[t]?.find((x) => x[0] === c) || [0, '#8E8E93'])[1];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const fmt = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const money = (n) => fmt.format(Math.round(n));
const short = (n) => (n >= 1e6 ? (n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' mil' : String(Math.round(n)));
const digits = (s) => Number(String(s).replace(/\D/g, '')) || 0;
const group = (n) => (n ? new Intl.NumberFormat('es-CO').format(n) : '');
const pad2 = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const today = () => ymd(new Date());
const mkey = (y, m) => y + '-' + pad2(m + 1);
const prevKey = (y, m) => (m ? mkey(y, m - 1) : mkey(y - 1, 11));
const when = (ts) => new Date(ts).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/* ================= estado ================= */
const S = { cred: { creditos: [], pagos: [] }, me: null, aj: {}, items: [], type: 'g', cat: null, tab: 'inicio', locked: false, view: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })(), seg: null, pushKey: null };

/* ================= API ================= */
// En el panel, la página y la API viven en el mismo servidor: la sesión va en una cookie HttpOnly.
// En GitHub Pages la API está en otro dominio (config.json dice cuál) y la sesión va en Authorization.
const BASE = new URL('.', (document.querySelector('script[src*="app.js"]') || {}).src || location.href).pathname;
const CFG = { api: '' };
const remote = () => !!CFG.api;
const TOK = {
  read() { try { const v = JSON.parse(localStorage.getItem('mc_tokens') || '{}'); return { a: v.a || '', o: Array.isArray(v.o) ? v.o : [] }; } catch { return { a: '', o: [] }; } },
  write(v) { try { localStorage.setItem('mc_tokens', JSON.stringify(v)); } catch {} },
  active() { return this.read().a; },
};
async function loadConfig() {
  try {
    const r = await fetch(BASE + 'config.json?t=' + Date.now(), { cache: 'no-store' });
    if (r.ok) { const c = await r.json(); CFG.api = String(c.api || '').replace(/\/+$/, ''); CFG.web = String(c.web || ''); CFG.webFecha = String(c.webFecha || ''); }
  } catch {}
}
class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function apiFetch(method, url, body, token) {
  const headers = { 'X-MC': '1' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const tk = token || (remote() ? TOK.active() : '');
  if (tk) headers.Authorization = 'Bearer ' + tk;
  try {
    return await fetch(CFG.api + '/api' + url, { method, credentials: remote() ? 'omit' : 'same-origin', headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    setSync('off', remote() ? 'Sin conexión con el servidor' : 'Sin conexión');
    throw new ApiError(remote() ? 'No hay conexión con el servidor. Si se reinició hace poco, espera unos minutos y recarga.' : 'No hay conexión con el servidor.', 0);
  }
}
async function api(method, url, body) {
  const r = await apiFetch(method, url, body);
  let data = null; try { data = await r.json(); } catch {}
  if (r.status === 401 && !url.startsWith('/auth/') && !url.startsWith('/me/clave') && !(url === '/pin' && method === 'DELETE')) { showLogin(data?.error); throw new ApiError(data?.error || 'Inicia sesión.', 401); }
  if (!r.ok) throw new ApiError(data?.error || 'Algo salió mal.', r.status);
  setSync('ok', 'Conectado');
  return data;
}
function setSync(cls, txt) { const s = $('sync'); s.className = 'sync ' + cls; s.lastElementChild.textContent = txt; }

/* ================= pantallas ================= */
function showOnly(id) { for (const x of ['login', 'mustChange', 'app']) $(x).hidden = x !== id; }
let addingAccount = false;
function setLoginMode(adding) {
  addingAccount = adding;
  $('lgTitle').textContent = adding ? 'Agregar cuenta' : 'Mis cuentas';
  $('lgSub').textContent = adding ? 'Entra con otra cuenta. La actual sigue abierta y puedes volver a ella desde el menú.' : 'Entra con la cuenta que te dio el administrador.';
  $('lgCancel').hidden = !adding;
  if (adding) { $('lgUser').value = ''; $('lgPass').value = ''; }
}
function showAddAccount() {
  closeUser(); closeLock(); setLoginMode(true);
  showOnly('login'); $('lgErr').textContent = '';
  setTimeout(() => $('lgUser').focus(), 50);
}
$('lgCancel').onclick = () => { setLoginMode(false); showOnly('app'); };
function showLogin(msg) {
  S.me = null; S.items = []; closeLock(); setLoginMode(false);
  showOnly('login'); $('lgErr').textContent = msg && msg !== 'Inicia sesión.' ? msg : '';
  setTimeout(() => $('lgUser').focus(), 50);
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('lgBtn').disabled = true; $('lgErr').textContent = '';
  try {
    const res = await api('POST', '/auth/login', { usuario: $('lgUser').value.trim(), clave: $('lgPass').value });
    $('lgPass').value = '';
    if (remote() && res.token) {
      const t = TOK.read();
      if (addingAccount && t.a) t.o = [t.a, ...t.o.filter((x) => x !== t.a)].slice(0, 4);
      t.a = res.token; TOK.write(t);
    }
    if (addingAccount) { location.reload(); return; }
    await boot(true);
  } catch (err) { $('lgErr').textContent = err.message; }
  $('lgBtn').disabled = false;
});
$('mcForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('mcErr').textContent = '';
  if ($('mcNew').value !== $('mcNew2').value) { $('mcErr').textContent = 'Las contraseñas nuevas no coinciden.'; return; }
  try {
    await api('POST', '/me/clave', { actual: $('mcOld').value, nueva: $('mcNew').value });
    for (const id of ['mcOld', 'mcNew', 'mcNew2']) $(id).value = '';
    await boot(true);
  } catch (err) { $('mcErr').textContent = err.message; }
});

async function boot(fresh) {
  let me;
  try { me = await api('GET', '/me'); } catch (e) { if (e.status !== 401) { showOnly('login'); $('lgErr').textContent = e.message; } return; }
  S.me = me.usuario; S.aj = me.ajustes; S.pushKey = me.pushKey; drawChips();
  if (S.me.debeCambiarClave) { showOnly('mustChange'); $('mcUser').value = S.me.usuario; $('mcOld').focus(); return; }
  showOnly('app');
  $('adminTab').hidden = !S.me.admin;
  $('whoName').textContent = S.me.nombre || S.me.usuario; $('whoUser').textContent = '@' + S.me.usuario + (S.me.admin ? ' · administrador' : '');
  $('upName').textContent = S.me.nombre || S.me.usuario; $('upUser').textContent = '@' + S.me.usuario + (S.me.admin ? ' · administrador' : '');
  $('userIni').textContent = String(S.me.nombre || S.me.usuario).split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  fillSettings(); renderPinState(); loadAccounts();
  try { const m = sessionStorage.getItem('mc_toast'); if (m) { sessionStorage.removeItem('mc_toast'); setTimeout(() => toast(m), 400); } } catch {}
  if (S.me.tienePin && !fresh) showLock('unlock');
  // Ajusta la zona horaria del recordatorio a la de este equipo.
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz && tz !== S.aj.zona) api('PUT', '/ajustes', { zona: tz }).then((a) => (S.aj = a)).catch(() => {});
  await loadItems();
  const h = location.hash.slice(1);
  go(['inicio', 'stats', 'creditos', 'ajustes', 'admin'].includes(h) && (h !== 'admin' || S.me.admin) ? h : 'inicio');
  refreshPushUi();
}
async function loadCreditos() {
  try { S.cred = await api('GET', '/creditos'); renderAll(); } catch {}
}
async function loadItems() {
  try { S.items = await api('GET', '/movimientos'); trainLearn(); renderAll(); } catch {}
  loadCreditos();
}
/* ================= aprendizaje ================= */
// Una red neuronal pequeña aprende, en este equipo, qué gastos e ingresos sueles anotar, a qué hora,
// qué días y por cuánto. Con eso sugiere «lo de siempre» y completa el monto o la categoría que no digas.
const learnOn = () => { try { return localStorage.getItem('mc_learn') !== '0'; } catch { return true; } };
function trainLearn() {
  const hist = [];
  for (const m of S.items) {
    const d = new Date(m.creado || (m.fecha + 'T12:00'));
    hist.push({ tipo: 'crea', titulo: m.nota || m.categoria, t: d.getTime(), h: d.getHours(), d: d.getDay(), dm: d.getDate(), lista: '', monto: m.monto, categoria: m.categoria, tipoMov: m.tipo });
  }
  LEARN.load(hist); renderLearnInfo(); buildCatFilter();
}
function renderLearnInfo() {
  const n = (LEARN.templates || []).filter((t) => t.n >= 2).length;
  if ($('learnNote')) $('learnNote').textContent = !learnOn() ? 'Apagado.' : n ? 'Conoce ' + n + (n === 1 ? ' costumbre tuya' : ' costumbres tuyas') + (LEARN.trained ? ' y ya entrenó su red con ' + LEARN.samples + ' ejemplos.' : '. Necesita un poco más de uso para entrenar la red.') : 'Aún está aprendiendo: entre más anotes, mejores sugerencias te dará.';
  if ($('learnSw')) $('learnSw').checked = learnOn();
}
// Monto habitual de una categoría (o de algo que dijiste, como «almuerzo»).
function usualAmount(tipo, categoria, words) {
  if (!learnOn()) return 0;
  const byWords = words ? LEARN.match(words) : null;
  if (byWords && byWords.monto && byWords.tipoMov === tipo) return Math.round(byWords.monto);
  const mine = S.items.filter((x) => x.tipo === tipo && x.categoria === categoria).slice(0, 30).map((x) => x.monto);
  if (mine.length < 2) return 0;
  const c = new Map(); for (const v of mine) c.set(v, (c.get(v) || 0) + 1);
  const top = [...c.entries()].sort((a, b) => b[1] - a[1])[0];
  return top[1] >= 2 ? top[0] : Math.round(mine.sort((a, b) => a - b)[mine.length >> 1] / 100) * 100;
}
// «Lo de siempre»: lo que sueles anotar a esta hora o este día, para guardarlo con un toque.
function renderUsual() {
  const box = $('usual'); if (!box) return;
  box.textContent = '';
  if (!learnOn() || !S.items.length) { box.hidden = true; return; }
  const today0 = today();
  const doneToday = new Set(S.items.filter((x) => x.fecha === today0).map((x) => x.tipo + '|' + x.categoria + '|' + (x.nota || '')));
  const sug = LEARN.suggest(new Date(), [], 6).filter((x) => x.t.monto > 0 && x.t.cat && !doneToday.has(x.t.tipoMov + '|' + x.t.cat + '|' + (x.t.titulo === x.t.cat ? '' : x.t.titulo))).slice(0, 3);
  box.hidden = !sug.length;
  if (!sug.length) return;
  box.append(el('span', 'ulbl', 'Lo de siempre'));
  for (const x of sug) {
    const t = x.t, monto = Math.round(t.monto);
    const b = el('button', 'uchip'); b.type = 'button'; b.title = x.why;
    b.append(ICONS.badge(catIcon(t.tipoMov, t.cat), color(t.tipoMov, t.cat), 'sm'), el('span', null, (t.titulo === t.cat ? t.cat : t.titulo) + ' · ' + money(monto)));
    b.onclick = async () => {
      b.disabled = true;
      try {
        const m = await addMov({ tipo: t.tipoMov, monto, categoria: t.cat, nota: t.titulo === t.cat ? '' : t.titulo, fecha: today() });
        trainLearn();
        toast((m.tipo === 'g' ? 'Gasto' : 'Ingreso') + ' de ' + money(m.monto) + ' en ' + m.categoria, async () => { await api('DELETE', '/movimientos/' + m.id).catch(() => {}); S.items = S.items.filter((y) => y.id !== m.id); trainLearn(); renderAll(); });
      } catch (e) { toast(e.message); }
    };
    box.append(b);
  }
}
// Montos de siempre al elegir una categoría.
function renderAmountHints() {
  const box = $('amtHints'); if (!box) return; box.textContent = '';
  if (!learnOn() || !S.cat || digits($('amt').value)) { box.hidden = true; return; }
  const c = new Map(); for (const x of S.items.filter((y) => y.tipo === S.type && y.categoria === S.cat).slice(0, 60)) c.set(x.monto, (c.get(x.monto) || 0) + 1);
  const top = [...c.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 4).map((x) => x[0]);
  box.hidden = !top.length;
  for (const v of top) { const b = el('button', 'ahint', money(v)); b.type = 'button'; b.onclick = () => { $('amt').value = group(v); check(); renderAmountHints(); $('saveBtn').focus(); }; box.append(b); }
}

/* ================= aviso y diálogo ================= */
let toastT = null, undoFn = null;
function toast(t, undo) {
  $('toastTxt').textContent = t; undoFn = undo || null; $('undo').hidden = !undo;
  $('toast').classList.add('show'); clearTimeout(toastT);
  toastT = setTimeout(() => { $('toast').classList.remove('show'); undoFn = null; }, undo ? 6000 : 2800);
}
$('undo').onclick = async () => { const f = undoFn; undoFn = null; $('toast').classList.remove('show'); if (f) await f(); };

function dialog({ title, text = '', fields = [], ok = 'Aceptar', danger = false, submit }) {
  return new Promise((resolve) => {
    $('dlgT').textContent = title; $('dlgP').textContent = text; $('dlgErr').textContent = '';
    $('dlgOk').textContent = ok; $('dlgOk').className = 'btn ' + (danger ? 'primary danger-fill' : 'primary');
    const box = $('dlgFields'); box.textContent = '';
    const inputs = {};
    for (const f of fields) {
      if (f.secret) { box.append(el('div', 'secret', f.secret)); continue; }
      if (f.type === 'checkbox') {
        const l = el('label', 'check'), i = el('input'); i.type = 'checkbox'; i.checked = f.value !== false;
        inputs[f.id] = i; l.append(i, f.label); box.append(l); continue;
      }
      const l = el('label', 'field', f.label); const i = el('input', 'input');
      i.type = f.type || 'text'; if (f.autocomplete) i.autocomplete = f.autocomplete; if (f.inputmode) i.inputMode = f.inputmode; if (f.maxlength) i.maxLength = f.maxlength;
      if (f.placeholder) i.placeholder = f.placeholder;
      if (f.money) { i.inputMode = 'numeric'; i.addEventListener('input', () => { i.value = group(digits(i.value)); }); }
      if (f.value != null) i.value = f.money ? group(f.value) : f.value;
      inputs[f.id] = i; l.append(i); box.append(l);
    }
    $('dlgNo').hidden = !!fields.find((f) => f.secret) && !submit;
    $('dlg').classList.add('show');
    setTimeout(() => (Object.values(inputs).find((i) => i.type !== 'checkbox') || $('dlgOk')).focus(), 60);
    const close = (v) => { $('dlg').classList.remove('show'); $('dlgForm').onsubmit = null; $('dlgNo').onclick = null; resolve(v); };
    $('dlgForm').onsubmit = async (e) => {
      e.preventDefault();
      const vals = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.type === 'checkbox' ? i.checked : i.value]));
      if (submit) {
        $('dlgOk').disabled = true;
        try { const err = await submit(vals); if (err) { $('dlgErr').textContent = err; $('dlgOk').disabled = false; return; } }
        catch (er) { $('dlgErr').textContent = er.message; $('dlgOk').disabled = false; return; }
        $('dlgOk').disabled = false;
      }
      close(vals);
    };
    $('dlgNo').onclick = () => close(null);
  });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('dlg').classList.contains('show')) $('dlgNo').click(); });

/* ================= anotar ================= */
function drawChips() {
  const box = $('chips'); box.textContent = '';
  for (const [n, c] of CATS[S.type]) {
    const b = el('button', n === S.cat ? 'on' : ''); b.type = 'button'; b.dataset.c = n; b.setAttribute('aria-pressed', n === S.cat);
    const i = el('i', 'cico'); i.style.setProperty('--bc', c); i.innerHTML = ICONS.svg(catIcon(S.type, n)); b.append(i, n); box.append(b);
  }
}
function setType(t) { S.type = t; S.cat = null; for (const [id, v] of [['tG', 'g'], ['tI', 'i']]) { $(id).classList.toggle('on', t === v); $(id).setAttribute('aria-pressed', t === v); } drawChips(); check(); }
function check() { $('saveBtn').disabled = !(digits($('amt').value) > 0 && S.cat); }
$('tG').onclick = () => setType('g'); $('tI').onclick = () => setType('i');
$('chips').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.cat = b.dataset.c; drawChips(); check(); renderAmountHints(); if (!digits($('amt').value) && !$('amtHints').childNodes.length) $('amt').focus(); };
$('amt').addEventListener('input', (e) => { e.target.value = group(digits(e.target.value)); check(); renderAmountHints(); });
$('date').value = today();

async function addMov(m) {
  const saved = await api('POST', '/movimientos', m);
  S.items.unshift(saved);
  const [y, mo] = saved.fecha.split('-').map(Number);
  if (y !== S.view.y || mo - 1 !== S.view.m) S.view = { y, m: mo - 1 };
  const k = saved.fecha.slice(0, 7), out = monthTotals(k).out;
  if (saved.tipo === 'g' && S.aj.presupuesto) {
    const before = out - saved.monto;
    for (const p of [1, 0.8]) if (before < S.aj.presupuesto * p && out >= S.aj.presupuesto * p) { setTimeout(() => toast(p === 1 ? 'Te pasaste del presupuesto del mes.' : 'Ya usaste el 80% del presupuesto del mes.'), 1600); break; }
  }
  renderAll();
  return saved;
}
$('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const monto = digits($('amt').value); if (!monto || !S.cat) return;
  $('saveBtn').disabled = true;
  try {
    const m = await addMov({ tipo: S.type, monto, categoria: S.cat, nota: $('note').value.trim(), fecha: $('date').value || today() });
    $('hint').textContent = (m.tipo === 'g' ? 'Gasto' : 'Ingreso') + ' de ' + money(m.monto) + ' guardado.';
    $('amt').value = ''; $('note').value = ''; $('date').value = today(); S.cat = null; drawChips(); trainLearn(); renderAmountHints();
  } catch (err) { $('hint').textContent = err.message; }
  check();
});
async function removeMov(id) {
  const it = S.items.find((x) => x.id === id); if (!it) return;
  try { await api('DELETE', '/movimientos/' + id); } catch (e) { toast(e.message); return; }
  S.items = S.items.filter((x) => x.id !== id); renderAll();
  toast('Movimiento borrado', async () => { try { const r = await api('POST', '/movimientos/' + id + '/restaurar'); S.items.push(r); renderAll(); } catch (e) { toast(e.message); } });
}
$('list').onclick = (e) => { const b = e.target.closest('button[data-id]'); if (b) removeMov(b.dataset.id); };

/* ================= cálculos ================= */
const monthItems = (k) => S.items.filter((x) => x.fecha.slice(0, 7) === k);
function monthTotals(k) { let inn = 0, out = 0; for (const x of monthItems(k)) x.tipo === 'i' ? (inn += x.monto) : (out += x.monto); return { inn, out }; }
function projection() {
  const now = new Date(), { y, m } = S.view, { out } = monthTotals(mkey(y, m));
  if (y !== now.getFullYear() || m !== now.getMonth()) return out;
  const day = now.getDate(), prev = monthItems(prevKey(y, m)).filter((x) => x.tipo === 'g');
  if (prev.length) return out + prev.filter((x) => Number(x.fecha.slice(8)) > day).reduce((s, x) => s + x.monto, 0);
  return out / day * new Date(y, m + 1, 0).getDate();
}

/* ================= pintar ================= */
function renderAll() {
  try { renderUsual(); } catch {}
  $('mesLbl').textContent = (innerWidth <= 420 ? MESES[S.view.m].slice(0, 3) : MESES[S.view.m]) + ' ' + S.view.y;
  if (S.locked || !S.me) return;
  renderHome(); renderAlerts();
  if (S.tab === 'stats') renderStats();
  if (S.tab === 'creditos') renderCreditos();
}
function renderHome() {
  const k = mkey(S.view.y, S.view.m), { inn, out } = monthTotals(k);
  const mine = monthItems(k).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado);
  $('dispLbl').textContent = 'Disponible en ' + MESES[S.view.m].toLowerCase();
  $('disp').textContent = money(inn - out); $('disp').classList.toggle('neg', inn - out < 0);
  $('tIn').textContent = money(inn); $('tOut').textContent = money(out);
  const b = S.aj.presupuesto;
  $('meter').hidden = !(b > 0);
  if (b > 0) {
    const p = out / b;
    $('meterL').textContent = p > 1 ? 'Te pasaste del presupuesto' : 'Presupuesto usado ' + Math.round(p * 100) + '%';
    $('meterR').textContent = p > 1 ? '+' + money(out - b) : 'quedan ' + money(b - out);
    const f = $('meterFl'); f.style.width = Math.min(100, p * 100) + '%'; f.className = p > 1 ? 'over' : p >= 0.8 ? 'warn' : '';
  }
  renderList();
}

/* ================= filtros de movimientos ================= */
const F0 = { q: '', tipo: '', per: 'mes', cat: '', desde: '', hasta: '', min: '', max: '', ord: 'reciente' };
S.f = { ...F0 };
let listLimit = 150;
const fold = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function filterRange() {
  const { y, m } = S.view, f = S.f;
  if (f.per === 'mes') return [mkey(y, m) + '-01', mkey(y, m) + '-31'];
  if (f.per === '3m') { const d = new Date(y, m - 2, 1); return [ymd(d), mkey(y, m) + '-31']; }
  if (f.per === 'anio') return [y + '-01-01', y + '-12-31'];
  if (f.per === 'rango') return [f.desde || '0000-01-01', f.hasta || '9999-12-31'];
  return ['0000-01-01', '9999-12-31'];
}
function filtered() {
  const f = S.f, [d1, d2] = filterRange(), q = fold(f.q).trim(), mn = digits(f.min), mx = digits(f.max);
  let out = S.items.filter((x) => x.fecha >= d1 && x.fecha <= d2
    && (!f.tipo || x.tipo === f.tipo) && (!f.cat || x.categoria === f.cat)
    && (!mn || x.monto >= mn) && (!mx || x.monto <= mx)
    && (!q || fold(x.nota + ' ' + x.categoria + ' ' + x.monto).includes(q)));
  const by = { reciente: (a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado, antiguo: (a, b) => a.fecha.localeCompare(b.fecha) || a.creado - b.creado, mayor: (a, b) => b.monto - a.monto, menor: (a, b) => a.monto - b.monto };
  return out.sort(by[f.ord] || by.reciente);
}
const filtersActive = () => Object.keys(F0).some((k) => S.f[k] !== F0[k]);
function perLabel() {
  const f = S.f;
  return f.per === 'mes' ? MESES[S.view.m].toLowerCase() + ' ' + S.view.y : f.per === '3m' ? 'los últimos 3 meses' : f.per === 'anio' ? 'el año ' + S.view.y : f.per === 'rango' ? 'las fechas elegidas' : 'todo el historial';
}
function renderList() {
  const rows = filtered(), list = $('list'); list.textContent = '';
  let gi = 0, ii = 0; for (const x of rows) x.tipo === 'i' ? (ii += x.monto) : (gi += x.monto);
  $('fSum').textContent = rows.length + (rows.length === 1 ? ' movimiento' : ' movimientos') + ' · gastos ' + money(gi) + ' · ingresos ' + money(ii);
  $('fSum').classList.add('amt-v');
  $('fClear').hidden = !filtersActive();
  $('fExport').disabled = !rows.length;
  if (!rows.length) {
    list.append(el('li', 'empty', filtersActive() ? 'Ningún movimiento coincide con los filtros.' : 'No hay movimientos en ' + perLabel() + '. Anota el primero.'));
    $('moreList').hidden = true; return;
  }
  const byDate = S.f.ord === 'reciente' || S.f.ord === 'antiguo';
  let last = '';
  for (const x of rows.slice(0, listLimit)) {
    if (byDate && x.fecha !== last) { last = x.fecha; list.append(el('li', 'cap day', new Date(x.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', ...(S.f.per === 'mes' ? {} : { year: 'numeric' }) }))); }
    const li = el('li', 'it'), dot = ICONS.badge(catIcon(x.tipo, x.categoria), color(x.tipo, x.categoria)); dot.classList.add('dot');
    const t = el('div', 't'); t.append(el('b', null, x.categoria));
    const sub = [byDate ? '' : new Date(x.fecha + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }), x.nota].filter(Boolean).join(' · ');
    if (sub) t.append(el('span', null, sub));
    const v = el('div', 'v num amt-v' + (x.tipo === 'i' ? ' in' : ''), (x.tipo === 'i' ? '+' : '−') + money(x.monto));
    const del = el('button', 'ib'); del.dataset.id = x.id; del.setAttribute('aria-label', 'Borrar movimiento'); del.innerHTML = ICON_TRASH;
    li.append(dot, t, v, del); list.append(li);
  }
  const rest = rows.length - listLimit;
  $('moreList').hidden = rest <= 0;
  if (rest > 0) $('moreList').textContent = 'Mostrar ' + Math.min(rest, 150) + ' más (quedan ' + rest + ')';
}
function buildCatFilter() {
  const sel = $('fCat'), cur = sel.value; sel.textContent = '';
  const all = el('option', null, 'Todas las categorías'); all.value = ''; sel.append(all);
  const cats = [...new Set([...CATS.g, ...CATS.i].map((c) => c[0]).concat(S.items.map((x) => x.categoria)))];
  for (const c of cats) { const o = el('option', null, c); o.value = c; sel.append(o); }
  sel.value = cats.includes(cur) ? cur : '';
}
(function setupFilters() {
  const set = (k, v) => { S.f[k] = v; listLimit = 150; renderList(); };
  let qT = null;
  $('fQ').addEventListener('input', (e) => { clearTimeout(qT); qT = setTimeout(() => set('q', e.target.value), 150); });
  for (const b of document.querySelectorAll('#filters .seg button')) b.onclick = () => { for (const x of document.querySelectorAll('#filters .seg button')) x.classList.toggle('on', x === b); set('tipo', b.dataset.t); };
  $('fPer').onchange = (e) => { set('per', e.target.value); if (e.target.value === 'rango') { $('fMore').hidden = false; $('fMoreBtn').setAttribute('aria-expanded', 'true'); $('fDesde').focus(); } };
  $('fCat').onchange = (e) => set('cat', e.target.value);
  $('fMoreBtn').onclick = () => { const o = $('fMore').hidden; $('fMore').hidden = !o; $('fMoreBtn').setAttribute('aria-expanded', String(o)); };
  for (const [id, k] of [['fDesde', 'desde'], ['fHasta', 'hasta']]) $(id).onchange = (e) => { if (S.f.per !== 'rango') { S.f.per = 'rango'; $('fPer').value = 'rango'; } set(k, e.target.value); };
  for (const [id, k] of [['fMin', 'min'], ['fMax', 'max']]) $(id).addEventListener('input', (e) => { e.target.value = group(digits(e.target.value)); set(k, e.target.value); });
  $('fOrd').onchange = (e) => set('ord', e.target.value);
  $('fClear').onclick = () => {
    S.f = { ...F0 }; listLimit = 150;
    $('fQ').value = ''; $('fPer').value = 'mes'; $('fCat').value = ''; $('fDesde').value = ''; $('fHasta').value = ''; $('fMin').value = ''; $('fMax').value = ''; $('fOrd').value = 'reciente';
    for (const x of document.querySelectorAll('#filters .seg button')) x.classList.toggle('on', x.dataset.t === '');
    renderList();
  };
  $('moreList').onclick = () => { listLimit += 150; renderList(); };
  $('fExport').onclick = () => {
    const rows = filtered();
    const cell = (v) => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const csv = '\ufeff' + [['Fecha', 'Tipo', 'Categoría', 'Nota', 'Monto'].join(';')].concat(rows.map((x) => [x.fecha, x.tipo === 'i' ? 'Ingreso' : 'Gasto', cell(x.categoria), cell(x.nota), x.monto].join(';'))).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = el('a'); a.href = url; a.download = 'mis-cuentas-filtrado.csv'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(rows.length + ' movimientos exportados');
  };
})();

function renderStats() {
  const now = new Date(), { y, m } = S.view, k = mkey(y, m), { inn, out } = monthTotals(k), pk = prevKey(y, m), prev = monthTotals(pk);
  const isCur = y === now.getFullYear() && m === now.getMonth(), dim = new Date(y, m + 1, 0).getDate(), days = isCur ? now.getDate() : dim;
  const gastos = monthItems(k).filter((x) => x.tipo === 'g');
  const ahorro = gastos.filter((x) => x.categoria === 'Ahorro').reduce((s, x) => s + x.monto, 0);
  const proj = projection(), delta = prev.out ? out / prev.out - 1 : null, rate = inn ? (inn - out + ahorro) / inn : null;
  let streak = 0; const dates = new Set(S.items.map((x) => x.fecha));
  for (let d = new Date(), i = 0; i < 400; i++, d.setDate(d.getDate() - 1)) { const s = ymd(d); if (dates.has(s)) streak++; else if (s !== today()) break; }
  const big = gastos.reduce((a, x) => (!a || x.monto > a.monto ? x : a), null);
  const b = S.aj.presupuesto;
  const K = [
    ['Gasto promedio por día', money(days ? out / days : 0)],
    ['Estimado al cierre', money(proj), isCur ? (b ? (proj > b ? 'Por encima del presupuesto' : 'Dentro del presupuesto') : 'Según el mes anterior') : 'Mes cerrado', isCur && b && proj > b ? 'up' : ''],
    ['Frente al mes anterior', delta == null ? '—' : (delta > 0 ? '+' : '') + Math.round(delta * 100) + '%', delta == null ? 'Sin datos del mes anterior' : delta > 0 ? 'Gastas más' : 'Gastas menos', delta == null ? '' : delta > 0 ? 'up' : 'down'],
    ['Tasa de ahorro', rate == null ? '—' : Math.round(rate * 100) + '%', 'Meta sana: 20% o más'],
    ['Racha anotando', streak + (streak === 1 ? ' día' : ' días'), 'Días seguidos con movimientos'],
    ['Gasto más grande', big ? money(big.monto) : '—', big ? big.categoria + (big.nota ? ' · ' + big.nota : '') : ''],
    ['Deudas pendientes', money(credTotals().debo), credTotals().nDebo ? credTotals().nDebo + (credTotals().nDebo === 1 ? ' crédito activo' : ' créditos activos') : 'Sin créditos activos', credTotals().debo ? 'up' : ''],
  ];
  const kp = $('kpis'); kp.textContent = '';
  for (const [l, v, s, c] of K) { const d = el('div', 'kpi'); d.append(el('div', 'cap', l), el('b', 'num amt-v' + (c ? ' ' + c : ''), v)); if (s) d.append(el('div', 'note', s)); kp.append(d); }

  const ch = $('chart6'); ch.textContent = ''; const ms = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(y, m - i, 1); const kk = mkey(d.getFullYear(), d.getMonth()); ms.push({ k: kk, m: d.getMonth(), ...monthTotals(kk) }); }
  const mx = Math.max(1, ...ms.flatMap((x) => [x.inn, x.out]));
  for (const x of ms) {
    const col = el('div', 'm' + (x.k === k ? ' cur' : '')), bars = el('div', 'bars'), a = el('div', 'bi'), o = el('div', 'bo');
    a.style.height = (x.inn / mx * 100) + '%'; o.style.height = (x.out / mx * 100) + '%';
    a.title = 'Ingresos ' + money(x.inn); o.title = 'Gastos ' + money(x.out);
    bars.append(a, o); col.append(bars, el('span', null, MESES[x.m].slice(0, 3))); ch.append(col);
  }

  $('dailyT').textContent = 'Gasto por día en ' + MESES[m].toLowerCase();
  const per = Array(dim).fill(0); for (const x of gastos) per[Number(x.fecha.slice(8)) - 1] += x.monto;
  const dm = Math.max(1, ...per), dl = $('daily'); dl.textContent = '';
  per.forEach((v, i) => { const bar = el('div', v ? (isCur && i + 1 === now.getDate() ? 'today' : '') : 'z'); bar.style.height = (v ? Math.max(4, v / dm * 100) : 2) + '%'; bar.title = (i + 1) + ': ' + money(v); dl.append(bar); });
  const ax = $('dailyAx'); ax.textContent = ''; for (const t of ['1', '8', '15', '22', String(dim)]) ax.append(el('span', null, t));

  const by = {}, pb = {};
  for (const x of gastos) by[x.categoria] = (by[x.categoria] || 0) + x.monto;
  for (const x of monthItems(pk)) if (x.tipo === 'g') pb[x.categoria] = (pb[x.categoria] || 0) + x.monto;
  const cs = $('catStats'); cs.textContent = ''; const rows = Object.entries(by).sort((a, c) => c[1] - a[1]);
  if (!rows.length) cs.append(el('p', 'empty', 'Aún no hay gastos este mes.'));
  for (const [c, v] of rows) {
    const r = el('div', 'crow'), l = el('span', 'cl'); l.append(ICONS.badge(catIcon('g', c), color('g', c), 'sm'), c, el('small', null, Math.round(v / out * 100) + '%'));
    const right = el('span', 'num amt-v', money(v));
    if (pb[c]) { const d = v / pb[c] - 1; right.append(el('span', 'd ' + (d > 0 ? 'up' : 'down'), (d > 0 ? '+' : '') + Math.round(d * 100) + '%')); }
    const tr = el('div', 'track'), f = el('div'); f.style.width = (v / rows[0][1] * 100) + '%'; f.style.background = color('g', c); tr.append(f);
    r.append(l, right, tr); cs.append(r);
  }

  const wk = Array(7).fill(0), since = new Date(); since.setDate(since.getDate() - 90); const ss = ymd(since);
  for (const x of S.items) if (x.tipo === 'g' && x.fecha >= ss) wk[new Date(x.fecha + 'T12:00').getDay()] += x.monto;
  const names = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], wmx = Math.max(...wk), w = $('wk'); w.textContent = '';
  for (const i of [1, 2, 3, 4, 5, 6, 0]) { const d = el('div', wk[i] && wk[i] === wmx ? 'max' : ''); d.append(el('b', null, names[i]), el('span', 'num amt-v', wk[i] ? short(wk[i] / 13) : '—')); w.append(d); }
}

const EV = {
  login_ok: ['Inicio de sesión', 'ev-ok'], login_fail: ['Contraseña incorrecta', 'ev-bad'], logout: ['Cierre de sesión', 'ev-info'], cambio_cuenta: ['Cambio de cuenta', 'ev-info'],
  pin_ok: ['Desbloqueo con PIN', 'ev-ok'], pin_fallido: ['PIN incorrecto', 'ev-bad'], pin_activado: ['PIN activado', 'ev-info'], pin_cambiado: ['PIN cambiado', 'ev-info'], pin_quitado: ['PIN quitado', 'ev-warn'],
  sesion_cerrada_por_pin: ['Sesión cerrada por intentos de PIN', 'ev-bad'], clave_cambiada: ['Contraseña cambiada', 'ev-info'], clave_restablecida_por_admin: ['Contraseña restablecida por el administrador', 'ev-warn'], clave_restablecida_por_consola: ['Contraseña restablecida desde el servidor', 'ev-warn'],
  sesion_revocada: ['Sesión cerrada a distancia', 'ev-warn'], sesiones_cerradas: ['Se cerraron las demás sesiones', 'ev-warn'],
  admin_crea_usuario: ['Cuenta creada', 'ev-info'], admin_restablece_clave: ['Contraseña restablecida', 'ev-warn'], admin_activa: ['Cuenta activada', 'ev-info'], admin_desactiva: ['Cuenta desactivada', 'ev-warn'], admin_borra_usuario: ['Cuenta borrada', 'ev-bad'], consola_crea_usuario: ['Cuenta creada desde el servidor', 'ev-info'],
};
function evRow(e, withUser) {
  const [t, c] = EV[e.tipo] || [e.tipo, 'ev-info'];
  const li = el('li'), i = el('i', c);
  const label = el('b', null, t + (e.detalle ? ' · ' + e.detalle : '') + (withUser && e.usuario ? ' — @' + e.usuario : ''));
  li.append(i, label, el('span', null, [e.dispositivo, e.ip, when(e.t)].filter(Boolean).join(' · ')));
  return li;
}
async function loadSecurity() {
  try { S.seg = await api('GET', '/seguridad'); } catch { return; }
  const lg = $('secLog'); lg.textContent = '';
  const evs = S.seg.eventos.slice(0, 10);
  if (!evs.length) lg.append(el('li', 'empty', 'Sin actividad registrada.'));
  for (const e of evs) lg.append(evRow(e));
  renderSessions(); renderAlerts();
}
function renderSessions() {
  const ul = $('sessList'); ul.textContent = '';
  for (const s of S.seg?.sesiones || []) {
    const li = el('li'), d = el('div'); d.append(el('b', null, (s.dispositivo || 'Equipo') + (s.actual ? ' (este)' : '')), el('small', null, 'Última actividad: ' + when(s.visto) + (s.ip ? ' · ' + s.ip : '')));
    li.append(d);
    if (!s.actual) { const b = el('button', 'btn small', 'Cerrar'); b.type = 'button'; b.onclick = async () => { await api('DELETE', '/sesiones/' + s.id).catch((e) => toast(e.message)); loadSecurity(); }; li.append(b); }
    ul.append(li);
  }
  $('killAll').hidden = (S.seg?.sesiones || []).length < 2;
}
$('killAll').onclick = async () => { await api('DELETE', '/sesiones').catch((e) => toast(e.message)); toast('Se cerraron las demás sesiones'); loadSecurity(); };

/* ================= avisos ================= */
function computeAlerts() {
  const A = [], now = new Date(), k = mkey(now.getFullYear(), now.getMonth()), { inn, out } = monthTotals(k), b = S.aj.presupuesto;
  if (b > 0) { const p = out / b; if (p > 1) A.push(['d', 'Te pasaste del presupuesto', 'Llevas ' + money(out) + ' de ' + money(b) + ' este mes.']); else if (p >= 0.8) A.push(['w', 'Llevas el ' + Math.round(p * 100) + '% del presupuesto', 'Te quedan ' + money(b - out) + ' para lo que resta del mes.']); }
  if (inn && out > inn) A.push(['d', 'Gastos por encima de los ingresos', 'Este mes van ' + money(out - inn) + ' más en gastos que en ingresos.']);
  const pk = prevKey(now.getFullYear(), now.getMonth()), pb = {}, by = {};
  for (const x of monthItems(pk)) if (x.tipo === 'g') pb[x.categoria] = (pb[x.categoria] || 0) + x.monto;
  for (const x of monthItems(k)) if (x.tipo === 'g') by[x.categoria] = (by[x.categoria] || 0) + x.monto;
  for (const c in by) if (pb[c] && by[c] > pb[c] * 1.3 && by[c] - pb[c] > 50000) A.push(['w', c + ': ya superaste el mes pasado', 'Llevas ' + money(by[c]) + '; en todo el mes anterior fueron ' + money(pb[c]) + '.']);
  if (S.seg) {
    const lastOk = S.seg.eventos.find((e) => e.tipo === 'login_ok' || e.tipo === 'pin_ok');
    const fails = S.seg.eventos.filter((e) => (e.tipo === 'login_fail' || e.tipo === 'pin_fallido') && (!lastOk || e.t > lastOk.t - 86400000) && Date.now() - e.t < 7 * 86400000);
    if (fails.length) A.push(['d', fails.length + (fails.length === 1 ? ' intento fallido' : ' intentos fallidos') + ' de acceso', 'El último fue el ' + when(fails[0].t) + ' desde ' + (fails[0].dispositivo || 'un equipo') + (fails[0].ip ? ' (' + fails[0].ip + ')' : '') + '.']);
  }
  for (const c of S.cred.creditos) {
    if (c.tipo !== 'debo' || c.cerrado || !c.proximoPago) continue;
    const d = daysUntil(c.proximoPago), val = money(Math.min(c.cuota || c.pendiente, c.pendiente));
    if (d < 0) A.push(['d', 'Cuota vencida: ' + c.nombre, 'Vencía el ' + fechaCorta(c.proximoPago) + ' · ' + val + '.']);
    else if (d <= 3) A.push(['w', 'Cuota de ' + c.nombre + (d === 0 ? ' vence hoy' : d === 1 ? ' vence mañana' : ' vence en ' + d + ' días'), val + ' · ' + fechaCorta(c.proximoPago) + '.']);
  }
  if (S.aj.recordatorio >= 0 && now.getHours() >= S.aj.recordatorio && !S.items.some((x) => x.fecha === today())) A.push(['i', 'Hoy no has anotado nada', 'Si gastaste algo, anótalo ahora que lo recuerdas.']);
  return A;
}
// Campanita y vibración cuando aparece un aviso nuevo con la app abierta.
let alertSeen = (() => { try { return new Set(JSON.parse(sessionStorage.getItem('mc_alerts') || '[]')); } catch { return new Set(); } })();
let mcAudio = null;
function chime(times = 2) {
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    mcAudio = window.__mcAudio = window.__mcAudio || new C(); if (mcAudio.state === 'suspended') mcAudio.resume();
    [880, 1174.66, 1567.98].forEach((f, i) => { for (let r = 0; r < times; r++) {
      const t = mcAudio.currentTime + r * 1 + i * 0.15, o = mcAudio.createOscillator(), g = mcAudio.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      o.connect(g).connect(mcAudio.destination); o.start(t); o.stop(t + 0.85); } });
  } catch {}
  try { navigator.vibrate?.([200, 100, 200, 100, 300]); } catch {}
}
addEventListener('pointerdown', () => { try { const C = window.AudioContext || window.webkitAudioContext; if (C) { window.__mcAudio = window.__mcAudio || new C(); if (window.__mcAudio.state === 'suspended') window.__mcAudio.resume(); } } catch {} }, { passive: true });
function renderAlerts() {
  const A = computeAlerts(), ul = $('alerts'); ul.textContent = '';
  const fresh = A.filter(([lv, t]) => lv !== 'i' && !alertSeen.has(t));
  if (fresh.length && S.me && !S.locked) { fresh.forEach(([, t]) => alertSeen.add(t)); try { sessionStorage.setItem('mc_alerts', JSON.stringify([...alertSeen])); } catch {} chime(2); toast(fresh[0][1]); }
  $('badge').hidden = !A.length; $('badge').textContent = A.length;
  if (!A.length) ul.append(el('li', 'empty', 'Todo en orden. Aquí verás avisos de presupuesto, seguridad y recordatorios.'));
  for (const [lv, t, s] of A) { const li = el('li', 'alert'), i = el('i', lv === 'd' ? 'ev-bad' : lv === 'w' ? 'ev-warn' : 'ev-info'), d = el('div', null, t); d.append(el('small', null, s)); li.append(i, d); ul.append(li); }
}
const closeSheet = () => { $('sheet').classList.remove('show'); $('bellBtn').classList.remove('on'); };
$('bellBtn').onclick = () => { const s = $('sheet').classList.toggle('show'); $('bellBtn').classList.toggle('on', s); if (s && !S.seg) loadSecurity(); };
$('sheetX').onclick = closeSheet;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

/* ================= pestañas ================= */
function go(v) {
  S.tab = v;
  for (const b of document.querySelectorAll('.dock button')) b.classList.toggle('on', b.dataset.v === v);
  for (const [id, n] of [['v-inicio', 'inicio'], ['v-stats', 'stats'], ['v-creditos', 'creditos'], ['v-ajustes', 'ajustes'], ['v-admin', 'admin']]) $(id).hidden = n !== v;
  try { if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); } catch {}
  if (v === 'ajustes' || v === 'stats') loadSecurity();
  if (v === 'ajustes') { if (S.type) catTab = S.type; drawCatEditor(); }
  if (v === 'admin') loadAdmin();
  renderAll(); window.scrollTo({ top: 0 });
}
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.me && h !== S.tab && ['inicio', 'stats', 'creditos', 'ajustes', 'admin'].includes(h) && (h !== 'admin' || S.me.admin)) go(h); });
$('dockBar').onclick = (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
$('prev').onclick = () => { S.view.m--; if (S.view.m < 0) { S.view.m = 11; S.view.y--; } renderAll(); };
$('next').onclick = () => { S.view.m++; if (S.view.m > 11) { S.view.m = 0; S.view.y++; } renderAll(); };

/* ================= selector de mes ================= */
let pickYear = S.view.y;
function drawMonths() {
  $('yLbl').textContent = pickYear;
  const now = new Date(), has = new Set(S.items.map((x) => x.fecha.slice(0, 7))), g = $('mGrid'); g.textContent = '';
  MESES.forEach((n, i) => {
    const b = el('button', '', n.slice(0, 3)); b.type = 'button'; b.title = n + ' ' + pickYear;
    if (pickYear === S.view.y && i === S.view.m) b.classList.add('on');
    if (pickYear === now.getFullYear() && i === now.getMonth()) b.classList.add('now');
    if (has.has(mkey(pickYear, i))) b.classList.add('has');
    b.onclick = () => { S.view = { y: pickYear, m: i }; closeMonths(); renderAll(); };
    g.append(b);
  });
}
function placePop() {
  const r = $('mesTxt').getBoundingClientRect(), pop = $('monthPop'), w = pop.offsetWidth || 280;
  pop.style.top = Math.round(r.bottom + 8) + 'px';
  pop.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))) + 'px';
}
function openMonths() { pickYear = S.view.y; drawMonths(); placePop(); $('monthPop').classList.add('show'); $('mesTxt').setAttribute('aria-expanded', 'true'); setTimeout(() => $('mGrid').querySelector('.on')?.focus(), 30); }
function closeMonths() { $('monthPop').classList.remove('show'); $('mesTxt').setAttribute('aria-expanded', 'false'); }
$('mesTxt').onclick = () => ($('monthPop').classList.contains('show') ? closeMonths() : openMonths());
$('yPrev').onclick = () => { pickYear--; drawMonths(); };
$('yNext').onclick = () => { pickYear++; drawMonths(); };
$('mToday').onclick = () => { const d = new Date(); S.view = { y: d.getFullYear(), m: d.getMonth() }; closeMonths(); renderAll(); };
document.addEventListener('pointerdown', (e) => { if ($('monthPop').classList.contains('show') && !e.target.closest('#monthPop') && !e.target.closest('#mesTxt')) closeMonths(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('monthPop').classList.contains('show')) { closeMonths(); $('mesTxt').focus(); } });
addEventListener('resize', () => { if ($('monthPop').classList.contains('show')) placePop(); });

/* ================= créditos ================= */
const daysUntil = (f) => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(f + 'T00:00') - t) / 86400000); };
const fechaCorta = (f) => new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
function credTotals() {
  let debo = 0, meDeben = 0, cuotaMes = 0, nDebo = 0, nMe = 0, prox = null;
  for (const c of S.cred.creditos) {
    if (c.cerrado) continue;
    if (c.tipo === 'debo') { debo += c.pendiente; nDebo++; cuotaMes += Math.min(c.cuota || 0, c.pendiente); if (c.proximoPago && (!prox || c.proximoPago < prox.proximoPago)) prox = c; }
    else { meDeben += c.pendiente; nMe++; }
  }
  return { debo, meDeben, cuotaMes, nDebo, nMe, prox };
}
function cuotaEstimada(monto, tasa, n) {
  if (!(n > 0) || !(monto > 0)) return 0;
  if (!(tasa > 0)) return Math.ceil(monto / n);
  const i = Math.pow(1 + tasa / 100, 1 / 12) - 1;
  return Math.round(monto * i / (1 - Math.pow(1 + i, -n)));
}
function renderCreditos() {
  const t = credTotals(), k = $('cKpis'); k.textContent = '';
  const prox = t.prox ? (() => { const d = daysUntil(t.prox.proximoPago); return [d < 0 ? 'Vencida' : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : fechaCorta(t.prox.proximoPago), t.prox.nombre, d < 0 ? 'up' : ''] })() : ['—', 'Sin cuotas pendientes', ''];
  for (const [l, v, sub, c] of [['Debes en total', money(t.debo), t.nDebo + (t.nDebo === 1 ? ' crédito' : ' créditos'), t.debo ? 'up' : ''], ['Te deben', money(t.meDeben), t.nMe + (t.nMe === 1 ? ' persona o crédito' : ' personas o créditos'), t.meDeben ? 'down' : ''], ['Cuotas al mes', money(t.cuotaMes), 'Suma de tus cuotas fijas', ''], ['Próximo pago', prox[0], prox[1], prox[2]]]) {
    const d = el('div', 'kpi'); d.append(el('div', 'cap', l), el('b', 'num amt-v' + (c ? ' ' + c : ''), v), el('div', 'note', sub)); k.append(d);
  }
  const open = S.cred.creditos.filter((c) => !c.cerrado), closed = S.cred.creditos.filter((c) => c.cerrado);
  const list = $('cList'); list.textContent = '';
  if (!open.length) list.append(el('p', 'empty', 'No tienes créditos activos. Agrega préstamos, tarjetas o dinero que te deben con «Nuevo crédito».'));
  for (const c of open) list.append(credCard(c));
  $('cClosedBox').hidden = !closed.length; $('cClosedN').textContent = '(' + closed.length + ')';
  const cl = $('cClosed'); cl.textContent = ''; for (const c of closed) cl.append(credCard(c));
}
function credCard(c) {
  const card = el('article', 'ccard'), hd = el('div', 'hd'), nm = el('div');
  nm.append(el('b', null, c.nombre)); if (c.entidad) nm.append(el('small', null, c.entidad));
  hd.append(nm, el('span', 'tag ' + (c.tipo === 'debo' ? 'debo' : 'medeben'), c.cerrado ? 'Pagado' : c.tipo === 'debo' ? 'Debo' : 'Me deben'));
  const amt = el('div', 'amt num amt-v', money(c.pendiente)); amt.append(el('small', null, c.cerrado ? 'Pagado por completo' : (c.tipo === 'debo' ? 'Te falta pagar' : 'Te falta recibir')));
  const pct = c.total ? Math.min(100, c.pagado / c.total * 100) : 0;
  const tr = el('div', 'track'), fl = el('div', pct >= 100 ? 'ok' : ''); fl.style.width = pct + '%'; tr.append(fl);
  const meta = el('div', 'cmeta');
  const box = (l, v, cls) => { const d = el('div', cls || ''); d.append(l); d.append(el('b', 'num amt-v', v)); meta.append(d); };
  box('Pagado', money(c.pagado) + ' de ' + money(c.total));
  box('Cuotas', c.cuotas ? c.pagosHechos + ' de ' + c.cuotas : c.pagosHechos + (c.pagosHechos === 1 ? ' pago' : ' pagos'));
  if (c.cuota) box('Cuota', money(c.cuota));
  if (c.tasa) box('Interés', String(c.tasa).replace('.', ',') + '% E.A.');
  if (c.proximoPago && !c.cerrado) {
    const d = daysUntil(c.proximoPago);
    box('Próximo pago', (d < 0 ? 'Vencida · ' : d === 0 ? 'Hoy · ' : d === 1 ? 'Mañana · ' : '') + fechaCorta(c.proximoPago), 'due' + (d < 0 ? ' late' : d <= 3 ? ' soon' : ''));
  }
  const acts = el('div', 'cacts');
  const btn = (txt, cls, fn) => { const b = el('button', 'btn ' + cls, txt); b.type = 'button'; b.onclick = fn; acts.append(b); };
  if (!c.cerrado) btn(c.tipo === 'debo' ? 'Registrar pago' : 'Registrar abono', 'primary', () => payCredito(c));
  btn('Editar', '', () => openCredForm(c));
  btn('Borrar', 'danger', () => deleteCredito(c));
  card.append(hd, amt, tr, meta, acts);
  const ps = S.cred.pagos.filter((p) => p.creditoId === c.id);
  if (ps.length) {
    const det = el('details'), sum = el('summary', null, 'Ver pagos (' + ps.length + ')'), ul = el('ul', 'list plist');
    for (const p of ps) {
      const li = el('li'), d = el('div'); d.append(el('span', null, fechaCorta(p.fecha) + ' ' + p.fecha.slice(0, 4))); if (p.nota) d.append(el('small', null, p.nota));
      const del = el('button', 'ib'); del.setAttribute('aria-label', 'Borrar pago'); del.innerHTML = ICON_TRASH; del.onclick = () => deletePago(c, p);
      li.append(d, el('b', 'num amt-v', money(p.monto)), del); ul.append(li);
    }
    det.append(sum, ul); card.append(det);
  }
  if (c.notas) card.append(el('p', 'note', c.notas));
  return card;
}
function applyCred(res) {
  S.cred = { creditos: res.creditos, pagos: res.pagos };
  if (res.movimiento) S.items.unshift(res.movimiento);
  if (res.movimientoBorrado) S.items = S.items.filter((x) => x.id !== res.movimientoBorrado);
  renderAll();
}
async function payCredito(c) {
  const sug = Math.min(c.cuota || c.pendiente, c.pendiente);
  await dialog({
    title: (c.tipo === 'debo' ? 'Pago de ' : 'Abono de ') + c.nombre,
    text: 'Te falta ' + (c.tipo === 'debo' ? 'pagar ' : 'recibir ') + money(c.pendiente) + '.', ok: 'Registrar',
    fields: [{ id: 'monto', label: 'Monto', money: true, value: sug }, { id: 'fecha', label: 'Fecha', type: 'date', value: today() }, { id: 'nota', label: 'Nota (opcional)', maxlength: 120 },
      { id: 'anotar', type: 'checkbox', value: true, label: c.tipo === 'debo' ? 'Anotarlo también como gasto (Deudas)' : 'Anotarlo también como ingreso' }],
    submit: async (v) => {
      const monto = digits(v.monto); if (!monto) return 'Escribe el monto.';
      applyCred(await api('POST', '/creditos/' + c.id + '/pagos', { monto, fecha: v.fecha, nota: v.nota.trim(), anotar: v.anotar }));
      toast(c.tipo === 'debo' ? 'Pago registrado' : 'Abono registrado');
    },
  });
}
async function deletePago(c, p) {
  const ok = await dialog({ title: 'Borrar pago', text: 'Se quitará el pago de ' + money(p.monto) + ' del ' + fechaCorta(p.fecha) + (p.movId ? ' y su movimiento.' : '.'), ok: 'Borrar', danger: true });
  if (!ok) return;
  try { applyCred(await api('DELETE', '/creditos/' + c.id + '/pagos/' + p.id)); toast('Pago borrado'); } catch (e) { toast(e.message); }
}
async function deleteCredito(c) {
  const ok = await dialog({ title: 'Borrar crédito', text: 'Se borrará «' + c.nombre + '» y su historial de pagos. Los movimientos que ya se anotaron se conservan.', ok: 'Borrar', danger: true });
  if (!ok) return;
  try { applyCred(await api('DELETE', '/creditos/' + c.id)); toast('Crédito borrado'); } catch (e) { toast(e.message); }
}
let credEdit = null, credTipo = 'debo', cuotaManual = false;
function setCredTipo(t) { credTipo = t; for (const b of document.querySelectorAll('#crTipo button')) b.classList.toggle('on', b.dataset.t === t); }
function credCalc() {
  const m = digits($('crMonto').value), n = digits($('crCuotas').value), tasa = parseFloat(String($('crTasa').value).replace(',', '.')) || 0;
  const est = cuotaEstimada(m, tasa, n);
  if (!cuotaManual) $('crCuota').placeholder = est ? group(est) + ' (calculada)' : 'Se calcula sola';
  const cuota = digits($('crCuota').value) || est;
  $('crCalc').textContent = n && cuota ? 'Cuota de ' + money(cuota) + ' × ' + n + ' = ' + money(cuota * n) + ' en total' + (cuota * n > m && m ? ' (' + money(cuota * n - m) + ' de intereses)' : '') + '.' : m ? 'Sin cuotas fijas: registra los pagos cuando los hagas.' : '';
}
function openCredForm(c) {
  credEdit = c || null; cuotaManual = !!(c && c.cuota);
  $('credT').textContent = c ? 'Editar crédito' : 'Nuevo crédito'; $('crErr').textContent = '';
  setCredTipo(c ? c.tipo : 'debo');
  $('crNombre').value = c?.nombre || ''; $('crEntidad').value = c?.entidad || ''; $('crMonto').value = c ? group(c.monto) : '';
  $('crTasa').value = c?.tasa ? String(c.tasa).replace('.', ',') : ''; $('crCuotas').value = c?.cuotas || ''; $('crCuota').value = c?.cuota ? group(c.cuota) : '';
  $('crDia').value = c?.diaPago || ''; $('crInicio').value = c?.fechaInicio || today(); $('crNotas').value = c?.notas || '';
  credCalc(); $('credDlg').classList.add('show'); setTimeout(() => $('crNombre').focus(), 60);
}
const closeCred = () => $('credDlg').classList.remove('show');
for (const b of document.querySelectorAll('#crTipo button')) b.onclick = () => setCredTipo(b.dataset.t);
for (const id of ['crMonto', 'crCuotas', 'crCuota', 'crDia']) $(id).addEventListener('input', (e) => { e.target.value = id === 'crMonto' || id === 'crCuota' ? group(digits(e.target.value)) : String(digits(e.target.value) || ''); if (id === 'crCuota') cuotaManual = !!e.target.value; credCalc(); });
$('crTasa').addEventListener('input', credCalc);
$('cNew').onclick = () => openCredForm(null);
$('crNo').onclick = closeCred;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('credDlg').classList.contains('show')) closeCred(); });
$('credForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('crErr').textContent = '';
  const tasa = parseFloat(String($('crTasa').value).replace(',', '.')) || 0;
  const body = { tipo: credTipo, nombre: $('crNombre').value.trim(), entidad: $('crEntidad').value.trim(), monto: digits($('crMonto').value), tasa, cuotas: digits($('crCuotas').value), diaPago: digits($('crDia').value), fechaInicio: $('crInicio').value, notas: $('crNotas').value.trim() };
  const cuota = digits($('crCuota').value);
  if (cuota) body.cuota = cuota; else if (credEdit) body.cuota = 0;
  if (!body.nombre) { $('crErr').textContent = 'Ponle un nombre.'; return; }
  if (!body.monto) { $('crErr').textContent = 'Escribe el monto.'; return; }
  $('crOk').disabled = true;
  try {
    const res = credEdit ? await api('PUT', '/creditos/' + credEdit.id, body) : await api('POST', '/creditos', body);
    applyCred(res); closeCred(); toast(credEdit ? 'Crédito actualizado' : 'Crédito agregado');
  } catch (er) { $('crErr').textContent = er.message; }
  $('crOk').disabled = false;
});

/* ================= ajustes ================= */
async function saveAj(patch) { try { S.aj = await api('PUT', '/ajustes', patch); $('setHint').textContent = 'Guardado.'; } catch (e) { $('setHint').textContent = e.message; } renderAll(); }
function fillSettings() {
  if (document.activeElement !== $('budget')) $('budget').value = group(S.aj.presupuesto);
  $('lockMin').value = String(S.aj.bloqueo); $('remind').value = String(S.aj.recordatorio);
  applyHide();
}
function applyHide() { document.body.classList.toggle('hide-amt', !!S.aj.ocultar); $('eyeBtn').classList.toggle('on', !!S.aj.ocultar); $('hideSw').checked = !!S.aj.ocultar; }
$('eyeBtn').onclick = () => { S.aj.ocultar = !S.aj.ocultar; applyHide(); saveAj({ ocultar: S.aj.ocultar }); };
$('hideSw').onchange = (e) => { S.aj.ocultar = e.target.checked; applyHide(); saveAj({ ocultar: S.aj.ocultar }); };
let bT = null;
$('budget').addEventListener('input', (e) => { const v = digits(e.target.value); e.target.value = group(v); clearTimeout(bT); bT = setTimeout(() => saveAj({ presupuesto: v }), 700); });
$('lockMin').onchange = (e) => saveAj({ bloqueo: Number(e.target.value) });
$('remind').onchange = (e) => saveAj({ recordatorio: Number(e.target.value) });
let ACCTS = [];
async function logout(all) {
  closeUser();
  const others = ACCTS.filter((c) => !c.activa);
  const text = all ? 'Se cerrarán todas las cuentas abiertas en este dispositivo.'
    : others.length ? 'Se cierra @' + S.me.usuario + ' y pasas a @' + others[0].usuario + '.'
    : 'Tendrás que volver a entrar con tu usuario y contraseña en este dispositivo.';
  if (!(await dialog({ title: all ? 'Cerrar todas las cuentas' : 'Cerrar sesión', text, ok: all ? 'Cerrar todas' : 'Cerrar sesión', danger: true }))) return;
  let r = await api('POST', '/auth/logout' + (all ? '?todas=1' : '')).catch(() => ({}));
  try { sessionStorage.clear(); } catch {}
  if (remote()) {
    const t = TOK.read();
    if (all) { await Promise.all(t.o.map((x) => apiFetch('POST', '/auth/logout', undefined, x).catch(() => {}))); TOK.write({ a: '', o: [] }); r = {}; }
    else { const nx = others[0]; const i = nx ? nx._i : -1; t.a = i >= 0 ? t.o[i] : ''; if (i >= 0) t.o.splice(i, 1); TOK.write(t); r = { siguiente: nx ? nx.usuario : '' }; }
  }
  if (r && r.siguiente) { try { sessionStorage.setItem('mc_toast', 'Ahora estás en @' + r.siguiente); } catch {} location.reload(); return; }
  showLogin('Cerraste sesión.');
}
async function switchTo(usuario) {
  closeUser();
  try {
    if (remote()) {
      const t = TOK.read(), c = ACCTS.find((x) => !x.activa && x.usuario === usuario);
      if (!c) throw new ApiError('Esa cuenta ya no está abierta en este dispositivo.', 404);
      const tk = t.o[c._i]; t.o.splice(c._i, 1); t.o.unshift(t.a); t.a = tk; TOK.write(t);
    } else await api('POST', '/cuentas/cambiar', { usuario });
    try { sessionStorage.setItem('mc_toast', 'Ahora estás en @' + usuario); } catch {}
    location.reload();
  } catch (e) { toast(e.message); loadAccounts(); }
}
function initials(n) { return String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '·'; }
async function loadAccounts() {
  if (remote()) {
    const t = TOK.read(), list = [{ usuario: S.me?.usuario, nombre: S.me?.nombre, activa: true }], keep = [];
    for (const tk of t.o) {
      try {
        const r = await apiFetch('GET', '/me', undefined, tk);
        if (!r.ok) continue;
        const u = (await r.json()).usuario;
        if (u.usuario === S.me?.usuario || list.some((x) => x.usuario === u.usuario)) continue;
        keep.push(tk); list.push({ usuario: u.usuario, nombre: u.nombre, activa: false, _i: keep.length - 1 });
      } catch {}
    }
    t.o = keep; TOK.write(t); ACCTS = list;
  } else {
    try { ACCTS = (await api('GET', '/cuentas')).cuentas || []; } catch { ACCTS = []; }
  }
  const box = $('upAccts'); box.textContent = '';
  const others = ACCTS.filter((c) => !c.activa);
  if (others.length) {
    box.append(el('h4', null, 'Cambiar a'));
    for (const c of others) {
      const b = el('button', 'item acct'); b.type = 'button'; b.setAttribute('role', 'menuitem');
      const av = el('span', 'mini', initials(c.nombre || c.usuario));
      const tx = el('span', 'tx'); tx.append(el('b', null, c.nombre || c.usuario), el('span', null, '@' + c.usuario));
      b.append(av, tx); b.onclick = () => switchTo(c.usuario);
      box.append(b);
    }
  }
  $('upOutAll').hidden = !others.length;
  $('upOutTxt').textContent = others.length ? 'Cerrar sesión de @' + (S.me?.usuario || '') : 'Cerrar sesión';
  $('userBtn').classList.toggle('multi', others.length > 0);
}
$('logoutBtn').onclick = () => logout(false);

/* menú de cuenta */
function closeUser() { $('userPop').classList.remove('show'); $('userBtn').setAttribute('aria-expanded', 'false'); }
function openUser() {
  closeMonths();
  const r = $('userBtn').getBoundingClientRect(), pop = $('userPop'), w = pop.offsetWidth || 260;
  pop.style.top = (r.bottom + 8) + 'px';
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  $('upLock').hidden = !S.me?.tienePin;
  loadAccounts();
  pop.classList.add('show'); $('userBtn').setAttribute('aria-expanded', 'true');
  setTimeout(() => pop.querySelector('.item')?.focus(), 30);
}
$('userBtn').onclick = () => ($('userPop').classList.contains('show') ? closeUser() : openUser());
document.addEventListener('pointerdown', (e) => { if ($('userPop').classList.contains('show') && !e.target.closest('#userPop') && !e.target.closest('#userBtn')) closeUser(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('userPop').classList.contains('show')) { closeUser(); $('userBtn').focus(); } });
addEventListener('resize', closeUser);
$('userPop').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-u]'); if (!b) return;
  const u = b.dataset.u;
  if (u === 'salir') return logout(false);
  if (u === 'salirtodas') return logout(true);
  if (u === 'agregar') return showAddAccount();
  closeUser();
  if (u === 'ajustes') go('ajustes');
  else if (u === 'clave') $('pwBtn').click();
  else if (u === 'bloquear') { if (S.me?.tienePin) showLock('unlock'); }
  else if (u === 'otras') {
    if (!(await dialog({ title: 'Cerrar las demás sesiones', text: 'Se cerrará tu cuenta en todos los otros celulares y computadores. Este dispositivo sigue abierto.', ok: 'Cerrar las demás', danger: true }))) return;
    await api('DELETE', '/sesiones').then(() => toast('Se cerraron las demás sesiones')).catch((er) => toast(er.message));
    if (S.view && document.querySelector('#v-ajustes:not([hidden])')) loadSecurity();
  }
});
$('pwBtn').onclick = () => dialog({
  title: 'Cambiar contraseña', text: 'Usa al menos 10 caracteres con letras y números. Tus otras sesiones se cerrarán.', ok: 'Cambiar',
  fields: [{ id: 'a', label: 'Contraseña actual', type: 'password', autocomplete: 'current-password' }, { id: 'n', label: 'Nueva contraseña', type: 'password', autocomplete: 'new-password' }, { id: 'n2', label: 'Repítela', type: 'password', autocomplete: 'new-password' }],
  submit: async (v) => { if (v.n !== v.n2) return 'Las contraseñas nuevas no coinciden.'; await api('POST', '/me/clave', { actual: v.a, nueva: v.n }); toast('Contraseña cambiada'); },
});

$('dl').onclick = async () => {
  try {
    const r = await apiFetch('GET', '/exportar.csv');
    if (!r.ok) throw new Error('No se pudo descargar.');
    const url = URL.createObjectURL(await r.blob());
    const a = el('a'); a.href = url; a.download = 'mis-cuentas.csv'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    $('setHint').textContent = 'Archivo listo. Ábrelo con Excel.';
  } catch (e) { $('setHint').textContent = e.message; }
};

/* ================= PIN y bloqueo ================= */
let entry = '', padMode = 'unlock', firstPin = '', busy = false;
const PINLEN = 4;
(function buildPad() { const p = $('pad'); for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 't', '0', 'x']) { const b = el('button', k === 't' || k === 'x' ? 't' : '', k === 't' ? 'Salir' : k === 'x' ? 'Borrar' : k); b.type = 'button'; b.dataset.k = k; if (k === 't') b.id = 'padAlt'; p.append(b); } })();
function dots() { const d = $('dots'); d.textContent = ''; for (let i = 0; i < PINLEN; i++) d.append(el('i', i < entry.length ? 'f' : '')); }
function showLock(mode) {
  padMode = mode; entry = ''; firstPin = ''; $('lmsg').textContent = ''; dots();
  $('lockT').textContent = mode === 'unlock' ? 'Ingresa tu PIN' : 'Crea un PIN de 4 dígitos';
  $('lockSub').textContent = mode === 'unlock' ? 'Hola, ' + (S.me?.nombre || S.me?.usuario || '') : 'Te lo pediremos al abrir la app en cualquier equipo.';
  $('padAlt').textContent = mode === 'unlock' ? 'Salir' : 'Cancelar';
  $('lock').classList.add('show');
  if (mode === 'unlock') { S.locked = true; closeSheet(); }
}
function closeLock() { $('lock').classList.remove('show'); if (S.locked) { S.locked = false; renderAll(); } touch(); }
function shake(msg) { $('lmsg').textContent = msg; const d = $('dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); entry = ''; setTimeout(dots, 320); }
async function padKey(k) {
  if (busy) return;
  if (k === 'x') { entry = entry.slice(0, -1); dots(); return; }
  if (k === 't') {
    if (padMode === 'unlock') { await api('POST', '/auth/logout').catch(() => {}); showLogin('Entra con tu contraseña.'); }
    else closeLock();
    return;
  }
  if (entry.length >= PINLEN) return;
  entry += k; dots(); if (entry.length < PINLEN) return;
  busy = true;
  try {
    if (padMode === 'unlock') {
      try { await api('POST', '/pin/verificar', { pin: entry }); closeLock(); loadItems(); }
      catch (e) { if (e.status !== 401) shake(e.message); }
    } else if (padMode === 'new') { firstPin = entry; padMode = 'confirm'; entry = ''; $('lockT').textContent = 'Confirma tu PIN'; setTimeout(dots, 150); }
    else {
      if (entry !== firstPin) { padMode = 'new'; firstPin = ''; $('lockT').textContent = 'Crea un PIN de 4 dígitos'; shake('No coinciden. Vuelve a crearlo.'); return; }
      await api('PUT', '/pin', { pin: entry }); const had = S.me.tienePin; S.me.tienePin = true;
      closeLock(); renderPinState(); toast(had ? 'PIN cambiado' : 'PIN activado');
    }
  } catch (e) { shake(e.message); } finally { busy = false; }
}
$('pad').onclick = (e) => { const b = e.target.closest('button'); if (b) padKey(b.dataset.k); };
document.addEventListener('keydown', (e) => { if (!$('lock').classList.contains('show')) return; if (/^\d$/.test(e.key)) padKey(e.key); else if (e.key === 'Backspace') padKey('x'); });
function renderPinState() {
  const on = !!S.me?.tienePin;
  $('pinState').textContent = on ? 'Activo · se pide al abrir la app' : 'Sin PIN'; $('pinBtn').textContent = on ? 'Cambiar' : 'Activar';
  $('pinOffRow').hidden = !on; $('lockBtn').hidden = !on;
}
$('pinBtn').onclick = () => showLock('new');
$('pinOff').onclick = () => dialog({
  title: 'Quitar PIN', text: 'Escribe tu contraseña para confirmar.', ok: 'Quitar PIN', danger: true,
  fields: [{ id: 'c', label: 'Contraseña', type: 'password', autocomplete: 'current-password' }],
  submit: async (v) => { await api('DELETE', '/pin', { clave: v.c }); S.me.tienePin = false; renderPinState(); toast('PIN quitado'); },
});
$('lockBtn').onclick = () => { if (S.me?.tienePin) showLock('unlock'); };
let lastAct = Date.now(), hiddenAt = 0;
function touch() { lastAct = Date.now(); }
for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, touch, { passive: true });
setInterval(() => { if (S.me?.tienePin && !S.locked && Date.now() - lastAct > (S.aj.bloqueo || 5) * 60000) showLock('unlock'); }, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (S.me?.tienePin && !S.locked && hiddenAt && Date.now() - hiddenAt > 60000) showLock('unlock');
  else if (S.me && !S.locked && hiddenAt && Date.now() - hiddenAt > 30000) loadItems();
});

/* ================= categorías propias ================= */
const CAT_ICONS = ['comida', 'mercado', 'transporte', 'casa', 'servicios', 'salud', 'salidas', 'ropa', 'suscripciones', 'deudas', 'ahorro', 'otros', 'salario', 'extra', 'ventas', 'dinero', 'gym', 'estudio', 'libro', 'mascota', 'regalo', 'viaje', 'carro', 'familia', 'musica', 'codigo', 'corazon', 'planta', 'ideas', 'estrella', 'personal', 'trabajo'];
const CAT_COLORS = ['#FF375F', '#FF9F0A', '#FFD60A', '#34C759', '#248A3D', '#30B0C7', '#0071E3', '#5E5CE6', '#AF52DE', '#BF5AF2', '#A2845E', '#8E8E93'];
let catTab = 'g', ceIdx = -1, ceColor = CAT_COLORS[0], ceIcon = 'otros';
function drawCatEditor() {
  for (const b of $('catSeg').children) b.classList.toggle('on', b.dataset.t === catTab);
  const ul = $('catEd'); ul.textContent = '';
  const list = catList(catTab);
  list.forEach((c) => {
    const li = el('li', 'ced');
    const b = el('button', 'lbadge'); b.type = 'button'; b.append(ICONS.badge(catIcon(c.tipo, c.nombre), c.color)); b.setAttribute('aria-label', 'Editar ' + c.nombre);
    const n = S.items.filter((x) => x.tipo === c.tipo && x.categoria === c.nombre).length;
    const tx = el('div', 'cetx'); tx.append(el('b', null, c.nombre), el('small', null, (n ? n + ' movimiento' + (n === 1 ? '' : 's') : 'Sin movimientos') + (c.palabras ? ' · reconoce: ' + c.palabras.split(/\s+/).slice(0, 4).join(', ') + (c.palabras.split(/\s+/).length > 4 ? '…' : '') : '')));
    const open = () => openCatEditor(catList().indexOf(c));
    b.onclick = open; tx.onclick = open;
    const d = el('button', 'ib'); d.type = 'button'; d.innerHTML = ICON_TRASH; d.setAttribute('aria-label', 'Borrar ' + c.nombre); d.disabled = list.length < 2;
    d.onclick = async () => {
      if (!(await dialog({ title: 'Borrar ' + c.nombre, text: n ? 'Tus ' + n + ' movimientos de ' + c.nombre + ' se quedan como están; solo deja de aparecer para anotar.' : 'Deja de aparecer para anotar.', ok: 'Borrar', danger: true }))) return;
      saveCats(catList().filter((x) => x !== c));
    };
    li.append(b, tx, d); ul.append(li);
  });
}
// Una categoría tuya que quedó en el otro tipo (la creaste en Gastos pero la dices como ingreso):
// si no tiene movimientos allá se mueve; si tiene, se crea igual en este tipo. Así el movimiento cae donde dijiste.
async function adoptCat(from, name, to) {
  const all = catList().map((x) => ({ ...x }));
  const src = all.find((x) => x.tipo === from && x.nombre === name); if (!src) return null;
  const used = S.items.some((x) => x.tipo === from && x.categoria === name);
  if (used) all.push({ ...src, tipo: to }); else src.tipo = to;
  try { S.aj = await api('PUT', '/ajustes', { categorias: all }); drawChips(); buildCatFilter(); return name; } catch { return null; }
}
async function saveCats(cs) {
  try { S.aj = await api('PUT', '/ajustes', { categorias: cs }); toast('Categorías guardadas'); } catch (e) { toast(e.message); }
  drawCatEditor(); drawChips(); buildCatFilter(); renderAll();
}
function drawCatPicker() {
  $('cePrev').textContent = ''; $('cePrev').append(ICONS.badge(ceIcon, ceColor, 'lg'));
  const cs = $('ceColors'); cs.textContent = '';
  for (const c of CAT_COLORS) { const b = el('button', 'sw' + (c === ceColor ? ' on' : '')); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', 'Color'); b.onclick = () => { ceColor = c; drawCatPicker(); }; cs.append(b); }
  const is = $('ceIcons'); is.textContent = '';
  for (const k of CAT_ICONS) { const b = el('button', 'ic' + (k === ceIcon ? ' on' : '')); b.type = 'button'; b.innerHTML = ICONS.svg(k); b.setAttribute('aria-label', k); b.style.setProperty('--bc', ceColor); b.onclick = () => { ceIcon = k; drawCatPicker(); }; is.append(b); }
}
function openCatEditor(i) {
  ceIdx = i; const c = i >= 0 ? catList()[i] : null;
  $('ceT').textContent = c ? 'Editar categoría' : (catTab === 'g' ? 'Nueva categoría de gasto' : 'Nueva categoría de ingreso');
  $('ceName').value = c?.nombre || ''; $('ceWords').value = c?.palabras || (c ? [nameWords(c.nombre), autoWords(c.nombre)].join(' ').trim() : ''); delete $('ceWords').dataset.own;
  ceColor = c?.color || CAT_COLORS[catList(catTab).length % CAT_COLORS.length]; ceIcon = c ? catIcon(c.tipo, c.nombre) : 'otros';
  $('ceTipo').hidden = !!c; for (const b of $('ceTipo').children) b.classList.toggle('on', b.dataset.t === catTab);
  $('ceErr').textContent = ''; drawCatPicker(); $('catDlg').classList.add('show'); setTimeout(() => $('ceName').focus(), 60);
}
$('ceName').addEventListener('input', () => {
  const v = $('ceName').value;
  if (ceIdx < 0) { const k = ICONS.iconFor('', v); if (k !== 'bandera') { ceIcon = k; drawCatPicker(); } }
  // Sugiere las palabras para reconocerla por voz mientras no las hayas escrito tú.
  const w = $('ceWords'); if (!w.dataset.own) w.value = [nameWords(v), autoWords(v)].join(' ').replace(/\s+/g, ' ').trim();
});
$('ceWords').addEventListener('input', () => { $('ceWords').dataset.own = '1'; });
$('ceTipo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; catTab = b.dataset.t; for (const x of $('ceTipo').children) x.classList.toggle('on', x === b); $('ceT').textContent = catTab === 'g' ? 'Nueva categoría de gasto' : 'Nueva categoría de ingreso'; drawCatEditor(); };
$('ceNo').onclick = () => $('catDlg').classList.remove('show');
$('catForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('ceName').value.trim(); if (!name) { $('ceErr').textContent = 'Escribe un nombre.'; return; }
  const all = catList().map((x) => ({ ...x }));
  const words = plainName($('ceWords').value).replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (ceIdx >= 0) {
    const old = all[ceIdx];
    if (all.some((x, j) => j !== ceIdx && x.tipo === old.tipo && plainName(x.nombre) === plainName(name))) { $('ceErr').textContent = 'Ya tienes una categoría con ese nombre.'; return; }
    if (old.nombre !== name) {
      const n = S.items.filter((x) => x.tipo === old.tipo && x.categoria === old.nombre).length;
      if (n) { try { await api('POST', '/categorias/renombrar', { tipo: old.tipo, de: old.nombre, a: name }); for (const x of S.items) if (x.tipo === old.tipo && x.categoria === old.nombre) x.categoria = name; } catch (er) { $('ceErr').textContent = er.message; return; } }
    }
    Object.assign(all[ceIdx], { nombre: name, color: ceColor, icono: ceIcon, palabras: words });
  } else {
    if (all.some((x) => x.tipo === catTab && plainName(x.nombre) === plainName(name))) { $('ceErr').textContent = 'Ya tienes una categoría con ese nombre.'; return; }
    all.push({ nombre: name, tipo: catTab, color: ceColor, icono: ceIcon, palabras: words });
  }
  $('catDlg').classList.remove('show'); saveCats(all);
});
$('catSeg').onclick = (e) => { const b = e.target.closest('button'); if (b) { catTab = b.dataset.t; drawCatEditor(); } };
$('catNew').onclick = () => openCatEditor(-1);
$('catReset').onclick = async () => { if (await dialog({ title: 'Volver a las de siempre', text: 'Se restauran las categorías originales. Tus movimientos no cambian.', ok: 'Restaurar' })) saveCats([]); };

$('learnSw').onchange = (e) => { try { localStorage.setItem('mc_learn', e.target.checked ? '1' : '0'); } catch {} renderLearnInfo(); renderAll(); };

/* ================= notificaciones push ================= */
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function b64ToU8(b64) { const p = '='.repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); }
async function currentSub() { const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
function pushBanner(show, text) {
  const b = $('pushBanner'); if (!b || sessionStorage.getItem('mc_pbx')) { if (b) b.hidden = true; return; }
  b.hidden = !show; if (text) $('pbText').textContent = text;
}
async function refreshPushUi() {
  const btn = $('pushBtn'), note = $('pushNote');
  if (!window.isSecureContext) { btn.disabled = true; note.textContent = 'Requiere que la app se abra por https.'; return; }
  if (!pushSupported()) { pushBanner(isIOS && !standalone(), 'En iPhone, para recibir avisos con la app cerrada: toca Compartir → «Agregar a inicio» y ábrela desde ahí.'); btn.disabled = true; note.textContent = isIOS && !standalone() ? 'En iPhone: primero agrégala a la pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí.' : 'Este navegador no admite notificaciones.'; return; }
  const sub = await currentSub().catch(() => null);
  pushBanner(!sub && Notification.permission !== 'denied', 'Activa las notificaciones para recibir avisos aunque la app esté cerrada.');
  if (Notification.permission === 'denied') { pushBanner(true, 'Las notificaciones están bloqueadas: toca el candado junto a la dirección → Permisos → Notificaciones → Permitir.'); btn.disabled = true; note.textContent = 'Bloqueadas en este navegador. Actívalas en los permisos del sitio.'; return; }
  btn.disabled = false; btn.textContent = sub ? 'Probar' : 'Activar';
  note.textContent = sub ? 'Activadas en este equipo.' : 'Recordatorios y avisos de presupuesto.';
}
$('pushBtn').onclick = async () => {
  try {
    let sub = await currentSub();
    if (sub) { const r = await api('POST', '/push/prueba'); toast(r.enviados ? 'Notificación de prueba enviada' : 'No se pudo enviar la prueba'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { refreshPushUi(); return; }
    const reg = await navigator.serviceWorker.ready;
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(S.pushKey) });
    await api('POST', '/push/suscribir', sub.toJSON());
    toast('Notificaciones activadas');
  } catch (e) { toast(e.message || 'No se pudieron activar las notificaciones.'); }
  refreshPushUi();
};

$('pbBtn').onclick = () => $('pushBtn').click();
$('pbX').onclick = () => { $('pushBanner').hidden = true; try { sessionStorage.setItem('mc_pbx', '1'); } catch {} };

/* ================= instalar la app ================= */
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installRow').hidden = false; $('installBtn').hidden = false; $('installNote').textContent = 'Ábrela como una app, sin el navegador.'; });
addEventListener('appinstalled', () => { $('installRow').hidden = true; toast('App instalada'); });
if (isIOS && !standalone()) { $('installRow').hidden = false; $('installBtn').hidden = true; $('installNote').textContent = 'En Safari toca Compartir y luego «Agregar a pantalla de inicio».'; }
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('installRow').hidden = true; };

/* ================= voz ================= */
const NUMW = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, 'dieciséis': 16, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, 'veintiún': 21, veintiuno: 21, 'veintidós': 22, veintidos: 22, 'veintitrés': 23, veintitres: 23, veinticuatro: 24, veinticinco: 25, 'veintiséis': 26, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900, medio: 0.5 };
function parseAmount(s) {
  // «1 250 000» → «1250000»
  s = String(s).replace(/\b(\d{1,3})((?:\s\d{3})+)\b/g, (m, a, b) => a + b.replace(/\s/g, ''));
  const toks = s.toLowerCase().replace(/\$/g, ' ').split(/\s+/); let total = 0, cur = 0, started = false, unit = 0;
  for (let w of toks) {
    w = w.replace(/[¿?¡!]/g, '');
    // «medio millón», «millón y medio», «dos mil y media»
    if (/^(medio|media)$/.test(w)) { if (unit && !cur) { total += unit / 2; unit = 0; started = true; continue; } cur += 0.5; started = true; continue; }
    let n = null;
    if (/^\d[\d.,]*$/.test(w)) { w = w.replace(/[.,]$/, ''); n = /[.,]\d{3}(\D|$)/.test(w) ? Number(w.replace(/[.,]/g, '')) : Number(w.replace(',', '.')); }
    else if (w in NUMW) n = NUMW[w];
    if (n != null && !Number.isNaN(n)) { cur += n; started = true; continue; }
    if (/^(mil|k|lucas?|barras?)$/.test(w) && (started || w === 'mil')) { total += (cur || 1) * 1000; cur = 0; started = true; unit = 1000; continue; }
    if (/^(mill[oó]n|millones|palos?|m)$/.test(w) && (started || /^mill[oó]n$/.test(w))) { total = (total + (cur || 1)) * 1e6; cur = 0; started = true; unit = 1e6; continue; }
    if (w === 'y' || (w === 'de' && !started)) continue;
    if (started && (total || cur)) break;
  }
  return Math.round(total + cur);
}
const guessType = (s) => (/(me pagaron|me pago|me pagan|me paga|recibi|recibo|ingres|gane|gano|ganamos|ganaste|gana |ganancia|me gane|me llega|me llego|me llegaron|me consignaron|me transfirieron|me depositaron|me giraron|me enviaron|me mandaron|me devolvieron|me dieron|me regalaron|me abonaron|cobre|entrada de|vendi|salario|sueldo|nomina|quincena|prima|propina|freelance|honorarios)/.test(plain(s)) ? 'i' : 'g');
// «tutoría», «tutorías», «tutorias» y «Tutorías» son lo mismo: se compara sin plural ni tildes.
const stem = (w) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w);
function kwCat(t, s) {
  const ws = words(s).map(plainName);
  const hit = (k0) => { const k = plainName(k0), ks = stem(k); return k && !STOPW.has(k) && ws.some((w) => w === k || stem(w) === ks || (k.length >= 4 && w.startsWith(k)) || (ks.length >= 4 && w.startsWith(ks))); };
  for (const [c, list] of Object.entries(KW[t])) if (list.split(' ').some(hit)) return c;
  return null;
}
const saysExpense = (s) => /\b(gaste|gastamos|pague|pagamos|compre|compramos|me cobraron|me costo|costo|salio|debo|perdi)\b/.test(plain(s));
function guessCat(t, s) {
  const ws = words(s);
  const k = kwCat(t, s); if (k) return k;
  // Si no hay palabra conocida, aprende de tus propios movimientos: misma palabra en la nota, misma categoría.
  const skip = new Set(['gaste', 'pague', 'compre', 'mil', 'lucas', 'pesos', 'para', 'por', 'con', 'una', 'uno', 'unos', 'unas', 'del', 'los', 'las', 'que', 'en', 'de', 'el', 'la', 'me', 'mi']);
  const score = {};
  for (const m of S.items) {
    if (m.tipo !== t || !m.nota || m.categoria === 'Otros') continue;
    const mw = new Set(words(m.nota));
    for (const w of ws) if (w.length >= 3 && !skip.has(w) && !/^\d+$/.test(w) && mw.has(w)) score[m.categoria] = (score[m.categoria] || 0) + 1;
  }
  const best = Object.entries(score).sort((x, y) => y[1] - x[1])[0];
  return best ? best[0] : null;
}
function summaryText() {
  const now = new Date(), { inn, out } = monthTotals(mkey(now.getFullYear(), now.getMonth())), b = S.aj.presupuesto;
  let t = 'En ' + MESES[now.getMonth()].toLowerCase() + ' llevas ' + money(out) + ' en gastos y ' + money(inn) + ' en ingresos. Tienes ' + money(inn - out) + ' disponibles.';
  if (b) t += out > b ? ' Te pasaste del presupuesto por ' + money(out - b) + '.' : ' Del presupuesto te quedan ' + money(b - out) + '.';
  return t;
}
function speak(text) {
  toast(text);
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\$\s?/g, '').replace(/\./g, '')); u.lang = 'es-CO';
    const vs = speechSynthesis.getVoices(), v = vs.find((x) => /^es-(CO|419|MX|US)/i.test(x.lang)) || vs.find((x) => /^es/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch {}
}
$('sayBtn').onclick = () => speak(summaryText());
// «… nota para el cumpleaños de Ana» → solo lo que va después de «nota» queda como nota.
function splitNote(text) {
  const m = text.match(/^(.*?)(?:[,.;:]\s*)?\b(?:con\s+)?(?:la\s+)?(?:nota|notas|anota|apunta|comentario|descripci[oó]n)\b\s*(?:que\s+diga\s+|que\s+dice\s+|dice\s+|:\s*)?(.*)$/i);
  if (!m || !m[2].trim()) return { main: text, nota: '' };
  const nota = m[2].trim().replace(/[.\s]+$/, '');
  return { main: m[1].trim(), nota: nota.charAt(0).toUpperCase() + nota.slice(1) };
}
async function handleSpeech(text) {
  text = text.trim(); if (!text) return;
  const { main, nota } = splitNote(text);
  if (/(cu[aá]nto|c[oó]mo voy|resumen|me queda)/i.test(text) && !parseAmount(text)) { speak(summaryText()); return; }
  let monto = parseAmount(main);
  let tipo0 = guessType(main);
  let categoria = kwCat(tipo0, main);
  if (!categoria) {
    // Nombraste una categoría del otro tipo: «un millón de tutoría» con Tutoría en ingresos.
    const other = tipo0 === 'i' ? 'g' : 'i', c = kwCat(other, main);
    if (c && tipo0 === 'g' && !saysExpense(main)) { tipo0 = 'i'; categoria = c; }
    else if (c && !isDefaultCat(other, c)) categoria = await adoptCat(other, c, tipo0);
  }
  if (!categoria) categoria = guessCat(tipo0, main);
  const learned = learnOn() ? LEARN.match(main.replace(/\d[\d.,]*|\b(mil|lucas?|pesos|millones?|mill[oó]n|palos?)\b/gi, ' ')) : null;
  if (!categoria && learned?.cat && learned.tipoMov === tipo0) categoria = learned.cat;
  if (!categoria && tipo0 === 'i') {
    // Ingreso sin categoría: la que más usas, o la que encaja con lo que dijiste.
    const pm = plain(main), ins = catList('i').map((c) => c.nombre);
    const pick = (n) => ins.find((x) => plain(x) === n);
    const freq = {}; for (const x of S.items) if (x.tipo === 'i') freq[x.categoria] = (freq[x.categoria] || 0) + 1;
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0];
    categoria = (/(regal|me dieron|propina|bono|premio)/.test(pm) && pick('extra')) || (/(vendi|venta)/.test(pm) && pick('ventas')) || (/(pagaron|consign|transfir|deposit|nomina|sueldo|salario|quincena)/.test(pm) && (top || pick('salario'))) || top || pick('otros') || ins[0];
  }
  let usedUsual = false;
  if (!monto && categoria) { monto = usualAmount(tipo0, categoria, main); usedUsual = !!monto; }
  if (!monto) { $('hint').textContent = 'No entendí el monto en «' + text + '». Intenta: «gasté 20 mil en taxi».'; return; }
  const tipo = tipo0;
  // Sin categoría reconocida: se guarda de una vez en «Otros» con lo que dijiste como nota; con Deshacer o tocándolo lo cambias.
  let guessed = false, nota2 = nota;
  if (!categoria) {
    const ls = catList(tipo).map((c) => c.nombre);
    categoria = ls.find((x) => plainName(x) === 'otros') || ls[ls.length - 1]; guessed = true;
    if (!nota2) { const rest = main.replace(/\$?\d[\d.,]*|\b(un|una|medio|media|mil|lucas?|pesos|millones?|mill[oó]n|palos?|y)\b/gi, ' ').replace(/\s+/g, ' ').trim(); nota2 = rest.charAt(0).toUpperCase() + rest.slice(1); }
  }
  try {
    const m = await addMov({ tipo, monto, categoria, nota: nota2.slice(0, 120), fecha: today() });
    trainLearn();
    $('hint').textContent = guessed ? 'No reconocí la categoría en «' + text + '», así que lo guardé en ' + categoria + '. Si quieres que la reconozca, añade esa palabra a la categoría en Ajustes.' : usedUsual ? 'No dijiste el monto: usé el de siempre, ' + money(monto) + '.' : 'Anotado por voz: «' + text + '».';
    toast((tipo === 'g' ? 'Gasto' : 'Ingreso') + ' de ' + money(monto) + ' en ' + categoria, async () => { await api('DELETE', '/movimientos/' + m.id).catch(() => {}); S.items = S.items.filter((x) => x.id !== m.id); renderAll(); });
  } catch (e) { $('hint').textContent = e.message; }
}
// Limpia lo que devuelve el dictado: muletillas, signos y números dichos con palabras.
const NUMWORDS = { cero: 0, uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50 };
function cleanSpeech(t) {
  let s = String(t).replace(/[¡!]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/^(?:eh+|em+|este|bueno|ok|oye|okey|a ver|mira)[,\s]+/i, '');
  // Puntuación dicha en voz: «coma», «punto», «dos puntos».
  s = s.replace(/\s+punto y coma\s+/gi, '; ').replace(/\s+dos puntos\s*/gi, ': ').replace(/\s+coma\s+/gi, ', ').replace(/\s+punto(?: y aparte| y seguido)?(?:\s+|$)/gi, '. ');
  // «a las ocho y media», «a las tres de la tarde», «el veinticinco de diciembre», «en veinte minutos»
  const plainW = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // «cuarenta y cinco» → «45»
  s = s.replace(/\b(treinta|cuarenta|cincuenta)\s+y\s+(uno|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/gi, (m, a, b) => String(NUMWORDS[plainW(a)] + NUMWORDS[plainW(b)]));
  s = s.replace(/\b(a las?|las|el|en|dentro de|para las?|de)\s+(\d{1,2})\s+y\s+(\d{1,2})\b/gi, (m, pre, a, b) => pre + ' ' + a + ':' + b.padStart(2, '0'));
  s = s.replace(/\b(a las?|las|el|en|dentro de|para las?|de)\s+([a-záéíóúñ]+)(?:\s+y\s+([a-záéíóúñ]+))?\b/gi, (m, pre, w1, w2) => {
    const a = NUMWORDS[plainW(w1)]; if (a == null || (a === 1 && /^(en|de|el)$/i.test(pre))) return m;
    const b = w2 != null ? NUMWORDS[plainW(w2)] : null;
    if (w2 != null && b == null) return pre + ' ' + a + ' y ' + w2; // «a las ocho y media»
    return pre + ' ' + (b != null && a >= 20 && b < 10 ? a + b : a) + (b != null && !(a >= 20 && b < 10) ? ' y ' + b : '');
  });
  s = s.replace(/\b(a las?|para las?|tipo|sobre las?)\s+(\d{1,2})\s+y\s+(\d{1,2})\b/gi, (m, pre, a, b) => pre + ' ' + a + ':' + b.padStart(2, '0'));
  return s.replace(/\s+([,.])/g, '$1').trim();
}
const VOICE_EXAMPLE = 'Por ejemplo: «gasté 25 mil en almuerzo».';
function voiceScore(t) {
  const { main } = splitNote(t), m = parseAmount(main);
  return (m ? 3 : 0) + (m && m % 100 === 0 ? 0.5 : 0) + (guessCat(guessType(main), main) ? 2 : 0);
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const VOZ_ERR = {
  'not-allowed': 'El micrófono está bloqueado para este sitio. Permítelo en el candado de la barra de direcciones.',
  'service-not-allowed': 'El navegador no permite el dictado en este sitio.',
  'no-speech': 'No te escuché. Toca el micrófono y habla de nuevo.',
  'audio-capture': 'No encontré un micrófono en este equipo.',
  network: 'El dictado necesita internet y no pudo conectarse. Intenta de nuevo.',
  aborted: 'Dictado cancelado.',
  'language-not-supported': 'Este navegador no reconoce español para dictado.',
};
if (!window.isSecureContext) {
  // Chrome y Safari solo permiten el micrófono en sitios https: en http el dictado se queda colgado.
  $('mic').hidden = true;
  $('voiceNote').textContent = 'El dictado por voz necesita que la app se abra por https (con un dominio). Por ahora puedes escribir normalmente; «Escuchar» sí funciona.';
} else if (SR) {
  // Dictado mejorado: escucha de forma continua hasta que haces una pausa, pide varias
  // interpretaciones al navegador y se queda con la que mejor se entiende (voiceScore).
  // Suena un pitido corto y vibra cuando ya puedes hablar, para no perder las primeras palabras.
  let rec = null, segs = [], interimText = '', listening = false, gotSomething = false, watchdog = null, hardStop = null, lang = 'es-CO';
  const beep = (f = 880, d = 0.12) => {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      window.__mcAudio = window.__mcAudio || new C(); const a = window.__mcAudio; if (a.state === 'suspended') a.resume();
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.02);
    } catch {}
  };
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
  const best = (alts) => {
    let top = alts[0] || '', score = -Infinity;
    alts.forEach((t, i) => { const sc = voiceScore(t) - i * 0.5; if (sc > score) { score = sc; top = t; } });
    return top;
  };
  const currentText = () => (segs.map(best).join(' ') + ' ' + interimText).replace(/\s+/g, ' ').trim();
  const reset = () => {
    listening = false; clearTimeout(watchdog); clearTimeout(hardStop);
    $('mic').classList.remove('rec'); $('mic').setAttribute('aria-label', 'Dictar por voz');
  };
  const finish = () => {
    if (!listening) return;
    const t = currentText(); segs = []; interimText = '';
    reset(); beep(660, 0.1);
    if (t) { buzz(40); handleSpeech(cleanSpeech(t)); }
    else if (!gotSomething && !$('hint').dataset.err) $('hint').textContent = VOZ_ERR['no-speech'];
  };
  const stopSoon = (ms) => { clearTimeout(watchdog); watchdog = setTimeout(() => { try { rec.stop(); } catch {} setTimeout(finish, 700); }, ms); };
  const startRec = () => {
    rec = new SR(); rec.lang = lang; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 5;
    rec.onaudiostart = () => { beep(880, 0.12); buzz(30); $('hint').textContent = 'Habla ahora… ' + VOICE_EXAMPLE; };
    rec.onresult = (e) => {
      gotSomething = true; let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) segs[i] = Array.from(r, (x) => x.transcript.trim());
        else interim += r[0].transcript;
      }
      interimText = interim;
      $('hint').textContent = 'Escuchando: ' + currentText();
      // Pausa de 1,8 s tras una frase completa, o 3 s si va a mitad: termina.
      stopSoon(interim ? 3000 : 1800);
    };
    rec.onerror = (e) => {
      if (e.error === 'language-not-supported' && lang !== 'es-ES') { lang = 'es-ES'; reset(); try { startRec(); } catch {} return; }
      if (e.error === 'no-speech' && gotSomething) return;
      $('hint').dataset.err = '1'; $('hint').textContent = VOZ_ERR[e.error] || 'No se pudo usar el dictado (' + e.error + ').';
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { $('mic').hidden = true; }
    };
    rec.onend = finish;
    delete $('hint').dataset.err; segs = []; interimText = ''; gotSomething = false;
    rec.start();
    listening = true;
    $('mic').classList.add('rec'); $('mic').setAttribute('aria-label', 'Detener dictado'); $('hint').textContent = 'Activando el micrófono… espera el pitido.';
    // Si el navegador no responde nada en 8 s, se cancela para que nunca quede colgado.
    watchdog = setTimeout(() => { if (!gotSomething) { try { rec.abort(); } catch {} $('hint').dataset.err = '1'; $('hint').textContent = VOZ_ERR['no-speech']; reset(); } }, 8000);
    hardStop = setTimeout(() => { try { rec.stop(); } catch {} setTimeout(finish, 700); }, 25000); // máximo 25 s
  };
  $('mic').hidden = false;
  $('mic').onclick = () => {
    if (listening) { try { rec.stop(); } catch {} setTimeout(finish, 700); return; }
    try { startRec(); } catch (e) { reset(); $('hint').textContent = 'No se pudo iniciar el dictado. Intenta de nuevo.'; }
  };
} else {
  $('voiceNote').textContent = 'El dictado por voz funciona en Chrome, Edge y Safari recientes. En este navegador puedes escribir normalmente.';
}

/* ================= administración ================= */
const genPass = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(12)); let s = ''; for (const n of r) s += a[n % a.length]; return s.slice(0, 10) + (r[0] % 10) + 'k'; };
$('nuGen').onclick = () => { $('nuPass').value = genPass(); };
$('newUser').addEventListener('submit', async (e) => {
  e.preventDefault(); $('nuMsg').textContent = '';
  const body = { usuario: $('nuUser').value.trim(), nombre: $('nuName').value.trim(), clave: $('nuPass').value, admin: $('nuAdmin').checked };
  try {
    await api('POST', '/admin/usuarios', body);
    await dialog({ title: 'Cuenta creada', text: 'Comparte estos datos con ' + (body.nombre || body.usuario) + ' por un medio privado. Al entrar se le pedirá cambiar la contraseña.', fields: [{ secret: 'Usuario: ' + body.usuario }, { secret: 'Contraseña: ' + body.clave }], ok: 'Listo' });
    $('newUser').reset(); loadAdmin();
  } catch (err) { $('nuMsg').textContent = err.message; }
});
async function loadAdmin() {
  if (!S.me?.admin) return;
  let users, log;
  try { [users, log] = await Promise.all([api('GET', '/admin/usuarios'), api('GET', '/admin/actividad')]); } catch { return; }
  const ul = $('userList'); ul.textContent = '';
  for (const u of users) {
    const li = el('li'), d = el('div'), name = el('b', null, u.nombre || u.usuario);
    if (u.admin) name.append(el('span', 'tag', 'admin')); if (!u.activo) name.append(el('span', 'tag off', 'desactivada'));
    d.append(name, el('small', null, '@' + u.usuario + ' · ' + u.movimientos + ' movimientos · ' + (u.ultimoAcceso ? 'último acceso ' + when(u.ultimoAcceso) : 'nunca ha entrado')));
    const acts = el('div', 'acts');
    const mk = (t, cls, fn) => { const b = el('button', 'btn ' + cls, t); b.type = 'button'; b.onclick = fn; acts.append(b); };
    if (u.id !== S.me.id) {
      mk('Nueva clave', '', async () => {
        const pw = genPass();
        const ok = await dialog({ title: 'Restablecer contraseña', text: 'Se cerrarán las sesiones de @' + u.usuario + ' y se quitará su PIN. Esta será su contraseña temporal:', fields: [{ secret: pw }], ok: 'Restablecer', submit: async () => { await api('PATCH', '/admin/usuarios/' + u.id, { clave: pw }); } });
        if (ok) toast('Contraseña restablecida');
      });
      mk(u.activo ? 'Desactivar' : 'Activar', '', async () => { await api('PATCH', '/admin/usuarios/' + u.id, { activo: !u.activo }).catch((e) => toast(e.message)); loadAdmin(); });
      mk('Borrar', 'danger', async () => {
        const ok = await dialog({ title: 'Borrar cuenta', text: 'Se borrarán la cuenta de @' + u.usuario + ' y todos sus movimientos. No se puede deshacer. Escribe el usuario para confirmar.', danger: true, ok: 'Borrar',
          fields: [{ id: 'c', label: 'Usuario', autocomplete: 'off' }], submit: async (v) => { await api('DELETE', '/admin/usuarios/' + u.id, { confirmar: v.c.trim() }); } });
        if (ok) { toast('Cuenta borrada'); loadAdmin(); }
      });
    } else acts.append(el('small', null, 'Tú'));
    li.append(d, acts); ul.append(li);
  }
  const lg = $('adminLog'); lg.textContent = '';
  if (!log.length) lg.append(el('li', 'empty', 'Sin actividad.'));
  for (const e of log.slice(0, 50)) lg.append(evRow(e, true));
}

/* ================= autor ================= */
const RED_ICONS = {
  github: '<svg viewBox="0 0 24 24" class="fill"><path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.5 0-.24-.01-1.05-.01-1.9-2.78.62-3.37-1.22-3.37-1.22-.46-1.2-1.11-1.53-1.11-1.53-.9-.63.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.9 1.56 2.36 1.11 2.93.85.09-.67.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.31.1-2.72 0 0 .84-.28 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.46.1 2.72.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.79-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .28.18.6.69.5A10.26 10.26 0 0 0 22 12.25C22 6.58 17.52 2 12 2z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" class="fill"><path d="M6.94 8.5H3.56V20.5H6.94V8.5Z"/><path d="M5.25 3.5A1.94 1.94 0 1 0 5.25 7.38 1.94 1.94 0 0 0 5.25 3.5Z"/><path d="M20.5 20.5H17.13v-6.3c0-1.5-.03-3.44-2.1-3.44-2.1 0-2.42 1.64-2.42 3.33v6.41H9.23V8.5h3.24v1.64h.05c.45-.85 1.55-1.75 3.2-1.75 3.42 0 4.06 2.25 4.06 5.18v6.93Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>',
  web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
};
fetch(BASE + 'autor.json').then((r) => r.json()).then((a) => {
  $('autorNombre').textContent = a.nombre || '';
  $('autorRol').textContent = a.rol || '';
  const av = $('autorIni');
  av.textContent = String(a.nombre || '').split(/\s+/).filter(Boolean).map((x) => x[0]).filter((_, i, arr) => i === 0 || i === arr.length - 2).join('').slice(0, 2).toUpperCase();
  if (/^https:\/\/avatars\.githubusercontent\.com\//.test(a.foto || '')) {
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onload = () => { av.textContent = ''; av.append(img); };
    img.src = a.foto;
  }
  const box = $('autorRedes'); box.textContent = '';
  for (const r of a.redes || []) {
    if (!/^https:\/\//.test(r.url || '')) continue;
    const l = el('a', 'red'); l.href = r.url; l.target = '_blank'; l.rel = 'noopener';
    const ic = el('span', 'ico'); ic.innerHTML = RED_ICONS[String(r.red || '').toLowerCase()] || RED_ICONS.web;
    const tx = el('span', 'tx'); tx.append(el('b', null, r.red || ''), el('span', null, r.usuario || r.url.replace(/^https:\/\/(www\.)?/, '')));
    l.append(ic, tx);
    box.append(l);
  }
}).catch(() => {});

/* ================= versión ================= */
// La página (GitHub Pages) y el servidor se publican por separado: se muestran los dos commits.
const loadVersion = () => fetch(CFG.api + '/salud').then((r) => r.json()).catch(() => ({})).then((d) => {
  const web = CFG.web || '', srv = String(d.commit || ''), c = (web || srv).slice(0, 7);
  const ver = d.version || 'local';
  $('appVer').textContent = 'Versión ' + ver + (c ? ' · ' + c : '');
  $('lgVer').textContent = 'Versión ' + ver + (c ? ' · ' + c : '');
  const box = $('appCommit'); box.textContent = '';
  const link = (sha) => { const a = el('a', null, sha.slice(0, 7)); a.href = 'https://github.com/LucianoMejia/mis-cuentas/commit/' + encodeURIComponent(sha); a.target = '_blank'; a.rel = 'noopener'; return a; };
  const fmt = (f) => new Date(f + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  if (web) { box.append('App ', link(web)); if (CFG.webFecha) box.append(' · ' + fmt(CFG.webFecha)); }
  if (srv && srv !== web) { if (web) box.append(el('br')); box.append('Servidor ', link(srv)); if (d.fecha) box.append(' · ' + fmt(d.fecha)); }
  if (!web && !srv) box.textContent = 'Compilación local (sin commit).';
});

let rzT = null;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (S.me) renderAll(); }, 200); });

/* ================= arranque ================= */
drawChips(); dots();
if ('serviceWorker' in navigator && window.isSecureContext) {
  // Siempre la versión nueva: busca actualización al abrir y, si cambia, recarga una sola vez.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE, updateViaCache: 'none' }).then((r) => { r.update().catch(() => {}); setInterval(() => r.update().catch(() => {}), 30 * 60000); }).catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'refresh') loadItems(); });
}
addEventListener('online', () => { if (S.me) loadItems(); });
addEventListener('offline', () => setSync('off', 'Sin conexión'));
loadConfig().then(() => { loadVersion(); boot(false); });
})();
