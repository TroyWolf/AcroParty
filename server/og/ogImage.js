// Renders the link-preview cards (Open Graph images) shown when an AcroParty
// link is pasted into iMessage, Discord, Slack, WhatsApp, X, etc.
//
// Cards are drawn as SVG in the "Midnight Marquee" style, rasterized with
// resvg (most link scrapers refuse SVG), and encoded as JPEG: the smooth
// gradients make PNGs ~400 KB, past WhatsApp's ~300 KB preview limit.
// Results are cached in memory.

import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FONT = join(__dirname, '../assets/fonts/Bungee-Regular.ttf');

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const C = {
  stage0: '#24124d',
  stage1: '#140a2e',
  stage2: '#0b0520',
  gold: '#ffc83d',
  goldDeep: '#c98a00',
  pink: '#ff3d8b',
  cyan: '#3de0ff',
  mint: '#4dffb0',
  violet: '#9b6bff',
  ink: '#1a0d3a',
};

const esc = s => String(s).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]
));

// Deterministic pseudo-random so a card always renders identically.
function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function stars(seed) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < 70; i++) {
    const cx = (r() * OG_WIDTH).toFixed(1);
    const cy = (r() * OG_HEIGHT).toFixed(1);
    const rad = (r() * 1.6 + 0.5).toFixed(2);
    const op = (r() * 0.5 + 0.2).toFixed(2);
    out += `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="#fff" opacity="${op}"/>`;
  }
  return out;
}

