# Job Fight #4: Construction Worker vs House Painter (built as #44)

Owner asks (2026-12-18): use the AnimeFight2 method (owner loved it), NOT swords, NOT copying any video:
a fight from my own intuition. Then "add narration and the initial spinning wheel".

- Fight = `src/jobs/JobFight4.tsx` (38.6 s, keyframed per-fighter tracks + ~11 long smoothed tracking shots).
  Big builder with a sledgehammer (orange glow/trails) vs small house painter with a roller on a pole used
  as a staff (cyan trails). Paint stays where it lands, so the fight's history piles up on the builder.
  Sunset building site: brick pallet, column smash, scaffold collapse, wet cement pad.
- Underdog arc: painter knocked off the collapsing scaffold, flicks paint into the builder's eyes from the
  ground, leads the blind builder into wet cement, bats the thrown hammer sky-high, paints a smiley on his
  hard hat; the builder smiles on "smile".
- Episode = `src/jobs/JobFight4Ep.tsx`: locker reel (lands CONSTRUCTION, crawls past the cheering doctor
  onto HOUSE PAINTER) -> orange/cyan VS card -> FIGHT -> the fight (fight SFX x0.6 under the voice) ->
  reel outro WHO FIGHTS NEXT? / COMMENT A JOB -> loop.
- Narration: `episodes/job-fight-4.json`, Gemini Algenib trailer style (same as #43). Fight lines carry
  `anchor: {word, t}` = that word lands at fight time t; a line never starts before the previous ends.
  voicecheck: clean except line 8 trailing "s" hiss (known false positive); line 8 had a 0.5 s bleed of
  "breaks" at its head, trimmed (re-cut with `narrate_cast.py --keep`, then trim 0.5 s + shift words).
  Median pitch 115 Hz.
- No facts claimed (pure story), so no fact ledger.
