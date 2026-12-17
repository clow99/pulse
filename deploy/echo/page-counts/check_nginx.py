"""Exercise the real Nginx maps on loopback, with a synthetic site and no live logs."""
import http.client
import re
import socket
import subprocess
import tempfile
import time
from pathlib import Path

from render import hosts, render


def check(gate):
    pages = hosts(gate)
    with tempfile.TemporaryDirectory(prefix="pulse-test-") as tmp:
        root = Path(tmp)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        directive = "access_log counts.log pulse_count if=$pulse_write;"
        servers = ""
        if not gate:
            for host in ("reaperci.dev", "reflexqr.com", "spectralhue.com", "txtratyping.com"):
                off = host == "spectralhue.com"
                servers += f"""
    server {{
        listen 127.0.0.1:{port};
        server_name {host} www.{host};
        default_type text/html;
        {'access_log off;' if off else 'access_log /dev/null; ' + directive}
        location / {{
            {directive if off else ''}
            return 200 "<!doctype html>";
        }}
    }}
"""
        conf = f"""
pid check.pid;
error_log error.log warn;
events {{}}
http {{
    {render(gate)}
    {'access_log off;' if gate else directive}
    server {{
        listen 127.0.0.1:{port};
        default_type text/html;
        location / {{
            {directive if gate else ''}
            if ($http_x_test = error) {{ return 404; }}
            if ($http_x_test = redirect) {{ return 302 /; }}
            if ($http_x_test = unchanged) {{ return 304; }}
            return 200 "<!doctype html>";
        }}
        location = /privacy {{
            {directive if gate else ''}
            default_type application/json;
            return 200 "{{}}";
        }}
    }}
    {servers}
}}
"""
        (root / "check.conf").write_text(conf)
        cmd = ["/usr/sbin/nginx", "-p", tmp + "/", "-e", "stderr", "-c", "check.conf"]
        subprocess.run([*cmd, "-t"], check=True)
        with subprocess.Popen([*cmd, "-g", "daemon off;"]) as server:
            try:
                for _ in range(100):
                    if server.poll() is not None:
                        raise RuntimeError("Nginx validation did not start")
                    try:
                        with socket.create_connection(("127.0.0.1", port), timeout=.1):
                            break
                    except OSError:
                        time.sleep(.02)
                def get(host, path="/", method="GET", **extra):
                    http = http_client(port)
                    headers = {
                        "Host": host, "User-Agent": "Mozilla/5.0 Test Browser",
                        "Accept": "text/html,application/xhtml+xml", "Sec-Fetch-Dest": "document",
                        "Sec-Fetch-Mode": "navigate", "Cookie": "ignore=private-example",
                        "Referer": "https://example.invalid/private-example",
                    }
                    http.request(method, path, headers=headers | extra)
                    response = http.getresponse()
                    response.read()
                    http.close()
                    return response.status

                expected = []
                for host, paths in pages.items():
                    for path in paths:
                        if path == "/privacy" and host not in ("reaperci.dev", "reflexqr.com", "spectralhue.com", "txtratyping.com"):
                            continue
                        assert get(host, path + "?q=private-example") == 200
                        expected.append(host + " " + path)
                first = next(iter(pages))
                get("www." + first, **{"X-Test": "unchanged"})
                expected.append(first + " /")
                get(first, **{"Sec-Fetch-Dest": "", "Sec-Fetch-Mode": ""})
                expected.append(first + " /")
                for headers in [
                    {"DNT": "1"}, {"Sec-GPC": "1"}, {"Purpose": "prefetch"},
                    {"Sec-Purpose": "prefetch;prerender"}, {"Next-Router-Prefetch": "1"},
                    {"RSC": "1"}, {"Accept": "*/*"}, {"Sec-Fetch-Dest": "iframe"},
                    {"User-Agent": "Googlebot/2.1"}, {"User-Agent": "curl/8"},
                    {"X-Test": "error"}, {"X-Test": "redirect"},
                ]:
                    get(first, **headers)
                for path in ["/privacy", "/login", "/account", "/api", "/u/private-example",
                             "/assets/main.js", "/org/123", "/%2F", "/?q=private-example"]:
                    get(first, path, method="HEAD" if path.startswith("/?") else "GET")
                get(first, method="POST")
                for name in ["sub." + first, "pulsewebanalytics.com", "cloud.gitreaper.dev",
                             "any2image.com", "cameronlow.com", "example.invalid"]:
                    get(name)
            finally:
                server.terminate()
                server.wait(timeout=5)
        rows = (root / "counts.log").read_text().splitlines()
        assert all(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d [a-z.0-9-]+ /[a-zA-Z0-9./_-]*", r)
                   for r in rows), "Unexpected fields"
        assert [r.split(" ", 1)[1] for r in rows] == expected, "Filter failed"
        print(f"{len(pages)} sites, {len(rows)} eligible responses, all exclusions passed")


def http_client(port):
    return http.client.HTTPConnection("127.0.0.1", port, timeout=3)


if __name__ == "__main__":
    check(False)
    check(True)
