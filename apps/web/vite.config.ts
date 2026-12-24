import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'ROOT_');
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        // Keep the Host header as the browser sent it: the server refuses requests whose Origin doesn't match.
        '/api': { target: env.ROOT_API ?? 'http://localhost:8787', ws: true, changeOrigin: false },
      },
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      // Whole games take some seconds, and several times that while other files keep every core busy.
      testTimeout: 30_000,
    },
  };
});
