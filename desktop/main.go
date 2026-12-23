// The desktop launcher serves only its embedded files on the loopback interface.
package main

import (
	"embed"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"sync/atomic"
	"time"
)

//go:embed site
var content embed.FS

const addr = "127.0.0.1:18786"
const url = "http://" + addr + "/"

func launch() error {
	if runtime.GOOS == "windows" {
		return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
	}
	return exec.Command("/usr/bin/open", url).Start()
}
func main() {
	// A Finder launch must exit so the next click can reopen a closed tab.
	if runtime.GOOS == "darwin" && (len(os.Args) < 2 || (os.Args[1] != "--serve" && os.Args[1] != "--test")) {
		path, err := os.Executable()
		if err != nil {
			panic(err)
		}
		if err = exec.Command(path, "--serve").Start(); err != nil {
			panic(err)
		}
		return
	}
	l, err := net.Listen("tcp4", addr)
	if err != nil {
		client := http.Client{Timeout: 2 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		res, e := client.Get(url + "alive")
		if e == nil && res.Header.Get("X-Classroom") == "centro-3.1.0" {
			launch()
			return
		}
		showPortError()
		os.Exit(1)
	}
	dir, _ := fs.Sub(content, "site")
	files := http.FileServer(http.FS(dir))
	var last atomic.Int64
	last.Store(time.Now().Unix())
	srv := http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || (r.Method != "GET" && r.Method != "HEAD") {
			http.Error(w, "Forbidden", 403)
			return
		}
		last.Store(time.Now().Unix())
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Classroom", "centro-3.1.0")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'")
		if r.URL.Path == "/alive" {
			w.WriteHeader(204)
			return
		}
		files.ServeHTTP(w, r)
	})}
	go func() {
		if len(os.Args) < 2 || os.Args[1] != "--test" {
			launch()
		}
		for range time.Tick(time.Minute) {
			if time.Now().Unix()-last.Load() > 600 {
				srv.Close()
				return
			}
		}
	}()
	srv.Serve(l)
}
