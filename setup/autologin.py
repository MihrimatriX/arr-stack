"""Opens Emby and Seerr already signed in. The other apps can skip their login at home by themselves
(see bootstrap.py); these two can't, so their Homepage tiles point here:

/emby    signs in and hands the session to emby-login.html, a page inside Emby that saves it in the browser
/seerr   signs in and sets Seerr's session cookie; cookies are shared by all ports of a host

If signing in fails or AUTO_LOGIN is off, the app still opens and shows its normal login page.
"""
import ipaddress, json, os, re, secrets, urllib.error, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

E = os.environ
USER, PASS, HOST = E["STACK_USER"], E["STACK_PASSWORD"], E.get("HOMELAB_HOST") or "localhost"
ON = E.get("AUTO_LOGIN", "true").lower() in ("true", "1", "yes")
PORTS = {"/emby": E["EMBY_HTTP_PORT"], "/seerr": E["SEERR_PORT"]}
EMBY, SEERR = "http://emby:8096", "http://seerr:5055/api/v1"


def request(url, body=None, **headers):
    data = json.dumps(body).encode() if body is not None else None
    headers = {k.replace("_", "-"): v for k, v in headers.items()} | ({"Content-Type": "application/json"} if data else {})
    return urllib.request.urlopen(urllib.request.Request(url, data, headers), timeout=20)


def emby(cookies):
    """Returns (path to open, cookies to set). Every browser is a device of its own in Emby."""
    device = cookies.get("homelab_device", "")
    if not re.fullmatch(r"[0-9a-f]{32}", device):
        device = secrets.token_hex(16)
    client = f'MediaBrowser Client="Emby Web", Device="Homepage", DeviceId="{device}", Version="1"'
    with request(EMBY + "/Users/AuthenticateByName", {"Username": USER, "Pw": PASS}, X_Emby_Authorization=client) as r:
        login = json.load(r)
    session = urllib.parse.urlencode({"token": login["AccessToken"], "user": login["User"]["Id"], "server": login["ServerId"]})
    return f"/web/homelab.html#{session}", [f"homelab_device={device}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax"]


def seerr(cookies):
    if "connect.sid" in cookies:  # still signed in, maybe as someone else in the family: leave that alone
        try:
            request(SEERR + "/auth/me", Cookie=f"connect.sid={cookies['connect.sid']}").close()
            return "/", []
        except urllib.error.HTTPError:
            pass  # expired
    with request(SEERR + "/auth/jellyfin", {"username": USER, "password": PASS}) as r:
        return "/", r.headers.get_all("Set-Cookie") or []


class Handler(BaseHTTPRequestHandler):
    def host(self):
        """The name the browser used, so the cookie and the next page match. Unknown names could be DNS tricks."""
        name = urllib.parse.urlsplit("//" + self.headers.get("Host", "")).hostname or ""
        try:
            return f"[{name}]" if ipaddress.ip_address(name).version == 6 else name
        except ValueError:
            return name if name in ("localhost", HOST.lower()) else HOST

    def do_GET(self):
        app = self.path.split("?")[0].rstrip("/")
        if app not in PORTS:
            return self.send_error(404)
        # values stay percent-encoded, exactly as the browser sent them
        cookies = dict(c.strip().split("=", 1) for c in self.headers.get("Cookie", "").split(";") if "=" in c)
        path, set_cookies = "/", []
        try:
            if ON:
                path, set_cookies = {"/emby": emby, "/seerr": seerr}[app](cookies)
        except (OSError, ValueError, KeyError) as e:  # HTTPError is an OSError
            print(f"!! {app}: {e}", flush=True)
        self.send_response(302)
        self.send_header("Location", f"http://{self.host()}:{PORTS[app]}{path}")
        for cookie in set_cookies:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("", 8000), Handler).serve_forever()
