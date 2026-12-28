import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'
import path from 'path'
import { readFileSync } from 'fs'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const viteEsbuild = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('vite'))] }))
const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'))
const isTauriBuild = Boolean(process.env.TAURI_ENV_PLATFORM) || process.env.GUIDEGRAM_TAURI === '1'

function fullMinifyEsbuild(format: 'esm' | 'cjs') {
  return {
    name: 'guidegram-electron-full-minify',
    enforce: 'post' as const,
    async generateBundle(_: unknown, bundle: Record<string, { type: string; code?: string }>) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk' && typeof chunk.code === 'string') {
          const res = await viteEsbuild.transform(chunk.code, {
            minify: true,
            keepNames: true,
            format,
            target: 'node22',
          })
          chunk.code = res.code
        }
      }
    },
  }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    ...(isTauriBuild
      ? []
      : [
          electron([
            {
              entry: 'electron/main.ts',
              vite: {
                plugins: [fullMinifyEsbuild('esm')],
                esbuild: {
                  keepNames: true,
                },
                build: {
                  outDir: 'dist-electron',
                  minify: 'esbuild',
                  rollupOptions: {
                    external: [/^telegram(\/.*)?$/, 'socks', 'electron']
                  }
                }
              }
            },
            {
              entry: 'electron/preload.ts',
              onstart(options) {
                options.reload()
              },
              vite: {
                esbuild: {
                  keepNames: true,
                },
                build: {
                  outDir: 'dist-electron',
                  minify: 'esbuild',
                  lib: {
                    entry: 'electron/preload.ts',
                    formats: ['cjs'],
                    fileName: () => 'preload.cjs',
                  },
                  rollupOptions: {
                    external: ['electron'],
                    output: {
                      format: 'cjs',
                      entryFileNames: 'preload.cjs',
                      exports: 'auto',
                    },
                  },
                },
              },
            },
          ]),
        ]),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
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
    port: 5173
  }
})
