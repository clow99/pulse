"""Import only Pulse's minimized count files. Never open general web logs."""
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

from render import BASE, GATE, HOST_LOG, hosts

SITE_LIST = json.loads((BASE / "sites.json").read_text())
PROGRAM = (BASE / "write.mjs").read_text()
CONTAINER = "gitreaper-launch-prelaunch-1"
STATE = Path.home() / ".local/state/pulse-counts"
BATCH = 500
# Names are fixed. Rotation only touches the dedicated, anonymous count stream.
GATE_STREAM = """
set -eu
cd /tmp
f=pulse-pages.log
if [ ! -f "$f" ]; then exit 3; fi
if [ "$(wc -c < "$f")" -ge 524288 ] && [ ! -e "$f.1" ]; then
    mv "$f" "$f.1"
    nginx -s reopen
fi
for name in "$f.1" "$f"; do
    test -f "$name" || continue
    test ! -L "$name" || exit 4
    stat -c '%d:%i' "$name"
    cat "$name"
    printf '\\000'
done
"""


def execute(args, data=None):
    return subprocess.run(args, input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          check=True, timeout=30).stdout


def write(rows):
    payload = json.dumps({**SITE_LIST, "rows": rows}).encode()
    result = execute(["/usr/bin/docker", "exec", "-i", "pulse", "node", "--input-type=module",
                      "-e", PROGRAM], payload)
    stats = json.loads(result)
    if sum(stats[k] for k in ("inserted", "duplicates", "skipped")) != len(rows):
        raise RuntimeError("Unexpected import result")
    if rows or stats["active"] != len(SITE_LIST["pages"]):
        print(json.dumps(stats), flush=True)
    return stats


def parse(line, allowed):
    minute, hostname, path = line.decode("ascii").removesuffix("\n").split(" ")
    if path not in allowed.get(hostname, ()) or not re.fullmatch(
            r"\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d", minute):
        raise ValueError("Invalid counter record")
    return int(datetime.fromisoformat(minute).timestamp() // 60), hostname, path


def consume(stream, identity, gate, offsets, commit, send=write):
    first = stream.readline(256)
    if not first.endswith(b"\n"):
        return
    source = ("gate:" if gate else "host:") + identity
    key = hashlib.sha256(source.encode() + first).hexdigest()
    start = offsets.get(key, 0)
    if stream.seek(0, os.SEEK_END) < start:
        raise RuntimeError("Unexpected truncation of page counter")
    stream.seek(start)
    allowed = hosts(gate)
    rejected = 0
    while True:
        rows = []
        end = stream.tell()
        for _ in range(BATCH):
            at = stream.tell()
            line = stream.readline(256)
            if not line.endswith(b"\n"):
                if len(line) >= 256:
                    raise RuntimeError("Oversized page counter record")
                break
            end = stream.tell()
            try:
                minute, hostname, pathname = parse(line, allowed)
            except (ValueError, OverflowError):
                rejected += 1
                continue
            # A retry key for this file position, independent of any visitor or request headers.
            digest = hashlib.sha256(f"{key}:{at}".encode()).hexdigest()
            rows.append({"id": "count-" + digest, "minute": minute,
                         "hostname": hostname, "pathname": pathname})
        if rows:
            send(rows)
        if end == start:
            break
        # Advance only after the database commits. A crash before this line replays safely.
        offsets[key] = end
        commit()
        start = end
        if stream.tell() != end:
            break
    if rejected:
        print(f"Rejected {rejected} invalid counter records", flush=True)
    return key


def process_host(run):
    path = Path(HOST_LOG)
    if not path.is_file():
        raise FileNotFoundError("Host counter not enabled")
    for log in sorted(path.parent.glob("pages.log*")):
        if log.is_symlink() or not re.fullmatch(r"pages\.log(?:\.[0-9]+|-[0-9]{8})?", log.name):
            continue
        with log.open("rb") as stream:
            info = os.fstat(stream.fileno())
            run(stream, f"{info.st_dev}:{info.st_ino}", False)


def process_gate(run):
    result = execute(["/usr/bin/docker", "exec", CONTAINER, "sh", "-c", GATE_STREAM])
    for chunk in result.split(b"\0"):
        if not chunk:
            continue
        identity, records = chunk.split(b"\n", 1)
        if not re.fullmatch(rb"\d+:\d+", identity):
            raise ValueError("Invalid gate stream")
        run(io.BytesIO(records), identity.decode(), True)
    # Keep the old inode for at least one complete poll after Nginx reopens it.
    execute(["/usr/bin/docker", "exec", CONTAINER, "sh", "-c",
             'cd /tmp && if [ -f pulse-pages.log ] && [ -f pulse-pages.log.1 ]; then '
             'find . -maxdepth 1 -name pulse-pages.log.1 -type f -mmin +2 -delete; fi'])


def collect(sources):
    STATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    file = STATE / "offsets.json"
    offsets = json.loads(file.read_text()) if file.exists() else {}

    def commit():
        temp = file.with_suffix(".tmp")
        temp.write_text(json.dumps(offsets))
        temp.replace(file)

    seen = set()

    def run(*args):
        key = consume(*args, offsets, commit)
        if key:
            seen.add(key)

    failures = []
    for source in sources:
        try:
            source(run)
        except Exception as exc:
            # Keep exception details, DNS, process output and raw records out of the journal.
            failures.append(f"{source.__name__}: {type(exc).__name__}")
    if failures:
        raise RuntimeError(", ".join(failures))
    if len(sources) == 2 and len(offsets) > len(seen) + 32:
        for key in set(offsets) - seen:
            del offsets[key]
        commit()


if __name__ == "__main__":
    args = set(sys.argv[1:])
    if args == {"--check"}:
        print(json.dumps(write([])))
    else:
        if args - {"--gate-only", "--once"}:
            raise SystemExit("Use --check, or [--gate-only] [--once]")
        selected = [process_gate] if "--gate-only" in args else [process_host, process_gate]
        if "--once" in args:
            collect(selected)
            raise SystemExit(0)
        while True:
            try:
                collect(selected)
            except Exception as exc:
                print(str(exc) if type(exc) is RuntimeError else type(exc).__name__, flush=True)
            time.sleep(45)
