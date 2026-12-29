# Property studio
A content studio for property agents: raw clips in; hooks, captions, edited video, posting reminders and results out.
It is a claude.ai artifact, "My studio", made of plain JavaScript modules in `site/`. There is no build step.

## Rules
- After every change: run both tests, then show the owner and wait for a yes. After the yes, push to `main` and publish the same version to the live page, so the two always match.
- Publish in patch mode. The `speech/` model files (about 110 MB) live only in the artifact and must never be removed.
- Saved projects must keep opening. Add fields; don't rename or remove them.
- Never invent facts, numbers, prices or agent details, in the code, prompts or samples.
- Everything Claude returns goes through `checkPlan` or `tidyHook`, and through `esc()` before it is shown.
- This repository is public: no secrets, client footage or personal details.

## Files
- `app.js` pages and editor. `engine.js` draws a frame. `player.js` plays and records. `store.js` saves. `speech.js` captions, on the device.
- `prompts.js` what Claude is asked. `plan.js` checks answers and makes scenes; it also holds the editing styles. `assist.js` calls Claude.
- `slides.js` slide layouts, looks, checks and zip. `maker.js` the carousel and story designer. `remind.js` reminders. `change.js` turns a plain-words request into checked steps on a copy of the project. `planner.js` the content plan page, with its topics and checks in `ideas.js`. `motion.js` holds what lands with the voice (word-by-word captions, stretched titles, picture numbers, drawings, photos across the top, typed labels, stacked lines); every moment is placed by finding the exact words in the captions, so nothing shows that wasn't said, and a photo must be one the agent added. It is used by the Presenter tour and Room by room edits in `plan.js`. `cutout.js` and `person/` put words behind a person, on the device.
- `guides.js` the filming plans on the home page: eight kinds of video, each shot with how to film it and what to say. Facts go in as `{area}`, a missing one shows as a gap, `___` is for the agent. Never write a made-up fact or figure in a line. `guide.js` is the screen. A plan lives in `project.guide` until `done`, then `editGuide` in `app.js` starts the automatic edit and `planNote` tells tinybiscotti what each clip was filmed for.
- Hooks from the vault and reels from the content plan always open a filming plan, never a single line. `TEMPLATES` in `data.js` are empty layouts, folded away on the home page.
- `templates.js` the style gallery, neat to bold. The picked style is saved as `brand.edit`, is asked for before the first upload, and always leads the three versions (`versionsFor`). A new editing style must be added to a shelf there.
- `brief.js` reads "How should it feel?" and the typed wishes into pace, pauses, length and styles. Kept in `project.asked`.
- `tidy.js` cuts pauses, ums, repeats and restarts out of the lines before planning, using the quiet gaps in the sound (`project.quiet`).
- `build.js` the "Building" caption look used by Grand tour: words stack as they are said, then clear together. `cut.js` cuts a scene in two.
- `results.js` compares versions. `hooks.js` hook vault. `data.js` formats, fonts, looks and templates.

- `props.js` what appears around the presenter (photo wall, folder, map, circling photos, crayon word, star list, checklist, little window, black and white). Its items must be said, and its pictures come from the agent's own photos or stills of their own clips. `effects.js` the Add an effect list: a new effect goes there, never as another button in the panel.
- `moves.js` how photos move (push in, pull out, slide, rise, to a detail). It only travels across the agent's real photo, so the home stays true. Every photo gets a move, except in swipe posts. Higgsfield was considered and is on hold until its connector signs in.
- `faces.js` finds the presenter's head in each clip, on the device, then centres them and keeps captions off the face.
- `follow.js` keeps an arrow on the thing it points at while the camera moves.
- `phrases.js` the selling words agents use here ("full height", "ensuite", prices, sizes, tenure), stressed by itself wherever they are said, one for each caption line, plus claims to check before posting. Praise ("stunning") is never stressed.
- `timeline.js` the coloured timeline, film frames, sound wave and script beside the preview.
- `tour.js` the home tour rules, for editing styles marked `tour`: one order, key facts first, price last, the place name as a big title right after "Welcome to", each room named once in colour. Only when the plan says the video is a home. Facts and prices are shown only if they were said or typed in.
- `storyboard.js` the storyboard. A video is never made before the person has seen it, and they always get three, in different editing styles, kept in `project.versions`. `trio()` in `app.js` picks the styles.
- `openers.js` first lines to say, for a home, teaching, or a day in the agent's life. Lines are our own words, with no numbers.
- `preview.js` the moving samples of each editing style in the Edit tab. A new editing style needs a sample there.

