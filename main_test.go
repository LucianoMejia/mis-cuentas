package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"
)

func TestMain(m *testing.M) {
	pbkdfIter = 2000 // más rápido en pruebas
	os.Exit(m.Run())
}

func newTestApp(t *testing.T, dir string) (*App, *httptest.Server) {
	t.Helper()
	cfg := Config{DataDir: dir, AdminUser: "admin", AdminPassword: "ClaveAdmin2026", Timezone: "America/Bogota", SessionDays: 30, VapidContact: "mailto:t@t.co", AppName: "Mis cuentas"}
	app, err := NewApp(cfg)
	if err != nil {
		t.Fatal(err)
	}
	app.ensureAdmin()
	srv := httptest.NewServer(app.Handler())
	t.Cleanup(srv.Close)
	return app, srv
}

type client struct {
	t    *testing.T
	base string
	hc   *http.Client
}

func newClient(t *testing.T, base string) *client {
	jar, _ := cookiejar.New(nil)
	return &client{t: t, base: base, hc: &http.Client{Jar: jar}}
}

func (c *client) do(method, path string, body any, headers ...string) (int, map[string]any, []any, http.Header) {
	c.t.Helper()
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, c.base+path, rd)
	req.Header.Set("X-MC", "1")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	for i := 0; i+1 < len(headers); i += 2 {
		if headers[i+1] == "" {
			req.Header.Del(headers[i])
		} else {
			req.Header.Set(headers[i], headers[i+1])
		}
	}
	res, err := c.hc.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(res.Body)
	var obj map[string]any
	var arr []any
	if json.Unmarshal(raw, &obj) != nil {
		json.Unmarshal(raw, &arr)
	}
	if obj == nil && arr == nil {
		obj = map[string]any{"_raw": string(raw)}
	}
	return res.StatusCode, obj, arr, res.Header
}

func expect(t *testing.T, got, want int, what string) {
	t.Helper()
	if got != want {
		t.Fatalf("%s: estado %d, se esperaba %d", what, got, want)
	}
}

