# Auto-posting: YouTube + Instagram (+ TikTok drafts)

`scripts/autopost.py` posts queued videos with nobody at the keyboard.

- Windows Task Scheduler (`ExplainerAutopost`) runs `autopost.py run` every hour.
- **YouTube:** each video is uploaded up to 7 days ahead, set private with a publish time, so YouTube makes it public on schedule. This works even if the PC is off at that moment.
- **Instagram:** each Reel is published once its time slot has passed. The PC must be on and awake for that hourly run.
- **TikTok:** handled by `tiktok_drafts.py` instead. TikTok's API only allows public posts from apps it has audited, and it rarely approves personal tools. The video lands in your TikTok inbox as a draft and you tap Post. See `TIKTOK_SETUP.md`.

Slots are 11:00 and 18:00 Pacific (`slots_utc` in `autopost.json`).

## Everyday use

```
python scripts/autopost.py add "<...>/27 Something.mp4"   # needs the sibling .caption.txt
python scripts/autopost.py list
python scripts/autopost.py drop 3        # remove an item before it posts
python scripts/autopost.py pause         # emergency stop (resume to restart)
python scripts/autopost.py check         # are the connections healthy?
```

Each run is recorded in `posting/autopost.log`.

## One-time setup

### YouTube (channel: tuliptalks)

1. Stop the sign-in from expiring every 7 days. In Google Cloud, open Google Auth Platform → **Audience** for project `sidequest-4e8b0` and click **Publish app**: https://console.cloud.google.com/auth/audience?project=sidequest-4e8b0
   - The app stays unverified. During sign-in Google shows a "Google hasn't verified this app" screen. Click Advanced → Go to (app). That is expected for your own app.
2. Run `python scripts/autopost.py auth youtube`, sign in, and pick the **tuliptalks** channel.

### Instagram

1. Make the Instagram account for the explainers in the phone app.
2. Switch it to a Creator account: Settings → Account type and tools → Switch to professional account → **Creator**.
3. Go to https://developers.facebook.com, choose **Create app**, and pick the use case **"Manage messaging & content on Instagram"**.
4. In the app, open **Instagram → API setup with Instagram login**.
5. Under **Generate access tokens**, click **Add account** and log in with the explainer account. Then click **Generate token** and copy it.
   - The app can stay in Development mode, because it only posts to an account that has a role on it.
6. Run `python scripts/autopost.py auth instagram` and paste the token. The input is hidden.
   - Reels whose slot passed before you connected get new future slots, so they don't all post at once.
7. Install `cloudflared`, Cloudflare's free tunnel tool. No account is needed.
   - Instagram's API only takes a video *link*. For each Reel, the script serves the file through a temporary `trycloudflare.com` link that contains a random token and closes as soon as Instagram has fetched the video.
   - Install from https://github.com/cloudflare/cloudflared/releases, putting the exe at `%USERPROFILE%\.autopost\bin\cloudflared.exe` or on PATH.

The token lasts 60 days, and the script refreshes it every week automatically.

## Secrets

All secrets live in `%USERPROFILE%\.autopost\` and never go in the repo:
- `youtube_token.json`
- `youtube_channel.json`
- `instagram.json`

The YouTube OAuth client is reused from `~/storyshorts/yt_uploader/client_secret.json`.

## Limits

- **YouTube:** an unverified project gets about 6–9 uploads a day. The script stops and resumes on the next run.
- **Instagram:** 100 API posts per 24 h.

## Phone alerts (ntfy)

`python scripts/autopost.py notify setup` creates a private topic, stored in `~/.autopost/notify.json`.

In the free **ntfy** phone app, subscribe to that topic on the server ntfy.sh. You get:
- "Live on YouTube" with a link, at most about 1 h after each video goes public (the hourly run checks it).
- "Live on Instagram" for each Reel.
- A warning if an upload fails or the YouTube sign-in expires (each kind at most once every 12 h).

`notify test` sends a test message.
