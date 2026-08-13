import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/zero-wait-des-viewer/' : '/',
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    setupFiles: './src/test/setup.js',
    exclude: ['tests/browser/**', 'node_modules/**', 'dist/**']
  }
}));
