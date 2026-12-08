import { readFileSync, statSync, existsSync } from 'fs';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Parse one log line: `ISO_TS ACTION key=value key=value ... [name=rest of line]`.
 * `name` is always the last field and may contain spaces, so it swallows the rest.
 */
export function parseLine(line) {
  const m = /^(\S+)\s+(\S+)\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  const ts = Date.parse(m[1]);
  if (Number.isNaN(ts)) return null;
  const fields = {};
  let rest = m[3];
  const nameIdx = rest.search(/(^|\s)name=/);
  if (nameIdx !== -1) {
    const start = rest.indexOf('name=', nameIdx);
    fields.name = rest.slice(start + 5);
    rest = rest.slice(0, nameIdx);
  }
  for (const tok of rest.split(/\s+/)) {
    const eq = tok.indexOf('=');
    if (eq > 0) fields[tok.slice(0, eq)] = tok.slice(eq + 1);
  }
  return { ts, action: m[2], fields };
}

function parseRoom(label = '') {
  if (label.startsWith('Public:')) return { code: label.slice(7), isPublic: true };
  return { code: label, isPublic: false };
}

/**
 * Build game history and weekly stats from log lines.
 * @param {string[]} lines
 * @param {number} now
 * @param {Map<string, {phase: string}>} liveRooms  RoomManager.rooms
 */
export function parseLog(lines, now = Date.now(), liveRooms = new Map()) {
  const rooms = new Map();   // code → { createdAt, host, name, isPublic, players:Set, spectators:Set }
  const openGame = new Map(); // code → game currently running in that room
  const games = [];
  let roomsCreated7d = 0;
  const weekStart = now - 7 * DAY_MS;

  function getRoom(code, isPublic, ts) {
    let r = rooms.get(code);
    if (!r) {
      r = { createdAt: ts, host: null, name: null, isPublic, players: new Set(), spectators: new Set() };
      rooms.set(code, r);
    }
    if (isPublic) r.isPublic = true;
    return r;
  }

  function closeGame(game, status, ts) {
    game.status = status;
    game.endedAt = ts;
    game.durationSec = Math.max(0, Math.round((ts - game.startedAt) / 1000));
  }

  for (const line of lines) {
    const e = parseLine(line);
    if (!e || !e.fields.room) continue;
    const { code, isPublic } = parseRoom(e.fields.room);
    const { player } = e.fields;

    switch (e.action) {
      case 'CREATE': {
        // A code may be reused after cleanup; start a fresh room record.
        const prev = openGame.get(code);
        if (prev) { closeGame(prev, 'abandoned', e.ts); openGame.delete(code); }
        rooms.delete(code);
        const r = getRoom(code, isPublic, e.ts);
        r.host = player ?? null;
        r.name = e.fields.name ?? null;
        if (player) r.players.add(player);
        if (e.ts >= weekStart) roomsCreated7d++;
        break;
      }
      case 'JOIN':
      case 'REJOIN': {
        const r = getRoom(code, isPublic, e.ts);
        if (player) r.players.add(player);
        const g = openGame.get(code);
        if (g && player) g.players.add(player);
        break;
      }
      case 'JOIN_SPECTATOR': {
        const r = getRoom(code, isPublic, e.ts);
        if (player) r.spectators.add(player);
        const g = openGame.get(code);
        if (g && player) g.spectators.add(player);
        break;
      }
      case 'GAME_START': {
        const r = getRoom(code, isPublic, e.ts);
        const prev = openGame.get(code);
        if (prev) closeGame(prev, 'abandoned', e.ts);
        const game = {
          room: code,
          name: r.name,
          isPublic: r.isPublic,
          host: e.fields.host ?? r.host,
          playerCount: parseInt(e.fields.players, 10) || 0,
          rounds: parseInt(e.fields.rounds, 10) || null,
          players: new Set(r.players),
          spectators: new Set(r.spectators),
          startedAt: e.ts,
          endedAt: null,
          durationSec: null,
          status: 'in_progress',
          winner: null,
          winnerScore: null,
        };
        games.push(game);
        openGame.set(code, game);
        break;
      }
      case 'GAME_OVER': {
        const g = openGame.get(code);
        if (!g) break;
        closeGame(g, 'finished', e.ts);
        g.winner = e.fields.winner && e.fields.winner !== 'none' ? e.fields.winner : null;
        g.winnerScore = parseInt(e.fields.score, 10) || 0;
        openGame.delete(code);
        break;
      }
    }
  }

  // Games with no end: still running only if the room is live and mid-game.
  for (const [code, g] of openGame) {
    const live = liveRooms.get(code);
    const running = live && live.phase !== 'lobby' && live.phase !== 'game_over';
    if (!running) g.status = 'abandoned';
  }

  const toJSON = g => ({
    ...g,
    players: [...g.players],
    spectators: undefined,
    spectatorCount: g.spectators.size,
  });

  const games24h = games
    .filter(g => g.startedAt >= now - DAY_MS)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map(toJSON);

  // ── Weekly stats ──
  const weekGames = games.filter(g => g.startedAt >= weekStart);
  const finished = weekGames.filter(g => g.status === 'finished');
  const abandoned = weekGames.filter(g => g.status === 'abandoned');
  const unique = new Set();
  for (const g of weekGames) for (const p of g.players) unique.add(p);

  const winCounts = new Map();
  let highScore = null;
  for (const g of finished) {
    if (!g.winner) continue;
    winCounts.set(g.winner, (winCounts.get(g.winner) ?? 0) + 1);
    if (!highScore || g.winnerScore > highScore.score) {
      highScore = { player: g.winner, score: g.winnerScore, room: g.room, at: g.endedAt };
    }
  }
  const topWinners = [...winCounts.entries()]
    .map(([player, wins]) => ({ player, wins }))
    .sort((a, b) => b.wins - a.wins || a.player.localeCompare(b.player))
    .slice(0, 5);

  const avg = arr => (arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : null);

  return {
    generatedAt: now,
    games24h,
    week: {
      roomsCreated: roomsCreated7d,
      gamesStarted: weekGames.length,
      gamesFinished: finished.length,
      gamesAbandoned: abandoned.length,
      gamesInProgress: weekGames.length - finished.length - abandoned.length,
      completionPct: weekGames.length ? Math.round((finished.length / weekGames.length) * 100) : null,
      uniquePlayers: unique.size,
      avgPlayers: avg(weekGames.map(g => g.playerCount)),
      avgDurationSec: avg(finished.map(g => g.durationSec)),
      highScore,
      topWinners,
      // Raw start times so the browser can bucket by day/hour in its own timezone.
      starts: weekGames.map(g => ({ t: g.startedAt, status: g.status })),
    },
  };
}

// ── Cached reader ──
let cache = { key: null, lines: [] };

export function readLogLines(file) {
  if (!existsSync(file)) return [];
  const st = statSync(file);
  const key = `${st.size}:${st.mtimeMs}`;
  if (cache.key !== key) {
    cache = { key, lines: readFileSync(file, 'utf8').split('\n').filter(l => l.trim()) };
  }
  return cache.lines;
}
