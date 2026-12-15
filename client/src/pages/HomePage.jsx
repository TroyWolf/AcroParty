import { useState, useEffect, useCallback, useRef } from 'react';
import { useGame } from '../context/GameContext.jsx';
import socket from '../socket/socketClient.js';
import { EVENTS } from '../socket/events.js';
import LetterTile from '../components/ui/LetterTile.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import ScoringHelpButton from '../components/ui/ScoringHelp.jsx';
import { IconMusic, IconMusicOff, IconRefresh, IconPerson } from '../components/ui/Icons.jsx';
import styles from './HomePage.module.css';

// The hero tiles "re-roll" through sample rounds to show how the game works.
const SAMPLES = [
  { acro: 'ACRO', text: 'Always Clap Really Obnoxiously' },
  { acro: 'BFHT', text: 'Big Furry Hamsters Tango' },
  { acro: 'WMDL', text: 'Waiter, More Dinner Lasagna' },
  { acro: 'SNPT', text: 'Squirrels Need Parking Tickets' },
  { acro: 'GLOB', text: 'Grandma Loves Online Bowling' },
  { acro: 'PDKW', text: 'Penguins Don’t Know Waltz' },
];

function HeroTiles() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI(n => (n + 1) % SAMPLES.length), 3600);
    return () => clearInterval(t);
  }, []);
  const s = SAMPLES[i];
  return (
    <div className={styles.hero}>
      <div className={styles.heroTiles} key={s.acro} aria-hidden="true">
        {s.acro.split('').map((l, k) => (
          <LetterTile key={k} letter={l} size="xl" drop delay={k * 90} tilt={[-5, 3, -3, 5][k % 4]} />
        ))}
      </div>
      <h1 className={styles.wordmark}>
        <span className="sr-only">AcroParty</span>
        <span aria-hidden="true">PARTY</span>
      </h1>
      <p className={styles.sample} key={`t-${s.acro}`}>
        <span className={styles.sampleQuote}>“{s.text}”</span>
      </p>
    </div>
  );
}

