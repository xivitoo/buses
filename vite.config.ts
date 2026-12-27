import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const basePath = process.env.VITE_BASE_PATH || '/';
const isSubpath = basePath !== '/';
const navigateFallbackAllowlist = isSubpath
  ? [/^\/buses(\/|$)/]
  : [/^\/(?!api\/)/];

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const cartoApiKey =
    env.VITE_CARTODB_API_KEY ||
    env.CARTODB_API_KEY ||
    env.VITE_CARTO_API_KEY ||
    env.CARTO_API_KEY ||
    '';

  return {
    base: basePath,
    define: {
      'import.meta.env.VITE_CARTODB_API_KEY': JSON.stringify(cartoApiKey),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/leaflet')) {
              return 'vendor-leaflet';
            }
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules/react-dom')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        filename: 'buses-sw.js',
        manifestFilename: 'manifest.json',
        includeManifestIcons: false,
        includeAssets: [
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'assets/aistudio/Gemini_Generated_Image_9g1zvy9g1zvy9g1z_50edfcb3.jpeg',
        ],
        manifest: {
          id: '/buses',
          name: 'Buses by XivIoT',
          short_name: 'Buses XivIoT',
          description:
            'Consulta horarios de autobuses sin conexión, buscador Origen-Destino, mapa de líneas y posición teórica estimada.',
          lang: 'es-ES',
          theme_color: '#f4fbf9',
          background_color: '#0e1514',
          display: 'standalone',
          orientation: 'any',
          start_url: basePath,
          scope: basePath,
          categories: ['travel', 'navigation', 'utilities'],
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: 'xiviot-buses-v1',
          inlineWorkboxRuntime: true,
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallbackAllowlist,
          globPatterns: ['**/*.{js,css,html,png,svg,woff,woff2}'],
          globIgnores: ['**/data/**'],
          runtimeCaching: [
            {
              urlPattern: /\/data\/buses-index\.json$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'xiviot-buses-index-v1',
                networkTimeoutSeconds: 5,
                expiration: {
                  maxEntries: 4,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/data\/schedules\/.*\.json$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'xiviot-buses-schedules-lru-v1',
                expiration: {
                  maxEntries: 150,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
