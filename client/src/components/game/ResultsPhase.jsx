import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import LetterTile from '../ui/LetterTile.jsx';
import Avatar from '../ui/Avatar.jsx';
import Confetti from '../ui/Confetti.jsx';
import ScoringHelpButton from '../ui/ScoringHelp.jsx';
import { useFlip } from '../../hooks/useFlip.js';
import { useCountUp } from '../../hooks/useCountUp.js';
import { buzz } from '../../utils/haptics.js';
import { playSfx } from '../../utils/sfx.js';
import { REVEAL_START_MS, revealStepMs } from '../../utils/reveal.js';
import styles from './ResultsPhase.module.css';

function Badge({ kind, children }) {
  return <span className={`${styles.badge} ${styles[`badge_${kind}`]}`}>{children}</span>;
}

function Standing({ row, rank, revealed, isMe, register }) {
  const score = useCountUp(revealed ? row.score : row.score - row.delta, 900);
  return (
    <li ref={register(row.nickname)} className={`${styles.standRow} ${isMe ? styles.standMine : ''}`}>
      <span className={styles.standRank}>{rank}</span>
      <Avatar nickname={row.nickname} size={28} />
      <span className={styles.standName}>{row.nickname}</span>
      {revealed && row.delta > 0 && <span className={styles.standDelta}>+{row.delta}</span>}
      <span className={styles.standScore}>{score}</span>
    </li>
  );
}

export default function ResultsPhase() {
  const { state } = useGame();
  const { round, me } = state;
  const answers = round.answers ?? [];
  const n = answers.length;
  const step = revealStepMs(n);

  // Reveal from the bottom of the list (fewest votes) up to the winner.
  const [revealed, setRevealed] = useState(0);
  useEffect(() => {
    setRevealed(0);
    const timers = answers.map((_, i) =>
      setTimeout(() => {
        setRevealed(i + 1);
        const isLast = i === answers.length - 1;
        if (!isLast) playSfx('/sounds/letter-drop.mp3', 0.35);
      }, REVEAL_START_MS + i * step)
    );
    return () => timers.forEach(clearTimeout);
  }, [round.roundNumber, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const allRevealed = revealed >= n;
  const isRevealed = (index) => n - index <= revealed; // index 0 = top (winner)
  const winner = round.roundWinner;
  const iWon = winner && me && winner.socketId === me.socketId;

  useEffect(() => {
    if (allRevealed && n > 0 && iWon) buzz([30, 60, 30, 60, 80]);
  }, [allRevealed, n, iWon]);

  // Standings: before the reveal show the old order; after, glide to the new one.
  const standings = useMemo(() => {
    const scores = round.currentScores ?? {};
    const delta = round.scoreDelta ?? {};
    return Object.entries(scores).map(([nickname, score]) => ({
      nickname,
      score,
      delta: delta[nickname] ?? 0,
    }));
  }, [round.currentScores, round.scoreDelta]);

  const ordered = useMemo(() => {
    const key = allRevealed ? (r) => r.score : (r) => r.score - r.delta;
    return [...standings].sort((a, b) => key(b) - key(a));
  }, [standings, allRevealed]);

  const register = useFlip([allRevealed, ordered.map(r => r.nickname).join('|')]);
  const isFinal = round.roundNumber === round.totalRounds;

  return (
    <div className={styles.wrap}>
      <Confetti fireKey={allRevealed && winner ? `${round.roundNumber}` : null} origin={{ x: 0.5, y: 0.3 }} />

      <div className={styles.top}>
        <span className={styles.kicker}>Round {round.roundNumber} of {round.totalRounds} · results</span>
        <div className={styles.mini}>
          {round.acronym?.split('').map((l, i) => (
            <LetterTile key={i} letter={l} size="sm" state={allRevealed && winner ? 'gold' : 'idle'} tilt={i % 2 ? 2 : -2} />
          ))}
        </div>
        <h2 className={`${styles.headline} ${allRevealed && winner ? styles.headlineWin : ''}`}>
          {n === 0
            ? 'No answers this round'
            : !allRevealed
            ? <>And the crowd says<span className="blink">…</span></>
            : winner
            ? <>{iWon ? 'You' : winner.nickname} {iWon ? 'take' : 'takes'} the round!</>
            : 'No votes — it’s a wash!'}
        </h2>
      </div>

      {n > 0 && (
        <ol className={styles.answers}>
          {answers.map((a, i) => {
            const shown = isRevealed(i);
            const isMe = me && a.socketId === me.socketId;
            const delta = round.scoreDelta?.[a.nickname] ?? 0;
            return (
              <li
                key={a.anonId ?? i}
                className={`${styles.card} ${shown ? styles.cardShown : ''} ${shown && a.isWinner ? styles.cardWinner : ''} ${isMe ? styles.cardMine : ''}`}
              >
                <div className={styles.cardMain}>
                  <p className={styles.answerText}>{a.text}</p>
                  <div className={styles.byline}>
                    {shown ? (
                      <>
                        <Avatar nickname={a.nickname} size={26} />
                        <span className={styles.author}>{a.nickname}{isMe && ' (you)'}</span>
                        {a.isWinner && <span className={styles.crown}>👑</span>}
                      </>
                    ) : (
                      <>
                        <span className={styles.mystery}>?</span>
                        <span className={styles.authorHidden}>Who wrote this?</span>
                      </>
                    )}
                  </div>
                  {shown && (
                    <div className={styles.badges}>
                      {a.speedBonus > 0 && <Badge kind="speed">⚡ Speed +{a.speedBonus}{a.submitSeconds != null ? ` · ${a.submitSeconds}s` : ''}</Badge>}
                      {a.winnersBonus > 0 && <Badge kind="win">🏆 Winner’s bonus +{a.winnersBonus}</Badge>}
                      {a.forfeited && <Badge kind="forfeit">😴 Bonus forfeited (didn’t vote)</Badge>}
                      {a.votedForWinner && <Badge kind="pick">🎯 Backed the winner +1</Badge>}
                    </div>
                  )}
                </div>
                <div className={styles.cardSide}>
                  <span className={`${styles.voteNum} ${shown ? '' : styles.voteHidden}`}>{shown ? a.votes : '?'}</span>
                  <span className={styles.voteLabel}>{shown ? (a.votes === 1 ? 'vote' : 'votes') : ''}</span>
                  {shown && delta > 0 && <span className={styles.delta}>+{delta}</span>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {standings.length > 0 && (
        <section className={styles.standings}>
          <div className={styles.standHead}>
            <h3 className={styles.standTitle}>Standings</h3>
            <ScoringHelpButton>Scoring</ScoringHelpButton>
          </div>
          <ol className={styles.standList}>
            {ordered.map((row, i) => (
              <Standing
                key={row.nickname}
                row={row}
                rank={i + 1}
                revealed={allRevealed}
                isMe={row.nickname === me?.nickname}
                register={register}
              />
            ))}
          </ol>
        </section>
      )}

      <p className={styles.next}>
        {isFinal ? 'Tallying the final scores' : 'Next round coming up'}
        <span className="blink">…</span>
      </p>
    </div>
  );
}
