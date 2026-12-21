import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ['recharts'],
          motion: ['framer-motion'],
          requests: ['axios', '@tanstack/react-query'],
          qr: ['qrcode'],
        },
      },
    },
  },
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: { '^/(api|r|docs)(/|$)': 'http://localhost:4000' } },
})
