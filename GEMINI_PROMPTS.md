# Prompts for Gemini

## Open the project

> Use the imported or opened `tovenza` project. Read `GEMINI.md`, `README.md`, and `package.json` before editing. Treat the files as the source of truth and keep the current Tovenza build as my baseline. If you can run local commands, run `npm test`, start `npm run demo` on a free loopback port, and verify the Aperture, the scroll sequence, one Venture, and the two demo roles. Give me the local URL and tell me where to find the demo passwords in my terminal. If you're working from a chat import, tell me which commands to run from the extracted project directory and which files I should open. For an existing local session, reuse the running server when it serves this working copy. Make any edits I request below directly in my working copy if your tools allow. Otherwise provide a patch with paths relative to `tovenza`.
>
> My first change is: [describe what you want here].

## Describe a change precisely

> Implement this change in Tovenza: [what should change]. I should be able to see it on [page or route] and verify it by [expected result]. Update any related assets, content, backend code, or tests needed for the change. Use the existing project conventions where they fit. Test the result, name the changed files, and tell me what to try in the local preview.

## Example edits

- Make the first homepage ribbon turn slower and reduce the amplitude on mobile. Verify forward and reverse scroll and **Pause motion**.
- Change a Venture’s copy and add a matching enquiry field. Verify the new field persists and appears in Operations.
- Make the Fashion gallery easier to browse on a small screen. Preserve sample inventory labels and verify the shortlist and comparison.
- Add an operator filter for enquiry categories. Verify both the filter and member access restrictions.

If you want Gemini to study the original motion, attach `references/scroll-motion-reference.mp4` separately and ask it to compare the scroll timing, layering, and continuity with `public/scroll-story.mjs` and `public/story.css`.
