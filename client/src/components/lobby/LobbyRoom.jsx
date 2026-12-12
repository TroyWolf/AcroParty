import { useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import HostControls from './HostControls.jsx';
import LetterTile from '../ui/LetterTile.jsx';
import Avatar from '../ui/Avatar.jsx';
import { IconShare, IconCheck } from '../ui/Icons.jsx';
import styles from './LobbyRoom.module.css';

const SEATS = 10;

export default function LobbyRoom() {
  const { state } = useGame();
  const isHost = state.me?.isHost;
  const isSpectator = state.me?.isSpectator;
  const [copied, setCopied] = useState(false);

  const url = `${window.location.origin}/${state.roomCode}`;

  async function share() {
    const data = {
      title: 'AcroParty',
      text: `Join my AcroParty game! Room code ${state.roomCode}`,
      url,
    };
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share(data); return; } catch { /* fall through to copy */ }
    }
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  const players = state.players;
  // Show just enough open seats to finish the current row of five
  const open = Math.max(0, SEATS - players.length);
  const empty = Math.min(open, (5 - (players.length % 5)) % 5 || (open > 0 ? 1 : 0));
  const host = players.find(p => p.isHost);

  return (
    <div className={styles.lobby}>
      <section className={styles.marquee}>
        <span className={styles.eyebrow}>{state.roomName || 'Tonight’s Show'}</span>
        <div className={styles.codeTiles} aria-label={`Room code ${state.roomCode}`}>
          {state.roomCode?.split('').map((l, i) => (
            <LetterTile key={i} letter={l} size="lg" state="gold" drop delay={i * 90} tilt={[-4, 3, -2, 4][i % 4]} />
          ))}
        </div>
        <button className={styles.shareBtn} onClick={share}>
          {copied ? <IconCheck width={18} height={18} /> : <IconShare width={18} height={18} />}
          {copied ? 'Invite link copied!' : 'Invite friends'}
        </button>
        <span className={styles.url}>{url.replace(/^https?:\/\//, '')}</span>
      </section>

      {isSpectator && <div className={styles.spectatorBadge}>🍿 You’re in the audience</div>}

      <section className={styles.seatsWrap}>
        <h3 className={styles.seatsTitle}>
          The contestants <span>{players.length}/{SEATS}</span>
        </h3>
        <ul className={styles.seats}>
          {players.map(p => (
            <li key={p.socketId} className={`${styles.seat} ${styles.seatFilled}`}>
              <Avatar
                nickname={p.nickname}
                size={52}
                isHost={p.isHost}
                isMe={p.socketId === state.me?.socketId}
                dim={p.disconnected}
                pop
              />
              <span className={styles.seatName}>{p.nickname}</span>
            </li>
          ))}
          {Array.from({ length: empty }, (_, i) => (
            <li key={`empty-${i}`} className={`${styles.seat} ${styles.seatEmpty}`} style={{ animationDelay: `${i * 120}ms` }}>
              <span className={styles.emptyCircle}>?</span>
              <span className={styles.seatName}>open seat</span>
            </li>
          ))}
        </ul>
      </section>

      {isHost ? (
        <HostControls />
      ) : (
        <div className={styles.waiting}>
          <span className={styles.waitingDots}><i /><i /><i /></span>
          <span>Waiting for <strong>{host?.nickname ?? 'the host'}</strong> to start the show</span>
        </div>
      )}

      {state.error && <p className="error-msg" style={{ textAlign: 'center' }}>{state.error}</p>}
    </div>
  );
}
