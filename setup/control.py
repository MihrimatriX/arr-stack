"""What the settings page (panel.py) can do. Runs inside watchdog, which has access to Docker and to .env but can't
be reached from outside the stack. The page itself has neither, so everything it sends is checked here.

A change is written to .env.new and applied by job.sh in a container of its own, because the whole stack,
watchdog included, restarts around it.
"""
import ipaddress, json, os, re, socket, threading
import envfile
from dockerapi import docker, raw

PROJECT, IMAGE, JOB = "/project", "docker:cli", "homelab-job"
TR = os.environ.get("UI_LANGUAGE", "tr") == "tr"
t = lambda tr, en: tr if TR else en

SWITCH = "true|false"
FOLDER = r"""(\./|/|[A-Za-z]:[\\/])[^"'`$#:*?<>|\r\n]*[^"'`$#:*?<>|\r\n\\/ ]"""
RULES = {  # the settings that can be changed from the page, and what a value has to look like
    "STACK_PASSWORD": r"[A-Za-z0-9._@%+=:,!-]{8,64}",
    "AUTO_LOGIN": SWITCH,
    "UI_LANGUAGE": "tr|en",
    "TZ": r"[A-Za-z0-9_+/-]{2,40}",
    "HOMELAB_HOST": r"[A-Za-z0-9.-]{1,253}",
    "SUBTITLE_LANGUAGES": r"[a-z]{2}(,[a-z]{2})*",
    "PROWLARR_INDEXERS": r"([a-z0-9._-]+(,[a-z0-9._-]+)*)?",
    "DATA_ROOT": FOLDER,
    "BACKUP_DIR": FOLDER,
    "BACKUP_KEEP_DAYS": r"[1-9]\d{0,2}",
    "NTFY_TOPIC": r"[A-Za-z0-9_-]{0,64}",
    "TS_AUTHKEY": r"(tskey-[A-Za-z0-9-]{10,200})?",
    "VPN_PROVIDER": r"[A-Za-z0-9 ._-]{0,60}",
    "VPN_WIREGUARD_KEY": r"([A-Za-z0-9+/]{43}=)?",
    "VPN_WIREGUARD_ADDRESS": r"[0-9a-fA-F.:/,]{0,100}",
    "VPN_COUNTRY": r"[A-Za-z ,-]{0,100}",
    "ENABLE_IMMICH": SWITCH,
    "ENABLE_VAULTWARDEN": SWITCH,
    "VAULTWARDEN_URL": r"https?://[A-Za-z0-9.:-]{1,253}",
    "VAULTWARDEN_SIGNUPS": SWITCH,
}
SECRETS = ("STACK_PASSWORD", "TS_AUTHKEY", "VPN_WIREGUARD_KEY")  # never sent to the page
starting, problem = threading.Lock(), {}


class Refused(Exception):
    def __init__(self, message, **fields):
        super().__init__(message)
        self.fields = fields


def example():
    return open(f"{PROJECT}/.env.example", encoding="utf-8").read()


def settings():
    values = {**envfile.parse(example()), **envfile.read(PROJECT)}
    return {"values": {k: values.get(k, "") for k in RULES if k not in SECRETS},
            "secrets": {k: bool(values.get(k)) for k in SECRETS},
            "ports": {k: v for k, v in values.items() if k.endswith("_PORT")},
            "weak": values["STACK_PASSWORD"] == "changeme"}


