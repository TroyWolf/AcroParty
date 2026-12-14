import { useState, useMemo } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import PhaseHeader from './PhaseHeader.jsx';
import ReadyStrip from './ReadyStrip.jsx';
import LetterTile from '../ui/LetterTile.jsx';
import { buzz } from '../../utils/haptics.js';
import { playSfx } from '../../utils/sfx.js';
import styles from './VotingPhase.module.css';

function MiniAcronym({ acronym }) {
  return (
    <div className={styles.mini}>
      {acronym?.split('').map((l, i) => (
        <LetterTile key={i} letter={l} size="sm" tilt={i % 2 ? 2 : -2} />
      ))}
    </div>
  );
}

export default function VotingPhase() {
  const { state } = useGame();
  const { round, hasVoted, me, mySubmission } = state;
  const [votedAnonId, setVotedAnonId] = useState(null);

  const isWatcher = me?.isSpectator || me?.isPending;
  const canVote = !isWatcher && !hasVoted;

  // Stable per-round tilt so cards look hand-dealt
  const tilts = useMemo(
    () => Object.fromEntries((round.answers ?? []).map(a => [a.anonId, (Math.random() - 0.5) * 2.4])),
    [round.answers]
  );

  function vote(anonId) {
    if (!canVote) return;
    setVotedAnonId(anonId);
    socket.emit(EVENTS.GAME_VOTE, { anonId });
    playSfx('/sounds/vote.wav');
    buzz(20);
  }

  if (round.noSubmissions || round.singleSubmission) {
    return (
      <div className={styles.wrap}>
        <MiniAcronym acronym={round.acronym} />
        <div className={styles.emptyState}>
          <span className={styles.emptyEmoji}>{round.noSubmissions ? '🦗' : '🎤'}</span>
          <p className={styles.emptyTitle}>
            {round.noSubmissions ? 'Crickets…' : 'A solo performance!'}
          </p>
          <p className={styles.emptySub}>
            {round.noSubmissions
              ? 'Nobody submitted an answer this round.'
              : 'Only one player submitted, so there’s nothing to vote on.'}
          </p>
          <p className={styles.moving}>Moving on<span className="blink">…</span></p>
        </div>
      </div>
    );
  }

  const answers = [...(round.answers ?? [])].sort((a, b) => {
    const aMine = mySubmission && a.text === mySubmission ? 1 : 0;
    const bMine = mySubmission && b.text === mySubmission ? 1 : 0;
    return bMine - aMine;
  });

  const myVote = votedAnonId;
  const subtitle = me?.isPending
    ? 'You’ll join as a player next round.'
    : me?.isSpectator
      ? 'Audience members can’t vote — but you can react!'
      : hasVoted
        ? 'Vote cast! Waiting for the rest…'
        : 'Tap your favorite. You can’t vote for yourself.';

  return (
    <div className={styles.wrap}>
      <PhaseHeader
        kicker={`Round ${round.roundNumber} of ${round.totalRounds}`}
        title={hasVoted ? 'Ballot cast!' : 'Pick a winner'}
        subtitle={subtitle}
        phaseEndsAt={round.phaseEndsAt}
        total={30}
        accent={hasVoted ? 'mint' : 'pink'}
      />

      <MiniAcronym acronym={round.acronym} />

      <div className={`${styles.answers} ${hasVoted ? styles.answersDone : ''}`}>
        {answers.map((answer, i) => {
          const isMine = mySubmission && answer.text === mySubmission;
          const isVoted = answer.anonId === myVote;
          return (
            <button
              key={answer.anonId}
              className={`${styles.card} ${isMine ? styles.mine : ''} ${isVoted ? styles.voted : ''}`}
              style={{ '--tilt': `${tilts[answer.anonId] ?? 0}deg`, animationDelay: `${i * 90}ms` }}
              onClick={() => vote(answer.anonId)}
              disabled={!canVote || isMine}
              aria-pressed={isVoted}
            >
              <span className={styles.cardText}>{answer.text}</span>
              {isMine && <span className={styles.mineTag}>yours</span>}
              {isVoted && <span className={styles.voteStamp}>My vote</span>}
            </button>
          );
        })}
      </div>

      <ReadyStrip verb="voted" />
    </div>
  );
}
