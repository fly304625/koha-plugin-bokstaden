// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest';
import { kohaPath } from '../src/koha';

describe('kohaPath', () => {
  it.each([
    ['waiting', '/cgi-bin/koha/circ/waitingreserves.pl'],
    ['pending', '/cgi-bin/koha/circ/view_holdsqueue.pl?branchlimit=CPL&run_report=1'],
    ['overdue', '/cgi-bin/koha/circ/overdue.pl?branch=CPL'],
    ['transfers', '/cgi-bin/koha/circ/transferstoreceive.pl'],
    ['circulation', '/cgi-bin/koha/circ/circulation-home.pl'],
  ] as const)('%s leads to %s', (page, path) => {
    expect(kohaPath(page, 'CPL')).toBe(path);
  });

  it('escapes the branch code', () => {
    expect(kohaPath('overdue', 'A&B')).toBe('/cgi-bin/koha/circ/overdue.pl?branch=A%26B');
  });
});
