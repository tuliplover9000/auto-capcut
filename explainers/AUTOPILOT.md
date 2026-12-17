# Autopilot: one new episode per run, unattended

Run by the scheduled task `explainer-autopilot` (3 times a day). The run starts with
no memory, so this file is the whole brief. The working dir is
`C:\Users\zhrui\Code\capcut-autoedit\explainers` (Bash: `/c/Users/zhrui/Code/capcut-autoedit/explainers`).
Log every run (skips too) as one line in `posting/autopilot-log.md`:
`<ISO time> | <SKIP reason | BUILT #NN title | FAILED step: why>`.

The user approved this on 2026-12-13: build an episode, post it to YouTube (via the
autopost queue), draft it to TikTok, and notify them with the caption. They asked for it
to run only when they aren't using Claude heavily, so the gate in step 0 is binding.

## 0. Gate: stop early and cheaply when it isn't a good time

The numbers in THIS file win over any numbers quoted in the scheduled task's prompt.

Stop (log the reason, no notification) if ANY of these holds:
1. `posting/autopilot.lock` exists and is under 8 h old (another run is building).
   Otherwise create it now with the current time; delete it at the end of the run, also on failure.
2. Usage: call `mcp__ccd_session_mgmt__get_usage`. Skip if the **5-hour window is over 50 %**
   (the user is active) or **weekly is over 85 %** (save what is left for the user).
   Record both numbers at the start and at the end of the run in the log line
   (`usage 5h a%→b%, week c%→d%`).