def apply(changes):
    old = envfile.read(PROJECT)
    if not isinstance(changes, dict) or set(changes) - set(RULES):
        raise Refused(t("Bilinmeyen ayar.", "Unknown setting."))
    wrong = {k: t("Bu değer geçerli değil.", "This value is not valid.") for k, v in changes.items()
             if not isinstance(v, str) or not re.fullmatch(RULES[k], v)}
    if changes.get("STACK_PASSWORD") == "changeme" or old.get("STACK_PASSWORD") == "changeme" and "STACK_PASSWORD" not in changes:
        wrong["STACK_PASSWORD"] = t("Önce kendine bir şifre belirle.", "Choose a password of your own first.")
    if wrong:
        raise Refused(t("Bazı değerler düzeltilmeli.", "Some values need fixing."), **wrong)
    new = {**old, **changes}
    ip = new.get("HOMELAB_HOST", "")
    try:
        ipaddress.ip_address(ip)
    except ValueError:  # a name: keep the address the installer found
        ip = old.get("TS_ROUTES", "").split("/")[0] or "127.0.0.1"
    text = envfile.complete(example(), new, ip)[0]

    def write():
        with open(os.open(f"{PROJECT}/.env.new", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w",
                  encoding="utf-8", newline="\n") as f:
            f.write(text)
    run("apply", write)


def inspect():
    info = docker("GET", f"/containers/{JOB}/json")
    return info if info and "State" in info else None


def run(action, prepare=lambda: None):
    if not starting.acquire(blocking=False):
        raise Refused(t("Zaten bir işlem sürüyor.", "Something is already running."))
    try:
        info = inspect()
        if info and info["State"]["Running"]:
            raise Refused(t("Zaten bir işlem sürüyor.", "Something is already running."))
        prepare()
        problem.clear()
        docker("DELETE", f"/containers/{JOB}?force=true")
    except BaseException:
        starting.release()
        raise
    threading.Thread(target=launch, args=(action,), daemon=True).start()


def launch(action):
    try:
        me = docker("GET", f"/containers/{socket.gethostname()}/json")
        folder = next(m["Source"] for m in me["Mounts"] if m["Destination"] == PROJECT)
        if drive := re.match(r"([A-Za-z]):[\\/]", folder):  # how Docker Desktop calls C:\ inside its virtual machine
            folder = f"/run/desktop/mnt/host/{drive[1].lower()}/" + folder[3:].replace("\\", "/")
        job = {"Image": IMAGE, "Cmd": ["sh", "setup/job.sh", action], "WorkingDir": folder,
               "Env": ["COMPOSE_PROGRESS=plain", "COMPOSE_ANSI=never",
                       "COMPOSE_PROJECT_NAME=" + me["Config"]["Labels"]["com.docker.compose.project"]],
               "HostConfig": {"Binds": ["/var/run/docker.sock:/var/run/docker.sock", f"{folder}:{folder}"]}}
        status, body = raw("POST", f"/containers/create?name={JOB}", job)
        if status == 404:  # first use: the image is not here yet
            raw("POST", "/images/create?fromImage=docker&tag=cli", timeout=600)
            status, body = raw("POST", f"/containers/create?name={JOB}", job)
        if status == 201:
            status, body = raw("POST", f"/containers/{JOB}/start")
        if status >= 300:
            raise OSError(body.decode(errors="replace")[:300])
    except (OSError, ValueError, KeyError, StopIteration, TypeError) as e:
        print(f"!! job: {e}", flush=True)
        problem.update(action=action, log=str(e))
    finally:
        starting.release()


def job():
    if starting.locked():
        return {"running": True, "log": ""}
    if problem:
        return {"running": False, "ok": False, **problem}
    info = inspect()
    if not info:
        return None
    data, text = raw("GET", f"/containers/{JOB}/logs?stdout=1&stderr=1&tail=400")[1], b""
    while len(data) >= 8:  # every piece starts with 8 bytes: stream number and length
        size = int.from_bytes(data[4:8], "big")
        text, data = text + data[8:8 + size], data[8 + size:]
    text, state = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", text.decode(errors="replace")), info["State"]  # without colors
    return {"action": info["Config"]["Cmd"][-1], "running": state["Running"], "code": state["ExitCode"], "ok": state["ExitCode"] == 0,
            "finished": state["FinishedAt"], "log": text}


def handle(method, path, body):
    """Returns (HTTP status, answer) for a request from the settings page."""
    try:
        if (method, path) == ("GET", "/control"):
            return 200, {**settings(), "job": job()}
        if (method, path) == ("POST", "/control/apply"):
            apply(json.loads(body or b"{}"))
        elif (method, path) in (("POST", "/control/backup"), ("POST", "/control/check")):
            run(path.rsplit("/", 1)[1])
        else:
            return 404, {"error": "not found"}
        return 202, {}
    except Refused as e:
        return 400, {"error": str(e), "fields": e.fields}
