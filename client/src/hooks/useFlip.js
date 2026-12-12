import { useLayoutEffect, useRef } from 'react';

/**
 * FLIP animation for reordering lists. Attach `register(key)` as a ref to each
 * item; whenever `deps` change, items glide from their old position to the new.
 */
export function useFlip(deps) {
  const nodes = useRef(new Map());
  const rects = useRef(new Map());

  useLayoutEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    nodes.current.forEach((el, key) => {
      const prev = rects.current.get(key);
      const next = el.getBoundingClientRect();
      if (prev && !reduce) {
        const dy = prev.top - next.top;
        if (Math.abs(dy) > 1) {
          el.animate(
            [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
            { duration: 650, easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)' }
          );
        }
      }
      rects.current.set(key, next);
    });
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return (key) => (el) => {
    if (el) nodes.current.set(key, el);
    else nodes.current.delete(key);
  };
}
