package main

import (
	"bytes"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// La app web va dentro del ejecutable: un solo archivo para desplegar.
//
//go:embed public
var publicFiles embed.FS

func (a *App) webHandler() http.Handler {
	sub, _ := fs.Sub(publicFiles, "public")
	files := http.FileServerFS(sub)

	// Huella (ETag) de cada archivo: el navegador pregunta si cambió y solo lo descarga de nuevo si es así.
	etags := map[string]string{}
	fs.WalkDir(sub, ".", func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			if b, e := fs.ReadFile(sub, p); e == nil {
				h := sha256.Sum256(b)
				etags[p] = `"` + hex.EncodeToString(h[:8]) + `"`
			}
		}
		return nil
	})

	// index.html pide app.js y styles.css con la versión en la dirección: cada versión nueva se descarga sí o sí.
	raw, _ := fs.ReadFile(sub, "index.html")
	v := version
	if e, ok := etags["app.js"]; ok {
		v += "-" + strings.Trim(e, `"`)[:6]
	}
	index := bytes.ReplaceAll(raw, []byte(`src="/app.js"`), []byte(`src="/app.js?v=`+v+`"`))
	index = bytes.ReplaceAll(index, []byte(`href="/styles.css"`), []byte(`href="/styles.css?v=`+v+`"`))

	serveIndex := func(w http.ResponseWriter) {
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write(index)
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "Método no permitido", http.StatusMethodNotAllowed)
			return
		}
		p := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if p == "" || p == "index.html" {
			serveIndex(w)
			return
		}
		if st, err := fs.Stat(sub, p); err != nil || st.IsDir() {
			serveIndex(w) // rutas de la app de una sola página
			return
		}
		if strings.HasPrefix(p, "icons/") {
			w.Header().Set("Cache-Control", "public, max-age=86400")
		} else {
			w.Header().Set("Cache-Control", "no-cache") // siempre confirma con el servidor (304 si no cambió)
		}
		if e, ok := etags[p]; ok {
			w.Header().Set("ETag", e)
		}
		if p == "manifest.webmanifest" {
			w.Header().Set("Content-Type", "application/manifest+json")
		}
		files.ServeHTTP(w, r)
	})
}
