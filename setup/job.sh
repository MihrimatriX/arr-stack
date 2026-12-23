#!/bin/sh
# Carries out one action of the settings page. control.py starts it in a container of its own, in the project folder.
# Exit code 3: refused, nothing was touched. 4: it didn't work, the previous settings are back. The page explains both.
set -e
value() { sed -n "s/^$1=//p" "$2"; }
up() { docker compose up -d --remove-orphans; }
check() { docker compose run --rm -T tools python /setup/check.py; }

case "$1" in
  apply)
    [ -f .env.new ] || { echo "no .env.new"; exit 1; }
    # Try the folders first: a drive that isn't there would stop the stack halfway
    if ! docker compose --env-file .env.new run --rm -T --no-deps --entrypoint true tools; then
      rm .env.new
      exit 3
    fi
    password=$(value STACK_PASSWORD .env.new)
    if [ "$password" != "$(value STACK_PASSWORD .env)" ]; then
      NEW_PASSWORD=$password docker compose run --rm -T -e NEW_PASSWORD tools python /setup/bootstrap.py password
    fi
    old=.env.old-panel  # the settings from before, in case you want them back
    (umask 077; cp .env "$old")
    cat .env.new > .env  # keeps the file itself, the backup container has it mounted
    rm .env.new
    if ! up; then
      echo "!! back to the previous settings"
      { grep -v '^STACK_PASSWORD=' "$old"; echo "STACK_PASSWORD=$password"; } > .env  # that one is changed already
      up || true  # twice: the first one tidies up what was left half done, and can leave a container stopped
      up
      exit 4
    fi
    docker compose logs -f --no-log-prefix arr-setup || true  # it deletes itself when everything worked
    check ;;
  backup) docker compose exec -T backup backup ;;
  check) check ;;
  *) exit 2 ;;
esac
