import { io } from 'socket.io-client';

// Stable per-tab identity so the server can match a reconnecting socket
// (which gets a new socket.id) back to the same player. sessionStorage keeps
// it across reloads in the same tab while separate tabs stay separate players.
function getPlayerToken() {
  const KEY = 'acroparty_token';
  const fresh = () =>
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  try {
    let token = sessionStorage.getItem(KEY);
    if (!token) {
      token = fresh();
      sessionStorage.setItem(KEY, token);
    }
    return token;
  } catch {
    return fresh();
  }
}

const socket = io({ autoConnect: false, auth: { token: getPlayerToken() } });

export default socket;
