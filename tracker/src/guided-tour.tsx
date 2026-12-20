import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pin, Puzzle, X } from 'lucide-react';
import { Button } from './interaction';

export type TourTarget = 'overview' | 'settings' | 'focus' | 'receipt';

interface TourStop {
  title: string;
  target: TourTarget;
  destination: string;
  summary: string;
}

const TOUR_STOPS: readonly TourStop[] = [
  {
    title: 'Overview',
    target: 'overview',
    destination: 'Overview',
    summary: 'See your daily rhythm and top websites at a glance. Switch between Day and Week without losing your place.',
  },
  {
    title: 'Website budgets',
    target: 'settings',
    destination: 'Settings → Website controls',
    summary: 'Set daily time budgets or Gentle, Mindful, and Strict visit timers for specific sites. Rules stay local on this device.',
  },
  {
    title: 'Focus',
    target: 'focus',
    destination: 'Focus',
    summary: 'Protect uninterrupted work with a timed 25/5 block or an open session. Elapsed focus time stays separate from browsing.',
  },
  {
    title: 'Receipt',
    target: 'receipt',
    destination: 'Receipt',
    summary: 'Your full daily slip stays private here. When creating a shareable image, website names start hidden in Numbers only.',
  },
  {
    title: 'Settings',
    target: 'settings',
    destination: 'Settings',
    summary: 'Pause tracking, adjust idle or badge settings, export diagnostics, or erase data anytime. Replay this tour whenever you like.',
  },
];

/** Non-blocking, dismissible browser toolbar pinning cue. */
export function PinningHint({ onDismiss, compact = false }: { onDismiss?: () => void; compact?: boolean }) {
  return (
    <aside className={`pin-hint${compact ? ' pin-hint-compact' : ''}`} aria-label="Toolbar pinning tip">
      <div className="pin-hint-mark" aria-hidden="true">
        <img src="/assets/icon-48.png" alt="" width={28} height={28} />
        <span className="pin-hint-badge"><Pin size={11} /></span>
      </div>
      <div className="pin-hint-copy">
        <strong>Pin InternetReceipt to your toolbar</strong>
        <p className="small quiet">
          Open the Extensions menu (<Puzzle size={13} className="inline-icon" aria-hidden="true" />) and click the pin icon for quick receipts and today’s live site timer.
        </p>
      </div>
      {onDismiss && (
        <button type="button" className="icon-btn pin-hint-close" aria-label="Dismiss pinning tip" onClick={onDismiss}>
          <X size={18} />
        </button>
      )}
    </aside>
  );
}

