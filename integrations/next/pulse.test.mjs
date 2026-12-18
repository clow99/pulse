import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { action, choose, failure, preference, startPulse } from "./pulse.mjs";
import { createRelay } from "./pulse-relay.mjs";
import { POST as collect } from "../../src/app/api/collect/route";

const writes = vi.hoisted(() => ({
  site: { findUnique: vi.fn() }, event: { create: vi.fn() },
  pageview: { create: vi.fn() }, webVital: { create: vi.fn() },
}));
vi.mock("../../src/lib/prisma", () => ({ prisma: writes }));

const origin = "https://app.example";
const site = { origins: [origin], paths: ["/", "/convert"], actions: ["job_completed"], errors: ["job_submit"] };
const visitId = "235e54c1-021d-4111-8150-9951961d8595";
const post = createRelay(site);
function request(record, headers) {
  const body = JSON.stringify({ visitId, ...record });
  return new Request(origin + "/api/pulse", {
    method: "POST", body,
    headers: { origin, "content-type": "application/json", "content-length": String(body.length), ...headers },
  });
}
function storage() {
  const data = new Map();
  return { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
}

let tracker;
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_PULSE_ENABLED", "true");
  vi.stubEnv("PULSE_SITE_TOKEN", "test-only");
  vi.stubEnv("PULSE_RELEASE", "abcdef1234567890");
  vi.stubGlobal("location", { origin, pathname: "/convert", search: "?email=fixture_private" });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 202 })));
});
afterEach(() => {
  tracker?.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("requires opt-in, honors browser privacy controls, and stops on withdrawal", () => {
  tracker = startPulse(site);
  tracker.page("/");
  expect(preference()).toBe("off");
  choose(true);
  navigator.doNotTrack = "1";
  action("job_completed");
  navigator.doNotTrack = "0";
  navigator.globalPrivacyControl = true;
  failure("job_submit");
  navigator.globalPrivacyControl = false;
  choose(false);
  tracker.page("/");
  expect(fetch).not.toHaveBeenCalled();
});

it("filters paths and names, rotates visits, strips input and caps repeated browser errors", () => {
  vi.useFakeTimers();
  choose(true);
  tracker = startPulse(site);
  tracker.page("/convert");
  tracker.page("/account/fixture_private");
  action("fixture_private");
  action("job_completed", 415.4);
  const event = Object.assign(new Event("error"), { error: new TypeError("fixture_private") });
  window.dispatchEvent(event);
  window.dispatchEvent(event);
  tracker.vital({ name: "CLS", value: 0, id: "first" });
  tracker.vital({ name: "CLS", value: 0, id: "first" });
  vi.advanceTimersByTime(1800001);
  failure("job_submit");
  const records = fetch.mock.calls.map(([, options]) => JSON.parse(options.body));
  expect(records.map((r) => r.name)).toEqual([undefined, "job_completed", "type_error", "CLS", "job_submit"]);
  expect(records[1].value).toBe(415);
  expect(records[3].value).toBe(0);
  expect(records[0].visitId).toBe(records[3].visitId);
  expect(records[0].visitId).not.toBe(records[4].visitId);
  expect(JSON.stringify(fetch.mock.calls)).not.toMatch(/fixture_private|test-only/);
  expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
});

it("rebuilds relay payloads without arbitrary properties, URLs, cookies or account data", async () => {
  const record = { kind: "error", path: "/convert", name: "job_submit", message: "fixture_private", properties: { user: "fixture_private" } };
  expect((await post(request(record, { cookie: "fixture_private", referer: "fixture_private" }))).status).toBe(202);
  const [target, options] = fetch.mock.calls[0];
  expect(target).toBe("https://pulsewebanalytics.com/api/collect");
  expect(JSON.parse(options.body)).toEqual({
    visitId, token: "test-only", url: origin + "/convert", type: "event", name: "app_error",
    properties: { source: "pulse_next", code: "job_submit", release: "abcdef123456" },
  });
  expect(JSON.stringify(options)).not.toContain("fixture_private");
});

it("delivers a synthetic visit through the real Pulse collector with a zero CLS and timed completion", async () => {
  writes.site.findUnique.mockResolvedValue({ active: true, id: "test", domain: "app.example", collectWebVitals: true });
  fetch.mockImplementation(async (target, init) => collect(new Request(target, init)));
  for (const record of [
    { kind: "pageview" }, { kind: "error", name: "job_submit" },
    { kind: "action", name: "job_completed", value: 320.5 }, { kind: "web_vital", name: "CLS", value: 0 },
  ]) {
    expect((await post(request({ ...record, path: "/convert" }))).status).toBe(202);
  }
  expect(writes.pageview.create.mock.calls[0][0].data).toMatchObject({ visitId, pathname: "/convert" });
  expect(writes.webVital.create.mock.calls[0][0].data).toMatchObject({ visitId, name: "CLS", value: 0 });
  const events = writes.event.create.mock.calls.map(([{ data }]) => data);
  expect(events[0]).toMatchObject({ visitId, name: "app_error", properties: { code: "job_submit", source: "pulse_next" } });
  expect(events[1]).toMatchObject({ visitId, name: "job_completed", properties: { durationMs: 321 } });
});

it("rejects unsupported inputs before forwarding and fails closed without configuration", async () => {
  const input = { kind: "pageview", path: "/" };
  for (const record of [{ ...input, path: "/?private" }, { ...input, visitId: "email" }, { ...input, kind: "action", name: "private" }]) {
    expect((await post(request(record))).status).toBe(400);
  }
  expect((await post(request(input, { origin: "https://other.example" }))).status).toBe(403);
  expect((await post(request(input, { "content-length": "3000" }))).status).toBe(413);
  expect((await post(request(input, { dnt: "1" }))).status).toBe(204);
  expect((await post(request(input, { "sec-gpc": "1" }))).status).toBe(204);
  vi.stubEnv("PULSE_SITE_TOKEN", "");
  expect((await post(request(input))).status).toBe(204);
  expect(fetch).not.toHaveBeenCalled();
});
