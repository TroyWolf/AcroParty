import { useState, useEffect } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import styles from './HostControls.module.css';

const ROUND_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10];

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className={styles.toggleRow}>
      <span className={styles.toggleText}>
        <span className={styles.toggleLabel}>{label}</span>
        <span className={styles.toggleHint}>{hint}</span>
      </span>
      <input type="checkbox" className={styles.toggleInput} checked={checked} onChange={onChange} />
      <span className={styles.switch} aria-hidden="true" />
    </label>
  );
}

export default function HostControls() {
  const { state } = useGame();
  const [rounds, setRounds] = useState(state.config.totalRounds);
  const [isPublic, setIsPublic] = useState(state.roomIsPublic);
  const [profanityFilter, setProfanityFilter] = useState(state.config.profanityFilter ?? true);

  // Sync if config changes from server
  useEffect(() => {
    setRounds(state.config.totalRounds);
    setProfanityFilter(state.config.profanityFilter ?? true);
  }, [state.config]);

  useEffect(() => {
    setIsPublic(state.roomIsPublic);
  }, [state.roomIsPublic]);

  function pickRounds(val) {
    setRounds(val);
    socket.emit(EVENTS.HOST_CHANGE_CONFIG, { totalRounds: val });
  }

  function handlePublicChange(e) {
    const val = e.target.checked;
    setIsPublic(val);
    socket.emit(EVENTS.HOST_CHANGE_CONFIG, { isPublic: val });
  }

  function handleProfanityFilterChange(e) {
    const val = e.target.checked;
    setProfanityFilter(val);
    socket.emit(EVENTS.HOST_CHANGE_CONFIG, { profanityFilter: val });
  }

  function handleStart() {
    socket.emit(EVENTS.GAME_START, { totalRounds: rounds });
  }

  const activeCount = state.players.filter(p => !p.isSpectator && !p.disconnected).length;
  const needed = Math.max(0, 2 - activeCount);
  const canStart = needed === 0 && state.connected;
  const minutes = Math.round((rounds * 95) / 60);

  return (
    <div className={styles.controls}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Producer’s booth</h3>
        <span className={styles.hostTag}>👑 you’re the host</span>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabel}>Rounds <em>≈ {minutes} min</em></span>
        <div className={styles.segment} role="radiogroup" aria-label="Number of rounds">
          {ROUND_OPTIONS.map(n => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rounds === n}
              className={`${styles.segBtn} ${rounds === n ? styles.segOn : ''}`}
              onClick={() => pickRounds(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.toggles}>
        <Toggle
          checked={isPublic}
          onChange={handlePublicChange}
          label="Public room"
          hint="Anyone can find it under “Live now”"
        />
        <Toggle
          checked={profanityFilter}
          onChange={handleProfanityFilterChange}
          label="Family friendly"
          hint="Block offensive words in answers"
        />
      </div>

      <div className={styles.startDock}>
        <button className={`primary ${styles.startBtn} ${canStart ? styles.startReady : ''}`} onClick={handleStart} disabled={!canStart}>
          {canStart ? '★ Start the show ★' : needed > 0 ? `Need ${needed} more player${needed > 1 ? 's' : ''}` : 'Connecting…'}
        </button>
      </div>
    </div>
  );
}
