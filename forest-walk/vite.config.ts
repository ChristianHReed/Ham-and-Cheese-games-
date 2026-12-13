import { defineConfig } from 'vite';
// Relative paths, so the built game runs from any folder (and as a single preview page).
export default defineConfig({ base: './', build: { target: 'es2020', chunkSizeWarningLimit: 2000 } });
