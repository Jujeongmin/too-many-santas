import { defineConfig } from 'vite';
// @ts-expect-error the page's tsconfig has no node types; vite runs this file in node
import { createHash } from 'node:crypto';
// @ts-expect-error as above
import { readFileSync, readdirSync } from 'node:fs';
// the sculpted santa's source, hashed: the page keeps the made body in IndexedDB under this (src/santa/santaCache.ts),
// so any change to how the santa is made misses the old body
const santaHash = createHash('sha1').update(readdirSync('src/santa').filter((f) => f.endsWith('.ts')).sort().map((f) => readFileSync(`src/santa/${f}`, 'utf8')).join('\n')).digest('hex').slice(0, 12);
// Verse8 publishes `bun run build --base ./` → dist/index.html, so every asset path stays relative
export default defineConfig({
  base: './',
  define: { __SANTA_HASH__: JSON.stringify(santaHash) },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0, rollupOptions: { input: { index: 'index.html', town: 'town.html', stealth: 'stealth.html' } } },
  server: { host: true },
});
