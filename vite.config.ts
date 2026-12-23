import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// refs/ is served by the dev server only (project root). It is never copied into dist/.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
