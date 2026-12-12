// Deterministic per-player colour so the same nickname always gets the same
// hue — in the seats, avatars, chat, results and reactions.
const PALETTE = [
  { bg: '#ff3d8b', ink: '#fff' },   // pink
  { bg: '#3de0ff', ink: '#06283a' }, // cyan
  { bg: '#ffc83d', ink: '#3a1d00' }, // gold
  { bg: '#4dffb0', ink: '#053a24' }, // mint
  { bg: '#a77bff', ink: '#fff' },   // violet
  { bg: '#ff8a3d', ink: '#3a1500' }, // tangerine
  { bg: '#ff5a4d', ink: '#fff' },   // coral
  { bg: '#7dd3fc', ink: '#062a3a' }, // sky
];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Colours are hashed from the nickname, but within a room we resolve clashes so
// everyone on stage looks distinct. The roster is in server join order, which
// every client shares, so all clients agree on the assignment.
let assigned = new Map();
let rosterKey = '';

export function setRoster(nicknames) {
  const key = nicknames.join('\u0000');
  if (key === rosterKey) return;
  rosterKey = key;
  const next = new Map();
  const used = new Set();
  for (const nick of nicknames) {
    const k = nick.toLowerCase();
    let idx = hash(k) % PALETTE.length;
    for (let tries = 0; tries < PALETTE.length && used.has(idx); tries++) {
      idx = (idx + 1) % PALETTE.length;
    }
    used.add(idx);
    next.set(k, idx);
  }
  assigned = next;
}

export function playerColor(nickname = '') {
  const k = nickname.toLowerCase();
  const idx = assigned.has(k) ? assigned.get(k) : hash(k) % PALETTE.length;
  return PALETTE[idx];
}

export function initials(nickname = '') {
  const clean = nickname.trim();
  if (!clean) return '?';
  const parts = clean.split(/[\s_\-.]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}
