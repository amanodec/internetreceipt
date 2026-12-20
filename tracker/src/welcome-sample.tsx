import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { characters } from './characters';
import { Art } from './personal-ui';
import { Button } from './interaction';

const PREVIEW_LINES = [
  { site: 'example.com', duration: '24m' },
  { site: 'example.org', duration: '14m' },
  { site: 'docs.example', duration: '10m' },
] as const;

const SAMPLE_LINES = [
  { site: 'example.com', duration: '12m' },
  { site: 'example.org', duration: '8m' },
] as const;

const STEPS = ['Open', 'Discover', 'Hide'] as const;

/** Static illustrative receipt displayed as the first-install visual centerpiece. */
export function WelcomeReceiptPreview() {
  return (
    <article className="welcome-print paper welcome-showcase" aria-label="Illustrative sample receipt">
      <div className="paper-wordmark">InternetReceipt</div>
      <div className="paper-meta">
        <span className="sample-stamp">Fictional sample</span>
        <span>Sample · Today</span>
      </div>
      <div className="dashed" />
      <div className="paper-items">
        {PREVIEW_LINES.map(row => (
          <div key={row.site}>
            <span><bdi>{row.site}</bdi></span>
            <strong>{row.duration}</strong>
          </div>
        ))}
      </div>
      <div className="dashed" />
      <div className="paper-total">
        <span>EST. TIME</span>
        <strong>48m</strong>
      </div>
      <div className="paper-counts">
        <span>12 tabs opened</span>
        <span>3 sites</span>
      </div>
      <div className="dashed" />
      <div className="welcome-print-character">
        <Art id="collector" style="original" />
        <div className="welcome-print-caption">
          <h2>The Tab Collector</h2>
          <p>{characters.collector.caption}</p>
        </div>
      </div>
      <p className="paper-small">Fictional sample · No tracking</p>
    </article>
  );
}

/** Pre-consent "Keep One Line Private" 3-step rehearsal. Uses literal fictional data only. */
export function WelcomeSample({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const regionRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    regionRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const go = (next: number) => {
    if (next === 2 && step !== 2) setRevealed(false);
    setStep(Math.min(2, Math.max(0, next)));
  };

  return (
    <section
      ref={regionRef}
      tabIndex={-1}
      className="welcome-sample paper"
      aria-label="Keep One Line Private interactive sample"
    >
      <div className="sample-header">
        <span className="sample-stamp">Fictional sample · Tracking off</span>
        <button type="button" className="text-btn paper-text-btn" onClick={onClose}>
          Skip sample
        </button>
      </div>

      <div className="sample-steps" role="tablist" aria-label="Sample steps">
        {STEPS.map((label, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={step === index}
            className={`sample-step-tab${step === index ? ' is-current' : ''}`}
            onClick={() => go(index)}
          >
            <span className="mono">{index + 1}.</span> {label}
          </button>
        ))}
      </div>

      <div className="dashed" />

      {step === 0 && (
        <div className="sample-stage sample-stage-open">
          <div className="paper-wordmark">InternetReceipt</div>
          <div className="paper-meta">
            <span>Private slip</span>
            <span>Sample day</span>
          </div>
          <div className="dashed" />
          <div className="paper-items">
            {SAMPLE_LINES.map(row => (
              <div key={row.site}>
                <span><bdi>{row.site}</bdi></span>
                <strong>{row.duration}</strong>
              </div>
            ))}
          </div>
          <div className="dashed" />
          <div className="paper-total">
            <span>EST. TIME</span>
            <strong>20m</strong>
          </div>
          <p className="paper-small sample-takeaway">
            One private estimate, grouped by site: nothing imported from your history.
          </p>
        </div>
      )}

      {step === 1 && (
        <div className="sample-stage sample-stage-discover">
          <Art id="collector" style="original" className="sample-guide-art" />
          <div className="sample-guide-rows">
            {SAMPLE_LINES.map(row => (
              <div key={row.site} className="sample-guide-row">
                <span><bdi>{row.site}</bdi></span>
                <strong className="mono">{row.duration}</strong>
              </div>
            ))}
          </div>
          <p className="paper-small sample-takeaway">
            Your own character comes from recorded patterns.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="sample-stage sample-stage-hide">
          <div className="sample-proof-card" aria-live="polite">
            <div className="sample-proof-head">
              <span className="mono">Numbers only</span>
              <span className="mono">{revealed ? '1 website visible' : '0 websites visible'}</span>
            </div>
            <div className="dashed" />
            {revealed ? (
              <div className="paper-items">
                <div><span><bdi>example.com</bdi></span><strong>12m</strong></div>
                <div><span>Other sites</span><strong>8m</strong></div>
              </div>
            ) : (
              <p className="sample-proof-hidden">All website names hidden</p>
            )}
            <div className="dashed" />
            <div className="paper-total">
              <span>EST. TIME</span>
              <strong>20m</strong>
            </div>
          </div>

          <Button
            className="sample-toggle-btn"
            onClick={() => setRevealed(value => !value)}
          >
            {revealed ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            {revealed ? 'Hide name' : 'Include example.com'}
          </Button>

          <p className="paper-small sample-takeaway">
            Hidden names change what you share; your total stays intact.
          </p>
        </div>
      )}

      <div className="dashed" />

      <div className="sample-footer">
        {step > 0 ? (
          <Button onClick={() => go(step - 1)}>
            <ArrowLeft size={16} aria-hidden="true" />Back
          </Button>
        ) : <span />}
        {step < 2 ? (
          <Button primary onClick={() => go(step + 1)}>
            Next<ArrowRight size={16} aria-hidden="true" />
          </Button>
        ) : (
          <Button primary onClick={onClose}>
            Finish sample
          </Button>
        )}
      </div>
    </section>
  );
}
