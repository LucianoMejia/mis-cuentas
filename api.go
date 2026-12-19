package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

/* ---------- utilidades JSON ---------- */

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func jsonErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// readBody lee el JSON (máx. 64 KB) en un mapa para poder saber qué campos vinieron.
func readBody(w http.ResponseWriter, r *http.Request) (map[string]json.RawMessage, bool) {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	m := map[string]json.RawMessage{}
	if r.ContentLength == 0 {
		return m, true
	}
	if err := json.NewDecoder(r.Body).Decode(&m); err != nil {
		if errors.Is(err, io.EOF) {
			return map[string]json.RawMessage{}, true
		}
		var mbe *http.MaxBytesError
		if errors.As(err, &mbe) {
			jsonErr(w, http.StatusRequestEntityTooLarge, "Solicitud demasiado grande.")
		} else {
			jsonErr(w, http.StatusBadRequest, "JSON inválido.")
		}
		return nil, false
	}
	return m, true
}

func bStr(m map[string]json.RawMessage, k string) string {
	var s string
	if v, ok := m[k]; ok {
		json.Unmarshal(v, &s)
	}
	return s
}

func bNum(m map[string]json.RawMessage, k string) (float64, bool) {
	v, ok := m[k]
	if !ok {
		return 0, false
	}
	var f float64
	if err := json.Unmarshal(v, &f); err == nil {
		return f, true
	}
	var s string
	if err := json.Unmarshal(v, &s); err == nil {
		if f, err := strconv.ParseFloat(strings.TrimSpace(s), 64); err == nil {
			return f, true
		}
	}
	return math.NaN(), true
}

func bBool(m map[string]json.RawMessage, k string) (bool, bool) {
	v, ok := m[k]
	if !ok {
		return false, false
	}
	var b bool
	if err := json.Unmarshal(v, &b); err != nil {
		var f float64
		if json.Unmarshal(v, &f) == nil {
			return f != 0, true
		}
		var s string
		json.Unmarshal(v, &s)
		return s != "", true
	}
	return b, true
}

var dateRe = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

func isDate(s string) bool {
	if !dateRe.MatchString(s) {
		return false
	}
	_, err := time.Parse("2006-01-02", s)
	return err == nil
}

/* ---------- formas públicas ---------- */

func publicUser(u User) map[string]any {
	return map[string]any{"id": u.ID, "usuario": u.Username, "nombre": u.Nombre, "admin": u.IsAdmin, "debeCambiarClave": u.MustChange, "tienePin": u.PinHash != ""}
}

func movOut(m Mov) map[string]any {
	return map[string]any{"id": m.ID, "tipo": m.Tipo, "monto": m.Monto, "categoria": m.Categoria, "nota": m.Nota, "fecha": m.Fecha, "creado": m.Creado}
}

/* ---------- rutas ---------- */

