import { useState, useRef, useEffect } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import AcronymDisplay from './AcronymDisplay.jsx';
import PhaseHeader from './PhaseHeader.jsx';
import ReadyStrip from './ReadyStrip.jsx';
import { useCountdown } from '../../hooks/useCountdown.js';
import { buzz } from '../../utils/haptics.js';
import { playSfx } from '../../utils/sfx.js';
import styles from './SubmissionPhase.module.css';

const PROMPTS = [
  'What does it stand for?',
  'Make it make sense.',
  'Go on, be brilliant.',
  'Funny beats accurate.',
  'The crowd is waiting…',
];

export default function SubmissionPhase() {
  const { state, dispatch } = useGame();
  const { round, hasSubmitted, me, error, mySubmission } = state;
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  const countdownSfxRef = useRef(null);
  const countdownPlayedRef = useRef(false);
  const remaining = useCountdown(round.phaseEndsAt);
  const [prompt] = useState(() => PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    countdownSfxRef.current = new Audio('/sounds/countdown-5s.mp3');
  }, []);

  useEffect(() => {
    if (remaining === 6 && !countdownPlayedRef.current) {
      countdownPlayedRef.current = true;
      countdownSfxRef.current?.play().catch(() => {});
    }
    if (remaining === 0) {
      countdownPlayedRef.current = false;
    }
  }, [remaining]);

  useEffect(() => {
    if (!hasSubmitted) inputRef.current?.focus();
  }, [hasSubmitted]);

  // Clear the draft at the start of each new round
  useEffect(() => { setText(''); }, [round.acronym, round.roundNumber]);

  const isWatcher = me?.isSpectator || me?.isPending;
  const letters = round.acronym?.split('') ?? [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const wordCountMatch = wordCount === letters.length;

  function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim() || hasSubmitted || isWatcher || !wordCountMatch) return;
    const trimmed = text.trim();
    dispatch({ type: 'MY_SUBMISSION', payload: trimmed });
    dispatch({ type: 'CLEAR_ERROR' });
    socket.emit(EVENTS.GAME_SUBMIT, { text: trimmed });
    playSfx('/sounds/submission.mp3');
    buzz([10, 40, 20]);
  }

  function handleTextChange(e) {
    setText(e.target.value);
    if (error) dispatch({ type: 'CLEAR_ERROR' });
  }

  const allSubmitted = round.submissionCount?.allSubmitted;
  const timeUp = round.timeUp;
  const ending = allSubmitted
    ? { title: 'All answers in!', sub: 'Voting starts in 3…' }
    : timeUp
    ? { title: 'Pencils down!', sub: 'Voting starts in 3…' }
    : null;

  const writing = !ending && !hasSubmitted && !isWatcher;
  const critical = writing && remaining > 0 && remaining <= 5;

  const firstLetter = (w) => w.replace(/^[^\p{L}\p{N}]+/u, '')[0]?.toUpperCase();
  const mismatches = words.filter((w, i) => i < letters.length && firstLetter(w) !== letters[i]).length;
  const wordHint = wordCount === 0
    ? `${letters.length} words, one per letter`
    : wordCountMatch && mismatches > 0
    ? `Heads up: ${mismatches} word${mismatches > 1 ? 's don’t' : ' doesn’t'} match the letters`
    : wordCountMatch
    ? 'Looks good — send it!'
    : wordCount < letters.length
    ? `${letters.length - wordCount} more word${letters.length - wordCount > 1 ? 's' : ''}`
    : `${wordCount - letters.length} word${wordCount - letters.length > 1 ? 's' : ''} too many`;

  return (
    <div className={styles.wrap}>
      {critical && <div className={styles.edgeGlow} aria-hidden="true" />}

      <PhaseHeader
        kicker={`Round ${round.roundNumber} of ${round.totalRounds}`}
        title={isWatcher ? 'Writers’ room' : hasSubmitted ? 'Locked in!' : 'Write it!'}
        subtitle={isWatcher ? 'Players are cooking up answers…' : hasSubmitted ? 'Sit tight while the others finish.' : prompt}
        phaseEndsAt={ending ? null : round.phaseEndsAt}
        total={60}
        accent={hasSubmitted ? 'mint' : 'gold'}
        compact={typing && writing}
      />

      <div className={styles.board}>
        <AcronymDisplay acronym={round.acronym} words={writing ? words : undefined} />
      </div>

      {ending ? (
        <div className={styles.ending}>
          <span className={styles.endingTitle}>{ending.title}</span>
          <span className={styles.endingSub}>{ending.sub}</span>
        </div>
      ) : writing ? (
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={`${styles.inputShell} ${wordCountMatch ? styles.inputReady : ''}`}>
            <input
              ref={inputRef}
              className={styles.input}
              value={text}
              onChange={handleTextChange}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              placeholder={letters.length ? `${letters.join('… ')}…` : 'Your answer…'}
              maxLength={150}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="send"
              aria-label="Your answer"
            />
            <button
              type="submit"
              className={`primary ${styles.submitBtn}`}
              disabled={!wordCountMatch}
              onMouseDown={e => e.preventDefault() /* keep the keyboard open */}
            >
              Lock it in
            </button>
          </div>
          <div className={styles.meta}>
            <span className={wordCountMatch ? (mismatches ? styles.matchSoft : styles.matchOk) : styles.matchWarn}>
              <span className={styles.wordDots}>
                {letters.map((_, i) => (
                  <i key={i} className={i < wordCount ? (wordCount > letters.length ? styles.dotOver : styles.dotOn) : ''} />
                ))}
              </span>
              {wordHint}
            </span>
            <span className={styles.charCount}>{text.length}/150</span>
          </div>
          {error && <p className="error-msg">{error}</p>}
        </form>
      ) : hasSubmitted ? (
        <div className={styles.envelope}>
          <span className={styles.envelopeLabel}>Your answer</span>
          <p className={styles.envelopeText}>“{mySubmission}”</p>
          <span className={styles.stamp}>Locked in</span>
        </div>
      ) : isWatcher ? (
        <div className={styles.watcher}>
          {me?.isPending ? 'You’ll get your own letters next round. Watch and learn 👀' : 'You’re in the audience 🍿'}
        </div>
      ) : null}

      {!ending && (hasSubmitted || isWatcher) && <ReadyStrip verb="answered" />}
    </div>
  );
}
