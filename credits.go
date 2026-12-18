package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

/*
Créditos: préstamos, tarjetas de crédito y dinero prestado a otros.
Se guardan por cuenta en data/cred/<id>.json. Registrar un pago puede crear también el movimiento
correspondiente (gasto en «Deudas» si tú pagas, ingreso en «Otros» si te pagan a ti).
*/

type Credito struct {
	ID          string  `json:"id"`
	Tipo        string  `json:"tipo"` // "debo" | "me_deben"
	Nombre      string  `json:"nombre"`
	Entidad     string  `json:"entidad"`
	Monto       int64   `json:"monto"`
	Tasa        float64 `json:"tasa"` // efectiva anual, en %
	Cuotas      int     `json:"cuotas"`
	Cuota       int64   `json:"cuota"`
	FechaInicio string  `json:"fechaInicio"`
	DiaPago     int     `json:"diaPago"`
	Notas       string  `json:"notas"`
	Cerrado     bool    `json:"cerrado"`
	Creado      int64   `json:"creado"`
	Actualizado int64   `json:"actualizado"`
}

type Pago struct {
	ID        string `json:"id"`
	CreditoID string `json:"creditoId"`
	Monto     int64  `json:"monto"`
	Fecha     string `json:"fecha"`
	Nota      string `json:"nota"`
	MovID     string `json:"movId,omitempty"`
	Creado    int64  `json:"creado"`
}

type credData struct {
	Creditos []*Credito `json:"creditos"`
	Pagos    []*Pago    `json:"pagos"`
}

// ---------- almacenamiento ----------

func (s *Store) credPath(uid int64) string {
	return filepath.Join(s.dir, "cred", fmt.Sprintf("%d.json", uid))
}

// credLocked devuelve (y carga si hace falta) los créditos de la cuenta. Requiere s.mu tomado para escritura.
func (s *Store) credLocked(uid int64) *credData {
	if s.creds == nil {
		s.creds = map[int64]*credData{}
	}
	if d, ok := s.creds[uid]; ok {
		return d
	}
	d := &credData{}
	if err := readJSON(s.credPath(uid), d); err != nil && !errors.Is(err, os.ErrNotExist) {
		logf("Error leyendo créditos de la cuenta %d: %v", uid, err)
	}
	s.creds[uid] = d
	return d
}

func (s *Store) saveCredLocked(uid int64) error {
	d := s.credLocked(uid)
	os.MkdirAll(filepath.Join(s.dir, "cred"), 0o700)
	s.saveMu.Lock()
	defer s.saveMu.Unlock()
	return writeJSONAtomic(s.credPath(uid), d)
}

func (s *Store) Creditos(uid int64) ([]Credito, []Pago) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := s.credLocked(uid)
	cs := make([]Credito, 0, len(d.Creditos))
	for _, c := range d.Creditos {
		cs = append(cs, *c)
	}
	ps := make([]Pago, 0, len(d.Pagos))
	for _, p := range d.Pagos {
		ps = append(ps, *p)
	}
	sort.Slice(cs, func(i, j int) bool { return cs[i].Creado < cs[j].Creado })
	sort.Slice(ps, func(i, j int) bool {
		if ps[i].Fecha != ps[j].Fecha {
			return ps[i].Fecha > ps[j].Fecha
		}
		return ps[i].Creado > ps[j].Creado
	})
	return cs, ps
}

func (s *Store) PutCredito(uid int64, c Credito) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := s.credLocked(uid)
	for i, x := range d.Creditos {
		if x.ID == c.ID {
			d.Creditos[i] = &c
			return s.saveCredLocked(uid)
		}
	}
	d.Creditos = append(d.Creditos, &c)
	return s.saveCredLocked(uid)
}

func (s *Store) GetCredito(uid int64, id string) (Credito, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, c := range s.credLocked(uid).Creditos {
		if c.ID == id {
			return *c, true
		}
	}
	return Credito{}, false
}

