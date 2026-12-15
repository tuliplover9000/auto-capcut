"""Unattended poster for the faceless-explainer channel: YouTube Shorts + Instagram Reels.

Every queued video gets the earliest free time slot (slots_utc in the queue file; 3 a day). `run` is idempotent and is
meant to be called every hour by Windows Task Scheduler (see `install`):
  * YouTube  - uploaded up to 7 days ahead as PRIVATE with publishAt = slot, so
               YouTube itself publishes it on time (works even if this PC is off).
  * Instagram- published as a Reel once its slot has passed (needs the PC on).
TikTok is NOT here: its API only allows public posts for audited apps, so TikTok
goes through scripts/tiktok_drafts.py (draft in your inbox, you tap Post).

Commands
  python scripts/autopost.py add <mp4> [...] [--only youtube|instagram]
  python scripts/autopost.py list
  python scripts/autopost.py run [--dry]
  python scripts/autopost.py check
  python scripts/autopost.py auth youtube          # browser sign-in, pick the channel
  python scripts/autopost.py auth instagram        # paste a long-lived token (hidden)
  python scripts/autopost.py drop <n>              # remove queue item n (before it posts)
  python scripts/autopost.py pause | resume        # stop / restart all posting
  python scripts/autopost.py install | uninstall   # hourly Windows scheduled task

Caption source: the sibling `<video>.caption.txt` (TITLE (YouTube) + CAPTION blocks).
Secrets live in ~/.autopost/ (never in the repo). Queue: explainers/posting/autopost.json.
"""
from __future__ import annotations

import argparse
import http.server
import json
import os
import re
import secrets
import shutil
import socketserver
import subprocess
import sys
import threading
import time
from datetime import datetime, timedelta, timezone
from getpass import getpass
from pathlib import Path

import requests

if sys.stdout is None:  # pythonw (scheduled task) has no console
    sys.stdout = sys.stderr = open(os.devnull, "w", encoding="utf-8")
else:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = Path(__file__).resolve().parent.parent
QUEUE = HERE / "posting" / "autopost.json"
LOG = HERE / "posting" / "autopost.log"
LOCK = HERE / "posting" / ".autopost.lock"
SECRET = Path.home() / ".autopost"
YT_TOKEN = SECRET / "youtube_token.json"
IG_TOKEN = SECRET / "instagram.json"
YT_CLIENT = Path.home() / "storyshorts" / "yt_uploader" / "client_secret.json"
YT_SCOPES = ["https://www.googleapis.com/auth/youtube.upload",
             "https://www.googleapis.com/auth/youtube.readonly"]
YT_CHANNEL = "UCO6sT1v4YcwjGcxfAwAhkag"   # tuliptalks (@tuliptalks9000); uploads refuse any other channel
IG_GRAPH ="https://graph.instagram.com/v23.0"
TASK_NAME = "ExplainerAutopost"
DEFAULT_SLOTS = [19, 23, 2]       # UTC hours = 11:00 / 15:00 / 18:00 US Pacific (winter)
YT_AHEAD = timedelta(days=7)
UTC = timezone.utc


# ---------------------------------------------------------------- utilities
def now() -> datetime:
    return datetime.now(UTC)


def iso(d: datetime) -> str:
    return d.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def log(msg: str) -> None:
    line = f"{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}  {msg}"
    print(line)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def load() -> dict:
    if QUEUE.exists():
        return json.loads(QUEUE.read_text(encoding="utf-8"))
    return {"slots_utc": DEFAULT_SLOTS, "paused": False, "items": []}


def save(q: dict) -> None:
    QUEUE.parent.mkdir(parents=True, exist_ok=True)
    tmp = QUEUE.with_suffix(".tmp")
    tmp.write_text(json.dumps(q, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(QUEUE)


def read_secret(p: Path) -> dict | None:
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def write_secret(p: Path, data: dict) -> None:
    SECRET.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, indent=2), encoding="utf-8")


def parse_caption(txt: str) -> tuple[str, str]:
    """Return (youtube_title, caption) from a .caption.txt file."""
    lines = txt.splitlines()
    title, cap_start = "", None
    for i, ln in enumerate(lines):
        if ln.strip().upper().startswith("TITLE") and not title:
            after = ln.split(":", 1)[1].strip() if ":" in ln else ""
            if after:
                title = after
            else:
                title = next((l.strip() for l in lines[i + 1:] if l.strip()), "")
        if ln.strip().upper().startswith("CAPTION") and cap_start is None:
            cap_start = i + 1
    if not title or cap_start is None:
        raise ValueError("caption file needs a TITLE line and a CAPTION block")
    caption = "\n".join(lines[cap_start:]).strip()
    return title, caption


