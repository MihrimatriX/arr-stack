<#
Sets up the whole homelab. Safe to run again at any time.

  .\install.ps1                   install, or apply changes made in .env
  .\install.ps1 check             test every connection
  .\install.ps1 backup            back up the settings now
  .\install.ps1 update            back up, get new versions, restart, test
  .\install.ps1 restore <file>    put a backup from the backups folder back

  -SkipSystem   don't touch Windows settings (autostart shortcut, firewall)
#>
param(
    [ValidateSet('install', 'check', 'backup', 'update', 'restore')][string]$Command = 'install',
    [string]$File,
    [switch]$SkipSystem
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$tr = (Get-UICulture).TwoLetterISOLanguageName -eq 'tr' -or (Get-Culture).TwoLetterISOLanguageName -eq 'tr'
function T($Turkish, $English) { if ($tr) { $Turkish } else { $English } }
function Step($Text) { Write-Host "`n== $Text" -ForegroundColor Cyan }
function Warn($Text) { Write-Host "!  $Text" -ForegroundColor Yellow }
function Stop-Install($Text) { Write-Host "`n$Text" -ForegroundColor Red; exit 1 }
function Assert-Ok($Text) { if ($LASTEXITCODE -ne 0) { Stop-Install $Text } }

function Test-Docker {
    # native stderr would become a terminating error under 'Stop'
    $ErrorActionPreference = 'SilentlyContinue'
    docker info *> $null
    return $LASTEXITCODE -eq 0
}

function Start-DockerDesktop {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        Stop-Install (T "Docker Desktop kurulu değil. Şu komutla kur, bir kez aç, sonra bu script'i tekrar çalıştır:`n  winget install Docker.DockerDesktop" "Docker Desktop is not installed. Install it, open it once, then run this script again:`n  winget install Docker.DockerDesktop")
    }
    if (Test-Docker) { return }
    Write-Host (T 'Docker Desktop başlatılıyor...' 'Starting Docker Desktop...')
    $exe = Get-DockerDesktopPath
    if ($exe) { Start-Process $exe }
    foreach ($i in 1..60) { if (Test-Docker) { return }; Start-Sleep 3 }
    Stop-Install (T "Docker başlamadı. Docker Desktop'ı aç, 'Engine running' yazısını bekle ve tekrar dene." "Docker did not start. Open Docker Desktop, wait for 'Engine running' and try again.")
}

function Get-DockerDesktopPath {
    @("$env:ProgramFiles\Docker\Docker\Docker Desktop.exe", "$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe") |
        Where-Object { Test-Path $_ } | Select-Object -First 1
}

function Get-LanAddress {
    $route = Get-NetRoute -DestinationPrefix 0.0.0.0/0 | Sort-Object { $_.RouteMetric + $_.InterfaceMetric } | Select-Object -First 1
    if (-not $route) { Stop-Install (T 'Bilgisayar bir ağa bağlı değil.' 'This computer is not on a network.') }
    (Get-NetIPAddress -InterfaceIndex $route.InterfaceIndex -AddressFamily IPv4 | Select-Object -First 1).IPAddress
}

function Read-Env {
    $values = @{}
    foreach ($line in [IO.File]::ReadAllLines("$PSScriptRoot\.env")) { if ($line -cmatch '^([A-Z_]+)=(.*)$') { $values[$Matches[1]] = $Matches[2] } }
    $values
}

function Get-Ports($Settings) {
    $names = 'HOMEPAGE_PORT', 'AUTOLOGIN_PORT', 'PANEL_PORT', 'SEERR_PORT', 'EMBY_HTTP_PORT', 'SONARR_PORT', 'RADARR_PORT', 'LIDARR_PORT', 'PROWLARR_PORT', 'BAZARR_PORT', 'QBITTORRENT_WEBUI_PORT', 'QBITTORRENT_BT_PORT'
    if ($Settings.ENABLE_IMMICH -eq 'true') { $names += 'IMMICH_PORT' }
    if ($Settings.ENABLE_VAULTWARDEN -eq 'true') { $names += 'VAULTWARDEN_PORT' }
    foreach ($n in $names) { [pscustomobject]@{ Name = $n; Port = [int]$Settings[$n] } }
}