func (a *App) routes(mux *http.ServeMux) {
	api := http.NewServeMux()

	api.HandleFunc("POST /api/auth/login", a.login)
	api.HandleFunc("POST /api/auth/logout", a.logout)

	api.HandleFunc("GET /api/me", a.requireAuth(a.me))
	a.accountRoutes(api)
	api.HandleFunc("POST /api/me/clave", a.requireAuth(a.changePassword))
	api.HandleFunc("GET /api/ajustes", a.requireAuth(func(w http.ResponseWriter, r *http.Request) { writeJSON(w, 200, authOf(r).User.Ajustes) }))
	api.HandleFunc("PUT /api/ajustes", a.requireAuth(a.putAjustes))

	api.HandleFunc("GET /api/movimientos", a.requireAuth(a.listMovs))
	api.HandleFunc("POST /api/movimientos", a.requireAuth(a.createMov))
	api.HandleFunc("PUT /api/movimientos/{id}", a.requireAuth(a.updateMov))
	api.HandleFunc("DELETE /api/movimientos/{id}", a.requireAuth(a.deleteMov))
	api.HandleFunc("POST /api/movimientos/{id}/restaurar", a.requireAuth(a.restoreMov))
	api.HandleFunc("GET /api/exportar.csv", a.requireAuth(a.exportCSV))
	api.HandleFunc("POST /api/categorias/renombrar", a.requireAuth(func(w http.ResponseWriter, r *http.Request) {
		b, ok := readBody(w, r)
		if !ok {
			return
		}
		tipo, de, to := bStr(b, "tipo"), clip(bStr(b, "de"), 40), clip(bStr(b, "a"), 40)
		if (tipo != "g" && tipo != "i") || de == "" || to == "" {
			jsonErr(w, 400, "Datos inválidos.")
			return
		}
		n, err := a.store.RenameCategory(authOf(r).User.ID, tipo, de, to)
		if err != nil {
			jsonErr(w, 500, "No se pudo guardar.")
			return
		}
		writeJSON(w, 200, map[string]int{"cambiados": n})
	}))

	api.HandleFunc("PUT /api/pin", a.requireAuth(a.setPin))
	api.HandleFunc("POST /api/pin/verificar", a.requireAuth(a.verifyPin))
	api.HandleFunc("DELETE /api/pin", a.requireAuth(a.removePin))

	api.HandleFunc("GET /api/seguridad", a.requireAuth(a.security))
	api.HandleFunc("DELETE /api/sesiones/{id}", a.requireAuth(a.revokeSession))
	api.HandleFunc("DELETE /api/sesiones", a.requireAuth(a.revokeOthers))

	api.HandleFunc("POST /api/push/suscribir", a.requireAuth(a.pushSubscribe))
	api.HandleFunc("POST /api/push/desuscribir", a.requireAuth(a.pushUnsubscribe))
	api.HandleFunc("POST /api/push/prueba", a.requireAuth(a.pushTest))

	api.HandleFunc("GET /api/admin/usuarios", a.requireAdmin(a.adminUsers))
	api.HandleFunc("POST /api/admin/usuarios", a.requireAdmin(a.adminCreate))
	api.HandleFunc("PATCH /api/admin/usuarios/{id}", a.requireAdmin(a.adminPatch))
	api.HandleFunc("DELETE /api/admin/usuarios/{id}", a.requireAdmin(a.adminDelete))
	api.HandleFunc("GET /api/admin/actividad", a.requireAdmin(a.adminActivity))

	a.creditRoutes(api)

	api.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) { jsonErr(w, http.StatusNotFound, "No encontrado.") })

	mux.Handle("/api/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		defer func() {
			if rec := recover(); rec != nil {
				logf("Error interno: %v", rec)
				jsonErr(w, http.StatusInternalServerError, "Error interno.")
			}
		}()
		a.csrf(api).ServeHTTP(w, r)
	}))
}

/* ---------- autenticación ---------- */

func (a *App) login(w http.ResponseWriter, r *http.Request) {
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	username := clip(bStr(b, "usuario"), 64)
	password := bStr(b, "clave")
	if len(password) > 200 {
		password = password[:200]
	}
	ipKey, userKey := "ip:"+a.clientIP(r), "user:"+strings.ToLower(username)
	b1, t1 := a.limiter.Blocked(ipKey, 20, 15*time.Minute)
	b2, t2 := a.limiter.Blocked(userKey, 5, 15*time.Minute)
	if b1 || b2 {
		wait := max(t1, t2)
		min := int(math.Ceil(wait.Minutes()))
		jsonErr(w, http.StatusTooManyRequests, fmt.Sprintf("Demasiados intentos. Espera %d minuto%s.", min, map[bool]string{true: "", false: "s"}[min == 1]))
		return
	}
	u, found := a.store.UserByName(username)
	hash := dummyHash
	if found {
		hash = u.PassHash
	}
	if !verifySecret(password, hash) || !found || !u.Activo {
		a.limiter.Hit(ipKey, 20, 15*time.Minute)
		a.limiter.Hit(userKey, 5, 15*time.Minute)
		if found {
			a.logEvent(u.ID, "login_fail", r, "")
		} else {
			a.logEvent(0, "login_fail", r, "usuario: "+username)
		}
		jsonErr(w, http.StatusUnauthorized, "Usuario o contraseña incorrectos.")
		return
	}
	a.limiter.Clear(userKey)
	out := map[string]any{"usuario": publicUser(u)}
	if o := r.Header.Get("Origin"); o != "" && a.originAllowed(o) {
		// Página en otro dominio (GitHub Pages): ella guarda la sesión y la manda en Authorization.
		out["token"] = a.createSession(w, r, u.ID)
	} else {
		a.keepPreviousOnLogin(w, r, u.ID)
		a.createSession(w, r, u.ID)
	}
	a.logEvent(u.ID, "login_ok", r, "")
	writeJSON(w, 200, out)
}

