"""Restarts containers that Docker marks unhealthy and sends a phone notification about it.
Also warns when the media disk is almost full. Docker itself only restarts containers that crash.
Port 8000 (inside the stack only) answers with the state of the whole system; Homepage shows it.
The settings page uses the same port, see control.py."""
import glob, hmac, json, os, shutil, socket, threading, time, urllib.parse, urllib.request
from collections import defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from dockerapi import docker

TR = os.environ.get("UI_LANGUAGE", "tr") == "tr"
TOPIC, SERVER = os.environ.get("NTFY_TOPIC", ""), os.environ.get("NTFY_SERVER") or "https://ntfy.sh"
EVERY = int(os.environ.get("WATCHDOG_SECONDS", 60))
MAX_RESTARTS = 3  # per container per hour; after that a human has to look
LOW_DISK = 0.10
SETUP_ONLY = ("arr-seed", "arr-setup")  # they finish and disappear
t = lambda tr, en: tr if TR else en


def notify(message, title="Homelab"):
    print(message, flush=True)
    if TOPIC in ("", "off"):
        return
    body = json.dumps({"topic": TOPIC, "title": title, "message": message}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request(SERVER, body, {"Content-Type": "application/json"}), timeout=15).close()
    except OSError as e:
        print(f"ntfy: {e}", flush=True)


def containers(everything=False, **filters):
    return docker("GET", f"/containers/json?all={everything:d}&filters=" + urllib.parse.quote(json.dumps(filters)))


def restart(c):
    docker("POST", f"/containers/{c['Id']}/restart?t=30")
    for other in containers():  # e.g. qBittorrent inside Gluetun's network: it loses it when Gluetun restarts
        if other["HostConfig"]["NetworkMode"] == f"container:{c['Id']}":
            docker("POST", f"/containers/{other['Id']}/restart?t=30")


def ago(then):
    minutes = int(time.time() - then) // 60
    for size, tr, en in ((1440, "gün", "d"), (60, "saat", "h"), (1, "dakika", "min")):
        if minutes >= size:
            return t(f"{minutes // size} {tr} önce", f"{minutes // size} {en} ago")
    return t("az önce", "just now")


def state(c):
    if c["State"] != "running":
        return t("kapalı", "stopped")
    return t("yanıt vermiyor", "not responding") if "(unhealthy)" in c["Status"] else None


def status(project, last_restart):
    found = sorted((c["Names"][0].lstrip("/"), c) for c in containers(True, label=[project])
                   if c["Labels"].get("com.docker.compose.oneoff") != "True"
                   and c["Labels"]["com.docker.compose.service"] not in SETUP_ONLY)
    broken = [f"{name} ({state(c)})" for name, c in found if state(c)]
    backups = [os.path.getmtime(f) for f in glob.glob("/archive/homelab-*.tar.gz")]
    return {
        "running": f"{len(found) - len(broken)} / {len(found)}",
        "problems": ", ".join(broken) or t("yok", "none"),
        "backup": ago(max(backups)) if backups else t("henüz yok", "none yet"),
        "disk": f"{shutil.disk_usage('/data').free / 1e9:.0f} GB",
        "restart": "{}, {}".format(last_restart["name"], ago(last_restart["at"])) if last_restart else t("yok", "none"),
        # the ones without a page of their own, so they have no tile on the dashboard either
        "background": [{"name": name, "state": state(c) or t("çalışıyor", "running")}
                       for name, c in found if not any("PublicPort" in p for p in c["Ports"] or ())],
    }


def serve(project, last_restart):
    import control  # not at the top: check.py uses notify() from this file and has no need for the rest

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            try:
                if self.path.startswith("/control"):
                    token = self.headers.get("X-Token", "").encode()
                    if hmac.compare_digest(token, os.environ["STACK_PASSWORD"].encode()):
                        body = self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 65536))
                        code, body = control.handle(self.command, self.path, body)
                    else:
                        code, body = 403, {"error": "token"}
                else:
                    code, body = 200, status(project, last_restart)
            except (OSError, ValueError, TypeError) as e:
                code, body = 503, {"error": str(e)}
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(body).encode())

        do_POST = do_GET

        def log_message(self, *args):
            pass
    threading.Thread(target=ThreadingHTTPServer(("", 8000), Handler).serve_forever, daemon=True).start()


def main():
    me = docker("GET", f"/containers/{socket.gethostname()}/json")
    project = "com.docker.compose.project=" + me["Config"]["Labels"]["com.docker.compose.project"]
    restarts, disk_warned, last_restart = defaultdict(list), 0, {}
    serve(project, last_restart)
    print(f"watching {project}", flush=True)
    while True:
        try:
            for c in containers(label=[project], health=["unhealthy"]):
                name, now = c["Names"][0].lstrip("/"), time.time()
                recent = restarts[name] = [x for x in restarts[name] if now - x < 3600]
                if len(recent) < MAX_RESTARTS:
                    restart(c)
                    last_restart.update(name=name, at=now)
                    notify(t(f"{name} yanıt vermiyordu, yeniden başlatıldı.", f"{name} was not responding and got restarted."))
                elif len(recent) == MAX_RESTARTS:
                    notify(t(f"{name} düzelmiyor, bakman gerekiyor: docker logs {name}",
                             f"{name} keeps failing, please have a look: docker logs {name}"))
                else:
                    continue
                recent.append(now)
            disk = shutil.disk_usage("/data")
            if disk.free / disk.total < LOW_DISK and time.time() - disk_warned > 86400:
                disk_warned = time.time()
                notify(t(f"Disk dolmak üzere: {disk.free / 1e9:.0f} GB kaldı.", f"The disk is almost full: {disk.free / 1e9:.0f} GB left."))
        except (OSError, ValueError, TypeError) as e:  # Docker restarting; try again next round
            print(f"!! {e}", flush=True)
        time.sleep(EVERY)


if __name__ == "__main__":
    main()