function Test-Ports($Settings) {
    $project = (docker compose config --format json | ConvertFrom-Json).name
    $ours = @(docker ps --filter "label=com.docker.compose.project=$project" --format '{{.Names}}|{{.Ports}}')
    $others = docker ps --format '{{.Names}}|{{.Ports}}' | Where-Object { $ours -notcontains $_ }
    $seen = @()
    $busy = foreach ($p in Get-Ports $Settings) {
        if ($seen -contains $p.Port) { "$($p.Name)=$($p.Port)  ($(T '.env içinde iki kez yazılmış' 'used twice in .env'))"; continue }
        $seen += $p.Port
        $container = $others | Where-Object { $_ -match ":$($p.Port)->" } | Select-Object -First 1
        if ($container) { "$($p.Name)=$($p.Port)  ($($container.Split('|')[0]))"; continue }
        if ($ours -match ":$($p.Port)->") { continue }
        $listener = Get-NetTCPConnection -State Listen -LocalPort $p.Port -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($listener) { "$($p.Name)=$($p.Port)  ($((Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue).ProcessName))" }
    }
    if ($busy) { Stop-Install ((T "Bu portlar dolu. .env dosyasında başka bir numara ver ve tekrar çalıştır:" 'These ports are taken. Pick other numbers in .env and run this again:') + "`n  " + ($busy -join "`n  ")) }
}

function Set-Autostart {
    $exe = Get-DockerDesktopPath
    if (-not $exe) { return }
    $link = Join-Path ([Environment]::GetFolderPath('Startup')) 'Homelab (Docker Desktop).lnk'
    if (-not (Test-Path $link)) {
        $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
        $shortcut.TargetPath = $exe
        $shortcut.Save()
    }
    Write-Host (T "Docker artık Windows oturumu açılınca başlayacak. Vazgeçersen şu kısayolu sil:`n  $link" "Docker now starts when you sign in to Windows. To undo, delete this shortcut:`n  $link")
}

function Set-Firewall($Settings) {
    if ($Settings.BIND_IP -eq '127.0.0.1') { return }
    $rule = 'Homelab (arr-stack)'
    $category = (Get-NetConnectionProfile | Where-Object IPv4Connectivity -ne 'Disconnected' | Select-Object -First 1).NetworkCategory
    $profileName = @{ Public = 'Public'; Private = 'Private'; DomainAuthenticated = 'Domain' }["$category"]
    $rules = Get-NetFirewallRule -Direction Inbound -Enabled True | Where-Object {
        ($_.DisplayName -eq $rule -or $_.DisplayName -match 'docker') -and ($_.Profile -eq 'Any' -or "$($_.Profile)" -match $profileName)
    }
    if ($rules | Where-Object Action -eq 'Block') {
        Warn (T "Windows güvenlik duvarında Docker'ı engelleyen bir kural var, diğer cihazlar bağlanamaz. 'Windows Güvenlik Duvarı > Gelen Kurallar' içinde 'docker' adlı engelleme kuralını sil." "A Windows Firewall rule blocks Docker, so other devices can't connect. Delete the blocking 'docker' rule under Windows Firewall > Inbound Rules.")
        return
    }
    if ($rules | Where-Object Action -eq 'Allow') { Write-Host (T "Güvenlik duvarı izni zaten var ($category ağ)." "The firewall already allows it ($category network)."); return }
    Write-Host (T 'Evdeki diğer cihazların bağlanabilmesi için güvenlik duvarına izin eklenecek. Windows onay isteyecek.' 'Adding a firewall rule so other devices at home can connect. Windows will ask for permission.')
    $ports = (Get-Ports $Settings | Where-Object Name -ne 'VAULTWARDEN_PORT').Port -join ','  # that one only answers on this machine
    $script = "New-NetFirewallRule -DisplayName '$rule' -Direction Inbound -Action Allow -Protocol TCP -LocalPort $ports -RemoteAddress LocalSubnet -Profile Any"
    try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile', '-Command', "`"$script`"" }
    catch { Warn (T "İzin verilmedi. Yönetici PowerShell'de şunu çalıştırabilirsin:`n  $script" "Not allowed. You can run this in an administrator PowerShell:`n  $script") }
}

function Invoke-Check([switch]$Notify) {
    Step (T 'Bağlantılar test ediliyor' 'Testing every connection')
    $extra = @(); if ($Notify) { $extra += '--notify' }
    docker compose run --rm -T tools python /setup/check.py @extra
    $script:checkFailed = $LASTEXITCODE -ne 0
}

