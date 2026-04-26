import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { defineConfig, loadEnv, type ConfigEnv, type UserConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * SCMD Pro - Vite Config (Final)
 * - Clean TS (no warnings)
 * - Compatible Vite + React + TS
 * - Optimized build & chunking
 * - PWA Integrated (Offline + Installable)
 */

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export default defineConfig(({ mode }: ConfigEnv): UserConfig => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const isProd = mode === 'production'

  return {
    /* ---------------- PLUGINS ---------------- */
    plugins: [
      react({
        jsxRuntime: 'automatic',
      }),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
        manifest: {
          name: 'SCMD Pro - Security Command',
          short_name: 'SCMD Pro',
          description: 'Hệ thống chỉ huy an ninh thông minh SCMD Pro',
          theme_color: '#0D1324',
          background_color: '#0D1324',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          icons: [
            {
              src: 'https://picsum.photos/seed/scmd/192/192',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'https://picsum.photos/seed/scmd/512/512',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /\/api\/v1\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-cache',
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24 // <== 24 hours
                },
                networkTimeoutSeconds: 10
              }
            }
          ]
        }
      })
    ],

    /* ---------------- RESOLVE ---------------- */
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@shared': path.resolve(__dirname, './shared'),
        '@server': path.resolve(__dirname, './server'),
      },
    },

    /* ---------------- GLOBAL DEFINE ---------------- */
    define: {
      __APP_ENV__: JSON.stringify(mode),
    },

    /* ---------------- DEV SERVER ---------------- */
    server: {
      port: 3000,
      strictPort: true,
      host: true,
      hmr: process.env.DISABLE_HMR !== 'true',

      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:5000',
          changeOrigin: true,
          secure: false,
          rewrite: (p: string) => p.replace(/^\/api/, '/api/v1'),
        },
      },
    },

    /* ---------------- PRE-BUNDLE ---------------- */
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        '@tanstack/react-query',
        'framer-motion',
        'motion/react',
        'clsx',
        'tailwind-merge',
        'zustand',
        'react-icons',
        'react-markdown',
      ],
    },

    /* ---------------- BUILD ---------------- */
    build: {
      outDir: 'dist',
      sourcemap: !isProd,
      emptyOutDir: true,
      cssMinify: 'lightningcss',
      target: 'esnext',

      rollupOptions: {
        output: {
          /**
           * Chunk splitting (NO TS ERROR)
           */
          manualChunks(id: string): string | undefined {
            if (!id.includes('node_modules')) return undefined

            const chunks: Record<string, string> = {
              react: 'vendor-react',
              '@tanstack': 'vendor-query',
              'framer-motion': 'vendor-motion',
              'lucide-react': 'vendor-ui',
              'react-icons': 'vendor-ui',
              'react-markdown': 'vendor-markdown',
            }

            for (const key in chunks) {
              if (id.includes(key)) return chunks[key]
            }

            return 'vendor'
          },

          chunkFileNames: 'assets/js/[name]-[hash].js',
          entryFileNames: 'assets/js/[name]-[hash].js',

          assetFileNames: (assetInfo) => {
            const ext = assetInfo.name?.split('.').pop() || ''

            if (/png|jpe?g|svg|gif|webp/.test(ext)) {
              return 'assets/img/[name]-[hash][extname]'
            }

            if (ext === 'css') {
              return 'assets/css/[name]-[hash][extname]'
            }

            return 'assets/[ext]/[name]-[hash][extname]'
          },
        },
      },

      chunkSizeWarningLimit: 1000,
    },

    /* ---------------- PERFORMANCE ---------------- */
    esbuild: {
      drop: isProd ? ['console', 'debugger'] : [],
    },

    /* ---------------- PREVIEW ---------------- */
    preview: {
      port: 5000,
      strictPort: true,
    },
  }
})
