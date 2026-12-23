"""Hands-off config for the stack. Idempotent: reruns on every `docker compose up` are safe.

`bootstrap.py seed` runs before the apps start and pre-writes their config files (API keys,
qBittorrent login, Bazarr links). `bootstrap.py` (no arg) runs after and wires everything via APIs.
`bootstrap.py password` moves the apps from STACK_PASSWORD to NEW_PASSWORD; the settings page uses it.
"""
import base64, contextlib, hashlib, http.cookiejar, json, os, re, socket, sys, time
import urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection

E = os.environ
USER, PASS = E["STACK_USER"], E["STACK_PASSWORD"]
E.setdefault("AUTOLOGIN_PORT", "7576")  # an .env from before these settings existed
E.setdefault("PANEL_PORT", "7577")
QPORT = int(E["QBITTORRENT_WEBUI_PORT"])
QBIT = f"http://qbittorrent:{QPORT}"
ARRS = {  # app: (internal port, api version, root folder, qBittorrent category)
    "sonarr": (8989, "v3", "/data/media/tv", "tv"),
    "radarr": (7878, "v3", "/data/media/movies", "movies"),
    "lidarr": (8686, "v1", "/data/media/music", "music"),
}
QUALITY = {"sonarr": "WEB-1080p", "radarr": "HD Bluray + WEB"}  # created by Recyclarr, see recyclarr.yml
PROFILES = E.get("COMPOSE_PROFILES", "").split(",")  # optional parts that are switched on
TR = E.get("UI_LANGUAGE", "tr") == "tr"
AUTO_LOGIN = E.get("AUTO_LOGIN", "true").lower() in ("true", "1", "yes")
HOME_NETWORKS = "10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,fc00::/7,fe80::/10"
SUB_LANGS = [lang.strip() for lang in E.get("SUBTITLE_LANGUAGES", "tr,en").split(",") if lang.strip()]
SUB_PROVIDERS = ["embeddedsubtitles", "turkcealtyaziorg", "yifysubtitles", "subtitlecat", "subf2m",
                 "gestdown", "tvsubtitles"]  # all work without an account
http = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(method, url, body=None, headers=None, form=False, timeout=60):
    headers, data = dict(headers or {}), None
    if body is not None and form:
        data = urllib.parse.urlencode(body).encode()
    elif body is not None:
        data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
    try:
        with http.open(urllib.request.Request(url, data, headers, method=method), timeout=timeout) as r:
            raw = r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {url} -> {e.code}: {e.read()[:300].decode(errors='replace')}") from None
    return json.loads(raw) if raw[:1] in (b"{", b"[") else raw.decode()


def link(port):
    """Address of an app as the browser sees it."""
    return f"http://{E.get('HOMELAB_HOST') or 'localhost'}:{E[port]}"


def host_names(app, current=()):
    """Names an app may be opened with. Without a login it has to refuse all others, or a website could
    reach it through the visitor's browser (DNS rebinding). Keeps names the user added."""
    ours = [app, "localhost", "127.0.0.1", E.get("HOMELAB_HOST")]
    return list(dict.fromkeys(n for n in (*(c.strip() for c in current), *ours) if n and n != "*"))


def wait(url, headers=None, minutes=10):
    end = time.time() + minutes * 60
    while time.time() < end:  # first boot migrations are slow on Windows bind mounts
        with contextlib.suppress(OSError, RuntimeError):
            return call("GET", url, headers=headers)
        time.sleep(2)
    raise RuntimeError(f"timeout waiting for {url}")


def own(*paths, uid=int(E["PUID"]), gid=int(E["PGID"])):
    with contextlib.suppress(OSError):  # no-op on Windows bind mounts
        for p in paths:
            os.chown(p, uid, gid)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    own(path, os.path.dirname(path))


MARK = "# Written by setup/bootstrap.py on every run. Delete this line to keep your own edits.\n"


def write_managed(path, text):
    """Like write(), but leaves the file alone once the user has taken it over."""
    if not os.path.exists(path) or open(path, encoding="utf-8").readline() == MARK:
        write(path, MARK + text)


