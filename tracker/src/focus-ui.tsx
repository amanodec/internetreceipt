import { useEffect, useRef, useState } from 'react';
import { playChime } from './chime';
import { breakElapsedAt, focusElapsedAt, focusRemainingAt, validBreakMinutes, validFocusMinutes, type FocusPolicy, type FocusSlip } from './focus';
import { Art } from './personal-ui';
import { duration } from './print';
import { FOCUS_INTENTION_MAX, FOCUS_REFLECTION_MAX, normalizeMultiline, normalizeSingleLine } from './reflections';
import type { Command, FocusSessionView, Report, Response } from './protocol';
import { exclusionKey } from './site';

function focusReflectErrorText(error: string) {
  switch (error) {
    case 'quota': return 'Storage is full. Your draft is preserved—free space in Settings → Data & privacy and retry.';
    case 'limit': return 'Maximum reflections reached for this date. Your draft is preserved.';
    case 'stale': return 'This Focus receipt is no longer active. Your draft is preserved so you can copy it.';
    case 'clock': return 'The system clock changed unexpectedly. Correct it and retry; your draft is preserved.';
    case 'invalid': return 'Could not save this reflection. Check the length and characters, then retry.';
    default: return 'Could not save right now. Your draft is preserved; try again.';
  }
}

export function clockFormat(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function compactFocusLabel(session: FocusSessionView, now = Date.now()) {
  if (session.paused) return session.phase === 'break' ? 'Break paused' : 'Focus paused';
  if (session.phase === 'break') {
    const rem = Math.max(0, (session.deadline ?? now) - now);
    return `Break ${Math.max(1, Math.ceil(rem / 60000))}m`;
  }
  if (session.mode === 'open') {
    const elapsed = session.elapsed + (session.anchor !== null ? Math.max(0, now - session.anchor) : 0);
    return `Focus ${Math.floor(elapsed / 60000)}m`;
  }
  const rem = Math.max(0, (session.deadline ?? now) - now);
  return `Focus ${Math.max(1, Math.ceil(rem / 60000))}m`;
}

type Preset = '25/5' | '50/10' | 'custom' | 'open';

export function FocusPage({
  report,
  busy,
  act,
  loadList,
  refresh,
  onOpenDaily,
  onReflect,
  updatePending = false,
  chimeNote: externalChimeNote = '',
}: {
  report: Report;
  busy: boolean;
  act: (command: Command) => Promise<boolean | void>;
  loadList: () => Promise<string[] | null>;
  refresh: () => Promise<void>;
  onOpenDaily: (date: string) => void;
  onReflect?: (slipId: string, text: string) => Promise<Response>;
  updatePending?: boolean;
  chimeNote?: string;
}) {
  const { focus, status, exclusions } = report;
  const { session, slip, completion } = focus;
  const pausedTracking = status === 'paused';

  const [preset, setPreset] = useState<Preset>('25/5');
  const [customFocus, setCustomFocus] = useState('45');
  const [customBreak, setCustomBreak] = useState('5');
  const [policy, setPolicy] = useState<FocusPolicy>('timer');
  const [host, setHost] = useState('');
  const [list, setList] = useState<string[]>([]);
  const [intention, setIntention] = useState('');
  const [intentionError, setIntentionError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [revealedList, setRevealedList] = useState<string[] | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [reading, setReading] = useState('');
  const [chimeNote, setChimeNote] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const deadlineFired = useRef<string | null>(null);

  useEffect(() => {
    if (pausedTracking && policy !== 'timer') setPolicy('timer');
  }, [pausedTracking, policy]);

  useEffect(() => {
    setRevealedList(null);
    setConfirmCancel(false);
    setReading('');
  }, [session?.id, session?.revision]);

  useEffect(() => {
    if (!session || session.paused) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (session.deadline !== null && t >= session.deadline && deadlineFired.current !== `${session.id}:${session.phase}`) {
        deadlineFired.current = `${session.id}:${session.phase}`;
        void refresh();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session, refresh]);

  const parsedFocus = preset === '25/5' ? 25 : preset === '50/10' ? 50 : preset === 'open' ? null : Number(customFocus);
  const parsedBreak = preset === '25/5' ? 5 : preset === '50/10' ? 10 : Number(customBreak);
  const focusValid = preset === 'open' || (/^\d+$/.test(customFocus) && validFocusMinutes(parsedFocus));
  const breakValid = preset === '25/5' || preset === '50/10' || (/^\d+$/.test(customBreak) && validBreakMinutes(parsedBreak));
  const candidateKey = exclusionKey(host);
  const candidateExcluded = !!candidateKey && exclusions.includes(candidateKey);
  const effectivePolicy: FocusPolicy = pausedTracking ? 'timer' : policy;
  const listValid = effectivePolicy === 'timer' || list.length > 0;
  const normalizedIntention = normalizeSingleLine(intention, FOCUS_INTENTION_MAX);
  const intentionValid = normalizedIntention !== undefined;
  const intentionCount = normalizedIntention === null ? 0 : (normalizedIntention?.length ?? intention.length);

  const toggleReveal = async () => {
    if (revealedList) { setRevealedList(null); return; }
    setLoadingList(true);
    const items = await loadList();
    setLoadingList(false);
    setRevealedList(items ?? []);
  };

  const renderSession = (s: FocusSessionView) => {
    const viewSession = { ...s, list: [] };
    const isBreak = s.phase === 'break';
    const rem = focusRemainingAt(viewSession, now);
    const elapsed = isBreak ? breakElapsedAt(viewSession, now) : focusElapsedAt(viewSession, now);
    const displayMs = s.mode === 'open' && !isBreak ? elapsed : (rem ?? 0);
    const phaseTitle = isBreak
      ? (s.paused ? 'Break paused' : 'On break')
      : s.paused
        ? 'Focus paused'
        : pausedTracking
          ? 'Focusing · tracking paused'
          : 'Focusing';
    const policyLabel = s.policy === 'timer'
      ? (s.attributionStopped ? 'Timer only (browsing attribution off)' : 'Timer only')
      : s.policy === 'block'
        ? `Blocking ${s.listCount} ${s.listCount === 1 ? 'site' : 'sites'}`
        : `Allowing only ${s.listCount} ${s.listCount === 1 ? 'site' : 'sites'}`;

    return (
      <section className="focus-card stack">
        <div className="focus-head">
          <Art id="diver" />
          <div className="stack tight">
            <span className="sample-stamp">{phaseTitle}</span>
            <div className="focus-clock mono" aria-live="off">{clockFormat(displayMs)}</div>
            <p className="quiet small">
              {isBreak
                ? `Break · ${duration(s.breakMs)} planned`
                : s.mode === 'open'
                  ? 'Open-ended · elapsed time'
                  : `${duration(s.focusMs)} planned${s.breakMs > 0 ? ` · ${duration(s.breakMs)} break next` : ''}`}
            </p>
            {!isBreak && <p className="quiet small">{policyLabel}</p>}
            {!isBreak && s.intention && <p className="small focus-intention-display" dir="auto">Focusing on: “{s.intention}”</p>}
            {s.paused && <p className="small">Timer paused. Restrictions are lifted until you resume.</p>}
            {pausedTracking && !isBreak && <p className="small quiet">Tracking is paused globally. Only elapsed timer continues.</p>}
          </div>
        </div>

        <div className="actions">
          <button className="button secondary" type="button" onClick={() => setReading(`${phaseTitle}: ${clockFormat(displayMs)}`)}>Read current time</button>
          {s.paused
            ? <button className="button primary" disabled={busy} onClick={() => void act({ kind: 'focusResume' })}>Resume</button>
            : <button className="button secondary" disabled={busy} onClick={() => void act({ kind: 'focusPause' })}>Pause</button>}
          <button className="button primary" disabled={busy} onClick={() => void act({ kind: 'focusFinish' })}>{isBreak ? 'Finish break' : 'Finish now'}</button>
        </div>
        {reading && <p className="small quiet" role="status">{reading}</p>}

        {!confirmCancel ? (
          <div className="focus-utility">
            {!isBreak && s.policy !== 'timer' && (
              <button type="button" className="text-btn" disabled={loadingList} onClick={() => void toggleReveal()}>
                {revealedList ? 'Hide site list' : loadingList ? 'Loading site list…' : 'Show site list'}
              </button>
            )}
            <button type="button" className="text-btn" disabled={busy} onClick={() => setConfirmCancel(true)}>{isBreak ? 'Cancel break' : 'Cancel session'}</button>
          </div>
        ) : (
          <div className="stack tight alert" role="group" aria-label="Confirm cancel">
            <p className="small">{isBreak ? 'Cancel this break? Your completed Focus receipt stays intact.' : 'Discard the active timer and its in-progress Focus receipt data? Ordinary browsing history stays intact.'}</p>
            <div className="actions">
              <button className="button secondary" disabled={busy} onClick={() => setConfirmCancel(false)}>Keep running</button>
              <button className="button danger" disabled={busy} onClick={() => void act({ kind: 'focusCancel' })}>{isBreak ? 'Cancel break' : 'Discard session'}</button>
            </div>
          </div>
        )}
        {!isBreak && s.policy !== 'timer' && revealedList && (
          <ul className="focus-list-preview">
            {revealedList.map(k => <li key={k}><bdi>{k}</bdi></li>)}
          </ul>
        )}
      </section>
    );
  };

  const policyHelp = pausedTracking
    ? 'Tracking is paused. Only Timer only is available until you resume tracking.'
    : effectivePolicy === 'timer'
      ? 'No extra restrictions. Existing site budgets and visits still apply.'
      : effectivePolicy === 'block'
        ? 'Select sites to interrupt with a Focus slip during this session.'
        : 'Allow only the sites you list below; other eligible websites show a Focus slip.';

  return (
    <section className={`focus-page stack${slip ? ' has-slip' : ''}`}>
      <div className="focus-heading">
        <h1>Focus</h1>
        <p className="quiet">Set aside quiet browsing time alongside your receipt.</p>
      </div>

      {(chimeNote || externalChimeNote) && <p className="small quiet" role="status">{chimeNote || externalChimeNote}</p>}

      <div className="focus-layout">
        <div className="focus-main">
          {!session && completion?.phase === 'break' && (
            <div className="focus-card focus-break-done stack tight" role="status">
              <span className="sample-stamp">Break complete</span>
              <strong>Ready when you are.</strong>
              <p className="quiet small">{completion.delayed ? 'Your break finished while away. Start another Focus session below whenever you are ready.' : 'Your break finished. Start another Focus session below whenever you are ready.'}</p>
            </div>
          )}
          {session ? renderSession(session) : (
            <section className="focus-card stack">
              <div className="focus-head">
                <Art id="diver" />
                <div className="stack tight">
                  <h2>Start a Focus session</h2>
                  <p className="quiet small">One session per profile. Runs through sleep and shutdown; never starts tracking.</p>
                </div>
              </div>

              <fieldset className="focus-fieldset">
                <legend>Session length</legend>
                <div className="segmented focus-segmented">
                  {([
                    ['25/5', '25m focus · 5m break'],
                    ['50/10', '50m focus · 10m break'],
                    ['custom', 'Custom'],
                    ['open', 'Until I finish'],
                  ] as const).map(([value, label]) => (
                    <label key={value}>
                      <input type="radio" name="focus-preset" checked={preset === value} onChange={() => setPreset(value)} />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {(preset === 'custom' || preset === 'open') && (
                <div className="focus-custom-grid">
                  {preset === 'custom' && (
                    <label className="label">Focus minutes (1–1,440)
                      <input type="number" min="1" max="1440" value={customFocus} onChange={e => setCustomFocus(e.target.value)} />
                    </label>
                  )}
                  <label className="label">Break minutes (0–120, 0 = none)
                    <input type="number" min="0" max="120" value={customBreak} onChange={e => setCustomBreak(e.target.value)} />
                  </label>
                </div>
              )}
              {(!focusValid || !breakValid) && <p role="alert" className="small">Enter 1–1,440 focus minutes and 0–120 break minutes.</p>}

              <fieldset className="focus-fieldset">
                <legend>Website policy</legend>
                <div className="segmented focus-segmented">
                  <label><input type="radio" name="focus-policy" checked={effectivePolicy === 'timer'} onChange={() => setPolicy('timer')} /><span>Timer only</span></label>
                  <label><input type="radio" name="focus-policy" checked={effectivePolicy === 'block'} disabled={pausedTracking} onChange={() => setPolicy('block')} /><span>Block distractions</span></label>
                  <label><input type="radio" name="focus-policy" checked={effectivePolicy === 'allow'} disabled={pausedTracking} onChange={() => setPolicy('allow')} /><span>Allowlist only</span></label>
                </div>
                <p className="quiet small">{policyHelp}</p>
              </fieldset>

              {effectivePolicy !== 'timer' && (
                <div className="stack tight">
                  <form className="site-add" onSubmit={e => {
                    e.preventDefault();
                    if (candidateKey && !candidateExcluded) {
                      setList(prev => [...new Set([...prev, candidateKey])]);
                      setHost('');
                    }
                  }}>
                    <label className="label">{effectivePolicy === 'block' ? 'Add site to block' : 'Add allowed site'}
                      <input value={host} maxLength={253} spellCheck={false} autoComplete="off" placeholder="example.com" onChange={e => setHost(e.target.value)} />
                    </label>
                    <button type="submit" className="button secondary" disabled={!candidateKey || candidateExcluded}>Add</button>
                  </form>
                  {host && <p className="quiet small" aria-live="polite">{candidateExcluded ? 'This site is already excluded.' : !candidateKey ? 'Enter a valid public hostname.' : <>Applies to <bdi>{candidateKey}</bdi> and its subdomains.</>}</p>}
                  {list.length > 0 ? (
                    <div className="stack tight">
                      {effectivePolicy === 'allow' && <p className="small quiet">Exceptions: excluded sites, browser pages, and your daily budgets on allowed sites remain outside this allowlist.</p>}
                      {list.map(k => (
                        <div className="exclusion" key={k}>
                          <bdi>{k}</bdi>
                          <button type="button" className="text-button" onClick={() => setList(prev => prev.filter(x => x !== k))}>Remove</button>
                        </div>
                      ))}
                    </div>
                  ) : <p className="quiet small">Add at least one grouped site to start with this policy.</p>}
                </div>
              )}

              <label className="label focus-intention-field">
                <span>What are you focusing on? <span className="quiet small">(optional)</span></span>
                <input
                  type="text"
                  maxLength={FOCUS_INTENTION_MAX}
                  value={intention}
                  dir="auto"
                  autoComplete="off"
                  disabled={busy}
                  placeholder="Optional — e.g., Finish draft or review PRs"
                  onChange={e => { setIntention(e.target.value); setIntentionError(''); }}
                />
                <span className="quiet small mono">{intentionCount} / {FOCUS_INTENTION_MAX}</span>
              </label>
              {intentionError && <p role="alert" className="small">{intentionError}</p>}

              <button
                className="button primary"
                disabled={busy || !focusValid || !breakValid || !listValid || !intentionValid}
                onClick={async () => {
                  const check = normalizeSingleLine(intention, FOCUS_INTENTION_MAX);
                  if (check === undefined) {
                    setIntentionError('Enter up to 140 characters without control characters.');
                    return;
                  }
                  setIntentionError('');
                  const ok = await act({
                    kind: 'focusStart',
                    focusMinutes: parsedFocus,
                    breakMinutes: parsedBreak,
                    policy: effectivePolicy,
                    list: effectivePolicy === 'timer' ? [] : list,
                    ...(check ? { intention: check } : {}),
                  });
                  if (ok !== false) setIntention('');
                }}
              >
                Start Focus
              </button>
            </section>
          )}

          <details className="focus-prefs-disclosure">
            <summary>Toolbar badge &amp; completion chime</summary>
            <FocusPreferences report={report} busy={busy} act={act} setChimeNote={setChimeNote} />
          </details>
        </div>

        {slip && <FocusSlipCard slip={slip} canBreak={!session && slip.breakMs > 0 && !slip.breakUsed} busy={busy} updatePending={updatePending} act={act} onOpenDaily={onOpenDaily} onReflect={onReflect} />}
      </div>
    </section>
  );
}

export function FocusSlipCard({
  slip,
  canBreak,
  busy,
  updatePending = false,
  act,
  onOpenDaily,
  onReflect,
}: {
  slip: FocusSlip;
  canBreak: boolean;
  busy: boolean;
  updatePending?: boolean;
  act: (command: Command) => Promise<boolean | void>;
  onOpenDaily: (date: string) => void;
  onReflect?: (slipId: string, text: string) => Promise<Response>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const slipIdRef = useRef(slip.id);

  useEffect(() => {
    if (slipIdRef.current !== slip.id) {
      slipIdRef.current = slip.id;
      setEditing(false);
      setDraft('');
      setError('');
    }
  }, [slip.id]);

  const receiptDate = slip.dates[slip.dates.length - 1] ?? slip.dates[0];
  const normalized = normalizeMultiline(draft, FOCUS_REFLECTION_MAX);
  const valid = normalized !== undefined;
  const count = normalized === null ? 0 : (normalized?.length ?? draft.length);

  const save = async (text: string) => {
    if (!onReflect || saving || updatePending) return;
    const check = normalizeMultiline(text, FOCUS_REFLECTION_MAX);
    if (check === undefined) {
      setError('Enter up to 400 plain-text characters without control characters.');
      return;
    }
    setSaving(true);
    setError('');
    const res = await onReflect(slip.id, text);
    setSaving(false);
    if (res.ok) {
      setEditing(false);
      setDraft('');
    } else {
      setError(focusReflectErrorText(res.error));
    }
  };

  return (
    <article className="paper focus-paper stack" aria-label="Focus receipt">
      <div className="paper-wordmark">InternetReceipt</div>
      <div className="paper-meta">
        <span className="sample-stamp">Focus receipt</span>
        <span>{slip.mode === 'open' ? 'Open-ended' : `${duration(slip.plannedMs)} planned`}</span>
      </div>
      <div className="dashed" />
      <Art id="diver" style="original" className="paper-art" />
      <p className="paper-joke">Back at the surface.</p>
      {slip.intention && (
        <div className="focus-slip-section">
          <span className="paper-section-label">INTENTION</span>
          <p className="paper-reflection-text" dir="auto">{slip.intention}</p>
        </div>
      )}
      {slip.early && <p className="paper-evidence">Finished early</p>}
      {slip.delayed && <p className="paper-evidence">Completed while away or asleep</p>}
      <div className="dashed" />
      <div className="paper-total"><span>Elapsed focus session</span><strong>{duration(slip.elapsedMs)}</strong></div>
      <div className="paper-total">
        <span>Estimated browsing during session</span>
        <strong>{slip.browsingMs === null ? 'Browsing unavailable' : slip.browsingMs === 0 ? 'No browsing recorded' : duration(slip.browsingMs)}</strong>
      </div>
      {slip.browsingMs !== null && (
        <dl className="stats paper-stats">
          {slip.audioMs !== null && <div><dt>Sound-only time (included)</dt><dd>{duration(slip.audioMs)}</dd></div>}
          {slip.opens !== null && <div><dt>Tabs opened</dt><dd>{slip.opens}</dd></div>}
          {slip.blocks > 0 && <div><dt>Focus interruptions</dt><dd>{slip.blocks}</dd></div>}
        </dl>
      )}
      {slip.partial && <p className="paper-small">Partial recording · some intervals were paused or unverified.</p>}
      {onReflect && (
        <>
          <div className="dashed" />
          <div className="focus-slip-section">
            {slip.reflection && !editing ? (
              <>
                <div className="paper-reflection-head">
                  <span className="paper-section-label">ACCOMPLISHMENT</span>
                  <div className="paper-reflection-actions">
                    <button type="button" className="text-btn paper-text-btn" disabled={saving || updatePending} onClick={() => { setDraft(slip.reflection ?? ''); setError(''); setEditing(true); }}>Edit</button>
                    <button type="button" className="text-btn paper-text-btn" disabled={saving || updatePending} onClick={() => void save('')}>Delete</button>
                  </div>
                </div>
                <p className="paper-reflection-text" dir="auto">{slip.reflection}</p>
                {receiptDate && <p className="paper-small">Saved to daily receipt ({receiptDate}).</p>}
              </>
            ) : (
              <>
                <label className="paper-section-label" htmlFor="focus-accomplishment">What did you accomplish? (optional)</label>
                <textarea
                  id="focus-accomplishment"
                  className="paper-textarea"
                  dir="auto"
                  rows={2}
                  maxLength={FOCUS_REFLECTION_MAX}
                  disabled={saving || updatePending}
                  value={draft}
                  placeholder="Optional — note what came out of this session"
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape' && editing) { e.preventDefault(); setEditing(false); setError(''); }
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); void save(draft); }
                  }}
                />
                <div className="paper-reflection-bar">
                  <span className="paper-small">{count} / {FOCUS_REFLECTION_MAX}</span>
                  <div className="paper-reflection-actions">
                    {editing && <button type="button" className="text-btn paper-text-btn" disabled={saving} onClick={() => { setEditing(false); setError(''); }}>Cancel</button>}
                    <button type="button" className="text-btn paper-text-btn paper-save-btn" disabled={saving || updatePending || !valid || (!editing && normalized === null)} onClick={() => void save(draft)}>Save</button>
                  </div>
                </div>
              </>
            )}
            {error && <p role="alert" className="paper-small reflection-error">{error}</p>}
          </div>
        </>
      )}
      <div className="dashed" />
      <div className="actions">
        {canBreak && <button className="button primary" disabled={busy} onClick={() => void act({ kind: 'focusBreak' })}>Start {duration(slip.breakMs)} break</button>}
        <button className="button secondary" disabled={busy} onClick={() => void act({ kind: 'focusDismiss' })}>Dismiss</button>
      </div>
      {receiptDate && <button type="button" className="text-btn centered" onClick={() => onOpenDaily(receiptDate)}>View daily receipt ({receiptDate})</button>}
    </article>
  );
}

export function FocusPreferences({
  report,
  busy,
  act,
  setChimeNote,
}: {
  report: Report;
  busy: boolean;
  act: (command: Command) => Promise<boolean | void>;
  setChimeNote?: (msg: string) => void;
}) {
  return (
    <section className="settings-group stack">
      <h3>Focus timer preferences</h3>
      <label className="check">
        <input type="checkbox" checked={report.focus.badge} disabled={busy} onChange={e => void act({ kind: 'focusPreferences', badge: e.target.checked, sound: report.focus.sound, autoOpen: report.focus.autoOpen })} />
        Show Focus phase and time on the toolbar icon
      </label>
      <p className="quiet small">While a Focus session is active, its phase and remaining minutes replace the current-site badge.</p>
      <label className="check">
        <input type="checkbox" checked={report.focus.autoOpen} disabled={busy} onChange={e => void act({ kind: 'focusPreferences', badge: report.focus.badge, sound: report.focus.sound, autoOpen: e.target.checked })} />
        Show completion popup when Focus or break ends
      </label>
      <p className="quiet small">On by default. Opens the toolbar popup once during active browsing, with a toolbar dot if missed or turned off.</p>
      <label className="check">
        <input type="checkbox" checked={report.focus.sound} disabled={busy} onChange={e => void act({ kind: 'focusPreferences', badge: report.focus.badge, sound: e.target.checked, autoOpen: report.focus.autoOpen })} />
        Play a short completion chime
      </label>
      <div className="actions">
        <button type="button" className="button secondary" onClick={() => void playChime().then(r => setChimeNote?.(r === 'played' ? 'Chime preview played.' : 'Audio playback is blocked in this tab.'))}>Preview chime</button>
      </div>
      <p className="quiet small">Off by default. Plays locally when an InternetReceipt tab is open or the completion popup opens. Visual completion and the fallback dot always appear.</p>
    </section>
  );
}
