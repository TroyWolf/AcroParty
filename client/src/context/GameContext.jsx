import { createContext, useContext, useReducer, useEffect, useRef } from 'react';
import { gameReducer, initialState } from '../reducers/gameReducer.js';
import socket from '../socket/socketClient.js';
import { EVENTS } from '../socket/events.js';
import { loadRoomSession, saveRoomSession, clearRoomSession } from '../socket/roomSession.js';

const GameContext = createContext(null);

export function GameProvider({ children }) {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // What we need to rejoin our room after the socket reconnects. Seeded from
  // sessionStorage so a page refresh rejoins on the first connect.
  const rejoinInfoRef = useRef(loadRoomSession());
  const rejoiningRef = useRef(false);

  // Remember the room while we're in one. Cleared explicitly on kick or a
  // failed rejoin — not here, since roomCode is also null on first render.
  useEffect(() => {
    if (!state.roomCode || !state.me) return;
    const info = { code: state.roomCode, nickname: state.me.nickname, asSpectator: !!state.me.isSpectator };
    rejoinInfoRef.current = info;
    saveRoomSession(info);
  }, [state.roomCode, state.me]);

  // Keep the room code in the address bar so the link is shareable and a
  // refresh lands on the right room even if the saved session is gone.
  // Only reset to "/" when leaving a room, so a shared /CODE link survives first load.
  const prevRoomCodeRef = useRef(null);
  useEffect(() => {
    const prev = prevRoomCodeRef.current;
    prevRoomCodeRef.current = state.roomCode;
    const target = state.roomCode ? `/${state.roomCode}` : prev ? '/' : null;
    if (target && window.location.pathname !== target) {
      window.history.replaceState(null, '', target);
    }
  }, [state.roomCode]);

  function forgetRoom() {
    rejoinInfoRef.current = null;
    clearRoomSession();
  }

  useEffect(() => {
    socket.connect();

    const on = (event, handler) => socket.on(event, handler);

    on('connect', () => {
      dispatch({ type: 'CONNECTED' });
      // Reconnected while in a room — the new socket has a new id and isn't in
      // the room channel, so ask the server to put us back.
      if (rejoinInfoRef.current) {
        rejoiningRef.current = true;
        socket.emit(EVENTS.ROOM_JOIN, rejoinInfoRef.current);
      }
    });
    on('disconnect', () => dispatch({ type: 'DISCONNECTED' }));

    on(EVENTS.ROOM_CREATED, payload =>
      dispatch({ type: 'ROOM_CREATED', payload }));

    on(EVENTS.ROOM_JOINED, payload => {
      rejoiningRef.current = false;
      dispatch({ type: 'ROOM_JOINED', payload });
    });

    on(EVENTS.ROOM_ERROR, payload => {
      if (rejoiningRef.current) {
        rejoiningRef.current = false;
        forgetRoom();
        dispatch({ type: 'REJOIN_FAILED' });
      } else {
        dispatch({ type: 'ROOM_ERROR', payload });
      }
    });

    on(EVENTS.ROOM_PLAYER_JOINED, payload => {
      dispatch({ type: 'PLAYER_JOINED', payload });
      const sfx = new Audio('/sounds/player-join.mp3');
      sfx.volume = 1.0;
      sfx.play().catch(() => {});
    });

    on(EVENTS.ROOM_PLAYER_LEFT, payload =>
      dispatch({ type: 'PLAYER_LEFT', payload }));

    on(EVENTS.ROOM_PLAYER_UPDATED, payload =>
      dispatch({ type: 'PLAYER_UPDATED', payload }));

    on(EVENTS.ROOM_HOST_CHANGED, payload =>
      dispatch({ type: 'HOST_CHANGED', payload }));

    on(EVENTS.ROOM_KICKED, () => {
      forgetRoom();
      dispatch({ type: 'KICKED' });
    });

    on(EVENTS.ROOM_CONFIG_UPDATED, payload =>
      dispatch({ type: 'CONFIG_UPDATED', payload }));

    on(EVENTS.ROOM_SPECTATORS_UPDATED, payload =>
      dispatch({ type: 'SPECTATORS_UPDATED', payload }));

    on(EVENTS.ROOM_PENDING_UPDATED, payload =>
      dispatch({ type: 'PENDING_UPDATED', payload }));

    on(EVENTS.GAME_PHASE_CHANGE, payload =>
      dispatch({ type: 'PHASE_CHANGE', payload }));

    on(EVENTS.GAME_SUBMISSION_ACK, () =>
      dispatch({ type: 'SUBMISSION_ACK' }));

    on(EVENTS.GAME_SUBMISSION_COUNT, payload =>
      dispatch({ type: 'SUBMISSION_COUNT', payload }));

    on(EVENTS.GAME_SUBMISSION_TIME_UP, () =>
      dispatch({ type: 'SUBMISSION_TIME_UP' }));

    on(EVENTS.GAME_VOTE_ACK, () =>
      dispatch({ type: 'VOTE_ACK' }));

    on(EVENTS.GAME_VOTE_COUNT, payload =>
      dispatch({ type: 'VOTE_COUNT', payload }));

    // Reactions are transient — fan them out to whoever is listening
    // (ReactionLayer) rather than storing them in the reducer.
    on(EVENTS.GAME_REACTION, payload => {
      window.dispatchEvent(new CustomEvent('acroparty:reaction', { detail: payload }));
    });

    on(EVENTS.CHAT_MESSAGE_IN, payload =>
      dispatch({ type: 'CHAT_MESSAGE', payload }));

    // Backgrounded/sleeping tabs can sit in a long reconnect backoff. When the
    // tab becomes visible again, retry immediately.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !socket.connected) {
        socket.disconnect();
        socket.connect();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
