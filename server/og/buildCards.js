// Pre-renders the static images so the game server never rasterizes them:
//   server/og/og.jpg                    generic link-preview card
//   client/public/apple-touch-icon.png  home-screen icon
//
// Run after changing the card art:  npm run og --workspace=server

import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { genericSvg, iconSvg, renderJpeg, renderPng, OG_WIDTH } from './cardArt.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const outputs = [
  [join(__dirname, 'og.jpg'), () => renderJpeg(genericSvg(), OG_WIDTH)],
  [join(__dirname, '../../client/public/apple-touch-icon.png'), () => renderPng(iconSvg(180), 180)],
];

for (const [path, render] of outputs) {
  const bytes = Buffer.from(render());
  writeFileSync(path, bytes);
  console.log(`wrote ${path} (${Math.round(bytes.length / 1024)} KB)`);
}
