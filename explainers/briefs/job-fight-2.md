# Job Fight #2: Firefighter vs Chef (built as #42)

User direction after #41 (2026-12-17): fight with EQUIPMENT not pay; talk to the viewer
("which job earns YOUR trust"); a cursed.cells-style reel picks the matchup (with a fake-out);
a fighting-game VS intro; more scenes; NOT one-sided. Original look only (our lockers, our
gold marker, our VS card), never their prison cells, character or name, never Smash's look.

## Structure (audio-first, every beat on a word of episodes/job-fight-2.json)
1. LOCKER REEL (0-10 s): a row of staff lockers with a job inside each whips past a gold marker.
   Spin 1 lands on the empty ON BREAK locker (fake-out, "On break. Spin again!"). Spin 2 lands on
   FIREFIGHTER (name card: AXE / HOSE / EXTINGUISHER). Spin 3 crawls and hovers on the DOCTOR (who
   cheers), then clicks one more to CHEF (KNIVES / PAN / BLOWTORCH); the doctor is shocked.
2. VS CARD (10.7-14 s): red/blue split, both slide in, VS slam on "versus", FIGHT! on "Fight".
   "WHO EARNS YOUR TRUST?" up top.
3. ROUND 1 KITCHEN (chef wins it): knife volley blocked by the axe head (sparks), leaping axe
   blocked by the raised pan (CLANG + hit-stop), flambe: the flaming pan smashes the firefighter
   out through the back doors.
4. ROUND 2 ALLEY (firefighter wins it): extinguisher blast, then the hose jet launches the chef
   up the building.
5. ROUND 3 ROOF: the chef lands, blowtorch lights a ring of fire round the firefighter
   (health 15%, worst moment) -> whisper "Who do you trust? Pick now." 5 s pick, vote chips.
   ANSWER: the firefighter stands up IN the fire and walks out ("tested in a 500 degree oven"),
   water vs torch beam clash, steam blast, K.O.
6. KICKER (alley): the chef drops into the dumpster, peeks out with a burning toque, the
   firefighter spritzes it out. "Cooking starts the most home fires. Firefighters put them out."
   Last 0.5 s replays frame 0 (loop).

Health bars + round pips (fighting-game HUD) from FIGHT! on. Momentum: chef up after R1,
firefighter takes R2, chef nearly wins R3, firefighter comes back. No music (series rule),
cut as if there were; foley only.

## Fact ledger
- Cooking is the leading cause of US home fires and home fire injuries: NFPA, "Home Cooking Fires".
- Firefighter turnout gear materials pass a heat-resistance test in a 500 F (260 C) oven for
  5 minutes without melting, separating or igniting: NFPA 1971 (Standard on Protective Ensembles
  for Structural Fire Fighting). On screen: "500 F OVEN-TESTED COAT".

## Pre-post checklist
- rulecheck: ALL automated MUST rules pass (-14.7 LUFS, -1.7 dBTP, H2 1.94 s, H3 0.00 s,
  S5 83% of 57.0 s and 9.8 s after). V4 mean luma 0.40 = warning only.
- Answer word: "oven" (line 12).
- M7 critic score: 3/10 (Sonnet). It judged it as a hidden-answer puzzle: no task until 38 s,
  the decisive clue (oven-tested coat) spoken after the pick window, health bars push the
  gut pick to chef, locker reel = 15 s intro. NOT applied: cutting the reel / opening on the
  fight contradicts the owner's explicit direction for this series (reel + VS intro). Open
  question for ep 3: plant a visible coat/hose clue BEFORE the pick so the comeback is earned.

## As built
- src/jobs/JobFight2.tsx, composition JobFight2; firefighter + chef kits added to src/sunny/engine.tsx.
- Posted as #42; queued autopost Fri 18 Dec 15:00 (YouTube + Instagram) + TikTok draft.
