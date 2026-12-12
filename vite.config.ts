import { defineConfig, searchForWorkspaceRoot } from 'vite';

const here = (p: string) => decodeURIComponent(new URL(p, import.meta.url).pathname);

// base relativa: el mismo build sirve en GitHub Pages, en un dominio propio o dentro de Capacitor.
export default defineConfig({
  base: './',
  server: {
    fs: {
      // En una worktree (.claude/worktrees/<nombre>) las fuentes vienen del node_modules del repositorio principal,
      // fuera de la carpeta del proyecto: sin esto el servidor de desarrollo las rechaza (403) y se ve otra letra.
      allow: [searchForWorkspaceRoot(here('.')), here('../../../node_modules/@fontsource')],
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // three.js en su propio archivo: cambia muy poco, así que el navegador lo guarda entre versiones del juego
        // y se descarga en paralelo con el código del juego.
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
});