def hashtags(caption: str) -> list[str]:
    return list(dict.fromkeys(re.findall(r"#(\w+)", caption)))


def next_slot(q: dict, after: datetime) -> datetime:
    hours = sorted(q.get("slots_utc") or DEFAULT_SLOTS)
    taken = {it["slot"] for it in q["items"]}
    day = after.replace(minute=0, second=0, microsecond=0)
    for _ in range(24 * 400):
        if day > after and day.hour in hours and iso(day) not in taken:
            return day
        day += timedelta(hours=1)
    raise RuntimeError("no free slot")


# ---------------------------------------------------------------- phone alerts
NOTIFY = SECRET / "notify.json"   # {"topic": "<random>"} -> ntfy.sh push to the phone app


def notify(title: str, msg: str, click: str | None = None, tags: str = "", priority: int = 3) -> bool:
    """True = the ntfy SERVER accepted it. That does not prove the phone is subscribed."""
    c = read_secret(NOTIFY)
    if not c:
        return False
    body = {"topic": c["topic"], "title": title, "message": msg, "priority": priority}
    if click:
        body["click"] = click
    if tags:
        body["tags"] = tags.split(",")
    try:
        requests.post("https://ntfy.sh/", json=body, timeout=15).raise_for_status()
        return True
    except requests.RequestException as e:
        log(f"notify failed: {e}")
        return False


def alert_once(q: dict, key: str, title: str, msg: str, hours: int = 12) -> None:
    """Problem alerts, at most once per `hours` per kind of problem."""
    seen = q.setdefault("alerts", {})
    if time.time() - seen.get(key, 0) > hours * 3600:
        notify(title, msg, tags="warning", priority=4)
        seen[key] = time.time()
        save(q)


def yt_announce_live(q: dict) -> None:
    """Tell the phone when a scheduled YouTube video has actually gone public."""
    due = [it for it in q["items"] if it.get("youtube", {}).get("status") == "posted"
           and not it["youtube"].get("notified") and parse_iso(it["youtube"]["publishAt"]) <= now()]
    if not due or not NOTIFY.exists():
        return
    ids = [it["youtube"]["id"] for it in due][:50]
    st = {v["id"]: v["status"]["privacyStatus"]
          for v in yt_service().videos().list(part="status", id=",".join(ids)).execute()["items"]}
    for it in due:
        y = it["youtube"]
        if st.get(y["id"]) == "public":
            notify("Live on YouTube", it["title"].replace(" #shorts", ""), click=y["url"], tags="tv")
            y["notified"] = iso(now())
            save(q)
            log(f"notified live: {Path(it['file']).name}")


def cmd_notify(a) -> None:
    if a.action == "setup":
        c = read_secret(NOTIFY) or {"topic": "explainers-" + secrets.token_hex(8)}
        write_secret(NOTIFY, c)
        print(f"ntfy topic: {c['topic']}\nIn the ntfy phone app: + -> Subscribe to topic -> paste it (server ntfy.sh).")
    else:
        notify("Autopost test", "Phone alerts are working.", tags="white_check_mark")
        print("sent")


# ---------------------------------------------------------------- YouTube
def yt_service():
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    if not YT_TOKEN.exists():
        raise RuntimeError("YouTube not signed in: run `autopost.py auth youtube`")
    creds = Credentials.from_authorized_user_file(str(YT_TOKEN), YT_SCOPES)
    if not creds.valid:
        creds.refresh(Request())
        YT_TOKEN.write_text(creds.to_json(), encoding="utf-8")
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def yt_auth() -> None:
    from google_auth_oauthlib.flow import InstalledAppFlow
    if not YT_CLIENT.exists():
        sys.exit(f"missing OAuth client file: {YT_CLIENT}")
    flow = InstalledAppFlow.from_client_secrets_file(str(YT_CLIENT), YT_SCOPES)
    print("A browser tab will open. Sign in and PICK THE CHANNEL the explainers go to.")
    creds = flow.run_local_server(port=0, prompt="consent", access_type="offline")
    SECRET.mkdir(parents=True, exist_ok=True)
    YT_TOKEN.write_text(creds.to_json(), encoding="utf-8")
    ch = yt_service().channels().list(part="snippet", mine=True).execute()["items"][0]
    if ch["id"] != YT_CHANNEL:
        YT_TOKEN.unlink(missing_ok=True)
        sys.exit(f"WRONG CHANNEL: you picked '{ch['snippet']['title']}' ({ch['id']}). "
                 f"Nothing was saved. Run again and pick tuliptalks ({YT_CHANNEL}).")
    meta = read_secret(SECRET / "youtube_channel.json") or {}
    meta.update({"id": ch["id"], "title": ch["snippet"]["title"]})
    write_secret(SECRET / "youtube_channel.json", meta)
    print(f"Signed in. Posting to channel: {ch['snippet']['title']} ({ch['id']})")


