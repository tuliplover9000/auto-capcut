# Claude skills review for the explainer pipeline (2026-12-12)

Five research agents, one per field; they only read web pages (nothing installed).
Across all five: **almost no independent user reviews exist** for any skill (no real
Reddit/HN threads) — stars and install counts are popularity, not proof. Several
registries show inflated/contradictory install counts and run `npx ... -y` installs.

## Installed
- **remotion-dev/skills** (official, 14 skills, markdown only) — `3015d06`.

## Install candidates (need the owner's yes)
| Skill | Field | Why | Cost / risk |
|---|---|---|---|
| [earshot](https://github.com/Leonxlnx/earshot) | audio | "ears" for the agent: LUFS/peak/tempo/key, event timeline vs cuts, `realness` (does it sound synthetic) | MIT, local; git install (PyPI name taken by another project) + ~1.1 GB model; optional Gemini critique uploads files |
| [meodai/skill.color-expert](https://github.com/meodai/skill.color-expert) | art/colour | lightness-first palettes (fixes our 0.27 vs 0.43-0.54 luma gap), OKLCH ramps, shadow temperature | CC BY 4.0, reference text only |

## Build ourselves (ideas borrowed, no code copied)
1. **Camera rig** (`fight/camera` upgrade) — we are 95% static. Numbers: Ken Burns scale 1->1.1 + -25 px pan, alternate direction; parallax 0.3/0.6/1.0; breathing scale +/-1.5% (~44 f), drift = 2 summed sines; beat kick decaying over ~22 f; whip pan ~420 px over +/-4 f with blur peak ~22 px; impact flash 0.14; entrances 30-50% longer than exits, stagger 3-6 f, <=1/3 of elements moving at once. Sources: haidrrrry/claude-remotion-skill (MIT), Kolbo motion-design.md (no licence -> ideas only), LottieFiles motion-design (Snyk CRITICAL for pushing its MCP -> ideas only).
2. **YouTube retention curves** — official YouTube Analytics API, read-only scope on our existing OAuth: `audienceWatchRatio` + `relativeRetentionPerformance` over `elapsedVideoTimeRatio`, `engagedViews` for Shorts (views count replays since 2025-03-31). Append to the /tiktok store. (Query shape from pauling-ai/youtube-mcp-server; don't install it: write scopes + plain-text token.)
3. **Independent critic agent** after each render: scores against RULEBOOK, each lost point tied to a timestamp; fix only what it flags (nocodehack/make-short: self-score 6.5 vs critic 4.2).
4. **Decoy rules for RULEBOOK** (mystery-fiction conventions): the decoy needs real visible evidence; one taught rule must kill it; every clue visible before 75% of runtime; no hidden info. Optional: narrator confidently states the decoy mid-video.
5. **Frame-0 rules to A/B** (Ootto virality, built from one creator's 262 posts): first frame already moving; largest element >=40% of frame and moving from f1; first word <=0.5 s; every spoken line gets a visual change.
6. **SFX hygiene** (claude-add-sound-skill): +/-60 ms hit-to-frame check, don't reuse an SFX used in the last 10 videos.
7. **Ink look** (line-art-animation MIT, OpenMontage AGPL -> ideas only): tapered ribbon strokes, two-stroke ink limbs, spring secondary motion, "boil" wobble.
8. **Music**: mirror ElevenLabs' `composition_plan` (sections with `duration_ms`) in house_music.py.

## Decision needed: narration licence
edge-tts uses Microsoft's Read Aloud service unofficially; a 2024 Microsoft Q&A answer
said commercial use without Azure "could be a violation" of the ToS (hedged, not a ruling).
Options: Kokoro-82M (Apache-2.0, free, local) / Azure Speech (paid, same Andrew voice) /
ElevenLabs Starter (~$6/mo; free tier is non-commercial).

## Skipped (and why)
- Retention/storyboard skills (vyral, portermetrics, orchestkit, retention-drop-checker, claude-youtube, short-video-scripter, puzzle-design): generic, unsourced, contradictory numbers, upsells or NC licences.
- vidIQ connector (channel data via third party, credits), ScrapeCreators (scraping, paid), star-gated youtube-marketing-skills.
- AudioCraft skill (MusicGen weights CC-BY-NC), Strudel MCP (AGPL, live-browser only), General-MIDI music-gen.
- remotion-bits, iart-ai motion-skills (upsells/UTM/npx scripts), illo / Stylelock / sprite-forge (paid raster image-gen; sprite-forge fails Snyk + Gen scans), Anthropic canvas-design (poster philosophy, no render loop).
