import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { readFileSync } from 'fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'))

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    assetsInlineLimit: 65536,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normId = id.replace(/\\/g, '/')
          if (normId.includes('node_modules/react') || normId.includes('node_modules/react-dom')) {
            return 'vendor-react'
          }
          if (normId.includes('node_modules/lottie-web')) {
            return 'vendor-lottie'
          }
          if (normId.includes('node_modules/lucide-react')) {
            return 'vendor-icons'
          }
          if (normId.includes('node_modules/motion') || normId.includes('node_modules/framer-motion')) {
            return 'vendor-motion'
          }
          if (normId.includes('node_modules/zod') || normId.includes('node_modules/qrcode')) {
            return 'vendor-utils'
          }
          if (normId.includes('/src/i18n/locales/')) {
            return 'i18n-locales'
          }
        },
      },
    },
    chunkSizeWarningLimit: 800,
  },
  server: {
    port: 5173,
  },
})