func TestHeadersAndHome(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	res, err := http.Get(srv.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	expect(t, res.StatusCode, 200, "inicio")
	if !strings.Contains(res.Header.Get("Content-Security-Policy"), "default-src 'none'") || res.Header.Get("X-Frame-Options") != "DENY" {
		t.Fatal("faltan cabeceras de seguridad")
	}
	b, _ := io.ReadAll(res.Body)
	if strings.Contains(string(b), "<html") {
		t.Fatal("el servidor ya no debe servir la página")
	}
	for _, p := range []string{"/index.html", "/app.js", "/sw.js", "/estadisticas"} {
		r, _ := http.Get(srv.URL + p)
		expect(t, r.StatusCode, 404, p)
	}
	// Con PAGES_URL la raíz manda a GitHub Pages.
	dir := t.TempDir()
	app, _ := NewApp(Config{DataDir: dir, AdminUser: "admin", AdminPassword: "ClaveAdmin2026", SessionDays: 30, VapidContact: "mailto:t@t.co", PagesURL: "https://lucianomejia.github.io/mis-cuentas/"})
	s2 := httptest.NewServer(app.Handler())
	defer s2.Close()
	nc := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	r, _ := nc.Get(s2.URL + "/")
	if r.StatusCode != 302 || r.Header.Get("Location") != "https://lucianomejia.github.io/mis-cuentas/" {
		t.Fatal("la raíz debe ir a GitHub Pages", r.StatusCode, r.Header.Get("Location"))
	}
}

func TestNoSessionNoData(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	c := newClient(t, srv.URL)
	s, _, _, _ := c.do("GET", "/api/movimientos", nil)
	expect(t, s, 401, "movimientos sin sesión")
	s, _, _, _ = c.do("GET", "/api/admin/usuarios", nil)
	expect(t, s, 401, "admin sin sesión")
}

func TestCSRF(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	c := newClient(t, srv.URL)
	s, _, _, _ := c.do("POST", "/api/auth/login", map[string]string{}, "X-MC", "")
	expect(t, s, 403, "sin cabecera X-MC")
	s, _, _, _ = c.do("POST", "/api/auth/login", map[string]string{}, "Origin", "https://malo.example")
	expect(t, s, 403, "otro origen")
}

func TestFullFlow(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	admin := newClient(t, srv.URL)
	s, _, _, _ := admin.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "mala"})
	expect(t, s, 401, "clave mala")
	s, body, _, h := admin.do("POST", "/api/auth/login", map[string]string{"usuario": "ADMIN", "clave": "ClaveAdmin2026"})
	expect(t, s, 200, "login admin")
	if body["usuario"].(map[string]any)["admin"] != true {
		t.Fatal("debería ser admin")
	}
	if ck := h.Get("Set-Cookie"); !strings.Contains(ck, "HttpOnly") || !strings.Contains(ck, "SameSite=Strict") {
		t.Fatalf("cookie insegura: %s", ck)
	}

	s, _, _, _ = admin.do("POST", "/api/admin/usuarios", map[string]any{"usuario": "ana", "clave": "123"})
	expect(t, s, 400, "clave débil")
	s, _, _, _ = admin.do("POST", "/api/admin/usuarios", map[string]any{"usuario": "ana", "nombre": "Ana", "clave": "Temporal12345"})
	expect(t, s, 201, "crear ana")
	s, _, _, _ = admin.do("POST", "/api/admin/usuarios", map[string]any{"usuario": "ANA", "clave": "Temporal12345"})
	expect(t, s, 409, "duplicado")

	ana := newClient(t, srv.URL)
	_, body, _, _ = ana.do("POST", "/api/auth/login", map[string]string{"usuario": "ana", "clave": "Temporal12345"})
	if body["usuario"].(map[string]any)["debeCambiarClave"] != true {
		t.Fatal("debe pedir cambio de clave")
	}
	s, _, _, _ = ana.do("GET", "/api/admin/usuarios", nil)
	expect(t, s, 403, "ana no es admin")
	s, _, _, _ = ana.do("POST", "/api/me/clave", map[string]string{"actual": "Temporal12345", "nueva": "NuevaClave2026"})
	expect(t, s, 200, "cambiar clave")
	_, body, _, _ = ana.do("GET", "/api/me", nil)
	if body["usuario"].(map[string]any)["debeCambiarClave"] != false {
		t.Fatal("ya no debe pedir cambio")
	}

	s, mov, _, _ := ana.do("POST", "/api/movimientos", map[string]any{"tipo": "g", "monto": 25000, "categoria": "Comida", "nota": "Almuerzo", "fecha": "2026-12-18"})
	expect(t, s, 201, "crear movimiento")
	id := mov["id"].(string)
	s, _, _, _ = ana.do("POST", "/api/movimientos", map[string]any{"tipo": "g", "monto": -5, "categoria": "Comida", "fecha": "2026-12-18"})
	expect(t, s, 400, "monto negativo")
	s, _, _, _ = ana.do("POST", "/api/movimientos", map[string]any{"tipo": "x", "monto": 5, "categoria": "Comida", "fecha": "2026-12-18"})
	expect(t, s, 400, "tipo inválido")
	s, _, _, _ = ana.do("POST", "/api/movimientos", map[string]any{"tipo": "g", "monto": 5, "categoria": "Comida", "fecha": "2026-02-30"})
	expect(t, s, 400, "fecha inválida")

	_, _, list, _ := admin.do("GET", "/api/movimientos", nil)
	if len(list) != 0 {
		t.Fatal("el admin no debe ver movimientos de otra cuenta")
	}
	s, _, _, _ = admin.do("DELETE", "/api/movimientos/"+id, nil)
	expect(t, s, 404, "admin no puede borrar movimientos ajenos")

	s, _, _, _ = ana.do("PUT", "/api/movimientos/"+id, map[string]any{"monto": 30000})
	expect(t, s, 200, "editar")
	s, _, _, _ = ana.do("DELETE", "/api/movimientos/"+id, nil)
	expect(t, s, 200, "borrar")
	_, _, list, _ = ana.do("GET", "/api/movimientos", nil)
	if len(list) != 0 {
		t.Fatal("debería estar borrado")
	}
	s, _, _, _ = ana.do("POST", "/api/movimientos/"+id+"/restaurar", nil)
	expect(t, s, 200, "restaurar")
	_, _, list, _ = ana.do("GET", "/api/movimientos", nil)
	if len(list) != 1 || list[0].(map[string]any)["monto"].(float64) != 30000 {
		t.Fatalf("restauración incorrecta: %v", list)
	}

	ana.do("POST", "/api/movimientos", map[string]any{"tipo": "g", "monto": 1000, "categoria": "Otros", "nota": `=HYPERLINK("x")`, "fecha": "2026-12-18"})
	_, raw, _, _ := ana.do("GET", "/api/exportar.csv", nil)
	if !strings.Contains(raw["_raw"].(string), "'=HYPERLINK") {
		t.Fatal("el CSV debe neutralizar fórmulas")
	}

	s, aj, _, _ := ana.do("PUT", "/api/ajustes", map[string]any{"presupuesto": 2000000, "recordatorio": 21})
	expect(t, s, 200, "ajustes")
	if aj["presupuesto"].(float64) != 2000000 {
		t.Fatal("presupuesto no guardado")
	}
	s, _, _, _ = ana.do("PUT", "/api/ajustes", map[string]any{"recordatorio": 30})
	expect(t, s, 400, "hora inválida")
}

