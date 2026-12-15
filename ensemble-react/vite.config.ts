import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  // The linked package serves its WOFF2 assets from outside this showcase.
  // Preserve workspace access and keep Vite filesystem restrictions enabled.
  server: {
    host: 'localhost', // Local development only; do not expose unpatched dev servers.
    fs: {
      allow: [
        searchForWorkspaceRoot(fileURLToPath(new URL('.', import.meta.url))),
        fileURLToPath(new URL('../ensemble-ui/dist/ensemble-ui/fonts/', import.meta.url)),
      ],
    },
  },

  resolve: {
    dedupe: [
      'react',
      'react-dom',
    ],
  },
})