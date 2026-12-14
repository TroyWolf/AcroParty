import { createRoundState, createPlayer, serializePlayer, serializeRoom } from './Room.js';
import { generateAcronym } from './AcronymGenerator.js';
import { GAME, SCORING } from '../config.js';
import RoomManager from './RoomManager.js';
import { log, roomLabel } from '../logger.js';

// io instance — injected at startup
let _io = null;
export function setIo(io) { _io = io; }

// ─── Phase durations ──────────────────────────────────────────────────────────
const PHASE_DURATION = {
  submission: GAME.SUBMISSION_SECONDS * 1000,
  voting:     GAME.VOTING_SECONDS * 1000,
  results:    GAME.RESULTS_SECONDS * 1000,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function emit(room, event, data) {
  _io.to(room.code).emit(event, data);
}

function activePlayers(room) {
  return [...room.players.values()].filter(p => !p.isSpectator && p.disconnectedAt === null);
}

function schedulePhase(room, nextPhase, delayMs) {
  if (room.currentRoundState?.timerHandle) {
    clearTimeout(room.currentRoundState.timerHandle);
  }
  room.currentRoundState.timerHandle = setTimeout(() => {
    transitionPhase(room, nextPhase);
  }, delayMs);
}

// Per-game tallies used for the end-of-game awards
export function createGameStats() {
  return {
    bestAnswer: null,          // { nickname, text, votes, acronym }
    speedBonuses: new Map(),   // nickname → count
    roundWins: new Map(),      // nickname → count
    goodPicks: new Map(),      // nickname → votes cast for a round winner
  };
}

function bump(map, key, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function topOf(map) {
  let best = null;
  for (const [nickname, count] of map) {
    if (count > 0 && (!best || count > best.count)) best = { nickname, count };
  }
  return best;
}

function buildAwards(stats) {
  if (!stats) return [];
  const awards = [];
  if (stats.bestAnswer) {
    const b = stats.bestAnswer;
    awards.push({
      key: 'best',
      title: 'Answer of the Night',
      nickname: b.nickname,
      detail: `"${b.text}" (${b.acronym}) · ${b.votes} vote${b.votes === 1 ? '' : 's'}`,
    });
  }
  const wins = topOf(stats.roundWins);
  if (wins) {
    awards.push({
      key: 'wins',
      title: 'Crowd Favorite',
      nickname: wins.nickname,
      detail: `Won ${wins.count} round${wins.count === 1 ? '' : 's'}`,
    });
  }
  const speed = topOf(stats.speedBonuses);
  if (speed) {
    awards.push({
      key: 'speed',
      title: 'Speed Demon',
      nickname: speed.nickname,
      detail: `${speed.count} speed bonus${speed.count === 1 ? '' : 'es'}`,
    });
  }
  const picks = topOf(stats.goodPicks);
  if (picks) {
    awards.push({
      key: 'picks',
      title: 'Golden Gut',
      nickname: picks.nickname,
      detail: `Backed the winner ${picks.count} time${picks.count === 1 ? '' : 's'}`,
    });
  }
  return awards;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function startGame(room) {
  room.currentRound = 0;
  room.rounds = [];
  room.gameStats = createGameStats();
  // Reset scores
  for (const p of room.players.values()) {
    p.score = 0;
  }
  startNextRound(room);
}

export function promotePendingPlayers(room) {
  if (room.pendingPlayers.size === 0) return;
  for (const [socketId, nickname] of room.pendingPlayers) {
    const player = createPlayer({ socketId, nickname });
    room.players.set(socketId, player);
    emit(room, 'room:player_joined', { player: serializePlayer(player) });
    broadcastSystemChat(room, `${nickname} has joined the game.`);
  }
  room.pendingPlayers.clear();
  emit(room, 'room:pending_updated', { pendingPlayers: [] });
}

function startNextRound(room) {
  promotePendingPlayers(room);
  room.currentRound += 1;
  const acronym = generateAcronym();

  room.currentRoundState = createRoundState({
    roundNumber: room.currentRound,
    acronym,
  });

  // Reset per-round player flags
  for (const p of room.players.values()) {
    p.hasSubmitted = false;
    p.hasVoted = false;
  }

  transitionPhase(room, 'submission');
}

export function transitionPhase(room, phase) {
  if (room.currentRoundState?.timerHandle) {
    clearTimeout(room.currentRoundState.timerHandle);
    room.currentRoundState.timerHandle = null;
  }

  room.phase = phase;
  RoomManager.touch(room);

  const rs = room.currentRoundState;
  const now = Date.now();
  const duration = PHASE_DURATION[phase] ?? 0;
  if (rs) {
    rs.phaseStartedAt = now;
    rs.phaseEndsAt = now + duration;
  }

  switch (phase) {
    case 'submission': {
      rs.submissionStartedAt = now;
      emit(room, 'game:phase_change', {
        phase: 'submission',
        round: rs.roundNumber,
        totalRounds: room.config.totalRounds,
        acronym: rs.acronym,
        phaseEndsAt: rs.phaseEndsAt,
      });
      room.currentRoundState.timerHandle = setTimeout(() => {
        room.currentRoundState.timerHandle = null;
        emit(room, 'game:submission_time_up', {});
        schedulePhase(room, 'voting', GAME.ALL_SUBMITTED_BUFFER_MS);
      }, duration);
      break;
    }

    case 'voting': {
      const subs = [...rs.submissions.entries()];

      if (subs.length === 0) {
        // No submissions — skip voting and results
        emit(room, 'game:phase_change', {
          phase: 'voting',
          round: rs.roundNumber,
          totalRounds: room.config.totalRounds,
          acronym: rs.acronym,
          answers: [],
          noSubmissions: true,
          phaseEndsAt: now,
        });
        return transitionPhase(room, 'results');
      }

      if (subs.length === 1) {
        // Only 1 submission — skip voting, award Winner's Bonus for the round
        const [socketId] = subs[0];
        const p = room.players.get(socketId);
        if (p) p.score += rs.acronym.length * SCORING.WINNERS_BONUS_PER_LETTER;

        emit(room, 'game:phase_change', {
          phase: 'voting',
          round: rs.roundNumber,
          totalRounds: room.config.totalRounds,
          acronym: rs.acronym,
          answers: [],
          singleSubmission: true,
          phaseEndsAt: now,
        });
        return transitionPhase(room, 'results');
      }

      // Shuffle submissions (Fisher-Yates)
      const shuffled = [...subs];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      rs.anonMap.clear();
      const answers = shuffled.map(([socketId, sub], idx) => {
        const anonId = `anon_${idx}`;
        rs.anonMap.set(anonId, socketId);
        return { anonId, text: sub.text };
      });

      emit(room, 'game:phase_change', {
        phase: 'voting',
        round: rs.roundNumber,
        totalRounds: room.config.totalRounds,
        acronym: rs.acronym,
        answers,
        phaseEndsAt: rs.phaseEndsAt,
      });
      schedulePhase(room, 'results', duration);
      break;
    }

    case 'results': {
      const result = calculateScores(room);

      emit(room, 'game:phase_change', {
        phase: 'results',
        round: rs.roundNumber,
        totalRounds: room.config.totalRounds,
        acronym: rs.acronym,
        answers: result.answers,
        scoreDelta: result.scoreDelta,
        currentScores: result.currentScores,
        roundWinner: result.roundWinner,
      });

      room.rounds.push({
        roundNumber: rs.roundNumber,
        acronym: rs.acronym,
        answers: result.answers,
        winner: result.roundWinner,
      });

      const nextPhase = room.currentRound < room.config.totalRounds
        ? 'next_round'
        : 'game_over';

      schedulePhase(room, nextPhase, duration);
      break;
    }

    case 'next_round': {
      startNextRound(room);
      break;
    }

    case 'game_over': {
      room.phase = 'game_over';
      promotePendingPlayers(room);
      const finalScores = [...room.players.values()]
        .filter(p => !p.isSpectator)
        .sort((a, b) => b.score - a.score)
        .map(p => ({ nickname: p.nickname, score: p.score, socketId: p.socketId }));

      const mvp = finalScores[0] ?? null;

      emit(room, 'game:phase_change', {
        phase: 'game_over',
        finalScores,
        mvp,
        awards: buildAwards(room.gameStats),
      });
      log('GAME_OVER', { room: roomLabel(room), winner: mvp?.nickname ?? 'none', score: mvp?.score ?? 0 });
      RoomManager.touch(room);
      break;
    }
  }
}

function calculateScores(room) {
  const rs = room.currentRoundState;
  const scoreDelta = {};
  const answerList = [];

  // Tally votes per submitter
  const voteCounts = new Map(); // socketId → count
  for (const [, anonId] of rs.votes) {
    const targetSocketId = rs.anonMap.get(anonId);
    if (targetSocketId) {
      voteCounts.set(targetSocketId, (voteCounts.get(targetSocketId) ?? 0) + 1);
    }
  }

  // Find winner(s) — highest vote count
  let maxVotes = 0;
  for (const count of voteCounts.values()) {
    if (count > maxVotes) maxVotes = count;
  }
  const winnerSocketIds = new Set(
    [...voteCounts.entries()]
      .filter(([, c]) => c === maxVotes && maxVotes > 0)
      .map(([id]) => id)
  );

  // Speed bonus: earliest submission that received at least one vote
  let speedBonusRecipient = null;
  let earliestVotedTime = Infinity;
  for (const [socketId, sub] of rs.submissions) {
    if ((voteCounts.get(socketId) ?? 0) > 0 && sub.submittedAt < earliestVotedTime) {
      earliestVotedTime = sub.submittedAt;
      speedBonusRecipient = socketId;
    }
  }

  // Winner's Bonus recipient: most votes; tie → earliest submitter
  // Penalty: if that player didn't vote, they forfeit the Winner's Bonus
  let winnersBonusRecipient = null;
  let forfeitedSocketId = null;
  if (winnerSocketIds.size > 0) {
    let earliest = Infinity;
    for (const socketId of winnerSocketIds) {
      const sub = rs.submissions.get(socketId);
      if (sub && sub.submittedAt < earliest) {
        earliest = sub.submittedAt;
        winnersBonusRecipient = socketId;
      }
    }
    const winner = room.players.get(winnersBonusRecipient);
    if (winner && !winner.hasVoted) {
      forfeitedSocketId = winnersBonusRecipient;
      winnersBonusRecipient = null; // forfeited for not voting
    }
  }

  // Award points: 1 pt per vote + Speed Bonus + Winner's Bonus
  for (const [socketId, sub] of rs.submissions) {
    const p = room.players.get(socketId);
    if (!p) continue;

    const votes = voteCounts.get(socketId) ?? 0;
    let delta = votes * SCORING.VOTES_PER_VOTE_RECEIVED;

    const speedBonus = socketId === speedBonusRecipient ? SCORING.SPEED_BONUS_POINTS : 0;
    const winnersBonus = socketId === winnersBonusRecipient
      ? rs.acronym.length * SCORING.WINNERS_BONUS_PER_LETTER
      : 0;
    delta += speedBonus + winnersBonus;

    p.score += delta;
    scoreDelta[p.nickname] = (scoreDelta[p.nickname] ?? 0) + delta;

    // Find the anonId for this socketId to reveal author
    let anonId = null;
    for (const [aid, sid] of rs.anonMap) {
      if (sid === socketId) { anonId = aid; break; }
    }

    answerList.push({
      anonId,
      socketId,
      nickname: p.nickname,
      text: sub.text,
      votes,
      isWinner: winnerSocketIds.has(socketId),
      // Breakdown for the results screen (optional fields for clients)
      speedBonus,
      winnersBonus,
      forfeited: forfeitedSocketId === socketId,
      votedForWinner: false,
      submitSeconds: rs.submissionStartedAt
        ? Math.max(0, Math.round((sub.submittedAt - rs.submissionStartedAt) / 1000))
        : null,
    });
  }

  // Award 1 pt to voters who picked a winner
  for (const [voterSocketId, anonId] of rs.votes) {
    const targetSocketId = rs.anonMap.get(anonId);
    if (targetSocketId && winnerSocketIds.has(targetSocketId)) {
      const voter = room.players.get(voterSocketId);
      if (voter) {
        voter.score += SCORING.VOTED_FOR_WINNER_BONUS;
        scoreDelta[voter.nickname] = (scoreDelta[voter.nickname] ?? 0) + SCORING.VOTED_FOR_WINNER_BONUS;
        const entry = answerList.find(a => a.socketId === voterSocketId);
        if (entry) entry.votedForWinner = true;
        if (room.gameStats) bump(room.gameStats.goodPicks, voter.nickname);
      }
    }
  }

  // Sort by votes desc, then by submittedAt asc (tie-break)
  answerList.sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    return (rs.submissions.get(a.socketId)?.submittedAt ?? 0) -
           (rs.submissions.get(b.socketId)?.submittedAt ?? 0);
  });

  const currentScores = Object.fromEntries(
    [...room.players.values()]
      .filter(p => !p.isSpectator)
      .map(p => [p.nickname, p.score])
  );

  const roundWinner = answerList.find(a => a.isWinner) ?? null;

  // Per-game tallies for end-of-game awards
  const stats = room.gameStats;
  if (stats) {
    for (const a of answerList) {
      if (a.speedBonus) bump(stats.speedBonuses, a.nickname);
      if (a.isWinner) bump(stats.roundWins, a.nickname);
      if (a.votes > 0 && (!stats.bestAnswer || a.votes > stats.bestAnswer.votes)) {
        stats.bestAnswer = { nickname: a.nickname, text: a.text, votes: a.votes, acronym: rs.acronym };
      }
    }
  }

  return { answers: answerList, scoreDelta, currentScores, roundWinner };
}

// ─── Submission / Vote handling ───────────────────────────────────────────────

export function handleSubmit(room, socketId, text) {
  const rs = room.currentRoundState;
  if (!rs || room.phase !== 'submission') return { error: 'Not in submission phase' };

  const player = room.players.get(socketId);
  if (!player || player.isSpectator) return { error: 'Not a player' };
  if (player.hasSubmitted) return { error: 'Already submitted' };

  rs.submissions.set(socketId, { text, submittedAt: Date.now() });
  player.hasSubmitted = true;

  // Broadcast updated count
  const total = activePlayers(room).length;
  const count = rs.submissions.size;
  const allSubmitted = count >= total;
  const readySocketIds = [...rs.submissions.keys()];
  emit(room, 'game:submission_count', { count, total, allSubmitted, readySocketIds });

  // If everyone submitted, advance early after a short buffer
  if (allSubmitted) {
    schedulePhase(room, 'voting', GAME.ALL_SUBMITTED_BUFFER_MS);
  }

  return { ok: true };
}

export function handleVote(room, voterSocketId, anonId) {
  const rs = room.currentRoundState;
  if (!rs || room.phase !== 'voting') return { error: 'Not in voting phase' };

  const voter = room.players.get(voterSocketId);
  if (!voter || voter.isSpectator) return { error: 'Not a player' };
  if (voter.hasVoted) return { error: 'Already voted' };

  const targetSocketId = rs.anonMap.get(anonId);
  if (!targetSocketId) return { error: 'Invalid answer' };
  if (targetSocketId === voterSocketId) return { error: 'Cannot vote for yourself' };

  rs.votes.set(voterSocketId, anonId);
  voter.hasVoted = true;

  const total = activePlayers(room).length;
  const count = rs.votes.size;
  const readySocketIds = [...rs.votes.keys()];
  emit(room, 'game:vote_count', { count, total, readySocketIds });

  if (count >= activePlayers(room).length) {
    transitionPhase(room, 'results');
  }

  return { ok: true };
}

function returnToLobby(room) {
  if (room.currentRoundState?.timerHandle) {
    clearTimeout(room.currentRoundState.timerHandle);
  }
  room.phase = 'lobby';
  room.currentRound = 0;
  room.currentRoundState = null;
  room.rounds = [];
  // Promote pending players before resetting so they're included in the lobby
  for (const [socketId, nickname] of room.pendingPlayers) {
    room.players.set(socketId, createPlayer({ socketId, nickname }));
  }
  room.pendingPlayers.clear();
  for (const p of room.players.values()) {
    p.score = 0;
    p.hasSubmitted = false;
    p.hasVoted = false;
  }
  broadcastSystemChat(room, 'Not enough players to continue. Returning to lobby.');
  emit(room, 'game:phase_change', { phase: 'lobby', room: serializeRoom(room) });
  RoomManager.touch(room);
}

export function checkMinPlayers(room) {
  const inGame = !['lobby', 'game_over'].includes(room.phase);
  if (inGame && activePlayers(room).length < 2) {
    returnToLobby(room);
  }
}

export function handleDisconnect(room, socketId) {
  const player = room.players.get(socketId);
  if (!player) {
    if (room.pendingPlayers.has(socketId)) {
      room.pendingPlayers.delete(socketId);
      emit(room, 'room:pending_updated', { pendingPlayers: [...room.pendingPlayers.entries()].map(([sid, nickname]) => ({ socketId: sid, nickname })) });
    } else {
      room.spectators.delete(socketId);
      emit(room, 'room:spectators_updated', { spectators: [...room.spectators.entries()].map(([sid, nickname]) => ({ socketId: sid, nickname })) });
    }
    return;
  }

  player.disconnectedAt = Date.now();

  const isHost = room.hostSocketId === socketId;
  broadcastSystemChat(room, isHost
    ? `${player.nickname} (host) lost connection. Waiting ${GAME.HOST_TRANSFER_GRACE_MS / 1000}s for them to reconnect…`
    : `${player.nickname} lost connection.`);

  // Give a briefly-disconnected host a chance to come back before handing
  // host to someone else. If they reconnect, ensureHost is a no-op.
  if (isHost) {
    setTimeout(() => {
      if (RoomManager.getRoom(room.code) === room && room.phase !== 'game_over') ensureHost(room);
    }, GAME.HOST_TRANSFER_GRACE_MS);
  }

  // Keep them in everyone's list, marked disconnected, until the window expires
  emit(room, 'room:player_updated', { player: serializePlayer(player) });
  checkMinPlayers(room);

  // Schedule removal if they don't reconnect. If they do, the player is
  // re-keyed under a new socketId and this lookup finds nothing.
  setTimeout(() => {
    const p = room.players.get(socketId);
    if (p && p.disconnectedAt !== null) {
      room.players.delete(socketId);
      emit(room, 'room:player_left', { socketId, nickname: p.nickname });
      ensureHost(room);
    }
  }, GAME.RECONNECT_WINDOW_MS);
}

/**
 * Make sure the room's host is a connected player. If not, hand host to the
 * first connected non-spectator player (if any). A host who disconnected less
 * than HOST_TRANSFER_GRACE_MS ago keeps host so they can reconnect seamlessly.
 */
export function ensureHost(room) {
  const host = room.players.get(room.hostSocketId);
  if (host && host.disconnectedAt === null) return;
  if (host && Date.now() - host.disconnectedAt < GAME.HOST_TRANSFER_GRACE_MS) return;

  const next = [...room.players.values()].find(
    p => p.disconnectedAt === null && !p.isSpectator
  );
  if (!next) return;

  if (host) host.isHost = false;
  next.isHost = true;
  room.hostSocketId = next.socketId;
  emit(room, 'room:host_changed', { newHostSocketId: next.socketId });
  broadcastSystemChat(room, `${next.nickname} is now the host.`);
}

/**
 * Move an existing player from oldId to newId (their socket reconnected).
 * Re-keys every socketId-keyed structure so score, host status, submission
 * and vote all carry over. Call BEFORE the new socket joins the room channel.
 */
export function handleReconnect(room, oldId, newId) {
  const player = room.players.get(oldId);
  if (!player) return null;

  player.socketId = newId;
  player.disconnectedAt = null;
  room.players = rekeyMap(room.players, oldId, newId);

  const rs = room.currentRoundState;
  if (rs) {
    rs.submissions = rekeyMap(rs.submissions, oldId, newId);
    rs.votes = rekeyMap(rs.votes, oldId, newId);
    for (const [anonId, sid] of rs.anonMap) {
      if (sid === oldId) rs.anonMap.set(anonId, newId);
    }
  }

  // Their earlier chat messages carry the old socket id; re-point them so the
  // chat history sent on rejoin still shows those messages as theirs.
  for (const msg of room.chat) {
    if (msg.senderSocketId === oldId) msg.senderSocketId = newId;
  }

  const wasHost = room.hostSocketId === oldId;
  if (wasHost) room.hostSocketId = newId;

  // Swap the entry in place on other clients' player lists
  emit(room, 'room:player_updated', { oldSocketId: oldId, player: serializePlayer(player) });
  if (wasHost) emit(room, 'room:host_changed', { newHostSocketId: newId });

  broadcastSystemChat(room, `${player.nickname} reconnected.`);
  ensureHost(room);
  return player;
}

/** Return a new Map with key oldKey renamed to newKey, preserving order. */
function rekeyMap(map, oldKey, newKey) {
  return new Map([...map].map(([k, v]) => [k === oldKey ? newKey : k, v]));
}

export function broadcastSystemChat(room, text) {
  const msg = {
    id: `sys_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    senderSocketId: null,
    nickname: 'System',
    text,
    timestamp: Date.now(),
    isSystem: true,
  };
  room.chat.push(msg);
  if (room.chat.length > GAME.CHAT_MAX_HISTORY) room.chat.shift();
  emit(room, 'chat:message', msg);
}
