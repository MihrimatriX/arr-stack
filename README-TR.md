# arr-stack

[English](README.md) · [Proje sayfası](https://mihrimatrix.github.io/arr-stack/) · [**Kullanım rehberi**](https://mihrimatrix.github.io/arr-stack/rehber.html) · [Servis detayları](SERVICES.md)

Docker Compose ile kendi kendini kuran bir ev sunucusu. İzlemek istediğin filmi, diziyi ya da albümü eklemen yeterli. Sistem içeriği buluyor, indiriyor, altyazısını ekliyor, dosyaya düzgün bir isim verip kütüphaneye koyuyor. Sen de TV'den, telefondan ya da tarayıcıdan izliyorsun.

Tek komut her şeyi kuruyor, uygulamaları birbirine bağlıyor ve bütün bağlantıları test ediyor. Sonrasında sistem kendine bakıyor: yanıt vermeyen uygulamayı yeniden başlatıyor, ayarlarını her gece yedekliyor, güvenlik güncellemelerini alıyor ve bir sorun olduğunda telefonuna bildirim gönderiyor.

> Hangi uygulama nerede çalışıyor, ev ağından ve dışarıdan nasıl açılıyor? Hepsi [docs/rehber.html](docs/rehber.html) içinde. Dosyayı indirip tarayıcıda açman yeterli.

## Nasıl çalışıyor?

[![Homelab şeması: cihazlar, sunucudaki uygulamalar ve portları, klasörler, internet bağlantıları](docs/homelab.svg)](docs/homelab.svg)

1. Seerr'den istekte bulunuyorsun ya da içeriği doğrudan Sonarr'a (dizi), Radarr'a (film) veya Lidarr'a (müzik) ekliyorsun.
2. Uygulama Prowlarr üzerinden indexer'larda arama yapıyor ve en uygun sonucu qBittorrent'e gönderiyor.
3. İndirme bitince dosya düzgün bir adla kütüphaneye bağlanıyor, Emby de kütüphaneyi tarıyor.
4. Bazarr yeni eklenen film ve bölümlere altyazı buluyor.
5. Homepage bütün uygulamaları, sistemin durumunu (sorunlu servisler, son yedek, boş disk) ve yayın takvimini tek sayfada gösteriyor.

## Hızlı başlangıç

Gerekenler: Docker (Windows ve macOS'ta [Docker Desktop](https://www.docker.com/products/docker-desktop/), Linux'ta [Docker Engine](https://docs.docker.com/engine/install/)), imajlar için yaklaşık 7 GB disk alanı ve birkaç GB boş RAM.

```bash
git clone https://github.com/MihrimatriX/arr-stack.git
cd arr-stack
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

Linux veya macOS:

```bash
./install.sh
```

Kurulum, rastgele bir şifreyle `.env` dosyasını oluşturuyor, uygulamaları başlatıyor ve sonunda ana sayfanın adresini yazıyor. Uygulamalar ana sayfadan tıklayınca giriş sormadan açılıyor. Giriş gereken yerlerde (örneğin TV'deki Emby uygulaması) kullanıcı adı `admin`, şifre `.env` içindeki `STACK_PASSWORD`.

Windows'ta ayrıca Docker Desktop için bir başlangıç kısayolu ve gerekiyorsa evdeki diğer cihazların bağlanabilmesi için bir güvenlik duvarı izni ekliyor. Windows ayarlarına dokunmasını istemiyorsan komutun sonuna `-SkipSystem` ekle.

Bir ayarı değiştirmek için ana sayfadaki **Ayarlar** kartını aç. Uygulamalar şifre sormasa da bu sayfa her tarayıcıda bir kez soruyor. `.env` dosyasını düzenleyip kurulumu tekrar çalıştırmak da aynı işi görüyor ve her zaman güvenli.

## Servisler

| Servis | Görevi | Port |
|---|---|---|
| [Homepage](https://gethomepage.dev/) | Tüm uygulamaları ve yayın takvimini gösteren ana sayfa | 7575 |
| [Seerr](https://github.com/seerr-team/seerr) | Film ve dizi isteme sayfası, Emby hesabıyla giriş yapılıyor | 5055 |
| [Emby](https://emby.media/) | Medya sunucusu ve oynatıcı uygulamaları (bazı özellikler Emby Premiere gerektiriyor) | 8096 |
| [Sonarr](https://sonarr.tv/) | Dizileri takip ediyor, yeni bölümleri indiriyor | 8989 |
| [Radarr](https://radarr.video/) | Filmleri takip ediyor | 7878 |
| [Lidarr](https://lidarr.audio/) | Sanatçıları ve albümleri takip ediyor | 8686 |
| [Prowlarr](https://prowlarr.com/) | Indexer'ları tek yerden yönetiyor ve diğer uygulamalarla paylaşıyor | 9696 |
| [Bazarr](https://www.bazarr.media/) | Altyazı indiriyor | 6767 |
| [qBittorrent](https://www.qbittorrent.org/) | Torrent istemcisi | 8080 |
| [FlareSolverr](https://github.com/FlareSolverr/FlareSolverr) | Bazı indexer'lardaki Cloudflare korumasını aşıyor | dahili |
| [Recyclarr](https://recyclarr.dev/) | Sonarr ve Radarr'da iyi kalite profillerini güncel tutuyor | dahili |
| autologin | Emby ve Seerr'i ana sayfadan oturum açılmış halde açıyor | 7576 |
| panel | Ayarlar sayfası: şifre, klasörler, diller, VPN, isteğe bağlı uygulamalar, yedek ve test düğmeleri | 7577 |
| watchdog, [backup](https://github.com/offen/docker-volume-backup), [Watchtower](https://github.com/nicholas-fedor/watchtower) | Bozulan uygulamayı yeniden başlatma, gece yedeği, güvenlik güncellemeleri | yok |

Ayarlar sayfasından ya da `.env` içinde açana kadar kapalı olanlar:

| Servis | Görevi | Nasıl açılıyor? |
|---|---|---|
| [Tailscale](https://tailscale.com/) | Sunucuya ev dışından bağlanmak, port açmadan | `TS_AUTHKEY` |
| [Gluetun](https://github.com/qdm12/gluetun) | qBittorrent trafiğini VPN'den geçirmek | `VPN_PROVIDER`, `VPN_WIREGUARD_KEY` |
| [Immich](https://immich.app/) | Telefondaki fotoğrafları yedeklemek | `ENABLE_IMMICH=true` |
| [Vaultwarden](https://github.com/dani-garcia/vaultwarden) | Şifre kasası, HTTPS için Tailscale gerekiyor | `ENABLE_VAULTWARDEN=true` |

## Komutlar

Linux ve macOS'ta `.\install.ps1` yerine `./install.sh` yaz.

| Komut | Ne yapıyor? |
|---|---|
| `.\install.ps1` | Kuruyor ya da `.env` değişikliklerini uyguluyor |
| `.\install.ps1 check` | Bütün bağlantıları test ediyor |
| `.\install.ps1 backup` | Ayarları hemen yedekliyor |
| `.\install.ps1 update` | Yedek alıyor, reponun ve sabitlenmiş imajların yeni sürümüne geçiyor, yeniden başlatıp test ediyor |
| `.\install.ps1 restore <dosya>` | Seçilen yedeğe dönüyor. Şimdiki ayarlar silinmiyor, kenara taşınıyor |

## `.env` ayarları

`STACK_USER`, `CONFIG_ROOT`, `BIND_IP` ve portlar dışındakileri Ayarlar sayfasından da değiştirebilirsin.

| Değişken | Ne işe yarıyor |
|---|---|
| `STACK_USER`, `STACK_PASSWORD` | Bütün web arayüzleri için ortak kullanıcı adı ve şifre |
| `AUTO_LOGIN` | `true`: uygulamalar ana sayfadan giriş sormadan açılıyor. `false`: her uygulama şifre soruyor |
| `DATA_ROOT` | Kütüphane ve indirmeler. Tek bir diskte olmalı, yoksa hardlink çalışmaz |
| `CONFIG_ROOT` | Uygulama ayarlarının tutulduğu klasör |
| `BACKUP_DIR`, `BACKUP_KEEP_DAYS` | Yedeklerin yeri ve kaç gün saklanacağı. En iyisi başka bir disk |
| `TZ` | Saat dilimi, örneğin `Europe/Istanbul` |
| `UI_LANGUAGE` | Ana sayfa ve bildirim dili, `tr` veya `en` |
| `SUBTITLE_LANGUAGES` | Altyazı dilleri, ilk yazılan öncelikli. Varsayılan `tr,en` |
| `PROWLARR_INDEXERS` | Eklenecek indexer'lar, virgülle ayrılmış. Boş bırakırsan hiçbiri eklenmez |
| `NTFY_TOPIC` | Telefon bildirimleri için [ntfy](https://ntfy.sh/) konusu. Kurulum kendisi üretiyor, `off` yazarsan kapanıyor |
| `*_PORT` | Her uygulamanın bilgisayarında açılacağı port |
| `BIND_IP` | `0.0.0.0` uygulamaları ev ağına açıyor, `127.0.0.1` yalnızca bu bilgisayarda bırakıyor |
| `HOMELAB_HOST` | Ana sayfadaki bağlantılarda kullanılan adres. Bilgisayarın ev ağındaki adresiyle dolduruluyor |

Şifreyi Ayarlar sayfasından değiştir: Immich dışındaki bütün uygulamalarda birlikte değişiyor, Immich'te kendin değiştirmen gerekiyor. `STACK_PASSWORD` değerini `.env` içinde elle değiştirirsen, kurulumu tekrar çalıştırmadan önce qBittorrent ve Emby'de de kendin değiştir.

Uygulamalar yeni ayarlarla açılmazsa sayfa önceki ayarlara dönüyor. Önceki ayarlar `.env.old-panel` dosyasında da duruyor.

## Klasör yapısı

```
arr-stack/
├── install.ps1, install.sh   # buradan başla
├── docker-compose.yml        # tüm servisler
├── docker-compose.vpn.yml    # VPN ayarlanınca devreye giriyor
├── .env                      # senin ayarların (git'e eklenmez)
├── setup/                    # kurulumun arkasındaki script'ler
├── config/                   # uygulama ayarları ve veritabanları
├── backups/                  # config/ ve .env dosyasının gece yedekleri
└── data/
    ├── torrents/             # indirmeler
    ├── media/                # movies, tv, music: Emby'de görünenler
    └── photos/               # Immich
```

## Bilmen gerekenler

**Sürümler.** Veritabanı tutan uygulamalar belirli bir sürüme sabitlendi, yani gece habersiz bir sürüm yükseltmesi gelmiyor. Watchtower yalnızca aynı sürümün yenilenmiş imajlarını alıyor. Yeni sürüm çıkınca Dependabot bir pull request açıyor, `update` komutu da repodaki sürümleri kuruyor.

**Yedekler** `config/` klasörünü ve `.env` dosyasını kapsıyor, dolayısıyla şifrelerini de içeriyor. Filmler, diziler ve Immich fotoğrafları yedeğe dahil değil.

**Güvenlik.** Uygulamalara ev ağından erişilebiliyor. Homepage'in kendi girişi yok ve `AUTO_LOGIN=true` iken uygulamalar da ev ağında şifre sormuyor: Wi-Fi'ına bağlanan herkes ayarları değiştirebilir, dosya silebilir. Bunu istemiyorsan Ayarlar sayfasından kapat (`AUTO_LOGIN=false`). Ayarlar sayfasının kendisi her zaman şifre soruyor. Bu portları modemden dışarı yönlendirme, onun yerine Tailscale kullan. Kurulum, yedek, güncelleme ve watchdog container'ları bilgisayardaki Docker'ı yönetebiliyor.

**Kendi değişikliklerin.** Kalite profilleri `config/recyclarr/recyclarr.yml`, ana sayfa ise `config/homepage/` içinde. Kurulum bu dosyaları her çalışmada yeniden yazıyor; ilk satırlarını silersen bir daha dokunmuyor.

## Sorun giderme

Önce `.\install.ps1 check` çalıştır, hangi bağlantının bozuk olduğunu söylüyor.

```bash
docker compose ps              # hangi servisler çalışıyor
docker logs arr-setup          # kurulum hata verdiyse nedeni
docker compose logs -f sonarr  # tek bir uygulamanın logları
```

Kurulum sırasında qBittorrent'e giriş yapılamıyorsa, büyük ihtimalle `config/qbittorrent` klasöründe başka bir şifreyle yapılmış eski bir kurulum var. O şifreyi `STACK_PASSWORD` olarak yaz ya da klasörü silip baştan başla.

## Eski klasör yapısından geçiş

Kurulum script'inden önceki sürümlerde `downloads/` ve `media/` ayrı klasörlerdi. Uygulamalar bu yolları hatırladığı için en temizi, yeni bir kurulum yapıp mevcut kütüphaneyi içeri almak:

```bash
docker compose down
mv config config-old && mkdir config
mkdir -p data/media data/torrents
mv media/* data/media/ && mv downloads/* data/torrents/
./install.sh
```

Ardından Sonarr ve Radarr'da *Library Import* ile `/data/media/tv` ve `/data/media/movies` klasörlerini içeri al.

## Kullanım

Yalnızca indirme hakkına sahip olduğun içerikleri indir. Container imajları [LinuxServer.io](https://www.linuxserver.io/) ve yukarıda adı geçen projelerden geliyor.
