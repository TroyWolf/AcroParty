// Remembers which room this tab is in so a page refresh can rejoin it.
// sessionStorage is per tab, matching the per-tab player token in socketClient.js.
const KEY = 'acroparty_room';

/** @returns {{ code: string, nickname: string, asSpectator: boolean } | null} */
export function loadRoomSession() {
  try {
    const info = JSON.parse(sessionStorage.getItem(KEY));
    return info?.code && info?.nickname ? info : null;
  } catch {
    return null;
  }
}

export function saveRoomSession(info) {
  try { sessionStorage.setItem(KEY, JSON.stringify(info)); } catch { /* storage unavailable */ }
}

export function clearRoomSession() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
