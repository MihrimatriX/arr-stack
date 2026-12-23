# arr-stack

[Türkçe](README-TR.md) · [Project page](https://mihrimatrix.github.io/arr-stack/) · [Service details](SERVICES.md)

A home server that sets itself up with Docker Compose. You add a movie, show, or album you want. The stack searches for it, downloads it, grabs subtitles, renames the files, and puts them in a library you can watch from any device.

One command installs everything, connects the apps to each other, and tests every connection. After that the stack looks after itself: it restarts apps that stop responding, backs up its settings every night, installs security updates, and sends a notification to your phone when something needs attention.

## How it works

```
 Seerr ──request──▶ Sonarr / Radarr / Lidarr ──search──▶ Prowlarr ──▶ indexers
                           │                                (FlareSolverr for Cloudflare)
                           ▼
                      qBittorrent ──download──▶ data/torrents
                           │
                           ▼  (hardlink: no second copy on disk)
                      data/media ──▶ Emby ──▶ your TV, phone, browser
                           ▲
                        Bazarr (subtitles)
```

1. You ask for something in Seerr, or add it directly in Sonarr (TV), Radarr (movies), or Lidarr (music).
2. That app asks Prowlarr to search the indexers, then sends the best match to qBittorrent.
3. When the download finishes, the app links the file into the library under a clean name and tells Emby to rescan.
4. Bazarr finds subtitles for new movies and episodes.
5. Homepage gives you one page with every app, the state of the system (broken services, last backup, free disk space), and a release calendar.

## Quick start

You need Docker ([Docker Desktop](https://www.docker.com/products/docker-desktop/) on Windows or macOS, [Docker Engine](https://docs.docker.com/engine/install/) on Linux), about 7 GB of disk space for the images, and a few GB of free RAM.

```bash
git clone https://github.com/MihrimatriX/arr-stack.git
cd arr-stack
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

Linux or macOS:

```bash
./install.sh
```

The installer creates `.env` with a random password, starts the apps, and prints the dashboard address at the end. Sign in anywhere with `admin` and the `STACK_PASSWORD` from `.env`.

On Windows it also adds a startup shortcut for Docker Desktop and, if needed, a firewall rule so other devices at home can connect. Add `-SkipSystem` to leave Windows settings alone.

To change something, open the **Settings** tile on Homepage. The page asks for your password once per browser, also when the apps don't. Editing `.env` and running the installer again does the same thing, and is safe at any time.

## Services

| Service | What it does | Port |
|---|---|---|
| [Homepage](https://gethomepage.dev/) | Dashboard with every app and a calendar | 7575 |
| [Seerr](https://github.com/seerr-team/seerr) | Request page for movies and shows, signs in with your Emby account | 5055 |
| [Emby](https://emby.media/) | Media server and player apps (some features need Emby Premiere) | 8096 |
| [Sonarr](https://sonarr.tv/) | Tracks TV shows and grabs new episodes | 8989 |
| [Radarr](https://radarr.video/) | Tracks movies | 7878 |
| [Lidarr](https://lidarr.audio/) | Tracks music artists and albums | 8686 |
| [Prowlarr](https://prowlarr.com/) | Manages indexers and shares them with the apps above | 9696 |
| [Bazarr](https://www.bazarr.media/) | Downloads subtitles | 6767 |
| [qBittorrent](https://www.qbittorrent.org/) | Torrent client | 8080 |
| [FlareSolverr](https://github.com/FlareSolverr/FlareSolverr) | Gets Prowlarr past Cloudflare checks on some indexers | internal |
| [Recyclarr](https://recyclarr.dev/) | Keeps good quality profiles in Sonarr and Radarr | internal |
| autologin | Opens Emby and Seerr from Homepage already signed in | 7576 |
| panel | Settings page: password, folders, languages, VPN, optional apps, backup and test buttons | 7577 |
| watchdog, [backup](https://github.com/offen/docker-volume-backup), [Watchtower](https://github.com/nicholas-fedor/watchtower) | Restart broken apps, nightly backup, security updates | none |

Off until you switch them on, on the Settings page or in `.env`:

| Service | What it does | Switch |
|---|---|---|
| [Tailscale](https://tailscale.com/) | Reach the server from outside your home, no open ports | `TS_AUTHKEY` |
| [Gluetun](https://github.com/qdm12/gluetun) | Sends qBittorrent's traffic through your VPN | `VPN_PROVIDER`, `VPN_WIREGUARD_KEY` |
| [Immich](https://immich.app/) | Photo backup from your phone | `ENABLE_IMMICH=true` |
| [Vaultwarden](https://github.com/dani-garcia/vaultwarden) | Password manager, needs Tailscale for HTTPS | `ENABLE_VAULTWARDEN=true` |

## Commands

On Linux and macOS use `./install.sh` instead of `.\install.ps1`.

| Command | What it does |
|---|---|
| `.\install.ps1` | Install, or apply changes from `.env` |
| `.\install.ps1 check` | Test every connection |
| `.\install.ps1 backup` | Back up the settings now |
| `.\install.ps1 update` | Back up, pull the newest version of this repo and its pinned images, restart, test |
| `.\install.ps1 restore <file>` | Go back to a backup. Current settings are moved aside, not deleted |

## Settings in `.env`

The Settings page changes these too, except `STACK_USER`, `CONFIG_ROOT`, `BIND_IP`, and the ports.

| Variable | Meaning |
|---|---|
| `STACK_USER`, `STACK_PASSWORD` | One login for all web UIs |
| `AUTO_LOGIN` | `true`: apps open from Homepage without a login. `false`: every app asks for the password |
| `DATA_ROOT` | Library and downloads. Keep it on one disk, or hardlinks can't work |
| `CONFIG_ROOT` | Where app settings live |
| `BACKUP_DIR`, `BACKUP_KEEP_DAYS` | Where backups go and for how long. Another disk is best |
| `TZ` | Time zone, for example `Europe/Istanbul` |
| `UI_LANGUAGE` | Dashboard and notification language, `tr` or `en` |
| `SUBTITLE_LANGUAGES` | Subtitle languages, the first one is preferred. Default `tr,en` |
| `PROWLARR_INDEXERS` | Indexers to add, comma separated. Leave empty to skip |
| `NTFY_TOPIC` | [ntfy](https://ntfy.sh/) topic for phone notifications. The installer makes one up; `off` disables them |
| `*_PORT` | Port each app uses on your machine |
| `BIND_IP` | `0.0.0.0` opens the apps to your home network, `127.0.0.1` keeps them on this machine |
| `HOMELAB_HOST` | Address used in dashboard links. Filled in with the machine's LAN address |

Change the password on the Settings page: it updates every app except Immich, where you change it yourself. If you edit `STACK_PASSWORD` in `.env` instead, change it by hand in qBittorrent and Emby too before you run the installer again.

When the apps don't start with the new settings, the page puts the previous ones back. They also stay in `.env.old-panel`.

## Folders

```
arr-stack/
├── install.ps1, install.sh   # start here
├── docker-compose.yml        # all services
├── docker-compose.vpn.yml    # added when a VPN is set
├── .env                      # your settings (not in git)
├── setup/                    # the scripts behind the installer
├── config/                   # app settings and databases
├── backups/                  # nightly backups of config/ and .env
└── data/
    ├── torrents/             # downloads
    ├── media/                # movies, tv, music: what Emby shows
    └── photos/               # Immich
```

## Good to know

**Versions.** Apps that keep a database are pinned to an exact version, so an upgrade never arrives overnight. Watchtower only installs rebuilds of the same version. Dependabot opens a pull request when a new version comes out; `update` installs what is in the repo.

**Backups** cover `config/` and `.env`, which includes your passwords. Movies, shows, and Immich photos are not included.

**Security.** The apps are reachable from your home network. Homepage has no login of its own, and with `AUTO_LOGIN=true` the apps don't ask for one at home either: anyone on your Wi-Fi can change settings and delete files. Turn that off on the Settings page (`AUTO_LOGIN=false`) if you don't want it. The Settings page itself always asks for the password. Don't forward these ports on your router; use Tailscale instead. The setup, backup, update, and watchdog containers can control Docker on the host.

**Your own changes.** The quality profiles are in `config/recyclarr/recyclarr.yml` and the dashboard in `config/homepage/`. Setup rewrites those files on each run until you delete their first line.

## Troubleshooting

Run `.\install.ps1 check` first. It names the connection that is broken.

```bash
docker compose ps              # what is running
docker logs arr-setup          # why setup failed, if it did
docker compose logs -f sonarr  # one app's logs
```

If qBittorrent login fails during setup, there is probably an older qBittorrent config with a different password in `config/qbittorrent`. Put that password in `STACK_PASSWORD`, or delete the folder and start again.

## Upgrading from the old layout

Versions before the installer had separate `downloads/` and `media/` folders. The apps remember those paths, so the clean way is a fresh setup that imports your existing library:

```bash
docker compose down
mv config config-old && mkdir config
mkdir -p data/media data/torrents
mv media/* data/media/ && mv downloads/* data/torrents/
./install.sh
```

Then use *Library Import* in Sonarr and Radarr on `/data/media/tv` and `/data/media/movies`.

## License and use

Only download content you have the right to download. Container images come from [LinuxServer.io](https://www.linuxserver.io/) and the projects listed above.
