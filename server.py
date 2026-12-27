import json
import os
import tempfile
import threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("DATA_DIR", "/data"))
DATA.mkdir(parents=True, exist_ok=True)
PROFILE = DATA / "profile.json"
LIMIT = 32 * 1024 * 1024
LOCK = threading.Lock()

class Handler(BaseHTTPRequestHandler):
    def send_data(self, data, status=200, kind="application/json; charset=utf-8"):
        body = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ("/", "/index.html"):
            html = (ROOT / "index.html").read_text(encoding="utf-8")
            html = html.replace("</body>", '<script src="/nas-backup.js" defer></script></body>', 1)
            self.send_data(html.encode(), kind="text/html; charset=utf-8")
        elif path == "/nas-backup.js":
            self.send_data((ROOT / "nas-backup.js").read_bytes(), kind="application/javascript; charset=utf-8")
        elif path == "/health":
            self.send_data({"ok": True})
        elif path == "/api/profile":
            with LOCK:
                if PROFILE.exists():
                    self.send_data(PROFILE.read_bytes())
                else:
                    self.send_data({"error": "尚无 NAS 备份"}, 404)
        else:
            self.send_data({"error": "Not found"}, 404)

    def do_POST(self):
        if urlsplit(self.path).path != "/api/profile":
            self.send_data({"error": "Not found"}, 404)
            return
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc != self.headers.get("Host"):
            self.send_data({"error": "跨来源写入被拒绝"}, 403)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_data({"error": "需要 JSON"}, 415)
            return
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= LIMIT:
                self.send_data({"error": "档案大小超出限制"}, 413)
                return
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict) or not isinstance(data.get("words"), list):
                raise ValueError("无效学习档案")
            raw = json.dumps(data, ensure_ascii=False).encode()
            with LOCK:
                if PROFILE.exists():
                    old = PROFILE.read_bytes()
                    (DATA / "profile.previous.json").write_bytes(old)
                fd, name = tempfile.mkstemp(dir=DATA)
                try:
                    with os.fdopen(fd, "wb") as f:
                        f.write(raw)
                        f.flush()
                        os.fsync(f.fileno())
                    os.replace(name, PROFILE)
                finally:
                    if os.path.exists(name):
                        os.unlink(name)
            self.send_data({"ok": True})
        except (ValueError, OSError) as exc:
            self.send_data({"error": "保存失败：" + str(exc)}, 400)

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
