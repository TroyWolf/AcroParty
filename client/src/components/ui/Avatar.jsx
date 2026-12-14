import { playerColor, initials } from '../../utils/playerColor.js';
import styles from './Avatar.module.css';

export default function Avatar({
  nickname,
  size = 40,
  isHost = false,
  isMe = false,
  ready = false,
  dim = false,
  pop = false,
  className = '',
}) {
  const c = playerColor(nickname);
  return (
    <span
      className={`${styles.avatar} ${isMe ? styles.me : ''} ${ready ? styles.ready : ''} ${dim ? styles.dim : ''} ${pop ? styles.pop : ''} ${className}`}
      style={{ '--av-size': `${size}px`, '--av-bg': c.bg, '--av-ink': c.ink }}
      aria-hidden="true"
    >
      <span className={styles.initials}>{initials(nickname)}</span>
      {isHost && <span className={styles.crown} title="Host">👑</span>}
      {ready && <span className={styles.check}>✓</span>}
    </span>
  );
}
