// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Koha staff pages behind the game, filtered to the branch where Koha allows
 * it. They open with the staff member's own permissions; the game itself
 * never shows titles or patrons.
 */

import type { KohaPage } from './model';

const CGI = '/cgi-bin/koha/circ';

export function kohaPath(page: KohaPage, branch: string): string {
  const code = encodeURIComponent(branch);
  switch (page) {
    case 'waiting':
      return `${CGI}/waitingreserves.pl`;
    case 'pending':
      return `${CGI}/view_holdsqueue.pl?branchlimit=${code}&run_report=1`;
    case 'overdue':
      return `${CGI}/overdue.pl?branch=${code}`;
    case 'transfers':
      return `${CGI}/transferstoreceive.pl`;
    case 'circulation':
      return `${CGI}/circulation-home.pl`;
  }
}
