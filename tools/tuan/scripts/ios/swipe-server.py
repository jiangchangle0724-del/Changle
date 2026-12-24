import http.server, ssl, sys, time
page = open(sys.argv[1], "rb").read(); out = open(sys.argv[2], "a", buffering=1)
# /a?m=keep and /b: two documents, that may be kept to go back to (no-cache, and never from the disk: Vary: *) or may not (no-store)
DOC = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>%s</title><style>body{margin:0;font:700 22px system-ui;background:%s}li{list-style:none;height:90px;display:flex;align-items:center;padding:0 20px}ul{margin:0;padding:0}a{color:#003;font-size:26px}</style></head><body><h1>%s</h1><ul></ul><script>
const mode = new URLSearchParams(location.search).get("m"), log = (what) => navigator.sendBeacon("/log", JSON.stringify({ t: Date.now(), mode, page: location.pathname, what, y: Math.round(scrollY) }));
document.querySelector("ul").innerHTML = Array.from({ length: 60 }, (_, i) => `<li style="background:hsl(${i * 24} 80%% 75%%)">${i + 1}${i === 11 ? ` &nbsp; <a href="${location.pathname === "/a" ? "/b" : "/a"}?m=${mode}">open the other</a>` : i === 13 && location.pathname === "/b" ? ` &nbsp; <a href="#" onclick="history.back(); return false">go back</a>` : ""}</li>`).join("");
window.made = Math.random(); addEventListener("pageshow", (e) => log("shown, kept: " + e.persisted + ", " + performance.getEntriesByType("navigation")[0]?.type)); addEventListener("pagehide", (e) => log("left, kept: " + e.persisted)); document.addEventListener("visibilitychange", () => log(document.visibilityState));
</script></body></html>"""
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]; two = path in ("/a", "/b")
        out.write('{"t":%d,"asked":"%s"}\n' % (time.time() * 1000, self.path))
        body = (DOC % (path, "#fff" if path == "/a" else "#124", "THE LIST" if path == "/a" else "THE OTHER")).encode() if two else page
        if path == "/b": time.sleep(0.4)
        if path == "/a" and two: time.sleep(0.4)
        self.send_response(200); self.send_header("content-type", "text/html; charset=utf-8")
        if two and "m=keep" in self.path: self.send_header("cache-control", "no-cache"); self.send_header("vary", "*")
        else: self.send_header("cache-control", "no-store")
        self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_POST(self): out.write(self.rfile.read(int(self.headers.get("content-length", 0))).decode() + "\n"); self.send_response(204); self.end_headers()
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 8899), H)
if len(sys.argv) > 4:
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); tls.load_cert_chain(sys.argv[4], sys.argv[3])
    server.socket = tls.wrap_socket(server.socket, server_side=True)
server.serve_forever()
