import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,        // listen on all addresses so you can use http://localhost:5173 or your machine IP
    port: 5173,
    strictPort: false, // try next port if 5173 is in use
    proxy: {
      // Avoid CORS + localhost issues by proxying API requests through the dev server
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
