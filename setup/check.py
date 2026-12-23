"""Is everything connected? Prints one line per check, exits 1 if something is broken.

docker compose run --rm tools python /setup/check.py [--notify]
"""
import os, re, sys, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor
import bootstrap as b
from watchdog import notify

OK, WARN, FAIL = "ok", "warn", "fail"
MARKS = {OK: "[ OK ]", WARN: "[ !! ]", FAIL: "[FAIL]"}
t = lambda tr, en: tr if b.TR else en


def servarr(app, port, ver):
    h = {"X-Api-Key": b.apikey(app)}
    return lambda m, p, body=None: b.call(m, f"http://{app}:{port}/api/{ver}{p}", body, h, timeout=30)


def arr(app):
    port, ver, root, _ = b.ARRS[app]
    api, name = servarr(app, port, ver), app.title()
    yield (OK if any(r["path"].rstrip("/") == root and r.get("accessible", True) for r in api("GET", "/rootfolder")) else FAIL,
           f"{name}: {t('kütüphane klasörü', 'library folder')} {root}")
    for kind, label in (("/downloadclient", "qBittorrent"), ("/notification", "Emby")):
        item = next((i for i in api("GET", kind) if i["name"] == label), None)
        if item:
            api("POST", kind + "/test", item)  # raises when the connection test fails
        yield OK if item else FAIL, f"{name} -> {label}"
    if app in b.QUALITY:
        names = [p["name"] for p in api("GET", "/qualityprofile")]
        yield OK if b.QUALITY[app] in names else FAIL, f"{name}: {t('kalite profili', 'quality profile')} {b.QUALITY[app]}"
    n = len(api("GET", "/indexer"))
    yield (OK if n else WARN,
           f"{name}: {n} indexer" + ("" if n else t(" (Prowlarr eşitlemesi birkaç dakika sürebilir)", " (the Prowlarr sync can take a few minutes)")))


def prowlarr():
    api = servarr("prowlarr", 9696, "v1")
    apps = {a["implementation"].lower() for a in api("GET", "/applications")}
    yield OK if set(b.ARRS) <= apps else FAIL, "Prowlarr -> Sonarr, Radarr, Lidarr"
    have = {i["definitionName"].lower() for i in api("GET", "/indexer")}
    wanted = {i.strip().lower() for i in os.environ.get("PROWLARR_INDEXERS", "").split(",") if i.strip()}
    missing = ", ".join(sorted(wanted - have))
    yield (WARN if missing else OK,
           f"Prowlarr: {len(have)} indexer" + (f" ({t('eklenemeyen', 'not added')}: {missing})" if missing else ""))


def bazarr():
    base, h = "http://bazarr:6767/api", {"X-API-KEY": b.bazarr_key()}
    s = b.call("GET", base + "/system/settings", headers=h)["general"]
    yield OK if s["enabled_providers"] and s["use_sonarr"] and s["use_radarr"] else FAIL, \
        f"Bazarr: {len(s['enabled_providers'])} {t('altyazı kaynağı', 'subtitle providers')}"
    yield OK if b.call("GET", base + "/system/languages/profiles", headers=h) else FAIL, f"Bazarr: {t('dil profili', 'language profile')}"


def emby():
    libs = {p for lib in b.call("GET", b.EMBY + "/Library/VirtualFolders", headers=b.emby_login()) for p in lib["Locations"]}
    yield OK if {r for _, _, r, _ in b.ARRS.values()} <= libs else FAIL, f"Emby: {t('giriş ve kütüphaneler', 'login and libraries')}"


def seerr():
    base, h = "http://seerr:5055/api/v1", {"X-Api-Key": b.seerr_key()}
    for app in ("radarr", "sonarr"):
        s = b.call("GET", f"{base}/settings/{app}", headers=h)
        yield OK if s else FAIL, f"Seerr -> {app.title()} ({s[0]['activeProfileName'] if s else '-'})"


def immich():
    done = b.call("GET", "http://immich-server:2283/api/server/config")["isInitialized"]
    yield OK if done else FAIL, f"Immich: {t('yönetici hesabı', 'admin account')} {b.IMMICH_LOGIN}"


def homepage():
    b.call("GET", "http://homepage:3000/api/healthcheck")
    text = open("/config/homepage/services.yaml", encoding="utf-8").read()
    yield OK if b.E["HOMELAB_HOST"] in text else WARN, f"Homepage: {t('kartlar', 'tiles')} -> {b.E['HOMELAB_HOST']}"


