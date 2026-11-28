import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { handleAssistant, type AssistantEnv } from './server/assistant.ts';

/** يشغّل نفس دالة الخادم محليًا (dev/preview) — المفتاح يبقى في .env على الخادم */
function localApi(env: AssistantEnv): Plugin {
  const mw: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/assistant')) return next();
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', async () => {
      const out = await handleAssistant({ method: req.method ?? 'GET', headers: req.headers, body: raw, ip: req.socket.remoteAddress }, env);
      res.statusCode = out.status;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(out.json));
    });
  };
  return {
    name: 'hadiqati-local-api',
    configureServer: (s) => void s.middlewares.use(mw),
    configurePreviewServer: (s) => void s.middlewares.use(mw),
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') } as AssistantEnv;
  return {
    plugins: [
      react(),
      tailwindcss(),
      localApi(env),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['icons/*.png', 'icons/*.svg', 'splash/*.png'],
        manifest: {
          id: '/',
          name: 'حديقتي',
          short_name: 'حديقتي',
          description: 'يوميات زهوري من البذرة حتى الإزهار',
          lang: 'ar',
          dir: 'rtl',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#FFFFFF',
          theme_color: '#FFFFFF',
          categories: ['lifestyle', 'productivity'],
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [{ urlPattern: /^\/api\//, handler: 'NetworkOnly' }],
        },
      }),
    ],
    server: { host: true, port: 5173 },
    preview: { host: true, port: 4173 },
    build: { target: 'es2020', chunkSizeWarningLimit: 900 },
    // لا متغيرات VITE_ للأسرار — المفتاح لا يُحقن في كود العميل إطلاقًا
    envPrefix: 'HADIQATI_PUBLIC_',
  };
});