def apikey(app):
    """Read the app's key, or pre-seed a config.xml on first boot so we know it up front."""
    path = f"/config/{app}/config.xml"
    if os.path.exists(path):
        return re.search(r"<ApiKey>(\w+)</ApiKey>", open(path).read())[1]
    key = os.urandom(16).hex()
    write(path, f"<Config>\n  <ApiKey>{key}</ApiKey>\n</Config>\n")
    return key


def seed():
    keys = {app: apikey(app) for app in [*ARRS, "prowlarr"]}
    for path in ("/data/photos", *(f"/data/{kind}/{cat}" for kind in ("media", "torrents") for *_, cat in ARRS.values())):
        os.makedirs(path, exist_ok=True)
        own(path, os.path.dirname(path))
    os.makedirs("/config/seerr", exist_ok=True)
    own("/config/seerr", uid=1000, gid=1000)  # the Seerr image always runs as this user
    write_managed("/config/recyclarr/recyclarr.yml", open("/setup/recyclarr.yml", encoding="utf-8").read())
    write("/recyclarr/settings.yml", "server:\n  schedule:\n    cron: 0 5 * * *\n")
    if not os.path.exists("/recyclarr/api-key"):
        write("/recyclarr/api-key", os.urandom(32).hex() + "\n")
    write("/recyclarr/secrets.yml", "".join(f"{a}_apikey: {keys[a]}\n" for a in ("sonarr", "radarr")))
    homepage_config(keys)
    qconf = "/config/qbittorrent/qBittorrent/qBittorrent.conf"
    if not os.path.exists(qconf):
        salt = os.urandom(16)
        pw = hashlib.pbkdf2_hmac("sha512", PASS.encode(), salt, 100_000)
        b64 = lambda b: base64.b64encode(b).decode()
        write(qconf, "[LegalNotice]\nAccepted=true\n\n[Preferences]\n"
                     f"WebUI\\Username={USER}\n"
                     f'WebUI\\Password_PBKDF2="@ByteArray({b64(salt)}:{b64(pw)})"\n')
    bconf = "/config/bazarr/config/config.yaml"
    if not os.path.exists(bconf):  # Bazarr fills in every other default on first boot
        write(bconf, f"auth:\n  type: form\n  username: {USER}\n"
                     f"  password: {hashlib.md5(PASS.encode()).hexdigest()}\n"
                     "general:\n  use_sonarr: true\n  use_radarr: true\n"
                     f"sonarr:\n  ip: sonarr\n  apikey: '{keys['sonarr']}'\n"
                     f"radarr:\n  ip: radarr\n  apikey: '{keys['radarr']}'\n")


def set_fields(schema, values):
    for f in schema["fields"]:
        if f["name"] in values:
            f["value"] = values[f["name"]]
    return schema


def servarr(app, port, ver):
    """API helper for a Servarr app; also sets the web UI login."""
    base, h = f"http://{app}:{port}/api/{ver}", {"X-Api-Key": apikey(app)}
    api = lambda m, p, b=None, **kw: call(m, base + p, b, h, **kw)
    wait(base + "/system/status", h)
    host = api("GET", "/config/host")  # always rewritten so a changed STACK_PASSWORD propagates
    names_before = host.get("allowedHosts")
    host.update(authenticationMethod="forms",
                authenticationRequired="disabledForLocalAddresses" if AUTO_LOGIN else "enabled",
                username=USER, password=PASS, passwordConfirmation=PASS)
    if AUTO_LOGIN:
        host["allowedHosts"] = ",".join(host_names(app, (names_before or "").split(",")))
    api("PUT", f"/config/host/{host['id']}", host)
    if host.get("allowedHosts") != names_before:  # only read when the app starts
        started = api("GET", "/system/status")["startTime"]
        api("POST", "/system/restart")
        for _ in range(60):
            time.sleep(2)
            with contextlib.suppress(OSError, RuntimeError, TypeError):  # TypeError: a page instead of JSON
                if api("GET", "/system/status")["startTime"] != started:
                    break
        else:
            raise RuntimeError("did not come back after a restart")
    return api


