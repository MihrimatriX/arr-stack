#!/usr/bin/env bash
# Sets up the whole homelab on Linux or macOS. Safe to run again at any time.
#
#   ./install.sh                   install, or apply changes made in .env
#   ./install.sh check             test every connection
#   ./install.sh backup            back up the settings now
#   ./install.sh update            back up, get new versions, restart, test
#   ./install.sh restore <file>    put a backup from the backups folder back
set -euo pipefail
cd "$(dirname "$0")"

case "${LC_ALL:-${LANG:-}}" in tr*) tr=1 ;; *) tr= ;; esac
t() { if [ -n "$tr" ]; then echo "$1"; else echo "$2"; fi; }
step() { printf '\n\033[36m== %s\033[0m\n' "$*"; }
warn() { printf '\033[33m!  %s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }
env_value() { sed -n "s/^$1=//p" .env; }

lan_address() {
  if command -v ip >/dev/null; then
    ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p'
  else
    ipconfig getifaddr "$(route -n get default | sed -n 's/.*interface: //p')"  # macOS
  fi
}

check() {
  step "$(t 'Bağlantılar test ediliyor' 'Testing every connection')"
  docker compose run --rm -T tools python /setup/check.py "$@"
}

start_stack() {
  step "$(t 'Uygulamalar indiriliyor ve başlatılıyor (ilk sefer uzun sürer)' 'Downloading and starting the apps (slow the first time)')"
  docker compose up -d --remove-orphans
  step "$(t 'Uygulamalar birbirine bağlanıyor' 'Connecting the apps to each other')"
  if [ -n "$(docker ps -aq --filter name=^arr-setup$)" ]; then docker logs -f arr-setup || true; sleep 2; fi
  if [ -n "$(docker ps -aq --filter name=^arr-setup$)" ]; then
    warn "$(t "Bazı adımlar tamamlanamadı (yukarıda !! ile başlayan satırlar). Bu script'i tekrar çalıştırmak çoğu zaman yeterli." 'Some steps failed (lines starting with !! above). Running this script again usually fixes it.')"
  fi
}

backup() {
  step "$(t 'Ayarlar yedekleniyor (uygulamalar kısa süre durur)' 'Backing up settings (the apps stop briefly)')"
  docker exec backup backup || die "$(t 'Yedek alınamadı, bu yüzden devam etmiyorum.' 'The backup failed, so nothing else was done.')"
}

check_ports() {
  local project used name port owner busy= seen=" "
  project=$(docker compose config --format json | sed -n 's/^  "name": "\(.*\)",*$/\1/p')
  used=$(docker ps --format '{{.Label "com.docker.compose.project"}}|{{.Names}}|{{.Ports}}')
  for name in HOMEPAGE_PORT AUTOLOGIN_PORT PANEL_PORT SEERR_PORT EMBY_HTTP_PORT SONARR_PORT RADARR_PORT LIDARR_PORT PROWLARR_PORT BAZARR_PORT \
              QBITTORRENT_WEBUI_PORT QBITTORRENT_BT_PORT $([ "$(env_value ENABLE_IMMICH)" = true ] && echo IMMICH_PORT) \
              $([ "$(env_value ENABLE_VAULTWARDEN)" = true ] && echo VAULTWARDEN_PORT); do
    port=$(env_value "$name")
    if [[ $seen == *" $port "* ]]; then
      busy+=$'\n'"  $name=$port ($(t '.env içinde iki kez yazılmış' 'used twice in .env'))"
      continue
    fi
    seen+="$port "
    owner=$(grep -F ":$port->" <<<"$used" | head -n1 || true)
    if [ -n "$owner" ]; then
      [ "${owner%%|*}" = "$project" ] || busy+=$'\n'"  $name=$port ($(cut -d'|' -f2 <<<"$owner"))"
    elif (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
      busy+=$'\n'"  $name=$port"
    fi
  done
  [ -z "$busy" ] || die "$(t 'Bu portlar dolu. .env dosyasında başka bir numara ver ve tekrar çalıştır:' 'These ports are taken. Pick other numbers in .env and run this again:')$busy"
}

command=${1:-install}
case "$command" in install|check|backup|update|restore) ;; *) sed -n '2,8p' "$0"; exit 1 ;; esac

step "$(t 'Docker kontrol ediliyor' 'Checking Docker')"
command -v docker >/dev/null || die "$(t 'Docker kurulu değil. Kurulum: https://docs.docker.com/engine/install/' 'Docker is not installed: https://docs.docker.com/engine/install/')"
docker info >/dev/null 2>&1 || die "$(t "Docker'a erişilemiyor. Çalıştığından ve kullanıcının docker grubunda olduğundan emin ol:" "Can't reach Docker. Make sure it runs and you are in the docker group:")
  sudo systemctl enable --now docker && sudo usermod -aG docker $USER"
docker compose version >/dev/null 2>&1 || die "$(t 'Docker Compose eklentisi eksik (docker-compose-plugin).' 'The Docker Compose plugin is missing (docker-compose-plugin).')"
if [ "$command" != install ] && [ ! -f .env ]; then die "$(t 'Önce kurulum yap: ./install.sh' 'Install first: ./install.sh')"; fi

case "$command" in
  check) check; exit ;;
  backup) backup; exit ;;
  restore)
    [ -n "${2:-}" ] || { docker compose run --rm -T --no-deps tools python /setup/restore.py; exit 1; }
    step "$(t "Yedek geri yükleniyor: $2" "Restoring $2")"
    docker compose stop
    failed=0
    docker compose run --rm -T --no-deps tools python /setup/restore.py "$2" || failed=1
    start_stack
    check || failed=1
    exit $failed ;;
  update)
    backup
    step "$(t 'Yeni sürümler alınıyor' 'Getting new versions')"
    git pull --ff-only
    exec ./install.sh ;;  # the script itself may have changed; new image versions download on start
esac

step "$(t 'Ayar dosyası (.env) hazırlanıyor' 'Preparing the settings file (.env)')"
fresh=; [ -f .env ] || fresh=--notify
ip=$(lan_address); [ -n "$ip" ] || die "$(t 'Bilgisayar bir ağa bağlı değil.' 'This computer is not on a network.')"
docker run --rm -v "$PWD:/work" python:3-alpine python /work/setup/envfile.py /work --ip "$ip" --uid "$(id -u)" --gid "$(id -g)"
check_ports

if command -v systemctl >/dev/null && ! systemctl is-enabled --quiet docker 2>/dev/null; then
  warn "$(t 'Docker açılışta başlamıyor. Şunu çalıştır: sudo systemctl enable docker' 'Docker does not start at boot. Run: sudo systemctl enable docker')"
fi

start_stack
failed=0; check $fresh || failed=1

step "$(t 'Hazır' 'Ready')"
url="http://$(env_value HOMELAB_HOST):$(env_value HOMEPAGE_PORT)"
t "Ana sayfa     : $url
Kullanıcı adı : $(env_value STACK_USER)
Şifre         : .env dosyasındaki STACK_PASSWORD" "Dashboard : $url
User name : $(env_value STACK_USER)
Password  : STACK_PASSWORD in the .env file"
topic=$(env_value NTFY_TOPIC)
[ "$topic" = off ] || t "Telefon bildirimi: ntfy uygulamasında şu konuya abone ol: $topic" "Phone alerts: subscribe to this topic in the ntfy app: $topic"
t "Ayrıntılı rehber: docs/rehber.html" "Guide (Turkish): docs/rehber.html"
exit $failed
