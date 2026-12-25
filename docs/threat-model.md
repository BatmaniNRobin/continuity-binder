# continuity-binder threat model

## 1. Scope

continuity-binder stores a household continuity record: account recovery notes, people to contact, document locations, and instructions for what to do when the owner is unavailable. The system is designed so the hosting server stores ciphertext rather than plaintext household data.

In scope:

- browser-based owner editor and unlock flow;
- browser-based trusted-contact reconstruction flow;
- passphrase-derived key wrapping;
- Shamir secret sharing of the vault key;
- server persistence of ciphertext and operational metadata;
- dead-man reminders and release notification through ntfy;
- SQLite development/self-hosted data store.

Out of scope for this implementation unless separately deployed and reviewed:

- malware-resistant endpoint security;
- physical protection of printed/exported shares;
- legal estate-planning correctness;
- high-availability multi-region operation;
- strong cryptographic time-locking;
- protection against a server that serves malicious JavaScript;
- long-term post-quantum confidentiality.

## 2. Assets

| Asset | Sensitivity | Notes |
|---|---:|---|
| Household vault plaintext | Very high | Accounts, instructions, contacts, document locations. Must never be transmitted to or stored by the server. |
| Vault data encryption key (DEK) | Very high | Random 256-bit key. Split into recovery shares. |
| Passphrase-derived key encryption key (KEK) | Very high | Exists transiently in the browser. |
| Shamir shares | Very high in aggregate | A threshold subset reconstructs the DEK. Individual shares must still be protected because they enable social engineering and reduce the collusion burden. |
| Owner token | High operational | Allows dashboard metadata access, ciphertext replacement, and manual check-in. Does not decrypt the vault. |
| Recovery token | High operational | Allows access to released ciphertext and status. Does not decrypt the vault. |
| One-time check-in nonce | Medium/high operational | Can reset the dead-man timer until consumed/expired. |
| Ciphertext database | High availability value | Confidentiality depends on cryptography; availability and rollback remain important. |
| ntfy topics | Medium operational metadata | Unguessable topics are notification capabilities and metadata. |
| Timer state | High availability/integrity | Incorrect state can suppress reminders or trigger premature release. |

## 3. Actors and trust boundaries

### Actors

- **Owner:** creates, edits, unlocks, and checks in to the binder.
- **Trusted contacts:** receive shares out-of-band and are notified after release. A threshold-sized group can reconstruct the DEK.
- **Server operator:** operates the Next.js application and database. Treated as untrusted for plaintext confidentiality but trusted for availability, correct code delivery, timer execution, and access-control enforcement unless additional controls are deployed.
- **ntfy operator:** delivers notification messages. Sees operational notification metadata.
- **Network attacker:** attempts to observe or alter traffic.
- **Malicious contact or colluding contacts:** may attempt early reconstruction, social engineering, or coercion.
- **External attacker:** may steal tokens/shares, exploit the server, or attempt phishing.

### Trust boundaries

1. Owner browser ↔ application server.
2. Trusted-contact browser ↔ application server.
3. Application server ↔ SQLite database.
4. Application server ↔ ntfy server.
5. Owner ↔ trusted contacts (out-of-band share distribution).
6. User device/browser runtime ↔ web application JavaScript.

## 4. Security properties and claims

### Intended properties

- The server never receives the owner passphrase, plaintext vault, DEK, KEK, or raw Shamir shares through the normal API.
- Vault plaintext is encrypted with authenticated encryption before leaving the browser.
- Wrong passphrases, wrong share combinations, corrupted shares, and modified ciphertext fail authentication rather than producing plaintext.
- Owner/recovery tokens are persisted as SHA-256 hashes, not plaintext.
- Recovery ciphertext is not returned to a recovery token holder until the server-side release state exists.
- Check-in nonce links are single-use and expire at the release boundary.

### Non-claims

- The server cannot be untrusted for correct JavaScript delivery in a plain browser-hosted deployment.
- The dead-man timer is not a cryptographic time lock.
- A subthreshold set of shares is not a substitute for endpoint security or legal controls.
- AES-GCM does not hide approximate plaintext length.
- The system cannot prove owner death/incapacity; it only detects missed check-ins.

## 5. Threats and mitigations

