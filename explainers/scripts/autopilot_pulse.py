"""One cheap snapshot of how the channel is doing, for the autopilot to pick the next topic.

    python scripts/autopilot_pulse.py [--yt N] [--comments N]

Writes posting/pulse.md (and prints it):
  * TikTok @tulipsworld9000: every recent video with views (public, yt-dlp)
  * YouTube tuliptalks: the N most recent Shorts with views / likes / comment count,
    plus up to --comments top comments per video (public, yt-dlp; no login)
  * YouTube retention report (scripts/yt_retention.py), if its token exists
  * The last 5 episodes built (from the Faceless Explainers folder)
No credentials are read here except via yt_retention.py's own read-only token.
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

TT = "https://www.tiktok.com/@tulipsworld9000"
YT = "https://www.youtube.com/channel/UCO6sT1v4YcwjGcxfAwAhkag/shorts"
OUT_DIR = Path("C:/Users/zhrui/Capcut Video/Faceless Explainers")
HERE = Path(__file__).resolve().parent.parent


def ytdlp(*args: str, timeout: int = 180) -> dict | None:
    try:
        r = subprocess.run([sys.executable, "-m", "yt_dlp", "-J", "--no-warnings", *args],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)
        return json.loads(r.stdout) if r.stdout.strip() else None
    except Exception:
        return None


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("--yt", type=int, default=12)
    ap.add_argument("--comments", type=int, default=15)
    a = ap.parse_args()
    L: list[str] = ["# Channel pulse", ""]

    tt = ytdlp("--flat-playlist", TT)
    L.append("## TikTok @tulipsworld9000 (newest first)")
    if tt and tt.get("entries"):
        for e in tt["entries"]:
            L.append(f"- {e.get('view_count') or 0:>7} views  {(e.get('title') or '')[:90]}")
    else:
        L.append("- (could not read the public profile this run)")

    L += ["", "## YouTube tuliptalks Shorts (newest first)"]
    flat = ytdlp("--flat-playlist", YT)
    ids = [e["id"] for e in (flat or {}).get("entries", [])][: a.yt]
    for vid in ids:
        d = ytdlp("--skip-download", "--write-comments",
                  "--extractor-args", f"youtube:max_comments={a.comments},all,0,0;comment_sort=top",
                  f"https://www.youtube.com/shorts/{vid}", timeout=240)
        if not d:
            L.append(f"- {vid}: (unreadable)")
            continue
        L.append(f"- {d.get('view_count') or 0:>7} views  {d.get('like_count') or 0:>4} likes  "
                 f"{d.get('comment_count') or 0:>3} comments  {d.get('upload_date', '')}  {d.get('title', '')[:80]}")
        for c in (d.get("comments") or [])[: a.comments]:
            txt = " ".join((c.get("text") or "").split())[:200]
            if txt:
                L.append(f"    > ({c.get('like_count') or 0}♥) {txt}")
    if not ids:
        L.append("- (could not list the channel this run)")

    L += ["", "## YouTube retention (yt_retention.py)"]
    tok = Path.home() / ".autopost" / "youtube_analytics_token.json"
    if tok.exists():
        subprocess.run([sys.executable, "scripts/yt_retention.py", "pull", "--days", "60"], cwd=HERE,
                       capture_output=True, timeout=600)
        r = subprocess.run([sys.executable, "scripts/yt_retention.py", "report"], cwd=HERE,
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
        L += ["```", (r.stdout or r.stderr)[-6000:], "```"]
    else:
        L.append("- not signed in yet (user must run `python scripts/yt_retention.py auth`)")

    L += ["", "## Last 5 episodes built"]
    eps = sorted((p for p in OUT_DIR.glob("*.mp4")), key=lambda p: p.stat().st_mtime, reverse=True)[:5]
    L += [f"- {p.stem}" for p in eps]

    text = "\n".join(L) + "\n"
    (HERE / "posting" / "pulse.md").write_text(text, encoding="utf-8")
    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