function Start-Stack {
    Step (T 'Uygulamalar indiriliyor ve başlatılıyor (ilk sefer uzun sürer)' 'Downloading and starting the apps (slow the first time)')
    docker compose up -d --remove-orphans
    Assert-Ok (T 'Başlatılamadı, yukarıdaki hataya bak.' 'Could not start, see the error above.')
    Step (T 'Uygulamalar birbirine bağlanıyor' 'Connecting the apps to each other')
    if (docker ps -aq --filter name=^arr-setup$) { docker logs -f arr-setup; Start-Sleep 2 }
    if (docker ps -aq --filter name=^arr-setup$) { Warn (T "Bazı adımlar tamamlanamadı (yukarıda !! ile başlayan satırlar). Bu script'i tekrar çalıştırmak çoğu zaman yeterli." 'Some steps failed (lines starting with !! above). Running this script again usually fixes it.') }
}

function Backup-Settings {
    Step (T 'Ayarlar yedekleniyor (uygulamalar kısa süre durur)' 'Backing up settings (the apps stop briefly)')
    docker exec backup backup
    Assert-Ok (T 'Yedek alınamadı, bu yüzden devam etmiyorum.' 'The backup failed, so nothing else was done.')
}

Step (T 'Docker kontrol ediliyor' 'Checking Docker')
Start-DockerDesktop

if ($Command -ne 'install' -and -not (Test-Path .env)) { Stop-Install (T 'Önce kurulum yap: .\install.ps1' 'Install first: .\install.ps1') }

switch ($Command) {
    'check' { Invoke-Check; exit [int]$checkFailed }
    'backup' { Backup-Settings; exit 0 }
    'restore' {
        if (-not $File) { docker compose run --rm -T --no-deps tools python /setup/restore.py; exit 1 }
        Step (T "Yedek geri yükleniyor: $File" "Restoring $File")
        docker compose stop
        docker compose run --rm -T --no-deps tools python /setup/restore.py $File
        $restored = $LASTEXITCODE -eq 0
        Start-Stack
        Invoke-Check
        exit [int](-not $restored -or $checkFailed)
    }
    'update' {
        Backup-Settings
        Step (T 'Yeni sürümler alınıyor' 'Getting new versions')
        git pull --ff-only
        Assert-Ok (T 'git pull başarısız oldu. Yerel değişikliklerin olabilir: git status' 'git pull failed. You may have local changes: git status')
        # the script itself may have changed; new image versions download on start
        & "$PSScriptRoot\install.ps1" -SkipSystem:$SkipSystem
        exit $LASTEXITCODE
    }
}

Step (T 'Ayar dosyası (.env) hazırlanıyor' 'Preparing the settings file (.env)')
$fresh = -not (Test-Path .env)
docker run --rm -v "${PSScriptRoot}:/work" python:3-alpine python /work/setup/envfile.py /work --ip (Get-LanAddress)
Assert-Ok (T '.env hazırlanamadı.' 'Could not prepare .env.')
$settings = Read-Env
Test-Ports $settings

if (-not $SkipSystem) {
    Step (T 'Windows ayarları' 'Windows settings')
    Set-Autostart
    Set-Firewall $settings
}

Start-Stack
Invoke-Check -Notify:$fresh

$url = "http://$($settings.HOMELAB_HOST):$($settings.HOMEPAGE_PORT)"
Step (T 'Hazır' 'Ready')
Write-Host (T "Ana sayfa       : $url`nKullanıcı adı   : $($settings.STACK_USER)`nŞifre           : .env dosyasındaki STACK_PASSWORD" "Dashboard  : $url`nUser name  : $($settings.STACK_USER)`nPassword   : STACK_PASSWORD in the .env file")
if ($settings.NTFY_TOPIC -ne 'off') { Write-Host (T "Telefon bildirimi: ntfy uygulamasında şu konuya abone ol: $($settings.NTFY_TOPIC)" "Phone alerts: subscribe to this topic in the ntfy app: $($settings.NTFY_TOPIC)") }
Write-Host (T 'Ayrıntılı rehber : docs\rehber.html' 'Guide (Turkish): docs\rehber.html')
exit [int]$checkFailed
