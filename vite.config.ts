import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the build works under any GitHub Pages sub-path (/opener-forge/, /opener-forge/preview/x/).
export default defineConfig({
  base: './',
  plugins: [react()],
});
