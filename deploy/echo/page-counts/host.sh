#!/bin/bash
# Generated with package.py. Install only the anonymous, allowlisted page counter.
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
test "$(id -u)" = 0 || { echo "This installation needs Echo's Nginx administrator."; exit 1; }
cd /etc/nginx/sites-available
conf=/etc/nginx/conf.d/pulse-page-counts.conf
rotate=/etc/logrotate.d/pulse-page-counts
backup=/var/backups/pulse-page-counts-20261217
sites=(reaperci.dev reflexqr.com spectralhue.com txtratyping.com)
check() { nginx -t -q >/dev/null 2>&1; }
restore() {
    trap - ERR INT TERM
    echo "Restoring the previous site rules"
    for site in "${sites[@]}"; do
        cp -a -- "$backup/$site" "$site"
    done
    if test -f "$conf"; then mv -- "$conf" "$backup/counter.conf"; fi
    if test -f "$rotate"; then mv -- "$rotate" "$backup/logrotate"; fi
    check && systemctl reload nginx
}
check || { echo "Existing Nginx configuration did not pass validation. No changes."; exit 1; }
test -f "$conf" && { echo "Pulse counter already installed."; exit 1; }
test ! -e "$rotate" && test ! -e "$backup" && test ! -e /var/log/pulse-counts || {
    echo "An earlier installation exists. Check before continuing."; exit 1;
}
for site in "${sites[@]}"; do
    test -f "$site" && test ! -L "$site" && test "$site" -ef "../sites-enabled/$site" || exit 1
done
# Only insert beside a known log directive, or within the site's log-disabled root location.
# No header, proxy, TLS, caching, or routing directives are replaced.
grep -nE '^[[:space:]]*access_log /var/log/nginx/reaperci-marketing\.access\.log([[:space:]]|;)' reaperci.dev | grep -q '^28:'
grep -nE '^[[:space:]]*access_log /var/log/nginx/reflexqr-public-access\.log([[:space:]]|;)' reflexqr.com | grep -q '^53:'
grep -nE '^[[:space:]]*access_log off;[[:space:]]*$' spectralhue.com | grep -q '^25:'
grep -nE '^[[:space:]]*location / \{[[:space:]]*$' spectralhue.com | grep -q '^26:'
grep -nE '^[[:space:]]*access_log /var/log/nginx/txtratyping\.com\.access\.log([[:space:]]|;)' txtratyping.com | grep -q '^5:'
getent group cam >/dev/null
install -d -m 0700 "$backup"
cp -a -- "${sites[@]}" "$backup/"
trap 'restore; exit 1' ERR INT TERM
install -d -o root -g cam -m 0750 /var/log/pulse-counts
install -m 0640 -o www-data -g cam /dev/null /var/log/pulse-counts/pages.log
cat > "$rotate" <<'ROTATE'
/var/log/pulse-counts/pages.log {
    daily
    maxsize 16M
    rotate 7
    missingok
    notifempty
    nocompress
    create 0640 www-data cam
    postrotate
        /usr/sbin/nginx -s reopen
    endscript
}
ROTATE
logrotate -d "$rotate" >/dev/null 2>&1
cat > "$conf" <<'COUNTS'
@@PULSE_MAPS@@
@@PULSE_DIRECTIVE@@
COUNTS
sed -i '28a\    @@PULSE_DIRECTIVE@@' reaperci.dev
sed -i '53a\  @@PULSE_DIRECTIVE@@' reflexqr.com
sed -i '26a\        @@PULSE_DIRECTIVE@@' spectralhue.com
sed -i '5a\    @@PULSE_DIRECTIVE@@' txtratyping.com
check
systemctl reload nginx
systemctl is-active --quiet nginx
trap - ERR INT TERM
echo "Pulse page counts enabled. Nginx passed validation and reloaded."
