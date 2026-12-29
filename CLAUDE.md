# Property studio
A content studio for property agents: raw clips in; hooks, captions, edited video, posting reminders and results out.
It is a claude.ai artifact, "My studio", made of plain JavaScript modules in `site/`. There is no build step.

## Rules
- After every change: run both tests, then publish the changed files to the live page. The owner wants every change live straight away.
- Publish in patch mode. The `speech/` model files (about 110 MB) live only in the artifact and must never be removed.
- Saved projects must keep opening. Add fields; don't rename or remove them.
- Never invent facts, numbers, prices or agent details, in the code, prompts or samples.
- Everything Claude returns goes through `checkPlan` or `tidyHook`, and through `esc()` before it is shown.
- This repository is public: no secrets, client footage or personal details.

## Files
- `app.js` pages and editor. `engine.js` draws a frame. `player.js` plays and records. `store.js` saves. `speech.js` captions, on the device.
- `prompts.js` what Claude is asked. `plan.js` checks answers and makes scenes; it also holds the editing styles. `assist.js` calls Claude.
- `results.js` compares versions. `hooks.js` hook vault. `data.js` formats, fonts, looks and templates.

## Test
- `npm test` for the logic.
- `NODE_PATH=$(npm root -g) node test/browser.mjs <clips folder> <screenshots folder>` for the whole flow. It needs `talk.webm` (14s, with sound) and `kitchen.webm` (6s). Claude's answers are stand-ins, so it doesn't judge the writing.
