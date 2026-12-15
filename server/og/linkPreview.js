// Link previews ("unfurls"): Open Graph / Twitter Card meta tags plus the
// generated preview images. A room invite link (/K7QD) gets its own title and
// a card showing that room's code; every other page gets the generic card.

import { Router } from 'express';
import roomManager from '../game/RoomManager.js';
import { genericCard, inviteCard, OG_WIDTH, OG_HEIGHT } from './ogImage.js';

const CODE_RE = /^[A-Z2-9]{4}$/;
const OG_BLOCK_RE = /<!-- og:start -->[\s\S]*?<!-- og:end -->/;

const esc = s => String(s).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
));

function findRoom(rawCode) {
  const code = String(rawCode ?? '').toUpperCase();
  return CODE_RE.test(code) ? roomManager.getRoom(code) : null;
}

// Absolute origin for og:url / og:image (scrapers need absolute URLs).
// PUBLIC_URL wins; otherwise use the request (behind nginx via X-Forwarded-*).
function originOf(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '');
  const host = req.get('x-forwarded-host')?.split(',')[0].trim() || req.get('host');
  return `${req.protocol}://${host}`;
}

/**
 * How search engines should treat a SPA path:
 *   'home'    → index it (canonical /)
 *   'room'    → a room invite link (/K7QD): temporary, so noindex
 *   'admin'   → noindex
 *   'unknown' → anything else: 404 + noindex (no soft-404s)
 */
export function pageKind(path) {
  if (path === '/') return 'home';
  if (path.toLowerCase() === '/admin') return 'admin';
  if (CODE_RE.test(path.slice(1).toUpperCase())) return 'room';
  return 'unknown';
}

export function metaFor(req) {
  const origin = originOf(req);
  const kind = pageKind(req.path);
  const room = kind === 'room' ? findRoom(req.path.slice(1)) : null;

  let title = 'AcroParty — the acronym party game';
  let description = 'Get random letters, make up what they stand for, vote for the funniest answer, and win the night. Free, no download, play with friends on your phone.';
  let url = `${origin}/`;
  let image = `${origin}/og.jpg`;
  let alt = 'AcroParty — letter tiles spelling ACRO with a neon PARTY sign';

  if (room) {
    title = 'You are invited to AcroParty! 🎉';
    description = `Room ${room.code} is open. Tap to jump in — make up what the letters stand for, vote for the funniest, win the night.`;
    url = `${origin}/${room.code}`;
    image = `${origin}/og/${room.code}.jpg`;
    alt = `AcroParty invite — room code ${room.code} on gold letter tiles`;
  }

  const seo = kind === 'home'
    ? `<link rel="canonical" href="${esc(`${origin}/`)}" />`
    : '<meta name="robots" content="noindex" />';

  return `<!-- og:start -->
    ${seo}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="AcroParty" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(image)}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="${OG_WIDTH}" />
    <meta property="og:image:height" content="${OG_HEIGHT}" />
    <meta property="og:image:alt" content="${esc(alt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(image)}" />
    <meta name="twitter:image:alt" content="${esc(alt)}" />
    <!-- og:end -->`;
}

/** Swap the static og block in index.html for request-specific tags. */
export function injectMeta(html, req) {
  return html.replace(OG_BLOCK_RE, metaFor(req));
}

function sendCard(res, jpg, maxAge) {
  res.set('Content-Type', 'image/jpeg');
  res.set('Cache-Control', `public, max-age=${maxAge}`);
  res.send(Buffer.from(jpg));
}

export const ogRouter = Router();

ogRouter.get('/og.jpg', (_req, res) => {
  sendCard(res, genericCard(), 86400);
});

ogRouter.get('/og/:code.jpg', async (req, res) => {
  const room = findRoom(req.params.code);
  // Room gone (or never existed): fall back to the generic card.
  if (!room) return sendCard(res, genericCard(), 600);
  const jpg = await inviteCard(room.code);
  sendCard(res, jpg, jpg === genericCard() ? 600 : 3600);
});
