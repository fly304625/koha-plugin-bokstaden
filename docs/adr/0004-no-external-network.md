# ADR-0004: No external network access

- Status: Accepted
- Date: 2026-12-16

## Context (EN)

CDNs, web fonts and telemetry send staff IP addresses to third parties and create supply-chain risk.

## Decision (EN)

All assets (JS, fonts, textures, models) are bundled. The plugin makes no outbound requests in phases 1–2. CI fails if the built bundle contains absolute `http(s)://` URLs other than an allowlist of documentation links rendered as plain text.

## Consequences (EN)

- Larger `.kpz`; we keep assets small and compressed.
- Federation (phase 3) will need an explicit, opt-in exception with its own ADR.

## Kontext (SV)

CDN:er, webbtypsnitt och telemetri skickar personalens IP-adresser till tredje part och ökar risken i leveranskedjan.

## Beslut (SV)

Alla resurser (JS, typsnitt, texturer, modeller) paketeras. Pluginen gör inga utgående anrop i fas 1–2. CI fallerar om det byggda paketet innehåller absoluta `http(s)://`-adresser utöver en tillåtelselista med dokumentationslänkar som visas som ren text.

## Konsekvenser (SV)

- Större `.kpz`; vi håller resurserna små och komprimerade.
- Federation (fas 3) kräver ett uttryckligt, frivilligt undantag med en egen ADR.
