# Order 005 — product intelligence & production readiness
20 December 2026, IST. Status: **GO for isolated engineering; HOLD for public release.**

## Evidence and changes
- Existing branch development/goat-master-build, Order 004 base b778dcf. No new repository or branch.
- Fresh Node 26.14.0 suite: 19 passed, 0 failed, 1 skipped (optional Swiss-style ephemeris). Node 24 deployment target remains untested.
- The Career record validator now uses the Asia/Kolkata calendar, filters duplicate tracking-link variants and rejects credential-bearing/non-standard-port links. The regression exercises the IST midnight boundary. This filters already-checked records; it does not authenticate their provenance or prove a vacancy is live.
- Local engineering dashboard updated with Order 005 gates. No visual changes to the homepage, hand or Horizon layouts; no production code or deployment change. Current preview reads the dashboard at request time; the runtime module needs a normal isolated preview restart to pick up code edits if an old process is running.
- Existing non-preview platform tests explicitly exercise the inherited five legacy horizons. api/index.mjs defaults to /tmp/tovenza/tovenza.sqlite, not durable hosted storage. Neither is acceptable for the new release; actual public production route behavior was not inferred from these tests.
- Original localhost:8000 and preview localhost:8001 returned HTTP 200 during read-only checks. No edits to the original source.
- Supabase connector: existing approved project is active/healthy in Mumbai; public schema has zero application tables. Vercel connector: project visible, billing plan not verified. No remote database changes or credentials disclosed.

## Provider decisions
| Scope | Candidate / action | Release gate |
| --- | --- | --- |
| Career jobs | Permitted employers' Greenhouse Job Board GET and Lever Postings feed; in the meantime manually curate official apply URLs from authorized sources. | Confirm collection/reuse terms per employer; retrieve stable posting ID, role, employer, official HTTPS apply URL, actual checked/open timestamp and source. Fail closed on expired, unavailable, duplicate or unverified records. Show 0–10 verified per IST day; never pad with fixtures. |
| LinkedIn | Founder-supplied posts and metrics; source-linked general industry news; review-only drafts. | Authorized product, OAuth scopes, use case and available metrics must be verified. No platform-wide trending/comment-view ranking claims, restricted scraping or auto-publication. |
| Astrology | Astronomy Engine (MIT) is an evaluation candidate; existing Swiss-style optional CLI remains disabled. | Confirm license, reference numerical positions by coordinate frame/time scale, version and method; Lahiri ayanamsha, mean nodes, ascendant, whole sign houses, D9, degree/strength/yoga rules need independent validation. |
| Authentication/data | Existing Supabase project; create a local-only migration and synthetic tests first. | No remote migration unless expressly approved. Default-deny RLS, least privilege, secure sessions, no privileged browser key; auth mail provider verified before public signup. |
| Hosting | Vercel existing plan unverified; Cloudflare Workers Free candidate. | Verify commercial eligibility, acceptable limits and supported runtime. SQLite/node:child_process/server semantics require explicit compatibility or adapter tests. Zero incremental spend; no DNS or deployment changes. |

Research references (20 Dec 2026):
- Greenhouse: https://docs.greenhouse.io/job-board and https://support.greenhouse.io/hc/en-us/articles/10568627186203-Greenhouse-API-overview
- Lever: https://github.com/lever/postings-api/blob/master/README.md
- LinkedIn: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview?view=li-lms-2026-11
- Swiss Ephemeris: https://www.astro.com/swisseph/swephinfo_e.htm (dual AGPL/pro licensing; neither proprietary use nor source publication assumed approved).
- Astronomy Engine MIT: https://github.com/cosinekitty/astronomy/blob/master/LICENSE
- Supabase free tier/limits: https://supabase.com/pricing ; default mail flow restrictions: https://supabase.com/docs/guides/auth/testing-auth-flows ; row security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Vercel eligibility: https://vercel.com/legal/terms ; Cloudflare free Workers limits: https://developers.cloudflare.com/workers/platform/pricing/ ; node compatibility: https://developers.cloudflare.com/workers/runtime-apis/nodejs/

## Next engineering—not another redesign
1. Build isolated candidate entry point with exactly Home (Login/Explore), Career, Astrology, Learning & Business and necessary approved support routes. No five legacy Horizon routes; assert removed URLs are 404, not merely hidden. Keep original logo, editorial tokens and original animated hand on the three landings. Never expose the development engineering route publicly.
2. Build local data/auth seam: synthetic users, career analyses + draft approval state, birth profiles + reports, learning progress and read-only job cache. Schema with owner IDs, constraints, RLS, scoped grants, delete/export, consent and timestamps; exercise restart persistence, separate-account access denial, anonymous denial, logout/expiry, malformed inputs, backups and server-side abuse controls. Existing local SQLite test is useful but not hosted persistence proof. No remote writes. Prefer Supabase Auth and avoid competing credential stores. Default hosted email delivery has restrictions; inbound forwarding does not supply outbound SMTP.
3. Source permissions and real provider fixtures: no network-backed adapter activation until documented approval. Treat source outage as empty/last-known stale data, not verified current jobs; never auto-publish LinkedIn.
4. Reference-check chart math with at least 20 synthetic cases, including IST and DST time zones, ambiguous input, chart boundaries, leap dates, ascendant/node positions and D9 boundaries. Separately validate classical interpretation rules and report provenance. Astronomical precision does not establish predictive accuracy; prediction/reason cards are traditional interpretations, never guarantees or high-stakes advice. Cover past five years, current period, future five years, both period granularities, and print output with authentic decorative TOVENZA logo, not legal stamp paper.
5. Complete English/Hindi across Career and Astrology; English/Hindi/Hinglish across Learning, including actual content, assessments, errors, report strings and labels. Other locales explicitly unsupported until validated. Extend skill/business deep dives against the original spec.
6. Test Node 24, Safari, real touch, OS reduced motion, live WebGL context recovery, accessible keyboard/contrast, desktop/tablet/mobile screenshots, security and release routing. Confirm durable storage, valid licenses and commercial hosting. Refresh dashboard with evidence only. Exact original master and port 8000 remain protected; no push, public signup, spend or deployment until founder releases HOLD.

## Provider actions requiring founder
Only if necessary: confirm existing Vercel commercial eligibility or approve a verified zero-cost compatible host; confirm/complete LinkedIn authorization; approve any application schema migration or email sender configuration after local review; approve licensing or spending only if no compliant free option works; explicit final release approval. No secrets in chat. No deadlines extended.

## Founder-approved report stationery — 20 December 2026
The latest supplied TOVENZA-Creative-Stamp-Paper.pdf is now the mandatory branded report stationery master, preserved in `preview/report-templates/` (see README for checksum and use). Integrate it into Astrology PDF exports without altering the source file or covering the seal/disclaimer. For other formal TOVENZA report PDFs use the approved master unless the founder specifies otherwise. Report overlay and multilingual print verification remain pending.
