# GOAT Vision engineering handover

## Baselines

- Visual master is `~/Sites/tovenza-site`, served by the existing port 8000 process.
- Application baseline is `98a84dc8ee99d87aab14f70da451b81f925180a6` on `TOVENZA/Tovenza_New`. This was the remote main tip and matched the latest READY Vercel production deployment at audit time.
- Development branch is `development/goat-master-build`. The white editorial entry point is opt-in through `npm run preview`. Career and Astrology keep their existing resources behind their Horizon landing pages. Learning &amp; Business publishes the approved landing only. The dashboard and preview assets live outside Vercel's public directory.

## Source recovery

Two independent archives and their per-file SHA-256 manifests are in the sibling `tovenza-backups/20261219T085823Z` directory, alongside `restore-verification.json` with archive hashes. Keep both archives and manifests together. For recovery, verify the archive hash, extract it into a new empty directory, change into the restored source directory, and run `shasum -a 256 -c` with the archive's sibling manifest. Compare the recovered copy before making any decision about the live directory.

## Rollback

1. Stop only the preview process. Use Ctrl+C for a foreground run. For the detached handover process, check which PID is listening on port 8001 and confirm that its working directory is this clone before sending SIGTERM. The port 8000 process and production are independent.
2. To restore the baseline for comparison, create a disposable worktree from the pinned SHA with `git worktree add --detach ../tovenza-goat-baseline 98a84dc8ee99d87aab14f70da451b81f925180a6`. Inspect its status and launch it on its own loopback port if needed. Keep the development branch and its commits for review.
3. To undo the build in the isolated branch, apply a normal revert commit for the integration commit. Verify the diff and tests before continuing.
4. A future production rollback would require separate authorization. Record the then-current Vercel deployment ID, SHA, domains, and database migration state before any release. Restore the prior verified deployment and confirm the public domain routes and headers. Review any schema rollback separately to preserve data.

## Release gates

The local preview has an in-memory store, disables analytics, refuses account access through sign-in and registration, and rejects all write methods. Signup shows an unavailable message and contains no data fields. The normal application entry point and the production adapter are outside preview mode.

Before accepting real submissions, verify an authorized durable store, server-side validation, duplicate handling, failure recovery, and access controls with synthetic records. Confirm the current Vercel plan is eligible or choose a verified zero-additional-cost host. Cloudflare's Free limits warrant evaluation if the existing Vercel plan is ineligible. No DNS, cloud resources, or billing settings are required for this local preview.

## Verification

- 13 automated tests passed, zero failed, and the optional ephemeris integration test skipped on the available Node 26.14.0. The baseline targets Node 24.x.
- The in-app browser verified the 1280 px white hero and active WebGL hand, 390 px layout, Explore and Horizon navigation, keyboard containment and focus return in both dialogs, and the career filter. A script-blocked browser run rendered the static hand and navigated to Ventures through Foundations.
- Both originals matched the backup manifests after the build. The still-running port 8000 server returned the original bytes for both pages, the effects script, and the hand image.
- Browser checks remain open for physical touch, Safari, OS reduced-motion switching and live GPU context recovery. Re-run the suite under Node 24 before any release.

## Next batch

Close the device and Node 24 checks first. Then verify eligible hosting and, under separate authorization, add durable signup persistence and abuse controls with synthetic test records. Keep signup disabled until its end-to-end success and failure cases are verified.

## Founder directive: three Horizons

Routes in the isolated preview are Career, Astrology, and Learning & Business. Each landing uses the original homepage composition and the shared renderer, shaders, motion, and glass controls. Legacy Horizon routes are outside the preview's visible scope and return 404. Live signup and writes remain disabled. The `tovenza-horizon-parity` evidence directory alongside this clone contains matched 1280 px and 390 px screenshots of all three pages and the port 8000 master, plus recorded geometry and interactions.
