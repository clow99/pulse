#!/bin/bash
# GitReaper's Cloudflare origin uses its own unprivileged Nginx gateway.
# Preserve the bind-mounted inode and never inspect or output other directives.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
container=gitreaper-launch-prelaunch-1
gate=/home/cam/projects/active/gitreaper-launch/marketing-prelaunch/gate.conf
test "$(id -un)" = cam
test -f "$gate" && test ! -L "$gate" && test -O "$gate" && test -w "$gate" || exit 1
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/etc/nginx/nginx.conf"}}{{.Source}}{{end}}{{end}}' "$container")" = "$gate"
grep -noE '^http \{[[:space:]]*$' "$gate" | grep -q '^7:'
grep -noE '^  access_log off;[[:space:]]*$' "$gate" | grep -q '^8:'
grep -noE '^    location / \{[[:space:]]*$' "$gate" | grep -q '^33:'
test -s gate-maps.conf
check() { docker exec "$container" nginx -t -q >/dev/null 2>&1; }
reload() { docker exec "$container" nginx -s reload >/dev/null 2>&1; }
public() {
    test "$(curl -sS --max-time 10 -H 'Host: gitreaper.dev' -H 'DNT: 1' -o /dev/null -w '%{http_code}' http://127.0.0.1:3023/)" = 200
}
check
public
test "$1" = --install
backup="$HOME/.local/state/pulse-counts/gate-before-20261217"
test ! -e "$backup"
install -d -m 0700 "$backup"
cp -p -- "$gate" "$backup/original"
restore() {
    trap - ERR INT TERM
    cp -- "$backup/original" "$gate"
    check && reload
    echo "Restored GitReaper's previous gateway rules"
}
trap 'restore; exit 1' ERR INT TERM
sed -e '7r gate-maps.conf' -e '33a\      access_log /tmp/pulse-pages.log pulse_count if=$pulse_write;' "$backup/original" > "$gate"
check
reload
sleep 1
public
docker exec "$container" test -f /tmp/pulse-pages.log
trap - ERR INT TERM
echo "GitReaper counter installed. Nginx passed validation and the marketing site responded."
