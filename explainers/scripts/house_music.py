"""HOUSE backing track for a flow-narrated episode, on the hype.py master.

    python scripts/house_music.py episodes/<id>.json [--bpm 124] [--break 21.4 27.5] [--lift C] [--tail 1.4]
    -> public/music/<id>.wav

Why (user, 2026-12-12, on #32 Animal Chess): "if the music was more like house
music instead of like calming it would garner more attention". flow_music.py
is the smooth/calm bed; this is the energetic option.

Shape: four-on-the-floor from frame 0 (no intro), off-beat open hats, claps on
2 and 4, rolling off-beat bass, a syncopated organ-chord riff, hard sidechain
pump. --break A Z = a breakdown (e.g. the countdown window): kick + bass out,
chords filtered, a snare roll builds, and the full beat DROPS back in at Z.
--lift WORD = riser into that word + crash + a brighter chord riff after it.
master() still ducks the voice band under every word.
"""
import argparse
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hype import SR, add, bass_note, clap, crash, hat, hz, impact, kick, lp, master, noise_riser, sidechain, snare  # noqa: E402
from music import env  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# A minor house loop: Am7 - Fmaj7 - Cmaj7 - G(add9)  (voicings around middle C)
CHORDS = [[57, 60, 64, 67], [57, 60, 64, 65], [55, 59, 60, 64], [55, 59, 62, 69]]
ROOTS = [45, 41, 48, 43]
# the riff: 16th-note slots inside one bar where the chord stab lands
RIFF = [0, 3, 6, 10, 12]


def organ(ms, d, cut):
    """Classic house organ stab: drawbar sines (1, 2, 3, 4 x) with a fast decay."""
    n = int(d * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for m in ms:
        f = hz(m)
        for k, g in ((1, 1.0), (2, 0.55), (3, 0.3), (4, 0.22), (0.5, 0.35)):
            x += g * np.sin(2 * np.pi * f * k * t + k)
    x /= len(ms) * 2.4
    return lp(x, cut) * np.exp(-t * 7) * env(n, a=0.002, d=1, s=1, r=0.02)


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("episode")
    ap.add_argument("--bpm", type=float, default=124)
    ap.add_argument("--break", dest="brk", type=float, nargs=2, action="append", default=[], help="breakdown span A Z (s); drop at Z")
    ap.add_argument("--lift", action="append", default=[], help="word (first match) or a time in seconds that gets a riser + crash")
    ap.add_argument("--tail", type=float, default=1.4)
    a = ap.parse_args()
    ep = json.load(open(a.episode, encoding="utf-8"))
    tm = json.load(open(a.episode.replace(".json", ".timing.json"), encoding="utf-8"))
    words, t0, gap = [], 0.0, 0.0
    for ln in tm["lines"]:
        gap += ln.get("pauseBefore", 0.0)
        base = gap + ln.get("takeStart", 0.0) if tm.get("flow") else t0
        for w in ln["words"]:
            words.append({"text": w["text"], "start": base + w["start"], "end": base + w["end"]})
        t0 = base + ln["duration"]
    end = words[-1]["end"] + a.tail
    n = int(end * SR)
    norm = lambda s: "".join(ch for ch in s.lower() if ch.isalnum())  # noqa: E731
    lifts = sorted(float(x) if x.replace(".", "", 1).isdigit() else next(w["start"] for w in words if norm(w["text"]) == norm(x)) for x in a.lift)
    in_break = lambda t: next(((A, Z) for A, Z in a.brk if A <= t < Z), None)  # noqa: E731
    bright = lambda t: sum(1 for L in lifts if t >= L)  # noqa: E731

    beat = 60 / a.bpm
    six = beat / 4
    drums, bass, keys, fx = (np.zeros(n) for _ in range(4))
    kicks = []
    q = 0
    while q * six < end:
        t = q * six
        s16 = q % 16
        bar = q // 16
        ch, rt = CHORDS[bar % 4], ROOTS[bar % 4]
        br = in_break(t)
        if br:
            A, Z = br
            p = (t - A) / max(0.1, Z - A)  # 0..1 through the breakdown
            # snare roll: quarters -> 8ths -> 16ths, rising
            step = 4 if p < 0.4 else 2 if p < 0.75 else 1
            if s16 % step == 0:
                add(drums, t, snare(0.18 + 0.5 * p))
            if s16 % 2 == 0:
                add(drums, t, hat(g=0.10 + 0.08 * p))
            if s16 in RIFF:
                add(keys, t, organ(ch, 0.32, 500 + 3800 * p), 0.5)
        else:
            if s16 % 4 == 0:
                add(drums, t, kick(0.95))
                kicks.append(t)
            if s16 in (4, 12):
                add(drums, t, clap(0.55))
            if s16 % 4 == 2:
                add(drums, t, hat(open_=True, g=0.26))
            else:
                add(drums, t, hat(g=0.09 if s16 % 2 else 0.13))
            if s16 % 4 == 2:  # off-beat bass, octave pop on the last one of the bar
                add(bass, t, bass_note(rt - 12 + (12 if s16 == 14 else 0), beat * 0.42, 900, drive=1.6), 0.7)
            if s16 in RIFF:
                lv = bright(t)
                add(keys, t, organ(ch if lv == 0 else [m + 12 for m in ch[:2]] + ch[2:], 0.34, 2600 + 1800 * min(lv, 2)), 0.55)
        q += 1
    for A, Z in a.brk:  # riser into the drop, impact on it
        add(fx, Z - 2.2, noise_riser(2.2, 500, 9000), 0.32)
        add(fx, Z, impact(1.6), 0.5)
    for L in lifts:
        add(fx, L - 1.2, noise_riser(1.2, 800, 9000), 0.22)
        add(fx, L, crash(2.0), 0.4)
    sc = sidechain(n, kicks, depth=0.7, rate=11)
    mus = drums + (bass + keys) * sc + fx
    out = os.path.join(ROOT, "public", "music", f"{ep['id']}.wav")
    master(mus, words, out)
    print(f"-> {out}  ({end:.1f}s, {a.bpm:.0f} bpm house, breaks {a.brk}, lifts at {[round(x, 2) for x in lifts]})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