func (a *App) logout(w http.ResponseWriter, r *http.Request) {
	if au, ok := a.authFromRequest(r); ok {
		a.logEvent(au.User.ID, "logout", r, "")
	}
	all := r.URL.Query().Get("todas") == "1"
	a.destroySession(w, r)
	next := a.afterLogout(w, r, all)
	writeJSON(w, 200, map[string]any{"ok": true, "siguiente": next})
}

func (a *App) me(w http.ResponseWriter, r *http.Request) {
	u := authOf(r).User
	writeJSON(w, 200, map[string]any{"usuario": publicUser(u), "ajustes": u.Ajustes, "pushKey": a.push.PublicKey()})
}

func (a *App) changePassword(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	key := fmt.Sprintf("pw:%d", au.User.ID)
	if bl, _ := a.limiter.Blocked(key, 5, 15*time.Minute); bl {
		jsonErr(w, http.StatusTooManyRequests, "Demasiados intentos. Espera unos minutos.")
		return
	}
	if !verifySecret(bStr(b, "actual"), au.User.PassHash) {
		a.limiter.Hit(key, 5, 15*time.Minute)
		jsonErr(w, http.StatusUnauthorized, "La contraseña actual no es correcta.")
		return
	}
	nueva := bStr(b, "nueva")
	if p := passwordProblem(nueva); p != "" {
		jsonErr(w, http.StatusBadRequest, p)
		return
	}
	h := hashSecret(nueva)
	a.store.UpdateUser(au.User.ID, func(u *User) { u.PassHash = h; u.MustChange = false })
	a.store.DeleteSessions(func(s *Session) bool { return s.UserID == au.User.ID && s.ID != au.Session.ID })
	a.logEvent(au.User.ID, "clave_cambiada", r, "")
	writeJSON(w, 200, map[string]bool{"ok": true})
}

/* ---------- ajustes ---------- */

func (a *App) putAjustes(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	next := au.User.Ajustes
	if v, ok := bNum(b, "presupuesto"); ok {
		if math.IsNaN(v) || v < 0 || v >= 1e13 {
			jsonErr(w, 400, "Presupuesto inválido.")
			return
		}
		next.Presupuesto = int64(math.Round(v))
	}
	if v, ok := bNum(b, "recordatorio"); ok {
		if math.IsNaN(v) || v != math.Trunc(v) || v < -1 || v > 23 {
			jsonErr(w, 400, "Hora inválida.")
			return
		}
		next.Recordatorio = int(v)
	}
	if v, ok := bNum(b, "bloqueo"); ok {
		if iv := int(v); !(v == float64(iv) && (iv == 1 || iv == 5 || iv == 15 || iv == 60)) {
			jsonErr(w, 400, "Tiempo inválido.")
			return
		}
		next.Bloqueo = int(v)
	}
	if v, ok := bBool(b, "ocultar"); ok {
		next.Ocultar = v
	}
	if _, ok := b["zona"]; ok {
		z := clip(bStr(b, "zona"), 64)
		if _, err := time.LoadLocation(z); err != nil || z == "" {
			jsonErr(w, 400, "Zona horaria inválida.")
			return
		}
		next.Zona = z
	}
	if raw, ok := b["categorias"]; ok {
		var cs []Categoria
		if json.Unmarshal(raw, &cs) != nil || len(cs) > 60 {
			jsonErr(w, 400, "Categorías inválidas.")
			return
		}
		clean := []Categoria{}
		seen := map[string]bool{}
		for _, c := range cs {
			c.Nombre = clip(c.Nombre, 30)
			if c.Nombre == "" || (c.Tipo != "g" && c.Tipo != "i") || seen[c.Tipo+"|"+strings.ToLower(c.Nombre)] {
				continue
			}
			if !hexColorRe.MatchString(c.Color) {
				c.Color = "#8E8E93"
			}
			if !iconNameRe.MatchString(c.Icono) {
				c.Icono = ""
			}
			c.Palabras = clip(c.Palabras, 400)
			seen[c.Tipo+"|"+strings.ToLower(c.Nombre)] = true
			clean = append(clean, c)
		}
		next.Categorias = clean
	}
	a.store.UpdateUser(au.User.ID, func(u *User) { u.Ajustes = next })
	writeJSON(w, 200, next)
}

