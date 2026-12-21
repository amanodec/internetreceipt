import type { CSSProperties } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { characters, type CharacterId } from './characters';
import { addDates } from './core';
import { personality, type Period } from './period';
import { duration } from './print';
import type { Presentation } from './signatures';
import { Action, Art } from './personal-ui';
import { Button } from './interaction';

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const CHAPTERS = ['Your week online', 'Your regulars', 'The character', 'Keep the week'] as const;

export type PosterDuration = {
  primary: string;
  secondary: string | null;
  single: boolean;
};

export function splitPosterDuration(ms: number): PosterDuration {
  if (ms > 0 && ms < 60000) return { primary: '<1 min', secondary: null, single: true };
  const minutes = Math.floor(ms / 60000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return { primary: `${m} min`, secondary: null, single: true };
  return { primary: `${h}h`, secondary: `${String(m).padStart(2, '0')}m`, single: false };
}

export type RhythmDay = {
  label: string;
  fullLabel: string;
  date: string;
  ms: number | null;
  active: boolean;
  heightPct: number;
  isPeak: boolean;
};

export type WeeklyRhythm = {
  days: RhythmDay[];
  peak: { label: string; fullLabel: string; date: string; ms: number } | null;
  leadSharePct: number;
  topSharePct: number;
};

export function weeklyRhythm(period: Period): WeeklyRhythm {
  const maxMs = Math.max(0, ...period.buckets.slice(0, 7).map(v => v ?? 0));
  let peakIndex = -1;
  if (maxMs > 0) {
    peakIndex = period.buckets.slice(0, 7).findIndex(v => v === maxMs);
  }
  const days: RhythmDay[] = SHORT_DAYS.map((label, i) => {
    const ms = period.buckets[i] ?? null;
    const active = ms !== null && ms > 0;
    const heightPct = active && maxMs > 0 ? Math.max(12, Math.round((ms / maxMs) * 100)) : 0;
    return {
      label,
      fullLabel: FULL_DAYS[i]!,
      date: addDates(period.date, i),
      ms,
      active,
      heightPct,
      isPeak: i === peakIndex,
    };
  });
  const peak = peakIndex >= 0
    ? {
        label: SHORT_DAYS[peakIndex]!,
        fullLabel: FULL_DAYS[peakIndex]!,
        date: addDates(period.date, peakIndex),
        ms: period.buckets[peakIndex]!,
      }
    : null;
  const leadSharePct = period.total > 0 && period.sites.length > 0
    ? Math.round((period.sites[0]!.ms / period.total) * 100)
    : 0;
  const topMs = period.sites.slice(0, 3).reduce((sum, s) => sum + s.ms, 0);
  const topSharePct = period.total > 0 && period.sites.length > 0
    ? Math.round((topMs / period.total) * 100)
    : 0;
  return { days, peak, leadSharePct, topSharePct };
}

export function splitCharacterTitle(title: string): [string, string] {
  const idx = title.lastIndexOf(' ');
  if (idx <= 0) return [title, ''];
  return [title.slice(0, idx), title.slice(idx + 1)];
}

function CharacterThread({ id }: { id: CharacterId }) {
  // Each character meets the continuous rule with its own local geometric contact point.
  switch (id) {
    case 'collector':
      return (
        <svg className="character-thread-svg thread-collector" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 104H76" />
          <path className="thread-accent" d="M62 84L92 96M58 104H94M62 124L92 112" />
          <path className="thread-tail" d="M266 104H360" />
        </svg>
      );
    case 'surfer':
      return (
        <svg className="character-thread-svg thread-surfer" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 162H96C132 162 148 144 180 144C212 144 228 162 264 162H360" />
          <path className="thread-accent" d="M110 156C136 146 158 138 184 138C210 138 230 146 250 156" />
        </svg>
      );
    case 'diver':
      return (
        <svg className="character-thread-svg thread-diver" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 54H72V152H100" />
          <path className="thread-tail" d="M260 152H288V166H360" />
          <rect className="thread-accent" x="30" y="90" width="38" height="28" rx="3" />
          <rect className="thread-accent" x="292" y="46" width="42" height="30" rx="3" />
        </svg>
      );
    case 'owl':
      return (
        <svg className="character-thread-svg thread-owl" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 148H102" />
          <path className="thread-tail" d="M258 148H360" />
          <path className="thread-accent" d="M90 148L108 130M270 148L252 130" />
        </svg>
      );
    case 'rabbit':
      return (
        <svg className="character-thread-svg thread-rabbit" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 56H86" />
          <path className="thread-tail" d="M274 56H360" />
          <path className="thread-accent" d="M74 44H94V68M286 44H266V68" />
        </svg>
      );
    case 'regular':
      return (
        <svg className="character-thread-svg thread-regular" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 166H360" />
          <path className="thread-accent" d="M84 166V48H102M276 166V48H258" />
        </svg>
      );
    case 'explorer':
      return (
        <svg className="character-thread-svg thread-explorer" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 100H98" />
          <path className="thread-tail" d="M262 100H360" />
          <path className="thread-accent" d="M180 12V28M180 172V188M98 92V108M262 92V108" />
        </svg>
      );
    case 'minimalist':
      return (
        <svg className="character-thread-svg thread-minimalist" viewBox="0 0 360 200" fill="none" aria-hidden="true">
          <path className="thread-stem" d="M0 162H360" />
          <path className="thread-accent" d="M148 16H212" />
        </svg>
      );
  }
}

const FICTIONAL_WEEK_SITES = [
  { key: 'youtube.com', ms: 16_200_000, visits: 42 },
  { key: 'github.com', ms: 11_520_000, visits: 34 },
  { key: 'wikipedia.org', ms: 8_640_000, visits: 26 },
  ...Array.from({ length: 28 }, (_, i) => ({ key: `sample${i + 1}.com`, ms: 1_080_000, visits: 3 })),
  { key: 'sample29.com', ms: 720_000, visits: 2 },
];

export const FICTIONAL_WEEK_PERIOD: Period = {
  kind: 'week',
  date: '2026-12-07',
  end: '2026-12-13',
  label: 'December 7 - 13, 2026',
  printDate: 'December 7 - 13, 2026 · Fictional sample',
  total: 67_320_000,
  opens: 242,
  closes: 118,
  longest: 2_100_000,
  audio: 2_400_000,
  sites: FICTIONAL_WEEK_SITES,
  buckets: [8_820_000, 7_380_000, 10_620_000, 14_760_000, 9_180_000, 6_480_000, 10_080_000],
  comparison: '38 min less vs previous week',
  coverage: '7 of 7 dates recorded · Fictional sample',
  activeDates: 7,
  activeOpens: 242,
  recordedDates: 7,
  ongoing: false,
  partial: false,
  night: 3_600_000,
  visits: 188,
  days: [],
};

export type WeeklyProps = {
  present?: Presentation;
  period: Period;
  exit: () => void;
  receipt: () => void;
  share: () => void;
  sharePersonality: () => void;
  copy: string | null;
  shift: string | null;
  pending?: boolean;
  initialScene?: number;
  onSceneChange?: (scene: number) => void;
};

export function Weekly({
  present,
  period,
  exit,
  receipt,
  share,
  sharePersonality,
  copy,
  shift,
  pending = false,
  initialScene = 0,
  onSceneChange,
}: WeeklyProps) {
  const [scene, setScene] = useState(() => Math.min(3, Math.max(0, initialScene)));
  const [dir, setDir] = useState<'enter' | 'forward' | 'back'>('enter');
  const [sampleMode, setSampleMode] = useState(false);
  const ineligible = !pending && (period.ongoing || period.activeDates < 3);
  const isSample = sampleMode && ineligible;
  const activePeriod = isSample ? FICTIONAL_WEEK_PERIOD : period;
  const activeCopy = isSample ? '32 sites. The internet fits on paper.' : copy;
  const activeShift = isSample ? 'wikipedia.org moved from #9 to #3 among recorded sites.' : shift;
  const earned = personality(activePeriod);
  const char = earned ? characters[earned.id] : null;
  const entering = useRef(false);

  useEffect(() => {
    if (!ineligible && sampleMode) setSampleMode(false);
  }, [ineligible, sampleMode]);

  useLayoutEffect(() => {
    const deliberate = entering.current;
    entering.current = false;
    if (!isSample && deliberate && scene === 2 && earned) return present?.('weekly', earned.id);
  }, [isSample, scene, earned?.id, present]);

  const exitSample = () => {
    setSampleMode(false);
    setScene(0);
    setDir('enter');
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-weekly-sample="trigger"]')?.focus({ preventScroll: true }));
  };

  const advance = (delta: number) => {
    const next = Math.min(3, Math.max(0, scene + delta));
    if (next === scene) return;
    entering.current = true;
    setDir(delta < 0 ? 'back' : 'forward');
    setScene(next);
    if (!isSample) onSceneChange?.(next);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); advance(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); advance(1); }
      if (e.key === 'Escape') {
        if (isSample) exitSample();
        else exit();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (pending) {
    return (
      <section className="weekly-wrap" aria-busy="true">
        <div className="section-title">
          <h1>Weekly Wrapped</h1>
          <button type="button" className="icon-btn" aria-label="Exit Weekly Wrapped" onClick={exit}><X size={22} /></button>
        </div>
        <article className="weekly-scene scene-0 weekly-pending" aria-label="Opening Weekly Wrapped">
          <div className="progress" aria-hidden="true"><span className="filled" /><span /><span /><span /></div>
          <p className="mono scene-count" role="status">Opening {period.label}…</p>
        </article>
      </section>
    );
  }

  if (ineligible && !isSample) {
    return (
      <section className="stack">
        <div className="section-title">
          <h1>Weekly Wrapped</h1>
          <button type="button" className="icon-btn" aria-label="Exit Weekly Wrapped" onClick={exit}><X size={22} /></button>
        </div>
        <p className="mono quiet">{period.label}</p>
        <p>A recap needs a completed Monday–Sunday period with at least three recorded browsing dates.</p>
        <div className="actions">
          <Action onClick={receipt}>View weekly receipt</Action>
          <Button data-weekly-sample="trigger" onClick={() => { setScene(0); setDir('enter'); setSampleMode(true); }}>Preview sample week</Button>
          <Button onClick={exit}>Back to overview</Button>
        </div>
      </section>
    );
  }

  const hero = splitPosterDuration(activePeriod.total);
  const rhythm = weeklyRhythm(activePeriod);
  const topSites = activePeriod.sites.slice(0, 3);
  const chapter = scene === 2 && !earned ? 'A week in numbers' : CHAPTERS[scene]!;
  const [charLead, charTail] = char ? splitCharacterTitle(char.title) : ['', ''];

  return (
    <section className="weekly-wrap">
      <div className="section-title">
        <div className="weekly-title-group">
          <h1>Weekly Wrapped</h1>
          <span className="mono quiet small">{activePeriod.label}</span>
          {isSample && <span className="sample-stamp">Fictional sample · Not your data</span>}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={isSample ? 'Close sample preview' : 'Exit Weekly Wrapped'}
          onClick={isSample ? exitSample : exit}
        >
          <X size={22} />
        </button>
      </div>

      <article
        key={`${isSample ? 'sample' : 'real'}-${scene}`}
        className={`weekly-scene scene-${scene}`}
        data-dir={dir}
        aria-label={`Weekly Wrapped · Scene ${scene + 1} of 4 · ${chapter}`}
      >
        <div className="scene-backdrop" aria-hidden="true" />
        <div className="scene-chrome">
          <div className="progress" aria-label={`Scene ${scene + 1} of 4`}>
            {[0, 1, 2, 3].map(i => <span key={i} className={i <= scene ? 'filled' : ''} />)}
          </div>
          <div className="scene-header-row">
            <p className="mono scene-count">0{scene + 1} / 04</p>
            <p className="mono scene-chapter">{chapter}</p>
          </div>
          <p className="sr-only" aria-live="polite">Scene {scene + 1} of 4: {chapter}</p>
        </div>

        {scene === 0 && (
          <div className="scene-body scene0-body">
            <h2 className="scene0-headline">
              <span className="scene0-head-lead">Your week</span>{' '}
              <span className="scene0-head-tail">online.</span>
            </h2>

            <div className={`scene0-hero ${hero.single ? 'is-single' : 'is-split'}`}>
              <div className="scene0-meta">
                <p className="mono scene0-est">Estimated browsing time</p>
                <p className="mono scene0-date">{activePeriod.label}</p>
              </div>
              <strong className="weekly-total">
                {hero.secondary ? (
                  <>
                    <span className="total-hours">{hero.primary}</span>{' '}
                    <span className="total-minutes">{hero.secondary}</span>
                  </>
                ) : (
                  <span className="total-single">{hero.primary}</span>
                )}
              </strong>
            </div>

            <div className="weekly-thread thread-scene-0" aria-hidden="true">
              <span className="thread-notch" />
              <span className="thread-rule" />
              <span className="thread-tail-tick" />
            </div>

            <div className="week-rhythm" aria-label="Daily totals across the week">
              <div className="rhythm-bars">
                {rhythm.days.map((day, i) => (
                  <div
                    key={day.date}
                    className="rhythm-col"
                    data-empty={!day.active || undefined}
                    data-peak={day.isPeak || undefined}
                    style={{ '--bar-h': `${day.heightPct}%`, '--bar-i': i } as CSSProperties}
                  >
                    <span className="rhythm-val mono">
                      {day.isPeak && day.ms !== null ? duration(day.ms) : '\u00a0'}
                    </span>
                    <div className="rhythm-track" aria-hidden="true">
                      {day.active ? <span className="rhythm-fill" /> : <span className="rhythm-gap" />}
                    </div>
                    <span className="rhythm-day mono">{day.label}</span>
                  </div>
                ))}
              </div>
              {rhythm.peak && (
                <p className="mono small rhythm-story">
                  {rhythm.peak.fullLabel} carried the week at {duration(rhythm.peak.ms)} · {activePeriod.activeDates} active {activePeriod.activeDates === 1 ? 'date' : 'dates'} · {activePeriod.sites.length} {activePeriod.sites.length === 1 ? 'site' : 'sites'}
                </p>
              )}
            </div>

            <div className="scene0-footer">
              <p className="scene-note">{activePeriod.comparison}</p>
              <p className="mono small scene-coverage">{activePeriod.coverage}</p>
            </div>
          </div>
        )}

        {scene === 1 && (
          <div className="scene-body scene1-body">
            <h2 className="scene1-headline">
              <span className="split-lead">Your</span>{' '}
              <span className="split-tail">regulars.</span>
            </h2>

            <ol className="regulars regulars-editorial">
              {topSites.map((site, i) => {
                const pct = activePeriod.total > 0 ? Math.round((site.ms / activePeriod.total) * 100) : 0;
                return (
                  <li
                    key={site.key}
                    className={i === 0 ? 'regular-lead' : 'regular-next'}
                    style={{ '--row-i': i, '--site-share': `${Math.max(4, pct)}%` } as CSSProperties}
                  >
                    <span className="regular-rank mono" aria-hidden="true">0{i + 1}</span>
                    <div className="regular-main">
                      <div className="regular-top">
                        <span className="regular-name"><bdi>{site.key}</bdi></span>
                        <strong className="regular-time mono">{duration(site.ms)}</strong>
                      </div>
                      <div className="regular-bar" aria-hidden="true"><span /></div>
                      <p className="regular-meta mono small">{pct}% of week · {site.visits} {site.visits === 1 ? 'visit' : 'visits'}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="weekly-thread thread-scene-1" aria-hidden="true">
              <span className="thread-rule" />
            </div>

            <div className="shift-callout">
              {activeShift ? (
                <div className="shift-graphic" aria-hidden="true">
                  <svg viewBox="0 0 64 36" fill="none">
                    <path d="M4 28H26L38 10H60" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
                    <circle cx="38" cy="10" r="4" fill="#ddf568" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </div>
              ) : (
                <div className="shift-graphic" aria-hidden="true">
                  <svg viewBox="0 0 64 36" fill="none">
                    <path d="M4 18H60" stroke="currentColor" strokeWidth="2.5" />
                    <rect x="4" y="12" width="28" height="12" fill="#ddf568" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </div>
              )}
              <div className="shift-copy">
                <p className="scene-note">
                  {activeShift ?? (topSites[0] ? `${duration(topSites[0].ms)} on your leading site (${rhythm.leadSharePct}% of your week).` : 'Your recorded sites for this week.')}
                </p>
                {topSites.length > 0 && (
                  <p className="mono small regular-summary">
                    Top {topSites.length} accounted for {rhythm.topSharePct}% across {activePeriod.sites.length} {activePeriod.sites.length === 1 ? 'site' : 'sites'}.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {scene === 2 && (
          <div className="scene-body scene2-body">
            {char && earned ? (
              <>
                <div className="character-poster">
                  <h2 className="character-split-title">
                    <span className="split-lead">{charLead}</span>{' '}
                    {charTail && <span className="split-tail">{charTail}</span>}
                  </h2>
                  <div className="character-stage" data-character={earned.id}>
                    <CharacterThread id={earned.id} />
                    <Art id={earned.id} style="original" />
                  </div>
                  <p className="character-caption">{char.caption}</p>
                </div>
                <div className="character-evidence-band">
                  <p className="mono small character-evidence">{earned.evidence}</p>
                  {isSample ? (
                    <span className="mono small character-evidence">Sample preview · Not shareable</span>
                  ) : (
                    <Action secondary onClick={sharePersonality}>Share personality</Action>
                  )}
                </div>
              </>
            ) : (
              <div className="character-fallback">
                <h2 className="character-split-title">
                  <span className="split-lead">A week</span>{' '}
                  <span className="split-tail">in numbers.</span>
                </h2>
                <div className="fallback-hero">
                  <strong className="weekly-total fallback-total">{activePeriod.opens}</strong>
                  <p className="mono fallback-unit">Tabs opened</p>
                </div>
                <div className="weekly-thread thread-scene-2" aria-hidden="true">
                  <span className="thread-rule" />
                </div>
                <dl className="fallback-ledger mono">
                  <div><dt>Sites</dt><dd>{activePeriod.sites.length}</dd></div>
                  <div><dt>Active dates</dt><dd>{activePeriod.activeDates}</dd></div>
                  <div><dt>Visits</dt><dd>{activePeriod.visits}</dd></div>
                </dl>
                <p className="scene-note">{activePeriod.sites.length} sites across {activePeriod.activeDates} active dates.</p>
              </div>
            )}
          </div>
        )}

        {scene === 3 && (
          <div className="scene-body scene3-body">
            <h2 className="scene3-headline">
              <span className="split-lead">Keep</span>{' '}
              <span className="split-tail">the week.</span>
            </h2>

            <div className="weekly-thread thread-scene-3" aria-hidden="true">
              <span className="thread-rule" />
            </div>

            <div className="mini-paper-slot">
              <div className="mini-paper-release" aria-hidden="true">
                <span className="mini-offcut" />
                <span className="mini-tooth" />
              </div>
              <div className="weekly-mini-paper paper">
                <div className="paper-wordmark">InternetReceipt</div>
                <p className="sample-stamp">{isSample ? 'Fictional sample' : 'Private'}</p>
                <p className="mono">{activePeriod.label}</p>
                <div className="dashed" />
                <strong>{duration(activePeriod.total)}</strong>
                <div className="dashed" />
                <p>{activePeriod.opens} tabs opened</p>
                <p>{activePeriod.sites.length} sites · {activePeriod.activeDates} active {activePeriod.activeDates === 1 ? 'date' : 'dates'}</p>
                {activeCopy && <p className="mini-copy">{activeCopy}</p>}
                <div className="dashed" />
                <p className="small">{activePeriod.coverage}</p>
              </div>
            </div>

            <div className="scene3-actions">
              {isSample ? (
                <Button primary onClick={exitSample}>Exit sample preview</Button>
              ) : (
                <>
                  <Action onClick={receipt}>View receipt</Action>
                  <Action onClick={share} secondary>Make a shareable receipt</Action>
                  {earned && <Action onClick={sharePersonality} secondary>Share personality</Action>}
                </>
              )}
            </div>
          </div>
        )}

        <div className="weekly-navigation">
          <button type="button" className="button secondary" disabled={scene === 0} onClick={() => advance(-1)}>
            <ArrowLeft size={17} aria-hidden="true" />Back
          </button>
          <button type="button" className="button secondary" disabled={scene === 3} onClick={() => advance(1)}>
            Next<ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </article>

      <p className="quiet small centered">{activePeriod.coverage}</p>
    </section>
  );
}
