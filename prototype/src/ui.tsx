import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LockKeyhole,
  Settings,
  Layers,
} from "lucide-react";
import {
  characters,
  duration,
  genericObservation,
  privateJoke,
  visits,
  type CharacterId,
  type Period,
} from "./fixtures";
import type { PrintStyle } from "./projection";
import type { ReactNode, SelectHTMLAttributes } from "react";

export function SelectControl(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select-control">
      <select {...props} />
      <ChevronDown className="select-chevron" size={18} aria-hidden="true" />
    </span>
  );
}

export const DemoLabel = () => (
  <span className="demo-label">
    <span className="demo-dot" />
    Fictional demo <span className="demo-divider">/</span> No tracking
  </span>
);
export const Brand = ({
  href = "index.html",
  newTab = false,
}: {
  href?: string;
  newTab?: boolean;
}) => (
  <a
    className="brand"
    href={href}
    target={newTab ? "_blank" : undefined}
    rel={newTab ? "noopener" : undefined}
  >
    <img src="assets/icon-48.png" alt="" />
    InternetReceipt
  </a>
);
export const Art = ({
  id,
  style,
  className = "",
}: {
  id: CharacterId;
  style?: PrintStyle;
  className?: string;
}) => (
  <span className={`art ${className}`}>
    {style ? (
      <img src={`assets/${id}-${style}.png`} alt={characters[id].alt} />
    ) : (
      <>
        <img
          className="art-light"
          src={`assets/${id}-original.png`}
          alt={characters[id].alt}
        />
        <img
          className="art-dark"
          src={`assets/${id}-midnight.png`}
          alt={characters[id].alt}
        />
      </>
    )}
  </span>
);
export const Monogram = ({ name, index }: { name: string; index?: number }) => (
  <span className={`monogram key-${index ?? 3}`} aria-hidden="true">
    {name[0].toUpperCase()}
  </span>
);
export const Action = ({
  href,
  children,
  secondary = false,
  newTab = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
  newTab?: boolean;
}) => (
  <a
    className={`button ${secondary ? "secondary" : "primary"}`}
    href={href}
    target={newTab ? "_blank" : undefined}
    rel={newTab ? "noopener" : undefined}
  >
    {children}
    <ArrowUpRight size={18} aria-hidden="true" />
  </a>
);
export const PeriodNav = ({
  period,
  onChange,
}: {
  period: Period;
  onChange: (period: Period["kind"]) => void;
}) => (
  <div className="period-nav">
    <fieldset className="segmented">
      <legend className="sr-only">Reporting period</legend>
      {(["day", "week"] as const).map((kind) => (
        <label key={kind}>
          <input
            type="radio"
            name="period"
            checked={period.kind === kind}
            onChange={() => onChange(kind)}
          />{" "}
          <span>{kind === "day" ? "Day" : "Week"}</span>
        </label>
      ))}
    </fieldset>
    <div className="date-label">
      <button
        type="button"
        className="icon-btn"
        aria-label="Show completed sample week"
        disabled={period.kind === "week"}
        onClick={() => onChange("week")}
      >
        <ChevronLeft size={20} />
      </button>
      <span>{period.label}</span>
      <button
        type="button"
        className="icon-btn"
        aria-label="Show sample day 17 December 2026"
        disabled={period.kind === "day"}
        onClick={() => onChange("day")}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  </div>
);
export function ContributorStrip({ period }: { period: Period }) {
  const leading = period.sites.slice(0, 3);
  const other =
    period.total - leading.reduce((sum, site) => sum + site.minutes, 0);
  return (
    <>
      <div className="strip" aria-hidden="true">
        {[...leading.map((site) => site.minutes), other].map((minutes, i) => (
          <span key={i} className={`key-${i}`} style={{ flexGrow: minutes }} />
        ))}
      </div>
      <ul className="contributors">
        {leading.map((site, i) => (
          <li key={site.key}>
            <Monogram name={site.key} index={i} />
            <bdi>{site.key}</bdi>
            <strong>{duration(site.minutes)}</strong>
          </li>
        ))}
        <li>
          <span className="monogram key-3" aria-hidden="true">
            <Layers size={15} />
          </span>
          <span>Other sites</span>
          <strong>{duration(other)}</strong>
        </li>
      </ul>
    </>
  );
}
export function Popup({ period }: { period: Period }) {
  return (
    <main className="popup">
      <div className="popup-header">
        <Brand href="index.html" newTab />
        <a
          className="icon-btn"
          href="index.html#settings"
          target="_blank"
          rel="noopener"
          aria-label="Open demo settings"
        >
          <Settings size={20} />
        </a>
      </div>
      <DemoLabel />
      <section className="popup-total">
        <p className="overline">Today · Estimated browsing time</p>
        <h1 className="hero-number">{duration(period.total)}</h1>
        <p className="mono comparison">{period.comparison}</p>
        <ContributorStrip period={period} />
      </section>
      <div className="popup-counts">
        <span>
          <strong>{period.opens}</strong> tabs opened
        </span>
        <span>
          <strong>{period.sites.length}</strong> sites
        </span>
      </div>
      <div className="popup-character">
        <Art id={period.character} />
        <div>
          <h2>{characters[period.character].title}</h2>
          <p>{genericObservation}</p>
        </div>
      </div>
      <Action href="index.html#receipt/day" newTab>
        View receipt
      </Action>
      <div className="popup-links">
        <a href="index.html#overview/day" target="_blank" rel="noopener">
          Overview
        </a>
        <a href="index.html#weekly/week" target="_blank" rel="noopener">
          Weekly Wrapped
        </a>
      </div>
    </main>
  );
}
export function Paper({
  period,
  voice = true,
  siteHumor = true,
  compact = false,
}: {
  period: Period;
  voice?: boolean;
  siteHumor?: boolean;
  compact?: boolean;
}) {
  const char = characters[period.character];
  return (
    <article
      className={`paper ${compact ? "compact-paper" : ""}`}
      aria-label="Private fictional receipt"
    >
      <div className="paper-wordmark">InternetReceipt</div>
      <div className="paper-meta">
        <span className="sample-stamp">Private sample</span>
        <span>{period.printDate}</span>
      </div>
      <div className="dashed" />
      <div className="paper-items">
        {period.sites.map((site) => (
          <div key={site.key}>
            <bdi>{site.key}</bdi>
            <strong>{duration(site.minutes)}</strong>
          </div>
        ))}
      </div>
      <div className="dashed" />
      <div className="paper-total">
        <span>EST. TIME</span>
        <strong>{duration(period.total)}</strong>
      </div>
      <div className="paper-counts">
        <span>{period.opens} tabs opened</span>
        <span>{period.sites.length} sites</span>
      </div>
      <Art id={char.id} style="original" className="paper-art" />
      <h2>{char.title}</h2>
      <p className="paper-evidence">{period.evidence}</p>
      {voice && (
        <p className="paper-joke">
          {siteHumor ? privateJoke : genericObservation}
        </p>
      )}
      <div className="dashed" />
      <p className="paper-footer">Thanks for browsing.</p>
      <p className="paper-small">Fictional demo · {period.coverage}</p>
    </article>
  );
}
export function Welcome({
  deferred,
  onDefer,
}: {
  deferred: boolean;
  onDefer: () => void;
}) {
  if (deferred)
    return (
      <section className="deferred">
        <DemoLabel />
        <h1>Come back whenever.</h1>
        <p>Try the fictional sample any time from the toolbar or here.</p>
        <Action href="#overview/day">Try the sample</Action>
      </section>
    );
  return (
    <section className="welcome">
      <div className="welcome-copy">
        <h1>
          Your internet,
          <br />
          <span>itemized.</span>
        </h1>
        <p className="lede">
          See where your browsing time goes. Keep the full receipt private, or
          share just your character.
        </p>
        <div className="welcome-actions">
          <Action href="#overview/day">Try the sample</Action>
          <button className="text-btn" onClick={onDefer}>
            Maybe later
          </button>
        </div>
        <p className="quiet">
          <LockKeyhole size={17} /> Fictional data only. Nothing is recorded.
        </p>
      </div>
      <article className="welcome-print paper">
        <div className="paper-wordmark">InternetReceipt</div>
        <div className="dashed" />
        <Art id="collector" style="original" />
        <h2>The Tab Collector</h2>
        <p>Just one more for the collection.</p>
        <span className="sample-stamp">Fictional sample</span>
      </article>
    </section>
  );
}
export function Overview({
  period,
  onPeriod,
  voice,
  siteHumor,
}: {
  period: Period;
  onPeriod: (kind: Period["kind"]) => void;
  voice: boolean;
  siteHumor: boolean;
}) {
  const char = characters[period.character];
  const ticks =
    period.kind === "day"
      ? ["00", "06", "12", "18"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const plotMax = period.kind === "day" ? 60 : 240;
  return (
    <section className="overview">
      <div className="page-heading">
        <h1>Overview</h1>
        <PeriodNav period={period} onChange={onPeriod} />
        <p className="quiet">{period.coverage}</p>
      </div>
      <div className="overview-grid">
        <div className="overview-main">
          <section className="overview-total">
            <p className="overline">Estimated browsing time</p>
            <h2 className="hero-number">{duration(period.total)}</h2>
            <p className="mono comparison">{period.comparison}</p>
          </section>
          <section className="chart-section">
            <h2>{period.kind === "day" ? "Time of day" : "Your week"}</h2>
            <div
              className="plot-shell"
              role="img"
              aria-label={
                period.kind === "day"
                  ? "24-hour sample browsing time chart. Exact values in the table below."
                  : "Seven-day sample browsing time chart. Exact values in the table below."
              }
            >
              <div className="plot-scale">
                <span>{duration(plotMax)}</span>
                <span>{duration(plotMax / 2)}</span>
                <span>0m</span>
              </div>
              <div className="plot-body">
                <div className="plot">
                  {period.buckets.map((value, i) => (
                    <span
                      key={i}
                      className={
                        period.kind === "day" && i > 16 ? "future-bar" : ""
                      }
                      style={{ height: `${(value / plotMax) * 100}%` }}
                      title={`${i}: ${duration(value)}`}
                    />
                  ))}
                </div>
                <div className={`plot-ticks ticks-${period.kind}`}>
                  {ticks.map((tick) => (
                    <span key={tick}>{tick}</span>
                  ))}
                </div>
              </div>
            </div>
            <details>
              <summary>View time table</summary>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{period.kind === "day" ? "Hour" : "Day"}</th>
                    <th>Estimated time</th>
                  </tr>
                </thead>
                <tbody>
                  {period.buckets.map((value, i) => (
                    <tr key={i}>
                      <td>
                        {period.kind === "day"
                          ? `${String(i).padStart(2, "0")}:00`
                          : ticks[i]}
                      </td>
                      <td>
                        {period.kind === "day" && i > 16
                          ? "Future"
                          : duration(value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          <Sites period={period} />
        </div>
        <aside className="overview-aside">
          <Action href={`#receipt/${period.kind}`}>View receipt</Action>
          <div className="aside-facts">
            <div>
              <strong>{period.opens}</strong>
              <span>Tabs opened</span>
            </div>
            <div>
              <strong>{period.sites.length}</strong>
              <span>Sites visited</span>
            </div>
            <div>
              <strong>{period.closes}</strong>
              <span>Tabs closed</span>
            </div>
            <div>
              <strong>{duration(period.longest)}</strong>
              <span>Longest stretch</span>
            </div>
          </div>
          <div className="aside-character">
            <Art id={char.id} />
            <h2>{char.title}</h2>
            <p>{period.evidence}</p>
            {voice && <p>{siteHumor ? privateJoke : genericObservation}</p>}
            <a href={`#personality/${period.kind}`}>
              Share personality <ArrowUpRight size={15} />
            </a>
          </div>
          <Action href="#weekly/week" secondary>
            Weekly Wrapped
          </Action>
          <details>
            <summary>About this estimate</summary>
            <p>
              Fictional figures illustrating the future browsing estimate. Tab
              counts include background and blank tabs. Actual tracking is
              unavailable in this demo.
            </p>
          </details>
        </aside>
      </div>
    </section>
  );
}
import { useState } from "react";
function Sites({ period }: { period: Period }) {
  const [all, setAll] = useState(false);
  return (
    <section className="sites-section">
      <div className="section-title">
        <h2>Sites</h2>
        <span className="quiet">
          {period.sites.length} websites · {visits(period)} visits
        </span>
      </div>
      <table className="data-table site-table">
        <thead>
          <tr>
            <th>Website</th>
            <th>Time</th>
            <th>Share</th>
            <th>Visits</th>
          </tr>
        </thead>
        <tbody>
          {period.sites.slice(0, all ? undefined : 5).map((site) => (
            <tr key={site.key}>
              <td>
                <Monogram name={site.key} />
                <bdi>{site.key}</bdi>
              </td>
              <td>{duration(site.minutes)}</td>
              <td>{Math.round((site.minutes / period.total) * 100)}%</td>
              <td>{site.visits}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {period.sites.length > 5 && (
        <button className="text-btn" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : "Show all websites"}
        </button>
      )}
    </section>
  );
}