func TestPin(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	admin := newClient(t, srv.URL)
	admin.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	admin.do("POST", "/api/admin/usuarios", map[string]any{"usuario": "beto", "clave": "Temporal12345"})
	b := newClient(t, srv.URL)
	b.do("POST", "/api/auth/login", map[string]string{"usuario": "beto", "clave": "Temporal12345"})
	s, _, _, _ := b.do("PUT", "/api/pin", map[string]string{"pin": "12"})
	expect(t, s, 400, "pin corto")
	s, _, _, _ = b.do("PUT", "/api/pin", map[string]string{"pin": "2468"})
	expect(t, s, 200, "pin")
	s, _, _, _ = b.do("POST", "/api/pin/verificar", map[string]string{"pin": "2468"})
	expect(t, s, 200, "pin correcto")
	for i := 0; i < 4; i++ {
		s, _, _, _ = b.do("POST", "/api/pin/verificar", map[string]string{"pin": "0000"})
		expect(t, s, 403, "pin incorrecto")
	}
	s, _, _, _ = b.do("POST", "/api/pin/verificar", map[string]string{"pin": "0000"})
	expect(t, s, 401, "quinto fallo cierra sesión")
	s, _, _, _ = b.do("GET", "/api/me", nil)
	expect(t, s, 401, "sesión cerrada")

	b.do("POST", "/api/auth/login", map[string]string{"usuario": "beto", "clave": "Temporal12345"})
	s, _, _, _ = b.do("DELETE", "/api/pin", map[string]string{"clave": "mala"})
	expect(t, s, 401, "quitar pin con clave mala")
	s, _, _, _ = b.do("DELETE", "/api/pin", map[string]string{"clave": "Temporal12345"})
	expect(t, s, 200, "quitar pin")
	_, seg, _, _ := b.do("GET", "/api/seguridad", nil)
	found := false
	for _, e := range seg["eventos"].([]any) {
		if e.(map[string]any)["tipo"] == "pin_fallido" {
			found = true
		}
	}
	if !found || len(seg["sesiones"].([]any)) < 1 {
		t.Fatal("faltan eventos o sesiones en seguridad")
	}
}

