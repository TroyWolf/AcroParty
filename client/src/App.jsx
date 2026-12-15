import { useState } from 'react';
import { GameProvider, useGame } from './context/GameContext.jsx';
import HomePage from './pages/HomePage.jsx';
import RoomPage from './pages/RoomPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import IntroScreen from './components/IntroScreen.jsx';
import { useAudio } from './hooks/useAudio.js';
import { loadRoomSession } from './socket/roomSession.js';

const ADMIN_MODE = window.location.pathname.toLowerCase() === '/admin';

// Search-engine crawlers and automated audits skip the intro animation, so the
// snapshot they index is the home page (with its text), not a canvas.
const IS_CRAWLER = navigator.webdriver
  || /bot|crawl|spider|slurp|preview|lighthouse/i.test(navigator.userAgent);

function parseUrlCode() {
  const code = window.location.pathname.slice(1).toUpperCase();
  return /^[A-Z2-9]{4}$/.test(code) ? code : null;
}

function AppInner({ urlCode, muted, toggleMute }) {
  const { state } = useGame();
  if (!state.roomCode) return <HomePage urlCode={urlCode} muted={muted} toggleMute={toggleMute} />;
  return <RoomPage muted={muted} toggleMute={toggleMute} />;
}

function GameApp() {
  // Skip the intro when refreshing mid-room so we rejoin right away (a host
  // has a short grace period before host passes to someone else).
  const [showIntro, setShowIntro] = useState(() => !IS_CRAWLER && !loadRoomSession());
  const { muted, toggleMute } = useAudio('/sounds/Floating-in-Bliss.mp3');
  const urlCode = parseUrlCode();
  return (
    <>
      {showIntro
        ? <IntroScreen onDone={() => setShowIntro(false)} />
        : <GameProvider><AppInner urlCode={urlCode} muted={muted} toggleMute={toggleMute} /></GameProvider>}
    </>
  );
}

export default function App() {
  if (ADMIN_MODE) return <AdminPage />;
  return <GameApp />;
}
