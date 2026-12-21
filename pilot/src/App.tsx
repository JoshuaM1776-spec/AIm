// The shell: plain #name routes, a header with the release and grading status, bottom tabs, and
// one polite live region for status announcements.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { PilotServer } from "../server/api.ts";
import type { Runtime } from "./runtime.ts";
import { AccountStore } from "./runtime.ts";
import { Ctx, DraftChip, useApp, type AppCtx, type Route } from "./ui.tsx";
import { Home } from "./screens/Home.tsx";
import { Loop } from "./screens/Flight.tsx";
import { Review } from "./screens/Review.tsx";
import { Library } from "./screens/Library.tsx";
import { Settings } from "./screens/Settings.tsx";
import { Onboarding } from "./screens/Onboarding.tsx";

const ROUTES: Route[] = ["home", "flight", "practice", "review", "library", "preferences"];
const parse = (): Route => {
  const h = location.hash.replace(/^#/, "") as Route;
  return ROUTES.includes(h) ? h : "home";
};

const TABS: { route: Route; label: string; icon: string }[] = [
  { route: "home", label: "Home", icon: "M3 11 12 4l9 7v9h-6v-6H9v6H3z" },
  { route: "flight", label: "Flight", icon: "M2 13l8-2V5.5a2 2 0 0 1 4 0V11l8 2v2l-8-1v4l3 2v1.5L12 20l-5 1.5V20l3-2v-4l-8 1z" },
  { route: "review", label: "Review", icon: "M12 4a8 8 0 1 0 8 8h-2.2A5.8 5.8 0 1 1 12 6.2V9l4-4-4-4z" },
  { route: "library", label: "Library", icon: "M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.8-1 3 15.4-3.8.8z" }
];

export function App({ server, runtime }: { server: PilotServer; runtime: Runtime }) {
  const [route, setRoute] = useState<Route>(parse);
  const [version, setVersion] = useState(0);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [grading, setGrading] = useState<AppCtx["grading"]>(() => statusOf(runtime));
  const [synced, setSynced] = useState<boolean | null>(null);

  useEffect(() => {
    const on = () => setRoute(parse());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    const offs: (() => void)[] = [];
    if (runtime.evaluator) offs.push(runtime.evaluator.onChange(() => { setGrading(statusOf(runtime)); setVersion(v => v + 1); }));
    if (runtime.store instanceof AccountStore) {
      const st = runtime.store;
      offs.push(st.onChange(() => setSynced(st.synced)));
    }
    return () => offs.forEach(f => f());
  }, [runtime]);

  // First load: is there a profile, and where was the learner?
  useEffect(() => {
    let live = true;
    Promise.all([server.home(), server.review()]).then(([h, r]) => {
      if (!live) return;
      setHasProfile(!!h.profile);
      setStoryId(h.resume?.sessionId ?? null);
      setPracticeId(r.open?.sessionId ?? null);
    });
    return () => { live = false; };
  }, [server]);

  const go = useCallback((r: Route) => {
    if (location.hash !== `#${r}`) location.hash = r;
    setRoute(r);
  }, []);
  const announce = useCallback((m: string) => { setSaid(""); requestAnimationFrame(() => setSaid(m)); }, []);
  const bump = useCallback(() => setVersion(v => v + 1), []);

  const ctx: AppCtx = useMemo(() => ({
    server, where: runtime.where, storeName: runtime.store.name, grading, synced, go, storyId, setStoryId, practiceId, setPracticeId, bump, version, announce
  }), [server, runtime, grading, synced, go, storyId, practiceId, bump, version, announce]);

  useEffect(() => { document.title = route === "home" ? "Aim Pilot" : `${route === "preferences" ? "Settings" : route[0].toUpperCase() + route.slice(1)} · Aim Pilot`; }, [route]);

  let screen;
  if (hasProfile === null) screen = <div className="band"><p role="status">Loading…</p></div>;
  else if (!hasProfile) screen = <Onboarding onDone={() => { setHasProfile(true); bump(); }} />;
  else if (route === "flight") screen = storyId ? <Loop key={storyId} sessionId={storyId} /> : <NoFlight />;
  else if (route === "practice") screen = practiceId ? <Loop key={practiceId} sessionId={practiceId} /> : <Review />;
  else if (route === "review") screen = <Review />;
  else if (route === "library") screen = <Library />;
  else if (route === "preferences") screen = <Settings onDeleted={() => { setHasProfile(false); setStoryId(null); setPracticeId(null); go("home"); bump(); }} />;
  else screen = <Home />;

  const active = route === "practice" ? "review" : route;
  return (
    <Ctx.Provider value={ctx}>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="top">
        <a className="brand" href="#home" onClick={e => { e.preventDefault(); go("home"); }} aria-label="Aim Pilot home">
          <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M16 9.5l2 6-2-1-2 1z" fill="var(--amber)" /><path d="M10.5 17.5q5.5-2.4 11 0" fill="none" stroke="var(--amber)" strokeWidth="2" strokeLinecap="round" /></svg>
          <span>Aim Pilot</span>
        </a>
        <DraftChip />
        <span className="spacer" />
        <span className={`status ${grading}`} title="Grading for typed answers and explanations">
          <span className="dot" aria-hidden="true" />{grading === "ready" ? "Grading on" : grading === "waiting" ? "Connecting" : "Grading offline"}
        </span>
        {hasProfile && (
          <a className={`icon-btn ${route === "preferences" ? "on" : ""}`} href="#preferences" onClick={e => { e.preventDefault(); go("preferences"); }} aria-label="Settings" aria-current={route === "preferences" ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm8.4 4.6l1.6 1.3-2 3.4-2-.7a7.6 7.6 0 0 1-1.8 1l-.3 2.1h-4l-.3-2.1a7.6 7.6 0 0 1-1.8-1l-2 .7-2-3.4 1.6-1.3a7 7 0 0 1 0-2.2L1.8 9.6l2-3.4 2 .7a7.6 7.6 0 0 1 1.8-1L7.9 3.8h4l.3 2.1a7.6 7.6 0 0 1 1.8 1l2-.7 2 3.4-1.6 1.3a7 7 0 0 1 0 2.2z" fill="currentColor" /></svg>
          </a>
        )}
      </header>
      <main id="main" tabIndex={-1}>{screen}</main>
      {hasProfile && (
        <nav className="tabs" aria-label="Main">
          {TABS.map(t => (
            <a key={t.route} href={`#${t.route}`} className={active === t.route ? "on" : ""} aria-current={active === t.route ? "page" : undefined}
              onClick={e => { e.preventDefault(); go(t.route); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} fill="currentColor" /></svg>
              <span>{t.label}</span>
            </a>
          ))}
        </nav>
      )}
      <div className="sr" role="status" aria-live="polite">{said}</div>
    </Ctx.Provider>
  );
}

function statusOf(r: Runtime): AppCtx["grading"] {
  const s = r.evaluator?.status;
  return s === "ready" ? "ready" : s === "waiting" ? "waiting" : "off";
}

function NoFlight() {
  const { go } = useApp();
  return (
    <div className="band narrow stack">
      <h1>No flight in progress</h1>
      <p>Pick up the journey from Home.</p>
      <div className="row"><button className="btn primary" onClick={() => go("home")}>Go to Home</button></div>
    </div>
  );
}