func TestAdminControlsAndRateLimit(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	admin := newClient(t, srv.URL)
	admin.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	_, created, _, _ := admin.do("POST", "/api/admin/usuarios", map[string]any{"usuario": "caro", "clave": "Temporal12345"})
	id := int(created["id"].(float64))
	c := newClient(t, srv.URL)
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "caro", "clave": "Temporal12345"})
	s, _, _, _ := admin.do("PATCH", "/api/admin/usuarios/"+itoa(id), map[string]any{"activo": false})
	expect(t, s, 200, "desactivar")
	s, _, _, _ = c.do("GET", "/api/me", nil)
	expect(t, s, 401, "sesión de cuenta desactivada")
	s, _, _, _ = c.do("POST", "/api/auth/login", map[string]string{"usuario": "caro", "clave": "Temporal12345"})
	expect(t, s, 401, "login de cuenta desactivada")

	_, me, _, _ := admin.do("GET", "/api/me", nil)
	myID := int(me["usuario"].(map[string]any)["id"].(float64))
	s, _, _, _ = admin.do("PATCH", "/api/admin/usuarios/"+itoa(myID), map[string]any{"activo": false})
	expect(t, s, 400, "no desactivarse a sí mismo")
	s, _, _, _ = admin.do("DELETE", "/api/admin/usuarios/"+itoa(id), map[string]any{"confirmar": "otro"})
	expect(t, s, 400, "confirmación incorrecta")
	s, _, _, _ = admin.do("DELETE", "/api/admin/usuarios/"+itoa(id), map[string]any{"confirmar": "caro"})
	expect(t, s, 200, "borrar")

	x := newClient(t, srv.URL)
	for i := 0; i < 5; i++ {
		x.do("POST", "/api/auth/login", map[string]string{"usuario": "nadie", "clave": "x"})
	}
	s, _, _, _ = x.do("POST", "/api/auth/login", map[string]string{"usuario": "nadie", "clave": "x"})
	expect(t, s, 429, "límite de intentos")
}

func TestPersistsAcrossRestart(t *testing.T) {
	dir := t.TempDir()
	app, srv := newTestApp(t, dir)
	c := newClient(t, srv.URL)
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	c.do("POST", "/api/movimientos", map[string]any{"tipo": "i", "monto": 3200000, "categoria": "Salario", "fecha": "2026-12-01"})
	pub := app.push.PublicKey()
	app.store.Flush()
	srv.Close()

	app2, srv2 := newTestApp(t, dir)
	c2 := newClient(t, srv2.URL)
	s, _, _, _ := c2.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	expect(t, s, 200, "login tras reinicio")
	_, _, list, _ := c2.do("GET", "/api/movimientos", nil)
	if len(list) != 1 {
		t.Fatalf("se perdieron movimientos: %v", list)
	}
	if app2.push.PublicKey() != pub {
		t.Fatal("la clave VAPID debe mantenerse")
	}
	if len(app2.store.Events(0, 100)) == 0 {
		t.Fatal("se perdieron los eventos")
	}
}

// Descifra como lo haría el navegador para comprobar el cifrado RFC 8291.
func TestPushEncryptionRoundTrip(t *testing.T) {
	ua, _ := ecdh.P256().GenerateKey(rand.Reader)
	auth := make([]byte, 16)
	rand.Read(auth)
	msg := []byte(`{"body":"hola"}`)
	enc, err := encryptPayload(msg, base64.RawURLEncoding.EncodeToString(ua.PublicKey().Bytes()), base64.RawURLEncoding.EncodeToString(auth))
	if err != nil {
		t.Fatal(err)
	}
	salt, idlen := enc[:16], int(enc[20])
	asPubBytes := enc[21 : 21+idlen]
	ct := enc[21+idlen:]
	asPub, err := ecdh.P256().NewPublicKey(asPubBytes)
	if err != nil {
		t.Fatal(err)
	}
	secret, _ := ua.ECDH(asPub)
	prkKey, _ := hkdf.Extract(sha256.New, secret, auth)
	info := append(append([]byte("WebPush: info\x00"), ua.PublicKey().Bytes()...), asPubBytes...)
	ikm, _ := hkdf.Expand(sha256.New, prkKey, string(info), 32)
	prk, _ := hkdf.Extract(sha256.New, ikm, salt)
	cek, _ := hkdf.Expand(sha256.New, prk, "Content-Encoding: aes128gcm\x00", 16)
	nonce, _ := hkdf.Expand(sha256.New, prk, "Content-Encoding: nonce\x00", 12)
	blk, _ := aes.NewCipher(cek)
	gcm, _ := cipher.NewGCM(blk)
	pt, err := gcm.Open(nil, nonce, ct, nil)
	if err != nil {
		t.Fatal("no se pudo descifrar:", err)
	}
	if !bytes.Equal(pt[:len(pt)-1], msg) || pt[len(pt)-1] != 0x02 {
		t.Fatalf("mensaje distinto: %q", pt)
	}
}

