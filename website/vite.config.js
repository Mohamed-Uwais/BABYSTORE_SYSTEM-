import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

// Discover the route's LCP photograph before React and its lazy page chunk load.
// Inline only URL metadata; preload one format to avoid downloading both sources.
function heroPreload() {
  return {
    name: 'hero-preload',
    transformIndexHtml() {
      const images = JSON.parse(readFileSync(new URL('./src/hero-images.json', import.meta.url), 'utf8'));
      const routes = { '/': 'slide-1', '/shop': 'hero-shop', '/about': 'hero-about', '/blog': 'hero-blog', '/contact': 'hero-contact', '/track': 'hero-track' };
      const sets = Object.fromEntries(Object.entries(routes).map(([route, name]) => [route,
        images[`/images/hero/${name}.jpg`].avif.map(v => `${v.src} ${v.width}w`).join(', ')]));
      return [{ tag: 'script', injectTo: 'head', children: `(()=>{const sets=${JSON.stringify(sets)};const srcset=sets[location.pathname.replace(/\\/$/,'')||'/'];if(!srcset)return;const link=document.createElement('link');link.rel='preload';link.as='image';link.type='image/avif';link.imageSrcset=srcset;link.imageSizes='100vw';link.fetchPriority='high';document.head.appendChild(link)})()` }];
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), heroPreload()],
  build: { manifest: true },
  server: {
    port: 5174,
    proxy: {
      '/sitemap.xml': {target: process.env.LITTORA_REVIEW === '1' ? 'http://127.0.0.1:15222' : 'http://localhost:5001'},
      '/robots.txt': {target: process.env.LITTORA_REVIEW === '1' ? 'http://127.0.0.1:15222' : 'http://localhost:5001'},
      '/api': {
        target: process.env.LITTORA_REVIEW === '1' ? 'http://127.0.0.1:15222' : 'http://localhost:5001',
        changeOrigin: true,
      },
      '/uploads': {
        target: process.env.LITTORA_REVIEW === '1' ? 'http://127.0.0.1:15222' : 'http://localhost:5001',
        changeOrigin: true,
      },
    },
  },
})
