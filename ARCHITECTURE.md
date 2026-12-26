# Architecture

## Purpose

`continuity-binder` is a security-sensitive household continuity binder with client-side encryption, dead-man check-ins, and Shamir recovery shares.

## Shape

- Implementation: Next.js App Router, React, strict TypeScript, SQLite-backed server state, browser cryptography, and ntfy notifications.

- `app/` — owner, recovery, check-in, and API routes
- `lib/crypto/` — encoding, key derivation, wrapping, encryption, and share helpers
- `lib/server/` — SQLite, environment, security, ntfy, schemas, and dead-man service code
- `scripts/` — dead-man worker and synthetic demo seeding
- `docs/` — threat model, security review checklist, and development-data policy

## Trust boundaries and operational constraints

- The server is designed to store ciphertext, token hashes, and operational metadata rather than plaintext vault contents.
- Browser-delivered cryptography remains the central residual risk: a compromised server can serve compromised JavaScript.
- The dead-man timer is access control, not a cryptographic time lock.
- Only fictional data may be used until the security review in `docs/` is completed.

## Verification

Run the smallest relevant set from a clean checkout:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Tests should remain deterministic and network-isolated unless a README explicitly documents an owner-run live integration check.

## Change guidance

Keep external-service access behind small adapter/client modules, keep business rules in testable pure modules where practical, and record behavior-changing tradeoffs in `DECISIONS.md`. Update `HANDOFF.md` whenever deployment, credentials, backup, or owner-device QA requirements change.
