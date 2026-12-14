import { useLayoutEffect, useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import Avatar from '../ui/Avatar.jsx';
import { useFlip } from '../../hooks/useFlip.js';
import { useCountUp } from '../../hooks/useCountUp.js';
import { isPlayerReady } from '../../utils/ready.js';
import { revealDoneMs } from '../../utils/reveal.js';
import styles from './PlayerList.module.css';

function Score({ value }) {
  const shown = useCountUp(value, 900);
  return <span className={styles.score}>{shown}<small>pts</small></span>;
}

export default function PlayerList() {
  const { state } = useGame();
  const { phase } = state;
  const isHost = state.me?.isHost;
  const round = state.round;

  // During results, hold back the new scores until the winner has been revealed
  const [holdScores, setHoldScores] = useState(false);
  useLayoutEffect(() => {
    if (phase !== 'results') { setHoldScores(false); return; }
    setHoldScores(true);
    const t = setTimeout(() => setHoldScores(false), revealDoneMs(round.answers?.length ?? 0) + 400);
    return () => clearTimeout(t);
  }, [phase, round.roundNumber]); // eslint-disable-line react-hooks/exhaustive-deps

  const scores = useMemo(() => {
    const current = round?.currentScores ?? {};
    if (!holdScores) return current;
    const delta = round?.scoreDelta ?? {};
    return Object.fromEntries(Object.entries(current).map(([k, v]) => [k, v - (delta[k] ?? 0)]));
  }, [round?.currentScores, round?.scoreDelta, holdScores]);
  const inGame = phase && phase !== 'lobby';
  const tracksReady = phase === 'submission' || phase === 'voting';

  const players = useMemo(() => {
    if (!inGame) return state.players;
    return [...state.players].sort(
      (a, b) => (scores[b.nickname] ?? 0) - (scores[a.nickname] ?? 0)
    );
  }, [state.players, scores, inGame]);

  const register = useFlip([players.map(p => p.socketId).join('|')]);

  const readyCount = tracksReady ? state.players.filter(p => isPlayerReady(p, phase)).length : 0;

  function kick(targetSocketId, nickname) {
    if (!window.confirm(`Remove ${nickname} from the room?`)) return;
    socket.emit(EVENTS.HOST_KICK, { targetSocketId });
  }

  function KickBtn({ id, nickname, label = 'Kick player' }) {
    if (!isHost || id === state.me?.socketId) return null;
    return (
      <button className={styles.kickBtn} onClick={() => kick(id, nickname)} title={label} aria-label={`${label}: ${nickname}`}>
        ✕
      </button>
    );
  }

  return (
    <div className={styles.list}>
      <div className={styles.head}>
        <h3 className={styles.title}>{inGame ? 'Leaderboard' : 'Players'}</h3>
        <span className={styles.count}>
          {tracksReady ? `${readyCount}/${state.players.length} ${phase === 'voting' ? 'voted' : 'ready'}` : `${state.players.length}/10`}
        </span>
      </div>

      <ul className={styles.rows}>
        {players.map((p, i) => {
          const isMe = p.socketId === state.me?.socketId;
          const ready = tracksReady && isPlayerReady(p, phase);
          return (
            <li
              key={p.socketId}
              ref={register(p.socketId)}
              className={`${styles.player} ${isMe ? styles.mine : ''} ${p.disconnected ? styles.disconnected : ''}`}
            >
              {inGame && <span className={`${styles.rank} ${i === 0 ? styles.rankTop : ''}`}>{i + 1}</span>}
              <Avatar nickname={p.nickname} size={34} isHost={p.isHost} ready={ready} dim={p.disconnected} />
              <span className={styles.nameCol}>
                <span className={styles.name}>
                  {p.nickname}
                  {isMe && <span className={styles.you}>you</span>}
                </span>
                {p.disconnected ? (
                  <span className={styles.status}>⚡ reconnecting…</span>
                ) : tracksReady ? (
                  <span className={`${styles.status} ${ready ? styles.statusReady : ''}`}>
                    {ready ? (phase === 'voting' ? 'voted' : 'answer locked in') : (phase === 'voting' ? 'deciding…' : 'writing…')}
                  </span>
                ) : null}
              </span>
              {inGame && <Score value={scores[p.nickname] ?? 0} />}
              <KickBtn id={p.socketId} nickname={p.nickname} />
            </li>
          );
        })}
      </ul>

      {state.pendingPlayers.length > 0 && (
        <details className={styles.section} open>
          <summary className={styles.sectionTitle}>Joining next round · {state.pendingPlayers.length}</summary>
          <ul className={styles.rows}>
            {state.pendingPlayers.map(p => (
              <li key={p.socketId} className={`${styles.player} ${styles.muted}`}>
                <Avatar nickname={p.nickname} size={28} isMe={p.socketId === state.me?.socketId} />
                <span className={styles.name}>
                  {p.nickname}
                  {p.socketId === state.me?.socketId && <span className={styles.you}>you</span>}
                </span>
                <KickBtn id={p.socketId} nickname={p.nickname} />
              </li>
            ))}
          </ul>
        </details>
      )}

      {state.spectators.length > 0 && (
        <details className={styles.section}>
          <summary className={styles.sectionTitle}>🍿 Audience · {state.spectators.length}</summary>
          <ul className={styles.rows}>
            {state.spectators.map(s => (
              <li key={s.socketId} className={`${styles.player} ${styles.muted}`}>
                <Avatar nickname={s.nickname} size={28} isMe={s.socketId === state.me?.socketId} />
                <span className={styles.name}>
                  {s.nickname}
                  {s.socketId === state.me?.socketId && <span className={styles.you}>you</span>}
                </span>
                <KickBtn id={s.socketId} nickname={s.nickname} label="Kick spectator" />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
