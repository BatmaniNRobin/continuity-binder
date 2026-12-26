# Owner handoff

## Required owner actions / verification before real use

- [ ] Complete the independent security review in `docs/security-review-checklist.md` before entering real household data.
- [ ] Deploy only behind authentication/Tailscale, use a private or carefully protected ntfy deployment, and choose unguessable topics.
- [ ] Configure durable SQLite backups and test restoration before relying on the dead-man flow.
- [ ] Run the dead-man worker from a reliable scheduler and test a full synthetic recovery drill end to end.

## Standing rules

- Keep deployments private (localhost, LAN, Tailscale, or an authenticated reverse proxy) unless a README explicitly says otherwise.
- Never commit secrets, real personal data, live API tokens, database dumps, or uploaded user artifacts.
- After deployment changes, update this file with the exact credential, backup, scheduler, and device-QA steps the owner still needs to perform.
