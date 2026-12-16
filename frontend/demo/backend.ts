// SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Routes the plugin frontend's API calls to the in-browser DemoServer. Only
// requests under the demo API base are answered here; nothing is sent over the
// network for them, and every other request goes to the browser's own fetch.

import type { DemoServer } from './server';

export const DEMO_API_BASE = '/bokstaden-demo-api';

export function demoFetch(server: DemoServer, network: typeof fetch): typeof fetch {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith(`${DEMO_API_BASE}/`)) {
      return network(input, init);
    }
    const method = (init?.method ?? 'GET').toUpperCase();
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const reply = server.handle(method, url.pathname.slice(DEMO_API_BASE.length), body);
    // Let the page breathe like a real request would.
    await new Promise((resolve) => setTimeout(resolve, 120));
    return reply.status === 204
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify(reply.body), {
          status: reply.status,
          headers: { 'Content-Type': 'application/json' },
        });
  };
}
