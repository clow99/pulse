"""Build a standalone reviewed host installer. No external config or credentials."""
import hashlib
from render import BASE, log_directive, render

if __name__ == "__main__":
    source = (BASE / "host.sh").read_text()
    body = source.replace("@@PULSE_MAPS@@", render().rstrip()).replace("@@PULSE_DIRECTIVE@@", log_directive())
    for name, script in (("install-host.sh", body), ("gate-maps.conf", render(True))):
        target = BASE / name
        target.write_bytes(script.encode())
        print(hashlib.sha256(script.encode()).hexdigest(), name)