func TestPasswordHash(t *testing.T) {
	h := hashSecret("Secreta12345")
	if !verifySecret("Secreta12345", h) || verifySecret("otra", h) || verifySecret("x", "basura") {
		t.Fatal("verificación de contraseña incorrecta")
	}
	if passwordProblem("corta1") == "" || passwordProblem("sinnumerosaqui") == "" || passwordProblem("Buena12345") != "" {
		t.Fatal("reglas de contraseña incorrectas")
	}
}

func itoa(i int) string    { return jsonNum(i) }
func jsonNum(i int) string { b, _ := json.Marshal(i); return string(b) }

func TestSameServerOnly(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	// Otro sitio no recibe permiso CORS
	req, _ := http.NewRequest("OPTIONS", srv.URL+"/api/auth/login", nil)
	req.Header.Set("Origin", "https://otro.example")
	req.Header.Set("Access-Control-Request-Method", "POST")
	res, _ := http.DefaultClient.Do(req)
	if res.Header.Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("no debe permitir llamadas desde otros sitios")
	}
	// Una sesión válida no se acepta por cabecera Authorization: solo por la cookie HttpOnly
	c := newClient(t, srv.URL)
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	u, _ := url.Parse(srv.URL)
	tok := c.hc.Jar.Cookies(u)[0].Value
	plain := &client{t: t, base: srv.URL, hc: &http.Client{}}
	s, _, _, _ := plain.do("GET", "/api/me", nil, "Authorization", "Bearer "+tok)
	expect(t, s, 401, "token por cabecera")
	s, _, _, _ = c.do("GET", "/api/me", nil)
	expect(t, s, 200, "cookie")
}

func TestCuotaFija(t *testing.T) {
	if c := cuotaFija(1_200_000, 0, 12); c != 100_000 {
		t.Fatalf("sin interés: %d", c)
	}
	// 10.000.000 a 24 meses al 26,82% E.A. (≈2% mensual) → ≈ 528.711
	if c := cuotaFija(10_000_000, 26.82, 24); c < 528_000 || c > 529_500 {
		t.Fatalf("cuota con interés fuera de rango: %d", c)
	}
}

func TestProximoVencimiento(t *testing.T) {
	loc, _ := time.LoadLocation("America/Bogota")
	hoy := time.Date(2026, 2, 10, 12, 0, 0, 0, loc)
	c := Credito{ID: "c1", DiaPago: 31}
	if got := proximoVencimiento(c, nil, hoy); got != "2026-02-28" {
		t.Fatalf("debe ajustar al último día del mes: %s", got)
	}
	c.DiaPago = 5
	if got := proximoVencimiento(c, nil, hoy); got != "2026-02-05" {
		t.Fatalf("sin pago este mes, vence el 5 (vencida): %s", got)
	}
	if got := proximoVencimiento(c, []Pago{{CreditoID: "c1", Fecha: "2026-02-04"}}, hoy); got != "2026-03-05" {
		t.Fatalf("con pago este mes, pasa al siguiente: %s", got)
	}
	hoy = time.Date(2026, 12, 20, 0, 0, 0, 0, loc)
	if got := proximoVencimiento(c, []Pago{{CreditoID: "c1", Fecha: "2026-12-01"}}, hoy); got != "2027-01-05" {
		t.Fatalf("cambio de año: %s", got)
	}
}

