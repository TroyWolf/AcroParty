import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
