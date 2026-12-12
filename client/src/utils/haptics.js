// Tiny wrapper so haptic feedback is a no-op where unsupported (desktop, iOS).
export function buzz(pattern = 12) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
