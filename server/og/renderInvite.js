// Child-process entry point: render one room-invite card and write the JPEG
// to stdout. Spawned by ogImage.js so the rasterizer's memory is released when
// this process exits instead of piling up in the game server.
//
//   node renderInvite.js K7QD > card.jpg

import { inviteSvg, renderJpeg, OG_WIDTH } from './cardArt.js';

const code = String(process.argv[2] ?? '').toUpperCase();
if (!/^[A-Z2-9]{4}$/.test(code)) {
  process.stderr.write(`renderInvite: bad room code "${code}"\n`);
  process.exit(2);
}

process.stdout.write(Buffer.from(renderJpeg(inviteSvg(code), OG_WIDTH)));
