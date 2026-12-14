import { useState, useEffect, useRef } from 'react';
import LetterTile from '../ui/LetterTile.jsx';
import styles from './AcronymDisplay.module.css';

const LETTER_INTERVAL_MS = 500;
const TILTS = [-4, 3, -2, 4, -3, 2, -1];

/**
 * The round's acronym as dropping letter tiles.
 * If `words` is provided, each tile lights up mint/coral depending on whether
 * the player's word in that slot starts with the right letter.
 */
export default function AcronymDisplay({ acronym, words, size }) {
  const [revealedCount, setRevealedCount] = useState(0);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!acronym) return;
    setRevealedCount(0);
    audioRef.current = new Audio('/sounds/letter-drop.mp3');

    const timeouts = acronym.split('').map((_, i) =>
      setTimeout(() => {
        setRevealedCount(i + 1);
        const sfx = audioRef.current.cloneNode();
        sfx.play().catch(() => {});
      }, i * LETTER_INTERVAL_MS)
    );

    return () => timeouts.forEach(clearTimeout);
  }, [acronym]);

  if (!acronym) return null;
  const letters = acronym.split('');
  const tileSize = size ?? (letters.length >= 7 ? 'md' : letters.length >= 6 ? 'md' : 'lg');

  return (
    <div className={`${styles.container} ${letters.length >= 6 ? styles.long : ''}`} aria-label={`Acronym: ${letters.join(' ')}`}>
      {letters.map((letter, i) => {
        const revealed = i < revealedCount;
        let state = 'idle';
        let caption;
        if (words) {
          const w = words[i];
          caption = w ?? '';
          const first = w?.replace(/^[^\p{L}\p{N}]+/u, '')[0];
          if (first) {
            state = first.toUpperCase() === letter ? 'good' : 'bad';
          }
        }
        return (
          <span key={`${acronym}-${i}`} className={revealed ? styles.slot : styles.slotHidden}>
            {revealed && (
              <LetterTile letter={letter} size={tileSize} state={state} drop tilt={state === 'good' ? 0 : TILTS[i % TILTS.length]} caption={caption} />
            )}
          </span>
        );
      })}
    </div>
  );
}
