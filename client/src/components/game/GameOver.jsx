import { useEffect } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import Avatar from '../ui/Avatar.jsx';
import Confetti from '../ui/Confetti.jsx';
import ScoringHelpButton from '../ui/ScoringHelp.jsx';
import { useCountUp } from '../../hooks/useCountUp.js';
import { buzz } from '../../utils/haptics.js';
import { playSfx } from '../../utils/sfx.js';
import styles from './GameOver.module.css';

const AWARD_ICONS = { best: '✨', wins: '❤️', speed: '⚡', picks: '🎯' };

// Podium order on screen: 2nd, 1st, 3rd. Rise order: 3rd, 2nd, 1st.
const SLOTS = [
  { place: 1, cls: 'second', delay: 700 },
  { place: 0, cls: 'first',  delay: 1300 },
  { place: 2, cls: 'third',  delay: 200 },
];

function PodiumScore({ value, delay }) {
  const shown = useCountUp(value, 1200, delay);
  return <span className={styles.podScore}>{shown}<small> pts</small></span>;
}

export default function GameOver() {
  const { state } = useGame();
  const { me } = state;
  const finalScores = state.finalScores ?? [];
  const awards = state.awards ?? [];
  const mvp = state.mvp ?? null;
  const iWon = mvp && me && mvp.socketId === me.socketId;

  useEffect(() => {
    playSfx('/sounds/winner.mp3');
  }, []);

  useEffect(() => {
    if (iWon) buzz([40, 60, 40, 60, 120]);
  }, [iWon]);

  function playAgain() {
    socket.emit(EVENTS.GAME_PLAY_AGAIN);
  }

  const rest = finalScores.slice(3);
  const myRank = finalScores.findIndex(p => p.socketId === me?.socketId);

  return (
    <div className={styles.wrap}>
      <Confetti fireKey={finalScores.length ? 'final' : null} count={220} origin={{ x: 0.5, y: 0.25 }} />

      <header className={styles.header}>
        <span className={styles.kicker}>That’s a wrap!</span>
        <h1 className={styles.title}>
          {mvp ? <>{iWon ? 'You' : mvp.nickname} {iWon ? 'win' : 'wins'} the night!</> : 'Game over'}
        </h1>
        {myRank > 0 && <p className={styles.sub}>You finished #{myRank + 1} of {finalScores.length}</p>}
      </header>

      {finalScores.length > 0 && (
        <div className={styles.podium}>
          {SLOTS.map(({ place, cls, delay }) => {
            const p = finalScores[place];
            if (!p) return <div key={cls} className={`${styles.slot} ${styles[cls]} ${styles.slotEmpty}`} />;
            const isMe = p.socketId === me?.socketId;
            return (
              <div key={cls} className={`${styles.slot} ${styles[cls]}`} style={{ '--rise-delay': `${delay}ms` }}>
                <div className={styles.podPerson}>
                  {place === 0 && <span className={styles.bigCrown}>👑</span>}
                  <Avatar nickname={p.nickname} size={place === 0 ? 72 : 56} isMe={isMe} />
                  <span className={styles.podName}>{p.nickname}</span>
                  <PodiumScore value={p.score} delay={delay + 300} />
                </div>
                <div className={styles.block}>
                  <span className={styles.blockNum}>{place + 1}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rest.length > 0 && (
        <ol className={styles.rest} start={4}>
          {rest.map((p, i) => (
            <li key={p.socketId} className={`${styles.restRow} ${p.socketId === me?.socketId ? styles.mine : ''}`}>
              <span className={styles.restRank}>{i + 4}</span>
              <Avatar nickname={p.nickname} size={30} />
              <span className={styles.restName}>{p.nickname}</span>
              <span className={styles.restScore}>{p.score} pts</span>
            </li>
          ))}
        </ol>
      )}

      {awards.length > 0 && (
        <section className={styles.awards}>
          <h3 className={styles.awardsTitle}>Tonight’s awards</h3>
          <div className={styles.awardGrid}>
            {awards.map((a, i) => (
              <div key={a.key ?? i} className={styles.award} style={{ animationDelay: `${1800 + i * 180}ms` }}>
                <span className={styles.awardIcon}>{AWARD_ICONS[a.key] ?? '🏅'}</span>
                <span className={styles.awardTitle}>{a.title}</span>
                <span className={styles.awardWho}>
                  <Avatar nickname={a.nickname} size={22} /> {a.nickname}
                </span>
                {a.detail && <span className={styles.awardDetail}>{a.detail}</span>}
              </div>
            ))}
          </div>
          <ScoringHelpButton section="awards" variant="link" className={styles.awardsHelp}>
            How awards and scoring work
          </ScoringHelpButton>
        </section>
      )}

      <div className={styles.actions}>
        {me?.isHost ? (
          <button className={`primary ${styles.againBtn}`} onClick={playAgain}>
            ↻ Run it back
          </button>
        ) : (
          <p className={styles.waiting}>Waiting for the host to start another show<span className="blink">…</span></p>
        )}
      </div>
    </div>
  );
}
