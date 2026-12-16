# 5. Kryptografi och beredskap för kvantdatorer

## Kort svar

Ja, vi designar för postkvantkryptografi (PQC) redan nu. Hotet från kvantdatorer gäller dock **asymmetrisk** kryptografi (nyckelutbyte och signaturer). Bokstaden använder mycket lite av den, så vi tillämpar PQC precis där det spelar roll och håller allt annat kryptoflexibelt, så att inget behöver skrivas om senare.

## Var kryptografi förekommer

| Användning | Algoritm i dag | Kvantstatus | Plan |
|---|---|---|---|
| Transport (webbläsare ↔ Koha) | TLS 1.3, som bibliotekets Apache/nginx avslutar | Hybrid kvantsäkert nyckelutbyte (`X25519MLKEM768`) är standard i OpenSSL 3.5+ och i aktuella webbläsare | Dokumenterad serverrekommendation; pluginen kan och ska inte sköta TLS själv |
| Personalpseudonymer (personligt läge) | HMAC-SHA-256, 256-bitars hemlig nyckel | Symmetriskt/hash: Grovers algoritm halverar högst säkerhetsnivån → fortfarande ≥ 128 bitar. **Kvantsäkert som det är** | Versionerat format `v1.hmac-sha256:<hex>` så att algoritmen kan bytas |
| Lagrad data | Kohas databas (bibliotekets ansvar) | — | Ingen extra kryptering på pluginnivå: den skulle ge risker i nyckelhanteringen utan verklig nytta, eftersom pluginen inte lagrar några hemligheter om låntagare |
| Signering av releaser | Sigstore/cosign (ECDSA) **+ fristående ML-DSA-65-signatur (FIPS 204)** | ML-DSA är kvantsäker | Dubbel signering från första release |
| Federation mellan bibliotek (fas 3) | Hybridsignaturer Ed25519 + ML-DSA-65 över aggregerade, icke-personliga data; TLS med hybrid ML-KEM | Kvantsäker | ADR-0002; genomförs först när federation finns |

## Varför inte "kryptera allt med PQC"

- Symmetriska primitiver (AES-256, SHA-256/384, HMAC) anses redan kvantresistenta i dessa nyckelstorlekar.
- Attacker av typen "samla in nu, dekryptera senare" riktar sig mot inspelade nyckelutbyten. Det är TLS — webbserverns uppgift, och OpenSSL 3.5+ förhandlar redan hybrid ML-KEM som standard.
- Att bygga egen asymmetrisk kryptografi i en Perl-plugin skulle öka risken, inte säkerheten.

## Regler för kryptoflexibilitet

1. Varje lagrat kryptografiskt värde har ett versionsprefix (`v1.hmac-sha256:`).
2. Algoritmerna väljs i en enda modul (`Bokstaden::Crypto`), aldrig direkt i koden.
3. Nycklar är 256 bitar från operativsystemets CSPRNG (`/dev/urandom`), aldrig härledda från lösenord eller konstanter.
4. Nyckelns plats: helst en fil som anges i `koha-conf.xml` (utanför databasen); reserv: plugindata, med en synlig varning på konfigurationssidan.
5. Nyckelrotation: en rutin för ny pseudonymisering finns från första versionen med personligt läge.

## Serverrekommendationer för bibliotek (icke bindande)

- OpenSSL ≥ 3.5 (eller distributionens motsvarighet med ML-KEM) så att TLS använder `X25519MLKEM768`.
- Endast TLS 1.3 för personalgränssnittet där det är möjligt.
- HSTS för personalgränssnittets värdnamn.

## Verifiera en release

Varje release innehåller:

- `bokstaden-vX.Y.Z.kpz`
- `bokstaden-vX.Y.Z.kpz.sigstore.json` — Sigstore-paket
- `bokstaden-vX.Y.Z.kpz.mldsa65.sig` — ML-DSA-65-signatur
- `bokstaden-release-mldsa65.pub.pem` — publiceras även i förrådet och på projektets webbplats
- `bokstaden-vX.Y.Z.cdx.json` — SBOM

```sh
# Klassisk (Sigstore)
cosign verify-blob bokstaden-vX.Y.Z.kpz \
  --bundle bokstaden-vX.Y.Z.kpz.sigstore.json \
  --certificate-identity-regexp 'https://github.com/<org>/koha-plugin-bokstaden/' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com

# Kvantsäker (kräver OpenSSL >= 3.5)
openssl pkeyutl -verify -rawin -pubin -inkey bokstaden-release-mldsa65.pub.pem \
  -in bokstaden-vX.Y.Z.kpz -sigfile bokstaden-vX.Y.Z.kpz.mldsa65.sig
```

Den privata ML-DSA-nyckeln förvaras offline (eller i en hårdvarunyckel när verktygen stöder det); releaser signeras på en betrodd maskin, inte i CI, tills kvantsäker signering i CI kan använda kortlivade nycklar.
