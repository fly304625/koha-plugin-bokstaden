# ADR-0003: Team mode by default, no per-person data

- Status: Accepted
- Date: 2026-12-16

## Context (EN)

Gamification in workplaces easily becomes performance monitoring. In Sweden and the EU this triggers GDPR (DPIA, information duties), co-determination (MBL) and work-environment rules; in public bodies stored data may become official documents open to the public.

## Decision (EN)

The default mode stores and shows branch-level aggregates only. Personal self-view is opt-in per library and per employee; leaderboards are locked behind an administrator attestation. Small-number suppression (k = 5) applies to every breakdown.

## Consequences (EN)

- Any library can enable the plugin without a DPIA for monitoring.
- Some "competitive" features are deliberately unavailable by default.

## Kontext (SV)

Spelifiering på arbetsplatser blir lätt prestationsövervakning. I Sverige och EU utlöser det GDPR (konsekvensbedömning, informationsplikt), medbestämmande (MBL) och arbetsmiljöregler; hos offentliga organ kan lagrade uppgifter bli allmänna handlingar.

## Beslut (SV)

Standardläget lagrar och visar endast aggregat per filial. Personlig självvy aktiveras frivilligt per bibliotek och per anställd; topplistor är låsta bakom en intygan från administratören. Undertryckning av små tal (k = 5) gäller för alla uppdelningar.

## Konsekvenser (SV)

- Alla bibliotek kan aktivera pluginen utan konsekvensbedömning för övervakning.
- Vissa "tävlingsinriktade" funktioner är medvetet inte tillgängliga som standard.
