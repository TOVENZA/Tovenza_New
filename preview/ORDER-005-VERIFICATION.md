# Order 005 isolated candidate

The release candidate runs through `npm run preview` on port 8001 with an owner-scoped SQLite database in ignored `data/order005/`. Its authentication reuses the existing scrypt and session implementation, same-origin POST checks, and rate limits. Public registration remains disabled. HTTP cookies are HttpOnly and SameSite=Strict for the loopback run. Public hosting needs HTTPS, Secure cookies, and production authentication verification.

## Local setup

Build the PDF composer with `npm run build:stationery` using the existing macOS toolchain. A locally provisioned synthetic account can sign in and save fixed fixture selections from the three workspaces. Provision it with a synthetic address and a password supplied privately on stdin. For example, from zsh:

```zsh
read -rs "tovenza_demo_password?Local test password (12+ characters): "
printf '%s' "$tovenza_demo_password" | node preview/provision-local-account.mjs member@example.test
unset tovenza_demo_password
```

No public or live customer signup is enabled. The local account provides export and deletion of saved demo records.

## Verified

- Node 26.14.0 and official Node 24.24.0 both passed 20 tests, with zero failures and one optional ephemeris skip. The downloaded Node 24 binary was checksum-verified and used temporarily.
- The local HTTP integration test covered pre-provisioned accounts, blocked registration and unauthorized writes, consent, input validation, owner isolation, expired sessions, restart persistence, SQLite backup and reopen, deletion, and logout.
- The live port 8001 report endpoint exported English and Hindi-heading samples. Both contained three A4 pages using the original checksum-verified master. The seal, rules, fixed decorative serial and disclaimer were retained. Report fields were positioned in the safe area with no scaling. Detailed report prose remains English.
- Retired Horizon routes return 404 on the isolated candidate. Local port 8000's source and response were checked against the original backup.

## Release hold

The existing Vercel production adapter is outside this isolated launch configuration. Hosted storage, Supabase Auth and email, tested production row policies, consent and recovery approvals, and verified zero-cost commercial hosting remain open. A draft owner-scoped Supabase schema is in `preview/sql/order005-draft.sql`. It has not been applied or verified against a Supabase runtime. No remote migration was run. Greenhouse and Lever listing APIs remain candidates pending source permission and open-listing verification. LinkedIn requires authorized scopes and metrics. Astrology calculations remain synthetic until a licensed reference-verified engine and interpretive rules are approved. Full localization, Safari, physical touch, OS reduced motion, and live GPU context recovery remain open.
