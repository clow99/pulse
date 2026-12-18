"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { choose, preference, startPulse, subscribe } from "./pulse.mjs";

const serverChoice = () => "off";
function useChoice() {
  return useSyncExternalStore(subscribe, preference, serverChoice);
}

export function AnalyticsChoice({ privacy }) {
  const choice = useChoice();
  if (process.env.NEXT_PUBLIC_PULSE_ENABLED !== "true") return null;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", fontSize: "0.875rem" }}>
      {choice === "blocked" ? "Analytics off in this browser" : (
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", minHeight: 32 }}>
          <input type="checkbox" checked={choice === "on"} onChange={(e) => choose(e.target.checked)} />
          Allow optional analytics
        </label>
      )}
      <a style={{ textDecoration: "underline" }} href={privacy}>What we count</a>
    </span>
  );
}

function Tracker({ site, landing }) {
  const path = usePathname();
  const ref = useRef(null);
  const lastPath = useRef(null);
  useEffect(() => {
    const tracker = startPulse(site, landing);
    ref.current = tracker;
    return () => tracker.stop();
  }, [site, landing]);
  useEffect(() => {
    if (lastPath.current !== path) ref.current?.page(path);
    lastPath.current = path;
  }, [path]);
  const report = useCallback((metric) => ref.current?.vital(metric), []);
  useReportWebVitals(report);
  return null;
}

export function PulseAnalytics({ site }) {
  const choice = useChoice();
  const path = usePathname();
  const [landing] = useState(path);
  return choice === "on" && site.origins.includes(window.location.origin)
    ? <Tracker site={site} landing={landing} /> : null;
}
