// Fire-and-forget sound effect. Browsers may block autoplay — ignore that.
export function playSfx(src, volume = 1) {
  try {
    const a = new Audio(src);
    a.volume = volume;
    a.play().catch(() => {});
    return a;
  } catch {
    return null;
  }
}
