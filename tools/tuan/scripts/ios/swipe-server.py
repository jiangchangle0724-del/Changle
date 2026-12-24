import http.server, sys, json
page = open(sys.argv[1], "rb").read(); out = open(sys.argv[2], "a", buffering=1)
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self): self.send_response(200); self.send_header("content-type", "text/html; charset=utf-8"); self.send_header("cache-control", "no-store"); self.end_headers(); self.wfile.write(page)
    def do_POST(self): out.write(self.rfile.read(int(self.headers.get("content-length", 0))).decode() + "\n"); self.send_response(204); self.end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", 8899), H).serve_forever()
