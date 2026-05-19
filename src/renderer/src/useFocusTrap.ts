import type { MutableRefObject } from 'react';
import { useEffect, useRef } from 'react';

export interface FocusTrapOptions {
  /**
   * Pass an Esc handler to wire common modal close-on-Esc UX. The trap will
   * also stopPropagation so global shortcuts don't fire while the modal is open.
   */
  onEscape?: () => void;
  /**
   * Set false for non-modal panels (Result panel, Announcement) where stealing
   * focus on mount steals it from whatever the user is editing in the toolbar.
   */
  autoFocus?: boolean;
}

export function useFocusTrap<T extends HTMLElement>(
  options: FocusTrapOptions = {}
): MutableRefObject<T | null> {
  const containerRef = useRef<T>(null);
  const onEscapeRef = useRef(options.onEscape);
  onEscapeRef.current = options.onEscape;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const previouslyFocused = document.activeElement as HTMLElement | null;

    if (options.autoFocus !== false) {
      const firstFocusable = container.querySelector<HTMLElement>(focusableSelector);
      firstFocusable?.focus();
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (!container) return;

      // Only handle keys that originated inside the trapped panel. Listening
      // on `document` lets us catch tab events even when focus drifted to a
      // child input — but we must reject events from outside, otherwise
      // multiple traps fight over Tab.
      const target = event.target as Node | null;
      if (!target || !container.contains(target)) return;

      if (event.key === 'Escape' && onEscapeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onEscapeRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusables = Array.from(container.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      // Only restore focus if it didn't leave the document; avoids stealing
      // focus back when the parent unmounted because the user clicked outside.
      if (previouslyFocused && document.body.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return containerRef;
}
