import { useLayoutEffect, useRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  primary?: boolean;
  danger?: boolean;
  pending?: boolean;
};

/** Shared action face. Busy controls keep their label, dimensions and native fence. */
export function Button({primary=false, danger=false, pending=false, disabled=false,
  type='button', className='', ...props}: ButtonProps) {
  const variant = primary ? 'primary' : danger ? 'danger' : 'secondary';
  return <button {...props} type={type} className={`button ${variant} ${className}`.trim()}
    disabled={disabled || pending} aria-busy={pending || undefined}/>;
}

/** Keep the browser's native modal focus management, with an adjacent
 *  fallback when a confirmed action disables or removes the opener. */
export function useModalDialog(fallback = '[data-modal-return="confirmation"]') {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const scope = opener?.closest('form, section');
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      requestAnimationFrame(() => {
        if (document.querySelector('dialog[open]')) return;
        const active = document.activeElement;
        if (active && active !== document.body && active.isConnected && !active.matches(':disabled')) return;
        const target = opener instanceof HTMLElement && opener.isConnected &&
          !opener.matches(':disabled') && opener !== document.body ? opener :
          scope?.querySelector<HTMLElement>('[data-modal-return]:not(:disabled)') ??
          document.querySelector<HTMLElement>(fallback + ':not(:disabled)') ??
          document.querySelector<HTMLElement>('[data-modal-return="confirmation"]:not(:disabled)') ??
          document.querySelector<HTMLElement>('.settings-nav button[aria-current]') ??
          document.querySelector<HTMLElement>('nav button[aria-current]');
        target?.focus({preventScroll: true});
      });
    };
  }, [fallback]);
  return ref;
}

/** Keep async announcements outside busy controls so they are announced
 *  independently of the controls' native disabled state. */
export function PendingStatus({pending, children = 'Updating…', className='sr-only'}:
  {pending: boolean; children?: string; className?: string}) {
  return <span className={className} role="status">{pending ? children : ''}</span>;
}

/** A deliberate edit owns focus; a completion never opens a writing field. */
export function useWritingFocus(editing: string | null, returned: string | null = null, available = true) {
  const scope = useRef<HTMLElement>(null);
  const previous = useRef<string | null>(null);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = editing;
    if (!available) return;
    if (editing) scope.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus({preventScroll: true});
    else if (returned || before) {
      const target = [...(scope.current?.querySelectorAll<HTMLElement>('[data-writing-return]') ?? [])]
        .find(node => node.dataset.writingReturn === (returned || before) && !node.matches(':disabled'));
      target?.focus({preventScroll: true});
    }
  }, [editing, returned, available]);
  return scope;
}
