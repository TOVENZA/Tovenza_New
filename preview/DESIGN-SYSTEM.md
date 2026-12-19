# TOVENZA global design system

The source is the white editorial homepage on port 8000. The isolated implementation serves the shared system on port 8001.

## Shared foundation

- **Surface and ink** use `#FAFAFA`, `#0B0B0B`, `#5A5955` and the original 14% black hairline. Ink and muted text meet WCAG AA contrast on the white surface.
- **Typography and identity** use Cormorant Garamond for editorial headings, Inter for interface text and the original outlined TOVENZA SVG. Interior views use the existing self-hosted font files.
- **Glass and controls** reuse the homepage pill radius, translucent stops, frosted filter, inset highlight and soft shadow. Functional controls keep a visible border, keyboard ring, 44 px minimum height for actions and 16 px form input text. The original pale RGB colors appear in interactive detail.
- **Motion and spacing** use the master ease and spacing tokens. The homepage keeps its hand interaction and Foundations keeps its original glass composition. The three approved Horizon landings share the original homepage canvas, hand assets, shaders, motion, wordmark and glass controls. Other interior routes prioritize the task and use restrained feedback. Reduced-motion rules stop cosmetic transitions.

## Adding a route

Use the existing editorial `page()` shell in isolated mode. It supplies the original logo, navigation, footer, skip link, and shared token and component styles. Horizon landings use the homepage template instead. Reuse the existing button, form, status, list, and section patterns. Add a route and any new state to the visual audit index. New layouts keep the shared surface, type, and controls while using the composition the task requires.

## Audit evidence

- The live [visual audit index](http://localhost:8001/engineering/design) contains the current approved URLs and states, including distinct search states, and synthetic protected or diagnostics views. The shared shell also covers redirects and application errors.
- The earlier 002-A screenshot gallery is in the sibling `tovenza-visual-audit` directory. It holds paired 1280 px and 390 px captures, named state captures, route metrics, and separate overflow checks at 320 px and 768 px.
- Within functional pages, existing approved photography and garment swatches retain their original colors. The surrounding surfaces, controls and typography use the white system. The homepage keeps the SVG wordmark and hand. Interior views use Cormorant heading text, editorial rows, functional forms, or report tables.
- Auth screens render with disabled inputs on the read-only preview. Customer, operator, and chart screenshots use the real view templates with synthetic data. Authenticated traffic, write workflows, and ephemeris runtime were outside the visual audit. The preview blocks writes and the protected routes still require access.
- No page-level horizontal overflow was observed in the browser at the four widths. Physical-device touch, Safari, and OS reduced-motion switching remain open. No new loading screen was needed for the current synchronous server-rendered routes.