def qbittorrent():
    wait(QBIT + "/")
    # 4.x answers 200 "Fails.", 5.x answers 401 (raised by call)
    if call("POST", QBIT + "/api/v2/auth/login", {"username": USER, "password": PASS}, form=True) == "Fails.":
        raise RuntimeError("login failed: existing qBittorrent install? put its password in STACK_PASSWORD")
    # stop seeding at ratio 1 so the *arrs can delete the finished torrent instead of keeping a second copy
    prefs = {"save_path": "/data/torrents", "max_ratio_enabled": True, "max_ratio": 1, "max_ratio_act": 0,
             "bypass_auth_subnet_whitelist_enabled": AUTO_LOGIN, "bypass_auth_subnet_whitelist": HOME_NETWORKS}
    if AUTO_LOGIN:
        names = call("GET", QBIT + "/api/v2/app/preferences")["web_ui_domain_list"].split(";")
        prefs["web_ui_domain_list"] = ";".join(host_names("qbittorrent", names))
    call("POST", QBIT + "/api/v2/app/setPreferences", {"json": json.dumps(prefs)}, form=True)
    have = call("GET", QBIT + "/api/v2/torrents/categories")
    for *_, cat in ARRS.values():
        if cat not in have:
            call("POST", QBIT + "/api/v2/torrents/createCategory",
                 {"category": cat, "savePath": f"/data/torrents/{cat}"}, form=True)


def arr(app):
    port, ver, root, cat = ARRS[app]
    api = servarr(app, port, ver)
    if not any(r["path"].rstrip("/") == root for r in api("GET", "/rootfolder")):
        body = {"path": root}
        if ver == "v1":  # Lidarr wants default profiles on the root folder
            body.update(name=cat.title(),
                        defaultQualityProfileId=api("GET", "/qualityprofile")[0]["id"],
                        defaultMetadataProfileId=api("GET", "/metadataprofile")[0]["id"])
        api("POST", "/rootfolder", body)
        naming = api("GET", "/config/naming")  # off by default; only touched on the first run
        naming.update({k: True for k in ("renameEpisodes", "renameMovies", "renameTracks") if k in naming})
        api("PUT", f"/config/naming/{naming['id']}", naming)
    if not any(c["implementation"] == "QBittorrent" for c in api("GET", "/downloadclient")):
        dc = next(s for s in api("GET", "/downloadclient/schema") if s["implementation"] == "QBittorrent")
        set_fields(dc, {"host": "qbittorrent", "port": QPORT, "username": USER, "password": PASS})
        for f in dc["fields"]:  # tvCategory / movieCategory / musicCategory / ...
            if f["name"].endswith("Category") and "Imported" not in f["name"]:
                f["value"] = cat
        dc.update(name="qBittorrent", enable=True)
        api("POST", "/downloadclient", dc)


