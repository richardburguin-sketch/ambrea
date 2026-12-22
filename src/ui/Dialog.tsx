import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackCloses } from '../app/nav';

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

interface DialogProps {
  title: string;
  onClose(): void;
  children: ReactNode;
  /** Buttons, right-aligned */
  actions: ReactNode;
  /** Element to focus first (otherwise the first focusable one) */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Element to give the focus back to on close (default: the element that opened it) */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
  testId?: string;
  /** Takes the whole screen (step by step, D-98): what is under stays as it was */
  fullScreen?: boolean;
  /** Above the title: progress of a step by step */
  header?: ReactNode;
}

/**
 * Modal dialog (design system § 5): white, 20 px radius, Fraunces title, focus kept inside,
 * closed with Échap, focus given back to the element that opened it.
 */
export function Dialog({
  title,
  onClose,
  children,
  actions,
  initialFocus,
  returnFocusTo,
  testId,
  fullScreen = false,
  header,
}: DialogProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  // The phone's back button closes the dialog instead of leaving Ambrea (A-RM-01)
  useBackCloses(onClose);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = initialFocus?.current ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    return () => {
      // Read at close on purpose: the element to return to is the one on screen at that moment
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const target = returnFocusTo?.current ?? opener;
      if (target?.isConnected) {
        target.focus();
        return;
      }
      // The opener is gone (album deleted, list replaced by a confirmation): unless another
      // dialog has taken the focus meanwhile, fall back to the page title
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (!active || active === document.body)
          document.querySelector<HTMLElement>('[data-focus-fallback]')?.focus();
      });
    };
    // Only on open/close
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A-B10-05: when the phone keyboard shrinks the window, the field being filled stays in view
  // above the buttons (`scroll-padding` of .dialog)
  useEffect(() => {
    const keepInView = () => {
      const field = document.activeElement;
      if (field?.matches('input, textarea') && ref.current?.contains(field))
        field.scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('resize', keepInView);
    return () => window.removeEventListener('resize', keepInView);
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !ref.current) return;
    const focusable = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  // At the end of the page, not inside the bar that opened it: no bar or panel (A-B-02) can
  // stack above a window, whatever their own stacking
  return createPortal(
    // A click outside does not close it: a name being typed is never lost by accident
    <div className={`dialog-backdrop${fullScreen ? ' dialog-backdrop--full' : ''}`}>
      <div
        ref={ref}
        className={`dialog${fullScreen ? ' dialog--full' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        data-testid={testId}
      >
        {header}
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        <div className="dialog__body">{children}</div>
        <div className="dialog__actions">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}
