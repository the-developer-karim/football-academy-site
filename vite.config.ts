import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the build works under a sub-path (GitHub Pages) and on Vercel.
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'docs', emptyOutDir: true } });
