# Nelva video gate: setup

The landing page (`docs/videos/`) sits on GitHub Pages. This Worker is the lock: it checks an access code and returns short-lived signed video tokens.

## One-time setup
1. **Lock the videos.** In Cloudflare Stream, turn on "Require signed URLs" for each of the 5 videos (Stream > video > Settings). Plain watch links stop working after this. That is the point.
2. **API token.** My Profile > API Tokens > Create Token, permission `Account > Stream > Edit`. Keep it for step 5.
3. **KV store for codes.** `npx wrangler kv namespace create CODES`. Paste the returned id into `wrangler.toml`.
4. **Edit `wrangler.toml`.** Set `ACCOUNT_ID` and `ALLOWED_ORIGINS` (your GitHub Pages origin, for example `https://yourname.github.io`).
5. **Deploy.**
   ```
   cd worker
   npx wrangler secret put STREAM_TOKEN      # paste the API token from step 2
   npx wrangler deploy
   ```
6. Copy the Worker URL it prints (`https://nelva-video-gate.<you>.workers.dev`) into `WORKER_URL` at the top of `docs/videos/index.html`.

## Codes (one per prospect)
```
# create or change
npx wrangler kv key put --remote --binding=CODES "code:ADAM-7K2Q" '{"label":"Sample Practice","expires":"2027-03-31"}'
# revoke (keeps a record)
npx wrangler kv key put --remote --binding=CODES "code:ADAM-7K2Q" '{"label":"Sample Practice","revoked":true}'
# delete
npx wrangler kv key delete --remote --binding=CODES "code:ADAM-7K2Q"
# list
npx wrangler kv key list --remote --binding=CODES --prefix=code:
```
Codes are not case sensitive. Pick random ones (`ADAM-7K2Q` style), not guessable words.

## Good to know
- Revoking stops new unlocks. A viewer who already unlocked keeps playback until their token expires (1 hour, `TOKEN_TTL_SECONDS`).
- Wrong-code throttle is 8 tries per IP per 10 minutes (KV is eventually consistent, so it is approximate).
- Adding or removing a video: edit `VIDEOS` in `worker.js` and `VIDEOS` in `docs/videos/index.html`.
