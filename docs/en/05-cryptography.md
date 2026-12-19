# 5. Cryptography and post-quantum readiness

## Short answer

Yes, we design for post-quantum (PQ) cryptography now. The quantum threat, though, concerns **asymmetric** cryptography (key exchange and signatures). Bokstaden uses very little of it, so we apply PQ exactly where it matters and stay crypto-agile everywhere else, so nothing has to be rewritten later.

## Where cryptography appears

| Use | Algorithm today | Quantum status | Plan |
|---|---|---|---|
| Transport (browser ↔ Koha) | TLS 1.3, terminated by the library's Apache/nginx | Hybrid PQ key exchange (`X25519MLKEM768`) is the default in OpenSSL 3.5+ and in current browsers | Documented server recommendation; the plugin cannot and should not do TLS itself |
| Pseudonyms: the optional once-per-session thanks check today, personal mode later | HMAC-SHA-256, 256-bit secret key | Symmetric/hash: Grover's algorithm at most halves the security level → still ≥ 128-bit. **Quantum-safe as is** | Versioned format `v1.hmac-sha256:<hex>` so the algorithm can be swapped |
| Lobby screen links | 256-bit random secret; the plugin stores its SHA-256 digest | Hash of a 256-bit random value: still ≥ 128-bit against Grover. **Quantum-safe as is** | Versioned format `v1.sha256:<hex>` |
| Data at rest | Koha's database (library's responsibility) | — | No extra plugin-level encryption: it would add key-management risk without real benefit, because the plugin stores no secrets about patrons |
| Release signatures | **ML-DSA-65 (FIPS 204)** detached signature, since 0.0.6 | ML-DSA is post-quantum | A Sigstore/cosign (ECDSA) signature next to it, since 0.0.7 |
| Federation between libraries (phase 3) | Hybrid signatures Ed25519 + ML-DSA-65 over aggregated, non-personal data; TLS with hybrid ML-KEM | Post-quantum | ADR-0002; implemented only when federation exists |

## Why not "encrypt everything with PQ"

- Symmetric primitives (AES-256, SHA-256/384, HMAC) are already considered quantum-resistant at these key sizes.
- "Harvest now, decrypt later" attacks target recorded key exchanges. That is TLS — the web server's job, and OpenSSL 3.5+ already negotiates hybrid ML-KEM by default.
- Rolling our own asymmetric crypto inside a Perl plugin would add risk, not security.

## Crypto-agility rules

1. Every stored cryptographic value carries a version prefix (`v1.hmac-sha256:`, `v1.sha256:`).
2. Algorithms are selected in one module (`Bokstaden::Crypto`), never inline.
3. Keys are 256-bit from the OS CSPRNG (`/dev/urandom`), never derived from passwords or constants.
4. Key location: the thanks check uses a random key per day, kept in a plugin table and deleted when the day changes. For personal mode (planned): preferably a file referenced from `koha-conf.xml` (outside the database); fallback: plugin data, with a visible warning on the configuration page.
5. Key rotation: a re-pseudonymisation routine exists from the first version that has personal mode.

## Server recommendations for libraries (non-binding)

- OpenSSL ≥ 3.5 (or the distribution's equivalent with ML-KEM) so TLS uses `X25519MLKEM768`.
- TLS 1.3 only for the staff interface where possible.
- HSTS on the staff interface hostname.

## Verifying a release

Each release contains:

- `bokstaden-vX.Y.Z.kpz`
- `bokstaden-vX.Y.Z.kpz.sha256` — SHA-256 checksum
- `bokstaden-vX.Y.Z.kpz.mldsa65.sig` — ML-DSA-65 signature (since 0.0.6)
- `bokstaden-vX.Y.Z.kpz.sigstore.json` — Sigstore bundle (since 0.0.7)
- `bokstaden-vX.Y.Z.cdx.json` — CycloneDX SBOM (since 0.0.7); it also lists Koha and the Perl modules that Koha provides

The public ML-DSA key is not taken from the release page: whoever could change a release's files could swap the key together with the signature. Take it from the repository at the release's tag ([`docs/keys/`](../keys/)) and check that its SHA-256 is `00680e0d6387e4b21ff34fe154b633a33c86ddfb99d623481ab12d5592d02300`. Releases 0.0.6 to 0.0.8 also carry a copy of the key; later releases do not.

Since 0.0.7 the `.kpz` also has a build provenance attestation on GitHub.

```sh
# Checksum
sha256sum -c bokstaden-vX.Y.Z.kpz.sha256

# Post-quantum (needs OpenSSL >= 3.5): the key from the repository, then the signature
sha256sum bokstaden-release-mldsa65.pub.pem
openssl pkeyutl -verify -rawin -pubin -inkey bokstaden-release-mldsa65.pub.pem \
  -in bokstaden-vX.Y.Z.kpz -sigfile bokstaden-vX.Y.Z.kpz.mldsa65.sig
```

The ML-DSA private key is kept offline (or in a hardware token once tooling supports it); releases are signed on a trusted machine, not in CI, until PQ signing in CI can use short-lived keys.
