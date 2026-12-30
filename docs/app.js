/* arr-stack Interactive GitHub Pages Runtime
 * Handles: bilingual TR/EN switching, light/dark color-scheme toggle,
 * animated hero terminal replay, interactive SVG architecture map with live
 * packet simulation, node inspector, filterable 20-service catalog,
 * accessible tabs, copy buttons, and live .env configurator.
 */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---------------------------------------------------------------------------
  // 1. THEME TOGGLE (Modern Web Guidance: two-state meta[name="color-scheme"])
  // ---------------------------------------------------------------------------
  const schemeMeta = $('meta[name="color-scheme"]');
  const themeBtn = $("#theme-toggle");

  function systemScheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyStoredScheme() {
    let stored = null;
    try { stored = localStorage.getItem("color-scheme"); } catch {}
    if (schemeMeta) {
      schemeMeta.content = stored === "light" || stored === "dark" ? stored : "light dark";
    }
  }

  if (themeBtn && schemeMeta) {
    themeBtn.addEventListener("click", () => {
      let stored = null;
      try { stored = localStorage.getItem("color-scheme"); } catch {}
      const current = stored === "light" || stored === "dark" ? stored : systemScheme();
      const target = current === "dark" ? "light" : "dark";
      const next = target === systemScheme() ? null : target;
      try {
        if (next) localStorage.setItem("color-scheme", next);
        else localStorage.removeItem("color-scheme");
      } catch {}
      schemeMeta.content = next || "light dark";
    });
    window.addEventListener("storage", (e) => {
      if (e.key === "color-scheme") applyStoredScheme();
    });
  }

  // ---------------------------------------------------------------------------
  // 2. SHARED DATA: SERVICES & MAP NODES (exact match with docker-compose.yml)
  // ---------------------------------------------------------------------------
  const ICONS = {
    play: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    grid: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    sparkles: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/></svg>',
    tv: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M17 2l-5 5-5-5"/></svg>',
    film: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>',
    music: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    search: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    subtitles: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 13h4M14 13h4M6 16h8"/></svg>',
    download: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>',
    shield: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    sliders: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
    key: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3"/></svg>',
    activity: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
    archive: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M10 13h4"/></svg>',
    refresh: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M21 21v-5h-5"/></svg>',
    globe: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    camera: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    lock: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  };

  const SERVICES = [
    {
      id: "homepage", mapNode: "homepage", cat: "watch", icon: "grid",
      name: "Homepage", port: 7575, image: "ghcr.io/gethomepage/homepage:v2",
      tr: "Tüm uygulamaların canlı istatistik kartlarını, sistem sağlığını ve yayın takvimini gösteren başlangıç paneli.",
      en: "Unified dashboard with live API widget stats for every app, watchdog system overview, and release calendar.",
      autoTr: ["LAN adresine göre tüm kartlar yazılır", "Canlı API anahtarları ve yayın takvimi bağlanır", "Watchdog sistem durumu ve boş disk widget'ı eklenir"],
      autoEn: ["Generates every tile using your server LAN IP", "Wires live API keys and monthly release calendar", "Connects watchdog health and free-disk widgets"],
    },
    {
      id: "emby", mapNode: "emby", cat: "watch", icon: "play",
      name: "Emby", port: 8096, image: "lscr.io/linuxserver/emby:4.10.3",
      tr: "Film, dizi ve müzik kütüphaneni afişleriyle sunan medya sunucusu; TV, telefon ve tarayıcıdan izlenir.",
      en: "Media server and player apps for TV, phone, tablet, and browser with rich posters and metadata.",
      autoTr: ["İlk kurulum sihirbazı ortak şifreyle tamamlanır", "Movies, Shows ve Music kütüphaneleri açılır", "API anahtarı oluşturulup *arr uygulamalarına bağlanır"],
      autoEn: ["Completes first-run wizard with your stack login", "Creates Movies, Shows, and Music libraries", "Generates API key for instant *arr library rescans"],
    },
    {
      id: "seerr", mapNode: "seerr", cat: "watch", icon: "sparkles",
      name: "Seerr", port: 5055, image: "ghcr.io/seerr-team/seerr:v3.5.2",
      tr: "Afiş ve fragmanlarla yeni film veya dizi isteme arayüzü. Evdekiler Emby hesaplarıyla giriş yapıp talep açar.",
      en: "Streaming-style request portal for movies and shows. Family members sign in with their Emby accounts.",
      autoTr: ["Emby yönetici hesabıyla başlatılır ve kütüphaneler senkronlanır", "Radarr (film) ve Sonarr (dizi) TRaSH kalite profilleriyle bağlanır", "Harici linkler LAN adresine ayarlanır"],
      autoEn: ["Initializes with your Emby admin account and syncs libraries", "Connects Radarr and Sonarr with Recyclarr quality profiles", "Configures external URLs to your LAN host"],
    },
    {
      id: "panel", mapNode: "panel", cat: "watch", icon: "sliders",
      name: "Ayarlar / Panel", port: 7577, image: "python:3-alpine (setup/panel.py)",
      tr: "Şifre, klasörler, altyazı dilleri, VPN, Tailscale, Immich ve Vaultwarden ayarlarını tarayıcıdan yöneten güvenli sayfa.",
      en: "Password-protected browser settings UI for credentials, folders, languages, VPN, backups, and optional apps.",
      autoTr: ["Docker veya .env erişimi yok; istekleri watchdog'a doğrulatır", "Hatalı ayarda otomatik .env.old-panel geri yüklemesi yapar", "Her zaman STACK_PASSWORD ile giriş ister"],
      autoEn: ["Zero direct Docker/.env access; validates via watchdog", "Auto-rolls back to .env.old-panel if containers fail to start", "Always requires STACK_PASSWORD even when AUTO_LOGIN=true"],
    },
    {
      id: "autologin", mapNode: "panel", cat: "watch", icon: "key",
      name: "autologin", port: 7576, image: "python:3-alpine (setup/autologin.py)",
      tr: "Homepage'den tıklayınca Emby ve Seerr'i oturum açılmış halde açan hafif yardımcı servis.",
      en: "Lightweight redirect helper that opens Emby and Seerr already signed in when launched from Homepage.",
      autoTr: ["Emby için emby-login.html üzerinden güvenli token aktarır", "Seerr için mevcut oturum çerezini korur, başkasına dokunmaz", "AUTO_LOGIN=false yapıldığında tamamen devreden çıkar"],
      autoEn: ["Hands Emby sessions safely via setup/emby-login.html", "Preserves existing family sessions in Seerr cookies", "Fully bypassed when AUTO_LOGIN=false"],
    },
    {
      id: "sonarr", mapNode: "sonarr", cat: "arr", icon: "tv",
      name: "Sonarr", port: 8989, image: "lscr.io/linuxserver/sonarr:4.0.20",
      tr: "Dizileri takip eder, yeni bölümler çıktıkça Prowlarr'dan bulup qBittorrent ile indirir ve hardlink ile kütüphaneye ekler.",
      en: "Tracks TV shows, grabs new episodes automatically via Prowlarr + qBittorrent, renames and hardlinks them.",
      autoTr: ["API anahtarı ilk açılıştan önce yazılır", "/data/media/tv kök klasörü ve 'tv' kategorisi eklenir", "Emby kütüphane tarama bildirimi otomatik bağlanır"],
      autoEn: ["API key pre-seeded before first boot", "Adds /data/media/tv root folder and 'tv' qBittorrent category", "Wires Emby rescan notification on download/upgrade/delete"],
    },
    {
      id: "radarr", mapNode: "radarr", cat: "arr", icon: "film",
      name: "Radarr", port: 7878, image: "lscr.io/linuxserver/radarr:7.1.2",
      tr: "Filmleri takip eder; istediğin kalite (HD Bluray + WEB) çıktığında indirir ve daha iyi sürüm gelince yükseltir.",
      en: "Tracks movies, waits for target quality releases (HD Bluray + WEB), upgrades files, and triggers Emby rescans.",
      autoTr: ["API anahtarı ilk açılıştan önce yazılır", "/data/media/movies klasörü ve 'movies' kategorisi eklenir", "Yeniden adlandırma ve Emby taraması açılır"],
      autoEn: ["API key pre-seeded before first boot", "Adds /data/media/movies root folder and 'movies' category", "Enables clean movie renaming and Emby library notifications"],
    },
    {
      id: "lidarr", mapNode: "lidarr", cat: "arr", icon: "music",
      name: "Lidarr", port: 8686, image: "lscr.io/linuxserver/lidarr:3.1.6",
      tr: "Sanatçıları ve albümleri takip eder, müzik kütüphaneni /data/media/music altında otomatik düzenler.",
      en: "Monitors music artists and albums, organizing tracks cleanly under /data/media/music for Emby.",
      autoTr: ["/data/media/music kök klasörü varsayılan profillerle açılır", "qBittorrent 'music' kategorisi bağlanır", "Prowlarr tam senkronizasyon + Emby bildirimi eklenir"],
      autoEn: ["Creates /data/media/music root folder with default profiles", "Wires qBittorrent with 'music' category", "Links Prowlarr full sync and Emby rescan notifications"],
    },
    {
      id: "prowlarr", mapNode: "prowlarr", cat: "arr", icon: "search",
      name: "Prowlarr", port: 9696, image: "lscr.io/linuxserver/prowlarr:3.2.1",
      tr: "Tüm torrent indexer kaynaklarını tek noktadan yönetir ve Sonarr, Radarr ile Lidarr'a anında eşitler.",
      en: "Centralized indexer manager that syncs your search sources automatically to Sonarr, Radarr, and Lidarr.",
      autoTr: ["Sonarr, Radarr ve Lidarr tam senkronizasyonla bağlanır", "FlareSolverr 'flaresolverr' etiketiyle proxy olarak eklenir", "PROWLARR_INDEXERS listesi test edilerek eklenir"],
      autoEn: ["Connects Sonarr, Radarr, and Lidarr with full sync", "Registers FlareSolverr proxy under 'flaresolverr' tag", "Adds and tests indexers listed in PROWLARR_INDEXERS"],
    },
    {
      id: "flaresolverr", mapNode: "flaresolverr", cat: "arr", icon: "shield",
      name: "FlareSolverr", port: null, image: "ghcr.io/flaresolverr/flaresolverr:v3.5.2",
      tr: "Cloudflare koruması bulunan arama sitelerini arka planda başsız tarayıcıyla açarak Prowlarr'a geçirir.",
      en: "Headless browser proxy that solves Cloudflare checks on protected indexer sites for Prowlarr. Internal only.",
      autoTr: ["Dışa port açmaz, yalnızca dahili Docker ağından erişilir", "Prowlarr tüm indexer'ları otomatik bu proxy etiketiyle kullanır"],
      autoEn: ["Internal Docker network only—no exposed host port", "Automatically tagged to every Prowlarr indexer"],
    },
    {
      id: "bazarr", mapNode: "bazarr", cat: "arr", icon: "subtitles",
      name: "Bazarr", port: 6767, image: "lscr.io/linuxserver/bazarr:1.6.3",
      tr: "Sonarr ve Radarr'daki tüm film ve diziler için tercih ettiğin dillerde (varsayılan TR, EN) otomatik altyazı indirir.",
      en: "Companion subtitle manager fetching subtitles in your preferred languages (default tr,en) for movies and TV.",
      autoTr: ["Sonarr ve Radarr API bağlantıları önceden yazılır", "Üyelik gerektirmeyen 7 sağlayıcı (turkcealtyazi, YIFY, Gestdown…) açılır", "SUBTITLE_LANGUAGES dil profili varsayılan atanır"],
      autoEn: ["Pre-wired to Sonarr and Radarr APIs on first boot", "Enables 7 account-free providers (turkcealtyazi, YIFY, Gestdown…)", "Sets SUBTITLE_LANGUAGES as default show & movie profile"],
    },
    {
      id: "qbittorrent", mapNode: "qbittorrent", cat: "arr", icon: "download",
      name: "qBittorrent", port: 8080, image: "lscr.io/linuxserver/qbittorrent:5.3.2",
      tr: "Torrent istemcisi (WebUI :8080, torrent :6881). VPN açıldığında trafiği tamamen Gluetun tünelinden geçer.",
      en: "BitTorrent client (WebUI :8080, P2P :6881). Moves seamlessly inside Gluetun's kill-switch when VPN is enabled.",
      autoTr: ["PBKDF2 şifresi ilk açılıştan önce yazılır", "tv, movies ve music kategorileri /data/torrents altına kurulur", "Ratio 1.0 sınırıyla seed tamamlanınca disk temizlenir"],
      autoEn: ["PBKDF2 password hash pre-written before startup", "Creates tv, movies, and music categories under /data/torrents", "Caps seeding at ratio 1.0 so *arr apps clean up finished jobs"],
    },
    {
      id: "recyclarr", mapNode: "recyclarr", cat: "arr", icon: "sliders",
      name: "Recyclarr", port: null, image: "ghcr.io/recyclarr/recyclarr:9",
      tr: "TRaSH Guides kalite profillerini ve özel skorlarını her sabah 05:00'te Sonarr ve Radarr'da güncel tutar.",
      en: "Syncs TRaSH Guides quality profiles (WEB-1080p, HD Bluray + WEB) into Sonarr and Radarr daily at 05:00.",
      autoTr: ["API gizli anahtarları secrets.yml içine otomatik yazılır", "İlk açılışta tam senkronizasyon çalıştırılır", "config/recyclarr/recyclarr.yml düzenlenebilir"],
      autoEn: ["Auto-generates secrets.yml with Sonarr and Radarr API keys", "Runs initial profile sync during first boot", "Customizable via config/recyclarr/recyclarr.yml"],
    },
    {
      id: "watchdog", mapNode: "watchdog", cat: "upkeep", icon: "activity",
      name: "watchdog", port: null, image: "python:3-alpine (setup/watchdog.py)",
      tr: "Dakikada bir container sağlığını izler, bozulanı yeniden başlatır, disk %10 altına inerse ntfy bildirimi yollar.",
      en: "Monitors containers every 60s, auto-restarts unhealthy apps (max 3/hr), alerts on low disk via ntfy, and feeds Homepage.",
      autoTr: ["Homepage Genel Durum ve Arka Plandakiler kartlarını besler", "Ayarlar panelinin isteklerini doğrular ve homelab-job başlatır"],
      autoEn: ["Serves live overview & background JSON to Homepage", "Validates Settings panel requests and triggers homelab-job"],
    },
    {
      id: "backup", mapNode: "backup", cat: "upkeep", icon: "archive",
      name: "backup", port: null, image: "offen/docker-volume-backup:v2",
      tr: "Her gece 04:00'te veritabanı uygulamalarını kısaca durdurup config/ ve .env arşivini backups/ klasörüne alır.",
      en: "Nightly 04:00 backup that cleanly pauses DB containers, tars config/ and .env to backups/, and prunes old archives.",
      autoTr: ["Önbellek ve geçici loglar hariç tutulur", "BACKUP_KEEP_DAYS (varsayılan 14 gün) rotasyonu", "Sadece hata durumunda ntfy bildirimi gönderir"],
      autoEn: ["Excludes logs, MediaCover, cache, and transcoding-temp", "Rotates archives according to BACKUP_KEEP_DAYS (default 14)", "Notifies via ntfy only on backup failure"],
    },
    {
      id: "watchtower", mapNode: "watchtower", cat: "upkeep", icon: "refresh",
      name: "Watchtower", port: null, image: "nickfedor/watchtower:latest",
      tr: "Her gece 04:30'da yalnızca bu stack'in sabitlenmiş sürümleri için güvenlik yamalı imaj güncellemelerini uygular.",
      en: "Checks daily at 04:30 for same-tag security rebuilds of this stack's containers and removes old images.",
      autoTr: ["Yalnızca arr-stack container'larını günceller", "Sabit sürümü bozmadan güvenlik yamalarını alır"],
      autoEn: ["Scoped strictly to this stack's named containers", "Applies security rebuilds without breaking pinned versions"],
    },
    {
      id: "tailscale", mapNode: "tailscale", cat: "optional", icon: "globe", optional: true,
      name: "Tailscale", port: null, image: "tailscale/tailscale:stable",
      tr: "İsteğe bağlı (TS_AUTHKEY). Modemden port açmadan ev dışından tüm LAN adreslerine ve HTTPS ile Vaultwarden'a bağlan.",
      en: "Optional (TS_AUTHKEY). Advertises your LAN IP over WireGuard so home links and Vaultwarden HTTPS work anywhere.",
      autoTr: ["Sunucu LAN IP'sini otomatik TS_ROUTES olarak duyurur", "setup/tailscale/serve.json ile Vaultwarden'a HTTPS proxy sağlar"],
      autoEn: ["Automatically advertises server LAN IP via TS_ROUTES", "Provides automatic HTTPS proxy for Vaultwarden"],
    },
    {
      id: "gluetun", mapNode: "gluetun", cat: "optional", icon: "shield", optional: true,
      name: "Gluetun VPN", port: null, image: "qmcgaw/gluetun:v3 (docker-compose.vpn.yml)",
      tr: "İsteğe bağlı (VPN_PROVIDER + key). Yalnızca qBittorrent trafiğini WireGuard VPN tünelinden geçirir; VPN koparsa trafik durur.",
      en: "Optional (VPN_PROVIDER + key). Routes only qBittorrent through WireGuard with a strict kill-switch.",
      autoTr: ["docker-compose.vpn.yml ile otomatik devreye girer", "Diğer uygulamalar http://qbittorrent adını kullanmaya devam eder"],
      autoEn: ["Enabled automatically via docker-compose.vpn.yml overlay", "Keeps http://qbittorrent alias seamless for all *arr apps"],
    },
    {
      id: "immich", mapNode: "immich", cat: "optional", icon: "camera", optional: true,
      name: "Immich", port: 2283, image: "ghcr.io/immich-app/immich-server:v4.0.1",
      tr: "İsteğe bağlı (ENABLE_IMMICH=true). Telefon fotoğraflarını yapay zekâ aramasıyla ev sunucuna yedekler (Google Fotoğraflar alternatifi).",
      en: "Optional (ENABLE_IMMICH=true). High-performance self-hosted photo & video backup with ML search.",
      autoTr: ["<STACK_USER>@homelab.local yönetici hesabını otomatik açar", "Fotoğraflar data/photos altında, Postgres + Valkey ayrı volume'larda tutulur"],
      autoEn: ["Auto-creates <STACK_USER>@homelab.local admin account", "Stores photos in data/photos with dedicated Postgres & Valkey"],
    },
    {
      id: "vaultwarden", mapNode: "vaultwarden", cat: "optional", icon: "lock", optional: true,
      name: "Vaultwarden", port: 8222, image: "vaultwarden/server:1.38.0",
      tr: "İsteğe bağlı (ENABLE_VAULTWARDEN=true). Bitwarden uyumlu kişisel şifre kasası; Tailscale HTTPS üzerinden erişilir.",
      en: "Optional (ENABLE_VAULTWARDEN=true). Lightweight Bitwarden-compatible password vault served over Tailscale HTTPS.",
      autoTr: ["Yalnızca 127.0.0.1:8222 üzerinde dinler; diğer cihazlar Tailscale HTTPS kullanır", "Gece 04:00 config yedeğine dahildir"],
      autoEn: ["Binds strictly to 127.0.0.1:8222; remote access via Tailscale HTTPS", "Included in nightly 04:00 config backups"],
    },
  ];

  // Extra non-container nodes on the SVG map (devices, folders, internet, bootstrap)
  const EXTRA_NODES = {
    "home-devices": {
      name: "Evdeki Cihazlar", nameEn: "Home Devices", badge: "LAN", badgeEn: "LAN",
      tr: "Ev Wi-Fi veya ethernet ağına bağlı TV, telefon, tablet ve bilgisayarlar. TV'de Emby uygulaması, tarayıcıda Homepage kullanılır.",
      en: "TVs, phones, tablets, and laptops on your home network. Use the Emby app on TVs/phones or open Homepage in any browser.",
      autoTr: ["Homepage ev ağındaki herkes için tek giriş noktasıdır", "AUTO_LOGIN=true iken ev ağından şifresiz açılır"],
      autoEn: ["Homepage is the single bookmark for everyone at home", "With AUTO_LOGIN=true, tiles open straight in on LAN"],
    },
    router: {
      name: "Modem / Yerel Ağ", nameEn: "Router / Home LAN", badge: "DHCP", badgeEn: "DHCP",
      tr: "Cihazlar ve sunucu arasındaki yerel ağ yönlendiricisi. Modemde hiçbir port yönlendirmesi açılmaz; sunucu için statik DHCP önerilir.",
      en: "Your home router connecting devices to the server. Zero router port-forwarding needed; static DHCP lease is recommended.",
      autoTr: ["install.sh/.ps1 sunucunun LAN IP'sini otomatik algılar", "Windows'ta yalnızca yerel alt ağ için güvenlik duvarı kuralı eklenir"],
      autoEn: ["Installer auto-detects server LAN IP into HOMELAB_HOST", "Windows installer adds a LocalSubnet-only firewall rule"],
    },
    "away-phone": {
      name: "Ev Dışından Erişim", nameEn: "Away From Home", badge: "Tailscale", badgeEn: "Tailscale", optional: true,
      tr: "Mobil verideyken veya seyahatteyken telefonundaki Tailscale uygulaması sunucuya doğrudan şifreli WireGuard tüneli kurar.",
      en: "When on cellular or traveling, the Tailscale app opens an encrypted WireGuard tunnel directly to your home server.",
      autoTr: ["Evdeki http://SUNUCU-IP:port adresleri dışarıda da çalışır", "Vaultwarden için otomatik HTTPS sertifikası sunulur"],
      autoEn: ["Same http://SERVER-IP:port bookmarks work away from home", "Automatic HTTPS certificates for Vaultwarden"],
    },
    media: {
      name: "data/media/", nameEn: "data/media/", badge: "Storage", badgeEn: "Storage",
      tr: "Emby'nin okuduğu temiz adlandırılmış medya kütüphanesi (movies/, tv/, music/). /data/torrents ile aynı disk üzerinde olduğu için hardlink kullanır.",
      en: "Clean, renamed library read by Emby (movies/, tv/, music/). Shares the /data mount with torrents for zero-copy hardlinks.",
      autoTr: ["arr-seed klasörleri ve PUID/PGID izinlerini hazırlar", "check.py gerçek hardlink testiyle 0 ekstra alan kullanımını doğrular"],
      autoEn: ["arr-seed creates folders with proper PUID/PGID ownership", "check.py verifies hardlinks work across torrents and media"],
    },
    torrents: {
      name: "data/torrents/", nameEn: "data/torrents/", badge: "Storage", badgeEn: "Storage",
      tr: "qBittorrent'in tv, movies ve music kategorileri altında indirdiği aktif dosyalar. İndirme bitince *arr dosyayı data/media/ içine hardlink'ler.",
      en: "Active downloads saved by qBittorrent under tv, movies, and music. Completed files are hardlinked into data/media/.",
      autoTr: ["Paylaşım oranı (ratio) 1.0'a ulaşınca seed durdurulur", "Tek DATA_ROOT diskinde kaldıkça iki kat yer harcamaz"],
      autoEn: ["Seeding stops at ratio 1.0 so *arr apps clean up finished tasks", "Zero double storage as long as DATA_ROOT stays on one disk"],
    },
    config: {
      name: "config/ + .env", nameEn: "config/ + .env", badge: "Storage", badgeEn: "Storage",
      tr: "Tüm uygulamaların veritabanları, API anahtarları ve .env ayar dosyan. Her gece 04:00'te arşivlenir; git deposuna eklenmez.",
      en: "Every app's database, API keys, and your .env settings file. Archived nightly at 04:00 and git-ignored.",
      autoTr: ["arr-seed ilk çalıştırmada config.xml ve giriş dosyalarını önceden yazar", "restore komutu mevcut config'i silmeden .before-restore klasörüne alır"],
      autoEn: ["arr-seed pre-populates config.xml and login files on boot", "restore moves current config aside safely before extracting"],
    },
    backups: {
      name: "backups/", nameEn: "backups/", badge: "04:00", badgeEn: "04:00",
      tr: "offen/docker-volume-backup tarafından her gece 04:00'te oluşturulan homelab-*.tar.gz arşivleri. Başka bir diske yönlendirmen önerilir.",
      en: "Nightly homelab-*.tar.gz archives created at 04:00. Point BACKUP_DIR to a separate disk so a drive failure keeps your backup safe.",
      autoTr: ["Varsayılan olarak son 14 gün saklanır (BACKUP_KEEP_DAYS)", "Şifreleri içerdiği için özel tutulmalıdır"],
      autoEn: ["Keeps 14 days by default (BACKUP_KEEP_DAYS)", "Contains .env passwords—keep backup location private"],
    },
    bootstrap: {
      name: "arr-seed & arr-setup", nameEn: "arr-seed & arr-setup", badge: "One-shot", badgeEn: "One-shot",
      tr: "setup/bootstrap.py script'ini çalıştıran iki geçici container. İlkinde ayar dosyaları yazılır, ikincisinde API'ler birbirine bağlanır ve bitince kendilerini silerler.",
      en: "Two ephemeral containers running setup/bootstrap.py: arr-seed writes configs pre-boot, arr-setup wires APIs, then both self-delete.",
      autoTr: ["Tamamen idempotent: tekrar çalıştırmak güvenlidir", "Hata olursa arr-setup silinmez; docker logs arr-setup ile incelenir"],
      autoEn: ["Idempotent: safe to re-run at any time", "On failure arr-setup stays around for docker logs arr-setup"],
    },
    "net-indexers": {
      name: "Arama Siteleri (Indexers)", nameEn: "Indexer Sites", badge: "Internet", badgeEn: "Internet",
      tr: "Prowlarr'ın sürüm aradığı YTS, EZTV, 1337x, Nyaa gibi torrent arama kaynakları. Cloudflare korumalı olanlar FlareSolverr üzerinden açılır.",
      en: "Public or private release indexers searched by Prowlarr (YTS, EZTV, 1337x, Nyaa…). Cloudflare-gated sites route via FlareSolverr.",
      autoTr: ["PROWLARR_INDEXERS değişkeniyle başlangıç listesi özelleştirilebilir"],
      autoEn: ["Customize initial indexers via PROWLARR_INDEXERS in .env or Panel"],
    },
    "net-torrent": {
      name: "Torrent Ağı (Swarm)", nameEn: "Torrent Swarm", badge: "P2P", badgeEn: "P2P",
      tr: "qBittorrent'in dosyaları indirdiği eşler arası (P2P) ağ. Gluetun VPN açıldığında tüm P2P trafiği WireGuard tünelinden geçer.",
      en: "Peer-to-peer network used by qBittorrent. Enable Gluetun VPN to force all torrent traffic through a WireGuard kill-switch.",
      autoTr: ["Haritanın üstündeki Gluetun VPN anahtarını açarak rotanın değiştiğini gör!"],
      autoEn: ["Toggle Gluetun VPN above the map to watch torrent routing switch!"],
    },
    "net-subs": {
      name: "Altyazı Sağlayıcıları", nameEn: "Subtitle Providers", badge: "Internet", badgeEn: "Internet",
      tr: "Bazarr'ın üyelik gerektirmeden sorguladığı 7 altyazı kaynağı: Embedded, turkcealtyazi.org, YIFY Subtitles, SubtitleCat, Subf2m, Gestdown, TVsubtitles.",
      en: "7 account-free subtitle providers pre-enabled in Bazarr: Embedded, turkcealtyazi.org, YIFY, SubtitleCat, Subf2m, Gestdown, TVsubtitles.",
      autoTr: ["Varsayılan öncelik: Türkçe, ardından İngilizce (SUBTITLE_LANGUAGES=tr,en)"],
      autoEn: ["Default priority: Turkish then English (SUBTITLE_LANGUAGES=tr,en)"],
    },
    "net-ntfy": {
      name: "ntfy.sh Bildirimleri", nameEn: "ntfy.sh Push Alerts", badge: "Push", badgeEn: "Push",
      tr: "watchdog, backup ve Watchtower olaylarını telefonuna anında bildirim olarak gönderen açık kaynak bildirim sunucusu.",
      en: "Open-source push notification service delivering watchdog restarts, low-disk alerts, and update reports straight to your phone.",
      autoTr: ["Kurulum tahmin edilmesi zor rastgele bir konu adı üretir", "İstenmezse NTFY_TOPIC=off ile kapatılır"],
      autoEn: ["Installer generates a hard-to-guess random topic name", "Set NTFY_TOPIC=off to silence notifications"],
    },
    "net-registries": {
      name: "GHCR & TRaSH Guides", nameEn: "GHCR & TRaSH Guides", badge: "Upstream", badgeEn: "Upstream",
      tr: "Watchtower'ın güvenlik yamalarını çektiği container kayıtları (lscr.io, ghcr.io) ve Recyclarr'ın her sabah eşitlediği TRaSH kalite kuralları.",
      en: "Container registries (lscr.io, ghcr.io) checked by Watchtower for security rebuilds, plus TRaSH Guides synced daily by Recyclarr.",
      autoTr: ["Sabitlenmiş uygulama sürümleri update komutuyla senin kontrolünde güncellenir"],
      autoEn: ["Pinned app versions stay under your control via the update command"],
    },
  };

  // ---------------------------------------------------------------------------
  // 3. SVG I18N TEXT DICTIONARY
  // ---------------------------------------------------------------------------
  const SVG_I18N = {
    tr: {
      map_server: "SUNUCU · DOCKER COMPOSE STACK",
      map_pipeline: "OTOMASYON & DEPOLAMA AKIŞI",
      map_upkeep: "ARKA PLAN BAKIM & OTOMATİK KURULUM",
      map_internet: "İNTERNET",
      map_internet_sub: "DIŞ BAĞLANTILAR",
      n_home_title: "Evdeki Cihazlar",
      n_home_l1: "TV: Emby uygulaması",
      n_home_l2: "Telefon & PC: Tarayıcı + Emby",
      n_home_l3: "Aynı ev Wi-Fi / LAN ağı",
      n_router_title: "Modem / Yerel Ağ",
      n_router_l1: "Statik DHCP önerilir",
      n_router_l2: "Dışarıya port açılmaz",
      n_away_title: "Ev Dışındayken (Tailscale)",
      n_away_l1: "Şifreli WireGuard mesh tüneli",
      n_away_l2: "Evdeki LAN adresleri aynen çalışır",
      n_away_l3: "Modemde port yönlendirme gerektirmez",
      n_emby_sub: "Medya oynatıcı",
      n_homepage_sub: "Ana panel & takvim",
      n_seerr_sub: "Film / dizi iste",
      n_panel_name: "Ayarlar",
      n_ts_sub: "Uzak tünel",
      n_media_l1: "Temiz isimlendirme",
      n_media_l2: "Hardlink: 0 ekstra disk",
      n_media_l3: "Emby kütüphanesi",
      n_media_l4: "otomatik taranır",
      n_torrents_sub: "tv · movies · music",
      n_prowlarr_sub: "Merkezi indexer arama",
      n_flare_sub: "Cloudflare çözücü proxy",
      n_qbit_sub: "Torrent istemcisi (BT :6881)",
      n_gluetun_sub: "Kill-switch torrent tüneli",
      n_bazarr_sub: "Otomatik TR/EN altyazı",
      n_recyclarr_sub: "TRaSH kalite",
      n_watchdog_sub: "Arıza & disk",
      n_backup_sub: "Gece arşivi",
      n_wt_sub: "Güvenlik yaması",
      n_boot_sub: "API bağlayıcı",
      n_config_sub: "Ayarlar & veritabanı",
      n_backups_sub: "Son 14 gün (.tar.gz)",
      n_immich_sub: "Fotoğraf (data/photos)",
      n_vw_sub: "Şifre kasası (HTTPS)",
      n_idx_title: "Arama Siteleri",
      n_swarm_title: "Torrent Ağı",
      n_swarm_sub: "P2P indirme (isteğe VPN)",
      n_subs_title: "Altyazı Siteleri",
      n_ntfy_sub: "Telefon bildirimleri",
      n_reg_sub: "İmaj & kalite profilleri",
    },
    en: {
      map_server: "SERVER · DOCKER COMPOSE STACK",
      map_pipeline: "AUTOMATION & STORAGE PIPELINE",
      map_upkeep: "BACKGROUND UPKEEP & AUTO-SETUP",
      map_internet: "INTERNET",
      map_internet_sub: "EXTERNAL SERVICES",
      n_home_title: "Home Devices",
      n_home_l1: "TV: Emby app",
      n_home_l2: "Phone & PC: Browser + Emby",
      n_home_l3: "Same home Wi-Fi / LAN",
      n_router_title: "Router / Home LAN",
      n_router_l1: "Static DHCP recommended",
      n_router_l2: "No router ports opened",
      n_away_title: "Away From Home (Tailscale)",
      n_away_l1: "Encrypted WireGuard mesh tunnel",
      n_away_l2: "Same LAN links work anywhere",
      n_away_l3: "Zero router port-forwarding",
      n_emby_sub: "Media server",
      n_homepage_sub: "Dashboard & calendar",
      n_seerr_sub: "Request media",
      n_panel_name: "Settings",
      n_ts_sub: "Remote tunnel",
      n_media_l1: "Clean file naming",
      n_media_l2: "Hardlink: 0 extra disk",
      n_media_l3: "Emby library",
      n_media_l4: "rescans automatically",
      n_torrents_sub: "tv · movies · music",
      n_prowlarr_sub: "Central indexer search",
      n_flare_sub: "Cloudflare solver proxy",
      n_qbit_sub: "Torrent client (BT :6881)",
      n_gluetun_sub: "Kill-switch VPN tunnel",
      n_bazarr_sub: "Auto TR/EN subtitles",
      n_recyclarr_sub: "TRaSH profiles",
      n_watchdog_sub: "Health & disk",
      n_backup_sub: "Nightly archive",
      n_wt_sub: "Security patch",
      n_boot_sub: "API auto-wiring",
      n_config_sub: "App settings & DBs",
      n_backups_sub: "Last 14d (.tar.gz)",
      n_immich_sub: "Photos (data/photos)",
      n_vw_sub: "Password vault (HTTPS)",
      n_idx_title: "Indexer Sites",
      n_swarm_title: "Torrent Swarm",
      n_swarm_sub: "P2P download (optional VPN)",
      n_subs_title: "Subtitle Sites",
      n_ntfy_sub: "Phone push alerts",
      n_reg_sub: "Images & quality profiles",
    },
  };

  // ---------------------------------------------------------------------------
  // 4. STATE & LANGUAGE MANAGEMENT
  // ---------------------------------------------------------------------------
  const state = {
    lang: document.documentElement.dataset.lang === "en" ? "en" : "tr",
    ip: "",
    scenario: "request",
    stepIdx: 0,
    playing: !reducedMotion.matches,
    inView: true,
    selectedNode: "seerr",
    activeCat: "all",
    vpn: false,
    tailscale: true,
    extras: false,
  };

  try {
    state.ip = localStorage.getItem("homelab-ip") || "";
  } catch {}

  function t(tr, en) {
    return state.lang === "tr" ? tr : en;
  }

  function cleanHost(v) {
    return (v || "").trim().replace(/^https?:\/\//i, "").replace(/[:/].*$/, "");
  }

  function validHost(v) {
    return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(v);
  }

  function displayHost() {
    const c = cleanHost(state.ip);
    return validHost(c) ? c : t("SUNUCU-IP", "SERVER-IP");
  }

  function linkHost() {
    const c = cleanHost(state.ip);
    return validHost(c) ? c : "localhost";
  }

  // ---------------------------------------------------------------------------
  // 5. SIMULATION SCENARIOS (Dynamic VPN-aware routing!)
  // ---------------------------------------------------------------------------
  function getScenarios() {
    const vpnOn = state.vpn;
    return {
      request: [
        {
          shortTr: "Seerr İsteği", shortEn: "Seerr Request",
          tr: "Evdeki telefon veya bilgisayardan Seerr (:5055) açılır ve istenen film veya dizi talep edilir.",
          en: "From any home device, open Seerr (:5055) and click Request on a movie or TV show.",
          nodes: ["home-devices", "router", "seerr", "radarr", "sonarr"],
          edges: ["e-wifi", "e-lan", "e-lan-seerr", "e-seerr-arr"],
          tone: "amber",
          focus: "seerr",
        },
        {
          shortTr: "Prowlarr Arama", shortEn: "Prowlarr Search",
          tr: "Radarr/Sonarr, Prowlarr üzerinden indexer sitelerinde arama yapar; Cloudflare engeli varsa FlareSolverr çözer.",
          en: "Radarr/Sonarr queries Prowlarr across indexers; FlareSolverr bypasses any Cloudflare challenges.",
          nodes: ["radarr", "sonarr", "prowlarr", "flaresolverr", "net-indexers"],
          edges: ["e-arr-prowlarr", "e-prowlarr-flare", "e-prowlarr-net", "e-flare-net"],
          tone: "sky",
          focus: "prowlarr",
        },
        {
          shortTr: vpnOn ? "VPN İndirme" : "qBittorrent", shortEn: vpnOn ? "VPN Download" : "qBittorrent",
          tr: vpnOn
            ? "En iyi sürüm qBittorrent'e gönderilir. Gluetun VPN açık: tüm torrent trafiği WireGuard kill-switch tünelinden geçer!"
            : "En iyi sürüm qBittorrent'e gönderilir ve 'movies'/'tv' kategorisiyle torrent ağından indirme başlar. (Gluetun VPN'i yukarıdan dene!)",
          en: vpnOn
            ? "The best release goes to qBittorrent. Gluetun VPN is ON: all torrent traffic flows strictly through the WireGuard kill-switch!"
            : "The best release is sent to qBittorrent under 'movies'/'tv' and downloads from the swarm. (Try toggling Gluetun VPN above!)",
          nodes: vpnOn
            ? ["radarr", "qbittorrent", "gluetun", "net-torrent"]
            : ["radarr", "qbittorrent", "net-torrent"],
          edges: vpnOn
            ? ["e-arr-qbit", "e-qbit-gluetun", "e-gluetun-net-vpn"]
            : ["e-arr-qbit", "e-qbit-net-direct"],
          tone: vpnOn ? "teal" : "amber",
          focus: vpnOn ? "gluetun" : "qbittorrent",
        },
        {
          shortTr: "data/torrents", shortEn: "data/torrents",
          tr: "qBittorrent dosyayı /data/torrents altına indirir; paylaşım oranı 1.0'a ulaşınca seed otomatik durur.",
          en: "qBittorrent saves the download inside /data/torrents; seeding stops automatically at ratio 1.0.",
          nodes: ["qbittorrent", "torrents"],
          edges: ["e-qbit-torrents"],
          tone: "amber",
          focus: "torrents",
        },
        {
          shortTr: "Anlık Hardlink", shortEn: "Instant Hardlink",
          tr: "İndirme bitince Radarr/Sonarr dosyayı temiz isimle data/media içine hardlink'ler — diskte ikinci kopya oluşmaz!",
          en: "Once complete, Radarr/Sonarr hardlinks the file cleanly into data/media — instant import with zero duplicate disk usage!",
          nodes: ["torrents", "media", "radarr"],
          edges: ["e-hardlink"],
          tone: "emerald",
          focus: "media",
        },
        {
          shortTr: "Bazarr Altyazı", shortEn: "Bazarr Subtitles",
          tr: "Bazarr yeni eklenen medyayı fark eder, turkcealtyazi.org ve diğer sağlayıcılardan Türkçe/İngilizce altyazıyı indirir.",
          en: "Bazarr spots the new file and downloads Turkish/English subtitles from 7 account-free providers directly into data/media.",
          nodes: ["bazarr", "net-subs", "media"],
          edges: ["e-bazarr-net", "e-bazarr-media"],
          tone: "sky",
          focus: "bazarr",
        },
        {
          shortTr: "Emby'de İzle", shortEn: "Stream on Emby",
          tr: "Emby kütüphaneyi anında tarar; film afişi ve altyazısıyla TV, telefon ve tarayıcıda izlemeye hazır hale gelir!",
          en: "Emby rescans the library immediately; the movie appears with artwork and subtitles ready to stream on TV, phone, or browser!",
          nodes: ["media", "emby", "router", "home-devices"],
          edges: ["e-media-emby", "e-emby-lan", "e-wifi"],
          tone: "emerald",
          focus: "emby",
        },
      ],
      boot: [
        {
          shortTr: "arr-seed", shortEn: "arr-seed",
          tr: "Uygulamalar başlamadan önce arr-seed çalışır: API anahtarlarını, qBittorrent şifre hash'ini ve klasör izinlerini config/ içine yazar.",
          en: "Before any app starts, arr-seed pre-writes API keys, qBittorrent PBKDF2 password, and folder permissions into config/.",
          nodes: ["bootstrap", "config", "media", "torrents"],
          edges: ["e-boot-config"],
          tone: "amber",
          focus: "bootstrap",
        },
        {
          shortTr: "API Bağlantıları", shortEn: "API Wiring",
          tr: "Servisler açıldıktan sonra arr-setup sırayla API'lere bağlanır: qBittorrent, *arr uygulamaları, Bazarr, Emby, Recyclarr ve Seerr birbirine bağlanır.",
          en: "Once services boot, arr-setup wires them over APIs: qBittorrent, *arr apps, Bazarr, Emby, Recyclarr, and Seerr.",
          nodes: ["bootstrap", "qbittorrent", "sonarr", "radarr", "lidarr", "bazarr", "emby", "seerr"],
          edges: ["e-seerr-arr", "e-arr-qbit", "e-arr-prowlarr"],
          tone: "sky",
          focus: "bootstrap",
        },
        {
          shortTr: "Prowlarr + Panel", shortEn: "Prowlarr + UI",
          tr: "Prowlarr'a FlareSolverr proxy'si ve indexer'lar eklenir; Homepage v2 kartları ve Ayarlar paneli hazır hale gelir.",
          en: "Prowlarr registers FlareSolverr and indexers; Homepage v2 builds live tiles and the Settings panel comes online.",
          nodes: ["prowlarr", "flaresolverr", "homepage", "panel", "net-indexers"],
          edges: ["e-prowlarr-flare", "e-prowlarr-net", "e-panel-watchdog"],
          tone: "amber",
          focus: "homepage",
        },
        {
          shortTr: "Test & Temizlik", shortEn: "Verify & Clean",
          tr: "check.py tüm bağlantıları ve hardlink'leri doğrular; her şey başarılıysa arr-seed ve arr-setup kendilerini Docker'dan siler.",
          en: "check.py verifies every connection and hardlink; if all steps pass, arr-seed and arr-setup remove their own containers.",
          nodes: ["bootstrap", "watchdog", "torrents", "media"],
          edges: ["e-hardlink", "e-watchdog-ntfy"],
          tone: "emerald",
          focus: "watchdog",
        },
      ],
      nightly: [
        {
          shortTr: "*/1m Watchdog", shortEn: "*/1m Watchdog",
          tr: "watchdog her 60 saniyede container sağlığını ve boş diski kontrol eder; sorun olursa yeniden başlatır ve ntfy.sh ile telefonuna haber verir.",
          en: "Every 60s watchdog checks container health and disk space, restarting broken apps and alerting your phone via ntfy.sh.",
          nodes: ["watchdog", "homepage", "panel", "net-ntfy"],
          edges: ["e-panel-watchdog", "e-watchdog-ntfy"],
          tone: "emerald",
          focus: "watchdog",
        },
        {
          shortTr: "04:00 Yedek", shortEn: "04:00 Backup",
          tr: "Gece 04:00'te backup veritabanı container'larını kısaca durdurup config/ ve .env arşivini backups/ klasörüne alır (14 gün rotasyon).",
          en: "At 04:00, backup briefly pauses DB containers, archives config/ and .env into backups/, and prunes files older than 14 days.",
          nodes: ["backup", "config", "backups"],
          edges: ["e-config-backup", "e-backup-dir"],
          tone: "amber",
          focus: "backup",
        },
        {
          shortTr: "04:30 Yamalar", shortEn: "04:30 Patches",
          tr: "04:30'da Watchtower yalnızca bu stack'in kurulu sürümleri için güvenlik yamalı imaj güncellemelerini çeker ve eski imajları temizler.",
          en: "At 04:30, Watchtower pulls same-version security rebuilds only for this stack's containers and cleans up unused images.",
          nodes: ["watchtower", "net-registries"],
          edges: ["e-watchtower-reg"],
          tone: "sky",
          focus: "watchtower",
        },
        {
          shortTr: "05:00 Kalite", shortEn: "05:00 Quality",
          tr: "05:00'te Recyclarr, TRaSH Guides kalite profillerini Sonarr ve Radarr'a senkronize eder.",
          en: "At 05:00, Recyclarr refreshes TRaSH Guides quality profiles and custom formats inside Sonarr and Radarr.",
          nodes: ["recyclarr", "sonarr", "radarr", "net-registries"],
          edges: ["e-recyclarr-arr"],
          tone: "amber",
          focus: "recyclarr",
        },
      ],
      remote: [
        {
          shortTr: "Tailscale Tünel", shortEn: "Tailscale Tunnel",
          tr: "Ev dışındaki telefon Tailscale WireGuard tüneliyle sunucuya bağlanır; modemden port açmadan evdeki LAN adresleri aynen çalışır.",
          en: "Your phone away from home connects over Tailscale's WireGuard mesh; your home LAN links work with zero open router ports.",
          nodes: ["away-phone", "tailscale", "homepage", "emby", "seerr"],
          edges: ["e-ts-in"],
          tone: "teal",
          focus: "tailscale",
        },
        {
          shortTr: "Vaultwarden HTTPS", shortEn: "Vaultwarden HTTPS",
          tr: "Tailscale Serve otomatik HTTPS sertifikasıyla Vaultwarden şifre kasasına (:8222) güvenli erişim sağlar; Immich fotoğraf yedekleri de akar.",
          en: "Tailscale Serve terminates automatic HTTPS in front of Vaultwarden (:8222), while Immich handles mobile photo backups.",
          nodes: ["away-phone", "tailscale", "vaultwarden", "immich"],
          edges: ["e-ts-in", "e-ts-vw"],
          tone: "teal",
          focus: "vaultwarden",
        },
        {
          shortTr: "Gluetun Kill-Switch", shortEn: "Gluetun Kill-Switch",
          tr: "Gluetun VPN yalnızca qBittorrent'i WireGuard tünelinde izole eder. Emby ve diğerleri tam hızda kalır; VPN koparsa torrent trafiği kesilir.",
          en: "Gluetun isolates only qBittorrent inside WireGuard. Emby stays at full LAN speed, and if VPN drops, torrent traffic halts immediately.",
          nodes: ["qbittorrent", "gluetun", "net-torrent"],
          edges: ["e-qbit-gluetun", "e-gluetun-net-vpn"],
          tone: "teal",
          focus: "gluetun",
        },
      ],
    };
  }

  // ---------------------------------------------------------------------------
  // 6. SVG MAP RENDERING & LIVE PACKET ANIMATION LOOP
  // ---------------------------------------------------------------------------
  const svg = $("#arch-svg");
  const packetLayer = $("#svg-packets");
  const inspectorEl = $("#map-inspector");
  const stepTrackEl = $("#step-track");
  const timelineTagEl = $("#timeline-tag");
  const timelineTextEl = $("#timeline-text");
  const btnPlay = $("#btn-play");
  const btnPrev = $("#btn-prev");
  const btnNext = $("#btn-next");
  const optVpn = $("#opt-vpn");
  const optTailscale = $("#opt-tailscale");
  const optExtras = $("#opt-extras");

  let activePacketEdges = [];
  let packetCircles = [];
  let rafId = null;
  let stepTimer = null;
  let animStart = performance.now();

  function toneColor(tone) {
    return tone === "teal" ? "var(--teal)"
      : tone === "emerald" ? "var(--emerald)"
      : tone === "sky" ? "var(--sky)"
      : "var(--amber)";
  }

  function toneMarker(tone) {
    return tone === "teal" ? "url(#arr-teal)"
      : tone === "emerald" ? "url(#arr-emerald)"
      : tone === "sky" ? "url(#arr-sky)"
      : "url(#arr-amber)";
  }

  function updateOptionalVisuals() {
    $("#chip-vpn")?.classList.toggle("is-on", state.vpn);
    $("#chip-tailscale")?.classList.toggle("is-on", state.tailscale);
    $("#chip-extras")?.classList.toggle("is-on", state.extras);

    $$('[data-opt-group="vpn"]', svg).forEach((n) => n.classList.toggle("is-off", !state.vpn));
    $$('[data-opt-group="tailscale"]', svg).forEach((n) => n.classList.toggle("is-off", !state.tailscale));
    $$('[data-opt-group="extras"]', svg).forEach((n) => n.classList.toggle("is-off", !state.extras));

    // Toggle direct vs VPN edges visibility subtly
    $("#e-qbit-net-direct")?.classList.toggle("is-hidden", state.vpn);
    $("#e-qbit-gluetun")?.classList.toggle("is-hidden", !state.vpn);
    $("#e-gluetun-net-vpn")?.classList.toggle("is-hidden", !state.vpn);
    $("#e-ts-in")?.classList.toggle("is-hidden", !state.tailscale);
    $("#e-ts-vw")?.classList.toggle("is-hidden", !(state.tailscale && state.extras));

    const swarmMeta = $("#svg-swarm-meta");
    if (swarmMeta) {
      swarmMeta.textContent = state.vpn
        ? t("WireGuard VPN tüneli aktif", "WireGuard VPN tunnel active")
        : t("P2P indirme (isteğe VPN)", "P2P download (optional VPN)");
    }
  }

  function renderSvgLanguage() {
    const dict = SVG_I18N[state.lang];
    $$("[data-i18n]", svg).forEach((el) => {
      const key = el.dataset.i18n;
      if (dict[key]) el.textContent = dict[key];
    });
    const lanLabel = $("#svg-lan-label");
    if (lanLabel) lanLabel.textContent = `http://${displayHost()}:port`;
    updateOptionalVisuals();
  }

  function clearPackets() {
    if (packetLayer) packetLayer.replaceChildren();
    packetCircles = [];
    activePacketEdges = [];
  }

  function buildPackets(edgeIds, tone) {
    clearPackets();
    if (!packetLayer) return;
    const ns = "http://www.w3.org/2000/svg";
    const fill = toneColor(tone);
    edgeIds.forEach((id) => {
      const path = document.getElementById(id);
      if (!path) return;
      const len = path.getTotalLength();
      if (!len) return;
      const count = len > 240 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const c = document.createElementNS(ns, "circle");
        c.setAttribute("r", "4.2");
        c.setAttribute("fill", fill);
        c.setAttribute("stroke", "var(--bg-elevated)");
        c.setAttribute("stroke-width", "1.5");
        c.classList.add("packet");
        packetLayer.appendChild(c);
        packetCircles.push({ el: c, path, len, offset: i / count });
      }
      activePacketEdges.push(path);
    });
    positionPackets(0);
  }

  function positionPackets(elapsedMs) {
    const speed = 150; // px per second
    for (const p of packetCircles) {
      const progress = ((elapsedMs / 1000) * (speed / Math.max(p.len, 90)) + p.offset) % 1;
      const pt = p.path.getPointAtLength(progress * p.len);
      p.el.setAttribute("cx", pt.x.toFixed(1));
      p.el.setAttribute("cy", pt.y.toFixed(1));
    }
  }

  function tickPackets(now) {
    if (!state.playing || !state.inView || reducedMotion.matches) {
      rafId = null;
      return;
    }
    positionPackets(now - animStart);
    rafId = requestAnimationFrame(tickPackets);
  }

  function syncLoop() {
    clearInterval(stepTimer);
    stepTimer = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (btnPlay) {
      btnPlay.textContent = state.playing
        ? t("Duraklat", "Pause")
        : t("Oynat", "Play");
    }

    if (state.playing && state.inView) {
      if (!reducedMotion.matches) {
        animStart = performance.now();
        rafId = requestAnimationFrame(tickPackets);
      }
      stepTimer = setInterval(() => {
        const steps = getScenarios()[state.scenario];
        state.stepIdx = (state.stepIdx + 1) % steps.length;
        renderStep();
      }, 4200);
    }
  }

  function renderStep() {
    const steps = getScenarios()[state.scenario];
    if (state.stepIdx >= steps.length) state.stepIdx = 0;
    const step = steps[state.stepIdx];

    // Reset nodes & edges
    $$(".node", svg).forEach((n) => {
      n.classList.remove("is-active", "is-active-teal", "is-active-emerald", "is-selected");
      if (n.dataset.node === state.selectedNode) n.classList.add("is-selected");
    });

    $$(".edge", svg).forEach((e) => {
      e.classList.remove("is-active", "is-active-sky", "is-active-emerald", "is-active-teal", "is-flowing");
      e.setAttribute("marker-end", "url(#arr-muted)");
      if (e.id === "e-wifi") e.setAttribute("marker-start", "url(#arr-muted)");
    });

    const nodeClass = step.tone === "teal" ? "is-active-teal"
      : step.tone === "emerald" ? "is-active-emerald" : "is-active";
    const edgeClass = step.tone === "teal" ? "is-active-teal"
      : step.tone === "emerald" ? "is-active-emerald"
      : step.tone === "sky" ? "is-active-sky" : "is-active";

    step.nodes.forEach((id) => {
      $(`[data-node="${id}"]`, svg)?.classList.add(nodeClass);
    });

    const marker = toneMarker(step.tone);
    step.edges.forEach((id) => {
      const edge = document.getElementById(id);
      if (!edge) return;
      edge.classList.add(edgeClass);
      if (state.playing) edge.classList.add("is-flowing");
      edge.setAttribute("marker-end", marker);
      if (id === "e-wifi") edge.setAttribute("marker-start", marker);
    });

    buildPackets(step.edges, step.tone);

    // Narration & step buttons
    if (timelineTagEl) timelineTagEl.textContent = `${state.stepIdx + 1} / ${steps.length}`;
    if (timelineTextEl) timelineTextEl.textContent = t(step.tr, step.en);

    if (stepTrackEl) {
      stepTrackEl.replaceChildren(...steps.map((s, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "step-dot-btn" + (idx === state.stepIdx ? " is-current" : "");
        b.innerHTML = `<span class="step-dot-num">${idx + 1}</span><span>${t(s.shortTr, s.shortEn)}</span>`;
        b.addEventListener("click", () => {
          state.stepIdx = idx;
          if (s.focus) selectNode(s.focus, false);
          renderStep();
          syncLoop();
        });
        return b;
      }));
    }
  }

  function renderInspector(nodeId) {
    if (!inspectorEl) return;
    const svc = SERVICES.find((s) => s.id === nodeId);
    const extra = EXTRA_NODES[nodeId];
    const item = svc || extra;
    if (!item) return;

    const title = svc ? svc.name : t(item.name, item.nameEn);
    const desc = t(item.tr, item.en);
    const badgeText = svc
      ? (svc.optional ? t("İsteğe bağlı", "Optional") : svc.port ? `:${svc.port}` : t("Arka plan", "Background"))
      : t(item.badge, item.badgeEn);
    const badgeClass = (svc?.optional || item.optional) ? "inspector-badge opt"
      : (svc && !svc.port) ? "inspector-badge bg" : "inspector-badge";

    const autos = t(item.autoTr, item.autoEn) || [];
    const portHtml = svc?.port
      ? `<div class="inspector-kv-row">
           <dt>${t("Adres", "Address")}</dt>
           <dd><a class="inspector-link" href="http://${linkHost()}:${svc.port}" target="_blank" rel="noreferrer">http://${displayHost()}:${svc.port} ↗</a></dd>
         </div>`
      : "";
    const imageHtml = svc?.image
      ? `<div class="inspector-kv-row">
           <dt>${t("Docker İmajı", "Docker Image")}</dt>
           <dd class="mono">${svc.image}</dd>
         </div>`
      : "";

    inspectorEl.innerHTML = `
      <div class="inspector-head">
        <div class="inspector-title">${title}</div>
        <span class="${badgeClass}">${badgeText}</span>
      </div>
      <p class="inspector-desc">${desc}</p>
      ${(portHtml || imageHtml) ? `<dl class="inspector-kv">${portHtml}${imageHtml}</dl>` : ""}
      <div>
        <div class="eyebrow" style="margin-bottom:8px">${t("Otomatik yapılandırma", "Auto-configured")}</div>
        <ul class="inspector-list">
          ${autos.map((line) => `<li>${line}</li>`).join("")}
        </ul>
      </div>
    `;
  }

  function selectNode(nodeId, updateHighlight = true) {
    state.selectedNode = nodeId;
    if (updateHighlight) {
      $$(".node", svg).forEach((n) => n.classList.toggle("is-selected", n.dataset.node === nodeId));
    }
    renderInspector(nodeId);
  }

  // Bind SVG node clicks & keyboard activation
  if (svg) {
    $$(".node", svg).forEach((node) => {
      const activate = () => selectNode(node.dataset.node);
      node.addEventListener("click", activate);
      node.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  // Bind scenario buttons
  $$("[data-scenario]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sc = btn.dataset.scenario;
      state.scenario = sc;
      state.stepIdx = 0;
      if (sc === "remote") {
        state.tailscale = true;
        state.vpn = true;
        state.extras = true;
        if (optTailscale) optTailscale.checked = true;
        if (optVpn) optVpn.checked = true;
        if (optExtras) optExtras.checked = true;
        updateOptionalVisuals();
      }
      $$("[data-scenario]").forEach((b) => {
        const active = b.dataset.scenario === sc;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      const first = getScenarios()[sc][0];
      if (first?.focus) selectNode(first.focus, false);
      renderStep();
      syncLoop();
    });
  });

  // Bind optional module toggles
  if (optVpn) {
    optVpn.addEventListener("change", () => {
      state.vpn = optVpn.checked;
      updateOptionalVisuals();
      renderStep();
      if (state.vpn) selectNode("gluetun");
    });
  }
  if (optTailscale) {
    optTailscale.addEventListener("change", () => {
      state.tailscale = optTailscale.checked;
      updateOptionalVisuals();
      renderStep();
      if (state.tailscale) selectNode("tailscale");
    });
  }
  if (optExtras) {
    optExtras.addEventListener("change", () => {
      state.extras = optExtras.checked;
      updateOptionalVisuals();
      renderStep();
      if (state.extras) selectNode("immich");
    });
  }

  // Timeline playback controls
  btnPlay?.addEventListener("click", () => {
    state.playing = !state.playing;
    renderStep();
    syncLoop();
  });
  btnPrev?.addEventListener("click", () => {
    const steps = getScenarios()[state.scenario];
    state.stepIdx = (state.stepIdx - 1 + steps.length) % steps.length;
    if (steps[state.stepIdx].focus) selectNode(steps[state.stepIdx].focus, false);
    renderStep();
    syncLoop();
  });
  btnNext?.addEventListener("click", () => {
    const steps = getScenarios()[state.scenario];
    state.stepIdx = (state.stepIdx + 1) % steps.length;
    if (steps[state.stepIdx].focus) selectNode(steps[state.stepIdx].focus, false);
    renderStep();
    syncLoop();
  });

  // Pause map animation when off-screen (Modern Web Guidance: efficient-background-processing)
  const mapShell = $("#map-shell");
  if (mapShell) {
    if ("contentVisibility" in document.documentElement.style) {
      mapShell.addEventListener("contentvisibilityautostatechange", (event) => {
        state.inView = !event.skipped;
        syncLoop();
      });
    } else if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        state.inView = entries[0].isIntersecting;
        syncLoop();
      }, { rootMargin: "160px" }).observe(mapShell);
    }
  }

  // ---------------------------------------------------------------------------
  // 7. SERVICE CATALOG (ALL 20 CONTAINERS) & ACCESSIBLE TABS
  // ---------------------------------------------------------------------------
  const serviceGrid = $("#service-grid");
  const serviceTabpanel = $("#service-tabpanel");

  function renderServices() {
    if (!serviceGrid) return;
    const list = state.activeCat === "all"
      ? SERVICES
      : SERVICES.filter((s) => s.cat === state.activeCat);

    serviceGrid.replaceChildren(...list.map((svc) => {
      const card = document.createElement("article");
      card.className = "service-card";
      const portLabel = svc.port ? `:${svc.port}` : t("arayüz yok", "no UI");
      const openLink = svc.port
        ? `<a class="mono" style="font-size:.78rem" href="http://${linkHost()}:${svc.port}" target="_blank" rel="noreferrer">${displayHost()}:${svc.port}</a>`
        : `<span class="mono" style="font-size:.76rem;color:var(--faint)">${svc.optional ? t("isteğe bağlı", "optional") : t("dahili", "internal")}</span>`;

      card.innerHTML = `
        <div class="service-card-top">
          <div class="service-icon cat-${svc.cat}" aria-hidden="true">${ICONS[svc.icon] || ICONS.grid}</div>
          <div class="service-title-wrap">
            <h3><span>${svc.name}</span><span class="service-port">${portLabel}</span></h3>
            <span class="service-img-tag" title="${svc.image}">${svc.image}</span>
          </div>
        </div>
        <p>${t(svc.tr, svc.en)}</p>
        <div class="service-card-foot">
          ${openLink}
          <button type="button" class="service-link-btn" data-locate="${svc.id}">${t("Haritada gör →", "Show on map →")}</button>
        </div>
      `;

      card.querySelector("[data-locate]")?.addEventListener("click", () => {
        if (svc.id === "gluetun" && optVpn && !optVpn.checked) {
          optVpn.checked = state.vpn = true;
          updateOptionalVisuals();
        }
        if (svc.id === "tailscale" && optTailscale && !optTailscale.checked) {
          optTailscale.checked = state.tailscale = true;
          updateOptionalVisuals();
        }
        if ((svc.id === "immich" || svc.id === "vaultwarden") && optExtras && !optExtras.checked) {
          optExtras.checked = state.extras = true;
          updateOptionalVisuals();
        }
        selectNode(svc.mapNode);
        $("#map")?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
      });

      return card;
    }));
  }

  function wireTablist(tablistEl, onSelect) {
    if (!tablistEl) return;
    const tabs = $$('[role="tab"]', tablistEl);
    const activate = (tab, moveFocus = false) => {
      tabs.forEach((el) => {
        const selected = el === tab;
        el.setAttribute("aria-selected", String(selected));
        el.tabIndex = selected ? 0 : -1;
      });
      if (moveFocus) tab.focus();
      tab.scrollIntoView({ block: "nearest", inline: "nearest" });
      onSelect(tab);
    };
    tabs.forEach((tab, i) => {
      tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
      tab.addEventListener("click", () => activate(tab));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        else if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          activate(next, true);
        }
      });
    });
  }

  wireTablist($("#service-tabs"), (tab) => {
    state.activeCat = tab.dataset.cat;
    serviceTabpanel?.setAttribute("aria-labelledby", tab.id);
    renderServices();
  });

  // OS Install Tabs with hidden="until-found" + beforematch sync
  const osPanels = { win: $("#os-win-panel"), unix: $("#os-unix-panel") };
  wireTablist($("#os-tabs"), (tab) => {
    const os = tab.dataset.os;
    Object.entries(osPanels).forEach(([key, panel]) => {
      if (!panel) return;
      if (key === os) {
        panel.hidden = false;
        panel.tabIndex = 0;
      } else {
        panel.hidden = "until-found";
        panel.removeAttribute("tabindex");
      }
    });
  });

  Object.entries(osPanels).forEach(([key, panel]) => {
    panel?.addEventListener("beforematch", () => {
      $(`#os-${key}-tab`)?.click();
    });
  });

  // ---------------------------------------------------------------------------
  // 8. HERO INSTALL TERMINAL REPLAY
  // ---------------------------------------------------------------------------
  const termEl = $("#hero-terminal");
  const replayBtn = $("#replay-term");
  let termTimers = [];

  function getTermScript() {
    if (state.lang === "tr") {
      return [
        ["term-cmd", "$ ./install.sh"],
        ["term-step", "== Ayar dosyası (.env) hazırlanıyor"],
        ["term-muted", "+  STACK_PASSWORD (rastgele oluşturuldu)"],
        ["term-muted", "+  HOMELAB_HOST: 192.168.1.20"],
        ["term-step", "== Uygulamalar birbirine bağlanıyor (arr-setup)"],
        ["term-muted", "-> qbittorrent · sonarr · radarr · lidarr"],
        ["term-muted", "-> bazarr · emby · recyclarr · seerr · homepage · prowlarr"],
        ["term-step", "== Bağlantılar test ediliyor (check.py)"],
        ["term-ok", "[ OK ] Sonarr / Radarr / Lidarr -> qBittorrent & Emby"],
        ["term-ok", "[ OK ] Prowlarr -> 7 indexer + FlareSolverr"],
        ["term-ok", "[ OK ] Bazarr: 7 altyazı kaynağı (tr,en)"],
        ["term-ok", "[ OK ] Hardlink: dosyalar iki kez yer kaplamaz"],
        ["term-ok", "[ OK ] Şifre sormadan açılan uygulamalar: 8 / 8"],
        ["term-amber", "Hazır! Ana sayfa: http://192.168.1.20:7575"],
      ];
    }
    return [
      ["term-cmd", "$ ./install.sh"],
      ["term-step", "== Preparing settings file (.env)"],
      ["term-muted", "+  STACK_PASSWORD (randomly generated)"],
      ["term-muted", "+  HOMELAB_HOST: 192.168.1.20"],
      ["term-step", "== Connecting apps to each other (arr-setup)"],
      ["term-muted", "-> qbittorrent · sonarr · radarr · lidarr"],
      ["term-muted", "-> bazarr · emby · recyclarr · seerr · homepage · prowlarr"],
      ["term-step", "== Testing every connection (check.py)"],
      ["term-ok", "[ OK ] Sonarr / Radarr / Lidarr -> qBittorrent & Emby"],
      ["term-ok", "[ OK ] Prowlarr -> 7 indexers + FlareSolverr"],
      ["term-ok", "[ OK ] Bazarr: 7 subtitle providers (tr,en)"],
      ["term-ok", "[ OK ] Hardlinks: files don't take up space twice"],
      ["term-ok", "[ OK ] Apps that open without a login: 8 / 8"],
      ["term-amber", "Ready! Dashboard: http://192.168.1.20:7575"],
    ];
  }

  function playTerminal(instant = false) {
    if (!termEl) return;
    termTimers.forEach(clearTimeout);
    termTimers = [];
    termEl.replaceChildren();
    const lines = getTermScript();

    if (instant || reducedMotion.matches) {
      lines.forEach(([cls, txt]) => {
        const s = document.createElement("span");
        s.className = `term-line ${cls}`;
        s.textContent = txt;
        termEl.appendChild(s);
      });
      return;
    }

    lines.forEach(([cls, txt], idx) => {
      const id = setTimeout(() => {
        $(".term-cursor", termEl)?.remove();
        const s = document.createElement("span");
        s.className = `term-line ${cls}`;
        s.textContent = txt;
        if (idx === lines.length - 1) {
          const cur = document.createElement("span");
          cur.className = "term-cursor";
          cur.setAttribute("aria-hidden", "true");
          s.append(" ", cur);
        }
        termEl.appendChild(s);
        termEl.scrollTop = termEl.scrollHeight;
      }, idx * 240);
      termTimers.push(id);
    });
  }

  replayBtn?.addEventListener("click", () => playTerminal(false));

  // ---------------------------------------------------------------------------
  // 9. INTERACTIVE .ENV BUILDER
  // ---------------------------------------------------------------------------
  const bLang = $("#b-lang");
  const bAuto = $("#b-autologin");
  const bData = $("#b-data");
  const bTs = $("#b-ts");
  const bVpn = $("#b-vpn");
  const bImmich = $("#b-immich");
  const bVw = $("#b-vw");
  const envOut = $("#env-output");
  const envSummary = $("#builder-summary");

  function updateBuilder() {
    if (!envOut || !envSummary) return;
    const lang = bLang?.value || "tr";
    const auto = bAuto?.checked ?? true;
    const dataRoot = (bData?.value || "./data").trim() || "./data";
    const ts = bTs?.checked ?? false;
    const vpn = bVpn?.checked ?? false;
    const immich = bImmich?.checked ?? false;
    const vw = bVw?.checked ?? false;

    // Vaultwarden needs Tailscale HTTPS
    const effectiveTs = ts || vw;
    if (vw && bTs && !bTs.checked) bTs.checked = true;

    const containers = 16 + (effectiveTs ? 1 : 0) + (vpn ? 1 : 0) + (immich ? 4 : 0) + (vw ? 1 : 0);
    const diskGb = 7 + (immich ? 5 : 0) + (vpn ? 0.2 : 0) + (effectiveTs ? 0.1 : 0);
    const ramGb = 3 + (immich ? 2.5 : 0);

    envSummary.innerHTML = `
      <span>${t("Container", "Containers")}: <b>${containers}</b></span>
      <span>${t("İmaj alanı", "Image disk")}: <b>~${diskGb.toFixed(1)} GB</b></span>
      <span>${t("Önerilen RAM", "Suggested RAM")}: <b>~${ramGb.toFixed(1)} GB</b></span>
    `;

    const lines = [
      `# arr-stack .env (installer fills secrets & LAN IP)`,
      `STACK_USER=admin`,
      `STACK_PASSWORD=changeme`,
      `AUTO_LOGIN=${auto}`,
      `DATA_ROOT=${dataRoot}`,
      `UI_LANGUAGE=${lang}`,
      `TZ=${lang === "tr" ? "Europe/Istanbul" : "UTC"}`,
      `SUBTITLE_LANGUAGES=${lang === "tr" ? "tr,en" : "en,tr"}`,
    ];
    if (effectiveTs) {
      lines.push("", `# Tailscale remote access`, `TS_AUTHKEY=tskey-auth-PASTE_HERE`);
    }
    if (vpn) {
      lines.push("", `# Gluetun WireGuard VPN (qBittorrent only)`, `VPN_PROVIDER=protonvpn`, `VPN_WIREGUARD_KEY=PASTE_PRIVATE_KEY`, `VPN_COUNTRY=Netherlands`);
    }
    if (immich) {
      lines.push("", `# Immich photo backup`, `ENABLE_IMMICH=true`);
    }
    if (vw) {
      lines.push("", `# Vaultwarden password vault (via Tailscale HTTPS)`, `ENABLE_VAULTWARDEN=true`, `VAULTWARDEN_URL=https://homelab.<your-tailnet>.ts.net`, `VAULTWARDEN_SIGNUPS=true`);
    }
    envOut.textContent = lines.join("\n");
  }

  [bLang, bAuto, bData, bTs, bVpn, bImmich, bVw].forEach((el) => {
    el?.addEventListener("input", updateBuilder);
    el?.addEventListener("change", updateBuilder);
  });

  // ---------------------------------------------------------------------------
  // 10. COPY BUTTONS & LAN IP INPUT
  // ---------------------------------------------------------------------------
  $$("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copy);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent);
        btn.classList.add("copied");
        const prev = btn.innerHTML;
        btn.textContent = t("Kopyalandı ✓", "Copied ✓");
        setTimeout(() => {
          btn.classList.remove("copied");
          btn.innerHTML = prev;
        }, 1600);
      } catch {}
    });
  });

  const ipInput = $("#lan-ip");
  if (ipInput) {
    ipInput.value = state.ip;
    ipInput.addEventListener("input", () => {
      state.ip = ipInput.value;
      const c = cleanHost(state.ip);
      try { localStorage.setItem("homelab-ip", validHost(c) ? c : ""); } catch {}
      renderSvgLanguage();
      renderInspector(state.selectedNode);
      renderServices();
    });
    ipInput.addEventListener("change", () => {
      ipInput.value = cleanHost(ipInput.value);
      state.ip = ipInput.value;
    });
  }

  // ---------------------------------------------------------------------------
  // 11. LANGUAGE TOGGLE & INITIALIZATION
  // ---------------------------------------------------------------------------
  const langBtn = $("#lang-toggle");

  function applyLanguage(lang) {
    state.lang = lang === "en" ? "en" : "tr";
    document.documentElement.dataset.lang = state.lang;
    document.documentElement.lang = state.lang;
    if (langBtn) langBtn.textContent = state.lang === "tr" ? "EN" : "TR";
    if (bLang) bLang.value = state.lang;
    renderSvgLanguage();
    renderStep();
    renderInspector(state.selectedNode);
    renderServices();
    updateBuilder();
    playTerminal(true);
  }

  langBtn?.addEventListener("click", () => {
    const next = state.lang === "tr" ? "en" : "tr";
    try { localStorage.setItem("lang", next); } catch {}
    applyLanguage(next);
  });

  // Initial render
  applyLanguage(state.lang);
  playTerminal(false);
  syncLoop();
})();