/** Calm post-consent tour invitation tucked above Overview. */
export function TourInvite({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  return (
    <div className="tour-invite" role="region" aria-label="Optional guided tour">
      <div className="tour-invite-copy">
        <strong>New here?</strong>
        <span className="small quiet">Take a 1-minute look at Overview, budgets, Focus, Receipt, and Settings.</span>
      </div>
      <div className="tour-invite-actions">
        <Button onClick={onStart}>Take a quick tour</Button>
        <button type="button" className="text-btn" onClick={onSkip}>Skip tour</button>
      </div>
    </div>
  );
}

/** Isolated 5-stop interactive tour. Never touches real reports, sessions, rules, or storage. */
export function GuidedTour({
  onClose,
  onStepChange,
  returnFocus,
}: {
  onClose: () => void;
  onStepChange?: (target: TourTarget | null) => void;
  returnFocus?: () => void;
}) {
  const [step, setStep] = useState(0);
  const [overviewMode, setOverviewMode] = useState<'day' | 'week'>('day');
  const [budget, setBudget] = useState<20 | 30>(20);
  const [focusMode, setFocusMode] = useState<'25/5' | 'open'>('25/5');
  const [hideName, setHideName] = useState(true);
  const [activeCat, setActiveCat] = useState<'Appearance & voice' | 'Receipts & reminders' | 'Data & privacy'>('Appearance & voice');
  const regionRef = useRef<HTMLElement>(null);

  const current = TOUR_STOPS[step]!;

  useLayoutEffect(() => {
    regionRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    onStepChange?.(current.target);
    return () => onStepChange?.(null);
  }, [current.target, onStepChange]);

  const finish = useCallback(() => {
    onClose();
    requestAnimationFrame(() => returnFocus?.());
  }, [onClose, returnFocus]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  return (
    <section ref={regionRef} tabIndex={-1} className="guided-tour" role="region" aria-label={`Guided tour: ${current.title}`}>
      <div className="tour-top">
        <span className="sample-stamp">Fictional example · No changes to your data</span>
        <div className="tour-top-right">
          <span className="mono small quiet" aria-live="polite">{step + 1} of {TOUR_STOPS.length}</span>
          <button type="button" className="text-btn" onClick={finish}>Skip tour</button>
        </div>
      </div>

      <div className="tour-index" role="tablist" aria-label="Tour stops">
        {TOUR_STOPS.map((item, index) => (
          <button
            key={item.title}
            type="button"
            role="tab"
            aria-selected={step === index}
            className={`tour-index-item${step === index ? ' is-current' : ''}`}
            onClick={() => setStep(index)}
          >
            <span className="mono">{index + 1}.</span> {item.title}
          </button>
        ))}
      </div>

      <div className="tour-body">
        <div className="tour-copy">
          <p className="overline quiet">{current.destination}</p>
          <h2>{current.title}</h2>
          <p>{current.summary}</p>
        </div>

        <div className="tour-demo">
          {step === 0 && (
            <div className="tour-demo-box">
              <div className="tour-demo-row">
                <div className="tour-pills" role="group" aria-label="Sample period">
                  <button type="button" aria-pressed={overviewMode === 'day'} onClick={() => setOverviewMode('day')}>Day</button>
                  <button type="button" aria-pressed={overviewMode === 'week'} onClick={() => setOverviewMode('week')}>Week</button>
                </div>
                <strong className="mono">{overviewMode === 'day' ? '24m today' : '2h 10m this week'}</strong>
              </div>
              <div className="tour-bars" aria-hidden="true">
                {(overviewMode === 'day' ? [18, 42, 76, 34, 60, 22] : [45, 70, 52, 88, 64, 30, 40]).map((h, i) => (
                  <span key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="tour-demo-box">
              <div className="tour-demo-row">
                <span className="mono">example.com · 12m used</span>
                <strong className="mono">{budget - 12}m left</strong>
              </div>
              <div className="tour-demo-row">
                <span className="small quiet">Sample daily limit</span>
                <div className="tour-pills" role="group" aria-label="Sample budget">
                  <button type="button" aria-pressed={budget === 20} onClick={() => setBudget(20)}>20m</button>
                  <button type="button" aria-pressed={budget === 30} onClick={() => setBudget(30)}>30m</button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="tour-demo-box">
              <div className="tour-pills" role="group" aria-label="Sample focus preset">
                <button type="button" aria-pressed={focusMode === '25/5'} onClick={() => setFocusMode('25/5')}>25/5</button>
                <button type="button" aria-pressed={focusMode === 'open'} onClick={() => setFocusMode('open')}>Until I finish</button>
              </div>
              <p className="mono tour-demo-stat">
                {focusMode === '25/5' ? '25:00 focus · 5m break' : '00:00 elapsed · No deadline'}
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="tour-demo-box">
              <div className="tour-demo-row">
                <span className="mono">{hideName ? '0 websites visible' : 'example.com · 12m'}</span>
                <strong className="mono">20m total</strong>
              </div>
              <button type="button" className="button secondary" onClick={() => setHideName(v => !v)}>
                {hideName ? 'Include example.com' : 'Hide name'}
              </button>
            </div>
          )}

          {step === 4 && (
            <div className="tour-demo-box">
              <div className="tour-pills" role="tablist" aria-label="Sample settings categories">
                {(['Appearance & voice', 'Receipts & reminders', 'Data & privacy'] as const).map(cat => (
                  <button key={cat} type="button" role="tab" aria-selected={activeCat === cat} onClick={() => setActiveCat(cat)}>
                    {cat}
                  </button>
                ))}
              </div>
              <p className="small quiet">
                {activeCat === 'Appearance & voice' && 'Theme, observations, toolbar time badge, and Replay tour.'}
                {activeCat === 'Receipts & reminders' && 'Opt-in daily toolbar reminder and optional time valuation.'}
                {activeCat === 'Data & privacy' && 'Optional diagnostics, retention limit, date deletion, and full reset.'}
              </p>
              <PinningHint compact />
            </div>
          )}
        </div>
      </div>

      <div className="tour-footer">
        {step > 0 ? (
          <Button onClick={() => setStep(s => s - 1)}>
            <ArrowLeft size={16} aria-hidden="true" />Back
          </Button>
        ) : <span />}
        {step < TOUR_STOPS.length - 1 ? (
          <Button primary onClick={() => setStep(s => s + 1)}>
            Next<ArrowRight size={16} aria-hidden="true" />
          </Button>
        ) : (
          <Button primary onClick={finish}>Finish</Button>
        )}
      </div>
    </section>
  );
}
