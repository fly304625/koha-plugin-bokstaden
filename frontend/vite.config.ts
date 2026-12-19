// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const outDir = fileURLToPath(new URL('../Koha/Plugin/Bokstaden/assets', import.meta.url));

export default defineConfig({
  // Relative URLs: the bundle is served from /api/v1/contrib/bokstaden/static/assets/.
  base: './',
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    // The 3D town (three.js) is loaded lazily as its own chunk; the whole bundle stays under the 400 KB gzip budget.
    chunkSizeWarningLimit: 800,
    // Third-party licences are shipped in the SBOM and THIRD-PARTY-NOTICES, not as comments with URLs.
    license: false,
    rolldownOptions: {
      // app: the staff page (Koha template tool.tt); display.html: the lobby screen page.
      input: {
        app: fileURLToPath(new URL('src/main.ts', import.meta.url)),
        display: fileURLToPath(new URL('display.html', import.meta.url)),
      },
      output: {
        // Content hashes in every file name: a new build gets new URLs, so browsers never keep an old bundle.
        // The Koha template finds the entry files through bundle.json (scripts/gen-staticapi.mjs);
        // display.html keeps its name, because each screen's link points to it.
        entryFileNames: '[name]-[hash].js',
        // Lazy chunks (the 3D town) keep their name; code that both pages use is "shared".
        chunkFileNames: (chunk) => (chunk.isDynamicEntry ? '[name]-[hash].js' : 'shared-[hash].js'),
        assetFileNames: '[name]-[hash][extname]',
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/town3d.ts', 'src/main.ts', 'src/displayPage.ts'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