def yt_upload(it: dict, publish_at: datetime | None, dry: bool) -> str:
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload
    title = it["title"][:100]
    body = {
        "snippet": {"title": title, "description": it["caption"][:4900],
                    "tags": hashtags(it["caption"])[:15], "categoryId": "24"},
        "status": {"privacyStatus": "private" if publish_at else "public",
                   "selfDeclaredMadeForKids": False},
    }
    if publish_at:
        body["status"]["publishAt"] = iso(publish_at)
    if dry:
        log(f"[dry] YouTube upload {Path(it['file']).name} publishAt={body['status'].get('publishAt')}")
        return "DRY"
    yt = yt_service()
    mine = yt.channels().list(part="id", mine=True).execute()["items"][0]["id"]
    if mine != YT_CHANNEL:
        raise RuntimeError(f"auth: token is for channel {mine}, not tuliptalks {YT_CHANNEL}; re-run auth")
    media = MediaFileUpload(it["file"], mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    try:
        while resp is None:
            _, resp = req.next_chunk()
    except HttpError as e:
        if b"uploadLimitExceeded" in e.content or b"quotaExceeded" in e.content:
            raise LimitHit("YouTube daily upload limit; resumes next run") from e
        raise
    return resp["id"]


class LimitHit(Exception):
    pass


# ---------------------------------------------------------------- Instagram
def ig_creds() -> dict:
    c = read_secret(IG_TOKEN)
    if not c:
        raise RuntimeError("Instagram not connected: run `autopost.py auth instagram`")
    # Long-lived tokens last 60 days; refresh once they are > 7 days old.
    if time.time() - c.get("refreshed", 0) > 7 * 86400:
        r = requests.get("https://graph.instagram.com/refresh_access_token",
                         params={"grant_type": "ig_refresh_token", "access_token": c["token"]}, timeout=30)
        if r.ok and r.json().get("access_token"):
            c["token"] = r.json()["access_token"]
            c["refreshed"] = time.time()
            write_secret(IG_TOKEN, c)
            log("Instagram token refreshed")
        else:
            log(f"Instagram token refresh failed: {r.status_code} {r.text[:200]}")
    return c


def ig_auth() -> None:
    print("Paste the Instagram long-lived access token (input is hidden).")
    tok = getpass("token: ").strip()
    r = requests.get(f"{IG_GRAPH}/me", params={"fields": "user_id,username", "access_token": tok}, timeout=30)
    if not r.ok:
        sys.exit(f"token rejected: {r.status_code} {r.text[:300]}")
    me = r.json()
    write_secret(IG_TOKEN, {"token": tok, "user_id": me.get("user_id") or me["id"],
                            "username": me.get("username"), "refreshed": time.time()})
    print(f"Connected Instagram @{me.get('username')}")
    # Reels whose slot passed while Instagram wasn't connected get fresh future
    # slots (2/day) instead of all firing at once.
    q = load()
    hours = sorted(q.get("slots_utc") or DEFAULT_SLOTS)
    t = now().replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
    moved = 0
    for it in sorted(q["items"], key=lambda i: i["slot"]):
        g = it.get("instagram")
        if g and g["status"] == "queued" and parse_iso(g.get("slot", it["slot"])) < now():
            while t.hour not in hours:
                t += timedelta(hours=1)
            g["slot"] = iso(t)
            t += timedelta(hours=1)
            moved += 1
    save(q)
    if moved:
        print(f"re-slotted {moved} overdue Reels from {iso(now())} onward")


class _OneFile(http.server.BaseHTTPRequestHandler):
    path_token = ""
    file = ""

    def do_GET(self):  # noqa: N802
        if self.path.split("?")[0] != f"/{self.path_token}.mp4":
            self.send_error(404)
            return
        size = os.path.getsize(self.file)
        start, end = 0, size - 1
        rng = self.headers.get("Range")
        m = re.match(r"bytes=(\d*)-(\d*)", rng or "")
        if m and (m.group(1) or m.group(2)):
            if m.group(1):
                start = int(m.group(1))
                end = int(m.group(2)) if m.group(2) else size - 1
            else:
                start = size - int(m.group(2))
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        else:
            self.send_response(200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        if self.command == "HEAD":
            return
        with open(self.file, "rb") as f:
            f.seek(start)
            left = end - start + 1
            while left > 0:
                chunk = f.read(min(1 << 20, left))
                if not chunk:
                    break
                self.wfile.write(chunk)
                left -= len(chunk)

    do_HEAD = do_GET

    def log_message(self, *a):
        pass


def cloudflared_bin() -> str | None:
    p = shutil.which("cloudflared")
    if p:
        return p
    local = SECRET / "bin" / "cloudflared.exe"
    return str(local) if local.exists() else None


class PublicFile:
    """Serve one local file at a temporary public HTTPS URL (Cloudflare quick tunnel).
    Instagram's API only accepts a video URL it can fetch; the tunnel lives only
    while the Reel is being created and the URL has an unguessable token."""

    def __init__(self, file: str):
        self.file = file

    def __enter__(self) -> str:
        cf = cloudflared_bin()
        if not cf:
            raise RuntimeError("cloudflared not installed (needed to hand Instagram the video)")
        tok = secrets.token_urlsafe(24)
        handler = type("H", (_OneFile,), {"path_token": tok, "file": self.file})
        self.httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
        self.httpd.daemon_threads = True
        port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.proc = subprocess.Popen([cf, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"],
                                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        base, t0 = None, time.time()
        while time.time() - t0 < 60 and base is None:
            line = self.proc.stdout.readline()
            m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line or "")
            if m:
                base = m.group(0)
        if not base:
            self.__exit__()
            raise RuntimeError("cloudflared tunnel did not start")
        threading.Thread(target=lambda: [None for _ in self.proc.stdout], daemon=True).start()
        url = f"{base}/{tok}.mp4"
        for _ in range(30):  # wait for DNS + tunnel to answer
            try:
                if requests.head(url, timeout=10).status_code == 200:
                    return url
            except requests.RequestException:
                pass
            time.sleep(2)
        self.__exit__()
        raise RuntimeError("tunnel URL never became reachable")

    def __exit__(self, *a):
        try:
            self.proc.terminate()
        except Exception:
            pass
        try:
            self.httpd.shutdown()
        except Exception:
            pass


def ig_publish(it: dict, dry: bool) -> str:
    if dry:
        log(f"[dry] Instagram Reel {Path(it['file']).name}")
        return "DRY"
    c = ig_creds()
    uid, tok = c["user_id"], c["token"]
    with PublicFile(it["file"]) as url:
        r = requests.post(f"{IG_GRAPH}/{uid}/media", timeout=60, data={
            "media_type": "REELS", "video_url": url, "caption": it["caption"][:2200],
            "share_to_feed": "true", "access_token": tok})
        if not r.ok:
            raise RuntimeError(f"container create failed: {r.status_code} {r.text[:300]}")
        cid = r.json()["id"]
        status = "IN_PROGRESS"
        for _ in range(40):  # up to ~10 min of processing
            time.sleep(15)
            s = requests.get(f"{IG_GRAPH}/{cid}", timeout=30,
                             params={"fields": "status_code,status", "access_token": tok}).json()
            status = s.get("status_code", "?")
            if status in ("FINISHED", "ERROR", "EXPIRED"):
                break
        if status != "FINISHED":
            raise RuntimeError(f"Instagram processing ended as {status}: {s}")
    r = requests.post(f"{IG_GRAPH}/{uid}/media_publish", timeout=60,
                      data={"creation_id": cid, "access_token": tok})
    if not r.ok:
        raise RuntimeError(f"publish failed: {r.status_code} {r.text[:300]}")
    return r.json()["id"]


# ---------------------------------------------------------------- commands
def cmd_add(a) -> None:
    q = load()
    plats = [a.only] if a.only else ["youtube", "instagram"]
    # fill the earliest free slot (gaps left by a new slot hour or a dropped item) instead
    # of always appending after the last queued video
    after = now() + timedelta(hours=2)
    for f in a.files:
        p = Path(f).resolve()
        if not p.exists():
            sys.exit(f"no such file: {p}")
        if any(Path(i["file"]) == p for i in q["items"]):
            print(f"already queued: {p.name}")
            continue
        cap = p.with_suffix(".caption.txt")
        if not cap.exists():
            sys.exit(f"missing caption file: {cap.name}")
        title, caption = parse_caption(cap.read_text(encoding="utf-8"))
        if len(title) > 100:
            sys.exit(f"YouTube title is {len(title)} chars (max 100): {title}")
        slot = next_slot(q, after)
        after = slot
        item = {"file": str(p), "title": title, "caption": caption, "slot": iso(slot),
                "added": iso(now())}
        for pl in plats:
            item[pl] = {"status": "queued"}
        q["items"].append(item)
        print(f"queued {p.name}  ->  {slot.astimezone().strftime('%a %d %b %H:%M')} local  [{', '.join(plats)}]")
    save(q)


def cmd_list(a) -> None:
    q = load()
    print(f"slots (UTC): {q['slots_utc']}   paused: {q['paused']}")
    for n, it in enumerate(q["items"]):
        st = "  ".join(f"{pl[:2].upper()}:{it[pl]['status']}" for pl in ("youtube", "instagram") if pl in it)
        when = parse_iso(it["slot"]).astimezone().strftime("%a %d %b %H:%M")
        print(f"{n:>2}  {when}  {st:<32} {Path(it['file']).name}")


def cmd_drop(a) -> None:
    q = load()
    it = q["items"][a.n]
    if any(it.get(pl, {}).get("status") == "posted" for pl in ("youtube", "instagram")):
        print("note: already posted somewhere; this only removes it from the queue "
              "(a scheduled YouTube video must be deleted in YouTube Studio).")
    q["items"].pop(a.n)
    save(q)
    print(f"dropped {Path(it['file']).name}")


def cmd_run(a) -> None:
    if LOCK.exists() and time.time() - LOCK.stat().st_mtime < 3 * 3600:
        print("another run is in progress")
        return
    LOCK.write_text(str(os.getpid()))
    try:
        _run(a.dry)
    finally:
        LOCK.unlink(missing_ok=True)


def _run(dry: bool) -> None:
    q = load()
    if q.get("paused"):
        print("paused")
        return
    t = now()
    # after a daily-limit hit, don't hammer the API every hour
    yt_blocked = "yt_retry_after" in q and parse_iso(q["yt_retry_after"]) > t
    try:
        yt_announce_live(q)
    except Exception as e:  # noqa: BLE001
        log(f"live check failed: {e}")
        if "invalid_grant" in str(e) or "not signed in" in str(e):
            alert_once(q, "yt-auth", "YouTube sign-in expired",
                       "Uploads are stopped. Run: python scripts/autopost.py auth youtube")
    for it in sorted(q["items"], key=lambda i: i["slot"]):
        slot = parse_iso(it["slot"])
        name = Path(it["file"]).name
        y = it.get("youtube")
        if y and y["status"] == "queued" and not yt_blocked and slot - t <= YT_AHEAD:
            try:
                pub = slot if slot - t > timedelta(minutes=20) else None
                vid = yt_upload(it, pub, dry)
                if not dry:
                    y.update(status="posted", id=vid, url=f"https://youtube.com/shorts/{vid}",
                             publishAt=iso(pub) if pub else iso(t))
                    save(q)
                log(f"YouTube OK  {name}  {vid}  publishes {iso(pub) if pub else 'now'}")
            except LimitHit as e:
                log(f"YouTube paused: {e}; next try in 6 h")
                q["yt_retry_after"] = iso(t + timedelta(hours=6))
                save(q)
                yt_blocked = True
            except Exception as e:  # noqa: BLE001
                y["error"] = str(e)[:300]
                y["tries"] = y.get("tries", 0) + 1
                if y["tries"] >= 3:
                    y["status"] = "failed"
                save(q)
                log(f"YouTube ERROR {name}: {e}")
                alert_once(q, "yt-err", "YouTube upload failed", f"{name}: {str(e)[:150]}")
                if "auth" in str(e).lower() or "invalid_grant" in str(e):
                    yt_blocked = True
        if y and y["status"] == "queued" and slot - t < timedelta(hours=12):
            alert_once(q, "yt-late", "YouTube upload running late",
                       f"{name} is due {slot.astimezone().strftime('%a %H:%M')} but isn't uploaded yet")
        g = it.get("instagram")
        if g and g["status"] == "queued" and parse_iso(g.get("slot", it["slot"])) <= t:
            if not IG_TOKEN.exists():
                continue  # not set up yet: stays queued, posts late once connected
            try:
                mid = ig_publish(it, dry)
                if not dry:
                    g.update(status="posted", id=mid, at=iso(now()))
                    save(q)
                log(f"Instagram OK  {name}  {mid}")
                notify("Live on Instagram", it["title"].replace(" #shorts", ""), tags="camera")
            except Exception as e:  # noqa: BLE001
                g["error"] = str(e)[:300]
                g["tries"] = g.get("tries", 0) + 1
                if g["tries"] >= 3:
                    g["status"] = "failed"
                save(q)
                log(f"Instagram ERROR {name}: {e}")
                alert_once(q, "ig-err", "Instagram post failed", f"{name}: {str(e)[:150]}")
            break  # at most one Reel per run, so a late backlog trickles out hourly


def cmd_check(a) -> None:
    ok = True
    try:
        yt = yt_service()
        ch = yt.channels().list(part="snippet", mine=True).execute()["items"][0]
        print(f"YouTube   OK  channel: {ch['snippet']['title']}")
    except Exception as e:  # noqa: BLE001
        ok = False
        print(f"YouTube   --  {e}")
    try:
        c = ig_creds()
        r = requests.get(f"{IG_GRAPH}/{c['user_id']}/content_publishing_limit",
                         params={"access_token": c["token"]}, timeout=30)
        print(f"Instagram OK  @{c.get('username')}  limit: {r.text[:120]}")
    except Exception as e:  # noqa: BLE001
        print(f"Instagram --  {e}")
    print(f"cloudflared: {cloudflared_bin() or 'not installed'}")
    r = subprocess.run(["schtasks", "/Query", "/TN", TASK_NAME], capture_output=True, text=True)
    print(f"scheduled task: {'installed' if r.returncode == 0 else 'not installed'}")
    q = load()
    left = sum(1 for i in q["items"] for pl in ("youtube", "instagram") if i.get(pl, {}).get("status") == "queued")
    print(f"queue: {len(q['items'])} items, {left} platform posts pending, paused={q['paused']}")
    if not ok:
        sys.exit(1)


def cmd_pause(a, flag: bool) -> None:
    q = load()
    q["paused"] = flag
    save(q)
    print("paused" if flag else "resumed")


def cmd_install(a) -> None:
    py = Path(sys.executable)
    pyw = py.with_name("pythonw.exe")
    exe = pyw if pyw.exists() else py
    tr = f'"{exe}" "{Path(__file__).resolve()}" run'
    r = subprocess.run(["schtasks", "/Create", "/F", "/SC", "HOURLY", "/MO", "1", "/ST", "00:05",
                        "/TN", TASK_NAME, "/TR", tr], capture_output=True, text=True)
    print(r.stdout or r.stderr)


def cmd_uninstall(a) -> None:
    r = subprocess.run(["schtasks", "/Delete", "/F", "/TN", TASK_NAME], capture_output=True, text=True)
    print(r.stdout or r.stderr)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("add"); p.add_argument("files", nargs="+"); p.add_argument("--only", choices=["youtube", "instagram"])
    sp.add_parser("list")
    p = sp.add_parser("run"); p.add_argument("--dry", action="store_true")
    sp.add_parser("check")
    p = sp.add_parser("auth"); p.add_argument("platform", choices=["youtube", "instagram"])
    p = sp.add_parser("drop"); p.add_argument("n", type=int)
    sp.add_parser("pause"); sp.add_parser("resume")
    sp.add_parser("install"); sp.add_parser("uninstall")
    p = sp.add_parser("notify"); p.add_argument("action", choices=["setup", "test"])
    a = ap.parse_args()
    {"add": cmd_add, "list": cmd_list, "run": cmd_run, "check": cmd_check, "drop": cmd_drop,
     "auth": lambda a: yt_auth() if a.platform == "youtube" else ig_auth(),
     "pause": lambda a: cmd_pause(a, True), "resume": lambda a: cmd_pause(a, False),
     "install": cmd_install, "uninstall": cmd_uninstall, "notify": cmd_notify}[a.cmd](a)


if __name__ == "__main__":
    main()
