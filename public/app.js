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
const CATS = {
  g: [['Comida', '#FF375F'], ['Mercado', '#30B0C7'], ['Transporte', '#0071E3'], ['Casa', '#AF52DE'], ['Servicios', '#FF9F0A'], ['Salud', '#34C759'], ['Salidas', '#FF453A'], ['Ropa', '#BF5AF2'], ['Suscripciones', '#5E5CE6'], ['Deudas', '#8E8E93'], ['Ahorro', '#248A3D'], ['Otros', '#A2845E']],
  i: [['Salario', '#248A3D'], ['Extra', '#30B0C7'], ['Ventas', '#0071E3'], ['Otros', '#A2845E']],
};
const KW = {
  g: { Comida: 'almuerzo desayuno cena comida restaurante rappi domicilio café cafe pizza hamburguesa corrientazo empanada arepa onces', Mercado: 'mercado supermercado éxito exito d1 carulla olímpica olimpica jumbo fruver tienda ara', Transporte: 'uber didi taxi bus buseta transmilenio metro gasolina peaje parqueadero pasaje moto cabify indriver', Casa: 'arriendo hipoteca administración administracion casa apartamento', Servicios: 'luz agua gas internet celular recibo claro movistar tigo wom energía energia', Salud: 'droguería drogueria farmacia médico medico medicina eps odontólogo odontologo cita', Salidas: 'cine fiesta bar cerveza rumba concierto salida viaje paseo', Ropa: 'ropa zapatos tenis camisa pantalón pantalon peluquería peluqueria barbería barberia', Suscripciones: 'netflix spotify disney youtube prime suscripción suscripcion icloud chatgpt max', Deudas: 'tarjeta cuota préstamo prestamo deuda crédito credito', Ahorro: 'ahorro ahorré ahorre cdt inversión inversion' },
  i: { Salario: 'salario sueldo nómina nomina quincena prima', Extra: 'freelance extra honorarios bono trabajo', Ventas: 'vendí vendi venta ventas' },
};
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
const S = { me: null, aj: {}, items: [], type: 'g', cat: null, tab: 'inicio', locked: false, view: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })(), seg: null, pushKey: null };