func TestCreditos(t *testing.T) {
	dir := t.TempDir()
	_, srv := newTestApp(t, dir)
	c := newClient(t, srv.URL)
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})

	s, _, _, _ := c.do("POST", "/api/creditos", map[string]any{"tipo": "debo", "nombre": "", "monto": 100})
	expect(t, s, 400, "sin nombre")
	s, _, _, _ = c.do("POST", "/api/creditos", map[string]any{"tipo": "otro", "nombre": "X", "monto": 100})
	expect(t, s, 400, "tipo inválido")

	s, res, _, _ := c.do("POST", "/api/creditos", map[string]any{"tipo": "debo", "nombre": "Moto", "entidad": "Banco", "monto": 1200000, "tasa": 0, "cuotas": 3, "diaPago": 5, "fechaInicio": "2026-10-01"})
	expect(t, s, 201, "crear crédito")
	cr := res["creditos"].([]any)[0].(map[string]any)
	id := cr["id"].(string)
	if cr["cuota"].(float64) != 400000 || cr["total"].(float64) != 1200000 || cr["pendiente"].(float64) != 1200000 {
		t.Fatalf("cálculo inicial incorrecto: %v", cr)
	}

	// Pago que crea movimiento de gasto en Deudas
	s, res, _, _ = c.do("POST", "/api/creditos/"+id+"/pagos", map[string]any{"monto": 400000, "fecha": "2026-12-05"})
	expect(t, s, 201, "pago")
	mov := res["movimiento"].(map[string]any)
	if mov["tipo"] != "g" || mov["categoria"] != "Deudas" || mov["monto"].(float64) != 400000 {
		t.Fatalf("movimiento del pago incorrecto: %v", mov)
	}
	_, _, list, _ := c.do("GET", "/api/movimientos", nil)
	if len(list) != 1 {
		t.Fatal("el pago debe aparecer en movimientos")
	}
	// Pago sin anotar movimiento
	c.do("POST", "/api/creditos/"+id+"/pagos", map[string]any{"monto": 400000, "fecha": "2026-12-06", "anotar": false})
	_, _, list, _ = c.do("GET", "/api/movimientos", nil)
	if len(list) != 1 {
		t.Fatal("con anotar=false no debe crear movimiento")
	}
	s, _, _, _ = c.do("POST", "/api/creditos/"+id+"/pagos", map[string]any{"monto": -1, "fecha": "2026-12-06"})
	expect(t, s, 400, "pago negativo")

	// Último pago: queda cerrado
	_, res, _, _ = c.do("POST", "/api/creditos/"+id+"/pagos", map[string]any{"monto": 400000, "fecha": "2026-12-07"})
	cr = res["creditos"].([]any)[0].(map[string]any)
	if cr["pendiente"].(float64) != 0 || cr["cerrado"] != true || cr["pagosHechos"].(float64) != 3 {
		t.Fatalf("debería quedar pagado y cerrado: %v", cr)
	}
	// Borrar un pago reabre el crédito y borra su movimiento
	pagos := res["pagos"].([]any)
	var pid string
	for _, p := range pagos {
		if p.(map[string]any)["movId"] != nil {
			pid = p.(map[string]any)["id"].(string)
		}
	}
	_, res, _, _ = c.do("DELETE", "/api/creditos/"+id+"/pagos/"+pid, nil)
	cr = res["creditos"].([]any)[0].(map[string]any)
	if cr["cerrado"] != false || cr["pendiente"].(float64) != 400000 {
		t.Fatalf("debería reabrirse: %v", cr)
	}

	// Me deben: el abono es un ingreso
	_, res, _, _ = c.do("POST", "/api/creditos", map[string]any{"tipo": "me_deben", "nombre": "Préstamo a Juan", "monto": 300000})
	var jid string
	for _, x := range res["creditos"].([]any) {
		if x.(map[string]any)["tipo"] == "me_deben" {
			jid = x.(map[string]any)["id"].(string)
		}
	}
	_, res, _, _ = c.do("POST", "/api/creditos/"+jid+"/pagos", map[string]any{"monto": 100000, "fecha": "2026-12-10"})
	if res["movimiento"].(map[string]any)["tipo"] != "i" {
		t.Fatal("el abono de quien me debe es un ingreso")
	}

	// Editar
	s, res, _, _ = c.do("PUT", "/api/creditos/"+jid, map[string]any{"nombre": "Juan"})
	expect(t, s, 200, "editar")

	// Otra cuenta no ve ni toca estos créditos
	admin := c
	admin.do("POST", "/api/admin/usuarios", map[string]any{"usuario": "otra", "clave": "Temporal12345"})
	o := newClient(t, srv.URL)
	o.do("POST", "/api/auth/login", map[string]string{"usuario": "otra", "clave": "Temporal12345"})
	_, res, _, _ = o.do("GET", "/api/creditos", nil)
	if len(res["creditos"].([]any)) != 0 {
		t.Fatal("otra cuenta no debe ver créditos ajenos")
	}
	s, _, _, _ = o.do("DELETE", "/api/creditos/"+jid, nil)
	expect(t, s, 404, "borrar crédito ajeno")

	// Persiste tras reiniciar
	srv.Close()
	_, srv2 := newTestApp(t, dir)
	c2 := newClient(t, srv2.URL)
	c2.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	_, res, _, _ = c2.do("GET", "/api/creditos", nil)
	if len(res["creditos"].([]any)) != 2 || len(res["pagos"].([]any)) != 3 {
		t.Fatalf("no persistió: %v", res)
	}
	s, res, _, _ = c2.do("DELETE", "/api/creditos/"+id, nil)
	expect(t, s, 200, "borrar crédito")
	if len(res["creditos"].([]any)) != 1 {
		t.Fatal("no se borró")
	}
}

