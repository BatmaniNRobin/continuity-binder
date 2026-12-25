# Development data policy

## Rule

No real household, financial, identity, credential, legal, contact, location, medical, or recovery data may be entered into development databases, tests, screenshots, issue reports, logs, fixtures, seeds, or demos for this repository.

Use clearly fictional values only. Reserved example domains such as `example.test` and fictional institutions such as “Fictional Bank of Exampleville” are preferred.

## Why this matters even though the server stores ciphertext

Client-side encryption protects data in normal operation, but development work creates additional exposure paths: unlocked browser screens, screenshots, copied recovery shares, terminal output, error reports, test fixtures, backup files, and demo recordings. Treat development environments as potentially observable.

## Approved development data

- Synthetic names such as `Alex Example`.
- Synthetic contact details such as `alex.example@example.test` and `+1-555-0100`.
- Fictional institutions and document locations.
- Random development-only passphrases and tokens generated for a throwaway binder.
- The built-in fictional demo vault in `createFictionalDemoVault`.

## Prohibited data

- Real names combined with real contact details or relationships.
- Real account numbers, usernames, passwords, recovery codes, or links.
- Real estate, estate-planning, medical, insurance, or identity details.
- Real key shares or passphrases intended for operational use.
- Real ntfy topics if compromise would matter.
- Production database dumps or screenshots of unlocked vaults.

## If real data is accidentally entered

1. Stop using that development environment for demos or tests.
2. Treat the passphrase, owner token, recovery token, shares, ciphertext, database, backups, logs, screenshots, and any copied text as exposed.
3. Delete local development artifacts where appropriate and rotate any real-world secrets that were entered.
4. Create fresh recovery material for any real operational system.
5. Document the exposure path and add a prevention step before continuing.

## Repository guardrails

- `.env.example` contains placeholders only.
- `.data/` and SQLite database files are gitignored.
- `npm run seed:demo` uses only fictional data.
- Tests use fictional fixtures.
- The home page displays a development-data warning.
