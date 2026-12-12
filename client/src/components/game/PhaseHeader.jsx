import Countdown from './Countdown.jsx';
import styles from './PhaseHeader.module.css';

/** Shared header for in-round phases: big title, subtitle, ring timer. */
export default function PhaseHeader({ kicker, title, subtitle, phaseEndsAt, total, accent = 'gold', compact = false }) {
  return (
    <div className={`${styles.header} ${styles[accent]} ${compact ? styles.compact : ''}`}>
      <div className={styles.text}>
        {kicker && <span className={styles.kicker}>{kicker}</span>}
        <h2 className={styles.title}>{title}</h2>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {phaseEndsAt && <Countdown phaseEndsAt={phaseEndsAt} total={total} size={compact ? 54 : undefined} />}
    </div>
  );
}
