# Job Fight #3: Car Mechanic vs F1 Mechanic (built as #43)

Owner direction after #42 (2026-12-17), every point turned into a rule for this one:
- NO fighting-game HUD: no health bars, no "ROUND 1 / ROUND 2" titles, no K.O. card. Health bars read
  as Street Fighter. ONE continuous match that just moves location (garage -> street -> garage).
- Dynamic camera like a super/ultimate: the camera CIRCLES them on the trade and on the power-up.
- Trading blows = hitting AT THE SAME TIME, not taking turns: wrench vs wheel gun lock (shockwave),
  then a cross-counter where both land at once and both fly apart; the finale is a beam clash.
- An UNDERDOG you can root for: one man with a wrench vs the fastest hands in racing, who then calls
  a 20-person pit crew. He goes down, they celebrate, and every car he ever fixed on the street
  flashes its headlights: he jump-starts himself and wins.
- The voice slurred ("F firefighter"): new Gemini Algenib take, dramatic trailer narrator, deeper
  (93 Hz median vs #42's 270 Hz), every line checked by the new scripts/voicecheck.py (whisper
  re-transcribes each line and flags extra/missing words and stray sound before/after).
- Paced like a poem/song: short stanzas ("Wheel gun. Wheel gun. Wheel gun." = 3 hard cuts) then
  long lines (line 8 and line 14 = one continuous orbit each). The arc is the shape of a big
  comeback anthem (the owner named "I Will Survive"; it is copyrighted, so NOT used): scared and
  slow at the low point (colour drains, heartbeat, from above), then building (headlights one by
  one on the words), then the drop (JUMP START). No music (series rule), foley cut as if there were.

## Structure (audio-first, every beat on a word of episodes/job-fight-3.json)
1. LOCKER REEL (0-8 s): lands on CAR MECHANIC, then crawls past the DOCTOR (who cheers) onto
   F1 MECHANIC. Name cards: WRENCH / CABLES / TOOLBOX and WHEEL GUN / PIT CREW.
2. VS card on "versus", FIGHT slam on "Fight".
3. GARAGE: "Two seconds" - the F1 mechanic blurs round the customer's pickup, four wheels pop off,
   the truck drops. "1.80 SEC - fastest F1 pit stop ever". Wheel gun x3 (lug-nut bursts, 3 cuts).
   "He swings back" - orbit: weapons lock, shockwave, cross-counter, both blown apart; he goes out
   through the side door.
4. STREET (night): he skids out; "the whistle" (cut-in PIT CREW / CALL IN); 20 crew dash in; 20 VS 1;
   dogpile. "He is down" from above, colour drained; they celebrate. "But a pit crew only knows one
   car": his eyes open, his hand finds the jumper cables. Line 14: headlights come on car by car on
   "car / fixed / car / street / toolbox / alone", one full orbit as he rises, aura, cables clamp
   to the wrench. JUMP START cut-in. Beam clash vs 21 wheel guns: pushed back on "Twenty against
   one", then "And the one WINS": blast, crew bowled over, F1 mechanic launched into the garage.
5. KICKER (garage): the F1 mechanic pushes his car in, it won't start; the car mechanic
   jump-starts it. "A pit crew needs twenty people for one car. Your mechanic does it alone."
6. Outro: locker reel spins, WHO FIGHTS NEXT? / COMMENT A JOB, loops into frame 0.

## Fact ledger
- Fastest F1 pit stop: 1.80 s, McLaren (Lando Norris), 2023 Qatar GP, Guinness World Records
  (previous 1.82 s, Red Bull, Brazil 2019). On screen "1.80 SEC / FASTEST F1 PIT STOP EVER";
  spoken "Two seconds ... changes four tires" (rounded: under 2 s).
- An F1 pit crew is about 20 people (about 12 on the tyres alone): Mercedes-AMG F1 "Box box:
  pit stop explained"; Motorsport.com insiders' guide.
- "Fixed every car on this street ... for twenty years" is story, not a claim.

## Pre-post checklist
- rulecheck: ALL automated MUST rules pass (-13.9 LUFS, -2.2 dBTP, 138 wpm, H2 2.36 s, H3 0.00 s,
  S5 84% of 66.0 s and 10.8 s after the win at 55.17 s). V4 mean luma 0.40 = warning only (night street).
- voicecheck: clean apart from known false positives (line 15 "Jump start" heard as one word; "s" hiss
  after "tires"/"wins"). Median pitch 93 Hz.
- Master: second-pass limiter 0.66 (the 0.82 used on #42 let the boom/thunder stack reach +0.6 dBTP).
- Queued: YouTube + Instagram Fri 18 Dec 18:00, TikTok draft.