def prowlarr():
    api = servarr("prowlarr", 9696, "v1")
    have = {a["implementation"] for a in api("GET", "/applications")}
    schema = api("GET", "/applications/schema")
    for app, (port, *_) in ARRS.items():
        tpl = next((s for s in schema if s["implementation"].lower() == app), None)
        if tpl and tpl["implementation"] not in have:
            set_fields(tpl, {"prowlarrUrl": "http://prowlarr:9696", "baseUrl": f"http://{app}:{port}",
                             "apiKey": apikey(app)})
            tpl.update(name=tpl["implementation"], syncLevel="fullSync")
            api("POST", "/applications", tpl)
    # FlareSolverr only kicks in for tagged indexers that hit a Cloudflare challenge; tag them all
    tag = next((t["id"] for t in api("GET", "/tag") if t["label"] == "flaresolverr"), None) \
        or api("POST", "/tag", {"label": "flaresolverr"})["id"]
    if not any(p["implementation"] == "FlareSolverr" for p in api("GET", "/indexerProxy")):
        tpl = next(s for s in api("GET", "/indexerProxy/schema") if s["implementation"] == "FlareSolverr")
        set_fields(tpl, {"host": "http://flaresolverr:8191/"})
        tpl.update(name="FlareSolverr", tags=[tag])
        api("POST", "/indexerProxy", tpl)
    wanted = [i.strip().lower() for i in E.get("PROWLARR_INDEXERS", "").split(",") if i.strip()]
    have = {i["definitionName"].lower() for i in api("GET", "/indexer")}
    schema = api("GET", "/indexer/schema") if set(wanted) - have else []

    def add(name):
        tpl = next((s for s in schema if s["definitionName"].lower() == name), None)
        if not tpl:
            return print(f"   unknown indexer '{name}', skipped")
        tpl.update(enable=True, appProfileId=1, tags=[tag])
        try:  # Prowlarr tests the site before it answers; slow ones take minutes
            api("POST", "/indexer", tpl, timeout=300)
        except (RuntimeError, OSError) as e:  # public trackers often fail the test (blocked, Cloudflare, down)
            if "UNIQUE constraint" not in str(e):  # already added by an earlier run that gave up waiting
                print(f"   indexer '{name}' not added: {str(e)[:200]}", flush=True)
    with ThreadPoolExecutor(4) as pool:  # one slow site must not hold up the others
        list(pool.map(add, set(wanted) - have))
    api("POST", "/command", {"name": "ApplicationIndexerSync"})  # picks up a sync that was cut off earlier


def recyclarr():
    base, h = "http://recyclarr:7982/api/v1", {"Authorization": f"Bearer {open('/recyclarr/api-key').read().strip()}"}
    wait("http://recyclarr:7983/readyz", minutes=5)  # downloads the TRaSH Guides before it answers
    job = call("POST", base + "/sync/jobs", {}, h)
    for _ in range(150):
        time.sleep(2)
        job = call("GET", f"{base}/sync/jobs/{job['id']}", headers=h)
        if job["status"] not in ("Pending", "Running"):
            break
    if job["status"] != "Succeeded":
        raise RuntimeError(f"quality profile sync: {job['status']} {job.get('progress')}")


EMBY = "http://emby:8096"


def emby_login():
    """Sign in (running the first-boot wizard if needed) and return auth headers."""
    wait(EMBY + "/System/Info/Public")
    client = 'MediaBrowser Client="arr-setup", Device="arr-setup", DeviceId="arr-setup", Version="1"'
    login = lambda: call("POST", EMBY + "/Users/AuthenticateByName", {"Username": USER, "Pw": PASS},
                         {"X-Emby-Authorization": client})["AccessToken"]
    try:
        token = login()
    except RuntimeError:  # first boot: run the startup wizard
        call("GET", EMBY + "/Startup/User")
        call("POST", EMBY + "/Startup/User", {"Name": USER, "Password": PASS})
        call("POST", EMBY + "/Startup/Complete")
        token = login()
    return {"X-Emby-Authorization": f'{client}, Token="{token}"'}


def emby_api_key(h=None):
    h = h or emby_login()
    keys = lambda: [k["AccessToken"] for k in call("GET", EMBY + "/Auth/Keys", headers=h)["Items"]
                    if k.get("AppName") == "arr-stack"]
    if not keys():
        call("POST", EMBY + "/Auth/Keys?App=arr-stack", {}, h)
    return keys()[0]


