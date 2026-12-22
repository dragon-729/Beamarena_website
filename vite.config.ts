import { VitePWA } from 'vite-plugin-pwa';
export default {
  base: './',
  plugins: [VitePWA({
    workbox: { globIgnores: ['**/face-api*'] },
    includeAssets: ['icon-192.png', 'icon-512.png'],
    manifest: { name: 'BeamArena', short_name: 'BeamArena', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#070a18', theme_color: '#070a18',
      icons: [192, 512].map(n => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) },
  })],
};