// DeleteCredito borra el crédito y sus pagos. Devuelve los movimientos enlazados a esos pagos.
func (s *Store) DeleteCredito(uid int64, id string) ([]string, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := s.credLocked(uid)
	found := false
	keep := d.Creditos[:0]
	for _, c := range d.Creditos {
		if c.ID == id {
			found = true
			continue
		}
		keep = append(keep, c)
	}
	d.Creditos = keep
	if !found {
		return nil, false, nil
	}
	var movs []string
	kp := d.Pagos[:0]
	for _, p := range d.Pagos {
		if p.CreditoID == id {
			if p.MovID != "" {
				movs = append(movs, p.MovID)
			}
			continue
		}
		kp = append(kp, p)
	}
	d.Pagos = kp
	return movs, true, s.saveCredLocked(uid)
}

func (s *Store) AddPago(uid int64, p Pago) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := s.credLocked(uid)
	d.Pagos = append(d.Pagos, &p)
	return s.saveCredLocked(uid)
}

func (s *Store) DeletePago(uid int64, creditoID, id string) (Pago, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := s.credLocked(uid)
	for i, p := range d.Pagos {
		if p.ID == id && p.CreditoID == creditoID {
			d.Pagos = append(d.Pagos[:i], d.Pagos[i+1:]...)
			return *p, true, s.saveCredLocked(uid)
		}
	}
	return Pago{}, false, nil
}

// ---------- cálculos ----------

// cuotaFija calcula la cuota mensual con amortización francesa a partir de la tasa efectiva anual.
func cuotaFija(monto int64, tasaEA float64, cuotas int) int64 {
	if cuotas <= 0 || monto <= 0 {
		return 0
	}
	if tasaEA <= 0 {
		return int64(math.Ceil(float64(monto) / float64(cuotas)))
	}
	i := math.Pow(1+tasaEA/100, 1.0/12) - 1
	c := float64(monto) * i / (1 - math.Pow(1+i, -float64(cuotas)))
	return int64(math.Round(c))
}

// proximoVencimiento devuelve la fecha del próximo pago (formato 2006-01-02) o "" si no aplica.
// Si ya hubo un pago este mes, el próximo es el del mes siguiente.
func proximoVencimiento(c Credito, pagos []Pago, hoy time.Time) string {
	if c.Cerrado || c.DiaPago < 1 || c.DiaPago > 31 {
		return ""
	}
	y, m, _ := hoy.Date()
	mes := hoy.Format("2006-01")
	for _, p := range pagos {
		if p.CreditoID == c.ID && strings.HasPrefix(p.Fecha, mes) {
			m++
			break
		}
	}
	first := time.Date(y, m, 1, 0, 0, 0, 0, hoy.Location())
	last := first.AddDate(0, 1, -1).Day()
	d := c.DiaPago
	if d > last {
		d = last
	}
	return time.Date(first.Year(), first.Month(), d, 0, 0, 0, 0, hoy.Location()).Format("2006-01-02")
}

func totalPagar(c Credito) int64 {
	if c.Cuotas > 0 && c.Cuota > 0 {
		return c.Cuota * int64(c.Cuotas)
	}
	return c.Monto
}

func creditoOut(c Credito, pagos []Pago, hoy time.Time) map[string]any {
	var pagado int64
	n := 0
	for _, p := range pagos {
		if p.CreditoID == c.ID {
			pagado += p.Monto
			n++
		}
	}
	total := totalPagar(c)
	pend := total - pagado
	if pend < 0 {
		pend = 0
	}
	prox := ""
	if pend > 0 {
		prox = proximoVencimiento(c, pagos, hoy)
	}
	return map[string]any{
		"id": c.ID, "tipo": c.Tipo, "nombre": c.Nombre, "entidad": c.Entidad, "monto": c.Monto, "tasa": c.Tasa,
		"cuotas": c.Cuotas, "cuota": c.Cuota, "fechaInicio": c.FechaInicio, "diaPago": c.DiaPago, "notas": c.Notas,
		"cerrado": c.Cerrado, "creado": c.Creado,
		"total": total, "pagado": pagado, "pendiente": pend, "pagosHechos": n, "proximoPago": prox,
	}
}