## The editor
One main button: "Edit my video" reads the speech first if it hasn't been read, then edits. It must show without scrolling at 1280 by 860. Things to check go at the top of the Edit tab. Extra tools fold away below. Only the chosen or pointed-at sample moves, and none move when the device asks for less motion. Use the frontend-design and interaction-design skills when changing the editor.

## Test
- `npm test` for the logic.
- `NODE_PATH=$(npm root -g) node test/browser.mjs <clips folder> <screenshots folder>` for the video flow, `browser2.mjs` for the designer, calendar and reminders, `browser3.mjs` for motion, `browser4.mjs` for the content plan and splitting a talk into parts, `browser5.mjs` for changes asked for in words, `browser7.mjs` for moving photos, `browser6.mjs` for the Presenter tour (add `<fonts folder or -> rooms` for Room by room, or `show` for Show and tell, storyboards, effects and openers). Run them at the same time. They need `talk.webm` (14s, with sound), `kitchen.webm` (6s), `person.png`, `house.jpg`, `presenter.webm` (14s, someone standing, with sound), `living.jpg` and `mall.jpg`. Reference videos agents send are for studying the style: never put them, or people in them, in this repo. Claude's answers are stand-ins, so it doesn't judge the writing.

## Design direction
Avoid what typical agent posts do: big SOLD stamps, pale text on busy photos, clashing colours, headshots and stickers over the room. The photo leads; status is a small tag; colours come from the photo or a white page.
What works for agents: one named area or kind of owner, one clear opinion, one real question, one home shown properly. The planner never suggests award posters or income claims.

## How the owner wants work done
- Keep the studio easy: one obvious next step on each screen, and extras folded away. If something is added, look for something to fold or remove.
- When making any reel or video, show a storyboard first. Then always make three, in different styles or templates, to choose from.
- Never swap a shot the presenter is in for a photo. Follow the original footage, above all when they are showing the home; photos go beside them.
- Name features with "Point it out": an arrow on the thing itself, the selling words ("full height") big, and it all leaves when the words or the shot end. Nothing hangs on after it has been said.
- Never zoom into or crop footage unless it is needed. Nobody may be pushed out of the picture or made blurry. Video gets no automatic zoom, and a clip that would lose more than a fifth of its picture is shown whole. Comparisons use the full frame of the test video.
- Fonts live in `FONT_SETS` (`data.js`) and in the link in `index.html`; add a font to both, and to `ONE_WEIGHT` if it has one weight.
- Colours are picked from the short set in `COLOURS` (`data.js`), never a full colour picker.
- In the studio's own words the helper is called "tinybiscotti", in lower case, never Claude. Code names such as `window.claude` stay.
- After every change to how videos are edited, show the owner a before and after made from their own test video: the original, the studio before the change, and the studio after it, playing in step. `test/compare.mjs` makes them. The test video is saved in the live studio (its one video asset), never in this repo. It is another agency's reel, so it is for private comparison only. Say plainly what got better and what is still weaker than the original.
- Use HyperFrames (`npx hyperframes`), ffmpeg and yt-dlp when working on My studio: HyperFrames to compose and render demo videos, ffmpeg to inspect and convert, yt-dlp to fetch a reference the owner links to, for study only. They are working tools: install them outside this repo, and never ship downloaded footage.

## Reference videos
- When the user uploads or links a video as a good example, use the `reference-breakdown` skill (`.claude/skills/`): break down the hook and storyline, then give three ideas for property agents.
- Other skills to reach for: `ffmpeg-skill` (cuts, sound, exports), `shorts` (long video into short clips), `ghost-editor` (talking to camera reels). Our own rules win over theirs: no cropping or zooming, storyboard first, three versions, and never post anything.

