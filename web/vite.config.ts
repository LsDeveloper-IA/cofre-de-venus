import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // em dev, /api vai para a API local (em produção quem faz isso é o nginx)
  server: { proxy: { '/api': 'http://localhost:3000' } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // não deixar o service worker responder /api nem o link público com o index em cache
      workbox: { navigateFallbackDenylist: [/^\/api\//] },
      includeAssets: ['icon.svg', 'favicon.svg', 'icon-180.png'],
      manifest: {
        name: 'Cofre de Vênus',
        short_name: 'Cofre de Vênus',
        description: 'Suas finanças, com despesas divididas entre pessoas',
        lang: 'pt-BR',
        theme_color: '#0f110d',
        background_color: '#0f110d',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
})