function CodeSlots({ value, onChange }) {
  const inputRef = useRef(null);
  const chars = value.padEnd(4, ' ').slice(0, 4).split('');
  return (
    <div className={styles.codeSlots} onClick={() => inputRef.current?.focus()}>
      <input
        ref={inputRef}
        className={styles.codeHidden}
        value={value}
        onChange={e => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
        maxLength={4}
        autoCapitalize="characters"
        autoComplete="off"
        inputMode="text"
        aria-label="Room code"
      />
      {chars.map((c, i) => (
        <span key={i} className={`${styles.codeSlot} ${c.trim() ? styles.codeSlotFilled : ''} ${i === value.length ? styles.codeSlotCursor : ''}`}>
          {c.trim() ? <LetterTile letter={c} size="md" state="gold" /> : null}
        </span>
      ))}
    </div>
  );
}

export default function HomePage({ urlCode = null, muted, toggleMute }) {
  const { state, dispatch } = useGame();
  const [nickname, setNickname] = useState('');
  const [code, setCode] = useState(urlCode ?? '');
  const [mode, setMode] = useState(urlCode ? 'join' : 'create');
  const [asSpectator, setAsSpectator] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [isPublic, setIsPublic] = useState(false);

  // Public rooms browser
  const [publicRooms, setPublicRooms] = useState([]);
  const [publicLoading, setPublicLoading] = useState(false);

  // Ask for the list (which also subscribes us to live updates); the server
  // pushes a fresh list whenever a public room opens, fills, starts or closes.
  const fetchPublicRooms = useCallback(() => {
    if (!state.connected) return;
    setPublicLoading(true);
    socket.emit(EVENTS.ROOMS_GET_PUBLIC);
  }, [state.connected]);

  useEffect(() => {
    const onList = ({ rooms }) => {
      setPublicRooms(rooms);
      setPublicLoading(false);
    };
    socket.on(EVENTS.ROOMS_PUBLIC_LIST, onList);
    return () => socket.off(EVENTS.ROOMS_PUBLIC_LIST, onList);
  }, []);

  // (Re)subscribe on every connect: a reconnected socket isn't in the channel
  useEffect(() => {
    if (state.connected) {
      fetchPublicRooms();
    }
  }, [state.connected]); // eslint-disable-line react-hooks/exhaustive-deps

  function clearError() {
    dispatch({ type: 'CLEAR_ERROR' });
  }

  function handleCreate(e) {
    e.preventDefault();
    if (!nickname.trim()) return;
    clearError();
    socket.emit(EVENTS.ROOM_CREATE, {
      nickname: nickname.trim(),
      name: roomName.trim() || undefined,
      isPublic,
    });
  }

  function handleJoin(e) {
    e.preventDefault();
    if (!nickname.trim() || !code.trim()) return;
    clearError();
    socket.emit(EVENTS.ROOM_JOIN, {
      nickname: nickname.trim(),
      code: code.trim().toUpperCase(),
      asSpectator,
    });
  }

  function handleJoinPublic(room) {
    setCode(room.code);
    setMode('join');
    clearError();
    document.getElementById('nickname')?.focus();
  }

  function pickMode(m) {
    setMode(m);
    clearError();
  }

  const nick = nickname.trim();

  return (
    <div className={styles.page}>
      {toggleMute && (
        <button
          className={`${styles.muteBtn} ${muted ? styles.muteBtnMuted : ''}`}
          onClick={toggleMute}
          title={muted ? 'Unmute music' : 'Mute music'}
          aria-label={muted ? 'Unmute music' : 'Mute music'}
        >
          {muted ? <IconMusicOff width={18} height={18} /> : <IconMusic width={18} height={18} />}
        </button>
      )}

      <HeroTiles />

      <main className={styles.card}>
        <div className={styles.modeSwitch} role="tablist">
          <button
            role="tab"
            aria-selected={mode === 'create'}
            className={`${styles.modeBtn} ${mode === 'create' ? styles.modeOn : ''}`}
            onClick={() => pickMode('create')}
          >
            <span className={styles.modeEmoji}>🎤</span>
            <span className={styles.modeText}>
              <strong>Host a party</strong>
              <small>Start a room, invite friends</small>
            </span>
          </button>
          <button
            role="tab"
            aria-selected={mode === 'join'}
            className={`${styles.modeBtn} ${mode === 'join' ? styles.modeOn : ''}`}
            onClick={() => pickMode('join')}
          >
            <span className={styles.modeEmoji}>🎟️</span>
            <span className={styles.modeText}>
              <strong>Join a party</strong>
              <small>Got a 4-letter code?</small>
            </span>
          </button>
        </div>

        <form onSubmit={mode === 'create' ? handleCreate : handleJoin} className={styles.form} key={mode}>
          <label className={styles.label} htmlFor="nickname">Your stage name</label>
          <div className={styles.nickRow}>
            {nick
              ? <Avatar nickname={nick} size={46} className={styles.nickAvatar} />
              : <span className={styles.nickAvatarEmpty} aria-hidden="true"><IconPerson width={24} height={24} /></span>}
            <input
              id="nickname"
              className={styles.input}
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              maxLength={20}
              placeholder="e.g. Captain Acronym"
              autoFocus
              autoComplete="nickname"
            />
          </div>

          {mode === 'create' ? (
            <>
              <label className={styles.label} htmlFor="roomName">
                Show title <span className={styles.optional}>optional</span>
              </label>
              <input
                id="roomName"
                className={styles.input}
                value={roomName}
                onChange={e => setRoomName(e.target.value)}
                maxLength={30}
                placeholder="Friday Night Acros"
              />
              <label className={styles.check}>
                <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
                <span className={styles.checkBox} aria-hidden="true" />
                List it under <em>Live now</em> so anyone can join
              </label>
              <button type="submit" className={`primary ${styles.go}`} disabled={!nick || !state.connected}>
                Open the doors →
              </button>
            </>
          ) : (
            <>
              <label className={styles.label}>Room code</label>
              {urlCode && code === urlCode && <p className={styles.urlBanner}>You’ve been invited to room <strong>{urlCode}</strong> 🎉</p>}
              <CodeSlots value={code} onChange={setCode} />
              <label className={styles.check}>
                <input type="checkbox" checked={asSpectator} onChange={e => setAsSpectator(e.target.checked)} />
                <span className={styles.checkBox} aria-hidden="true" />
                Just watching (join the audience)
              </label>
              <button
                type="submit"
                className={`primary ${styles.go}`}
                disabled={!nick || code.length !== 4 || !state.connected}
              >
                {asSpectator ? 'Take a seat →' : 'Join the show →'}
              </button>
            </>
          )}

          {state.error && <p className="error-msg">{state.error}</p>}
          {!state.connected && (
            <p className={styles.connecting}><span className={styles.connDot} /> Warming up the stage lights…</p>
          )}
        </form>
      </main>

      {(publicLoading || publicRooms.length > 0) && (
        <section className={styles.live}>
          <div className={styles.liveHead}>
            <h2 className={styles.liveTitle}><span className={styles.liveDot} /> Live now</h2>
            <button
              className={styles.refreshBtn}
              onClick={fetchPublicRooms}
              disabled={publicLoading || !state.connected}
              aria-label="Refresh rooms"
            >
              <IconRefresh width={16} height={16} className={publicLoading ? styles.spinning : ''} />
            </button>
          </div>
          {publicRooms.length === 0 ? (
            <p className={styles.liveEmpty}>Looking for open rooms…</p>
          ) : (
            <ul className={styles.roomGrid}>
              {publicRooms.map(room => (
                <li key={room.code}>
                  <button className={styles.roomCard} onClick={() => handleJoinPublic(room)}>
                    <span className={styles.roomName}>{room.name || `Room ${room.code}`}</span>
                    <span className={styles.roomMeta}>
                      <span className={styles.roomCode}>{room.code}</span>
                      {room.playerCount}/10 players · {room.totalRounds} rounds
                    </span>
                    <span className={styles.roomSeats} aria-hidden="true">
                      {Array.from({ length: 10 }, (_, i) => (
                        <i key={i} className={i < room.playerCount ? styles.seatOn : ''} />
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className={styles.howto}>
        <h2 className={styles.howTitle}>How the show works</h2>
        <ol className={styles.steps}>
          <li className={styles.step}>
            <span className={styles.stepArt}>
              <LetterTile letter="B" size="sm" tilt={-4} />
              <LetterTile letter="F" size="sm" tilt={3} />
              <LetterTile letter="H" size="sm" tilt={-2} />
            </span>
            <strong>Get the letters</strong>
            <span>Every round reveals a random acronym.</span>
          </li>
          <li className={styles.step}>
            <span className={styles.stepArt}>✍️</span>
            <strong>Make it mean something</strong>
            <span>60 seconds to write the funniest expansion.</span>
          </li>
          <li className={styles.step}>
            <span className={styles.stepArt}>🗳️</span>
            <strong>Vote anonymously</strong>
            <span>Pick your favorite. No voting for yourself!</span>
          </li>
          <li className={styles.step}>
            <span className={styles.stepArt}>🏆</span>
            <strong>Rack up points</strong>
            <span>Votes, speed bonus and winner’s bonus.</span>
          </li>
        </ol>
        <div className={styles.howMore}>
          <ScoringHelpButton variant="link">Full scoring rules and awards</ScoringHelpButton>
          <a className={styles.howLink} href="/how-to-play">How to play, tips &amp; FAQ</a>
        </div>
      </section>

      <footer className={styles.footer}>
        AcroParty · a tribute to the classic acronym game · <a href="/how-to-play">How to play</a>
      </footer>
    </div>
  );
}
