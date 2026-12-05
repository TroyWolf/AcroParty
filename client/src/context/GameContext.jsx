import { createContext, useContext, useReducer, useEffect, useRef } from 'react';
import { gameReducer, initialState } from '../reducers/gameReducer.js';
import socket from '../socket/socketClient.js';
import { EVENTS } from '../socket/events.js';

const GameContext = createContext(null);

export function GameProvider({ children }) {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // What we need to rejoin our room after the socket reconnects
  const rejoinInfoRef = useRef(null);
  const rejoiningRef = useRef(false);

  useEffect(() => {
    rejoinInfoRef.current = state.roomCode && state.me
      ? { code: state.roomCode, nickname: state.me.nickname, asSpectator: !!state.me.isSpectator }
      : null;
  }, [state.roomCode, state.me]);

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

    on(EVENTS.ROOM_KICKED, () =>
      dispatch({ type: 'KICKED' }));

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
