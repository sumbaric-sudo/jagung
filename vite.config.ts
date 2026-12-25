import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const VITE_CACHE_DIR = path.join(
  os.tmpdir(),
  `jagung-pintar-vite-cache-${typeof process.getuid === 'function' ? process.getuid() : 'default'}`,
);

export default defineConfig(() => {
  return {
    cacheDir: VITE_CACHE_DIR,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.png',
          'favicon-32x32.png',
          'brand-emblem.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Jagung Pintar — Budidaya Jagung Presisi',
          short_name: 'JagungPintar',
          description:
            'Sistem pendukung keputusan pemupukan jagung presisi, diagnostik Dokter Jagung, prakiraan cuaca 5 hari, dan pembukuan panen pipilan kering 14% KA.',
          theme_color: '#1C5D24',
          background_color: '#FAFAF7',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          lang: 'id',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpeg,jpg,webp,woff,woff2}'],
          globIgnores: [
            'assets/jagung/**',
            'assets/aistudio/Gemini_Generated_Image_*.jpeg',
            'assets/aistudio/Screenshot_*.png',
            'assets/aistudio/*.pdf',
          ],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(jagung\/.*|aistudio\/Gemini_Generated_Image_.*\.jpeg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'jagung-reference-photos-cache',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/api\.open-meteo\.com\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'open-meteo-weather-cache',
                networkTimeoutSeconds: 6,
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 12,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 950,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-firestore',
                test: /node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore)[\\/]/,
                priority: 28,
              },
              {
                name: 'vendor-firebase-auth',
                test: /node_modules[\\/](@firebase[\\/]auth|firebase[\\/]auth)[\\/]/,
                priority: 27,
              },
              {
                name: 'vendor-firebase-core',
                test: /node_modules[\\/](@?firebase)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-jspdf',
                test: /node_modules[\\/]jspdf[\\/]/,
                priority: 22,
              },
              {
                name: 'vendor-excel',
                test: /node_modules[\\/]exceljs[\\/]/,
                priority: 22,
              },
              {
                name: 'vendor-pdf-helpers',
                test: /node_modules[\\/](html2canvas|canvg|dompurify|fflate|fast-png|iobuffer|pako|rgbcolor|svg-pathdata|stackblur-canvas)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-icons',
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 15,
              },
              {
                name: 'vendor-motion',
                test: /node_modules[\\/](motion|framer-motion)[\\/]/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
