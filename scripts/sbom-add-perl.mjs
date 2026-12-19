// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Adds the Perl side to a CycloneDX SBOM made by cyclonedx-npm: Koha itself
// and the runtime modules of cpanfile. None of them is shipped in the .kpz;
// they come with the library's Koha installation, so they carry no version
// and the property bokstaden:provided-by = koha.
// Usage: node scripts/sbom-add-perl.mjs <sbom.cdx.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = process.argv[2];
if (!file) throw new Error('usage: sbom-add-perl.mjs <sbom.cdx.json>');

const root = new URL('../', import.meta.url);
const plugin = readFileSync(fileURLToPath(new URL('Koha/Plugin/Bokstaden.pm', root)), 'utf8');
const minimum = /^our \$MINIMUM_VERSION\s*=\s*'([^']+)'/m.exec(plugin)?.[1];
if (!minimum) throw new Error('no $MINIMUM_VERSION in Koha/Plugin/Bokstaden.pm');

// Runtime requirements: the top-level "requires" lines, before any "on" phase block.
const cpanfile = readFileSync(fileURLToPath(new URL('cpanfile', root)), 'utf8');
const runtime = cpanfile.split(/^on /m)[0];
const modules = [...runtime.matchAll(/^requires\s+'([\w:]+)'/gm)].map((m) => m[1]);
if (modules.length === 0) throw new Error('no runtime requirements in cpanfile');

const provided = [{ name: 'bokstaden:provided-by', value: 'koha' }];
const components = [
  {
    type: 'application',
    'bom-ref': 'perl:Koha',
    name: 'Koha',
    description: `The host application, ${minimum} or later`,
    licenses: [{ license: { id: 'GPL-3.0-or-later' } }],
    properties: provided,
  },
  ...modules.map((name) => ({
    type: 'library',
    'bom-ref': `perl:${name}`,
    name,
    purl: `pkg:cpan/${name}`,
    properties: provided,
  })),
];

const sbom = JSON.parse(readFileSync(file, 'utf8'));
const known = new Set((sbom.components ?? []).map((c) => c['bom-ref']));
sbom.components = [...(sbom.components ?? []), ...components.filter((c) => !known.has(c['bom-ref']))];
writeFileSync(file, JSON.stringify(sbom, null, 2) + '\n');
console.log(`${file}: added Koha and ${String(modules.length)} Perl module(s)`);
