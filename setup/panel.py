"""The settings page (Homepage > Settings). Always asks for STACK_PASSWORD, also when AUTO_LOGIN is on: these
settings decide what runs on this computer. A browser stays signed in for a year or until the password changes.

This container has no access to Docker or .env. It serves panel.html and passes requests on to watchdog, which
checks and carries them out (control.py).
"""
import hashlib, hmac, ipaddress, json, os, threading, time, urllib.error, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

E = os.environ
PASS, HOST = E["STACK_PASSWORD"], E.get("HOMELAB_HOST") or "localhost"
YEAR = 31536000
KEY = hashlib.pbkdf2_hmac("sha256", PASS.encode(), b"homelab-panel", 300_000)
PAGE = open(os.path.join(os.path.dirname(__file__), "panel.html"), encoding="utf-8").read() \
    .replace("%LANG%", "tr" if E.get("UI_LANGUAGE", "tr") == "tr" else "en")
ROUTES = {("GET", "/api/state"): "/control", ("POST", "/api/apply"): "/control/apply",
          ("POST", "/api/backup"): "/control/backup", ("POST", "/api/check"): "/control/check"}
one_at_a_time = threading.Lock()


def sign(expires):
    return f"{expires}.{hmac.new(KEY, str(expires).encode(), 'sha256').hexdigest()}"


def signed_in(cookie):
    expires = cookie.split(".")[0]
    return expires.isdigit() and int(expires) > time.time() and hmac.compare_digest(cookie.encode(), sign(expires).encode())


def ask_watchdog(method, path, body):
    req = urllib.request.Request("http://watchdog:8000" + path, body or None, {"X-Token": PASS}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except OSError as e:  # restarting
        return 503, json.dumps({"error": str(e)}).encode()


class Handler(BaseHTTPRequestHandler):
    def answer(self, code, body, kind="application/json", **headers):
        self.send_response(code)
        for k, v in {"Content-Type": kind + "; charset=utf-8", "Content-Length": str(len(body)), "Cache-Control": "no-store",
                     "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
                     **{k.replace("_", "-"): v for k, v in headers.items()}}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def trusted(self):
        """Only pages from this address may use it: no DNS rebinding, no forms on other websites."""
        host = self.headers.get("Host", "")
        name = urllib.parse.urlsplit("//" + host).hostname or ""
        try:
            ipaddress.ip_address(name)
        except ValueError:
            if name not in ("localhost", "panel", HOST.lower()):
                return False
        return self.headers.get("Origin", f"http://{host}") == f"http://{host}"

    def do_GET(self):
        path = self.path.split("?")[0]
        if not self.trusted():
            return self.answer(400, b'{"error": "unknown host"}')
        if (self.command, path) == ("GET", "/"):
            return self.answer(200, PAGE.encode(), "text/html")
        body = self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 65536))
        if (self.command, path) == ("POST", "/login"):
            return self.login(body)
        if (self.command, path) not in ROUTES:
            return self.answer(404, b"{}")
        cookies = dict(c.strip().split("=", 1) for c in self.headers.get("Cookie", "").split(";") if "=" in c)
        if not signed_in(cookies.get("homelab_panel", "")):
            return self.answer(401, b"{}")
        self.answer(*ask_watchdog(self.command, ROUTES[self.command, path], body))

    do_POST = do_GET

    def login(self, body):
        try:
            given = str(json.loads(body)["password"])
        except (ValueError, KeyError, TypeError):
            return self.answer(400, b"{}")
        with one_at_a_time:  # wrong guesses wait for each other, so trying a list of passwords takes ages
            if not hmac.compare_digest(given.encode(), PASS.encode()):
                time.sleep(2)
                return self.answer(403, b"{}")
        cookie = f"homelab_panel={sign(int(time.time()) + YEAR)}; Path=/; Max-Age={YEAR}; HttpOnly; SameSite=Strict"
        self.answer(200, b"{}", Set_Cookie=cookie)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("", 8000), Handler).serve_forever()
