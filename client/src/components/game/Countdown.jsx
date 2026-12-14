import { useCountdown } from '../../hooks/useCountdown.js';
import styles from './Countdown.module.css';

const R = 42;
const CIRC = 2 * Math.PI * R;

/** Circular ring timer. Turns coral and pulses in the last 10 seconds. */
export default function Countdown({ phaseEndsAt, total, size, label }) {
  const remaining = useCountdown(phaseEndsAt);
  const pct = total ? Math.max(0, Math.min(1, remaining / total)) : 1;
  const urgent = remaining <= 10;
  const critical = remaining <= 5 && remaining > 0;

  return (
    <div
      className={`${styles.wrap} ${urgent ? styles.urgent : ''} ${critical ? styles.critical : ''}`}
      style={size ? { '--ring': `${size}px` } : undefined}
      role="timer"
      aria-label={`${remaining} seconds left`}
    >
      <svg viewBox="0 0 100 100" className={styles.svg}>
        <circle cx="50" cy="50" r={R} className={styles.track} />
        <circle
          cx="50" cy="50" r={R}
          className={styles.fill}
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - pct)}
        />
      </svg>
      <span key={critical ? remaining : 'n'} className={styles.number}>{remaining}</span>
      {label && <span className={styles.label}>{label}</span>}
    </div>
  );
}
