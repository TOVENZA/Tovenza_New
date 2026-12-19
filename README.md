# Tovenza

**Beyond Business. Built to Endure.**

Tovenza is a local full-stack validation build for a founder-led institutional group rooted in India. It includes The Aperture, The Living Meridian, five working horizons, and an operations workspace.

## Start locally

Use Node.js 24 or later. The base application has zero npm dependencies and requires no package installation.

```sh
npm start
```

Open [the local Aperture](http://127.0.0.1:4173/). The server binds to loopback. Use sample information for accounts and enquiries. Data persists in `data/tovenza.sqlite`, or at the path set with `TOVENZA_DB`. Copy `.env.example` to `.env` if local overrides are needed.

The handoff also includes `npm run demo`, which seeds a separate `data/tovenza-demo.sqlite` and starts the same server. It creates fictional visitor and operator credentials, displays their passwords once in the local terminal, and uses the records in `fixtures/demo-data.json`. Stop any server using the same port first.

For operations, register a sample account and grant it the operator role from the machine running the server. Sign in again after the grant, then open Operations from the account page.

```sh
npm run admin -- grant operator@example.test
npm run admin -- revoke operator@example.test
```

Notifications are delivered locally from a transactional outbox. The running server checks the outbox every 2.5 seconds. An operator can drain a batch with `npm run admin -- deliver` and inspect state counts in Operations. Each event is idempotent by ID. The worker backs off after errors and quarantines an event after five failures. Investigate quarantined jobs against a copy of the database before repairing a production implementation.

## Working experiences

- **The Aperture** presents the provisional koi rotunda with a lazy WebGL lighting and refraction pass. A photographic poster handles reduced motion, unsupported GPUs, and context loss. Rendering pauses when the document is hidden. The scene includes a persistent pause control for visitors who have motion enabled.
- **The Institution** presents Origin, Order, Prosperity, and Continuum along the Living Meridian. All four stations work without JavaScript.
- **Recruitment** records hiring briefs and employer onboarding enquiries with optional role and location fields.
- **Career** offers a filterable resource library and two guidance and profile review workflows.
- **Astrology** records report and human review interest. An optional local ephemeris enables a D1 chart and planetary positions.
- **Fashion** offers five labeled design studies, filters, detail pages, browser-local saved designs and comparison, and a brand participation enquiry.
- **Real Estate** provides a browser-local diligence worksheet and two structured research enquiries.
- **Workspace** provides local registration, sign-in, profiles, owned enquiries, notifications, operator queue, versioned status changes, draft and published notes, optional aggregate page counts, and audit events.

## Cinematic interactions

The Aperture continues into a single scroll-driven story. Choose **Explore** or scroll down to follow a procedural champagne ribbon from the pool through the layered Institution artwork and into the Ventures gallery. The ribbon and image layers follow the scroll in either direction. The page continues naturally and all destination links remain available when motion is paused or the canvas is unavailable.

The Living Meridian follows the active chapter with a morphing motif and enables proximity snap on larger screens. Its final reveal links the institutional foundations to capabilities available today. In Ventures, pointer hover and keyboard focus preview the five artworks and morph their frames. The selected cover animates into its horizon when the artwork is in view. The motion control on the Aperture and interior footer applies site-wide and respects the system reduced-motion setting.

## Optional D1 calculations

The chart workspace checks a Swiss Ephemeris reference calculation at startup. Supply an approved `swetest` executable via `TOVENZA_SWETEST`. The included script downloads and builds the pinned official v2.10.04 source locally. This requires curl, make, a C compiler, and a review of the vendor's applicable license terms before use outside local validation. No engine binary is bundled.

```sh
./scripts/build-swetest.sh
TOVENZA_SWETEST=data/swetest npm start
```

Open **Astrology**, then **Open the chart workspace**. The sample link fills a UTC date, time, and coordinates. The chart uses sidereal Lahiri, Moshier, whole sign houses, and the mean lunar node. It displays the ascendant, seven classical planets, and both nodes. The request is processed locally with a runtime and concurrency limit, and inputs and outputs are excluded from persistent storage and application logs. Local OS process inspection can see subprocess arguments while a calculation is running. Dasha, transit, interpretation, and human-review delivery remain separate work.

The installed program can be checked against the documentation and pinned source. [Swiss Ephemeris documentation and licensing](https://www.astro.com/swisseph/swisseph.htm) · [Pinned upstream source](https://github.com/aloistr/swisseph/tree/06678c788c5e944fae05c808113d55b88ece3733)

## Architecture and verification

- `src/content.mjs` contains the public content, horizon registry, searchable entries, allowed enquiry types, and workflow transitions.
- `src/server.mjs` serves HTML, validates requests, authorizes account and operator actions, and exposes read-only search and owned-enquiry JSON.
- `src/store.mjs` holds transactional SQLite migrations and named data operations. Foreign keys, prepared statements, application-level row ownership, unique submission IDs, and version checks enforce local data boundaries and consistency.
- `src/security.mjs` provides password hashing, opaque session handling, destination validation, and request limits.
- `public/main.mjs` enhances navigation, catalog discovery, saved designs, and the diligence checklist. `public/motion.mjs` coordinates the Meridian and covers. The Aperture loads `public/scene.mjs` for its WebGL scene and `public/scroll-story.mjs` for the continuous ribbon. Fonts are self-hosted with their OFL license files.
- `src/integrations.mjs` declares financial activation disabled. Future provider credentials and payment state belong outside the public application and require explicit founder approval.

```sh
npm test
# Include a real ephemeris round-trip when the pinned executable is available
TOVENZA_TEST_SWETEST=data/swetest npm test
```

The test suite starts a temporary loopback server and exercises component-level behavior, real SQLite persistence, public routes, forms for all five horizons, sign-in, ownership, operator access, state conflicts, content publication, and asset budgets. Local indexing is disabled by default. An HTTPS origin and explicit indexing flag prepare canonical URLs and a sitemap for a future authorized deployment.

## Repository discovery and asset handoff

The existing Tovenza repository and approved koi and skylight assets were unavailable. This build starts from an empty workspace. The new Aperture artwork and rendering are provisional and isolated in `public/media/aperture*.jpg` and `public/scene.mjs`. When the existing project becomes accessible, review and map the existing routes, assets, and data contracts before merging any of this implementation. The original project's framework, deployment, and working behavior were unavailable for inspection.

See [engineering controls and release evidence](CONTROLS.md) and [artwork prompts and sources](ARTWORK.md).

## GOAT Vision editorial preview

Run `npm run preview` for the white editorial site at [localhost:8001](http://localhost:8001/) and the local [engineering dashboard](http://localhost:8001/engineering). The preview runs on loopback with an in-memory store and rejects submission requests. Use `PREVIEW_PORT` to choose another free port. See [the engineering handover](preview/HANDOVER.md) for recovery and rollback.

The [global design system](preview/DESIGN-SYSTEM.md) and [visual audit](http://localhost:8001/engineering/design) document the white editorial shell and its responsive route coverage.