def emby():
    h = emby_login()
    conf = call("GET", EMBY + "/System/Configuration", headers=h)
    if not conf.get("ServerName"):  # it shows the container's ID otherwise
        call("POST", EMBY + "/System/Configuration", {**conf, "ServerName": "Homelab"}, h)
    have = {lib["Name"] for lib in call("GET", EMBY + "/Library/VirtualFolders", headers=h)}
    for name, kind, path in (("Movies", "movies", "/data/media/movies"), ("Shows", "tvshows", "/data/media/tv"),
                             ("Music", "music", "/data/media/music")):
        if name not in have:
            q = urllib.parse.urlencode({"name": name, "collectionType": kind, "paths": path, "refreshLibrary": "true"})
            call("POST", f"{EMBY}/Library/VirtualFolders?{q}", {"LibraryOptions": {}}, h)
    # Windows bind mounts don't forward file events, so the *arrs tell Emby to rescan after each import
    key = emby_api_key(h)
    for app, (port, ver, *_) in ARRS.items():
        api = servarr(app, port, ver)
        if any(n["implementation"] == "MediaBrowser" for n in api("GET", "/notification")):
            continue
        tpl = next(s for s in api("GET", "/notification/schema") if s["implementation"] == "MediaBrowser")
        set_fields(tpl, {"host": "emby", "port": 8096, "apiKey": key, "updateLibrary": True, "notify": False})
        for k, v in list(tpl.items()):  # onDownload, onUpgrade, onRename, on...Delete, onTrackRetag, ...
            if k.startswith("supportsOn") and v and re.search("Download|Upgrade|Rename|Import|Delete|Retag", k):
                tpl["on" + k[len("supportsOn"):]] = True
        tpl["name"] = "Emby"
        api("POST", "/notification", tpl)


def bazarr():
    base = "http://bazarr:6767/api"
    h = {"X-API-KEY": bazarr_key()}
    post = lambda form: call("POST", base + "/system/settings", form, h, form=True)
    general = wait(base + "/system/settings", h)["general"]
    if AUTO_LOGIN:
        post([("settings-general-allowed_hosts", n) for n in host_names("bazarr", general["allowed_hosts"])])
    if not general["enabled_providers"]:
        post([("settings-general-enabled_providers", p) for p in SUB_PROVIDERS]
             + [("settings-subf2m-user_agent", "Mozilla/5.0")])
    # Bazarr md5-hashes the plain value on save; resent every run so a changed STACK_PASSWORD propagates
    post([("settings-auth-type", "null" if AUTO_LOGIN else "form"), ("settings-auth-username", USER), ("settings-auth-password", PASS)])
    profiles = call("GET", base + "/system/languages/profiles", headers=h)
    codes = [i["language"] for i in profiles[0]["items"]] if profiles else []
    ours = bool(profiles) and profiles[0]["name"] == "+".join(codes)  # still the one from below, not edited by hand
    if not profiles or (ours and codes != SUB_LANGS):
        items = [{"id": i, "language": lang, "hi": "False", "forced": "False", "audio_exclude": "False",
                  "audio_only_include": "False"} for i, lang in enumerate(SUB_LANGS, 1)]
        profile = {"profileId": profiles[0]["profileId"] if profiles else 1, "name": "+".join(SUB_LANGS), "cutoff": 1, "items": items,
                   "mustContain": [], "mustNotContain": [], "originalFormat": False, "tag": None}
        post([*(("languages-enabled", lang) for lang in SUB_LANGS), ("languages-profiles", json.dumps([profile, *profiles[1:]])),
              *((f"settings-general-{k}_default_{f}", v) for k in ("serie", "movie")
                for f, v in (("enabled", "true"), ("profile", "1")))])


