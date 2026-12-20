import { useEffect, useState } from 'react';
import type { ValuationConfig, ValuationCurrency } from './core';
import type { Period } from './period';
import { duration } from './print';
import { SelectControl } from './select-control';
import { CURRENCIES, evaluatePeriod, formatCurrencyAmount, parseHourlyRate } from './valuation';

const CURRENCY_LIST = Object.values(CURRENCIES);

export function ValuationPanel({
  period,
  valuation,
  busy,
  save,
  share,
}: {
  period: Period;
  valuation: ValuationConfig | null;
  busy: boolean;
  save: (config: ValuationConfig | null) => Promise<boolean>;
  share: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [currency, setCurrency] = useState<ValuationCurrency>(valuation?.currency ?? 'USD');
  const [rateInput, setRateInput] = useState('');

  useEffect(() => {
    if (valuation) setCurrency(valuation.currency);
  }, [valuation]);

  if (!open && !valuation) {
    return (
      <section className="valuation-collapsed">
        <button type="button" className="text-btn" onClick={() => { setEditing(true); setOpen(true); }}>
          What would this time be worth?
        </button>
      </section>
    );
  }

  const parsed = parseHourlyRate(rateInput, currency);
  const example = parsed ? formatCurrencyAmount(BigInt(parsed), currency) : null;

  if (editing || !valuation) {
    return (
      <section className="paper valuation-card stack" aria-label="Time Valuation setup">
        <div className="paper-meta">
          <span className="sample-stamp">Private · Hypothetical</span>
          {valuation && <button type="button" className="text-btn" onClick={() => setEditing(false)}>Cancel</button>}
          {!valuation && <button type="button" className="text-btn" onClick={() => { setOpen(false); setEditing(false); }}>Close</button>}
        </div>
        <h2>Hypothetical value of recorded time</h2>
        <p className="quiet small">
          Enter your own hourly rate to see what recorded browsing time represents at that rate. No salary inference, currency conversion, or network lookup. Saved encrypted in this profile only. No money was spent or lost in this calculation.
        </p>
        <label className="label">
          Currency
          <SelectControl
            aria-label="Currency"
            value={currency}
            disabled={busy} aria-busy={busy||undefined}
            onChange={e => {
              setCurrency(e.target.value as ValuationCurrency);
              // Changing currency requires re-entering the rate unambiguously.
              setRateInput('');
            }}
          >
            {CURRENCY_LIST.map(c => (
              <option key={c.code} value={c.code}>{c.code} · {c.name}</option>
            ))}
          </SelectControl>
        </label>
        <label className="label">
          Hourly rate ({currency}, {CURRENCIES[currency].digits === 0 ? 'whole units' : `up to ${CURRENCIES[currency].digits} decimals`})
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder={CURRENCIES[currency].digits === 0 ? '500' : CURRENCIES[currency].digits === 3 ? '12.500' : '25.00'}
            value={rateInput}
            disabled={busy} aria-busy={busy||undefined}
            onChange={e => setRateInput(e.target.value)}
          />
        </label>
        {rateInput && !parsed && (
          <p role="alert" className="small">
            Enter a positive amount up to 1,000,000 {currency} with {CURRENCIES[currency].digits === 0 ? 'whole units only' : `at most ${CURRENCIES[currency].digits} decimal places`} and no commas or exponents.
          </p>
        )}
        {example && <p className="small mono" role="status">1 hour at this rate = {example}</p>}
        <div className="actions">
          <button
            type="button"
            className="button primary"
            disabled={busy || !parsed} aria-busy={busy||undefined}
            onClick={() => void save({ currency, minorRate: parsed! }).then(ok => { if (ok) { setEditing(false); setOpen(true); setRateInput(''); } })}
          >
            Save rate
          </button>
          {valuation && (
            <button
              type="button"
              className="button danger"
              disabled={busy} aria-busy={busy||undefined}
              onClick={() => void save(null).then(ok => { if (ok) { setEditing(false); setOpen(false); setRateInput(''); } })}
            >
              Turn off
            </button>
          )}
        </div>
      </section>
    );
  }

  const slip = evaluatePeriod(period, valuation);
  return (
    <article className="paper valuation-card stack" aria-label="Hypothetical time valuation">
      <div className="paper-meta">
        <span className="sample-stamp">Private · Hypothetical</span>
        <span>{slip.rateFormatted}</span>
      </div>
      <div className="dashed" />
      <h2>Hypothetical value of recorded time</h2>
      <p className="small quiet">No money was spent or lost in this calculation.</p>
      {!period.recordedDates || !period.total ? (
        <p className="quiet small">No recorded browsing time for this period. No estimate for unavailable data.</p>
      ) : (
        <>
          <div className="paper-total valuation-total">
            <span>{slip.ongoing ? 'Total · so far' : 'Total'}</span>
            <strong>{slip.totalFormatted}</strong>
          </div>
          <div className="dashed" />
          <div className="paper-items">
            {slip.lines.map(line => (
              <div key={line.key} className="valuation-line">
                <span><bdi>{line.key}</bdi><small className="quiet"> · {duration(line.ms)}</small></span>
                <strong>{line.formatted}</strong>
              </div>
            ))}
          </div>
          {slip.roundingDifference && (
            <p className="paper-small">Lines round independently and may differ slightly from the total.</p>
          )}
        </>
      )}
      <p className="paper-small">{slip.coverage}</p>
      <div className="dashed" />
      <div className="actions">
        <button type="button" className="button secondary" disabled={busy} aria-busy={busy||undefined} onClick={() => { setRateInput(''); setEditing(true); }}>Edit</button>
        <button type="button" className="button danger" disabled={busy} aria-busy={busy||undefined} onClick={() => void save(null).then(ok => { if (ok) setOpen(false); })}>Turn off</button>
      </div>
      {period.total > 0 && (
        <button type="button" className="button primary" disabled={busy} aria-busy={busy||undefined} onClick={share}>
          Share hypothetical total
        </button>
      )}
    </article>
  );
}
