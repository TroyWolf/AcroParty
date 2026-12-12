import { useGame } from '../../context/GameContext.jsx';
import Avatar from '../ui/Avatar.jsx';
import { isPlayerReady } from '../../utils/ready.js';
import styles from './ReadyStrip.module.css';

/** Row of player avatars that light up as each player finishes this phase. */
export default function ReadyStrip({ verb = 'answered' }) {
  const { state } = useGame();
  const players = state.players.filter(p => !p.isSpectator);
  const ready = players.filter(p => isPlayerReady(p, state.phase));
  const waiting = players.filter(p => !isPlayerReady(p, state.phase) && !p.disconnected);
  const count = state.phase === 'voting' ? state.round.voteCount : state.round.submissionCount;
  const shownReady = Math.max(ready.length, count?.count ?? 0);
  const total = count?.total ?? players.length;

  return (
    <div className={styles.strip}>
      <div className={styles.avatars}>
        {players.map(p => (
          <span key={p.socketId} className={styles.cell} title={p.nickname}>
            <Avatar
              nickname={p.nickname}
              size={36}
              ready={isPlayerReady(p, state.phase)}
              dim={p.disconnected || !isPlayerReady(p, state.phase)}
              isMe={p.socketId === state.me?.socketId}
            />
          </span>
        ))}
      </div>
      <p className={styles.caption}>
        <strong>{shownReady}/{total}</strong> {verb}
        {waiting.length > 0 && waiting.length <= 3 && shownReady > 0 && (
          <> · waiting on {waiting.map(p => p.nickname).join(', ')}</>
        )}
      </p>
    </div>
  );
}