func (a *App) userNow(u User) time.Time {
	loc, err := time.LoadLocation(u.Ajustes.Zona)
	if err != nil {
		loc, err = time.LoadLocation(a.cfg.Timezone)
		if err != nil {
			loc = time.UTC
		}
	}
	return time.Now().In(loc)
}

// ---------- validación ----------

func validCredito(b map[string]json.RawMessage, base *Credito) (Credito, string) {
	c := Credito{}
	if base != nil {
		c = *base
	}
	has := func(k string) bool { _, ok := b[k]; return ok || base == nil }
	if has("tipo") {
		c.Tipo = bStr(b, "tipo")
	}
	if has("nombre") {
		c.Nombre = clip(bStr(b, "nombre"), 60)
	}
	if has("entidad") {
		c.Entidad = clip(bStr(b, "entidad"), 60)
	}
	if has("notas") {
		c.Notas = clip(bStr(b, "notas"), 300)
	}
	if has("fechaInicio") {
		c.FechaInicio = bStr(b, "fechaInicio")
	}
	num := func(k string) (float64, bool, string) {
		v, ok := bNum(b, k)
		if !ok {
			return 0, false, ""
		}
		if math.IsNaN(v) {
			return 0, true, "Valor inválido en " + k + "."
		}
		return v, true, ""
	}
	if v, ok, e := num("monto"); e != "" {
		return c, e
	} else if ok {
		c.Monto = int64(math.Round(v))
	}
	if v, ok, e := num("tasa"); e != "" {
		return c, e
	} else if ok {
		c.Tasa = math.Round(v*100) / 100
	}
	if v, ok, e := num("cuotas"); e != "" {
		return c, e
	} else if ok {
		c.Cuotas = int(v)
	}
	if v, ok, e := num("cuota"); e != "" {
		return c, e
	} else if ok {
		c.Cuota = int64(math.Round(v))
	}
	if v, ok, e := num("diaPago"); e != "" {
		return c, e
	} else if ok {
		c.DiaPago = int(v)
	}
	if v, ok := bBool(b, "cerrado"); ok {
		c.Cerrado = v
	}
	switch {
	case c.Tipo != "debo" && c.Tipo != "me_deben":
		return c, "Tipo de crédito inválido."
	case c.Nombre == "":
		return c, "Ponle un nombre al crédito."
	case c.Monto <= 0 || c.Monto >= 1e13:
		return c, "Monto inválido."
	case c.Tasa < 0 || c.Tasa > 1000:
		return c, "Tasa inválida."
	case c.Cuotas < 0 || c.Cuotas > 600:
		return c, "Número de cuotas inválido (0 a 600)."
	case c.Cuota < 0 || c.Cuota >= 1e13:
		return c, "Valor de cuota inválido."
	case c.DiaPago < 0 || c.DiaPago > 31:
		return c, "Día de pago inválido (1 a 31, o 0 si no aplica)."
	case c.FechaInicio != "" && !isDate(c.FechaInicio):
		return c, "Fecha de inicio inválida."
	}
	return c, ""
}

// ---------- rutas ----------

func (a *App) creditRoutes(api *http.ServeMux) {
	api.HandleFunc("GET /api/creditos", a.requireAuth(a.listCreditos))
	api.HandleFunc("POST /api/creditos", a.requireAuth(a.createCredito))
	api.HandleFunc("PUT /api/creditos/{id}", a.requireAuth(a.updateCredito))
	api.HandleFunc("DELETE /api/creditos/{id}", a.requireAuth(a.deleteCredito))
	api.HandleFunc("POST /api/creditos/{id}/pagos", a.requireAuth(a.addPago))
	api.HandleFunc("DELETE /api/creditos/{id}/pagos/{pid}", a.requireAuth(a.deletePago))
}

