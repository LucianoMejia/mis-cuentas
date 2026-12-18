package main

import (
	"bufio"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

// Config reúne la configuración. Se lee de variables de entorno (las del panel de Pterodactyl)
// y, si existe, de un archivo .env junto al ejecutable o en la carpeta de trabajo.
type Config struct {
	Port          string
	Host          string
	DataDir       string
	AppName       string
	PublicURL     string
	TrustProxy    bool
	SecureCookies bool
	AdminUser     string
	AdminPassword string
	VapidContact  string
	Timezone      string
	SessionDays   int
	// Orígenes que pueden usar la API desde otro dominio (por ejemplo la página en GitHub Pages).
	AllowedOrigins []string
}

var envLine = regexp.MustCompile(`^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$`)

func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		m := envLine.FindStringSubmatch(sc.Text())
		if m == nil {
			continue
		}
		if _, set := os.LookupEnv(m[1]); set {
			continue
		}
		os.Setenv(m[1], strings.Trim(m[2], `"'`))
	}
}

func envOr(k, d string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return d
}

func envBool(k string, d bool) bool {
	v := strings.ToLower(strings.TrimSpace(os.Getenv(k)))
	if v == "" {
		return d
	}
	return v == "1" || v == "true" || v == "si" || v == "sí" || v == "yes"
}

func LoadConfig() Config {
	loadDotEnv(".env")
	if exe, err := os.Executable(); err == nil {
		loadDotEnv(filepath.Join(filepath.Dir(exe), ".env"))
	}
	public := strings.TrimRight(envOr("PUBLIC_URL", ""), "/")
	days, _ := strconv.Atoi(envOr("SESSION_DAYS", "30"))
	if days <= 0 {
		days = 30
	}
	dataDir, _ := filepath.Abs(envOr("DATA_DIR", "data"))
	var origins []string
	for _, o := range strings.Split(envOr("ALLOWED_ORIGINS", ""), ",") {
		o = strings.TrimRight(strings.TrimSpace(o), "/")
		if o == "" {
			continue
		}
		if u, err := url.Parse(o); err == nil && u.Scheme != "" && u.Host != "" {
			origins = append(origins, u.Scheme+"://"+u.Host) // solo esquema y dominio, sin ruta
		}
	}
	return Config{
		// Pterodactyl entrega el puerto asignado en SERVER_PORT.
		Port:           envOr("SERVER_PORT", envOr("PORT", "3000")),
		Host:           envOr("HOST", "0.0.0.0"),
		DataDir:        dataDir,
		AppName:        envOr("APP_NAME", "Mis cuentas"),
		PublicURL:      public,
		TrustProxy:     envBool("TRUST_PROXY", false),
		SecureCookies:  envBool("SECURE_COOKIES", strings.HasPrefix(public, "https://")),
		AdminUser:      envOr("ADMIN_USER", "admin"),
		AdminPassword:  os.Getenv("ADMIN_PASSWORD"),
		VapidContact:   envOr("VAPID_CONTACT", "mailto:admin@example.com"),
		Timezone:       envOr("TZ_DEFAULT", "America/Bogota"),
		SessionDays:    days,
		AllowedOrigins: origins,
	}
}
