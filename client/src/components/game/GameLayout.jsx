import { useState, useEffect, useRef, useCallback } from 'react';
import ChatPanel from '../chat/ChatPanel.jsx';
import PlayerList from '../lobby/PlayerList.jsx';
import LetterTile from '../ui/LetterTile.jsx';
import { ReactionLayer, ReactionBar } from './ReactionLayer.jsx';
import { IconStage, IconPeople, IconChat, IconMusic, IconMusicOff, IconLink, IconCheck, IconSmile } from '../ui/Icons.jsx';
import { useGame } from '../../context/GameContext.jsx';
import { setRoster } from '../../utils/playerColor.js';
import { buzz } from '../../utils/haptics.js';
import { useWakeLock } from '../../hooks/useWakeLock.js';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen.js';
import styles from './GameLayout.module.css';

// 3 columns only when the middle (game) column keeps >= ~540px
// beside the two side panels; below this, use the tabbed layout.
const DESKTOP_QUERY = '(min-width: 1100px)';

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(DESKTOP_QUERY).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
}

function RoundPips({ round, total }) {
  if (!total) return null;
  return (
    <div className={styles.pips} aria-label={`Round ${round} of ${total}`} title={`Round ${round} of ${total}`}>
      <span className={styles.pipsLabel}>Round {round}/{total}</span>
      <span className={styles.pipsRow}>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`${styles.pip} ${i + 1 < round ? styles.pipDone : ''} ${i + 1 === round ? styles.pipNow : ''}`}
          />
        ))}
      </span>
    </div>
  );
}

