# First-party page counts on Echo

The 18 public sites in `sites.json` use server-side page counts. The workspace checksum pins the installation to its original organization. The **Sites → Setup** dialog lists each site's public paths, its most recent delivery and troubleshooting steps. These settings do not apply to other workspaces, even if the same domain is registered elsewhere.

## What reaches Pulse

Nginx emits a minute with its UTC offset and a literal site and path from the approved table. The collector normalizes the minute to UTC and creates a pageview without a visit ID. No browser code, cookies, referrers, user agents, IP addresses, queries, search terms, form contents, campaign data or profile IDs enter the Pulse feed. Existing operational logs are separate.

The counter accepts public HTML document GETs that return 200 or 304. It excludes redirects, errors, uptime HEAD requests, common robots, prefetches, private paths, DNT and Global Privacy Control. Request headers are used for filtering only. A reload can count twice across two requests. Cached pages and client-side route changes may never reach the origin. The results measure page loads. They cannot establish people, sessions, funnels, revenue or Web Vitals.

The host counter uses a seven-rotation buffer in `/var/log/pulse-counts`. GitReaper's separate gateway uses a bounded rotation in its private tmpfs. A gateway restart can lose unimported records. The user service checks both sources every 45 seconds. Only the app container connects to the database. No new port, application credential or schema migration is required. The service runs under the existing Echo operator account with Docker access, so protect its program files from other writers.

`collect.py` checkpoints a file only after a successful insert. A deterministic row ID based on file identity, first record and byte offset makes retries idempotent. It has no link to a visitor. A paused or deleted site skips imports. The logging rule continues to count anonymous requests until removed. Imported pageviews follow Pulse's existing retention behavior.

## Validation

Run these in the deployment directory. The loopback test requires Nginx on Linux. The final checks require the existing Echo runtime.

```sh
python3 -B -m unittest
python3 -B check_nginx.py
python3 -B collect.py --check
systemctl --user is-active pulse-counts.service
journalctl --user -u pulse-counts.service -n 8 --no-pager
```

A verification visit with JavaScript disabled should appear once on the correct site within two minutes. Check the host and path in **Sites → Setup**. Replaying an unchanged window should leave the total unchanged.

## Installation and updates

This deployment runs separately from Pulse's web image. The host and GitReaper installers are scoped to the reviewed December 17, 2026 routing layout and refuse to reapply. Deploying Pulse again does not require another Nginx reload.

1. Stage the files in a private version directory under `~/.local/share/pulse-counts`. Run the tests, `python3 -B package.py` and `bash -n install-host.sh`. Verify the generated checksums against the reviewed build. The host maps apply to 17 sites. Four sites have their own log policies and require a second count directive in the appropriate context.
2. For a first installation, run the verified `install-host.sh` as the Nginx administrator and `bash gate.sh --install` as the gateway owner. Both installers validate Nginx and keep private backups. The GitReaper gateway uses a bind mount so the installer preserves the file inode.
3. Point `~/.local/share/pulse-counts/current` to the verified version. Install `pulse-counts.service` under `~/.config/systemd/user` and run `systemctl --user daemon-reload` and `systemctl --user enable --now pulse-counts.service`. Check that user lingering is enabled. For collector-only updates, test the new version with `--check`, switch the version link, and restart only that user service. Keep the offsets in `~/.local/state/pulse-counts`.
4. For coverage changes, review the exact paths, regenerate both maps and retest. Update the host, gateway, importer and Pulse manifest together. The original four sites and any unapproved domains stay outside this feed.

## Rollback

To suspend imports, stop the user service. For a collector rollback, point the version link at its previous target before restarting. To suspend logging, remove only the Pulse count directives and maps, validate each Nginx instance and gracefully reload it. Preserve unrelated changes made since installation. Reference snapshots are under `/var/backups/pulse-page-counts-20261217` and `~/.local/state/pulse-counts/gate-before-20261217`. Keep those snapshots private. Verify the public sites and remove the dedicated log rotation rule only when it is no longer used. A web image rollback alone does not stop the server-side feed.
