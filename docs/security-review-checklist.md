# Independent security review checklist

This checklist is intended for a reviewer who was not the implementer of the change under review. “Independent” means the reviewer can reject the release and has access to the complete diff, dependencies, deployment configuration, and test evidence.

Reviewer: ______________________  Date: ____________  Commit/version: ______________________

Review result: ☐ reject ☐ accept with conditions ☐ accept

## 1. Scope and threat-model fit

- [ ] The reviewer read and agrees/disagrees with [threat-model.md](threat-model.md); disagreements are documented.
- [ ] The intended deployment threat model explicitly states whether the server operator is trusted for code delivery.
- [ ] Real-use acceptance criteria, prohibited data during development, and recovery-drill owners are documented.
- [ ] Residual risks are communicated to the owner and trusted contacts in non-technical language.

## 2. Cryptography

- [ ] Vault plaintext is encrypted only in browser/client code before any network request.
- [ ] AES-GCM uses a fresh random nonce for every encryption and correct additional authenticated data.
- [ ] No nonce/key pair reuse is introduced by caching, retries, or ciphertext construction.
- [ ] Passphrase KDF parameters are appropriate for the target devices and threat model.
- [ ] The passphrase minimum is not the only password-quality control for real use, or the reviewer accepts the risk.
- [ ] Key wrapping uses independent AAD/domain separation from vault encryption.
- [ ] Cryptographic failures do not reveal detailed oracle information beyond what the reviewer accepts.
- [ ] No custom primitive replaced the audited Shamir implementation.
- [ ] AES-GCM authentication is always the integrity check after Shamir reconstruction.
- [ ] Best-effort zeroization does not incorrectly claim strong memory erasure.

## 3. Shamir recovery design

- [ ] The split input is the random vault key, not low-entropy plaintext.
- [ ] Share count and threshold are validated consistently in client and server schemas.
- [ ] Subsets at threshold reconstruct correctly; below-threshold and corrupted shares fail closed in tests.
- [ ] Shares are never posted to the server in the normal create/edit/recovery flows.
- [ ] User instructions require out-of-band share distribution and secure storage.
- [ ] The reviewer understands and accepts that release is access control, not cryptographic time-locking.

## 4. Server plaintext boundary

- [ ] API handlers do not accept plaintext vault fields.
- [ ] Logs, errors, analytics, crash reporting, and request tracing do not include ciphertext-decryption material, shares, passphrases, raw tokens, or vault plaintext.
- [ ] Database schema contains only ciphertext, envelopes, operational metadata, hashes, and timer state.
- [ ] Error messages do not accidentally echo request bodies.
- [ ] Development seeds and tests contain only fictional data.
- [ ] Backup and restore procedures preserve confidentiality assumptions.

## 5. Token and check-in security

- [ ] Owner/recovery tokens are generated client-side with at least 256 bits of entropy.
- [ ] Server persistence uses hashes and constant-time comparison where practical.
- [ ] Tokens are not placed in URL paths; fragments are used where links are needed.
- [ ] Check-in nonce expiry and single-use behavior are tested.
- [ ] Token theft impact is documented and accepted.
- [ ] Released binders cannot be silently reverted to active by a late check-in.

## 6. Dead-man correctness and abuse resistance

- [ ] Timer boundary tests cover exactly-at-due, exactly-at-release, reset, and grace behavior.
- [ ] Reminder duplicate suppression cannot also suppress the first reminder in a new overdue cycle after a real check-in.
- [ ] Cron/worker authentication is configured in production.
- [ ] ntfy failure behavior is visible to operators and does not falsely mark reminders as sent.
- [ ] Release notifications contain no plaintext and no raw recovery token.
- [ ] Database rollback/restore behavior has an operational answer.
- [ ] Denial-of-service/rate-limiting controls exist at the deployment layer.

## 7. Web/browser security

- [ ] TLS, HSTS, secure forwarding, and modern cipher configuration are verified for the real deployment.
- [ ] A strict Content Security Policy is defined and tested; no unsafe third-party scripts are present.
- [ ] No analytics, session replay, tag manager, or third-party support widget can observe unlocked plaintext.
- [ ] XSS surfaces are reviewed, especially rendering of user-controlled vault text.
- [ ] Plaintext is cleared from visible state on lock; unavoidable browser memory retention is documented.
- [ ] The owner is warned that browser extensions/malware can defeat client-side encryption.

## 8. Dependency and supply-chain controls

- [ ] Exact dependency versions and lockfile are reviewed.
- [ ] New dependencies are necessary, maintained, and preferably released long enough for ecosystem scrutiny.
- [ ] `npm audit` output is triaged; unresolved vulnerabilities have explicit accept/reject decisions.
- [ ] Build and deployment artifacts are reproducible or independently verifiable to the extent practical.
- [ ] CI runs typecheck, tests, lint, and build on every change.

## 9. Tests and evidence

- [ ] Encryption round-trip tests pass.
- [ ] Wrong-passphrase and tamper tests pass.
- [ ] Share reconstruction tests pass for multiple threshold subsets.
- [ ] Below-threshold/corrupted-share failure tests pass.
- [ ] Check-in timer boundary/reset/reminder tests pass.
- [ ] The reviewer reproduced the tests rather than relying only on a report.
- [ ] A recovery drill with fictional data succeeded end-to-end.

## 10. Operational readiness

- [ ] Backup, restore, rollback, and disaster recovery procedures are written and tested.
- [ ] ntfy topics are random and the ntfy server access model is documented.
- [ ] Contact changes, share reissue, passphrase rotation, and owner death/incapacity procedures are documented.
- [ ] Incident response covers server compromise, token compromise, share compromise, and ntfy compromise.
- [ ] A rollback/compromise plan addresses the malicious-JavaScript residual risk.
- [ ] The owner has acknowledged that this is not legal, estate-planning, or financial advice.

## Required evidence attachments

- [ ] Commit hash and dependency lockfile hash
- [ ] Test output
- [ ] Build output
- [ ] Deployment configuration diff
- [ ] Fictional-data recovery drill notes
- [ ] List of accepted residual risks and compensating controls
