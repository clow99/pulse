"""Render the same strict, data-minimizing page counter for both public gateways."""
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent
SITES = json.loads((BASE / "sites.json").read_text())["pages"]
GATE = "gitreaper.dev"
HOST_LOG = "/var/log/pulse-counts/pages.log"
GATE_LOG = "/tmp/pulse-pages.log"


def hosts(gate):
    return {host: paths for host, paths in SITES.items() if (host == GATE) == gate}


def render(gate=False):
    lines = []
    aliases = []
    for host, paths in hosts(gate).items():
        if not re.fullmatch(r"[a-z0-9.-]+", host) or "/" not in paths or len(set(paths)) != len(paths):
            raise ValueError("Invalid page count host")
        for authority in (host, "www." + host):
            aliases.append(f'    "{authority}" "{host}";')
        for path in paths:
            if not re.fullmatch(r"/[A-Za-z0-9./_-]*", path) or ".." in path or "//" in path:
                raise ValueError("Invalid public route")
            lines.append(f'    "{host}{path}" "{host} {path}";')
    # Never interpolate a request variable into the log. The only page values
    # come from the literal table. Retain the UTC offset for DST transitions.
    return r"""# Pulse page counts. No IP, cookie, query, user agent, referrer or visit ID.
map $time_iso8601 $pulse_minute {
    default "";
    "~^(?<pulse_clock>[0-9-]+T[0-9]+:[0-9]+):[0-9]+(?<pulse_tz>[+-][0-9]+:[0-9]+)$" $pulse_clock$pulse_tz;
}
map $request_uri $pulse_original_path {
    default "";
    "~^(?<pulse_path>/[A-Za-z0-9./_-]*)(?:[?]|$)" $pulse_path;
}
map $host $pulse_host {
    default "";
""" + "\n".join(aliases) + r"""
}
map "$pulse_host$pulse_original_path" $pulse_page {
    default "";
""" + "\n".join(lines) + r"""
}
map $http_user_agent $pulse_client {
    default 1;
    "" 0;
    ~*(bot|crawler|spider|preview|slurp|scanner|headless|lighthouse|monitor|uptime|curl|wget|python|scrapy|httpclient|fetcher|facebookexternalhit|pingdom|^node$|^Go-http-client) 0;
}
map "$http_sec_fetch_dest:$http_sec_fetch_mode:$http_accept" $pulse_document {
    default 0;
    ~*^document:(navigate)?:.*text/html 1;
    ~*^::.*text/html 1;
}
map "$http_dnt$http_sec_gpc$http_purpose$http_sec_purpose$http_x_purpose$http_x_moz$http_next_router_prefetch$http_next_router_segment_prefetch$http_rsc$http_x_middleware_prefetch" $pulse_suppressed {
    default 1;
    "" 0;
    "0" 0;
    "00" 0;
}
map "$status:$sent_http_content_type" $pulse_html {
    default 0;
    "~*^200:text/html(?:;|$)" 1;
    ~^304: 1;
}
map "$request_method:$pulse_html:$pulse_document:$pulse_suppressed:$pulse_client" $pulse_eligible {
    default 0;
    "GET:1:1:0:1" $pulse_page;
}
map $pulse_host $pulse_write {
    "" 0;
    default $pulse_eligible;
}
log_format pulse_count '$pulse_minute $pulse_page';
"""


def log_directive(gate=False):
    return f"access_log {GATE_LOG if gate else HOST_LOG} pulse_count if=$pulse_write;"


if __name__ == "__main__":
    print(render(), log_directive(), sep="\n")