## Effects follow the voice
- Every effect goes through `voice.js`: its words are what is being said, it arrives with them and leaves when they've been said. Nothing may stay on after the talk moves on, unless someone set the time by hand (`auto: false`).
- `amount.js` keeps effects on screen for the share someone picked (a few, about half, lots; half by default). It never adds a word that wasn't said, never overlaps two effects, and never touches one made by hand (`by: "hand"`).
- The name after "welcome to" (a street, condo or area) is always stressed: bold, in the accent colour. `welcomed` in `phrases.js` finds it.
- **Never show the same words twice.** An effect replaces the words it shows: `once.js` takes them out of the caption, and `baked.js` covers them where the video came with captions in its picture. A video with its own captions doesn't get the studio's as well, unless someone asks for them (`ownCaps`).

## Style someone chose
- Captions use the `duo` look ("Clean"): big close-set lines in warm white, the selling phrase on its own line in see-through teal, joining words lighter and key words bold. It is the default everywhere.
- Captions come in as a chunk of 2 to 4 words (`chunksOf` in `motion.js`), never word by word, so they don't pull attention from the home. They keep one height for the whole video (`steadyCaptions` in `faces.js`) and move only for a shot where they would cover a face. No effect may cover the presenter's face either.
- Big numbers have commas: 3,000 and 3,000,000 (`thousands` in `numbers.js`). Years, phone numbers, postcodes, unit numbers and licence numbers don't. New code that writes words on screen must go through it.
- A name or selling phrase is never cut over two captions (`wholeNames` in `phrases.js`). A word leaves when it has been said: the speech tool stretches the last word of a sentence over the pause after it, so use `saidBy` and `lineEnd` (`motion.js`), never the raw end time.
- Photos in one group (orbit, wall, folder) are all different. `variety.js` drops look-alikes and fills the gaps with other photos, then stills of the rooms from the video. Show fewer cards rather than repeat one.
- No shadow, glow or blur behind `duo` captions: they asked for it gone. On very bright pictures the white words turn dark instead. When the studio's captions replace the video's own, nothing of the old words may show, coloured lines included.

## Effect sounds
- `sounds.js` makes every sound from maths, on the device. Never copy sounds out of a reference video or an app's library. Pairings the owner asked for: handwriting with a pencil, typed words with a keyboard, flashing words with camera clicks, wavy words with a magic chime, words that slide in with a whoosh.
- A sound starts and lasts with its movement (`soundTime`). `l.sfx` holds a choice made by hand, "none" for silence, and `P.sfx` the volume for the whole video. Voices stay louder than effects.

## The bar for a first draft
The owner's goal: someone uploads raw footage and gets a video they can post with little or no editing. Anything left to fix, they type in plain words and it is done exactly.
- Uploading (`upload.js`, `rawDialog`): pick from the gallery, drop files, and take several at once, added to as often as they like before starting. Whenever clips are added to an open video, `askWords` offers to caption only the new ones, in the same look as the others. Every new way to add clips goes through `addClips`. Check with `test/browser8.mjs`.
- Anything a button can change, a typed request must be able to change too. A new control in the editor means a new step in `change.js`, a line in `changePrompt`, and a check in `test/browser5.mjs`.
- When a request shows a lasting taste, the studio offers to remember it (`brand.taste`, shown in My brand). Every plan and every change reads that list. Nothing is remembered without a tap.
- Keep the editor calm: one gallery, few words, sensible defaults. Put a new effect in the gallery before adding a new panel.

## Between rooms (`transitions.js`)
- `TURNS` holds every way to start a scene, with its length and sound. `scene.enter` keeps the key, so old names stay.
- `turnRooms` adds one only where the talk moves to another part of the home or the footage changes, never the same twice running, never within 3 seconds of the last.
- A jump of more than 4 seconds inside one clip counts as a change of footage (`leap`).
- Blackout is an out-of-focus shadow. Don't draw a hand or a skin colour.

## Raw footage gets a full edit
- Upload order: style (first time only), clips, how it should feel, then captions, plan and storyboard run by themselves. Never stop at captions.
- If tinybiscotti can't be reached, `simplePlan` picks the lines so there is still an edit, and the storyboard says so.
- `neat-v1` has captions only, low on the screen. No text, effects or pop-ups, whatever the plan says.
- A window reused for the next step must ignore the last one's late `close` event (`if (dlg.open) return`), or the new step is cancelled.

## Stop the scroll
Pop-up photos, slide-in photos, floating things, curved words and a hollow title. An automatic edit uses one in the first 5 seconds and never the same one twice. Stickers (`stickers.js`) are drawn by us and set a mood. They never claim to show the home.