/* ---------- movimientos ---------- */

func validMov(b map[string]json.RawMessage, base *Mov) (Mov, string) {
	m := Mov{}
	if base != nil {
		m = *base
	}
	if _, ok := b["tipo"]; ok || base == nil {
		m.Tipo = bStr(b, "tipo")
	}
	if v, ok := bNum(b, "monto"); ok {
		if math.IsNaN(v) {
			return m, "Monto inválido."
		}
		m.Monto = int64(math.Round(v))
	} else if base == nil {
		m.Monto = 0
	}
	if _, ok := b["categoria"]; ok || base == nil {
		m.Categoria = clip(bStr(b, "categoria"), 40)
	}
	if _, ok := b["nota"]; ok || base == nil {
		m.Nota = clip(bStr(b, "nota"), 120)
	}
	if _, ok := b["fecha"]; ok || base == nil {
		m.Fecha = bStr(b, "fecha")
	}
	switch {
	case m.Tipo != "g" && m.Tipo != "i":
		return m, "Tipo inválido."
	case m.Monto <= 0 || m.Monto >= 1e13:
		return m, "Monto inválido."
	case m.Categoria == "":
		return m, "Elige una categoría."
	case !isDate(m.Fecha):
		return m, "Fecha inválida."
	}
	return m, ""
}

func (a *App) listMovs(w http.ResponseWriter, r *http.Request) {
	desde, hasta := r.URL.Query().Get("desde"), r.URL.Query().Get("hasta")
	if !isDate(desde) {
		desde = "0000-01-01"
	}
	if !isDate(hasta) {
		hasta = "9999-12-31"
	}
	list := a.store.ListMovs(authOf(r).User.ID, desde, hasta)
	out := make([]map[string]any, 0, len(list))
	for _, m := range list {
		out = append(out, movOut(m))
	}
	writeJSON(w, 200, out)
}

func (a *App) createMov(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	m, msg := validMov(b, nil)
	if msg != "" {
		jsonErr(w, 400, msg)
		return
	}
	m.ID = uuid4()
	m.Creado, m.Actualizado = nowMs(), nowMs()
	var before int64
	if m.Tipo == "g" {
		before = a.store.MonthSpend(au.User.ID, m.Fecha[:7])
	}
	if err := a.store.PutMov(au.User.ID, m); err != nil {
		logf("Error guardando: %v", err)
		jsonErr(w, 500, "No se pudo guardar.")
		return
	}
	if m.Tipo == "g" {
		a.budgetAlert(au.User, before, before+m.Monto)
	}
	writeJSON(w, http.StatusCreated, movOut(m))
}

func (a *App) budgetAlert(u User, before, after int64) {
	b := u.Ajustes.Presupuesto
	if b <= 0 {
		return
	}
	for _, p := range []float64{1, 0.8} {
		lim := float64(b) * p
		if float64(before) < lim && float64(after) >= lim {
			msg := "Ya usaste el 80% del presupuesto de este mes."
			if p == 1 {
				msg = "Te pasaste del presupuesto de este mes."
			}
			go a.push.SendToUser(u.ID, msg, "presupuesto")
			return
		}
	}
}

func (a *App) updateMov(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	var msg string
	m, found, err := a.store.UpdateMov(au.User.ID, r.PathValue("id"), false, func(cur *Mov) bool {
		nm, e := validMov(b, cur)
		if e != "" {
			msg = e
			return false
		}
		nm.Actualizado = nowMs()
		*cur = nm
		return true
	})
	switch {
	case msg != "":
		jsonErr(w, 400, msg)
	case err != nil:
		jsonErr(w, 500, "No se pudo guardar.")
	case !found:
		jsonErr(w, 404, "No existe.")
	default:
		writeJSON(w, 200, movOut(m))
	}
}

