# Roadmap

## Done 2026-12-24: playable on tablets and phones

Stick, buttons, layouts for small screens, automatic graphics level, landscape only, installable as an app. [`README.md`](../README.md#on-a-phone-or-a-tablet) says how to play, `scripts/verify/touch.mjs` how it is tested.

Still open:

- **Measure on real devices.** There are no frame rates or loading times from real phones and tablets yet, only from Playwright's Chromium and WebKit. The first visit may take longer there, because the browser has to compile the shaders.
- **Lighter models.** The menu no longer waits for the whole download (LOAD in [`feature-backlog.md`](feature-backlog.md)), but the models themselves could still shrink: see PACK there.

### 2026-12-29 · Blows under the right thumb

When a button covers an attacker or an incoming shot, the blade that already warns of off-screen blows now points to it. The warning leaves the camera alone. The marks tests cover phones and tablets, switching controls and the brief appearance of a button for a ring.

## Done 2026-12-24: three languages

Vietnamese, Chinese and English are kept fully apart, with one language on screen at a time. [`README.md`](../README.md#vietnamese-chinese-or-english) says how to use it, the words are in `src/i18n/`, and `scripts/verify/tongues.mjs` tests it.

To add a language: write one more file of the type `Words`, declare it in `src/i18n/index.ts`, add its fonts at the top of `src/styles.css` and a `manifest` file in `public/`.

Still open:

- **A human reader.** The Chinese text needs somebody fluent in Chinese to go over the wording.
- **Fonts on Windows and Android.** The layout has only been tried with the fonts of macOS. Other systems fall back to a similar font, so text widths may differ a little.

## Next

Feature ideas with their scores, what the trailer shows and the game still lacks, and the result of every round are in [`feature-backlog.md`](feature-backlog.md).
