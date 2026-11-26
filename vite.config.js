import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { validatePublicEnvironment } from './scripts/validate-public-env.mjs';

export default defineConfig(({ mode, command }) => {
  validatePublicEnvironment(loadEnv(mode, process.cwd(), 'VITE_'), {
    requireConfigured: command === 'build' && (process.env.VERCEL === '1' || process.env.NETLIFY === 'true'),
  });
  return {
    plugins: [react()],
    build: { rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], supabase: ['@supabase/supabase-js'], maps: ['leaflet', 'react-leaflet'] } } } },
    test: { environment: 'node', include: ['tests/**/*.test.js'] },
  };
});
