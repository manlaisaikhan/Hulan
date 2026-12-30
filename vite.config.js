import { defineConfig } from 'vite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Дурсамжийн зургууд: public/photos доторх бүх зургийг автоматаар олж gallery-д оруулна.
// Шинэ зураг нэмэхэд л хангалттай (дахин build хийхэд автоматаар орно).
// Давхардлыг DUPES жагсаалтаар хасна.
const PHOTO_DIR = fileURLToPath(new URL('./public/photos', import.meta.url));
const DUPES = new Set([
  'p1c.jpg', // p1.jpg-ийн хар хүрээтэй хуулбар
  'p3c.jpg', // p3.jpg-ийн хар хүрээтэй хуулбар
]);

function listPhotos() {
  if (!fs.existsSync(PHOTO_DIR)) return [];
  return fs
    .readdirSync(PHOTO_DIR)
    .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f) && !DUPES.has(f))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((f) => `photos/${encodeURIComponent(f)}`);
}

function memoriesPlugin() {
  const id = 'virtual:memories';
  const resolved = '\0' + id;
  return {
    name: 'hulan-memories',
    resolveId: (i) => (i === id ? resolved : null),
    load: (i) => (i === resolved ? `export default ${JSON.stringify(listPhotos())};` : null),
    configureServer(server) {
      server.watcher.add(PHOTO_DIR);
      const refresh = (file) => {
        if (!file || !file.startsWith(PHOTO_DIR)) return;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [memoriesPlugin()],
});
