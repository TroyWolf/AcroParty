import { useEffect, useState } from 'react';

const OPEN_THRESHOLD_PX = 120;    // smaller drops are toolbars, not a keyboard
const SETTLE_MS = 700;            // time for the keyboard to slide in

const NON_TEXT_INPUTS = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']);

function isTextField(el) {
  if (!el) return false;
  if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
  return el.tagName === 'INPUT' && !NON_TEXT_INPUTS.has(el.type);
}

/**
 * True while the on-screen keyboard is showing.
 *
 * Focus alone isn't enough: Android lets you close the keyboard (back/down
 * button) while the input keeps focus. So we also watch the visible viewport:
 * the keyboard counts as open only while a text field is focused AND the
 * viewport is clearly shorter than it was with no field focused. Works with
 * interactive-widget=resizes-content (Android) and on iOS, where only the
 * visual viewport shrinks.
 */
export function useKeyboardOpen(enabled = true) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setOpen(false);
      return;
    }
    const vv = window.visualViewport;
    const height = () => (vv ? vv.height : window.innerHeight);

    let baseline = height();          // viewport height with no keyboard
    let width = window.innerWidth;
    let settleTimer = null;
    let settling = false;            // keyboard may still be sliding in

    function measure() {
      const h = height();
      const focused = isTextField(document.activeElement);
      if (window.innerWidth !== width) {
        width = window.innerWidth;    // rotated: start over
        baseline = h;
      }
      if (!focused || h > baseline) baseline = h;
      const isOpen = focused && h < baseline - OPEN_THRESHOLD_PX;
      // Mid-animation resizes can look "closed"; don't flash the nav for them
      if (!isOpen && settling && focused) return;
      setOpen(isOpen);
    }

    function onFocusIn(e) {
      if (!isTextField(e.target)) return;
      // Hide the nav straight away rather than after the keyboard animates in;
      // re-check once it has settled in case no keyboard appeared (hardware
      // keyboard, or the browser kept it closed).
      setOpen(true);
      settling = true;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => { settling = false; measure(); }, SETTLE_MS);
    }

    // Wait a tick so document.activeElement reflects the new focus target
    const onFocusOut = () => setTimeout(() => {
      if (!isTextField(document.activeElement)) {
        settling = false;
        clearTimeout(settleTimer);
      }
      measure();
    }, 0);

    const target = vv ?? window;
    target.addEventListener('resize', measure);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    measure();
    return () => {
      clearTimeout(settleTimer);
      target.removeEventListener('resize', measure);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, [enabled]);

  return open;
}