def seerr():
    base = "http://seerr:5055/api/v1"
    public = wait(base + "/settings/public")
    fresh, h = not public["initialized"], {}
    if fresh:
        # first Emby login becomes the Seerr admin; the session cookie authorizes the calls below
        login = {"username": USER, "password": PASS}
        if public["mediaServerType"] == 4:  # not set up yet; Seerr refuses these when an earlier run got this far
            login.update(hostname="emby", port=8096, useSsl=False, urlBase="", email=f"{USER}@local", serverType=3)
        call("POST", base + "/auth/jellyfin", login)
        for lib in call("POST", base + "/settings/jellyfin/library/sync"):
            call("PUT", f"{base}/settings/jellyfin/library/{lib['id']}", {"enabled": True})
    else:
        h = {"X-Api-Key": seerr_key()}
    # links to Emby, Radarr and Sonarr on Seerr's pages; without these it uses names that only work inside Docker
    ours = lambda url, port: not url or re.fullmatch(rf"http://[^/]+:{E[port]}", url)  # leave custom addresses alone
    media = call("GET", base + "/settings/jellyfin", headers=h)
    if ours(media["externalHostname"], "EMBY_HTTP_PORT") and media["externalHostname"] != link("EMBY_HTTP_PORT"):
        call("POST", base + "/settings/jellyfin", {"externalHostname": link("EMBY_HTTP_PORT")}, h)
    for app in ("radarr", "sonarr"):
        port, ver, root, _ = ARRS[app]
        url = link(f"{app.upper()}_PORT")
        have = call("GET", f"{base}/settings/{app}", headers=h)
        if have and have[0]["activeProfileName"] != "Any":  # chosen on an earlier run or by hand
            if ours(have[0].get("externalUrl"), f"{app.upper()}_PORT") and have[0].get("externalUrl") != url:
                call("PUT", f"{base}/settings/{app}/{have[0]['id']}",
                     {k: v for k, v in have[0].items() if k != "id"} | {"externalUrl": url}, h)
            continue
        profiles = servarr(app, port, ver)("GET", "/qualityprofile")
        profile = next((p for p in profiles if p["name"] == QUALITY[app]), profiles[0])
        body = dict(name=app.title(), hostname=app, port=port, apiKey=apikey(app), useSsl=False, baseUrl="",
                    activeProfileId=profile["id"], activeProfileName=profile["name"], activeDirectory=root,
                    is4k=False, isDefault=True, syncEnabled=True, preventSearch=False, tags=[], externalUrl=url)
        if app == "radarr":
            body["minimumAvailability"] = "released"
        else:
            body.update(seriesType="standard", animeSeriesType="anime", activeAnimeProfileId=profile["id"],
                        activeAnimeDirectory=root, animeTags=[], enableSeasonFolders=True)
        if have:
            call("PUT", f"{base}/settings/{app}/{have[0]['id']}", body, h)
        else:
            call("POST", f"{base}/settings/{app}", body, h)
    if fresh:
        call("POST", base + "/settings/main", {"locale": "tr" if TR else "en"})
        call("POST", base + "/settings/initialize")


def seerr_key():
    return json.load(open("/config/seerr/settings.json"))["main"]["apiKey"]


def bazarr_key():
    conf = open("/config/bazarr/config/config.yaml").read()
    return re.search(r"^auth:\n(?:  .+\n)*?  apikey: '?(\w+)", conf, re.M)[1]


def immich():
    base = "http://immich-server:2283/api"
    wait(base + "/server/ping")
    if not call("GET", base + "/server/config")["isInitialized"]:
        call("POST", base + "/auth/admin-sign-up", {"email": IMMICH_LOGIN, "name": USER, "password": PASS})


IMMICH_LOGIN = f"{USER}@homelab.local"  # Immich signs in with an email address; nothing is sent to it