/* ================= API ================= */
// Si la página está en otro dominio (GitHub Pages), MC_API trae la dirección del servidor y la sesión
// viaja como token en la cabecera Authorization. Si la sirve el mismo servidor, se usa una cookie HttpOnly.
const API = String(window.MC_API || '').replace(/\/$/, '');
const TOKEN_MODE = !!API;
const TK = 'mc_token';
const getToken = () => { try { return localStorage.getItem(TK) || ''; } catch { return ''; } };
const setToken = (t) => { try { t ? localStorage.setItem(TK, t) : localStorage.removeItem(TK); } catch {} };
class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function apiFetch(method, url, body) {
  const headers = { 'X-MC': '1' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (TOKEN_MODE && getToken()) headers.Authorization = 'Bearer ' + getToken();
  try {
    return await fetch(API + '/api' + url, { method, credentials: TOKEN_MODE ? 'omit' : 'same-origin', headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    setSync('off', 'Sin conexión');
    throw new ApiError('No hay conexión con el servidor.', 0);
  }
}
async function api(method, url, body) {
  const r = await apiFetch(method, url, body);
  let data = null; try { data = await r.json(); } catch {}
  if (r.status === 401 && !url.startsWith('/auth/') && !url.startsWith('/me/clave') && !(url === '/pin' && method === 'DELETE')) { setToken(''); showLogin(data?.error); throw new ApiError(data?.error || 'Inicia sesión.', 401); }
  if (!r.ok) throw new ApiError(data?.error || 'Algo salió mal.', r.status);
  setSync('ok', 'Conectado');
  return data;
}
function setSync(cls, txt) { const s = $('sync'); s.className = 'sync ' + cls; s.lastElementChild.textContent = txt; }

/* ================= pantallas ================= */
function showOnly(id) { for (const x of ['login', 'mustChange', 'app']) $(x).hidden = x !== id; }
function showLogin(msg) {
  S.me = null; S.items = []; closeLock();
  showOnly('login'); $('lgErr').textContent = msg && msg !== 'Inicia sesión.' ? msg : '';
  setTimeout(() => $('lgUser').focus(), 50);
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('lgBtn').disabled = true; $('lgErr').textContent = '';
  try {
    const r = await api('POST', '/auth/login', { usuario: $('lgUser').value.trim(), clave: $('lgPass').value, ...(TOKEN_MODE ? { modo: 'token' } : {}) });
    if (TOKEN_MODE) setToken(r.token);
    $('lgPass').value = '';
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
  if (TOKEN_MODE && !getToken()) { showLogin(); return; }
  try { me = await api('GET', '/me'); } catch (e) { if (e.status !== 401) { showOnly('login'); $('lgErr').textContent = e.message; } return; }
  S.me = me.usuario; S.aj = me.ajustes; S.pushKey = me.pushKey;
  if (S.me.debeCambiarClave) { showOnly('mustChange'); $('mcUser').value = S.me.usuario; $('mcOld').focus(); return; }
  showOnly('app');
  $('adminTab').hidden = !S.me.admin;
  $('whoName').textContent = S.me.nombre || S.me.usuario; $('whoUser').textContent = '@' + S.me.usuario + (S.me.admin ? ' · administrador' : '');
  fillSettings(); renderPinState();
  if (S.me.tienePin && !fresh) showLock('unlock');
  // Ajusta la zona horaria del recordatorio a la de este equipo.
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz && tz !== S.aj.zona) api('PUT', '/ajustes', { zona: tz }).then((a) => (S.aj = a)).catch(() => {});
  await loadItems();
  const h = location.hash.slice(1);
  go(['inicio', 'stats', 'ajustes', 'admin'].includes(h) && (h !== 'admin' || S.me.admin) ? h : 'inicio');
  refreshPushUi();
}
async function loadItems() {
  try { S.items = await api('GET', '/movimientos'); renderAll(); } catch {}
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
      const l = el('label', 'field', f.label); const i = el('input', 'input');
      i.type = f.type || 'text'; if (f.autocomplete) i.autocomplete = f.autocomplete; if (f.inputmode) i.inputMode = f.inputmode; if (f.maxlength) i.maxLength = f.maxlength;
      inputs[f.id] = i; l.append(i); box.append(l);
    }
    $('dlgNo').hidden = !!fields.find((f) => f.secret) && !submit;
    $('dlg').classList.add('show');
    setTimeout(() => (Object.values(inputs)[0] || $('dlgOk')).focus(), 60);
    const close = (v) => { $('dlg').classList.remove('show'); $('dlgForm').onsubmit = null; $('dlgNo').onclick = null; resolve(v); };
    $('dlgForm').onsubmit = async (e) => {
      e.preventDefault();
      const vals = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value]));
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
    const i = el('i'); i.style.background = c; b.append(i, n); box.append(b);
  }
}
function setType(t) { S.type = t; S.cat = null; for (const [id, v] of [['tG', 'g'], ['tI', 'i']]) { $(id).classList.toggle('on', t === v); $(id).setAttribute('aria-pressed', t === v); } drawChips(); check(); }
function check() { $('saveBtn').disabled = !(digits($('amt').value) > 0 && S.cat); }
$('tG').onclick = () => setType('g'); $('tI').onclick = () => setType('i');
$('chips').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.cat = b.dataset.c; drawChips(); check(); if (!digits($('amt').value)) $('amt').focus(); };
$('amt').addEventListener('input', (e) => { e.target.value = group(digits(e.target.value)); check(); });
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
    $('amt').value = ''; $('note').value = ''; $('date').value = today(); S.cat = null; drawChips();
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
  $('mesTxt').textContent = MESES[S.view.m] + ' ' + S.view.y;
  if (S.locked || !S.me) return;
  renderHome(); renderAlerts();
  if (S.tab === 'stats') renderStats();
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
  const list = $('list'); list.textContent = '';
  if (!mine.length) { list.append(el('li', 'empty', 'No hay movimientos en ' + MESES[S.view.m].toLowerCase() + '. Anota el primero.')); return; }
  let last = '';
  for (const x of mine) {
    if (x.fecha !== last) { last = x.fecha; list.append(el('li', 'cap day', new Date(x.fecha + 'T12:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }))); }
    const li = el('li', 'it'), dot = el('div', 'dot', (x.categoria || '?').slice(0, 1)); dot.style.background = color(x.tipo, x.categoria);
    const t = el('div', 't'); t.append(el('b', null, x.categoria)); if (x.nota) t.append(el('span', null, x.nota));
    const v = el('div', 'v num amt-v' + (x.tipo === 'i' ? ' in' : ''), (x.tipo === 'i' ? '+' : '−') + money(x.monto));
    const del = el('button', 'ib'); del.dataset.id = x.id; del.setAttribute('aria-label', 'Borrar movimiento'); del.innerHTML = ICON_TRASH;
    li.append(dot, t, v, del); list.append(li);
  }
}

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
    const r = el('div', 'crow'), l = el('span', null, c); l.append(el('small', null, Math.round(v / out * 100) + '%'));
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
  login_ok: ['Inicio de sesión', 'ev-ok'], login_fail: ['Contraseña incorrecta', 'ev-bad'], logout: ['Cierre de sesión', 'ev-info'],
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
  if (S.aj.recordatorio >= 0 && now.getHours() >= S.aj.recordatorio && !S.items.some((x) => x.fecha === today())) A.push(['i', 'Hoy no has anotado nada', 'Si gastaste algo, anótalo ahora que lo recuerdas.']);
  return A;
}
function renderAlerts() {
  const A = computeAlerts(), ul = $('alerts'); ul.textContent = '';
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
  for (const [id, n] of [['v-inicio', 'inicio'], ['v-stats', 'stats'], ['v-ajustes', 'ajustes'], ['v-admin', 'admin']]) $(id).hidden = n !== v;
  try { if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); } catch {}
  if (v === 'ajustes' || v === 'stats') loadSecurity();
  if (v === 'admin') loadAdmin();
  renderAll(); window.scrollTo({ top: 0 });
}
$('dockBar').onclick = (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
$('prev').onclick = () => { S.view.m--; if (S.view.m < 0) { S.view.m = 11; S.view.y--; } renderAll(); };
$('next').onclick = () => { S.view.m++; if (S.view.m > 11) { S.view.m = 0; S.view.y++; } renderAll(); };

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
$('logoutBtn').onclick = async () => { await api('POST', '/auth/logout').catch(() => {}); setToken(''); showLogin(); };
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
    if (padMode === 'unlock') { await api('POST', '/auth/logout').catch(() => {}); setToken(''); showLogin('Entra con tu contraseña.'); }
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

/* ================= notificaciones push ================= */
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function b64ToU8(b64) { const p = '='.repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); }
async function currentSub() { const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
async function refreshPushUi() {
  const btn = $('pushBtn'), note = $('pushNote');
  if (!window.isSecureContext) { btn.disabled = true; note.textContent = 'Requiere que la app se abra por https.'; return; }
  if (!pushSupported()) { btn.disabled = true; note.textContent = isIOS && !standalone() ? 'En iPhone: primero agrégala a la pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí.' : 'Este navegador no admite notificaciones.'; return; }
  const sub = await currentSub().catch(() => null);
  if (Notification.permission === 'denied') { btn.disabled = true; note.textContent = 'Bloqueadas en este navegador. Actívalas en los permisos del sitio.'; return; }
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

/* ================= instalar la app ================= */
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installRow').hidden = false; $('installBtn').hidden = false; $('installNote').textContent = 'Ábrela como una app, sin el navegador.'; });
addEventListener('appinstalled', () => { $('installRow').hidden = true; toast('App instalada'); });
if (isIOS && !standalone()) { $('installRow').hidden = false; $('installBtn').hidden = true; $('installNote').textContent = 'En Safari toca Compartir y luego «Agregar a pantalla de inicio».'; }
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('installRow').hidden = true; };

/* ================= voz ================= */
const NUMW = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, 'dieciséis': 16, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, 'veintiún': 21, veintiuno: 21, 'veintidós': 22, veintidos: 22, 'veintitrés': 23, veintitres: 23, veinticuatro: 24, veinticinco: 25, 'veintiséis': 26, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900, medio: 0.5 };
function parseAmount(s) {
  const toks = s.toLowerCase().replace(/\$/g, ' ').split(/\s+/); let total = 0, cur = 0, started = false;
  for (let w of toks) {
    w = w.replace(/[¿?¡!]/g, '');
    let n = null;
    if (/^\d[\d.,]*$/.test(w)) { w = w.replace(/[.,]$/, ''); n = /[.,]\d{3}(\D|$)/.test(w) ? Number(w.replace(/[.,]/g, '')) : Number(w.replace(',', '.')); }
    else if (w in NUMW) n = NUMW[w];
    if (n != null && !Number.isNaN(n)) { cur += n; started = true; continue; }
    if (/^(mil|k|lucas?|barras?)$/.test(w) && started) { total += (cur || 1) * 1000; cur = 0; continue; }
    if (/^(mill[oó]n|millones|palos?|m)$/.test(w) && started) { total = (total + (cur || 1)) * 1e6; cur = 0; continue; }
    if (w === 'y' || (w === 'de' && !started)) continue;
    if (started && (total || cur)) break;
  }
  return Math.round(total + cur);
}
const guessType = (s) => (/(me pagaron|recib[ií]|ingres|gan[eé]|me lleg[oó]|me consignaron|vend[ií]|salario|sueldo|n[oó]mina|quincena|prima)/i.test(s) ? 'i' : 'g');
function guessCat(t, s) { s = ' ' + s.toLowerCase() + ' '; for (const [c, ws] of Object.entries(KW[t])) for (const w of ws.split(' ')) if (new RegExp('[^a-záéíóúñ0-9]' + w + '[^a-záéíóúñ0-9]').test(s)) return c; return 'Otros'; }
function summaryText() {
  const now = new Date(), { inn, out } = monthTotals(mkey(now.getFullYear(), now.getMonth())), b = S.aj.presupuesto;
  let t = 'En ' + MESES[now.getMonth()].toLowerCase() + ' llevas ' + money(out) + ' en gastos y ' + money(inn) + ' en ingresos. Tienes ' + money(inn - out) + ' disponibles.';
  if (b) t += out > b ? ' Te pasaste del presupuesto por ' + money(out - b) + '.' : ' Del presupuesto te quedan ' + money(b - out) + '.';
  return t;
}
function speak(text) {
  if (!('speechSynthesis' in window)) { toast(text); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\$\s?/g, '').replace(/\./g, '')); u.lang = 'es-CO';
  const v = speechSynthesis.getVoices().find((x) => /^es/i.test(x.lang)); if (v) u.voice = v;
  speechSynthesis.speak(u); toast(text);
}
$('sayBtn').onclick = () => speak(summaryText());
async function handleSpeech(text) {
  text = text.trim(); if (!text) return;
  if (/(cu[aá]nto|c[oó]mo voy|resumen|me queda)/i.test(text) && !parseAmount(text)) { speak(summaryText()); return; }
  const monto = parseAmount(text);
  if (!monto) { $('hint').textContent = 'No entendí el monto en «' + text + '». Intenta: «gasté 20 mil en taxi».'; return; }
  const tipo = guessType(text), categoria = guessCat(tipo, text);
  try {
    const m = await addMov({ tipo, monto, categoria, nota: text.slice(0, 120), fecha: today() });
    $('hint').textContent = 'Anotado por voz: «' + text + '».';
    toast((tipo === 'g' ? 'Gasto' : 'Ingreso') + ' de ' + money(monto) + ' en ' + categoria, async () => { await api('DELETE', '/movimientos/' + m.id).catch(() => {}); S.items = S.items.filter((x) => x.id !== m.id); renderAll(); });
  } catch (e) { $('hint').textContent = e.message; }
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const rec = new SR(); rec.lang = 'es-CO'; rec.interimResults = true; rec.continuous = false;
  let finalText = '', listening = false;
  rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) finalText += ' ' + r[0].transcript; else interim += r[0].transcript; } $('hint').textContent = 'Escuchando: ' + (finalText + ' ' + interim).trim(); };
  rec.onend = () => { listening = false; $('mic').classList.remove('rec'); $('mic').setAttribute('aria-label', 'Dictar por voz'); const t = finalText; finalText = ''; if (t.trim()) handleSpeech(t); };
  rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') $('hint').textContent = 'El micrófono no está permitido. Puedes seguir escribiendo.'; };
  $('mic').hidden = false;
  $('mic').onclick = () => {
    if (listening) { rec.stop(); return; }
    finalText = ''; try { rec.start(); listening = true; $('mic').classList.add('rec'); $('mic').setAttribute('aria-label', 'Detener dictado'); $('hint').textContent = 'Escuchando…'; } catch {}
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

/* ================= arranque ================= */
drawChips(); dots();
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'refresh') loadItems(); });
}
addEventListener('online', () => { if (S.me) loadItems(); });
addEventListener('offline', () => setSync('off', 'Sin conexión'));
boot(false);
})();
