import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The FHE SDK resolves its WASM relative to its own modules, so keep it out of prebundling.
  optimizeDeps: { exclude: ['@fhevm/sdk'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
})
