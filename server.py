import json
import hashlib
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

def revision_of(raw):
    return '"' + hashlib.sha256(raw).hexdigest() + '"'

def atomic_write(path, raw):
    fd, name = tempfile.mkstemp(dir=DATA)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)

class Handler(BaseHTTPRequestHandler):
    def send_data(self, data, status=200, kind="application/json; charset=utf-8", revision=None):
        body = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if revision is not None:
            self.send_header("ETag", revision)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ("/", "/index.html"):
            html = (ROOT / "index.html").read_text(encoding="utf-8")
            self.send_data(html.encode(), kind="text/html; charset=utf-8")
        elif path == "/nas-storage.js":
            self.send_data((ROOT / "nas-storage.js").read_bytes(), kind="application/javascript; charset=utf-8")
        elif path == "/health":
            self.send_data({"ok": True, "version": "3.0.0"})
        elif path == "/api/profile":
            with LOCK:
                if PROFILE.exists():
                    raw = PROFILE.read_bytes()
                    self.send_data(raw, revision=revision_of(raw))
                else:
                    self.send_data({"error": "尚无 NAS 档案"}, 404, revision="missing")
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
                old = PROFILE.read_bytes() if PROFILE.exists() else None
                current = revision_of(old) if old is not None else "missing"
                if self.headers.get("If-Match") != current:
                    self.send_data({"error": "档案已变更，请重新加载"}, 409)
                    return
                if old is not None:
                    atomic_write(DATA / "profile.previous.json", old)
                atomic_write(PROFILE, raw)
            self.send_data({"ok": True}, revision=revision_of(raw))
        except (ValueError, OSError) as exc:
            self.send_data({"error": "保存失败：" + str(exc)}, 400)

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
