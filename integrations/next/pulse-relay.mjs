// Server only. Never import this module from a client component.
import { signal } from "./pulse.mjs";

export function createRelay(site) {
  return async function POST(request) {
    const token = process.env.PULSE_SITE_TOKEN;
    const respond = (status) => new Response(null, { status });
    if (process.env.NEXT_PUBLIC_PULSE_ENABLED !== "true" || !token) return respond(204);
    const origin = request.headers.get("origin");
    if (!site.origins.includes(origin)) return respond(403);
    if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return respond(204);
    if (request.headers.get("content-type") !== "application/json") return respond(415);
    const length = Number(request.headers.get("content-length"));
    if (!Number.isInteger(length) || length <= 0 || length > 1024) return respond(413);
    const input = await request.json().catch(() => null);
    const entry = signal(site, input);
    if (!entry || typeof input.visitId !== "string" ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.visitId))
      return respond(400);
    const { path, kind, name, value } = entry;
    const isEvent = kind === "action" || kind === "error";
    const revision = process.env.PULSE_RELEASE || "";
    const release = /^[a-f0-9]{7,40}$/i.test(revision) ? revision.slice(0, 12) : "unversioned";
    const body = {
      token, visitId: input.visitId, url: origin + path,
      type: isEvent ? "event" : kind,
      name: kind === "error" ? "app_error" : name,
      value: kind === "web_vital" ? value : undefined,
      properties: isEvent ? {
        source: "pulse_next", release,
        code: kind === "error" ? name : undefined,
        durationMs: kind === "action" ? value : undefined,
      } : undefined,
    };
    try {
      const response = await fetch("https://pulsewebanalytics.com/api/collect", {
        method: "POST", body: JSON.stringify(body), redirect: "error",
        headers: { "content-type": "application/json", "user-agent": request.headers.get("user-agent") || "" },
        signal: AbortSignal.timeout(2000),
      });
      await response.body?.cancel();
      return respond(response.ok ? 202 : 502);
    } catch {
      return respond(502);
    }
  };
}
