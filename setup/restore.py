"""Puts a nightly backup back. The current settings are moved aside, not deleted.

docker compose run --rm tools python /setup/restore.py homelab-2026-01-31T04-00-00.tar.gz
"""
import os, shutil, sys, tarfile, time

CONFIG, ARCHIVE, PREFIX = "/config", "/archive", "backup/config/"


def main():
    files = sorted(f for f in os.listdir(ARCHIVE) if f.startswith("homelab-") and f.endswith(".tar.gz"))
    name = os.path.basename(sys.argv[1]) if len(sys.argv) > 1 else ""
    if name not in files:
        sys.exit("\n".join(["Which one?", *files]) if files else "No backups yet.")
    with tarfile.open(os.path.join(ARCHIVE, name)) as tar:
        members = []
        for m in tar:  # reads the whole archive first, so a damaged file fails before anything is moved
            m.name = m.name.lstrip("/")
            if m.name.startswith(PREFIX):
                m.name = m.name[len(PREFIX):]
                if m.islnk():
                    m.linkname = m.linkname.lstrip("/").removeprefix(PREFIX)
                members.append(m)
        if not members:
            sys.exit(f"{name} has no settings in it, nothing changed.")
        aside = os.path.join(CONFIG, f".before-restore-{time.strftime('%Y%m%d-%H%M%S')}")
        os.mkdir(aside)
        for entry in os.listdir(CONFIG):
            if not entry.startswith(".before-restore") and entry != ".gitkeep":
                shutil.move(os.path.join(CONFIG, entry), aside)
        tar.extractall(CONFIG, members, filter="tar")
    print(f"Restored {name}. The previous settings are in config/{os.path.basename(aside)}")


if __name__ == "__main__":
    main()
