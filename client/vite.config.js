import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In production the server maps /how-to-play to how-to-play.html; do the same in dev.
const howToPlayRoute = {
  name: 'how-to-play-route',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url === '/how-to-play' || req.url.startsWith('/how-to-play?')) {
        req.url = req.url.replace('/how-to-play', '/how-to-play.html');
      }
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), howToPlayRoute],
  server: {
    historyApiFallback: true,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
      '^/og(\.jpg|/)': {
        target: 'http://localhost:3001',
      },
      '/admin/': {
        target: 'http://localhost:3001',
      },
    },
  },
});