func TestSwitchAccounts(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	c := newClient(t, srv.URL)
	if s, _, _, _ := c.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"}); s != 200 {
		t.Fatal("login admin", s)
	}
	for _, u := range []string{"ana", "beto"} {
		if s, _, _, _ := c.do("POST", "/api/admin/usuarios", map[string]any{"usuario": u, "nombre": u, "clave": "Temporal12345"}); s != 201 && s != 200 {
			t.Fatal("crear", u, s)
		}
	}
	// Agrega ana sin cerrar admin.
	if s, _, _, _ := c.do("POST", "/api/auth/login", map[string]string{"usuario": "ana", "clave": "Temporal12345"}); s != 200 {
		t.Fatal("login ana", s)
	}
	_, me, _, _ := c.do("GET", "/api/me", nil)
	if me["usuario"].(map[string]any)["usuario"] != "ana" {
		t.Fatal("activa debería ser ana", me)
	}
	_, ls, _, _ := c.do("GET", "/api/cuentas", nil)
	if n := len(ls["cuentas"].([]any)); n != 2 {
		t.Fatal("deberían ser 2 cuentas", ls)
	}
	// Volver a admin.
	if s, _, _, _ := c.do("POST", "/api/cuentas/cambiar", map[string]string{"usuario": "admin"}); s != 200 {
		t.Fatal("cambiar", s)
	}
	_, me, _, _ = c.do("GET", "/api/me", nil)
	if me["usuario"].(map[string]any)["usuario"] != "admin" {
		t.Fatal("activa debería ser admin", me)
	}
	// Una cuenta que no está abierta no se puede tomar.
	if s, _, _, _ := c.do("POST", "/api/cuentas/cambiar", map[string]string{"usuario": "beto"}); s != 404 {
		t.Fatal("beto no está abierta", s)
	}
	// Entrar otra vez como ana no duplica.
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "ana", "clave": "Temporal12345"})
	_, ls, _, _ = c.do("GET", "/api/cuentas", nil)
	if n := len(ls["cuentas"].([]any)); n != 2 {
		t.Fatal("sin duplicados", ls)
	}
	// Cerrar sesión pasa a la otra cuenta.
	_, out, _, _ := c.do("POST", "/api/auth/logout", nil)
	if out["siguiente"] != "admin" {
		t.Fatal("debería pasar a admin", out)
	}
	_, me, _, _ = c.do("GET", "/api/me", nil)
	if me["usuario"].(map[string]any)["usuario"] != "admin" {
		t.Fatal("tras salir debería quedar admin", me)
	}
	// Cerrar todas.
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "beto", "clave": "Temporal12345"})
	c.do("POST", "/api/auth/logout?todas=1", nil)
	if s, _, _, _ := c.do("GET", "/api/me", nil); s != 401 {
		t.Fatal("todas cerradas", s)
	}
	if s, _, _, _ := c.do("GET", "/api/cuentas", nil); s != 401 {
		t.Fatal("lista sin sesión", s)
	}
}

