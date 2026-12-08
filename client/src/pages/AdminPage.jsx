import { useState, useEffect, useCallback, useRef } from 'react';
import styles from './AdminPage.module.css';

const PHASE_LABELS = {
  lobby: 'LOBBY',
  submission: 'SUBMITTING',
  voting: 'VOTING',
  results: 'RESULTS',
  game_over: 'GAME OVER',
};

function phaseBadgeClass(phase) {
  switch (phase) {
    case 'submission': return styles.phaseSubmission;
    case 'voting':     return styles.phaseVoting;
    case 'results':    return styles.phaseResults;
    case 'game_over':  return styles.phaseGameOver;
    default:           return styles.phaseLobby;
  }
}

function timeRemaining(phaseEndsAt) {
  const secs = Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000));
  return secs;
}

function formatAge(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

function RoomCard({ room }) {
  const [, forceUpdate] = useState(0);

  // Re-render every second to update timer
  useEffect(() => {
    if (!room.currentRoundState?.phaseEndsAt) return;
    const id = setInterval(() => forceUpdate(n => n + 1), 1000);
    return () => clearInterval(id);
  }, [room.currentRoundState?.phaseEndsAt]);

  const rs = room.currentRoundState;

  return (
    <div className={styles.roomCard}>
      <div className={styles.roomHeader}>
        <span className={styles.roomCode}>{room.code}</span>
        {room.name && <span className={styles.roomName}>{room.name}</span>}
        <span className={`${styles.phaseBadge} ${phaseBadgeClass(room.phase)}`}>
          {PHASE_LABELS[room.phase] ?? room.phase}
        </span>
        {room.phase !== 'lobby' && room.phase !== 'game_over' && (
          <span className={styles.roundInfo}>
            Round {room.currentRound}/{room.totalRounds}
          </span>
        )}
        {room.isPublic && <span className={styles.publicBadge}>PUBLIC</span>}
        <span className={styles.roomAge}>age {formatAge(room.ageSeconds)}</span>
      </div>

      {rs && (
        <div className={styles.roundBar}>
          <span className={styles.acronym}>{rs.acronym}</span>
          {rs.phaseEndsAt && (
            <span className={styles.timer}>{timeRemaining(rs.phaseEndsAt)}s</span>
          )}
          {room.phase === 'submission' && (
            <span className={styles.progressInfo}>
              {rs.submissionCount}/{room.players.filter(p => p.connected).length} submitted
            </span>
          )}
          {room.phase === 'voting' && (
            <span className={styles.progressInfo}>
              {rs.voteCount}/{room.players.filter(p => p.connected).length} voted
            </span>
          )}
        </div>
      )}

      <table className={styles.playerTable}>
        <thead>
          <tr>
            <th>Player</th>
            <th>Score</th>
            <th>Sub</th>
            <th>Vote</th>
          </tr>
        </thead>
        <tbody>
          {room.players.map(p => (
            <tr key={p.nickname} className={p.connected ? '' : styles.disconnected}>
              <td>
                {p.isHost && <span className={styles.hostStar}>★ </span>}
                {p.nickname}
                {!p.connected && <span className={styles.dcBadge}> [dc]</span>}
              </td>
              <td className={styles.scoreCell}>{p.score}</td>
              <td>{p.hasSubmitted ? '✓' : '·'}</td>
              <td>{p.hasVoted ? '✓' : '·'}</td>
            </tr>
          ))}
          {room.spectatorCount > 0 && (
            <tr className={styles.spectatorsRow}>
              <td colSpan={4} className={styles.textDim}>
                +{room.spectatorCount} spectator{room.spectatorCount !== 1 ? 's' : ''}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {room.completedRounds.length > 0 && (
        <div className={styles.completedRounds}>
          {room.completedRounds.map(r => (
            <span key={r.roundNumber} className={styles.completedRound}>
              R{r.roundNumber}: <span className={styles.textDim}>{r.acronym}</span>
              {r.winner && <> → <span className={styles.winnerName}>{r.winner.nickname}</span></>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function SecretForm({ onSubmit }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    if (!value.trim()) return;
    onSubmit(value.trim(), (ok) => {
      if (!ok) setError(true);
    });
  }

  return (
    <div className={styles.secretWall}>
      <div className={styles.secretPanel}>
        <div className={styles.secretTitle}>ACROPARTY ADMIN</div>
        <p className={styles.secretHint}>Enter admin secret to continue</p>
        <form className={styles.secretForm} onSubmit={handleSubmit}>
          <input
            className={`${styles.secretInput}${error ? ` ${styles.secretInputError}` : ''}`}
            type="password"
            placeholder="secret"
            value={value}
            onChange={e => { setValue(e.target.value); setError(false); }}
            autoFocus
          />
          <button className="primary" type="submit">ACCESS</button>
        </form>
        {error && <p className={styles.secretError}>Invalid secret</p>}
      </div>
    </div>
  );
}

// ── Helpers for history views ────────────────────────────────────────────────

const TABS = ['live', 'games', 'stats', 'log'];

function formatDuration(sec) {
  if (sec == null) return '—';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${sec % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function timeAgo(ts, now = Date.now()) {
  const sec = Math.max(0, Math.floor((now - ts) / 1000));
  if (sec < 60) return 'just now';
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m ago`;
}

function clockTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function hourLabel(h) {
  const d = new Date();
  d.setHours(h, 0, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric' });
}

const STATUS_LABELS = { finished: 'FINISHED', abandoned: 'ABANDONED', in_progress: 'IN PROGRESS' };

function statusClass(status) {
  if (status === 'finished') return styles.statusFinished;
  if (status === 'in_progress') return styles.statusInProgress;
  return styles.statusAbandoned;
}

// ── GAMES tab ────────────────────────────────────────────────────────────────

function GameCard({ game }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`${styles.gameCard} ${open ? styles.gameCardOpen : ''}`}
      onClick={() => setOpen(o => !o)}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => !o); } }}
    >
      <div className={styles.roomHeader}>
        <span className={styles.roomCode}>{game.room}</span>
        {game.name && <span className={styles.roomName}>{game.name}</span>}
        <span className={`${styles.phaseBadge} ${statusClass(game.status)}`}>
          {STATUS_LABELS[game.status] ?? game.status}
        </span>
        {game.isPublic && <span className={styles.publicBadge}>PUBLIC</span>}
        <span className={styles.roomAge}>{open ? '▾' : '▸'}</span>
      </div>

      <div className={styles.gameMeta}>
        <span>{clockTime(game.startedAt)} · {timeAgo(game.startedAt)}</span>
        <span>{game.playerCount} players</span>
        {game.rounds && <span>{game.rounds} rounds</span>}
        <span>{game.status === 'in_progress' ? 'running' : formatDuration(game.durationSec)}</span>
      </div>

      {game.winner && (
        <div className={styles.gameWinner}>
          🏆 <span className={styles.winnerName}>{game.winner}</span>
          <span className={styles.scoreInline}>{game.winnerScore} pts</span>
        </div>
      )}

      {open && (
        <div className={styles.gameDetail}>
          <div><span className={styles.detailLabel}>Host</span> <span className={styles.hostStar}>★</span> {game.host ?? '—'}</div>
          <div>
            <span className={styles.detailLabel}>Seen in room</span>{' '}
            {game.players.length > 0
              ? game.players.map(p => <span key={p} className={styles.playerChip}>{p}</span>)
              : <span className={styles.textDim}>—</span>}
          </div>
          {game.spectatorCount > 0 && (
            <div><span className={styles.detailLabel}>Spectators</span> {game.spectatorCount}</div>
          )}
          {game.endedAt && (
            <div><span className={styles.detailLabel}>Ended</span> {clockTime(game.endedAt)}</div>
          )}
        </div>
      )}
    </div>
  );
}

function GamesTab({ history }) {
  if (!history) return <div className={styles.loading}>Loading<span className="blink">_</span></div>;
  const games = history.games24h;
  const finished = games.filter(g => g.status === 'finished').length;
  return (
    <>
      <div className={styles.sectionTitle}>
        LAST 24 HOURS · {games.length} game{games.length !== 1 ? 's' : ''} · {finished} finished
      </div>
      {games.length === 0
        ? <div className={styles.empty}>No games in the last 24 hours<span className="blink">_</span></div>
        : <div className={styles.roomsGrid}>{games.map(g => <GameCard key={`${g.room}-${g.startedAt}`} game={g} />)}</div>}
    </>
  );
}

// ── STATS tab ────────────────────────────────────────────────────────────────

function bucketStarts(starts) {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push({ start: d.getTime(), date: d, finished: 0, abandoned: 0, inProgress: 0 });
  }
  const hours = new Array(24).fill(0);
  for (const { t, status } of starts) {
    hours[new Date(t).getHours()]++;
    for (let i = days.length - 1; i >= 0; i--) {
      if (t >= days[i].start) {
        if (status === 'finished') days[i].finished++;
        else if (status === 'abandoned') days[i].abandoned++;
        else days[i].inProgress++;
        break;
      }
    }
  }
  return { days, hours };
}

function DayBars({ days }) {
  const max = Math.max(1, ...days.map(d => d.finished + d.abandoned + d.inProgress));
  return (
    <div className={styles.dayBars}>
      {days.map(d => {
        const total = d.finished + d.abandoned + d.inProgress;
        return (
          <div key={d.start} className={styles.dayCol} title={`${d.finished} finished, ${d.abandoned} abandoned${d.inProgress ? `, ${d.inProgress} in progress` : ''}`}>
            <div className={styles.dayCount}>{total || ''}</div>
            <div className={styles.dayTrack}>
              <div className={styles.barAbandoned} style={{ height: `${(d.abandoned / max) * 100}%` }} />
              <div className={styles.barInProgress} style={{ height: `${(d.inProgress / max) * 100}%` }} />
              <div className={styles.barFinished} style={{ height: `${(d.finished / max) * 100}%` }} />
            </div>
            <div className={styles.dayLabel}>{d.date.toLocaleDateString([], { weekday: 'short' })}</div>
          </div>
        );
      })}
    </div>
  );
}

function HourStrip({ hours }) {
  const max = Math.max(1, ...hours);
  return (
    <div className={styles.hourStrip}>
      {hours.map((n, h) => (
        <div
          key={h}
          className={styles.hourCell}
          style={{ opacity: n ? 0.25 + 0.75 * (n / max) : 0.08 }}
          title={`${hourLabel(h)}: ${n} game${n !== 1 ? 's' : ''}`}
        />
      ))}
    </div>
  );
}

function StatBox({ label, value, sub }) {
  return (
    <div className={styles.statsBox}>
      <div className={styles.statsLabel}>{label}</div>
      <div className={styles.statsValue}>{value}</div>
      {sub && <div className={styles.statsSub}>{sub}</div>}
    </div>
  );
}

function StatsTab({ history }) {
  if (!history) return <div className={styles.loading}>Loading<span className="blink">_</span></div>;
  const w = history.week;
  const { days, hours } = bucketStarts(w.starts);
  const maxHour = Math.max(...hours);
  const busiest = maxHour > 0 ? hours.indexOf(maxHour) : null;

  return (
    <>
      <div className={styles.sectionTitle}>LAST 7 DAYS</div>
      <div className={styles.statsRow}>
        <StatBox label="GAMES" value={w.gamesStarted} sub={`${w.gamesFinished} finished · ${w.gamesAbandoned} abandoned`} />
        <StatBox label="COMPLETION" value={w.completionPct == null ? '—' : `${w.completionPct}%`} />
        <StatBox label="UNIQUE PLAYERS" value={w.uniquePlayers} sub={`${w.roomsCreated} rooms created`} />
        <StatBox label="AVG PLAYERS" value={w.avgPlayers == null ? '—' : w.avgPlayers.toFixed(1)} />
        <StatBox label="AVG GAME" value={w.avgDurationSec == null ? '—' : formatDuration(Math.round(w.avgDurationSec))} />
      </div>

      <div className={styles.sectionTitle}>GAMES PER DAY</div>
      <div className={styles.panel}>
        <DayBars days={days} />
        <div className={styles.legend}>
          <span><i className={styles.barFinished} /> finished</span>
          <span><i className={styles.barAbandoned} /> abandoned</span>
          <span><i className={styles.barInProgress} /> in progress</span>
        </div>
      </div>

      <div className={styles.sectionTitle}>
        TIME OF DAY {busiest != null && <span className={styles.textDim}>· busiest {hourLabel(busiest)}</span>}
      </div>
      <div className={styles.panel}>
        <HourStrip hours={hours} />
        <div className={styles.hourAxis}>
          <span>{hourLabel(0)}</span><span>{hourLabel(6)}</span><span>{hourLabel(12)}</span><span>{hourLabel(18)}</span><span>{hourLabel(23)}</span>
        </div>
      </div>

      <div className={styles.twoCol}>
        <div>
          <div className={styles.sectionTitle}>TOP WINNERS</div>
          {w.topWinners.length === 0
            ? <div className={styles.textDim}>No finished games yet.</div>
            : (
              <table className={styles.leaderboard}>
                <thead><tr><th>#</th><th>Player</th><th>Wins</th></tr></thead>
                <tbody>
                  {w.topWinners.map((p, i) => (
                    <tr key={p.player}>
                      <td className={styles.rankCell}>{i + 1}</td>
                      <td className={styles.playerName}>{p.player}</td>
                      <td className={styles.scoreCell}>{p.wins}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
        <div>
          <div className={styles.sectionTitle}>HIGH SCORE</div>
          {w.highScore
            ? (
              <div className={styles.highScore}>
                <div className={styles.highScoreValue}>{w.highScore.score}</div>
                <div><span className={styles.winnerName}>{w.highScore.player}</span></div>
                <div className={styles.textDim}>
                  room {w.highScore.room} · {new Date(w.highScore.at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
              </div>
            )
            : <div className={styles.textDim}>No finished games yet.</div>}
        </div>
      </div>
    </>
  );
}

// ── LOG tab ──────────────────────────────────────────────────────────────────

const LOG_ACTIONS = ['CREATE', 'JOIN', 'JOIN_SPECTATOR', 'REJOIN', 'GAME_START', 'GAME_OVER'];

function actionClass(action) {
  switch (action) {
    case 'CREATE':         return styles.tagCreate;
    case 'JOIN':           return styles.tagJoin;
    case 'JOIN_SPECTATOR': return styles.tagSpectator;
    case 'REJOIN':         return styles.tagRejoin;
    case 'GAME_START':     return styles.tagStart;
    case 'GAME_OVER':      return styles.tagOver;
    default:               return styles.tagOther;
  }
}

function splitLogLine(line) {
  const m = /^(\S+)\s+(\S+)\s*(.*)$/.exec(line);
  if (!m) return { ts: null, action: '', rest: line };
  const ts = Date.parse(m[1]);
  return { ts: Number.isNaN(ts) ? null : ts, action: m[2], rest: m[3] };
}

function formatLogTime(ts) {
  const d = new Date(ts);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return sameDay ? time : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`;
}

function LogTab({ logLines, containerRef, onScroll }) {
  const [hidden, setHidden] = useState(() => new Set());
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const parsed = logLines.map(splitLogLine);
  const visible = parsed
    .map((p, i) => ({ ...p, raw: logLines[i], i }))
    .filter(p => !hidden.has(p.action) && (!q || p.raw.toLowerCase().includes(q)));

  function toggle(action) {
    setHidden(prev => {
      const next = new Set(prev);
      if (next.has(action)) next.delete(action); else next.add(action);
      return next;
    });
  }

  return (
    <>
      <div className={styles.logControls}>
        <div className={styles.chips}>
          {LOG_ACTIONS.map(a => (
            <button
              key={a}
              type="button"
              className={`${styles.chip} ${actionClass(a)} ${hidden.has(a) ? styles.chipOff : ''}`}
              onClick={() => toggle(a)}
            >
              {a}
            </button>
          ))}
        </div>
        <input
          className={styles.logSearch}
          type="search"
          placeholder="filter room / player…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>
      <div className={styles.logContainer} ref={containerRef} onScroll={onScroll}>
        {visible.length === 0
          ? <span className={styles.textDim}>{logLines.length === 0 ? 'No log entries yet.' : 'No matching entries.'}</span>
          : visible.map(p => (
            <div key={p.i} className={styles.logLine} title={p.raw}>
              {p.ts != null && <span className={styles.logTime}>{formatLogTime(p.ts)}</span>}
              <span className={`${styles.logTag} ${actionClass(p.action)}`}>{p.action}</span>
              <span>{p.rest}</span>
            </div>
          ))}
      </div>
      <div className={styles.logFooter}>{visible.length} of {logLines.length} lines</div>
    </>
  );
}

// ── LIVE tab ─────────────────────────────────────────────────────────────────

function LiveTab({ data }) {
  if (!data) return <div className={styles.loading}>Loading<span className="blink">_</span></div>;

  const leaderboard = data.rooms
    .flatMap(r => r.players.filter(p => p.connected).map(p => ({ ...p, roomCode: r.code })))
    .sort((a, b) => b.score - a.score);

  return (
    <>
      <div className={styles.statsRow}>
        <StatBox label="ACTIVE ROOMS" value={data.totalRooms} />
        <StatBox label="TOTAL PLAYERS" value={data.totalActivePlayers} />
      </div>

      {data.rooms.length === 0 && (
        <div className={styles.empty}>No active rooms<span className="blink">_</span></div>
      )}

      {data.rooms.length > 0 && (
        <>
          <div className={styles.sectionTitle}>ROOMS</div>
          <div className={styles.roomsGrid}>
            {data.rooms.map(room => <RoomCard key={room.code} room={room} />)}
          </div>

          {leaderboard.length > 0 && (
            <>
              <div className={styles.sectionTitle}>GLOBAL LEADERBOARD</div>
              <table className={styles.leaderboard}>
                <thead>
                  <tr><th>#</th><th>Player</th><th>Score</th><th>Room</th></tr>
                </thead>
                <tbody>
                  {leaderboard.map((p, i) => (
                    <tr key={`${p.roomCode}-${p.nickname}`}>
                      <td className={styles.rankCell}>{i + 1}</td>
                      <td className={styles.playerName}>{p.nickname}</td>
                      <td className={styles.scoreCell}>{p.score}</td>
                      <td className={styles.roomCodeCell}>{p.roomCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

function tabFromHash() {
  const h = window.location.hash.slice(1).toLowerCase();
  return TABS.includes(h) ? h : 'live';
}

export default function AdminPage() {
  const [secret, setSecret] = useState(() => sessionStorage.getItem('admin_secret') ?? '');
  const [data, setData] = useState(null);
  const [history, setHistory] = useState(null);
  const [needsSecret, setNeedsSecret] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [logLines, setLogLines] = useState([]);
  const [tab, setTab] = useState(tabFromHash);
  const logTotalRef = useRef(0);
  const logContainerRef = useRef(null);
  const logAtBottomRef = useRef(true);

  function adminUrl(path) {
    if (!secret) return `/admin/${path}`;
    const sep = path.includes('?') ? '&' : '?';
    return `/admin/${path}${sep}secret=${encodeURIComponent(secret)}`;
  }

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(adminUrl('state'));
      if (res.status === 401) {
        setNeedsSecret(true);
        setData(null);
        return;
      }
      const json = await res.json();
      setData(json);
      setNeedsSecret(false);
      setLastUpdated(new Date());
    } catch {
      // network error — keep stale data
    }
  }, [secret]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchLog = useCallback(async () => {
    try {
      const after = logTotalRef.current;
      const path = after > 0 ? `log?after=${after}` : 'log';
      const res = await fetch(adminUrl(path));
      if (!res.ok) return;
      const { lines, total } = await res.json();
      if (lines.length > 0) {
        setLogLines(prev => [...prev, ...lines].slice(-500));
        logTotalRef.current = total;
      }
    } catch {
      // network error — keep stale data
    }
  }, [secret]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(adminUrl('history'));
      if (!res.ok) return;
      setHistory(await res.json());
    } catch {
      // network error — keep stale data
    }
  }, [secret]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchData();
    fetchLog();
    const id = setInterval(() => { fetchData(); fetchLog(); }, 3000);
    return () => clearInterval(id);
  }, [fetchData, fetchLog]);

  useEffect(() => {
    fetchHistory();
    const id = setInterval(fetchHistory, 30_000);
    return () => clearInterval(id);
  }, [fetchHistory]);

  // Refresh history when switching to a tab that shows it
  useEffect(() => {
    if (tab === 'games' || tab === 'stats') fetchHistory();
  }, [tab, fetchHistory]);

  useEffect(() => {
    function onHash() { setTab(tabFromHash()); }
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Auto-scroll log to bottom when new lines arrive (or tab opens), only if already at bottom
  useEffect(() => {
    const el = logContainerRef.current;
    if (!el || !logAtBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [logLines, tab]);

  function handleLogScroll() {
    const el = logContainerRef.current;
    if (!el) return;
    logAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
  }

  function selectTab(t) {
    setTab(t);
    window.history.replaceState(null, '', `#${t}`);
  }

  function handleSecretSubmit(value, callback) {
    const newSecret = value;
    const url = `/admin/state?secret=${encodeURIComponent(newSecret)}`;
    fetch(url).then(res => {
      if (res.status === 401) {
        callback(false);
      } else {
        sessionStorage.setItem('admin_secret', newSecret);
        setSecret(newSecret);
        callback(true);
      }
    });
  }

  if (needsSecret) {
    return <SecretForm onSubmit={handleSecretSubmit} />;
  }

  const tabCounts = {
    live: data?.totalRooms,
    games: history?.games24h.length,
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <span className={styles.title}>ACROPARTY ADMIN</span>
        {lastUpdated && (
          <span className={styles.lastUpdated}>
            updated {lastUpdated.toLocaleTimeString()}
          </span>
        )}
      </div>

      <nav className={styles.tabs}>
        {TABS.map(t => (
          <button
            key={t}
            type="button"
            className={`${styles.tab} ${tab === t ? styles.tabActive : ''}`}
            onClick={() => selectTab(t)}
          >
            {t.toUpperCase()}
            {tabCounts[t] > 0 && <span className={styles.tabCount}>{tabCounts[t]}</span>}
          </button>
        ))}
      </nav>

      {tab === 'live' && <LiveTab data={data} />}
      {tab === 'games' && <GamesTab history={history} />}
      {tab === 'stats' && <StatsTab history={history} />}
      {tab === 'log' && (
        <LogTab logLines={logLines} containerRef={logContainerRef} onScroll={handleLogScroll} />
      )}
    </div>
  );
}
