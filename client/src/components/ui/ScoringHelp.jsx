import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './ScoringHelp.module.css';

// Mirrors SCORING in server/config.js and the awards in GameEngine.buildAwards.
// Keep this text in step if the rules change.
const RULES = [
  { icon: '🗳️', name: 'Votes', pts: '+1 each', text: 'For every vote your answer gets.' },
  { icon: '⚡', name: 'Speed bonus', pts: '+2', text: 'To the fastest answer that gets at least one vote. Quick and funny beats just quick.' },
  { icon: '🏆', name: 'Winner’s bonus', pts: '+1 per letter', text: 'To the answer with the most votes, so a 5-letter round is worth +5. Tied? It goes to whoever locked in first.' },
  { icon: '😴', name: 'Vote or forfeit', pts: 'lose bonus', text: 'Win the round without voting and you lose the winner’s bonus. You still keep your vote points.' },
  { icon: '🎯', name: 'Backed the winner', pts: '+1', text: 'If you voted for the round’s winning answer. In a tie, any of the winners counts.' },
];

const AWARDS = [
  { icon: '✨', name: 'Answer of the Night', text: 'The single answer with the most votes in any round.' },
  { icon: '❤️', name: 'Crowd Favorite', text: 'Won the most rounds.' },
  { icon: '⚡', name: 'Speed Demon', text: 'Earned the speed bonus the most times.' },
  { icon: '🎯', name: 'Golden Gut', text: 'Voted for the round’s winner the most times.' },
];

function Sheet({ section, onClose }) {
  const titleId = useId();
  const closeRef = useRef(null);
  const awardsRef = useRef(null);

  useEffect(() => {
    const prevFocus = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    if (section === 'awards') awardsRef.current?.scrollIntoView({ block: 'start' });

    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    // Stop the page behind from scrolling (the home page scrolls; game screens don't)
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [section, onClose]);

  return createPortal(
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={e => e.stopPropagation()}
      >
        <div className={styles.grabber} aria-hidden="true" />
        <header className={styles.head}>
          <h2 id={titleId} className={styles.title}>How scoring works</h2>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close">✕</button>
        </header>

        <div className={styles.body}>
          <section>
            <h3 className={styles.sectionTitle}>Every round</h3>
            <ul className={styles.list}>
              {RULES.map(r => (
                <li key={r.name} className={styles.item}>
                  <span className={styles.icon} aria-hidden="true">{r.icon}</span>
                  <span className={styles.itemText}>
                    <span className={styles.itemHead}>
                      <strong>{r.name}</strong>
                      <span className={styles.pts}>{r.pts}</span>
                    </span>
                    <span className={styles.desc}>{r.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.example}>
              <strong>Example:</strong> a 5-letter round. Your answer gets 3 votes, wins, and was the
              fastest: 3 + 2 + 5 = <strong>10 points</strong>.
            </p>
            <p className={styles.fine}>Votes are anonymous, and you can’t vote for your own answer.</p>
          </section>

          <section ref={awardsRef} className={styles.awards}>
            <h3 className={styles.sectionTitle}>End-of-game awards</h3>
            <p className={styles.lead}>Just for bragging rights: awards don’t add points.</p>
            <ul className={styles.list}>
              {AWARDS.map(a => (
                <li key={a.name} className={styles.item}>
                  <span className={styles.icon} aria-hidden="true">{a.icon}</span>
                  <span className={styles.itemText}>
                    <strong>{a.name}</strong>
                    <span className={styles.desc}>{a.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.fine}>
              Ties go to whoever got there first. If nobody earned an award, it’s skipped.
            </p>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * A button that opens the "How scoring works" sheet. Each button owns its
 * sheet, so when the screen it lives on goes away (e.g. results → next
 * round) the sheet closes with it and never blocks the game.
 *
 * section: 'scoring' | 'awards' (where the sheet opens)
 * variant: 'pill' (small chip) | 'link' (text link)
 */
export default function ScoringHelpButton({ section = 'scoring', variant = 'pill', children, className = '' }) {
  const [open, setOpen] = useState(false);
  const close = useRef(() => setOpen(false)).current;
  return (
    <>
      <button
        type="button"
        className={`${variant === 'link' ? styles.link : styles.pill} ${className}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        {variant === 'pill' && <span className={styles.q} aria-hidden="true">?</span>}
        {children ?? 'How scoring works'}
      </button>
      {open && <Sheet section={section} onClose={close} />}
    </>
  );
}