| ID | Threat | Impact | Mitigations | Residual risk |
|---|---|---|---|---|
| T1 | Database read/disclosure | Vault contents exposed | Client-side AES-GCM; random DEK; passphrase-wrapped DEK; no plaintext shares server-side | Ciphertext and metadata disclosure; offline brute force if passphrase weak |
| T2 | Malicious server serves altered JavaScript | Passphrase/key/share theft | Dependency pinning, review, CSP, reproducible deployment, trusted distribution of client, independent review | High. Not fully solved by this repository |
| T3 | Network interception/modification | Token/key theft, malicious code | TLS required in production; HSTS; secure cookies not used; avoid plaintext HTTP outside localhost | Misconfiguration or compromised TLS endpoint |
| T4 | Weak owner passphrase | Offline brute force after ciphertext/wrapped-key disclosure | scrypt; minimum length check; user guidance | User-chosen passwords remain a major risk |
| T5 | XSS or browser malware | Plaintext/key theft while unlocked | Strict CSP target, no third-party widgets, plaintext only in memory, lock button, best-effort key zeroization | Browser/endpoint compromise remains high impact |
| T6 | Recovery token theft | Early status probing; post-release ciphertext retrieval | Token stored hashed, fragment-based link, release gate | Stolen token plus released ciphertext still requires threshold shares |
| T7 | Owner token theft | False check-in or ciphertext overwrite/rollback | Token stored hashed; fragment link; token not needed for decryption | Availability/integrity harm; cannot decrypt by itself |
| T8 | Check-in nonce phishing/interception | Timer reset by attacker | One-time nonce, expiry, ntfy warning not to forward | A hijacked ntfy topic or notification channel can reset timer |
| T9 | Trusted contacts collude | Unauthorized reconstruction | Threshold selection, out-of-band distribution, server release gate, legal/social controls | If they also obtain ciphertext, cryptographic time control does not exist |
| T10 | Malicious server prematurely releases ciphertext | Enables threshold-share decryption | Server access control, audit events, deployment review | Residual high: ciphertext release can be forced by operator; decryption still needs shares |
| T11 | Malicious server suppresses reminders/release | Denial of continuity | Independent worker/cron monitoring, backups, redundant operator process | Server/operator availability remains a trust dependency |
| T12 | ntfy metadata disclosure | Reveals binder existence/timing | Random topics, minimal message bodies, private ntfy preferred | Operator sees timing/topics; topic enumeration risk if weak names used |
| T13 | Dependency supply-chain compromise | Client-side crypto theft | Exact versions, lockfile, audit/review, no runtime unknown dependencies | npm ecosystem compromise remains possible |
| T14 | Database rollback | Old ciphertext or timer state restored | Backup integrity procedures, restore testing, operational monitoring | No anti-rollback protocol implemented |
| T15 | Accidental plaintext logging | Sensitive data leakage | API schemas size/shape-limit ciphertext; client-only editor; no plaintext server logging | Deployment/proxy/browser tooling may still capture data |
| T16 | Share mishandling | Loss or theft of recovery capability | Owner distributes shares out-of-band; documentation recommends secure storage | Human/process risk is substantial |
| T17 | Denial of service against API/database | Missed check-ins/release failures | Rate limiting and hardening required at deployment layer | No production rate limiter implemented here |
| T18 | Coercion or legal compulsion | Forced disclosure of passphrase/shares | User operational planning outside software scope | Cannot be solved by this application |

## 6. Detailed abuse cases

### 6.1 Read-only database compromise

A read-only attacker obtains ciphertext, wrapped DEK, KDF parameters, token hashes, timer state, and ntfy topics. They cannot directly decrypt without either the owner passphrase or a threshold of shares. They can attempt offline passphrase brute force. Therefore passphrase quality and scrypt parameters are critical.

### 6.2 Active application-server compromise

An active attacker can alter JavaScript and capture passphrases, shares, plaintext, or tokens when users interact. This breaks the core confidentiality goal. This implementation does not solve the browser code-distribution problem. Real use requires compensating controls such as pinned audited builds, reproducible deployments, independent monitoring, or a separately distributed signed application.

### 6.3 Dead-man timer manipulation

The server operator can reset or fail to reset timers because the server mediates check-ins. Client-side cryptography cannot prevent this availability/integrity failure. Operational mitigations include independent cron monitoring, append-only external audit logs, redundant hosting, and periodic recovery drills.

### 6.4 Contact collusion

A threshold-sized group can reconstruct the DEK if they obtain ciphertext. The intended control is that the server only provides ciphertext through recovery links after release. This is access control, not a mathematical guarantee. Contact selection, threshold choice, and out-of-band share storage are therefore critical.

### 6.5 Notification-channel compromise

Anyone who can read the owner ntfy topic may use a check-in link before the owner. Anyone controlling trusted-contact topics can suppress or spoof release notifications. Use random topics, private ntfy, access controls, and out-of-band verification.

## 7. Cryptographic notes

- AES-GCM nonces are random 96-bit values generated per encryption. Vault sizes are expected to be small enough that random nonce collision risk is negligible, but key rotation is advisable if large numbers of writes are performed.
- AES-GCM authentication failure is intentionally generic in the UI to avoid giving detailed oracle information.
- The passphrase minimum length is a usability control, not proof of strength. Reviewers should evaluate whether a password meter or mandatory passphrase generation is needed.
- `shamir-secret-sharing` correctly warns that reconstruction does not authenticate the secret. In this design, AES-GCM decryption of the vault authenticates the reconstructed DEK.
- Keys are zeroized best-effort with `fill(0)` when the application controls the array, but JavaScript cannot provide a strong erasure guarantee.

## 8. Operational security requirements for real use

- TLS everywhere except localhost development.
- Private or access-controlled ntfy instance.
- Strong, unique, preferably generated passphrase.
- Printed/written shares stored in geographically separated secure locations.
- Recovery drills using fictional data at least annually and after contact changes.
- Database backup/restore tests, including verification that backup copies do not contain plaintext by design.
- Dependency review, lockfile verification, and deployment artifact review.
- Independent review using [security-review-checklist.md](security-review-checklist.md).

## 9. Open design questions

1. Should recovery shares be passphrase-encrypted individually as an additional layer?
2. Should owner notifications support a second independent channel in addition to ntfy?
3. Should release require an external transparency/audit log witness?
4. Should the browser client be distributed as a reproducibly built static bundle separate from the server?
5. Should tokens rotate automatically after use or after a time window?
6. Should ciphertext backups be replicated independently of the release server to reduce rollback/availability risk?
