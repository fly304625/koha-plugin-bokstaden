// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Generates staticapi.json (Koha plugin static_routes) from the files in assets/.
// Every built file gets exactly one GET route; nothing else is served.
// Also writes bundle.json: the hashed names of the entry script and stylesheet,
// which the tool page reads to load the frontend.

import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginDir = fileURLToPath(new URL('../Koha/Plugin/Bokstaden/', import.meta.url));
const staticDir = join(pluginDir, 'assets');

const error = {
  type: 'object',
  properties: { error: { description: 'An explanation for the error', type: 'string' } },
};

function files(dir) {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });
}

const spec = {};
for (const file of files(staticDir)) {
  const route = '/' + relative(pluginDir, file).split('\\').join('/');
  spec[route] = {
    get: {
      'x-mojo-to': 'Static#get',
      tags: ['pluginStatic'],
      responses: {
        200: { description: 'File found', schema: { type: 'file' } },
        400: { description: 'Bad request', schema: error },
        404: { description: 'File not found', schema: error },
        500: { description: 'Internal server error', schema: error },
      },
    },
  };
}

writeFileSync(join(pluginDir, 'staticapi.json'), JSON.stringify(spec, null, 2) + '\n');

const names = readdirSync(staticDir);
function entry(pattern, kind) {
  const found = names.filter((n) => pattern.test(n));
  if (found.length !== 1) throw new Error(`expected exactly one ${kind} in assets/, found ${String(found.length)}`);
  return found[0];
}
const bundle = { js: entry(/^app-[\w-]+\.js$/, 'app-<hash>.js'), css: entry(/^app-[\w-]+\.css$/, 'app-<hash>.css') };
writeFileSync(join(pluginDir, 'bundle.json'), JSON.stringify(bundle, null, 2) + '\n');
console.log(`bundle.json: ${bundle.js}, ${bundle.css}`);
console.log(`staticapi.json: ${Object.keys(spec).length} routes`);
