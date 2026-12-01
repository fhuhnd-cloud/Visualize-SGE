import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

interface ScrollToTopButtonProps {
  /** Ref to the scrollable element (or a wrapper element when `watchDescendantScroll` is true). */
  containerRef: React.RefObject<HTMLElement | null>;
  /** Minimum `scrollTop` in px before showing the button. Defaults to 180. */
  threshold?: number;
  /**
   * When true, listens to scroll events bubbling/capturing from any scrollable descendant inside
   * `containerRef` (useful for modals whose forms own the inner scroll container).
   */
  watchDescendantScroll?: boolean;
  /** Optional extra positioning classes (defaults to `bottom-4 right-4`). */
  className?: string;
}

export const ScrollToTopButton: React.FC<ScrollToTopButtonProps> = ({
  containerRef,
  threshold = 180,
  watchDescendantScroll = false,
  className = 'bottom-4 right-4',
}) => {
  const [visible, setVisible] = useState(false);
  const [activeScrollEl, setActiveScrollEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const evaluateScrollEl = (el: HTMLElement) => {
      const isScrolled = el.scrollTop > threshold;
      setVisible(isScrolled);
      setActiveScrollEl(isScrolled ? el : null);
    };

    if (watchDescendantScroll) {
      const onCaptureScroll = (e: Event) => {
        const target = e.target;
        if (target instanceof HTMLElement && root.contains(target)) {
          evaluateScrollEl(target);
        }
      };
      // Check initially in case already scrolled
      const firstScrollable = root.querySelector<HTMLElement>(
        '.overflow-y-auto, .overflow-auto'
      );
      if (firstScrollable) evaluateScrollEl(firstScrollable);

      root.addEventListener('scroll', onCaptureScroll, { capture: true, passive: true });
      return () => {
        root.removeEventListener('scroll', onCaptureScroll, { capture: true });
      };
    }

    const onScroll = () => evaluateScrollEl(root);
    onScroll();
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
    };
  }, [containerRef, threshold, watchDescendantScroll]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      const target =
        activeScrollEl ??
        (watchDescendantScroll
          ? containerRef.current?.querySelector<HTMLElement>('.overflow-y-auto, .overflow-auto')
          : containerRef.current);
      if (target) {
        target.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeScrollEl, containerRef, watchDescendantScroll]
  );

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Nach oben scrollen"
      title="Nach oben springen"
      className={`absolute z-40 inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/75 bg-white/75 text-slate-600 shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-slate-400 hover:bg-white/95 hover:text-slate-900 hover:shadow-md dark:border-slate-600/75 dark:bg-slate-800/75 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-800 ${className} ${
        visible
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-2 opacity-0'
      }`}
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  );
};
