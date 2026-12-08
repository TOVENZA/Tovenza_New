# Tovenza project context

Tovenza is a founder-led digital institution rooted in India. The tagline is *Beyond Business. Built to Endure.* This repository is the working local version 0.3.0 with a demo launcher added for this handoff. The application uses Node.js ES modules, server-rendered HTML, CSS, browser JavaScript, Canvas 2D, WebGL, and SQLite through `node:sqlite`. Start in this folder.

## Run and verify

- `npm start` starts an empty or previously used local workspace. It binds to `127.0.0.1` and uses port `4173` by default.
- `npm run demo` seeds a separate database if needed and starts the same application. It prints the fictional member and operator passwords locally on first run. Use `fixtures/demo-data.json` for changes to the demo.
- `npm test` uses temporary databases and loopback ports. Use Node.js 24 or later. A configured `TOVENZA_TEST_SWETEST` executable adds the optional chart test. Keep local credentials and runtime data out of commits.
- Use a fresh browser page or reload after editing. Restart the server after changes to server modules and templates. Verify the real user journey as well as the tests.

## Where to work

- `src/content.mjs` is the source for foundation and Venture copy, enquiry fields and categories, career resources, the Fashion design studies, the Real Estate checklist, and search entries.
- `src/views.mjs` holds rendered page layouts, links, forms, and reusable HTML. Edit this file for structural changes.
- `public/style.css` holds global typography, colors, layout, and responsive rules. `public/story.css` styles the homepage narrative.
- `public/scroll-story.mjs` controls the champagne ribbon path, twist, lighting, artwork drift, and mobile rendering. `public/scene.mjs` renders the Aperture WebGL lighting and refraction. `public/motion.mjs` and `public/main.mjs` coordinate the Meridian, Venture cover motion, browser interactions, and motion preferences.
- `public/media/` holds optimized site artwork and bundled fonts. `ARTWORK.md` records the image prompts and paths. The handoff’s sibling `references/` folder has the founder brief, motion reference video, and original-resolution artwork in `source-art/`. Attach or open those files explicitly if needed for the requested change.
- `src/server.mjs` handles routes, form validation, access checks, and response headers. `src/store.mjs` defines SQLite migrations, ownership rules, state changes, notification outbox, analytics, and audit data. `src/security.mjs` handles password hashing, session cookies, and request limits.
- `src/ephemeris.mjs` connects the optional chart calculator to Swiss Ephemeris. `src/integrations.mjs` defines the disabled financial integration. `src/admin.mjs` is the local operator-role command.
- `test/platform.test.mjs` exercises public routes, account boundaries, workflows, persistence, optional calculations, and motion geometry.

## Current baseline

- The Aperture uses koi and skylight artwork with a WebGL layer. **Explore** starts the homepage scroll story at `/#journey`. The scroll-driven ribbon spans the Institution and Ventures scenes and reverses with scroll direction.
- The Living Meridian has four foundations. The five current Ventures are Recruitment, Career, Astrology, Fashion, and Real Estate.
- Member accounts have profiles, enquiries, and notifications. Operators can manage status changes and notes. Request ownership and operator authorizations are checked by the app and tested. WebGL and the ribbon progressively enhance ordinary links and content. The site respects local and system motion preferences.
- The chart engine is optional and is checked against a reference chart when enabled. Birth inputs are transient. Fashion inventory and the seeded accounts and enquiries are fictional examples.
- The project is configured for loopback validation. Live payment operation and public deployment require the founder’s explicit authorization. Preserve factual business claims and sample-data labels.

Apply the current user’s edits to the relevant source, data, or assets. Treat the baseline as context for the change. Keep unrelated behavior working, update documentation for changed setup or flows, and report the files changed and the verification performed.
