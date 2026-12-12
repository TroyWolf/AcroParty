import { useEffect, useState, useRef } from 'react';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import { playerColor } from '../../utils/playerColor.js';
import { buzz } from '../../utils/haptics.js';
import styles from './ReactionLayer.module.css';

export const REACTIONS = ['😂', '🔥', '👏', '💀', '🤯', '😍'];
const LIFETIME_MS = 2600;
const MAX_ON_SCREEN = 24;

/** Floating emoji reactions from everyone in the room. */
export function ReactionLayer() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    function onReaction(e) {
      const r = e.detail;
      if (!r?.emoji) return;
      const item = {
        key: r.id ?? `${Date.now()}_${Math.random()}`,
        emoji: r.emoji,
        nickname: r.nickname,
        x: 8 + Math.random() * 84,       // vw
        drift: (Math.random() - 0.5) * 80, // px sideways sway
        scale: 0.9 + Math.random() * 0.5,
      };
      setItems(list => [...list.slice(-(MAX_ON_SCREEN - 1)), item]);
      setTimeout(() => setItems(list => list.filter(i => i.key !== item.key)), LIFETIME_MS);
    }
    window.addEventListener('acroparty:reaction', onReaction);
    return () => window.removeEventListener('acroparty:reaction', onReaction);
  }, []);

  return (
    <div className={styles.layer} aria-hidden="true">
      {items.map(i => {
        const c = playerColor(i.nickname);
        return (
          <div
            key={i.key}
            className={styles.float}
            style={{ left: `${i.x}vw`, '--drift': `${i.drift}px`, '--scale': i.scale }}
          >
            <span className={styles.emoji}>{i.emoji}</span>
            <span className={styles.tag} style={{ background: c.bg, color: c.ink }}>{i.nickname}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Row of reaction buttons. Client-side cooldown mirrors the server's limit. */
export function ReactionBar({ compact = false, className = '' }) {
  const lastRef = useRef(0);
  const [pressed, setPressed] = useState(null);

  function send(emoji) {
    const now = Date.now();
    if (now - lastRef.current < 800) return;
    lastRef.current = now;
    socket.emit(EVENTS.GAME_REACT, { emoji });
    buzz(8);
    setPressed(emoji);
    setTimeout(() => setPressed(p => (p === emoji ? null : p)), 250);
  }

  return (
    <div className={`${styles.bar} ${compact ? styles.compact : ''} ${className}`} role="group" aria-label="Send a reaction">
      {REACTIONS.map(e => (
        <button
          key={e}
          type="button"
          className={`${styles.reactBtn} ${pressed === e ? styles.pressed : ''}`}
          onClick={() => send(e)}
          aria-label={`React ${e}`}
        >
          {e}
        </button>
      ))}
    </div>
  );
}