def system():
    s = b.call("GET", "http://watchdog:8000")
    done, total = s["running"].split(" / ")
    yield (OK if done == total else FAIL,
           f"{t('Çalışan container', 'Running containers')}: {s['running']}" + ("" if done == total else f" ({s['problems']})"))


def lan():
    url = f"http://{b.E['HOMELAB_HOST']}:{b.E['HOMEPAGE_PORT']}/api/healthcheck"
    try:
        b.call("GET", url, timeout=10)
        yield OK, f"{t('Ev ağı adresi yanıt veriyor', 'LAN address answers')}: {b.E['HOMELAB_HOST']}"
    except (RuntimeError, OSError) as e:
        yield WARN, f"{t('Ev ağı adresi yanıt vermiyor', 'LAN address does not answer')}: {url} ({e})"


def tiles():
    """Opens every app the way a click on its Homepage tile does; a login or setup page is a failure."""
    if not b.AUTO_LOGIN:
        return
    pages = {app.title(): b.link(f"{app.upper()}_PORT") for app in (*b.ARRS, "prowlarr")}
    pages |= {"Emby": b.link("AUTOLOGIN_PORT") + "/emby", "Seerr": b.link("AUTOLOGIN_PORT") + "/seerr",
              "Bazarr": b.link("BAZARR_PORT"),
              "qBittorrent": b.link("QBITTORRENT_WEBUI_PORT") + "/api/v2/app/version"}  # 403 without a login

    def opened(name):
        browser = urllib.request.build_opener(urllib.request.HTTPCookieProcessor())  # nobody signed in yet
        try:
            with browser.open(pages[name], timeout=30) as r:
                url, page = r.geturl(), r.read().decode(errors="replace")
        except OSError as e:
            return f"{name} ({e})"
        good = {"Emby": "#token=" in url and "<body onload" in page, "Bazarr": '"authType": null' in page}.get(
            name, not re.search("/(login|setup)", url))
        return None if good else f"{name} ({url})"
    with ThreadPoolExecutor(len(pages)) as pool:
        bad = [x for x in pool.map(opened, pages) if x]
    label = t("Şifre sormadan açılan uygulamalar", "Apps that open without a login")
    yield FAIL if bad else OK, f"{label}: {len(pages) - len(bad)} / {len(pages)}" + (f" - {', '.join(bad)}" if bad else "")


def panel():
    base = "http://panel:8000"
    b.call("POST", base + "/login", {"password": b.PASS})  # the cookie goes along with the next call
    ready = "values" in b.call("GET", base + "/api/state")
    yield OK if ready else FAIL, t("Ayarlar sayfası", "Settings page")


def hardlinks():
    name = f".linktest-{uuid.uuid4().hex}"
    src, dst = f"/data/torrents/{name}", f"/data/media/{name}"
    open(src, "w").close()
    try:
        os.link(src, dst)
        os.remove(dst)
        yield OK, t("Hardlink: dosyalar iki kez yer kaplamaz", "Hardlinks: files don't take up space twice")
    except OSError as e:
        yield WARN, f"Hardlink: {e}"
    finally:
        os.remove(src)


def run(name, fn):
    out = []
    try:
        out.extend(fn())
    except Exception as e:
        out.append((FAIL, f"{name}: {str(e)[:250]}"))
    return out


def main():
    checks = [*((a.title(), lambda a=a: arr(a)) for a in b.ARRS), ("Prowlarr", prowlarr), ("Bazarr", bazarr),
              ("Emby", emby), ("Seerr", seerr), ("Homepage", homepage), ("watchdog", system), ("LAN", lan), ("Homepage", tiles),
              ("Panel", panel), ("Hardlink", hardlinks)]
    if "photos" in b.PROFILES:
        checks.append(("Immich", immich))
    with ThreadPoolExecutor(len(checks)) as pool:
        results = [r for rs in pool.map(lambda c: run(*c), checks) for r in rs]
    for state, text in results:
        print(MARKS[state], text)
    bad = [text for state, text in results if state == FAIL]
    print(t(f"\n{len(results)} kontrolden {len(bad)} tanesi başarısız.", f"\n{len(bad)} of {len(results)} checks failed."))
    if "--notify" in sys.argv:
        notify(t("Kurulum tamam, her şey çalışıyor.", "Setup finished, everything works.") if not bad
               else t("Kurulumda sorun var: ", "Setup problem: ") + "; ".join(bad))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
