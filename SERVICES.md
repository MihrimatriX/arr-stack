# Services / Servisler

Each service in `docker-compose.yml`, what it does, and what `setup/bootstrap.py` sets up for it on the first start. Settings for each app live in `config/<app>/`.

`docker-compose.yml` içindeki servisler, ne işe yaradıkları ve `setup/bootstrap.py` script'inin ilk açılışta her biri için neleri ayarladığı. Her uygulamanın ayarları `config/<uygulama>/` klasöründe tutuluyor.

| Service / Servis | Port | Image / İmaj |
|---|---|---|
| Homepage | 7575 | `ghcr.io/gethomepage/homepage` |
| Seerr | 5055 | `ghcr.io/seerr-team/seerr` |
| Emby | 8096 | `lscr.io/linuxserver/emby` |
| Sonarr | 8989 | `lscr.io/linuxserver/sonarr` |
| Radarr | 7878 | `lscr.io/linuxserver/radarr` |
| Lidarr | 8686 | `lscr.io/linuxserver/lidarr` |
| Prowlarr | 9696 | `lscr.io/linuxserver/prowlarr` |
| Bazarr | 6767 | `lscr.io/linuxserver/bazarr` |
| qBittorrent | 8080, 6881 | `lscr.io/linuxserver/qbittorrent` |
| FlareSolverr | internal / dahili | `ghcr.io/flaresolverr/flaresolverr` |
| Recyclarr | internal / dahili | `ghcr.io/recyclarr/recyclarr` |
| autologin | 7576 | `python` |
| panel | 7577 | `python` |
| watchdog | none / yok | `python` |
| backup | none / yok | `offen/docker-volume-backup` |
| Watchtower | none / yok | `nickfedor/watchtower` |
| Tailscale (optional / isteğe bağlı) | none / yok | `tailscale/tailscale` |
| Gluetun (optional / isteğe bağlı) | none / yok | `qmcgaw/gluetun` |
| Immich (optional / isteğe bağlı) | 2283 | `ghcr.io/immich-app/*` |
| Vaultwarden (optional / isteğe bağlı) | 8222, this machine only / yalnızca bu bilgisayar | `vaultwarden/server` |

## Homepage

The start page, with a tile for every app and a calendar of upcoming episodes and movies. It has no login.

Setup writes the whole dashboard to `config/homepage/`: links with the server's LAN address, API keys for the live numbers, and the calendar. It rewrites those files on each run. To keep your own edits, delete the first line of a file.

Tüm uygulamalara tek yerden ulaştığın ana sayfa. Her uygulama için bir kart ve yaklaşan bölüm ve filmleri gösteren bir takvim var. Giriş istemiyor.

Kurulum bütün sayfayı `config/homepage/` klasörüne yazıyor: sunucunun ev ağındaki adresiyle bağlantılar, güncel sayılar için API anahtarları ve takvim. Bu dosyalar her çalıştırmada yeniden yazılıyor. Kendi değişikliklerini korumak için dosyanın ilk satırını sil.

## Seerr

A request page for movies and shows. Users sign in with their Emby account.

Setup signs in with your Emby login (that account becomes the Seerr admin), imports the Emby libraries, and links Radarr for movies and Sonarr for shows with the quality profiles that Recyclarr installs. Music requests are not supported; add music in Lidarr.

Film ve dizi isteyebileceğin sayfa. Kullanıcılar Emby hesaplarıyla giriş yapıyor.