func TestPagesMode(t *testing.T) {
	dir := t.TempDir()
	cfg := Config{DataDir: dir, AdminUser: "admin", AdminPassword: "ClaveAdmin2026", Timezone: "America/Bogota", SessionDays: 30, VapidContact: "mailto:t@t.co", AppName: "Mis cuentas", AllowedOrigins: []string{"https://lucianomejia.github.io"}}
	app, err := NewApp(cfg)
	if err != nil {
		t.Fatal(err)
	}
	app.ensureAdmin()
	srv := httptest.NewServer(app.Handler())
	defer srv.Close()
	pages := "https://lucianomejia.github.io"
	// Preflight permitido para Pages y negado para otros.
	req, _ := http.NewRequest("OPTIONS", srv.URL+"/api/auth/login", nil)
	req.Header.Set("Origin", pages)
	req.Header.Set("Access-Control-Request-Method", "POST")
	res, _ := http.DefaultClient.Do(req)
	if res.StatusCode != 204 || res.Header.Get("Access-Control-Allow-Origin") != pages {
		t.Fatal("preflight de Pages", res.StatusCode, res.Header)
	}
	req.Header.Set("Origin", "https://malo.example")
	res, _ = http.DefaultClient.Do(req)
	if res.Header.Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("otro sitio no debe tener permiso")
	}
	plain := &client{t: t, base: srv.URL, hc: &http.Client{}}
	s, body, _, _ := plain.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"}, "Origin", pages)
	tok, _ := body["token"].(string)
	if s != 200 || len(tok) < 20 {
		t.Fatal("login desde Pages debe devolver token", s, body)
	}
	s, _, _, _ = plain.do("GET", "/api/me", nil, "Authorization", "Bearer "+tok, "Origin", pages)
	expect(t, s, 200, "token por cabecera desde Pages")
	s, _, _, _ = plain.do("POST", "/api/movimientos", map[string]any{"tipo": "g", "monto": 1000, "categoria": "Comida", "fecha": "2026-12-18"}, "Authorization", "Bearer "+tok, "Origin", "https://malo.example")
	expect(t, s, 403, "otro origen no puede escribir")
	s, _, _, _ = plain.do("POST", "/api/auth/logout", nil, "Authorization", "Bearer "+tok, "Origin", pages)
	expect(t, s, 200, "salir")
	s, _, _, _ = plain.do("GET", "/api/me", nil, "Authorization", "Bearer "+tok, "Origin", pages)
	expect(t, s, 401, "token cerrado")
	// Desde otro sitio el login no entrega token.
	_, body, _, _ = plain.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	if body["token"] != nil {
		t.Fatal("sin origen permitido no hay token")
	}
}

func TestCategoriasPropias(t *testing.T) {
	_, srv := newTestApp(t, t.TempDir())
	c := newClient(t, srv.URL)
	c.do("POST", "/api/auth/login", map[string]string{"usuario": "admin", "clave": "ClaveAdmin2026"})
	s, aj, _, _ := c.do("PUT", "/api/ajustes", map[string]any{"categorias": []map[string]any{{"nombre": "Gimnasio", "tipo": "g", "color": "#FF0000", "icono": "gym", "palabras": "gym pesas"}, {"nombre": "", "tipo": "g"}, {"nombre": "Malo", "tipo": "x"}}})
	if s != 200 || len(aj["categorias"].([]any)) != 1 {
		t.Fatal("categorías", s, aj)
	}
	c.do("POST", "/api/movimientos", map[string]any{"tipo": "g", "monto": 50000, "categoria": "Gimnasio", "fecha": "2026-12-01"})
	_, r, _, _ := c.do("POST", "/api/categorias/renombrar", map[string]any{"tipo": "g", "de": "Gimnasio", "a": "Deporte"})
	if r["cambiados"].(float64) != 1 {
		t.Fatal("renombrar", r)
	}
	_, _, list, _ := c.do("GET", "/api/movimientos", nil)
	if list[0].(map[string]any)["categoria"] != "Deporte" {
		t.Fatal("no se renombró", list)
	}
}