3. Another Claude session was active in the last 30 min
   (`mcp__ccd_session_mgmt__list_sessions`; ignore this run's own session and other scheduled runs).

Override: if `posting/autopilot-force` exists, skip checks 2–5 (the user asked for a run
right now), delete that file, and go.
4. Backlog: `python scripts/autopost.py list`. Skip if 6 or more rows are not `YO:posted`
   (YouTube) (3 slots a day; building more only stacks up).
5. Already 3 episodes BUILT today in the log.

If `posting/autopilot-state.json` exists, a previous run stopped mid-build: resume it from
its `step` instead of starting a new episode.

While building, check `get_usage` again before every render. If the 5-hour window is over
85 %, write `posting/autopilot-state.json` (`{"id", "title", "step", "notes"}`), log
`PAUSED`, delete the lock and end the run. The next run resumes.

## 1. Pick the topic (about 15 minutes, keep it cheap)

1. `python scripts/autopilot_pulse.py` writes `posting/pulse.md`: TikTok views,
   YouTube views and top comments, retention curves (once signed in) and the last 5 episodes.
2. Read `RULEBOOK.md` section 0 and the topic rules. What wins on this channel is a
   **look-and-find challenge with a visible key, taught then tested** (Blood Spatter
   258k on TikTok; the chain reactions 9.9k–21k). Passive formats (story, fight, odds) flop.
3. Pick ONE topic using, in order:
   - a **comment asking for a subject or a sequel** (quote it in the log),
   - a **sequel or branch of the best recent performer** (same format, NEW outcome and
     mechanic: YouTube's "same situation, same outcome" policy makes repeats a
     monetization risk),
   - a **format borrowed from a viral Short in the niche**: search
     `python -m yt_dlp -J --flat-playlist "ytsearch15:<topic> puzzle #shorts"`, take the top
     result by views, run `python ~/.claude/skills/watch/analyze.py <url> --no-comments`, and
     name the MECHANIC to borrow (e.g. "3 suspects, 1 clue taught first").
     **Borrow the structure only.** Never reuse their footage, art, characters, script,
     voice, music or title, and never name or copy a specific creator's video. Our topic,
     script, art and sound are original.
4. Check demand: `python ~/.claude/skills/shorts-playbook/scripts/demand.py "<phrase>"` on
   2–3 phrasings; title the video with the phrasing people type.
5. Fill the Episode Brief from the `shorts-playbook` skill (all 9 slots). Rules facts must
   be right: cite sources in the fact ledger. If the topic has no demand or no visible
   key, pick another.

## 2. Build (reuse a proven engine; do not invent a new one unattended)

Clone the closest existing format and change content, not machinery:
- teach-then-test with A/B/C answer: `src/jungle/Jungle.tsx` (newest; has the camera rig
  `src/lib/rig.ts`) or `src/blood/`
- chain reaction / "what started it": `src/chain/` (e.g. `ChainBeach`, `ChainKarma`)
- find-it / observation: `src/rounds/`, `src/observe/`, `src/look/`
- rule ladder: `src/ladder/`

Steps (same as every episode; see RULEBOOK and memory notes in the repo history):
1. `episodes/<id>.json` (voices: see "The voice" below; do not set `voice`, `rate` or `flow`,
   lines an 8-year-old can follow, 6 s test window, answer at 70–85 % of runtime).
2. `python scripts/narrate_cast.py episodes/<id>.json` → timing (add `--keep` to re-cut without spending new takes); `node scripts/story-plan.ts episodes/<id>.json`.
3. Art: original SVG/TSX only (follow the `svg-craft` skill review: phone size, silhouette).
4. Music: `python scripts/house_music.py episodes/<id>.json --break <test start> <test end> --lift <answer word>`
   (house, loud and hype; music volume about 0.62).
5. Register the composition in `src/Root.tsx`; `npx tsc --noEmit -p .` must show no new errors.
6. Stills at phone size of frame 0, the test window and the answer: look at them.
7. Render `npx remotion render <Comp> out/<id>.mp4`, then the finish pass:
   ffmpeg `afade=t=in:d=0.03,loudnorm=I=-14.3:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.63:attack=1:release=80:level=false`,
   AAC 192k, video copied, into `C:\Users\zhrui\Capcut Video\Faceless Explainers\<NN> <Title> - <hook>.mp4`
   (NN = highest existing number + 1), plus a 720x1280 copy in `phone\`.
8. Gates, all must pass: `python scripts/rulecheck.py <id> <mp4> --answer <sec>`,
   `python scripts/mixcheck.py episodes/<id>.json 0.62`, then the **explainer-critic** skill. Fix every BLOCKER
   you can confirm by looking at the frame (the critic overcalls about half the time:
   verify each). At most 2 critic rounds.
9. If a MUST gate still fails after 2 fix rounds: do NOT post. Log `FAILED`, notify
   "Episode NN needs you: <reason>", keep the files, end.

### The voice (user's pick, 2026-12-17: "This is the voice")

- Two narrators, both built into `scripts/narrate_cast.py`: **main** (Algenib, gravelly tired
  detective) tells everything; **whisper** (Charon) only for lines that should be whispered.
  Mark those with `"who": "whisper"`: the creepy reveal, "look closer", the twist. Usually 2-4 lines,
  and none at all in a bright, funny episode.
- A whispered line can come out quiet: check the levels and add `"gain": 3` to `5` on that line if it
  sits more than 4 dB under the others.
- It uses 1-2 of about 10-15 free Google takes a day. If it prints "quota hit", write
  `posting/autopilot-state.json` (step: narrate), log `PAUSED voice quota` and end the run.
  **Never ship an episode with the old Andrew voice instead.**

## 3. Ship

1. Caption file `<same name>.caption.txt` next to the mp4:
   ```
   TITLE (YouTube):
   <title> #shorts

   CAPTION (TikTok / Reels / YouTube description):
   <1-2 lines with the hook + "I bet you picked <decoy>"-style line>
   <source line if facts are used>
   #tag1 #tag2 #tag3 #tag4 #tag5
   ```
2. YouTube (+ Instagram once connected): `python scripts/autopost.py add "<mp4>"`.
3. TikTok draft: `python scripts/tiktok_drafts.py add --front "<mp4>"` then
   `python scripts/tiktok_drafts.py push --n 1`. "HOLD" (5 drafts waiting) is fine: it
   stays queued and the 11:00 / 18:00 draft tasks send it later; say so in the notification.
4. Commit and push the code (episode JSON, src, Root.tsx), never `out/`, audio WAVs,
   `posting/autopost.json`, `posting/last_caption.txt`, `posting/pulse.md` or the log.
   Message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Remote `origin`, branch `main`.

## 4. Tell the user (all three, so it reaches the phone)

1. `SendUserFile` with the phone mp4 and the `.caption.txt`, status `proactive`, caption
   "New episode #NN ready: on YouTube at <slot>, TikTok draft in your inbox. Caption attached."
2. `PushNotification`: "Episode #NN <title> ready. TikTok draft waiting: paste the caption and post."
   (Neither of these reaches the phone from a scheduled run. What does: `tiktok_drafts.py
   push` itself sends an ntfy push whose body IS the caption, every time it drafts. Check
   its output says `phone   : caption sent (ntfy)`; if not, send the caption with
   `autopost.notify('TikTok caption', <caption text>)`.)
3. Phone push through ntfy:
   `python -c "import sys;sys.path.insert(0,'scripts');import autopost;autopost.notify('Episode #NN ready','<title> - TikTok draft waiting')"`

Then delete `posting/autopilot-state.json` (if any) and the lock, and write the log line.

## Never

- Never read or print tokens or secrets (`~/.tiktok-drafts/`, `~/.autopost/`, `.env`).
- Never log in anywhere, use cookies, or post to TikTok publicly (drafts only).
- Never reupload or trace someone else's video, art or audio.
- Never use the trending-sound strategy (Sound is 0.1 % of our TikTok traffic).