Kurulum senin Emby hesabınla oturum açıyor (bu hesap Seerr'in yöneticisi oluyor), Emby kütüphanelerini içeri alıyor ve filmler için Radarr'ı, diziler için Sonarr'ı Recyclarr'ın kurduğu kalite profilleriyle bağlıyor. Seerr'den müzik istenemiyor, müziği Lidarr'dan eklemen gerekiyor.

## Sonarr, Radarr, Lidarr

Sonarr tracks TV shows, Radarr movies, and Lidarr music. Each one searches through Prowlarr, sends downloads to qBittorrent, and links finished files into the library with clean names. Hardlinks keep a seeding file from taking up space twice.

For each app, setup writes an API key before the first start, sets the web login, turns on renaming, adds the library folder (`/data/media/tv`, `/data/media/movies`, `/data/media/music`), adds qBittorrent as the download client with its own category (`tv`, `movies`, `music`), and adds an Emby connection that triggers a library rescan after imports, upgrades, renames, and deletes.

Sonarr dizileri, Radarr filmleri, Lidarr da müziği takip ediyor. Üçü de Prowlarr üzerinden arama yapıyor, indirilecekleri qBittorrent'e gönderiyor ve biten dosyaları düzgün isimlerle kütüphaneye bağlıyor. Hardlink sayesinde seed edilen dosya diskte iki kez yer kaplamıyor.

Kurulum her biri için şunları yapıyor: ilk açılıştan önce bir API anahtarı oluşturuyor, web arayüzü girişini ayarlıyor, yeniden adlandırmayı açıyor, kütüphane klasörünü (`/data/media/tv`, `/data/media/movies`, `/data/media/music`) tanımlıyor ve qBittorrent'i kendine ait bir kategoriyle (`tv`, `movies`, `music`) indirme istemcisi olarak ekliyor. Ayrıca bir Emby bağlantısı kuruyor; böylece dosya eklendiğinde, kalitesi yükseltildiğinde, adı değiştiğinde ya da silindiğinde Emby kütüphaneyi yeniden tarıyor.

## Prowlarr

Keeps the list of indexers and shares it with Sonarr, Radarr, and Lidarr.

Setup links Prowlarr to all three apps with full sync, adds FlareSolverr as an indexer proxy under a `flaresolverr` tag, and adds the indexers named in `PROWLARR_INDEXERS` with that tag. An indexer that fails its connection test is skipped and named in the `arr-setup` log.

Indexer listesini tutuyor ve Sonarr, Radarr ve Lidarr ile paylaşıyor.

Kurulum, Prowlarr'ı bu üç uygulamaya tam senkronizasyonla bağlıyor. FlareSolverr'ı `flaresolverr` etiketiyle proxy olarak ekliyor, ardından `PROWLARR_INDEXERS` içinde yazan indexer'ları aynı etiketle ekliyor. Bağlantı testini geçemeyen bir indexer olursa atlanıyor ve adı `arr-setup` loguna yazılıyor.

## FlareSolverr

Opens Cloudflare-protected indexer pages in a headless browser so Prowlarr can search them. It has no web UI and no port on the host.

Cloudflare korumalı indexer sayfalarını arka planda çalışan bir tarayıcıyla açıyor, böylece Prowlarr bu sitelerde de arama yapabiliyor. Web arayüzü yok ve dışarıya port açmıyor.

## Bazarr

Downloads subtitles for everything in Sonarr and Radarr.

Setup links Bazarr to Sonarr and Radarr, sets the web login, creates a language profile from `SUBTITLE_LANGUAGES` (default `tr,en`) and makes it the default for shows and movies. It turns on providers that need no account: Embedded Subtitles, turkcealtyazi.org, YIFY Subtitles, SubtitleCat, Subf2m, Gestdown, and TVsubtitles.

Sonarr ve Radarr'daki tüm içerikler için altyazı indiriyor.

Kurulum Bazarr'ı Sonarr ve Radarr'a bağlıyor, web arayüzü girişini ayarlıyor ve `SUBTITLE_LANGUAGES` değerine göre (varsayılan `tr,en`) bir dil profili oluşturup diziler ve filmler için varsayılan yapıyor. Üyelik gerektirmeyen şu altyazı sağlayıcılarını açıyor: Embedded Subtitles, turkcealtyazi.org, YIFY Subtitles, SubtitleCat, Subf2m, Gestdown ve TVsubtitles.

## qBittorrent

The torrent client. Web UI on `QBITTORRENT_WEBUI_PORT`, torrent traffic on `QBITTORRENT_BT_PORT`.

Setup writes the web login before the first start, sets the save path to `/data/torrents`, creates the `tv`, `movies`, and `music` categories, and stops seeding at ratio 1 so the *arr apps can remove finished torrents.

Torrent istemcisi. Web arayüzü `QBITTORRENT_WEBUI_PORT`, torrent trafiği ise `QBITTORRENT_BT_PORT` üzerinden çalışıyor.

Kurulum, ilk açılıştan önce web arayüzü giriş bilgilerini yazıyor, indirme klasörünü `/data/torrents` yapıyor ve `tv`, `movies`, `music` kategorilerini oluşturuyor. Paylaşım oranı 1'e ulaşınca seed duruyor; böylece *arr uygulamaları biten torrent'leri kaldırabiliyor.

## Emby

The media server. Plays your library in the browser and in the Emby apps for TV, phone, and tablet. Some features need Emby Premiere.

Setup completes the first-run wizard with your login, creates Movies, Shows, and Music libraries, and creates an API key that the *arr apps use to trigger rescans. Rescans matter on Windows, where Docker bind mounts don't pass file change events to the container.

Medya sunucusu. Kütüphaneni tarayıcıda ve TV, telefon, tablet için Emby uygulamalarında izleyebiliyorsun. Bazı özellikler Emby Premiere gerektiriyor.

Kurulum, ilk kurulum ekranını senin bilgilerinle geçiyor, Movies, Shows ve Music kütüphanelerini oluşturuyor ve *arr uygulamalarının tarama başlatmak için kullandığı bir API anahtarı üretiyor. Bu tarama özellikle Windows'ta önemli, çünkü orada Docker klasöre eklenen yeni dosyaları container'a haber vermiyor.

## Recyclarr

Installs the TRaSH Guides quality profiles, `WEB-1080p` in Sonarr and `HD Bluray + WEB` in Radarr, and refreshes them every day at 05:00. To pick other profiles, edit `config/recyclarr/recyclarr.yml` (delete its first line so setup leaves it alone) and run `docker restart recyclarr`. Lidarr is not supported.

TRaSH Guides kalite profillerini kuruyor (Sonarr'da `WEB-1080p`, Radarr'da `HD Bluray + WEB`) ve her gün 05:00'te güncelliyor. Başka profil seçmek için `config/recyclarr/recyclarr.yml` dosyasını düzenle (kurulumun dokunmaması için ilk satırını sil) ve `docker restart recyclarr` çalıştır. Lidarr desteklenmiyor.

## watchdog

`setup/watchdog.py` looks at the containers every minute. It restarts the ones Docker marks unhealthy, at most three times an hour each, and tells you through ntfy. It also warns when less than 10% of the data disk is free. The System tiles on Homepage come from it too, over port 8000, which is only reachable from inside the stack.

`setup/watchdog.py` container'lara dakikada bir bakıyor. Docker'ın sağlıksız işaretlediklerini saatte en fazla üç kez yeniden başlatıyor ve ntfy ile haber veriyor. Veri diskinde %10'dan az yer kaldığında da uyarıyor. Homepage'deki Sistem kartları da bilgiyi ondan alıyor; bunun için kullandığı 8000 portuna yalnızca diğer container'lar erişebiliyor.

## backup

Every night at 04:00 it stops the apps that keep a database for about half a minute, archives `config/` and `.env` to `BACKUP_DIR`, and starts them again. Backups older than `BACKUP_KEEP_DAYS` are deleted. You get a notification only when a backup fails.

Her gece 04:00'te veritabanı tutan uygulamaları yarım dakika kadar durdurup `config/` klasörünü ve `.env` dosyasını `BACKUP_DIR` içine arşivliyor, sonra yeniden başlatıyor. `BACKUP_KEEP_DAYS` değerinden eski yedekler siliniyor. Yalnızca yedek alınamazsa bildirim geliyor.

## Watchtower

Every night at 04:30 it looks for rebuilt images of the installed versions, updates only this stack's containers, and removes the old images. It never moves a pinned app to a new version; the installer's `update` command does that. Gluetun and Immich are left out.

Her gece 04:30'da kurulu sürümlerin yenilenmiş imajlarına bakıyor, yalnızca bu stack'teki container'ları güncelliyor ve eski imajları siliyor. Sabitlenmiş bir uygulamayı yeni sürüme geçirmiyor; bunu kurulumun `update` komutu yapıyor. Gluetun ve Immich kapsam dışı.

## Tailscale, Gluetun, Immich, Vaultwarden

Optional. Switch them on on the Settings page, or in `.env` and run the installer again.

- **Tailscale** advertises the server's own LAN address to your tailnet, so the links you use at home also work away from home. Approve that route once in the Tailscale admin console.
- **Gluetun** is added by `docker-compose.vpn.yml`. qBittorrent shares its network, so torrent traffic stops when the VPN is down.
- **Immich** gets an admin account with the email `<STACK_USER>@homelab.local` and your stack password. Photos are in `data/photos`, its database in a Docker volume. Neither is part of the nightly backup.
- **Vaultwarden** is reachable through Tailscale over HTTPS, and on the server itself. Set `VAULTWARDEN_SIGNUPS=false` after creating your account.

İsteğe bağlı. Ayarlar sayfasından ya da `.env` içinde açıp kurulumu tekrar çalıştırarak devreye alıyorsun.

- **Tailscale**, sunucunun ev ağındaki adresini Tailscale ağına duyuruyor; evde kullandığın bağlantılar dışarıda da çalışıyor. Bu yönlendirmeyi Tailscale yönetim sayfasında bir kez onaylaman gerekiyor.
- **Gluetun**, `docker-compose.vpn.yml` ile ekleniyor. qBittorrent onun ağını kullandığı için VPN kapanınca torrent trafiği de duruyor.
- **Immich**'te `<STACK_USER>@homelab.local` adresi ve ortak şifrenle bir yönetici hesabı açılıyor. Fotoğraflar `data/photos` içinde, veritabanı bir Docker volume'unda. İkisi de gece yedeğine dahil değil.
- **Vaultwarden**'a Tailscale üzerinden HTTPS ile ve sunucunun kendisinden erişiliyor. Hesabını açtıktan sonra `VAULTWARDEN_SIGNUPS=false` yap.

## autologin

Opens Emby and Seerr already signed in when you click their tiles on Homepage. The other apps can skip the login for home addresses by themselves; these two can't. Emby gets its session through `setup/emby-login.html`, Seerr through its cookie. Someone who is already signed in with another account stays signed in. `AUTO_LOGIN=false` turns it off, along with the open access to the other apps. Immich and Vaultwarden always ask for a login.

Ana sayfadaki kartlarına tıklayınca Emby ve Seerr'i oturum açılmış halde getiriyor. Diğer uygulamalar ev ağından gelenlere giriş sormamayı kendileri destekliyor, bu ikisi desteklemiyor. Başka bir hesapla giriş yapmış birinin oturumuna dokunmuyor. `AUTO_LOGIN=false` hem bunu hem de diğer uygulamalara şifresiz erişimi kapatıyor. Immich ve Vaultwarden her zaman giriş istiyor.

## panel

The Settings page behind the tile on Homepage. The container has no access to Docker or `.env`. It checks the password and passes requests to watchdog, which accepts only known settings with a valid value. The change itself is made by `setup/job.sh` in a separate container, `homelab-job`, because the rest of the stack restarts meanwhile. It tries the folders first, and goes back to the previous settings if the apps don't start. `docker logs homelab-job` shows the last run.

Ana sayfadaki Ayarlar kartının açtığı sayfa. Bu container'ın Docker'a ve `.env` dosyasına erişimi yok. Şifreyi kontrol edip istekleri watchdog'a iletiyor, watchdog da yalnızca bildiği ayarları ve geçerli değerleri kabul ediyor. Değişikliği `homelab-job` adlı ayrı bir container'da çalışan `setup/job.sh` yapıyor, çünkü bu sırada diğerleri yeniden başlıyor. Önce klasörleri deniyor, uygulamalar açılmazsa önceki ayarlara dönüyor. Son işlemin çıktısı `docker logs homelab-job` ile görülüyor.

## arr-seed, arr-setup

One-shot helpers that run `setup/bootstrap.py`. `arr-seed` writes config files before the apps start; `arr-setup` connects the apps through their APIs once they're up. Both delete their own containers when every step succeeds. If a step fails, `arr-setup` stays so you can run `docker logs arr-setup`.

`setup/bootstrap.py` script'ini çalıştıran, işi bitince kapanan iki yardımcı container. `arr-seed` uygulamalar açılmadan önce ayar dosyalarını yazıyor, `arr-setup` ise uygulamalar açıldıktan sonra onları API'ler üzerinden birbirine bağlıyor. Tüm adımlar başarılı olursa ikisi de kendini siliyor. Bir adım hata verirse `arr-setup` silinmiyor, `docker logs arr-setup` ile nedenine bakabilirsin.
