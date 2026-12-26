# Decisions

- 2026-12-26: Documentation audit recorded the currently implicit project decisions below; earlier informal decisions may not be represented.
- Vault encryption and recovery-share reconstruction happen client-side so the server never needs plaintext household data.
- The vault key, rather than the whole vault, is split into Shamir shares; share distribution is intentionally out-of-band.
- ntfy is used for reminders and release notices, but raw shares are never sent through ntfy or stored on the server.
- SQLite is accepted as a self-hosted single-node store, with backups and restore testing left as deployment work.
