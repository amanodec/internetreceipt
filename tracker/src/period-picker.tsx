import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { addDates } from './core';
import { dateText, monday, type Period } from './period';

export function validReportingDate(value: string, first: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < first || value > today) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function shiftMonth(value: string, delta: number) {
  const d = new Date(value + 'T00:00:00Z');
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + delta);
  const end = new Date(d.getTime());
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(day, end.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

const fullDate = (date: string) => new Intl.DateTimeFormat('en', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(date + 'T00:00:00Z'));

/** Calendar selections use the bounded, reporting-zone date path.
 * Calendar exploration is entirely local and never reads another report. */
export function PeriodPicker({ period, first, today, change }: {
  period: Pick<Period, 'kind' | 'date' | 'label'>; first: string; today: string;
  change: (kind: Period['kind'], date: string) => void;
}) {
  const clamp = (date: string) => date < first ? first : date > today ? today : date;
  const selected = clamp(period.date);
  const [isOpen, setOpen] = useState(false);
  const [cursor, setCursor] = useState(selected);
  const [month, setMonth] = useState(selected.slice(0, 7));
  const [hovered, setHovered] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const focusDay = useRef(false);
  const id = useId();
  const close = () => { setOpen(false); opener.current?.focus({ preventScroll: true }); };
  const open = (button: HTMLButtonElement) => {
    opener.current = button; setCursor(selected); setMonth(selected.slice(0, 7));
    setHovered(null); focusDay.current = true; setOpen(true);
  };
  const choose = (date: string) => {
    if (!validReportingDate(date, first, today)) return;
    close(); change(period.kind, period.kind === 'week' ? monday(date) : date);
  };
  useLayoutEffect(() => {
    if (!isOpen) return;
    if (focusDay.current) {
      root.current?.querySelector<HTMLButtonElement>(`button[data-date="${cursor}"]`)?.focus({ preventScroll: true });
      focusDay.current = false;
    }
  }, [isOpen, cursor, month]);
  useEffect(() => {
    if (!isOpen) return;
    const dismiss = (e: Event) => { if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false); };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('focusin', dismiss); document.removeEventListener('keydown', escape); };
  }, [isOpen]);
  // Selection/retention changes from outside the picker close the open calendar.
  useEffect(() => { setOpen(false); }, [period.date, period.kind, first, today]);
  const move = (date: string) => { const d = clamp(date); focusDay.current = true; setCursor(d); setMonth(d.slice(0, 7)); setHovered(null); };
  const gridStart = monday(month + '-01');
  const monthLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'));
  const preview = hovered ?? cursor;
  const range = (date: string) => `${dateText(monday(date))} – ${dateText(addDates(monday(date), 6))}${addDates(monday(date), 6) > today ? ` · through ${dateText(today)}` : ''}`;
  return <div ref={root} className="period-picker" onKeyDown={e => { if (e.key === 'Escape' && isOpen) { e.preventDefault(); e.stopPropagation(); close(); } }}>
    <button type="button" className="calendar-trigger" aria-haspopup="dialog" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={e => isOpen ? close() : open(e.currentTarget)}>{period.label}</button>
    {isOpen && <div className="calendar-panel" role="dialog" aria-label="Choose reporting date" id={id}>
        <div className="calendar-heading">
          <button type="button" className="icon-btn" aria-label="Previous month" disabled={month <= first.slice(0, 7)} onClick={() => { const d = clamp(shiftMonth(cursor, -1)); setCursor(d); setMonth(d.slice(0, 7)); setHovered(null); }}><ChevronLeft size={18}/></button>
          <strong role="status" aria-live="polite">{monthLabel}</strong>
          <button type="button" className="icon-btn" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => { const d = clamp(shiftMonth(cursor, 1)); setCursor(d); setMonth(d.slice(0, 7)); setHovered(null); }}><ChevronRight size={18}/></button>
          <button type="button" className="icon-btn" aria-label="Close calendar" onClick={close}><X size={16}/></button>
        </div>
        <div role="grid" aria-label={monthLabel} className="calendar-grid">
          <div role="row" className="calendar-weekdays">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => <span role="columnheader" key={d}>{d}</span>)}</div>
          {Array.from({ length: 6 }, (_, row) => <div role="row" key={row}>{Array.from({ length: 7 }, (_, col) => {
            const date = addDates(gridStart, row * 7 + col), available = date >= first && date <= today;
            const chosen = available && (period.kind === 'week' ? monday(date) === period.date : date === period.date);
            return <div role="gridcell" aria-selected={chosen} key={date} className={chosen ? 'calendar-selected' : undefined}><button type="button" data-date={date} tabIndex={date === cursor ? 0 : -1} disabled={!available} aria-label={fullDate(date)} aria-current={date === today ? 'date' : undefined} className={date.slice(0, 7) !== month ? 'adjacent-month' : undefined}
              onPointerEnter={() => setHovered(date)} onPointerLeave={() => setHovered(null)} onFocus={() => { setCursor(date); setHovered(null); }} onClick={() => choose(date)}
              onKeyDown={e => {
                let next: string | undefined;
                if (e.key === 'ArrowLeft') next = addDates(date, -1);
                if (e.key === 'ArrowRight') next = addDates(date, 1);
                if (e.key === 'ArrowUp') next = addDates(date, -7);
                if (e.key === 'ArrowDown') next = addDates(date, 7);
                if (e.key === 'Home') next = monday(date);
                if (e.key === 'End') next = addDates(monday(date), 6);
                if (e.key === 'PageUp') next = shiftMonth(date, -1);
                if (e.key === 'PageDown') next = shiftMonth(date, 1);
                if (next) { e.preventDefault(); move(next); }
              }}>{Number(date.slice(-2))}</button></div>;
          })}</div>)}
        </div>
        <p className="calendar-footer small" aria-live="polite">{preview < first ? 'Detailed history expired' : preview > today ? 'Future date unavailable' : period.kind === 'week' ? range(preview) : fullDate(preview)}</p>
    </div>}
  </div>;
}
