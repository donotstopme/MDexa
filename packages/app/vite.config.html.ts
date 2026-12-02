import { defineConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { marca } from './vite.config';

/**
 * Compilación de «un solo archivo»: deja `dist-html/mdexa.html` con todo el JS y el CSS dentro, más
 * `mdexa-config.js` aparte para personalizar el nombre sin recompilar.
 */
export default defineConfig({
  plugins: [react(), marca(), viteSingleFile()],
  base: './',
  build: { outDir: 'dist-html', emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false },
} as UserConfig);
