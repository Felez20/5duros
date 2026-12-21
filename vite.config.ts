import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Rutas relativas: funciona en GitHub Pages (/5duros/) y en local
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    rollupOptions: {
      input: { app: 'index.html', pruebas: 'pruebas.html' },
    },
  },
});