func (a *App) deleteMov(w http.ResponseWriter, r *http.Request) {
	_, found, _ := a.store.UpdateMov(authOf(r).User.ID, r.PathValue("id"), false, func(m *Mov) bool { m.Borrado = nowMs(); return true })
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) restoreMov(w http.ResponseWriter, r *http.Request) {
	m, found, _ := a.store.UpdateMov(authOf(r).User.ID, r.PathValue("id"), true, func(m *Mov) bool {
		if m.Borrado == 0 {
			return false
		}
		m.Borrado = 0
		return true
	})
	if !found {
		jsonErr(w, 404, "No se puede restaurar.")
		return
	}
	writeJSON(w, 200, movOut(m))
}

func csvCell(v string) string {
	if v != "" && strings.ContainsAny(v[:1], "=+-@") {
		v = "'" + v // evita fórmulas al abrir en Excel
	}
	if strings.ContainsAny(v, ";\"\n\r") {
		v = `"` + strings.ReplaceAll(v, `"`, `""`) + `"`
	}
	return v
}

func (a *App) exportCSV(w http.ResponseWriter, r *http.Request) {
	list := a.store.ListMovs(authOf(r).User.ID, "0000-01-01", "9999-12-31")
	var sb strings.Builder
	sb.WriteString("\ufeffFecha;Tipo;Categoría;Nota;Monto")
	for i := len(list) - 1; i >= 0; i-- {
		m := list[i]
		t := "Gasto"
		if m.Tipo == "i" {
			t = "Ingreso"
		}
		sb.WriteString("\r\n" + strings.Join([]string{m.Fecha, t, csvCell(m.Categoria), csvCell(m.Nota), strconv.FormatInt(m.Monto, 10)}, ";"))
	}
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="mis-cuentas.csv"`)
	w.Write([]byte(sb.String()))
}

/* ---------- PIN ---------- */

var pinRe = regexp.MustCompile(`^\d{4,6}$`)

var (
	hexColorRe = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)
	iconNameRe = regexp.MustCompile(`^[a-z]{1,20}$`)
)

func (a *App) setPin(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	pin := bStr(b, "pin")
	if !pinRe.MatchString(pin) {
		jsonErr(w, 400, "El PIN debe tener de 4 a 6 números.")
		return
	}
	h := hashSecret(pin)
	a.store.UpdateUser(au.User.ID, func(u *User) { u.PinHash = h })
	if au.User.PinHash != "" {
		a.logEvent(au.User.ID, "pin_cambiado", r, "")
	} else {
		a.logEvent(au.User.ID, "pin_activado", r, "")
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) verifyPin(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	if au.User.PinHash == "" {
		writeJSON(w, 200, map[string]bool{"ok": true})
		return
	}
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	key := fmt.Sprintf("pin:%d", au.User.ID)
	if bl, wait := a.limiter.Blocked(key, 5, 5*time.Minute); bl {
		jsonErr(w, 429, fmt.Sprintf("Demasiados intentos. Espera %d s.", int(math.Ceil(wait.Seconds()))))
		return
	}
	if !verifySecret(bStr(b, "pin"), au.User.PinHash) {
		a.logEvent(au.User.ID, "pin_fallido", r, "")
		if a.limiter.Hit(key, 5, 5*time.Minute) {
			// Tras 5 fallos se cierra la sesión: para volver hay que escribir la contraseña.
			a.store.DeleteSessions(func(s *Session) bool { return s.ID == au.Session.ID })
			a.logEvent(au.User.ID, "sesion_cerrada_por_pin", r, "")
			jsonErr(w, 401, "Demasiados intentos. Vuelve a iniciar sesión con tu contraseña.")
			return
		}
		jsonErr(w, 403, "PIN incorrecto.")
		return
	}
	a.limiter.Clear(key)
	a.logEvent(au.User.ID, "pin_ok", r, "")
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) removePin(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	if !verifySecret(bStr(b, "clave"), au.User.PassHash) {
		jsonErr(w, 401, "La contraseña no es correcta.")
		return
	}
	a.store.UpdateUser(au.User.ID, func(u *User) { u.PinHash = "" })
	a.logEvent(au.User.ID, "pin_quitado", r, "")
	writeJSON(w, 200, map[string]bool{"ok": true})
}

/* ---------- seguridad ---------- */

func (a *App) security(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	ses := []map[string]any{}
	for _, s := range a.store.UserSessions(au.User.ID) {
		ses = append(ses, map[string]any{"id": s.ID, "creado": s.Creado, "visto": s.Visto, "ip": s.IP, "dispositivo": s.Dispositivo, "actual": s.ID == au.Session.ID})
	}
	evs := []map[string]any{}
	for _, e := range a.store.Events(au.User.ID, 60) {
		evs = append(evs, map[string]any{"tipo": e.Tipo, "detalle": e.Detalle, "ip": e.IP, "dispositivo": e.Dispositivo, "t": e.T})
	}
	dev := []map[string]any{}
	for _, p := range a.store.UserPush(au.User.ID) {
		dev = append(dev, map[string]any{"dispositivo": p.Dispositivo, "creado": p.Creado})
	}
	writeJSON(w, 200, map[string]any{"sesiones": ses, "eventos": evs, "dispositivosPush": dev})
}

func (a *App) revokeSession(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if id == au.Session.ID {
		jsonErr(w, 400, "Para cerrar esta sesión usa «Salir».")
		return
	}
	n := a.store.DeleteSessions(func(s *Session) bool { return s.ID == id && s.UserID == au.User.ID })
	if n > 0 {
		a.logEvent(au.User.ID, "sesion_revocada", r, "")
	}
	writeJSON(w, 200, map[string]bool{"ok": n > 0})
}

func (a *App) revokeOthers(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	a.store.DeleteSessions(func(s *Session) bool { return s.UserID == au.User.ID && s.ID != au.Session.ID })
	a.logEvent(au.User.ID, "sesiones_cerradas", r, "")
	writeJSON(w, 200, map[string]bool{"ok": true})
}

/* ---------- push ---------- */

func (a *App) pushSubscribe(w http.ResponseWriter, r *http.Request) {
	var sub struct {
		Endpoint string `json:"endpoint"`
		Keys     struct {
			P256dh string `json:"p256dh"`
			Auth   string `json:"auth"`
		} `json:"keys"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 8<<10)
	if err := json.NewDecoder(r.Body).Decode(&sub); err != nil {
		jsonErr(w, 400, "Suscripción inválida")
		return
	}
	if !strings.HasPrefix(sub.Endpoint, "https://") || len(sub.Endpoint) > 1000 || sub.Keys.P256dh == "" || len(sub.Keys.P256dh) > 200 || sub.Keys.Auth == "" || len(sub.Keys.Auth) > 100 {
		jsonErr(w, 400, "Suscripción inválida")
		return
	}
	a.store.PutPush(PushSub{UserID: authOf(r).User.ID, Endpoint: sub.Endpoint, P256dh: sub.Keys.P256dh, Auth: sub.Keys.Auth, Dispositivo: deviceName(r), Creado: nowMs()})
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) pushUnsubscribe(w http.ResponseWriter, r *http.Request) {
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	a.store.DeletePush(bStr(b, "endpoint"), authOf(r).User.ID)
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) pushTest(w http.ResponseWriter, r *http.Request) {
	n := a.push.SendToUser(authOf(r).User.ID, "Así se verán tus avisos de Mis cuentas.", "prueba")
	writeJSON(w, 200, map[string]int{"enviados": n})
}

