import styles from './LetterTile.module.css';

/**
 * A chunky game-show letter tile.
 *  state: 'idle' | 'good' | 'bad' | 'dim' | 'gold'
 *  size:  'xs' | 'sm' | 'md' | 'lg' | 'xl'
 *  drop:  animate a bouncy drop-in (delay in ms)
 */
export default function LetterTile({
  letter,
  state = 'idle',
  size = 'md',
  drop = false,
  delay = 0,
  tilt = 0,
  caption,
  className = '',
}) {
  return (
    <span
      className={`${styles.wrap} ${styles[size]} ${drop ? styles.drop : ''} ${className}`}
      style={{ '--tilt': `${tilt}deg`, '--delay': `${delay}ms` }}
    >
      <span className={`${styles.tile} ${styles[state]}`}>
        <span className={styles.letter}>{letter}</span>
      </span>
      {caption !== undefined && (
        <span className={`${styles.caption} ${caption ? styles.captionOn : ''}`}>
          {caption || ' '}
        </span>
      )}
    </span>
  );
}
