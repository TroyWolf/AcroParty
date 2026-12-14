// Serves the link-preview cards without rasterizing anything in this process.
//
// Rendering (resvg + jpeg-js) bloats RSS by 50+ MB per card and never gives it
// back, which got the server killed by pm2's memory limit, taking every room
// with it. So:
//   - the generic card is pre-rendered to og.jpg (see buildCards.js)
//   - invite cards are rendered one at a time in a short-lived child process
//     (renderInvite.js); the child's memory is freed when it exits
// Finished invite JPEGs (~100 KB each) are kept in a small in-memory cache.

import { execFile } from 'child_process';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RENDER_SCRIPT = join(__dirname, 'renderInvite.js');

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const GENERIC = readFileSync(join(__dirname, 'og.jpg'));

const CACHE_MAX = 30;
const RENDER_TIMEOUT_MS = 10_000;

const cache = new Map();     // code → Buffer (insertion order = age)
const inFlight = new Map();  // code → Promise<Buffer>
let queue = Promise.resolve(); // one render child at a time

export function genericCard() {
  return GENERIC;
}

function renderInChild(code) {
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      [RENDER_SCRIPT, code],
      { encoding: 'buffer', maxBuffer: 2 * 1024 * 1024, timeout: RENDER_TIMEOUT_MS },
      (err, stdout) => {
        if (err) return reject(err);
        if (!stdout?.length) return reject(new Error('empty render output'));
        resolve(stdout);
      },
    );
  });
}

/** JPEG for a room invite. Falls back to the generic card if rendering fails. */
export function inviteCard(code) {
  if (cache.has(code)) return Promise.resolve(cache.get(code));
  if (inFlight.has(code)) return inFlight.get(code);

  const job = queue.then(() => renderInChild(code));
  queue = job.catch(() => {}); // keep the queue going after a failure

  const p = job
    .then(jpg => {
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
      cache.set(code, jpg);
      return jpg;
    })
    .catch(err => {
      console.error(`[og] invite card render failed for ${code}: ${err.message}`);
      return GENERIC;
    })
    .finally(() => inFlight.delete(code));

  inFlight.set(code, p);
  return p;
}