func (a *App) creditosPayload(u User) map[string]any {
	cs, ps := a.store.Creditos(u.ID)
	hoy := a.userNow(u)
	out := make([]map[string]any, 0, len(cs))
	for _, c := range cs {
		out = append(out, creditoOut(c, ps, hoy))
	}
	return map[string]any{"creditos": out, "pagos": ps}
}

func (a *App) listCreditos(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, a.creditosPayload(authOf(r).User))
}

func (a *App) createCredito(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	c, msg := validCredito(b, nil)
	if msg != "" {
		jsonErr(w, 400, msg)
		return
	}
	if c.Cuota == 0 && c.Cuotas > 0 {
		c.Cuota = cuotaFija(c.Monto, c.Tasa, c.Cuotas)
	}
	c.ID = uuid4()
	c.Creado, c.Actualizado = nowMs(), nowMs()
	if err := a.store.PutCredito(au.User.ID, c); err != nil {
		jsonErr(w, 500, "No se pudo guardar.")
		return
	}
	writeJSON(w, http.StatusCreated, a.creditosPayload(au.User))
}

func (a *App) updateCredito(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	cur, found := a.store.GetCredito(au.User.ID, r.PathValue("id"))
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	c, msg := validCredito(b, &cur)
	if msg != "" {
		jsonErr(w, 400, msg)
		return
	}
	_, cuotaDada := b["cuota"]
	changed := c.Monto != cur.Monto || c.Tasa != cur.Tasa || c.Cuotas != cur.Cuotas
	if c.Cuotas > 0 && (c.Cuota == 0 || (!cuotaDada && changed)) {
		c.Cuota = cuotaFija(c.Monto, c.Tasa, c.Cuotas) // sin cuota o cambió la base: se recalcula
	}
	if c.Cuotas == 0 && !cuotaDada {
		c.Cuota = 0
	}
	c.Actualizado = nowMs()
	if err := a.store.PutCredito(au.User.ID, c); err != nil {
		jsonErr(w, 500, "No se pudo guardar.")
		return
	}
	writeJSON(w, 200, a.creditosPayload(au.User))
}

func (a *App) deleteCredito(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	movs, found, err := a.store.DeleteCredito(au.User.ID, r.PathValue("id"))
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	if err != nil {
		jsonErr(w, 500, "No se pudo borrar.")
		return
	}
	// Los movimientos que se crearon con los pagos se conservan: siguen siendo dinero que salió o entró.
	_ = movs
	writeJSON(w, 200, a.creditosPayload(au.User))
}

