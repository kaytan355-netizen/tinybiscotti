---
name: reference-breakdown
description: Break down a good reference video (hook, storyline, pacing, captions, effects) and turn it into video ideas for property agents. Use when the user uploads or links a video as a reference, or says "this one is good", "learn from this", "make something like this" or "give me ideas from this". Not for editing the user's own footage.
---

# Reference breakdown

Goal: say why the video works, in plain English, then give ideas an agent could film this week.

## 1. Measure it
OpenMontage's analyser does the measuring. It lives outside this repo (`~/openmontage`, AGPL): run it, never copy its code into `site/`.

    cd ~/openmontage && .venv/bin/python -c "
    from tools.analysis.video_analyzer import VideoAnalyzer
    r = VideoAnalyzer().execute({'source': '<absolute path or link>', 'analysis_depth': 'standard', 'max_keyframes': 20, 'output_dir': '<scratchpad>/reference'})
    print(r.success, r.error)"

If it is not installed: `git clone --depth 1 https://github.com/openmontageinc/openmontage ~/openmontage`, then a Python 3.11 `.venv` with `pyyaml pydantic jsonschema python-dotenv Pillow numpy requests scenedetect opencv-python-headless faster-whisper yt-dlp youtube-transcript-api`.
Without it, use ffmpeg: frames every half second for the first 3 seconds, then one a second, and scene changes.

Look at the frames yourself. The numbers do not say why something works. If the speech could not be read, say so; read burned-in captions from the frames, and never guess what was said.

## 2. Break it down
Keep it to one screen:
- **Hook (0 to 3 s):** the exact words, what is on screen, and which kind it is (`site/hooks.js` has the kinds).
- **Storyline:** a table with time, what is shown, what is said, and the job that part does (promise, proof, reveal, reason to act).
- **Pace:** number of shots, average length, where it speeds up or holds.
- **Words on screen:** which words are stressed, and how. Compare with `site/phrases.js`.
- **Effects and sound:** what they are, and which ones the studio already has.
- **Ending:** what the viewer is asked to do.
- **Why it works,** and one thing that is weak. Mark opinion as opinion.

## 3. Ideas
Give three ideas, each a different style and a different kind of video (listing, teaching, day in the life). For each: hook line, storyline in 4 to 6 beats, shots the agent needs to film, words to stress, which studio style and effects to use, length. Say which one to make first and why.

## Rules
- Borrow the structure, never the footage, script, music or branding.
- Do not invent facts, prices or results. Write [?] for anything the agent must fill in.
- Never claim an idea will go viral or bring enquiries.
- Storyboard first, and wait for a yes before making a video. Then make three versions in different styles.
- Reference videos, frames and transcripts stay in the scratchpad. This repo is public.
- If the reference shows an effect the studio lacks, name it and offer to add it.
