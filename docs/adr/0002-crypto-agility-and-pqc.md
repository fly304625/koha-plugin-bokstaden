# ADR-0002: Crypto-agility and post-quantum cryptography

- Status: Accepted
- Date: 2026-12-16

## Context (EN)

The project wants to avoid a later rewrite when quantum computers threaten today's public-key cryptography. The plugin uses cryptography for pseudonyms (personal mode), release signatures and, later, signed aggregates between libraries.

## Decision (EN)

1. Symmetric/hash primitives stay classical (HMAC-SHA-256, 256-bit keys) — already quantum-resistant at this size.
2. All stored cryptographic values are versioned (`v1.<algorithm>:<value>`); algorithm choice lives in one module.
3. Release artefacts are signed twice: Sigstore (classical) and ML-DSA-65 (FIPS 204).
4. Federation (phase 3) uses hybrid signatures (Ed25519 + ML-DSA-65) and relies on TLS with hybrid ML-KEM provided by the server (OpenSSL ≥ 3.5).
5. The plugin implements no asymmetric cryptography of its own in phases 1–2.

## Consequences (EN)

- No rewrite is needed when algorithms change; a new prefix and a migration routine are enough.
- Verifying the PQ signature needs OpenSSL ≥ 3.5 on the verifier's machine; the classical signature remains for older systems.

## Kontext (SV)

Projektet vill undvika en omskrivning när kvantdatorer hotar dagens asymmetriska kryptografi. Pluginen använder kryptografi för pseudonymer (personligt läge), signering av releaser och senare signerade aggregat mellan bibliotek.

## Beslut (SV)

1. Symmetriska primitiver och hashfunktioner förblir klassiska (HMAC-SHA-256, 256-bitars nycklar) — de är redan kvantresistenta i denna storlek.
2. Alla lagrade kryptografiska värden är versionerade (`v1.<algoritm>:<värde>`); valet av algoritm finns i en enda modul.
3. Releaser signeras två gånger: Sigstore (klassisk) och ML-DSA-65 (FIPS 204).
4. Federation (fas 3) använder hybridsignaturer (Ed25519 + ML-DSA-65) och TLS med hybrid ML-KEM från servern (OpenSSL ≥ 3.5).
5. Pluginen implementerar ingen egen asymmetrisk kryptografi i fas 1–2.

## Konsekvenser (SV)

- Ingen omskrivning behövs när algoritmer byts; ett nytt prefix och en migreringsrutin räcker.
- Verifiering av PQ-signaturen kräver OpenSSL ≥ 3.5; den klassiska signaturen finns kvar för äldre system.
