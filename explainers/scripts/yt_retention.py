#!/usr/bin/env python
"""READ-ONLY YouTube Analytics retention puller for the tuliptalks channel.

    python scripts/yt_retention.py auth              # once: browser sign-in, pick tuliptalks
    python scripts/yt_retention.py check             # token present / refreshes / scopes
    python scripts/yt_retention.py pull [--days 90]  # snapshot every video published in the window
    python scripts/yt_retention.py report            # table + "half gone at" + biggest drop

Uses its OWN token (~/.autopost/youtube_analytics_token.json) with read-only scopes;
autopost.py's upload token is never read or touched. Same OAuth client file as autopost.

Store (append-only, never overwritten), mirroring the /tiktok skill's store.py:
    ~/.youtube-analytics/tuliptalks/snapshots/<captured>.json   one file per pull
    ~/.youtube-analytics/tuliptalks/videos.json                 latest known state per video

Analytics totals are lifetime (publish date -> today); --days only picks which videos
(published in the last N days). YouTube Analytics lags ~2-3 days, so fresh Shorts look thin.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

try:  # titles carry emoji; cp1252 consoles crash otherwise
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):  # pragma: no cover
    pass

SECRET = Path.home() / ".autopost"
TOKEN = SECRET / "youtube_analytics_token.json"
CLIENT = Path.home() / "storyshorts" / "yt_uploader" / "client_secret.json"   # same as autopost YT_CLIENT
SCOPES = ["https://www.googleapis.com/auth/yt-analytics.readonly",
          "https://www.googleapis.com/auth/youtube.readonly"]
CHANNEL = "UCO6sT1v4YcwjGcxfAwAhkag"   # tuliptalks (@tuliptalks9000)
ACCOUNT = "tuliptalks"
STORE = Path.home() / ".youtube-analytics" / ACCOUNT

TOTAL_METRICS = ["views", "engagedViews", "averageViewDuration", "averageViewPercentage",
                 "likes", "shares", "subscribersGained"]

AUTH_HINT = "Run once:  python scripts/yt_retention.py auth"


class Stop(Exception):
    """Fatal API condition (quota, scope) - stop pulling, keep what we have."""


# ---------------------------------------------------------------- helpers
def iso_seconds(d: str | None) -> int | None:
    """ISO8601 duration (PT1M5S, PT45S, P0D, P1DT2H) -> seconds."""
    if not d:
        return None
    m = re.fullmatch(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?", d)
    if not m:
        return None
    dd, h, mi, s = m.groups()
    return int(int(dd or 0) * 86400 + int(h or 0) * 3600 + int(mi or 0) * 60 + float(s or 0))


def http_reason(e) -> tuple[int, str, str]:
    """(status, reason, message) from a googleapiclient HttpError, without leaking anything."""
    status = getattr(getattr(e, "resp", None), "status", 0) or 0
    reason, msg = "", ""
    try:
        err = json.loads(e.content.decode("utf-8", "replace")).get("error", {})
        msg = err.get("message", "") or ""
        errs = err.get("errors") or []
        if errs:
            reason = errs[0].get("reason", "") or ""
        reason = reason or err.get("status", "")
    except Exception:  # noqa: BLE001
        msg = str(e)[:300]
    return int(status), reason, msg


def classify(e) -> None:
    """Raise Stop for errors that make continuing pointless."""
    status, reason, msg = http_reason(e)
    low = (reason + " " + msg).lower()
    if status == 429 or "quota" in low or "ratelimit" in low.replace(" ", ""):
        raise Stop(f"QUOTA / rate limit hit ({status} {reason}): {msg[:200]}\n"
                   "Daily quota resets at midnight US Pacific. Re-run `pull` later.")
    if status == 403 and ("insufficient" in low or "scope" in low or "permission" in low
                          or reason in ("forbidden", "PERMISSION_DENIED")):
        raise Stop(f"403 insufficient scope/permission ({reason}): {msg[:200]}\n"
                   f"The analytics token lacks a needed scope or channel access. {AUTH_HINT}")
    if status == 401:
        raise Stop(f"401 unauthorised: {msg[:200]}\n{AUTH_HINT}")


def load_creds(refresh: bool = True):
    from google.auth.exceptions import RefreshError
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    if not TOKEN.exists():
        sys.exit(f"No analytics token at {TOKEN}.\n{AUTH_HINT}")
    creds = Credentials.from_authorized_user_file(str(TOKEN), SCOPES)
    if refresh and not creds.valid:
        try:
            creds.refresh(Request())
        except RefreshError as e:
            sys.exit(f"Token refresh failed ({type(e).__name__}); it was revoked or expired.\n{AUTH_HINT}")
        TOKEN.write_text(creds.to_json(), encoding="utf-8")
    return creds


def services(creds):
    from googleapiclient.discovery import build
    yt = build("youtube", "v3", credentials=creds, cache_discovery=False)
    ya = build("youtubeAnalytics", "v2", credentials=creds, cache_discovery=False)
    return yt, ya


def my_channel(yt) -> dict:
    items = yt.channels().list(part="snippet,contentDetails", mine=True).execute().get("items") or []
    if not items:
        sys.exit("This Google account has no YouTube channel. " + AUTH_HINT)
    return items[0]


# ---------------------------------------------------------------- auth / check
def cmd_auth(a) -> None:
    from google_auth_oauthlib.flow import InstalledAppFlow
    if not CLIENT.exists():
        sys.exit(f"missing OAuth client file: {CLIENT}")
    flow = InstalledAppFlow.from_client_secrets_file(str(CLIENT), SCOPES)
    print("A browser tab will open. Pick the Google account that owns tuliptalks, then PICK THE tuliptalks CHANNEL.")
    creds = flow.run_local_server(port=0, prompt="select_account consent", access_type="offline")
    SECRET.mkdir(parents=True, exist_ok=True)
    TOKEN.write_text(creds.to_json(), encoding="utf-8")
    try:
        yt, _ = services(creds)
        ch = my_channel(yt)
    except SystemExit:
        TOKEN.unlink(missing_ok=True)
        raise
    if ch["id"] != CHANNEL:
        TOKEN.unlink(missing_ok=True)
        sys.exit(f"WRONG CHANNEL: you picked '{ch['snippet']['title']}' ({ch['id']}). "
                 f"Token deleted, nothing saved. Run auth again and pick tuliptalks ({CHANNEL}).")
    print(f"Signed in: {ch['snippet']['title']}")


def cmd_check(a) -> None:
    print(f"client file: {'present' if CLIENT.exists() else 'MISSING'} ({CLIENT})")
    if not TOKEN.exists():
        print(f"analytics token: NOT FOUND ({TOKEN})")
        print(AUTH_HINT)
        return
    raw = json.loads(TOKEN.read_text(encoding="utf-8"))
    granted = raw.get("scopes") or []
    if isinstance(granted, str):
        granted = granted.split()
    print(f"analytics token: present ({TOKEN})")
    print("scopes: " + (", ".join(granted) or "(not recorded)"))
    missing = [s for s in SCOPES if granted and s not in granted]
    if missing:
        print("MISSING scopes: " + ", ".join(missing) + "\n" + AUTH_HINT)
    was_valid = None
    try:
        from google.oauth2.credentials import Credentials
        was_valid = Credentials.from_authorized_user_file(str(TOKEN), SCOPES).valid
    except Exception:  # noqa: BLE001
        pass
    creds = load_creds(refresh=True)   # exits with a clear message if refresh fails
    print("refresh: " + ("not needed (still valid)" if was_valid else "OK (refreshed)"))
    if creds.expiry:
        print(f"access valid until: {creds.expiry.isoformat(timespec='seconds')}Z")
    from googleapiclient.errors import HttpError
    try:
        yt, _ = services(creds)
        ch = my_channel(yt)
        ok = "OK" if ch["id"] == CHANNEL else f"WRONG CHANNEL (expected {CHANNEL})"
        print(f"channel: {ch['snippet']['title']} ({ch['id']}) {ok}")
    except HttpError as e:
        s, r, m = http_reason(e)
        print(f"channel lookup failed: {s} {r} {m[:200]}")


# ---------------------------------------------------------------- pull
def list_videos(yt, uploads: str, since: date) -> list[dict]:
    ids, page = [], None
    while True:
        r = yt.playlistItems().list(part="contentDetails", playlistId=uploads,
                                    maxResults=50, pageToken=page).execute()
        for it in r.get("items", []):
            ids.append(it["contentDetails"]["videoId"])
        page = r.get("nextPageToken")
        if not page:
            break
    out = []
    for i in range(0, len(ids), 50):
        r = yt.videos().list(part="snippet,contentDetails,status",
                             id=",".join(ids[i:i + 50])).execute()
        for v in r.get("items", []):
            pub = v["snippet"].get("publishedAt") or ""
            if pub and date.fromisoformat(pub[:10]) < since:
                continue
            out.append({
                "id": v["id"],
                "title": v["snippet"].get("title", ""),
                "publishedAt": pub,
                "privacy": v.get("status", {}).get("privacyStatus"),
                "duration_iso": v["contentDetails"].get("duration"),
                "duration": iso_seconds(v["contentDetails"].get("duration")),
            })
    return sorted(out, key=lambda v: v["publishedAt"], reverse=True)


def rows_to_dicts(resp) -> list[dict]:
    names = [h["name"] for h in resp.get("columnHeaders", [])]
    return [dict(zip(names, row)) for row in resp.get("rows") or []]


def query(ya, **kw):
    return ya.reports().query(ids="channel==MINE", **kw).execute()


STATE = {"engaged_ok": True, "rrp_ok": True}


def pull_totals(ya, vid: str, start: str, end: str) -> dict:
    from googleapiclient.errors import HttpError
    metrics = [m for m in TOTAL_METRICS if STATE["engaged_ok"] or m != "engagedViews"]
    try:
        resp = query(ya, startDate=start, endDate=end, metrics=",".join(metrics), filters=f"video=={vid}")
    except HttpError as e:
        classify(e)
        st, _, msg = http_reason(e)
        if STATE["engaged_ok"] and st == 400 and ("engaged" in msg.lower() or "metric" in msg.lower()):
            STATE["engaged_ok"] = False   # metric rejected: drop it for the rest of the run
            return pull_totals(ya, vid, start, end)
        raise
    rows = rows_to_dicts(resp)
    out = {m: None for m in TOTAL_METRICS}
    if rows:
        out.update(rows[0])
    return out


def pull_retention(ya, vid: str, start: str, end: str, with_rrp: bool = True) -> list[dict]:
    """Retention queries need exactly one video filter. relativeRetentionPerformance can be
    refused for low-view videos: retry this video without it and store null."""
    from googleapiclient.errors import HttpError
    metrics = "audienceWatchRatio,relativeRetentionPerformance" if with_rrp else "audienceWatchRatio"
    try:
        resp = query(ya, startDate=start, endDate=end, dimensions="elapsedVideoTimeRatio",
                     metrics=metrics, filters=f"video=={vid}", sort="elapsedVideoTimeRatio")
    except HttpError as e:
        classify(e)
        if with_rrp and http_reason(e)[0] == 400:
            STATE["rrp_ok"] = False   # recorded in the snapshot: at least one video lacked it
            return pull_retention(ya, vid, start, end, with_rrp=False)
        raise
    pts = []
    for r in rows_to_dicts(resp):
        pts.append({"ratio": r.get("elapsedVideoTimeRatio"),
                    "audienceWatchRatio": r.get("audienceWatchRatio"),
                    "relativeRetentionPerformance": r.get("relativeRetentionPerformance")})
    return pts


def pull_traffic(ya, vid: str, start: str, end: str) -> dict:
    resp = query(ya, startDate=start, endDate=end, dimensions="insightTrafficSourceType",
                 metrics="views", filters=f"video=={vid}", sort="-views")
    return {r["insightTrafficSourceType"]: r["views"] for r in rows_to_dicts(resp)}


def cmd_pull(a) -> None:
    from googleapiclient.errors import HttpError
    creds = load_creds()
    yt, ya = services(creds)
    try:
        ch = my_channel(yt)
    except HttpError as e:
        classify(e)
        raise
    if ch["id"] != CHANNEL:
        sys.exit(f"Token is for '{ch['snippet']['title']}' ({ch['id']}), not tuliptalks. {AUTH_HINT}")
    today = date.today()
    since = today - timedelta(days=a.days)
    uploads = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    try:
        vids = list_videos(yt, uploads, since)
    except HttpError as e:
        classify(e)
        raise
    print(f"{ch['snippet']['title']}: {len(vids)} videos published since {since}")

    stopped = None
    for i, v in enumerate(vids, 1):
        start = (v["publishedAt"] or str(since))[:10]
        end = str(today)
        v["errors"] = []
        for key, fn in (("totals", pull_totals), ("retention", pull_retention), ("traffic", pull_traffic)):
            try:
                res = fn(ya, v["id"], start, end)
            except Stop as s:
                stopped = str(s)
                break
            except HttpError as e:
                st, r, m = http_reason(e)
                v["errors"].append(f"{key}: {st} {r} {m[:160]}")
                res = None
            if key == "totals":
                v.update(res or {m: None for m in TOTAL_METRICS})
            else:
                v[key] = res
        if stopped:
            break
        avp = v.get("averageViewPercentage")
        print(f"  [{i}/{len(vids)}] {v['id']}  views={v.get('views')}  avg%={avp}  "
              f"curve={len(v.get('retention') or [])}pts  {v['title'][:50]}"
              + ("  ERR" if v["errors"] else ""))

    done = [v for v in vids if "errors" in v]
    if not done:
        sys.exit(stopped or "nothing pulled")
    captured = datetime.now().isoformat(timespec="seconds")
    snap = {
        "captured": captured,
        "account": ACCOUNT,
        "channel": {"id": ch["id"], "title": ch["snippet"]["title"]},
        "window": {"days": a.days, "published_since": str(since), "end": str(today),
                   "totals": "lifetime: publish date -> end"},
        "engagedViews_supported": STATE["engaged_ok"],
        "relativeRetentionPerformance_all_videos": STATE["rrp_ok"],
        "partial": bool(stopped),
        "videos": done,
    }
    dest = save_snapshot(snap)
    print(f"stored {dest}  ({len(done)} videos{', PARTIAL' if stopped else ''})")
    if stopped:
        sys.exit(stopped)


def save_snapshot(snap: dict) -> Path:
    d = STORE / "snapshots"
    d.mkdir(parents=True, exist_ok=True)
    dest = d / (snap["captured"].replace(":", "-") + ".json")
    if dest.exists():
        sys.exit(f"snapshot already exists at {dest} - snapshots are never overwritten; wait a second")
    dest.write_text(json.dumps(snap, indent=1, ensure_ascii=False), encoding="utf-8")
    vj = STORE / "videos.json"
    merged = {v["id"]: v for v in (json.loads(vj.read_text(encoding="utf-8")) if vj.exists() else [])}
    for v in snap["videos"]:
        row = merged.get(v["id"], {})
        row.update({k: val for k, val in v.items() if val is not None and k != "retention"})
        row["last_seen"] = snap["captured"]
        merged[v["id"]] = row
    vj.write_text(json.dumps(sorted(merged.values(), key=lambda r: r.get("publishedAt") or "", reverse=True),
                             indent=1, ensure_ascii=False), encoding="utf-8")
    return dest


# ---------------------------------------------------------------- report
def curve_stats(points: list[dict], duration: int | None) -> dict:
    """half-gone point + biggest single drop between consecutive curve points."""
    pts = sorted((p for p in points or [] if p.get("ratio") is not None
                  and p.get("audienceWatchRatio") is not None), key=lambda p: p["ratio"])
    out = {"half_ratio": None, "half_s": None, "drop": None, "drop_from": None,
           "drop_to": None, "drop_from_s": None, "drop_to_s": None}
    if not pts:
        return out
    for p in pts:
        if p["audienceWatchRatio"] < 0.5:
            out["half_ratio"] = p["ratio"]
            out["half_s"] = p["ratio"] * duration if duration else None
            break
    best = None
    for a, b in zip(pts, pts[1:]):
        d = a["audienceWatchRatio"] - b["audienceWatchRatio"]
        if best is None or d > best[0]:
            best = (d, a["ratio"], b["ratio"])
    if best and best[0] > 0:
        out.update(drop=best[0], drop_from=best[1], drop_to=best[2])
        if duration:
            out.update(drop_from_s=best[1] * duration, drop_to_s=best[2] * duration)
    return out


def latest_snapshot() -> tuple[dict, int]:
    d = STORE / "snapshots"
    files = sorted(d.glob("*.json")) if d.is_dir() else []
    if not files:
        sys.exit(f"no snapshots yet in {d} - run `python scripts/yt_retention.py pull` first")
    return json.loads(files[-1].read_text(encoding="utf-8")), len(files)


def fnum(x, fmt="{:,.0f}"):
    return "-" if x is None else fmt.format(x)


def cmd_report(a) -> None:
    if a.file:
        snap, n = json.loads(Path(a.file).read_text(encoding="utf-8")), 1
    else:
        snap, n = latest_snapshot()
    vids = snap.get("videos") or []
    print(f"{snap.get('channel', {}).get('title', ACCOUNT)}   snapshot {snap.get('captured')}   "
          f"({n} snapshot{'s' if n != 1 else ''} on file){'   PARTIAL' if snap.get('partial') else ''}")
    vids = sorted(vids, key=lambda v: (v.get("averageViewPercentage") is None,
                                       -(v.get("averageViewPercentage") or 0)))
    hdr = f"{'#':>2} {'avg%':>6} {'avgDur':>6} {'len':>4} {'views':>7} {'engaged':>7} {'likes':>5} {'shr':>4} {'subs':>4}  {'pub':10}  title"
    print("\n" + hdr + "\n" + "-" * len(hdr))
    for i, v in enumerate(vids, 1):
        print(f"{i:>2} {fnum(v.get('averageViewPercentage'), '{:.1f}'):>6} "
              f"{fnum(v.get('averageViewDuration'), '{:.0f}s'):>6} {fnum(v.get('duration'), '{}s'):>4} "
              f"{fnum(v.get('views')):>7} {fnum(v.get('engagedViews')):>7} {fnum(v.get('likes')):>5} "
              f"{fnum(v.get('shares')):>4} {fnum(v.get('subscribersGained')):>4}  "
              f"{(v.get('publishedAt') or '')[:10]:10}  {(v.get('title') or '')[:48]}")

    print("\nretention curves (audienceWatchRatio; >1.0 = rewatches)")
    for i, v in enumerate(vids, 1):
        dur = v.get("duration")
        s = curve_stats(v.get("retention") or [], dur)
        if not v.get("retention"):
            print(f"{i:>2} no curve yet (too few views / analytics lag)   {(v.get('title') or '')[:48]}")
            for err in v.get("errors") or []:
                print(f"     ! {err}")
            continue
        half = ("never below 50%" if s["half_ratio"] is None else
                f"half gone at {s['half_ratio'] * 100:.0f}%" + (f" ({s['half_s']:.1f}s)" if s["half_s"] is not None else ""))
        if s["drop"] is None:
            drop = "no drop"
        else:
            drop = (f"biggest drop -{s['drop']:.2f} at {s['drop_from'] * 100:.0f}->{s['drop_to'] * 100:.0f}%"
                    + (f" ({s['drop_from_s']:.1f}s->{s['drop_to_s']:.1f}s)" if s["drop_from_s"] is not None else ""))
        rrp = [p.get("relativeRetentionPerformance") for p in v["retention"]
               if p.get("relativeRetentionPerformance") is not None]
        rel = f"  vs-similar {sum(rrp) / len(rrp):.2f}" if rrp else ""
        print(f"{i:>2} {half:<28} {drop:<44}{rel}  {(v.get('title') or '')[:40]}")
        if v.get("traffic"):
            tot = sum(v["traffic"].values()) or 1
            print("     traffic: " + "  ".join(f"{k} {100 * n / tot:.0f}%" for k, n in list(v["traffic"].items())[:4]))
        for err in v.get("errors") or []:
            print(f"     ! {err}")


# ---------------------------------------------------------------- main
def main() -> None:
    p = argparse.ArgumentParser(description="Read-only YouTube Analytics retention puller (tuliptalks).")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("auth").set_defaults(fn=cmd_auth)
    sub.add_parser("check").set_defaults(fn=cmd_check)
    pp = sub.add_parser("pull")
    pp.add_argument("--days", type=int, default=90)
    pp.set_defaults(fn=cmd_pull)
    rp = sub.add_parser("report")
    rp.add_argument("--file", help=argparse.SUPPRESS)
    rp.set_defaults(fn=cmd_report)
    a = p.parse_args()
    try:
        a.fn(a)
    except Stop as s:
        sys.exit(str(s))


if __name__ == "__main__":
    main()
