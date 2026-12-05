import { useState, useEffect, useRef, useCallback } from 'react';
import ChatPanel from '../chat/ChatPanel.jsx';
import PlayerList from '../lobby/PlayerList.jsx';
import { useGame } from '../../context/GameContext.jsx';
import styles from './GameLayout.module.css';

// 3 columns only when the middle (game) column keeps >= ~540px
// beside the two 280px side panels; below this, use the tabbed layout.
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

export default function GameLayout({ children, muted, toggleMute }) {
  const { state } = useGame();
  const isDesktop = useIsDesktop();
  const [activeTab, setActiveTab] = useState('game');
  const [unreadCount, setUnreadCount] = useState(0);
  const prevMsgCount = useRef(state.chatMessages.length);
  const prevPhase = useRef(state.phase);

  // Reset to game tab on every phase change
  useEffect(() => {
    if (state.phase !== prevPhase.current) {
      prevPhase.current = state.phase;
      setActiveTab('game');
    }
  }, [state.phase]);

  // Increment unread badge only for player (non-system) messages when chat isn't active
  useEffect(() => {
    const newCount = state.chatMessages.length;
    if (newCount > prevMsgCount.current && activeTab !== 'chat') {
      const newMessages = state.chatMessages.slice(prevMsgCount.current);
      const playerMessages = newMessages.filter(m => !m.isSystem).length;
      if (playerMessages > 0) setUnreadCount(c => c + playerMessages);
    }
    prevMsgCount.current = newCount;
  }, [state.chatMessages.length, activeTab]);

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

  const topBar = (isDesktop) => (
    <div className={styles.topBar}>
      <span className={styles.topBarBrand}>
        <span className={styles.topBarAcro}>ACRO</span><span className={styles.topBarParty}>PARTY</span>
      </span>
      {state.roomCode && (
        <button className={styles.topBarCopy} onClick={copyUrl} title="Copy join link">
          {urlCopied ? 'Copied!' : `acroparty.com/${state.roomCode}`}
        </button>
      )}
      {isDesktop && (
        <button
          className={`${styles.topBarMute}${muted ? ` ${styles.topBarMuteMuted}` : ''}`}
          onClick={toggleMute}
          title={muted ? 'Unmute music' : 'Mute music'}
        >
          ♫
        </button>
      )}
    </div>
  );

  const pendingBanner = state.me?.isPending && (
    <div className={styles.pendingBanner}>
      Watching this round — you'll join as a player next round
    </div>
  );

  const connectionBanner = !state.connected && (
    <div className={styles.connectionBanner} role="status">
      Connection lost — reconnecting…
    </div>
  );

  // Desktop: always show 3-column layout (sidebar | main | chat)
  if (isDesktop) {
    return (
      <div className={styles.desktopWrapper}>
        {topBar(true)}
        {connectionBanner}
        {pendingBanner}
        <div className={styles.desktopLayout}>
          <div className={styles.sidebar}><PlayerList /></div>
          <div className={styles.main}>{children}</div>
          <div className={styles.desktopChat}><ChatPanel /></div>
        </div>
      </div>
    );
  }

  // Mobile: tab-based layout with bottom nav (all phases, including lobby)
  return (
    <div className={styles.mobileLayout}>
      {topBar(false)}
      {connectionBanner}
      {pendingBanner}
      <div className={styles.tabContent}>
        <div className={activeTab === 'game' ? styles.tabPane : styles.tabPaneHidden}>
          {children}
        </div>
        <div className={activeTab === 'players' ? styles.tabPane : styles.tabPaneHidden}>
          <div className={styles.playersTabInner}><PlayerList /></div>
        </div>
        <div className={activeTab === 'chat' ? styles.tabPaneFull : styles.tabPaneHidden}>
          <ChatPanel />
        </div>
      </div>

      <nav className={styles.bottomNav}>
        <button
          className={`${styles.navBtn} ${activeTab === 'game' ? styles.navBtnActive : ''}`}
          onClick={() => setActiveTab('game')}
        >
          <span className={styles.navLabel}>Game</span>
        </button>
        <button
          className={`${styles.navBtn} ${activeTab === 'players' ? styles.navBtnActive : ''}`}
          onClick={() => setActiveTab('players')}
        >
          <span className={styles.navLabel}>Players ({state.players.length})</span>
        </button>
        <button
          className={`${styles.navBtn} ${activeTab === 'chat' ? styles.navBtnActive : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          <span className={styles.navLabel}>Chat</span>
          {unreadCount > 0 && (
            <span className={styles.badge}>{unreadCount > 9 ? '9+' : unreadCount}</span>
          )}
        </button>
        <button
          className={`${styles.navBtn} ${styles.navBtnMusic}${muted ? ` ${styles.navBtnMuted}` : ''}`}
          onClick={toggleMute}
          title={muted ? 'Unmute music' : 'Mute music'}
        >
          <span className={styles.navLabel}>♫</span>
        </button>
      </nav>
    </div>
  );
}
