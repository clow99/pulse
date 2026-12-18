// Pulse Next integration. Keep in sync with integrations/next in Pulse.
const VISIT = "pulse.visit.v1";
const CHOICE = "pulse.analytics.v1";
const VISIT_MS = 30 * 60 * 1000;
const VITALS = new Set(["LCP", "CLS", "INP", "FCP", "TTFB"]);
const ERRORS = new Set(["script_error", "type_error", "range_error", "syntax_error", "reference_error", "promise_rejection"]);

export function preference() {
  if (typeof window === "undefined") return "off";
  try {
    if (navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl)
      return "blocked";
    return localStorage.getItem(CHOICE) === "yes" ? "on" : "off";
  } catch {
    return "blocked";
  }
}

export function choose(enabled) {
  try {
    if (enabled) localStorage.setItem(CHOICE, "yes");
    else localStorage.removeItem(CHOICE);
    sessionStorage.removeItem(VISIT);
  } catch {
    // Storage may be disabled. Without an explicit choice, send nothing.
  }
  window.dispatchEvent(new Event(CHOICE));
}

export function subscribe(notify) {
  const changed = () => {
    if (preference() !== "on") {
      try { sessionStorage.removeItem(VISIT); } catch {}
    }
    notify();
  };
  window.addEventListener(CHOICE, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(CHOICE, changed);
    window.removeEventListener("storage", changed);
  };
}

function visitId() {
  const now = Date.now();
  const visit = JSON.parse(sessionStorage.getItem(VISIT) || "null");
  const id = visit?.id && now >= visit.at && now - visit.at < VISIT_MS
    ? visit.id : crypto.randomUUID();
  sessionStorage.setItem(VISIT, JSON.stringify({ id, at: now }));
  return id;
}

// Rebuild every record from a fixed vocabulary on BOTH sides of the relay.
export function signal(site, input) {
  if (!input || !site.paths.includes(input.path)) return null;
  const { path, kind, name, value } = input;
  if (kind === "pageview") return { path, kind };
  if (kind === "error" && (ERRORS.has(name) || site.errors.includes(name))) return { path, kind, name };
  if (kind === "action" && site.actions.includes(name)) {
    if (name === "job_completed" && Number.isFinite(value) && value >= 0 && value <= 86400000)
      return { path, kind, name, value: Math.round(value) };
    return { path, kind, name };
  }
  if (kind === "web_vital" && VITALS.has(name) && Number.isFinite(value) && value >= 0 && value < 86400000)
    return { path, kind, name, value: name === "CLS" ? Math.round(value * 1000) / 1000 : Math.round(value) };
  return null;
}

let active;
export function action(name, duration) {
  active?.send("action", name, duration);
}
export function failure(code) {
  active?.send("error", code);
}

export function startPulse(site, landing = location.pathname) {
  active?.stop();
  const lastError = new Map();
  const vitals = new Set();
  function send(kind, name, value, path = location.pathname) {
    try {
      if (!site.origins.includes(location.origin) || preference() !== "on" || !site.paths.includes(location.pathname)) return;
      const record = signal(site, { kind, path, name, value });
      if (!record) return;
      void fetch("/api/pulse", {
        method: "POST", credentials: "omit", keepalive: true, referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...record, visitId: visitId() }),
      }).catch(() => {});
    } catch {
      // An unavailable tracker must never fail a user action.
    }
  }
  function capture(code) {
    const now = Date.now();
    if (now - (lastError.get(code) ?? 0) < 10000) return;
    lastError.set(code, now);
    send("error", code);
  }
  function onError(event) {
    const error = event.error;
    capture(error instanceof TypeError ? "type_error" : error instanceof RangeError ? "range_error"
      : error instanceof SyntaxError ? "syntax_error" : error instanceof ReferenceError ? "reference_error" : "script_error");
  }
  function onRejection() { capture("promise_rejection"); }
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const instance = {
    send,
    page(path) {
      send("pageview", undefined, undefined, path);
    },
    vital({ name, value, id }) {
      if (active !== instance || vitals.has(id ?? name)) return;
      vitals.add(id ?? name);
      send("web_vital", name, value, landing);
    },
    stop() {
      if (active === instance) active = undefined;
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    },
  };
  active = instance;
  return instance;
}