def homepage_config(keys, emby_key=None):
    """Homepage reads plain YAML files, so the whole dashboard is generated. JSON is valid YAML."""
    t = lambda tr, en: tr if TR else en

    def tile(name, url, port, desc, widget=None, icon=None):
        href = port if "://" in port else link(port)
        if AUTO_LOGIN and name in ("Emby", "Seerr"):
            href = f"{link('AUTOLOGIN_PORT')}/{name.lower()}"
        body = {"icon": f"{icon or name.lower()}.png", "href": href, "description": desc, "siteMonitor": url}
        if widget:
            body["widget"] = {"url": url, **widget}
        return {name: body}

    def key(app, get):
        with contextlib.suppress(OSError, KeyError, TypeError):  # not there yet on the first boot
            return {"type": app, "key": get()}

    watch = [tile("Emby", "http://emby:8096", "EMBY_HTTP_PORT", t("Film, dizi ve müzik izle", "Watch and listen"),
                  emby_key and {"type": "emby", "key": emby_key, "enableBlocks": True}),
             tile("Seerr", "http://seerr:5055", "SEERR_PORT", t("Yeni film veya dizi iste", "Request something new"),
                  key("seerr", seerr_key), "jellyseerr")]
    if "photos" in PROFILES:
        watch.append(tile("Immich", "http://immich-server:2283", "IMMICH_PORT", t("Fotoğraf yedeği", "Photo backup")))
    if "passwords" in PROFILES:
        watch.append(tile("Vaultwarden", "http://vaultwarden:80", E["VAULTWARDEN_URL"], t("Şifre kasası", "Passwords")))
    arr_tile = lambda app, desc: tile(app.title(), f"http://{app}:{ARRS[app][0]}", f"{app.upper()}_PORT", desc,
                                      {"type": app, "key": keys[app]})
    manage = [arr_tile("sonarr", t("Diziler", "TV shows")), arr_tile("radarr", t("Filmler", "Movies")),
              arr_tile("lidarr", t("Müzik", "Music")),
              tile("Bazarr", "http://bazarr:6767", "BAZARR_PORT", t("Altyazılar", "Subtitles"), key("bazarr", bazarr_key)),
              tile("Prowlarr", "http://prowlarr:9696", "PROWLARR_PORT", t("İndirme kaynakları", "Indexers"),
                   {"type": "prowlarr", "key": keys["prowlarr"]}),
              tile("qBittorrent", QBIT, "QBITTORRENT_WEBUI_PORT", t("İndirmeler", "Downloads"),
                   {"type": "qbittorrent", "username": USER, "password": PASS})]
    # a system overview from watchdog.py: everything that runs, also what has no page of its own
    overview = lambda icon, desc, **widget: {"icon": icon, "description": desc, "widget": {
        "type": "customapi", "url": "http://watchdog:8000", "refreshInterval": 30000, **widget}}
    system = [{t("Ayarlar", "Settings"): {"icon": "mdi-tune", "href": link("PANEL_PORT"), "siteMonitor": "http://panel:8000",
                  "description": t("Şifre, klasörler, yedek, isteğe bağlı uygulamalar", "Password, folders, backup, optional apps")}},
              {t("Genel durum", "Overview"): overview("mdi-server", t("Dakikada bir kontrol edilir", "Checked every minute"), display="list", mappings=[
                  {"field": "running", "label": t("Çalışan", "Running")},
                  {"field": "problems", "label": t("Sorunlu", "Problems")},
                  {"field": "restart", "label": t("Son yeniden başlatma", "Last restart")},
                  {"field": "backup", "label": t("Son yedek", "Last backup")},
                  {"field": "disk", "label": t("Boş disk", "Free disk space")}])},
              {t("Arka plandakiler", "In the background"): overview("mdi-cog", t("Kendi sayfası olmayanlar", "Without a page of their own"),
                  display="dynamic-list", mappings={"items": "background", "name": "name", "label": "state"})}]
    calendar = {t("Takvim", "Calendar"): {"widget": {
        "type": "calendar", "firstDayInWeek": "monday", "view": "monthly", "maxEvents": 10, "showTime": True,
        "integrations": [{"type": a, "service_group": t("Yönetim", "Manage"), "service_name": a.title()} for a in ARRS]}}}
    dump = lambda name, data: write_managed(f"/config/homepage/{name}.yaml",
                                            json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    dump("services", [{t("İzle ve iste", "Watch and request"): watch}, {t("Yönetim", "Manage"): manage},
                      {t("Sistem", "System"): system}, {t("Yaklaşanlar", "Upcoming"): [calendar]}])
    dump("settings", {"title": "Homelab", "language": "tr" if TR else "en", "headerStyle": "clean", "hideVersion": True,
                      "layout": {t("İzle ve iste", "Watch and request"): {"style": "row", "columns": 2},
                                 t("Yönetim", "Manage"): {"style": "row", "columns": 3}}})
    dump("widgets", [{"resources": {"cpu": True, "memory": True, "disk": "/data"}},
                     {"datetime": {"text_size": "xl", "format": {"timeStyle": "short", "dateStyle": "long"}}}])
    dump("bookmarks", [])
    dump("docker", {})


def homepage():
    homepage_config({a: apikey(a) for a in [*ARRS, "prowlarr"]}, emby_api_key())
    wait("http://homepage:3000/")
    call("GET", "http://homepage:3000/api/revalidate")  # it keeps showing the old page otherwise


def change_password(new):
    """Sonarr, Radarr, Lidarr, Prowlarr and Bazarr take STACK_PASSWORD over on every run; the rest is done here.
    Safe to repeat when it stopped halfway."""
    def emby_password():
        client = 'MediaBrowser Client="arr-setup", Device="arr-setup", DeviceId="arr-setup", Version="1"'
        def login(pw):
            return call("POST", EMBY + "/Users/AuthenticateByName", {"Username": USER, "Pw": pw}, {"X-Emby-Authorization": client})
        try:
            me = login(PASS)
        except RuntimeError:
            return login(new)  # already changed; raises when neither works
        h = {"X-Emby-Authorization": f'{client}, Token="{me["AccessToken"]}"'}
        call("POST", f"{EMBY}/Users/{me['User']['Id']}/Password", {"Id": me["User"]["Id"], "NewPw": new}, h)
        login(new)

    def qbittorrent_password():
        for pw in (PASS, new):
            with contextlib.suppress(RuntimeError):
                if call("POST", QBIT + "/api/v2/auth/login", {"username": USER, "password": pw}, form=True) != "Fails.":
                    break
        call("POST", QBIT + "/api/v2/app/setPreferences", {"json": json.dumps({"web_ui_password": new})}, form=True)
        for app, (port, ver, *_) in ARRS.items():  # they sign in to qBittorrent
            base, h = f"http://{app}:{port}/api/{ver}/downloadclient", {"X-Api-Key": apikey(app)}
            for dc in call("GET", base, headers=h):
                if dc["implementation"] == "QBittorrent":
                    call("PUT", f"{base}/{dc['id']}", set_fields(dc, {"username": USER, "password": new}), h)

    def seerr_password():  # only when the admin has a password next to the Emby login
        url, h = "http://seerr:5055/api/v1/user/1/settings/password", {"X-Api-Key": seerr_key()}
        if call("GET", url, headers=h)["hasPassword"]:
            with contextlib.suppress(RuntimeError):  # already changed
                call("POST", url, {"currentPassword": PASS, "newPassword": new}, h)

    failed = []
    for name, fn in (("Emby", emby_password), ("qBittorrent", qbittorrent_password), ("Seerr", seerr_password)):
        try:
            fn()
            print(f"-> {name}: ok", flush=True)
        except Exception as e:
            print(f"!! {name}: {e}", flush=True)
            failed.append(name)
    sys.exit(1 if failed else 0)


def remove_containers(*names):
    """Delete finished one-shot containers so they don't linger in Docker Desktop."""
    class Docker(HTTPConnection):
        def connect(self):
            self.sock = socket.socket(socket.AF_UNIX)
            self.sock.connect("/var/run/docker.sock")
    for name in names:
        with contextlib.suppress(OSError):  # deleting our own container kills us mid-request
            conn = Docker("localhost")
            conn.request("DELETE", f"/containers/{name}?force=true")
            conn.getresponse()


def main():
    if sys.argv[1:] == ["seed"]:
        return seed()
    if sys.argv[1:] == ["password"]:
        return change_password(E["NEW_PASSWORD"])
    steps = [("qbittorrent", qbittorrent), *((a, lambda a=a: arr(a)) for a in ARRS),
             ("bazarr", bazarr), ("emby", emby), ("recyclarr", recyclarr), ("seerr", seerr)]
    if "photos" in PROFILES:
        steps.append(("immich", immich))
    steps += [("homepage", homepage), ("prowlarr", prowlarr)]  # testing the indexers takes longest, so that goes last
    failed = []
    for name, fn in steps:  # one broken app must not block the rest
        print(f"-> {name}", flush=True)
        try:
            fn()
        except Exception as e:
            print(f"!! {name}: {e}", flush=True)
            failed.append(name)
    print(f"done, failed: {', '.join(failed)}" if failed else "done", flush=True)
    if not failed:  # on failure keep arr-setup around so `docker logs arr-setup` shows what broke
        remove_containers("arr-seed", "arr-setup")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
