"""Viewing material for the independent critic (RULEBOOK M7).

    node scripts/story-plan.ts episodes/<id>.json      # once, writes <id>.plan.json
    python scripts/critic_sheets.py <id> <video.mp4> [out_dir]

Writes to out_dir (default out/critic-<id>/):
  sheet.png        every 1.5 s, 270x480 tiles, 8 per row, with the time burned in
  phone_*.png      true phone size (360x640) at frame 0, 1 s, each test-window
                   start/middle and the answer event, for legibility judgments
  beats.txt        line start times + text and every event time, for the critic
                   to tie lost points to timestamps
"""
import json
import os
import subprocess
import sys

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()


def frame(src: str, t: float, out: str, w: int, h: int, label: str | None = None) -> None:
    vf = f"scale={w}:{h}"
    if label:
        vf += f",drawtext=text='{label}':x=8:y=8:fontsize={max(14, w // 14)}:fontcolor=white:box=1:boxcolor=black@0.6"
    subprocess.run([FF, "-y", "-v", "error", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", "-vf", vf, out], check=False)


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ep_id, src = sys.argv[1], sys.argv[2]
    out = sys.argv[3] if len(sys.argv) > 3 else os.path.join("out", f"critic-{ep_id}")
    os.makedirs(out, exist_ok=True)
    ep = json.load(open(f"episodes/{ep_id}.json", encoding="utf-8"))
    plan = json.load(open(f"episodes/{ep_id}.plan.json", encoding="utf-8"))
    dur = float(subprocess.run([FF, "-i", src], capture_output=True, text=True).stderr.split("Duration: ")[1].split(",")[0].split(":")[-1]) + \
        60 * float(subprocess.run([FF, "-i", src], capture_output=True, text=True).stderr.split("Duration: ")[1].split(",")[0].split(":")[-2])

    # contact sheet with timestamps
    step = 1.5
    sel = f"select='isnan(prev_selected_t)+gte(t-prev_selected_t\\,{step})'"
    vf = f"{sel},scale=270:480,drawtext=text='%{{pts\\:hms}}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6,tile=8x{int(dur / step / 8) + 1}"
    subprocess.run([FF, "-y", "-v", "error", "-i", src, "-vf", vf, "-vsync", "vfr", "-frames:v", "1", os.path.join(out, "sheet.png")], check=False)

    # phone-size key frames: 0, 1 s, long pauses (test windows), answer-ish events
    keys = [("f0", 0.0), ("t1s", 1.0)]
    starts, ends = plan["lineStarts"], plan["lineEnds"]
    for i in range(1, len(starts)):
        gap = starts[i] - ends[i - 1]
        if gap >= 3:  # a test / countdown window
            keys += [(f"test{i}_start", ends[i - 1] + 0.3), (f"test{i}_mid", ends[i - 1] + gap / 2)]
    for e in plan["events"]:
        if e["kind"] in ("answer", "reveal", "verdict"):
            keys.append((f"ev_{e['kind']}", e["t"] + 0.4))
    for name, t in keys:
        if t < dur:
            frame(src, t, os.path.join(out, f"phone_{name}.png"), 360, 640)

    with open(os.path.join(out, "beats.txt"), "w", encoding="utf-8") as f:
        f.write(f"{ep_id}  duration {dur:.1f}s\n\nLINES\n")
        for i, ln in enumerate(ep["lines"]):
            f.write(f"{starts[i]:6.2f}-{ends[i]:6.2f}  {ln['text']}\n")
        f.write("\nEVENTS\n")
        for e in plan["events"]:
            f.write(f"{e['t']:6.2f}  {e['kind']} (cue '{e['cue']}')\n")
    print(out)
    for n in sorted(os.listdir(out)):
        print("  ", n)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
