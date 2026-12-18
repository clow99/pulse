# App analytics and Codex diagnostics

The first two integrations use the same small Next.js client and a same-origin relay. A Pulse site can have a working uptime monitor before it receives any visitor data. Check the three last-seen times before interpreting a quiet report.

| App | Feature signals | Error categories |
| --- | --- | --- |
| cameronlow.com | Film opens, palette opens and selections, contact and navigation clicks | Film playback, browser exceptions and unhandled promises |
| Any2Image | Upload attempts, queued, completed and cancelled jobs, archives, saved results, preset use | Upload, queue submission, image processing, archives, result saves and browser errors |

## Activate one site

1. In **Settings → Sites**, check the domain, active status and Web Vitals switch. Creating a new site also creates a production web service and HTTP monitor. Reuse an existing match.
2. Deploy the app integration through its normal release process. Set `NEXT_PUBLIC_PULSE_ENABLED=true` at build time. Both Dockerfiles accept `--build-arg NEXT_PUBLIC_PULSE_ENABLED=true`. It defaults to false. With Pulse selected, the app omits its previous Umami script.
3. In the web service's private runtime configuration, set `PULSE_SITE_TOKEN` to that site's collection credential. Keep it out of the browser, build arguments, source, chat and logs. Set `PULSE_RELEASE` to a 7–40 character hexadecimal commit ID for release grouping. Only its first 12 characters are reported. Missing or invalid revisions become `unversioned`.
4. In a clean browser, visit an allowed page on the configured domain. Confirm no analytics request before consent. Choose **Allow optional analytics** in the footer. Open another allowed route and trigger a normal action. The local `/api/pulse` endpoint should return HTTP 202. A 204 means collection is disabled or suppressed, a 502 means forwarding failed.
5. Check **Settings → Sites → Setup**, **Events** and **Performance**. Web Vitals can arrive on page exit. Check the matching domain, the expected pageviews and an action. Turn analytics off, then confirm further actions send nothing.

Remove the runtime collection credential to stop delivery. Rebuild with the public flag off to remove the control and disable the integration in the browser.

## Data boundaries

Each browser opts in separately. A local storage value records that choice. A random tab visit ID expires after 30 minutes of inactivity. Do Not Track, Global Privacy Control and withdrawal suppress delivery. Counts represent opted-in visits. One person can produce multiple visits.

Both sides match exact routes, actions and error codes. Login, account, support and arbitrary paths are excluded. No URL queries, fragments, referrers, campaign tags, search terms, emails, raw errors, file contents, filenames, job IDs or account identifiers enter the signal. The relay supplies the approved origin, browser user agent and release. It omits cookies and forwarded IP headers. Hosting logs are separate. Pulse currently has no automatic analytics expiry.

Each error is an `app_error` event. Browser errors use broad categories with a ten-second cooldown per category. Any2Image measures time from observing an accepted job to observing completion in the browser. It includes queue time and polling delay. Closing the page can prevent a completion from being observed. Compare with worker metrics before attributing a slowdown to processing.

## Connect Codex after releasing Pulse

In **Settings → Agent Tokens**, choose one site, set an expiry and choose **Diagnostics only**. Repeat for the second site if needed. Use a separate protected environment variable for each agent credential. These read credentials are distinct from the two app collection credentials.

The [Codex MCP configuration guide](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) documents Streamable HTTP, environment-based authorization and tool allow lists. The following example belongs in the local Codex configuration. Supply the two environment variables through the private environment that starts Codex.

```toml
[mcp_servers.pulse_portfolio]
url = "https://pulsewebanalytics.com/api/mcp"
bearer_token_env_var = "PULSE_PORTFOLIO_DIAGNOSTICS"
enabled_tools = ["list_sites", "get_app_health"]

[mcp_servers.pulse_any2image]
url = "https://pulsewebanalytics.com/api/mcp"
bearer_token_env_var = "PULSE_ANY2IMAGE_DIAGNOSTICS"
enabled_tools = ["list_sites", "get_app_health"]
```

The `diagnostics:read` scope is opt-in. It grants no write access, arbitrary event-property reports or full error text. Site, project and organization boundaries apply. Removing a project revokes credentials bound to it. Authentication and tool use are audited.

1. Call `list_sites` on each connection. Check that only the intended site is returned. Confirm recent pageviews, events and vitals before using their counts.
2. Call `get_app_health` with that site ID. The default is 24 hours. The allowed range is 1–168 hours. Each report includes the previous equal interval in UTC, totals, and the ten groups affecting the most visits for each signal type. Summing group visits can double-count the same visit.
3. Compare error counts and affected visits, Web Vitals at the 75th percentile and sample sizes, and feature usage by route and release. A missing sample has no measured value. The report shows new clients' approved actions and errors only.
4. Match a regression to an app, route and release. Reproduce it with synthetic data in that checkout, add a failing test, apply a focused fix and rerun the checks. After an approved release, compare equivalent windows with enough traffic. Tool access does not automatically run a schedule, change code or ship a release.

Example request for Codex

> Compare the last 24 hours with the previous 24 hours for both apps. Rank errors by affected visits and flag slower page or job times with sample counts. If data is missing, check tracking first. Pick the top reproducible regression and show the relevant code, a local test and a proposed fix.

## Add another Next.js app

Copy the three implementation files from `integrations/next` to `src/lib/pulse`. Keep `pulse-relay.mjs` server-only. Create a site definition with exact HTTPS origins, public pathnames, allowed action names and allowed error codes. Mount `PulseAnalytics` once in the root layout and `AnalyticsChoice` in the footer behind the build flag. Export `createRelay(site)` as `POST` from `src/app/api/pulse/route.js`. Emit only named `action` and `failure` calls. Review the public notice and add each new diagnostic category to `src/lib/app-health.ts` before release.

The checked-in tests exercise consent, withdrawal, input filtering, relay delivery into the collector, scoped MCP access and grouping. Run `npm test`, lint and the build in each affected checkout. Use synthetic data for failure tests.
