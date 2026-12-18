package main

import (
	"embed"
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
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "Método no permitido", http.StatusMethodNotAllowed)
			return
		}
		p := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if p == "" {
			p = "index.html"
		}
		if st, err := fs.Stat(sub, p); err != nil || st.IsDir() {
			// Rutas de la app de una sola página: siempre index.html.
			w.Header().Set("Cache-Control", "no-cache")
			b, _ := fs.ReadFile(sub, "index.html")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(b)
			return
		}
		switch {
		case p == "index.html" || p == "sw.js" || p == "manifest.webmanifest":
			w.Header().Set("Cache-Control", "no-cache")
		default:
			w.Header().Set("Cache-Control", "public, max-age=3600")
		}
		if p == "manifest.webmanifest" {
			w.Header().Set("Content-Type", "application/manifest+json")
		}
		files.ServeHTTP(w, r)
	})
}
