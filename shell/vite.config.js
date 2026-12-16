// يبني الواجهة الخارجية كملف واحد يعمل كسكربت عادي (IIFE) بجانب index.html:
// assets/masar-shell.js و assets/masar-shell.css. يعمل من GitHub Pages ومن الملف مباشرة (file://) في الاختبارات.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: resolve(__dirname, '../assets'),
    emptyOutDir: false,
    cssCodeSplit: false,
    target: 'es2020',
    lib: {
      entry: resolve(__dirname, 'src/main.jsx'),
      name: 'MasarShell',
      formats: ['iife'],
      fileName: () => 'masar-shell.js',
      cssFileName: 'masar-shell',
    },
  },
});
