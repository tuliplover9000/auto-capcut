"""Two-narrator episodes: each line names a speaker from ep["cast"]; every speaker records all their
lines in ONE Gemini take (so the tone holds), then lines are cut, tightened, level-matched and timed.

    python scripts/narrate_cast.py episodes/<id>.json [--keep]     # --keep reuses existing takes

ep["cast"] = {"main": {"voice": "Algenib", "style": "Say like ...: ", "tempo": 1.1, "gain": 0}, "whisper": {...}}
line["who"] = "main" | "whisper"  (default: the first cast entry)
Writes the same episodes/<id>.timing.json the timelines already read. Free tier: ~10-15 takes a day."""
import json, os, subprocess, sys
import imageio_ffmpeg
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import narrate as N

# the channel's voice (user's pick, 2026-12-17); an episode may override it with its own "cast"
DEFAULT_CAST = {
    "main": {"voice": "Algenib", "tempo": 1.1, "gain": 0, "cap": 0.28, "style": "Say like a gravelly, tired detective telling a friend a creepy case, natural and conversational, at a brisk pace: "},
    "whisper": {"voice": "Charon", "tempo": 1.1, "gain": -1, "cap": 0.42, "style": "Whisper this like a true-crime storyteller right next to the listener's ear, low, close and tense: "},
}
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000


def pcm(path):
    raw = subprocess.run([FF, "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout
    return np.frombuffer(raw, "<i2").astype(np.float32) / 32768


def save(path, x):
    subprocess.run([FF, "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", path], input=x.astype("<f4").tobytes(), check=True)


def tighten(x, cap=0.24, lead=0.1, tail=0.14):
    """trim the ends, and shorten every pause inside the line to `cap` seconds."""
    h = SR // 100
    n = len(x) // h
    rms = np.sqrt((x[: n * h].reshape(n, h) ** 2).mean(1))
    loud = rms > max(rms.max() * 0.03, 0.0015)
    idx = np.flatnonzero(loud)
    a, b = max(0, idx[0] - int(lead * 100)), min(n, idx[-1] + 1 + int(tail * 100))
    keep, run = [], 0
    for i in range(a, b):
        run = 0 if loud[i] else run + 1
        if run <= cap * 100 or i > idx[-1]:
            keep.append(i)
    out, f = [], SR // 200
    groups = np.split(np.array(keep), np.flatnonzero(np.diff(keep) > 1) + 1)
    for g in groups:  # 5 ms fades so joins never click
        s = x[g[0] * h:(g[-1] + 1) * h].copy()
        s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f)
        out.append(s)
    return np.concatenate(out)


def main():
    p = sys.argv[1]
    ep = json.load(open(p, encoding="utf-8"))
    cast, L = ep.get("cast", DEFAULT_CAST), ep["lines"]
    first = next(iter(cast))
    out = os.path.join(N.ROOT, "public", "narration", ep["id"]); os.makedirs(out, exist_ok=True)
    clips = [None] * len(L)
    for who, c in cast.items():
        ids = [i for i, ln in enumerate(L) if ln.get("who", first) == who]
        if not ids:
            continue
        texts = [L[i].get("say", L[i]["text"]) for i in ids]
        take = os.path.join(out, f"take_{who}.wav")
        if not ("--keep" in sys.argv and os.path.exists(take)):
            N.gemini_take("\n\n".join(texts), c["voice"], c["style"], take)
        per = N.align_to_script(take, texts)
        x = pcm(take)
        cuts = [max(0, per[0][0]["start"] - 0.3)] + [(per[k][-1]["end"] + per[k + 1][0]["start"]) / 2 for k in range(len(ids) - 1)] + [len(x) / SR]
        for k, i in enumerate(ids):
            y = tighten(x[int(cuts[k] * SR):int(cuts[k + 1] * SR)], cap=L[i].get("cap", c.get("cap", 0.28)))
            y *= 10 ** ((-17 + c.get("gain", 0) + L[i].get("gain", 0)) / 20) / np.sqrt((y[np.abs(y) > 0.01] ** 2).mean())
            raw, dst = os.path.join(out, "tmp.wav"), os.path.join(out, f"line_{i}.wav")
            save(raw, np.tanh(y * 1.05) * 0.95)
            # optional "pitch" (e.g. 1.33 = +5 semitones, the chipmunk voice): resample up, then atempo brings the speed back to "tempo"
            pt = c.get("pitch", 1)
            af = f"asetrate={int(SR * pt)},aresample={SR},atempo={c.get('tempo', 1) / pt:.4f}" if pt != 1 else f"atempo={c.get('tempo', 1)}"
            subprocess.run([FF, "-y", "-loglevel", "error", "-i", raw, "-af", af, "-ar", str(SR), dst], check=True)
            clips[i] = dst
    lines = []
    for i, ln in enumerate(L):
        d = len(pcm(clips[i])) / SR
        try:
            al = N.align_to_script(clips[i], [ln["text"]])[0]
        except SystemExit:  # short repeated phrases can defeat the small model; the bigger one hears them
            try:
                al = N.align_to_script(clips[i], [ln["text"]], model="small")[0]
            except SystemExit:  # e.g. "Jump start" heard as one word "jumpstart": spread the words over the clip
                ws, d0 = ln["text"].split(), len(pcm(clips[i])) / SR - 0.2
                al = [{"text": t.strip(".,!?;:"), "start": round(0.05 + d0 * k / len(ws), 3), "end": round(0.05 + d0 * (k + 1) / len(ws), 3)} for k, t in enumerate(ws)]
        w = [{"text": q["text"], "start": float(q["start"]), "end": float(q["end"])} for q in al]
        lines.append({"file": f"narration/{ep['id']}/line_{i}.wav", "duration": round(d, 3), "words": w, "pauseBefore": float(ln.get("pause", 0))})
        print(f"{i:>2} {ln.get('who', first):8} {d:5.2f}s ", [(q["text"], q["start"]) for q in w])
    json.dump({"lines": lines, "flow": True}, open(os.path.splitext(p)[0] + ".timing.json", "w", encoding="utf-8"), indent=1)
    print("speech total", round(sum(x["duration"] for x in lines), 1), "s")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    main()