// Chasing-bulb marquee border around the whole card.
function bulbs() {
  const inset = 26;
  const gap = 38;
  const w = OG_WIDTH - inset * 2;
  const h = OG_HEIGHT - inset * 2;
  const pts = [];
  const nx = Math.round(w / gap);
  const ny = Math.round(h / gap);
  for (let i = 0; i < nx; i++) pts.push([inset + (i * w) / nx, inset]);
  for (let i = 0; i < ny; i++) pts.push([inset + w, inset + (i * h) / ny]);
  for (let i = 0; i < nx; i++) pts.push([inset + w - (i * w) / nx, inset + h]);
  for (let i = 0; i < ny; i++) pts.push([inset, inset + h - (i * h) / ny]);
  return pts.map(([x, y], i) => {
    const lit = i % 3 !== 0;
    return lit
      ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${C.gold}" opacity="0.35" filter="url(#bulbGlow)"/>`
        + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="#fff6d6"/>`
      : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${C.goldDeep}" opacity="0.55"/>`;
  }).join('');
}

// One chunky 3D letter tile. (x, y) is the top-left of the tile face.
function tile(ch, x, y, size, { face = 'gold', tilt = 0 } = {}) {
  const r = size * 0.16;
  const depth = size * 0.1;
  const fs = size * 0.62;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const fill = face === 'gold' ? 'url(#tileGold)' : 'url(#tileCream)';
  const edge = face === 'gold' ? '#a86e00' : '#b9a98a';
  return `
  <g transform="rotate(${tilt} ${cx} ${cy})">
    <rect x="${x + size * 0.04}" y="${y + depth + size * 0.08}" width="${size}" height="${size}" rx="${r}" fill="#000" opacity="0.35" filter="url(#soft)"/>
    <rect x="${x}" y="${y + depth}" width="${size}" height="${size}" rx="${r}" fill="${edge}"/>
    <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}" fill="${fill}"/>
    <rect x="${x + size * 0.07}" y="${y + size * 0.06}" width="${size * 0.86}" height="${size * 0.22}" rx="${r * 0.7}" fill="#fff" opacity="0.22"/>
    <text x="${cx}" y="${cy + fs * 0.36}" font-family="Bungee" font-size="${fs}" fill="${C.ink}" text-anchor="middle">${esc(ch)}</text>
  </g>`;
}

function tileRow(text, centerX, y, size, gap, opts = {}) {
  const chars = [...text];
  const total = chars.length * size + (chars.length - 1) * gap;
  const startX = centerX - total / 2;
  const tilts = opts.tilts ?? [];
  return chars.map((ch, i) =>
    tile(ch, startX + i * (size + gap), y, size, { ...opts, tilt: tilts[i % tilts.length] ?? 0 })
  ).join('');
}

function defs() {
  return `
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%">
      <stop offset="0" stop-color="${C.stage0}"/>
      <stop offset="0.6" stop-color="${C.stage1}"/>
      <stop offset="1" stop-color="${C.stage2}"/>
    </radialGradient>
    <radialGradient id="spotPink" cx="12%" cy="100%" r="55%">
      <stop offset="0" stop-color="${C.pink}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${C.pink}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="spotCyan" cx="90%" cy="0%" r="55%">
      <stop offset="0" stop-color="${C.cyan}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${C.cyan}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tileGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe08a"/>
      <stop offset="1" stop-color="${C.gold}"/>
    </linearGradient>
    <linearGradient id="tileCream" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fffaf0"/>
      <stop offset="1" stop-color="#efe3c8"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="bulbGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="neon" x="-20%" y="-50%" width="140%" height="200%">
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`;
}

function frame(seed, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  ${defs()}
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#spotPink)"/>
  <rect width="100%" height="100%" fill="url(#spotCyan)"/>
  ${stars(seed)}
  <rect x="26" y="26" width="${OG_WIDTH - 52}" height="${OG_HEIGHT - 52}" rx="22" fill="none" stroke="${C.gold}" stroke-opacity="0.25" stroke-width="2"/>
  ${bulbs()}
  ${body}
</svg>`;
}

function neonText(text, x, y, size, color, extra = '') {
  return `<text x="${x}" y="${y}" font-family="Bungee" font-size="${size}" fill="${color}" text-anchor="middle" filter="url(#neon)" ${extra}>${esc(text)}</text>`;
}

/** Generic card: the ACRO / PARTY tile wordmark. */
export function genericSvg() {
  const cx = OG_WIDTH / 2;
  const body = `
    ${tileRow('ACRO', cx, 92, 150, 22, { tilts: [-4, 2, -2, 4] })}
    ${neonText('PARTY', cx, 382, 128, C.pink, 'letter-spacing="10"')}
    ${neonText('MAKE IT UP · VOTE IT UP · WIN THE NIGHT', cx, 470, 34, C.cyan, 'letter-spacing="2"')}
    <text x="${cx}" y="540" font-family="Bungee" font-size="26" fill="#fff" fill-opacity="0.7" text-anchor="middle" letter-spacing="3">THE LATE-NIGHT ACRONYM PARTY GAME</text>`;
  return frame(7, body);
}

/** Room invite card: "YOU'RE INVITED" + the room code as big gold tiles. */
export function inviteSvg(code) {
  const cx = OG_WIDTH / 2;
  const seed = [...code].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  const body = `
    ${neonText('YOU ARE INVITED TO', cx, 122, 38, C.cyan, 'letter-spacing="2"')}
    ${neonText('ACROPARTY', cx, 206, 72, C.pink, 'letter-spacing="6"')}
    ${tileRow(code, cx, 262, 158, 26, { tilts: [-3, 2, -2, 3] })}
    <text x="${cx}" y="530" font-family="Bungee" font-size="34" fill="${C.gold}" text-anchor="middle" letter-spacing="3">TAP TO JOIN THE GAME</text>`;
  return frame(seed, body);
}

/** Square app icon (apple-touch-icon etc.). */
export function iconSvg(size = 180) {
  const t = size * 0.62;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${defs()}
  <rect width="100%" height="100%" fill="url(#bg)"/>
  ${tile('A', (size - t) / 2, (size - t) / 2 - size * 0.04, t, { tilt: -6 })}
</svg>`;
}

function rasterize(svg, width) {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: 'Bungee' },
  }).render();
}

// Used to produce client/public/apple-touch-icon.png from iconSvg().
export function renderPng(svg, width) {
  return rasterize(svg, width).asPng();
}

export function renderJpeg(svg, width, quality = 90) {
  const img = rasterize(svg, width);
  return jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, quality).data;
}

// Small in-memory cache: link scrapers often fetch the same image repeatedly.
const cache = new Map();
const CACHE_MAX = 200;

function cached(key, make) {
  if (cache.has(key)) return cache.get(key);
  const img = make();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, img);
  return img;
}

export function genericCard() {
  return cached('generic', () => renderJpeg(genericSvg(), OG_WIDTH));
}

export function inviteCard(code) {
  return cached(`invite:${code}`, () => renderJpeg(inviteSvg(code), OG_WIDTH));
}