/* ---------- administración ---------- */

func (a *App) adminUsers(w http.ResponseWriter, r *http.Request) {
	out := []map[string]any{}
	for _, u := range a.store.ListUsers() {
		var last any
		if t := a.store.LastSeen(u.ID); t > 0 {
			last = t
		}
		out = append(out, map[string]any{"id": u.ID, "usuario": u.Username, "nombre": u.Nombre, "admin": u.IsAdmin, "activo": u.Activo, "creado": u.Creado, "ultimoAcceso": last, "movimientos": a.store.CountMovs(u.ID)})
	}
	writeJSON(w, 200, out)
}

func (a *App) adminCreate(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	usuario, nombre, clave := strings.TrimSpace(bStr(b, "usuario")), clip(bStr(b, "nombre"), 60), bStr(b, "clave")
	isAdmin, _ := bBool(b, "admin")
	if !usernameRe.MatchString(usuario) {
		jsonErr(w, 400, "El usuario debe tener de 3 a 32 caracteres: letras, números, punto, guion o guion bajo.")
		return
	}
	if p := passwordProblem(clave); p != "" {
		jsonErr(w, 400, p)
		return
	}
	id, err := a.store.CreateUser(User{Username: usuario, Nombre: nombre, PassHash: hashSecret(clave), IsAdmin: isAdmin, Activo: true, MustChange: true, Ajustes: defaultAjustes(a.cfg.Timezone)})
	if errors.Is(err, ErrExists) {
		jsonErr(w, 409, "Ese usuario ya existe.")
		return
	}
	if err != nil {
		jsonErr(w, 500, "No se pudo crear la cuenta.")
		return
	}
	a.logEvent(au.User.ID, "admin_crea_usuario", r, usuario)
	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

func (a *App) adminPatch(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	u, found := a.store.UserByID(id)
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	activo, hasActivo := bBool(b, "activo")
	admin, hasAdmin := bBool(b, "admin")
	if id == au.User.ID && ((hasActivo && !activo) || (hasAdmin && !admin)) {
		jsonErr(w, 400, "No puedes desactivarte ni quitarte el rol de administrador a ti mismo.")
		return
	}
	_, hasClave := b["clave"]
	clave := bStr(b, "clave")
	if hasClave {
		if p := passwordProblem(clave); p != "" {
			jsonErr(w, 400, p)
			return
		}
	}
	var newHash string
	if hasClave {
		newHash = hashSecret(clave)
	}
	_, hasNombre := b["nombre"]
	a.store.UpdateUser(id, func(x *User) {
		if hasNombre {
			x.Nombre = clip(bStr(b, "nombre"), 60)
		}
		if hasActivo {
			x.Activo = activo
		}
		if hasAdmin {
			x.IsAdmin = admin
		}
		if hasClave {
			x.PassHash, x.MustChange, x.PinHash = newHash, true, ""
		}
	})
	if hasActivo {
		if !activo {
			a.store.DeleteSessions(func(s *Session) bool { return s.UserID == id })
			a.logEvent(au.User.ID, "admin_desactiva", r, u.Username)
		} else {
			a.logEvent(au.User.ID, "admin_activa", r, u.Username)
		}
	}
	if hasClave {
		a.store.DeleteSessions(func(s *Session) bool { return s.UserID == id })
		a.logEvent(au.User.ID, "admin_restablece_clave", r, u.Username)
		a.logEvent(id, "clave_restablecida_por_admin", r, "")
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) adminDelete(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if id == au.User.ID {
		jsonErr(w, 400, "No puedes borrar tu propia cuenta.")
		return
	}
	u, found := a.store.UserByID(id)
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	if strings.TrimSpace(bStr(b, "confirmar")) != u.Username {
		jsonErr(w, 400, "Escribe el nombre de usuario para confirmar.")
		return
	}
	a.store.DeleteUser(id)
	a.logEvent(au.User.ID, "admin_borra_usuario", r, u.Username)
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func (a *App) adminActivity(w http.ResponseWriter, r *http.Request) {
	names := map[int64]string{}
	for _, u := range a.store.ListUsers() {
		names[u.ID] = u.Username
	}
	out := []map[string]any{}
	for _, e := range a.store.Events(0, 200) {
		var user any
		if n, ok := names[e.UserID]; ok {
			user = n
		}
		out = append(out, map[string]any{"tipo": e.Tipo, "detalle": e.Detalle, "ip": e.IP, "dispositivo": e.Dispositivo, "t": e.T, "usuario": user})
	}
	writeJSON(w, 200, out)
}
