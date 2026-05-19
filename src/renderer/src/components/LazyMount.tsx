import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface LazyMountProps {
  /** Estimated height (in pixels) reserved for the placeholder. */
  placeholderHeight?: number;
  /**
   * If true, the children render immediately without observing. Use for the
   * first N items above the fold.
   */
  eager?: boolean;
  /** rootMargin passed to the IntersectionObserver. */
  rootMargin?: string;
  children: ReactNode;
}

/**
 * Renders a lightweight placeholder until the wrapper scrolls within
 * `rootMargin` of the viewport, then mounts `children`. After mounting, the
 * children stay mounted (we never unmount) so that ephemeral state — open
 * dropdowns, in-progress edits — survives subsequent scrolling.
 *
 * Used by HistoryPanel to keep the off-screen tail of an 80-item list out of
 * React's render path until the user actually scrolls toward it.
 */
export function LazyMount({
  placeholderHeight = 220,
  eager = false,
  rootMargin = '400px 0px',
  children
}: LazyMountProps): JSX.Element {
  const [mounted, setMounted] = useState(eager);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mounted || typeof IntersectionObserver === 'undefined') {
      // Older webview / SSR: skip observing and mount eagerly so we never get
      // stuck showing a placeholder forever.
      if (!mounted) {
        setMounted(true);
      }
      return;
    }

    const node = ref.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setMounted(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin }
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [mounted, rootMargin]);

  if (mounted) {
    return <>{children}</>;
  }

  return (
    <div
      ref={ref}
      className="lazy-mount-placeholder"
      style={{ minHeight: placeholderHeight }}
      aria-hidden="true"
    />
  );
}
