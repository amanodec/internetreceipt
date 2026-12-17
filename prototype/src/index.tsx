import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  X,
  TrendingUp,
  ReceiptText,
} from "lucide-react";
import { day, week, duration, characters, type Period } from "./fixtures";
import {
  Action,
  Art,
  Brand,
  DemoLabel,
  Overview,
  Paper,
  PeriodNav,
  SelectControl,
  Welcome,
} from "./ui";
import { ShareEditor } from "./share";

type Route =
  | "welcome"
  | "overview"
  | "receipt"
  | "share"
  | "personality"
  | "weekly"
  | "settings";
type Theme = "system" | "light" | "dark";
const readRoute = (): { route: Route; kind: Period["kind"] } => {
  const [path, kind] = location.hash.slice(1).split("/");
  const route = [
    "overview",
    "receipt",
    "share",
    "personality",
    "weekly",
    "settings",
  ].includes(path)
    ? (path as Route)
    : "welcome";
  return {
    route,
    kind: kind === "week" || route === "weekly" ? "week" : "day",
  };
};
function App() {
  const [view, setView] = useState(readRoute);
  const [theme, setTheme] = useState<Theme>("system");
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [voice, setVoice] = useState(true);
  const [siteHumor, setSiteHumor] = useState(true);
  const [deferred, setDeferred] = useState(false);
  useEffect(() => {
    const onHash = () => {
      setView(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    const query = matchMedia("(prefers-color-scheme: dark)");
    const onTheme = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches);
    query.addEventListener("change", onTheme);
    return () => {
      window.removeEventListener("hashchange", onHash);
      query.removeEventListener("change", onTheme);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme =
      theme === "system" ? (systemDark ? "dark" : "light") : theme;
  }, [theme, systemDark]);
  const period = view.kind === "week" ? week : day;
  const periodChange = (kind: Period["kind"]) => {
    location.hash = `${view.route}/${kind}`;
  };
  return (
    <>
      <header className="page-header">
        <Brand href="#welcome" />
        {view.route !== "welcome" && (
          <nav aria-label="Main navigation">
            <a
              href={`#overview/${view.kind}`}
              aria-current={view.route === "overview" ? "page" : undefined}
            >
              Overview
            </a>
            <a
              href={`#receipt/${view.kind}`}
              aria-current={
                ["receipt", "share", "personality"].includes(view.route)
                  ? "page"
                  : undefined
              }
            >
              Receipt
            </a>
            <a
              href="#settings"
              aria-current={view.route === "settings" ? "page" : undefined}
            >
              Settings
            </a>
          </nav>
        )}
        <DemoLabel />
      </header>
      <main className="page-shell" id="main">
        {view.route === "welcome" && (
          <Welcome deferred={deferred} onDefer={() => setDeferred(true)} />
        )}
        {view.route === "overview" && (
          <Overview
            key={period.kind}
            period={period}
            onPeriod={periodChange}
            voice={voice}
            siteHumor={siteHumor}
          />
        )}
        {view.route === "receipt" && (
          <section className="private-view">
            <div className="page-heading">
              <h1>Private receipt</h1>
              <PeriodNav period={period} onChange={periodChange} />
              <p className="quiet">The complete fictional itemization.</p>
            </div>
            <div className="private-layout">
              <Paper period={period} voice={voice} siteHumor={siteHumor} />
              <aside className="private-actions">
                <span className="sample-stamp">Private</span>
                <h2>Keep a little piece of your internet.</h2>
                <p>
                  Choose what goes on the shared print. Website names are hidden
                  by default.
                </p>
                <Action href={`#share/${period.kind}`}>
                  Make a shareable receipt
                </Action>
                <Action href={`#personality/${period.kind}`} secondary>
                  Share personality
                </Action>
                <p className="quiet small">
                  Review the actual image before saving.
                </p>
              </aside>
            </div>
          </section>
        )}
        {["share", "personality"].includes(view.route) && (
          <ShareEditor
            key={`${view.route}-${period.kind}`}
            period={period}
            personality={view.route === "personality"}
            voice={voice}
            siteHumor={siteHumor}
          />
        )}
        {view.route === "weekly" && <Weekly />}
        {view.route === "settings" && (
          <section className="settings-page">
            <h1>Demo settings</h1>
            <p className="quiet">Fictional demo · No tracking</p>
            <section>
              <h2>Appearance</h2>
              <label className="setting-row">
                Theme
                <SelectControl
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as Theme)}
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </SelectControl>
              </label>
            </section>
            <section>
              <h2>Voice</h2>
              <label className="choice setting-row">
                <input
                  type="checkbox"
                  checked={voice}
                  onChange={(e) => setVoice(e.target.checked)}
                />
                Playful observations
              </label>
              <label className="choice setting-row">
                <input
                  type="checkbox"
                  checked={siteHumor}
                  disabled={!voice}
                  onChange={(e) => setSiteHumor(e.target.checked)}
                />
                Site-specific humor
              </label>
            </section>
            <section>
              <h2>About the demo</h2>
              <p>
                Explore fixed sample activity, choose what appears on a print,
                and save a local PNG. Theme and voice choices apply to this open
                demo tab. The prototype has no browsing access, collection,
                history, retention or personal storage.
              </p>
              <Action href="#welcome" secondary>
                Welcome
              </Action>
            </section>
          </section>
        )}
      </main>
    </>
  );
}
function Weekly() {
  const [scene, setScene] = useState(0);
  const advance = (delta: number) =>
    setScene((i) => Math.min(3, Math.max(0, i + delta)));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement
      )
        return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        advance(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        advance(1);
      }
      if (event.key === "Escape") location.hash = "overview/week";
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const character = characters[week.character];
  return (
    <section className="weekly-wrap">
      <div className="section-title">
        <h1>Weekly Wrapped</h1>
        <a
          className="icon-btn"
          href="#overview/week"
          aria-label="Exit Weekly Wrapped"
        >
          <X size={22} />
        </a>
      </div>
      <article className={`weekly-scene scene-${scene}`}>
        <div className="progress" aria-label={`Scene ${scene + 1} of 4`}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={i <= scene ? "filled" : ""} />
          ))}
        </div>
        <p className="mono scene-count">0{scene + 1} / 04</p>
        {scene === 0 && (
          <div className="scene-body">
            <h2>
              Your week
              <br />
              online.
            </h2>
            <p className="mono">7–13 Dec 2026</p>
            <strong className="weekly-total">{duration(week.total)}</strong>
            <p className="mono">Estimated browsing time</p>
            <div className="week-slip">
              <ReceiptText size={110} strokeWidth={1.2} />
            </div>
            <p className="scene-note">{week.comparison}.</p>
            <p className="mono small">{week.coverage}</p>
          </div>
        )}
        {scene === 1 && (
          <div className="scene-body">
            <h2>
              Your
              <br />
              regulars.
            </h2>
            <ol className="regulars">
              {week.sites.slice(0, 3).map((site, i) => (
                <li key={site.key}>
                  <span>0{i + 1}</span>
                  <bdi>{site.key}</bdi>
                </li>
              ))}
            </ol>
            <TrendingUp className="shift-art" size={105} strokeWidth={2.5} />
            <p className="scene-note">Wikipedia climbed from ninth to third.</p>
          </div>
        )}
        {scene === 2 && (
          <div className="scene-body">
            <h2>{character.title}</h2>
            <p className="mono">{week.evidence}</p>
            <Art id={character.id} style="midnight" />
            <p className="scene-note">{character.caption}</p>
          </div>
        )}
        {scene === 3 && (
          <div className="scene-body">
            <div className="weekly-mini-paper paper">
              <div className="paper-wordmark">InternetReceipt</div>
              <p className="sample-stamp">Private sample</p>
              <p className="mono">7–13 Dec 2026</p>
              <div className="dashed" />
              <strong>{duration(week.total)}</strong>
              <div className="dashed" />
              <p>{week.opens} tabs opened</p>
              <p>{week.sites.length} sites</p>
              <div className="dashed" />
              <span className="sample-stamp">Fictional sample</span>
            </div>
            <Action href="#receipt/week">View receipt</Action>
            <Action href="#share/week" secondary>
              Make a shareable receipt
            </Action>
            <a className="weekly-personality" href="#personality/week">
              Share personality <ArrowUpRight size={16} />
            </a>
          </div>
        )}
        <div className="weekly-navigation">
          <button
            className="button secondary"
            disabled={scene === 0}
            onClick={() => advance(-1)}
          >
            <ArrowLeft size={17} />
            Back
          </button>
          <button
            className="button secondary"
            disabled={scene === 3}
            onClick={() => advance(1)}
          >
            Next
            <ArrowRight size={17} />
          </button>
        </div>
      </article>
      <p className="quiet small centered">
        Fictional completed week · {week.label}
      </p>
    </section>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
