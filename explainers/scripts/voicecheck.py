"""Voice QA: catch slurs, stutters ("F- firefighter"), dropped words and stray fragments in narration clips.

    python scripts/voicecheck.py <episode id> [--model small]

Transcribes every public/narration/<id>/line_N.wav on its own with faster-whisper and compares the words
heard against the script line. A clip FAILS when whisper hears extra tokens (a stutter or a fragment of a
neighbouring line), misses script words, or when there is voiced sound before the first or after the
last word (a cut that caught another line). Also prints the median pitch of the episode.
Exit code 1 when any line fails, so it can gate a render."""
import json, os, sys
from difflib import SequenceMatcher

import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import narrate as N
from narrate_cast import pcm, SR


def pitch(x):
    f = []
    for i in range(0, len(x) - 2048, 1024):
        w = x[i:i + 2048]
        if np.sqrt((w ** 2).mean()) < 0.02:
            continue
        c = np.correlate(w, w, "full")[2047:]
        lo, hi = SR // 400, SR // 70
        k = lo + int(np.argmax(c[lo:hi]))
        if c[k] > 0.3 * c[0]:
            f.append(SR / k)
    return f


SAME = {"too": "two", "to": "two", "there": "their", "theyre": "their", "for": "four", "won": "one", "1": "one"}


def toks(ws):
    out = []
    for w in ws:
        for t in N._expand(w):
            for u in t.split():
                u = u.replace("-", "")
                if u == "hundred" and out:  # "five hundred" and "500" compare equal
                    out[-1] += u
                    continue
                out.append(SAME.get(u, u))
    return [t for t in out if t]


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    eid = sys.argv[1]
    size = sys.argv[sys.argv.index("--model") + 1] if "--model" in sys.argv else "small"
    ep = json.load(open(os.path.join(N.ROOT, "episodes", eid + ".json"), encoding="utf-8"))
    from faster_whisper import WhisperModel
    wm = WhisperModel(size, device="cpu", compute_type="int8")
    bad, allf = 0, []
    for i, ln in enumerate(ep["lines"]):
        path = os.path.join(N.ROOT, "public", "narration", eid, f"line_{i}.wav")
        ref = toks(ln.get("say", ln["text"]).split())
        segs, _ = wm.transcribe(path, word_timestamps=True, language="en", condition_on_previous_text=False,
                                initial_prompt=None, vad_filter=False)
        words = [w for s in segs for w in s.words]
        hyp = toks([w.word for w in words])
        sm = SequenceMatcher(None, ref, hyp, autojunk=False)
        extra, miss = [], []
        for op, a1, a2, b1, b2 in sm.get_opcodes():
            if op in ("insert", "replace"):
                extra += hyp[b1:b2]
            if op in ("delete", "replace"):
                miss += ref[a1:a2]
        x = pcm(path)
        allf += pitch(x)
        edge = []
        if words:
            def voiced(a, z):
                seg = x[int(max(0, a) * SR):int(max(0, z) * SR)]
                return len(seg) > SR // 50 and np.sqrt((seg ** 2).mean()) > 0.03
            if voiced(0, words[0].start - 0.08):
                edge.append(f"sound before first word ({words[0].start:.2f}s)")
            if voiced(words[-1].end + 0.35, len(x) / SR):
                edge.append("sound after last word")
        ok = not extra and not miss and not edge
        bad += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {i:>2} {ln['text']!r}")
        if not ok:
            print(f"        heard: {' '.join(w.word.strip() for w in words)!r}  extra={extra} missing={miss} {' '.join(edge)}")
    if allf:
        print(f"median pitch {np.median(allf):.0f} Hz ({len(allf)} frames)")
    print("ALL CLEAN" if not bad else f"{bad} line(s) need a retake")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
