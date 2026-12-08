# Tovenza handoff

This package contains the current runnable Tovenza source, web-ready artwork and original PNGs, fonts and licenses, tests, SQLite schema, editable demo records, founder brief, and motion reference video. The build is version 0.3.0 with a handoff-only demo launcher.

## Run the website

1. Extract the archive. Install Node.js 24 or later if needed. [Official Node.js downloads](https://nodejs.org/en/download)
2. In Terminal or PowerShell, enter the extracted `tovenza` folder and run the following.

   ```sh
   node --version
   npm start
   ```

3. Open [the Aperture on your computer](http://127.0.0.1:4173/). Click **Explore** and scroll to see the ribbon pass through the Institution and Ventures.

The app uses Node.js and its built-in SQLite. It needs zero npm packages and no Google API key. The URL becomes available on the computer running the server. Use [Web links](WEB_LINKS.md) for the page-by-page tour.

### Try it with sample records

With the regular server stopped, run `npm run demo` from `tovenza`. It creates a separate SQLite database on its first run and prints randomly generated passwords for a fictional visitor and operator. Open [Sign In](http://127.0.0.1:4173/sign-in), then use the visitor to see enquiries and notifications or the operator to open [Operations](http://127.0.0.1:4173/operations). Demo edits persist across restarts.

The seed source is [fixtures/demo-data.json](tovenza/fixtures/demo-data.json). Edit it before the first run. To reseed later, stop the server and move the existing demo database aside before starting the demo again. Runtime files are at `data/tovenza.sqlite` for a clean workspace and `data/tovenza-demo.sqlite` for demo mode.

### Run the checks

Run `npm test` in `tovenza`. The optional ephemeris test is skipped in a basic install. For calculated D1 charts and the ephemeris test, follow [the optional setup in the project README](tovenza/README.md). The pinned ephemeris must be built or supplied on the recipient’s machine. [Swiss Ephemeris documentation and licensing](https://www.astro.com/swisseph/swisseph.htm)

## Use Gemini to understand or change it

**Gemini in the browser.** Open [Gemini](https://gemini.google.com/), choose **More uploads → Import code → Upload folder**, and select the extracted `tovenza` folder. Paste the [starter prompt](GEMINI_PROMPTS.md). For visual feedback on motion, attach `references/scroll-motion-reference.mp4` as a separate video. Apply Gemini’s returned patch to the local project and run it with Node.js. [Google’s code folder and attachment guide](https://support.google.com/gemini/answer/14903178)

**Direct editing with Google AI Pro.** Use [Google Antigravity](https://antigravity.google/download/), sign in, and create a project with **Add Folder** pointing to the extracted `tovenza` folder. Choose **Local mode** for editing those files directly. Antigravity reads the project’s [GEMINI.md](tovenza/GEMINI.md). Paste the starter prompt, then describe the files, pages, or effects you want changed. Individual Google AI Pro access moved from the older Gemini CLI to Antigravity. [Antigravity setup](https://antigravity.google/docs/getting-started/?tab=app) · [Workspace instructions](https://antigravity.google/docs/learn/prompting/) · [Google’s migration announcement](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/)

## Package contents

- [Project guide](tovenza/README.md) covers the implemented features, commands, database, and chart engine.
- [Gemini context](tovenza/GEMINI.md) maps every editable part of the project to its source.
- [Web links](WEB_LINKS.md) lists the route map, local APIs, tool downloads, and primary references.
- [Artwork notes](tovenza/ARTWORK.md) include the original generation prompts and image locations.
- [Engineering controls](tovenza/CONTROLS.md) document the local security and QMS readiness evidence.
- [References](references/README.md) include the original mandate, the supplied scroll-motion video, and the seven original artwork PNGs in `references/source-art/`.
- `SHA256SUMS.txt` inventories the packaged files and their checksums.

The shared data is the editorial content in the source and the synthetic demo fixtures. Each computer creates its own database. The original workstation’s runtime databases, credentials, sessions, and browsing data are outside this package.
