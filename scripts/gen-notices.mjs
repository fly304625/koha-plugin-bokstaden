// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes THIRD-PARTY-NOTICES.txt into the plugin: the name, version, licence
// and full licence text of every package that the built bundle contains (the
// runtime dependencies in frontend/package-lock.json). Licences such as MIT
// require their notice in every copy; the build drops licence comments from
// the minified code, so the .kpz carries them in this file instead.
// Fails when a package has no licence file, so a new dependency cannot be
// shipped without its notice.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = fileURLToPath(new URL('../frontend/', import.meta.url));
const pluginDir = fileURLToPath(new URL('../Koha/Plugin/Bokstaden/', import.meta.url));

const lock = JSON.parse(readFileSync(join(frontendDir, 'package-lock.json'), 'utf8'));
const runtime = Object.entries(lock.packages)
  .filter(([path, meta]) => path.startsWith('node_modules/') && !meta.dev && !meta.devOptional)
  .sort(([a], [b]) => a.localeCompare(b));

const LICENCE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt))?$/i;

const sections = runtime.map(([path, meta]) => {
  const dir = join(frontendDir, path);
  const files = readdirSync(dir)
    .filter((name) => LICENCE_FILE.test(name))
    .sort();
  if (files.length === 0) throw new Error(`${path}: no licence file found`);
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const texts = files.map((file) => readFileSync(join(dir, file), 'utf8').trim());
  return [`${name} ${meta.version}`, `Licence: ${meta.license ?? 'see below'}`, '', ...texts].join('\n');
});

const rule = '-'.repeat(72);
const header = [
  'Bokstaden is free software under the GNU General Public License, version 3',
  'or later (see LICENSE). Its JavaScript bundle (assets/) also contains the',
  'following third-party software, under the licences given here.',
];
writeFileSync(
  join(pluginDir, 'THIRD-PARTY-NOTICES.txt'),
  [...header, '', ...sections.flatMap((s) => [rule, s, ''])].join('\n'),
);
console.log(`THIRD-PARTY-NOTICES.txt: ${String(sections.length)} package(s)`);