export default function GameLayout({ children, muted, toggleMute }) {
  const { state } = useGame();
  const isDesktop = useIsDesktop();
  const keyboardOpen = useKeyboardOpen(!isDesktop);
  // Keep avatar colours distinct within the room (before children render)
  setRoster(state.players.map(p => p.nickname));
  const [activeTab, setActiveTab] = useState('game');
  const [unreadCount, setUnreadCount] = useState(0);
  const [trayOpen, setTrayOpen] = useState(false);
  const prevMsgCount = useRef(state.chatMessages.length);
  const prevPhase = useRef(state.phase);

  // Reset to the stage on every phase change; nudge phones when it's time to act.
  // The reaction tray opens itself for the "watching" phases.
  useEffect(() => {
    if (state.phase !== prevPhase.current) {
      prevPhase.current = state.phase;
      setActiveTab('game');
      setTrayOpen(state.phase === 'results' || state.phase === 'game_over');
      if (state.phase === 'submission' || state.phase === 'voting') buzz([15, 50, 15]);
    }
  }, [state.phase]);

  // Don't let phones fall asleep mid-game
  useWakeLock(!!state.roomCode);

  // Increment unread badge only for player (non-system) messages when chat isn't visible
  useEffect(() => {
    const newCount = state.chatMessages.length;
    if (newCount > prevMsgCount.current && !isDesktop && activeTab !== 'chat') {
      const newMessages = state.chatMessages.slice(prevMsgCount.current);
      const playerMessages = newMessages.filter(m => !m.isSystem).length;
      if (playerMessages > 0) setUnreadCount(c => c + playerMessages);
    }
    prevMsgCount.current = newCount;
  }, [state.chatMessages.length, activeTab, isDesktop]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clear unread when chat tab is opened
  useEffect(() => {
    if (activeTab === 'chat') setUnreadCount(0);
  }, [activeTab]);

  const [urlCopied, setUrlCopied] = useState(false);
  const copyUrl = useCallback(() => {
    const url = `${window.location.origin}/${state.roomCode}`;
    navigator.clipboard?.writeText(url).then(() => {
      setUrlCopied(true);
      setTimeout(() => setUrlCopied(false), 1500);
    });
  }, [state.roomCode]);

  const inGame = state.phase && state.phase !== 'lobby' && state.phase !== 'game_over';
  const playerCount = state.players.length;

  const topBar = (
    <header className={styles.topBar}>
      <span className={styles.brand} aria-label="AcroParty">
        {'ACRO'.split('').map((l, i) => (
          <LetterTile key={i} letter={l} size="xs" tilt={i % 2 ? 3 : -3} />
        ))}
        <span className={styles.brandWord}>PARTY</span>
      </span>

      {inGame && <RoundPips round={state.round.roundNumber} total={state.round.totalRounds} />}

      <div className={styles.topBarRight}>
        {state.roomCode && (
          <button className={styles.codeChip} onClick={copyUrl} title="Copy invite link">
            {urlCopied ? <IconCheck width={16} height={16} /> : <IconLink width={16} height={16} />}
            <span>{urlCopied ? 'Link copied!' : state.roomCode}</span>
          </button>
        )}
        {isDesktop && (
          <button
            className={`${styles.iconBtn} ${muted ? styles.iconBtnOff : ''}`}
            onClick={toggleMute}
            title={muted ? 'Unmute music' : 'Mute music'}
            aria-label={muted ? 'Unmute music' : 'Mute music'}
          >
            {muted ? <IconMusicOff width={18} height={18} /> : <IconMusic width={18} height={18} />}
          </button>
        )}
      </div>
    </header>
  );

  const banners = (
    <>
      {!state.connected && (
        <div className={`${styles.banner} ${styles.bannerWarn}`} role="status">
          <span className={styles.bannerDot} /> Connection lost — reconnecting…
        </div>
      )}
      {state.me?.isPending && (
        <div className={`${styles.banner} ${styles.bannerInfo}`}>
          🍿 Grab a seat — you’re watching this round and join as a player next round
        </div>
      )}
    </>
  );

  // One element tree for both layouts: the same components sit at the same
  // positions and only classNames change. If desktop and mobile were separate
  // trees, crossing the breakpoint (resizing, rotating a tablet) would remount
  // the stage and replay its entrance effects (winner fanfare, confetti, the
  // results reveal) and drop chat drafts.
  //   Desktop: 3 columns (players | stage | chat)
  //   Mobile:  one tab pane visible at a time, bottom nav
  const pane = (tab, full = false) =>
    activeTab === tab ? (full ? styles.tabPaneFull : styles.tabPane) : styles.tabPaneHidden;

  return (
    <div className={`${isDesktop ? styles.desktopWrapper : styles.mobileLayout} ${keyboardOpen ? styles.keyboardOpen : ''}`}>
      {topBar}
      {banners}
      <div className={isDesktop ? styles.desktopLayout : styles.tabContent}>
        <aside className={isDesktop ? styles.sidePanel : pane('players')}>
          <div className={isDesktop ? undefined : styles.playersTabInner}><PlayerList /></div>
        </aside>
        <main className={isDesktop ? styles.main : pane('game')}>
          <div className={styles.stage}>{children}</div>
          {isDesktop && (
            <div className={styles.reactionDock}>
              <ReactionBar />
            </div>
          )}
        </main>
        <aside className={isDesktop ? `${styles.sidePanel} ${styles.chatPanel}` : pane('chat', true)}>
          <ChatPanel />
        </aside>
      </div>

      {!isDesktop && trayOpen && (
        <div className={styles.mobileTray}>
          <ReactionBar compact />
        </div>
      )}

      {!isDesktop && (
        <nav className={styles.bottomNav}>
          <button
            className={`${styles.navBtn} ${activeTab === 'game' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('game')}
          >
            <IconStage />
            <span className={styles.navLabel}>Stage</span>
          </button>
          <button
            className={`${styles.navBtn} ${activeTab === 'players' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('players')}
          >
            <IconPeople />
            <span className={styles.navLabel}>Players</span>
            <span className={`${styles.badge} ${styles.badgeSoft}`}>{playerCount}</span>
          </button>
          <button
            className={`${styles.navBtn} ${activeTab === 'chat' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <IconChat />
            <span className={styles.navLabel}>Chat</span>
            {unreadCount > 0 && (
              <span className={styles.badge}>{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </button>
          <button
            className={`${styles.navBtn} ${trayOpen ? styles.navBtnActive : ''}`}
            onClick={() => setTrayOpen(o => !o)}
            aria-expanded={trayOpen}
          >
            <IconSmile />
            <span className={styles.navLabel}>React</span>
          </button>
          <button
            className={`${styles.navBtn} ${muted ? styles.navBtnOff : ''}`}
            onClick={toggleMute}
            aria-label={muted ? 'Unmute music' : 'Mute music'}
          >
            {muted ? <IconMusicOff /> : <IconMusic />}
            <span className={styles.navLabel}>{muted ? 'Muted' : 'Music'}</span>
          </button>
        </nav>
      )}
      <ReactionLayer />
    </div>
  );
}
