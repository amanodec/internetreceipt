import { useLayoutEffect, useRef, useState } from 'react';
import type { FocusReport } from './protocol';

export type FocusEnding = 'surface' | 'divider' | null;
const FRESH_MS = 2500;
type Witness = { id: string; mode: 'timed' | 'open'; deadline: number | null; seenAt: number };

/** Presentation evidence only. Never claims/acknowledges a completion or reads the worker. */
export class FocusWitness {
  private previous: Witness | null = null;
  private consumed = new Set<string>();
  away() { this.previous = null; }
  observe(focus: FocusReport, now: number, present: boolean, withdrawn = false): FocusEnding {
    const previous = this.previous;
    if (!present) this.away();
    if (withdrawn) return null;
    const { session, slip, completion } = focus;
    let ending: FocusEnding = null;
    if (slip && !this.consumed.has(slip.id)) {
      // Consume on first observation even if initial, hidden, stale, or otherwise skipped.
      this.consumed.add(slip.id);
      const timely = now >= slip.finishedAt && now - slip.finishedAt <= FRESH_MS;
      const witnessed = present && previous?.id === slip.id && previous.mode === slip.mode &&
        now >= previous.seenAt && now - previous.seenAt <= FRESH_MS;
      if (!session && timely && witnessed && !slip.early && !slip.delayed) {
        if (slip.mode === 'open') ending = 'divider';
        else if (completion?.phase === 'focus' && completion.id === slip.id && !completion.delayed &&
          completion.finishedAt === slip.finishedAt && previous.deadline === slip.finishedAt &&
          slip.elapsedMs >= slip.plannedMs) ending = 'surface';
      }
    }
    if (session && present && session.phase === 'focus' && !session.paused) {
      // An overdue display tick cannot manufacture fresh witness evidence after sleep.
      if (session.deadline === null || now <= session.deadline) {
        this.previous = { id: session.id, mode: session.mode, deadline: session.deadline, seenAt: now };
      }
    } else this.previous = null;
    return ending;
  }
}

/** Reuses FocusPage's existing clock render. No extra interval, poll, or background call. */
export function useFocusEnding(focus: FocusReport, now: number, withdrawn: boolean) {
  const witness = useRef(new FocusWitness());
  const [ending, setEnding] = useState<{ id: string; kind: FocusEnding } | null>(null);
  const stop = () => setEnding(null);
  useLayoutEffect(() => {
    const away = () => { witness.current.away(); setEnding(null); };
    const visibility = () => { if (document.hidden) away(); };
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const colours = matchMedia('(forced-colors: active)');
    const settle = () => { if (media.matches || colours.matches) setEnding(null); };
    const input = () => setEnding(null);
    window.addEventListener('pointerdown', input, true);
    window.addEventListener('keydown', input, true);
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', away);
    media.addEventListener('change', settle); colours.addEventListener('change', settle);
    return () => {
      window.removeEventListener('pointerdown', input, true);
      window.removeEventListener('keydown', input, true);
      window.removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', away);
      media.removeEventListener('change', settle); colours.removeEventListener('change', settle);
    };
  }, []);
  useLayoutEffect(() => {
    const present = !document.hidden && document.hasFocus();
    const kind = witness.current.observe(focus, Date.now(), present, withdrawn);
    if (withdrawn || !present || !focus.slip || focus.session) setEnding(null);
    else if (kind && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !matchMedia('(forced-colors: active)').matches) setEnding({ id: focus.slip.id, kind });
  }, [focus, now, withdrawn]);
  return { ending: ending && ending.id === focus.slip?.id ? ending.kind : null, stop };
}
