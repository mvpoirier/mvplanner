// Vite plugin: writes dist/sw.js for the website (see scripts/offline-worker.js).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

export function offlineCopy(on: boolean): Plugin {
  let dir = '';
  let website = false;
  return {
    name: 'mvplanner-offline-copy',
    apply: 'build',
    configResolved(c) {
      dir = resolve(c.root, c.build.outDir);
      website = c.base.startsWith('/'); // the Mac app and artifact build uses './'
    },
    closeBundle() {
      if (!website) return;
      if (!on) {
        writeFileSync(join(dir, 'sw.js'), readFileSync('scripts/offline-off-worker.js'));
        return;
      }
      const files = (readdirSync(dir, { recursive: true, withFileTypes: true }))
        .filter((f) => f.isFile())
        .map((f) => relative(dir, join(f.parentPath, f.name)).split(sep).join('/'))
        .filter((f) => f !== 'index.html' && f !== 'sw.js')
        .sort();
      const page = join(dir, 'index.html');
      const worker = readFileSync('scripts/offline-worker.js', 'utf8');
      const hash = createHash('sha256').update(worker);
      for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(join(dir, f)));
      const build = hash.digest('hex').slice(0, 16);
      writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', `  <meta name="mvplanner-build" content="${build}" />\n  </head>`));
      writeFileSync(join(dir, 'sw.js'), worker.replace('__BUILD__', build).replace('__FILES__', JSON.stringify(files)));
    },
  };
}
