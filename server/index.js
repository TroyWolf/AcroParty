import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { join, dirname } from 'path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { setIo } from './game/GameEngine.js';
import { registerSocketHandlers } from './socket/index.js';
import RoomManager from './game/RoomManager.js';
import adminRouter from './routes/admin.js';
import { ogRouter, injectMeta, pageKind } from './og/linkPreview.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT ?? 3001;
const isDev = process.env.NODE_ENV !== 'production';

const app = express();
// Behind nginx on the same box: honor X-Forwarded-Proto/Host from loopback only
app.set('trust proxy', 'loopback');
const httpServer = createServer(app);

const io = new Server(httpServer, {
  // In dev, Vite runs separately on :5173; in production same origin so no CORS needed
  ...(isDev && {
    cors: {
      origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
      methods: ['GET', 'POST'],
    },
  }),
});

setIo(io);
RoomManager.setIo(io);
registerSocketHandlers(io);

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/admin', adminRouter);
// Link-preview images (Open Graph cards)
app.use(ogRouter);

// Serve built client in production
if (!isDev) {
  const clientDist = join(__dirname, '../client/dist');
  const indexHtml = readFileSync(join(clientDist, 'index.html'), 'utf8');
  const howToPlay = join(clientDist, 'how-to-play.html');
  // Static content page at a clean URL (the .html address redirects to it)
  app.get('/how-to-play.html', (_req, res) => res.redirect(301, '/how-to-play'));
  app.get('/how-to-play', (_req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(howToPlay);
  });
  app.use(express.static(clientDist, { index: false }));
  // Every page gets link-preview meta tags; room links (/K7QD) get an invite card.
  // Only / is indexable: rooms and admin are noindex, anything else is a 404.
  app.get('*', (req, res) => {
    const kind = pageKind(req.path);
    res.set('Cache-Control', 'no-cache');
    if (kind !== 'home') res.set('X-Robots-Tag', 'noindex');
    if (kind === 'unknown') res.status(404);
    res.type('html').send(injectMeta(indexHtml, req));
  });
}

httpServer.listen(PORT, () => {
  console.log(`AcroParty server running on http://localhost:${PORT}`);
});
