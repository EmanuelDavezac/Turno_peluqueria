import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Sin VITE_BACKEND la app cae en modo demo (PIN 1234, datos falsos): en el deploy es mejor que el build falle.
if ((process.env.CF_PAGES || process.env.WORKERS_CI) && process.env.VITE_BACKEND !== 'supabase') {
  throw new Error('Cloudflare: falta la variable VITE_BACKEND=supabase');
}

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
