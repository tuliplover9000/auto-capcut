# Job Fight #1: Doctor vs Electrician (v2, cinematic; BUILT as #41, see 'As built')

Target feel: a Death Battle / anime fight, NOT our old static "vs" videos (Gorilla vs 100 Men,
Napoleon vs Rabbits, Tulip vs Sunflower). Scene changes, people smashed through buildings,
job-themed powers, close-ups, impact frames, hit-stop, shake, and dramatic music the whole way.

Every move is powered by a REAL job fact, so the fight still teaches something and the
twist is earned (the Death Battle idea: the stats decide the winner). About 60 s, like
@cursed.cells' fights (all over 60 s).

## Toolkit (what makes it feel like a battle)
- **Cuts every 1-2 s** between wide shots, close-ups (eyes, hands, gloves snapping on) and over-the-shoulder shots.
- **Impact frame** on every big hit: 2 frames of black-and-white inverted image with radial speed lines, then **hit-stop** (freeze for 3 frames), then shake.
- **Speed lines, smears and dust** on dashes. Debris and glass particles when walls break.
- **Slow-mo** on the 3 biggest moments, then a snap back to full speed.
- Anime-style **name slams**: a big angled title card per fighter.
- **Key poses held, the camera does the work.** This is the anime trick of limited animation: the fighters hit strong poses and the camera, effects and timing carry the motion.
- **Music:** a dramatic score that builds, drops out for the whisper, then explodes for the comeback. Original or properly licensed only, never the My Hero Academia soundtrack (copyright claims, and our autopost would get flagged).

## Shot list

**SCENE 1: Hospital ER, night (0-9 s)**
- Frame 0, extreme close-up: the doctor's eyes. A glove snaps on.
- VO: "You're eighteen. Two jobs want your life. Only one walks out."
- The lights flicker and die. Sparks rain from a ceiling panel, and the electrician drops through it.
- Name slams:
  - DOCTOR, $276K/yr (red)
  - ELECTRICIAN, $63K/yr (blue)
- VO: "Pick the winner before the last hit."

**SCENE 2: The ER fight (9-17 s)**
- The doctor throws scalpels like kunai. The electrician blocks with a breaker-panel door.
- VO: "Round one: pay. The doctor hits four times harder."
- The doctor's fist glows. Impact frame. The electrician goes THROUGH the hospital wall in slow-mo with brick and glass debris.

**SCENE 3: City street (17-27 s)**
- The electrician skids on the asphalt in a trail of sparks, rips a live power line off a pole and whips it.
- VO: "But the electrician got paid from day one. The doctor trains until thirty."
- APPRENTICE COMBO: 5 rapid hits, one per paid apprentice year. A paycheck flashes on each hit.
- The last hit launches the doctor up the side of a skyscraper under construction.

**SCENE 4: The skyscraper (27-36 s)**
- The doctor crashes onto an open steel floor. The crane swings.
- VO: "Round three: two hundred thousand in school debt."
- The electrician flips the crane breaker. A giant steel beam stamped DEBT drops and pins the doctor.
- A billboard across the street becomes a scoreboard. VO: "At thirty, the electrician is half a million ahead."
- The electrician stands on the beam with the wind blowing.

**SCENE 5: The rooftop test window (36-41 s)**
- Sunset. Everything is still: wind and a heartbeat only.
- Whisper: "So who wins? Pick now." 5 s count.

**SCENE 6: The comeback (41-54 s)**
- A gloved hand pushes the beam up. Defibrillator paddles whine as they charge. "CLEAR." The doctor shocks themself back up, power-up aura on.
- VO: "The doctor. In their early thirties, they catch up. By forty, they're a million ahead."
- BEAM CLASH: defib lightning (red) against power-line lightning (blue). Push, push back, then red breaks through.
- Biggest impact frame of the episode. The electrician flies off the roof.

**SCENE 7: Kicker and loop (54-60 s)**
- The electrician lands on a pile of paychecks, grins and gives a thumbs up.
- VO: "But the electrician got paid for their whole twenties."
- VO: "Comment your job. It fights next."
- Smash cut back to the ER doctor's eyes, so the video loops to frame 0.

## Facts (US, pre-tax, medians)
- Physicians: $275,930 in May 2025 ([BLS](https://www.bls.gov/ooh/healthcare/physicians-and-surgeons.htm)).
- Electricians: $63,190 in 2025, on a 4-5 year paid apprenticeship ([BLS](https://www.bls.gov/ooh/construction-and-extraction/electricians.htm)).
- Medical debt: median about $200K, class of 2024 ([AAMC](https://students-residents.aamc.org/media/12846/download)). First-year resident about $65K.
- "Half a million at 30" and "catch up in their early thirties" are MY MODEL:
  - It ignores tax and interest, and interest pushes the catch-up later.
  - Pin a comment with the math.

## Build plan
1. **Feel test first (about 10 s):** the ER wall-smash and a beam-clash sample, with music and impacts. The user judges the FEEL before the full episode gets built.
2. **New sets:** ER, street, skyscraper, rooftop.
3. **New outfits:** doctor (white coat, scrubs, stethoscope, gloves), electrician (hard hat, hi-vis, tool belt).
4. **New effects module:** impact frame, hit-stop, shake, speed lines, debris, lightning arcs, slow-mo.
5. **Full episode,** two-voice cast, mix, rulecheck.

## Risk
Our hits so far all gave viewers a visible clue to find, and this episode has none. The evidence for fights is cursed.cells' (n=7). Episode 1 is a test.

## As built (#41, 2026-12-17)
- `src/jobs/JobFight1.tsx`, episode `episodes/job-fight-1.json` (two-voice cast, announcer style), 52 s, no music.
- Changes from the shot list: no rooftop/sunset (the test window plays on the tower deck at night); no scoreboard billboard,
  replaced by a fighting-game **money tug-of-war bar** (lifetime earnings lead + age) that moves on every fact;
  the 5-hit combo is "YEAR 1..5" of paid apprenticeship; the clash happens on the tower and the electrician is
  blasted off it onto a pile of paychecks in the street; the last half second replays frame 0 (loop).
- Model numbers on the bar: gap ~$590K at 26, ~$580K at 30, even at ~33, doctor +$1.5M at 40 (math in the caption file).