func (a *App) addPago(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	c, found := a.store.GetCredito(au.User.ID, r.PathValue("id"))
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	b, ok := readBody(w, r)
	if !ok {
		return
	}
	v, _ := bNum(b, "monto")
	monto := int64(math.Round(v))
	fecha := bStr(b, "fecha")
	if math.IsNaN(v) || monto <= 0 || monto >= 1e13 {
		jsonErr(w, 400, "Monto inválido.")
		return
	}
	if !isDate(fecha) {
		jsonErr(w, 400, "Fecha inválida.")
		return
	}
	p := Pago{ID: uuid4(), CreditoID: c.ID, Monto: monto, Fecha: fecha, Nota: clip(bStr(b, "nota"), 120), Creado: nowMs()}
	var mov map[string]any
	if anotar, has := bBool(b, "anotar"); anotar || !has {
		m := Mov{ID: uuid4(), Monto: monto, Fecha: fecha, Creado: nowMs(), Actualizado: nowMs()}
		if c.Tipo == "debo" {
			m.Tipo, m.Categoria, m.Nota = "g", "Deudas", clip("Pago "+c.Nombre, 120)
		} else {
			m.Tipo, m.Categoria, m.Nota = "i", "Otros", clip("Abono de "+c.Nombre, 120)
		}
		var before int64
		if m.Tipo == "g" {
			before = a.store.MonthSpend(au.User.ID, fecha[:7])
		}
		if err := a.store.PutMov(au.User.ID, m); err != nil {
			jsonErr(w, 500, "No se pudo guardar.")
			return
		}
		if m.Tipo == "g" {
			a.budgetAlert(au.User, before, before+m.Monto)
		}
		p.MovID = m.ID
		mov = movOut(m)
	}
	if err := a.store.AddPago(au.User.ID, p); err != nil {
		jsonErr(w, 500, "No se pudo guardar.")
		return
	}
	// Si ya se pagó todo, se marca como cerrado.
	cs, ps := a.store.Creditos(au.User.ID)
	for _, x := range cs {
		if x.ID == c.ID {
			if out := creditoOut(x, ps, a.userNow(au.User)); out["pendiente"].(int64) == 0 && !x.Cerrado {
				x.Cerrado = true
				a.store.PutCredito(au.User.ID, x)
			}
		}
	}
	res := a.creditosPayload(au.User)
	res["movimiento"] = mov
	writeJSON(w, http.StatusCreated, res)
}

func (a *App) deletePago(w http.ResponseWriter, r *http.Request) {
	au := authOf(r)
	p, found, err := a.store.DeletePago(au.User.ID, r.PathValue("id"), r.PathValue("pid"))
	if !found {
		jsonErr(w, 404, "No existe.")
		return
	}
	if err != nil {
		jsonErr(w, 500, "No se pudo borrar.")
		return
	}
	if p.MovID != "" {
		a.store.UpdateMov(au.User.ID, p.MovID, false, func(m *Mov) bool { m.Borrado = nowMs(); return true })
	}
	// Al quitar un pago, el crédito vuelve a estar abierto si queda saldo.
	cs, ps := a.store.Creditos(au.User.ID)
	for _, x := range cs {
		if x.ID == p.CreditoID && x.Cerrado {
			if out := creditoOut(x, ps, a.userNow(au.User)); out["pendiente"].(int64) > 0 {
				x.Cerrado = false
				a.store.PutCredito(au.User.ID, x)
			}
		}
	}
	res := a.creditosPayload(au.User)
	res["movimientoBorrado"] = p.MovID
	writeJSON(w, 200, res)
}

// ---------- recordatorio de vencimientos ----------

// creditReminders avisa de las cuotas que vencen hoy o mañana (solo lo que tú debes).
func (a *App) creditReminders(u User, now time.Time) {
	cs, ps := a.store.Creditos(u.ID)
	hoy := now.Format("2006-01-02")
	manana := now.AddDate(0, 0, 1).Format("2006-01-02")
	for _, c := range cs {
		if c.Tipo != "debo" || c.Cerrado {
			continue
		}
		out := creditoOut(c, ps, now)
		prox, _ := out["proximoPago"].(string)
		if prox != hoy && prox != manana {
			continue
		}
		cuando := "mañana"
		if prox == hoy {
			cuando = "hoy"
		}
		valor := c.Cuota
		if valor <= 0 || valor > out["pendiente"].(int64) {
			valor = out["pendiente"].(int64)
		}
		a.push.SendToUser(u.ID, fmt.Sprintf("Vence %s la cuota de %s: %s.", cuando, c.Nombre, pesos(valor)), "credito-"+c.ID)
	}
}

func pesos(n int64) string {
	s := fmt.Sprintf("%d", n)
	var out []byte
	for i, ch := range []byte(s) {
		if i > 0 && (len(s)-i)%3 == 0 {
			out = append(out, '.')
		}
		out = append(out, ch)
	}
	return "$" + string(out)
}
