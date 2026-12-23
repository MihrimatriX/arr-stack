"""Creates or completes .env. Called by install.ps1 / install.sh inside a container:

python envfile.py <repo dir> --ip 192.168.1.20 [--uid 1000 --gid 1000]
"""
import argparse, ipaddress, os, re, secrets, shutil, sys, time

GONE = ("HOMARR_PORT", "MEDIA_MOVIES_DIR", "MEDIA_TV_DIR", "MEDIA_MUSIC_DIR", "DOWNLOADS_ROOT", "WATCHTOWER_NOTIFICATIONS",
        "RECYCLARR_API_KEY")


def parse(text):
    return dict(re.findall(r"^([A-Z_]+)=(.*)$", text, re.M))


def read(folder):
    path = os.path.join(folder, ".env")
    if not os.path.exists(path):
        return {}
    return {k: v.strip() for k, v in parse(open(path, encoding="utf-8-sig").read()).items()}


def complete(text, old, ip, fresh=False):
    """Fills the values of old into text (.env.example: comments and order come from there), plus everything
    that is missing or derived. Returns (new text, values, messages). fresh: no app has used the password yet."""
    v, notes = {**parse(text), **{k: x for k, x in old.items() if k not in GONE}}, []

    if v["STACK_PASSWORD"] in ("", "changeme"):
        if fresh:
            v["STACK_PASSWORD"] = secrets.token_urlsafe(12).replace("-", "x").replace("_", "y")
            notes.append("+  STACK_PASSWORD")
        else:
            notes.append("!  STACK_PASSWORD is still 'changeme'. Change it on the settings page (Homepage > Settings).")
    v["IMMICH_DB_PASSWORD"] = v["IMMICH_DB_PASSWORD"] or secrets.token_hex(16)
    v["NTFY_TOPIC"] = v["NTFY_TOPIC"] or f"homelab-{secrets.token_hex(8)}"

    host = v["HOMELAB_HOST"]
    try:
        typed_name = bool(host) and not ipaddress.ip_address(host)
    except ValueError:
        typed_name = True  # a name such as homelab.local: keep it
    if not typed_name and host != ip:
        notes.append(f"+  HOMELAB_HOST: {host or '-'} -> {ip}")
        v["HOMELAB_HOST"] = ip

    # derived values, recomputed every time
    scheme, server = v["NTFY_SERVER"].rstrip("/").split("://")
    v["NOTIFY_URL"] = "" if v["NTFY_TOPIC"] == "off" else \
        f"ntfy://{server}/{v['NTFY_TOPIC']}?title=Homelab" + ("&disabletls=yes" if scheme == "http" else "")
    v["TS_ROUTES"] = f"{ip}/32"
    on = lambda k: v[k].lower() in ("true", "1", "yes")
    v["COMPOSE_PROFILES"] = ",".join(name for name, yes in (
        ("remote", v["TS_AUTHKEY"]), ("photos", on("ENABLE_IMMICH")), ("passwords", on("ENABLE_VAULTWARDEN"))) if yes)
    vpn = bool(v["VPN_PROVIDER"] and v["VPN_WIREGUARD_KEY"])
    v["COMPOSE_FILE"] = "docker-compose.yml" + (",docker-compose.vpn.yml" if vpn else "")

    known = parse(text)
    text = re.sub(r"^([A-Z_]+)=.*$", lambda m: f"{m[1]}={v[m[1]]}", text, flags=re.M)
    extra = [f"{k}={x}" for k, x in v.items() if k not in known]  # variables the user added
    if extra:
        text += "\n# --- your own additions\n" + "\n".join(extra) + "\n"
    return text, v, notes


def main():
    p = argparse.ArgumentParser()
    p.add_argument("dir")
    p.add_argument("--ip", required=True)
    p.add_argument("--uid", type=int)
    p.add_argument("--gid", type=int)
    a = p.parse_args()
    path = os.path.join(a.dir, ".env")
    old = read(a.dir)
    used = os.path.exists(os.path.join(a.dir, old.get("CONFIG_ROOT", "./config"), "qbittorrent", "qBittorrent"))
    if used and "MEDIA_TV_DIR" in old:
        sys.exit("This install uses the old folder layout (separate downloads/ and media/).\n"
                 "Follow 'Upgrading from the old layout' in README.md first. Nothing was changed.")
    ids = {"PUID": str(a.uid), "PGID": str(a.gid)} if a.uid is not None and not old else {}
    text, v, notes = complete(open(os.path.join(a.dir, ".env.example"), encoding="utf-8").read(), {**old, **ids},
                              a.ip, fresh=not used)
    for note in notes:
        print(note)
    if set(old) - set(v):  # settings that no longer exist: keep a copy of the old file
        shutil.copy(path, f"{path}.old-{time.strftime('%Y%m%d-%H%M%S')}")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    if a.uid is not None:
        os.chown(path, a.uid, a.gid)
    os.chmod(path, 0o600)


if __name__ == "__main__":
    main()
