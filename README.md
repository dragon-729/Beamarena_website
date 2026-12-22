# BeamArena (Phase 2: solo)
180 s match against drone waves; 3 weapons, grenade, shield, respawn, radar, local best score. Zoom works with the Sniper.

## Install and offline
Open the HTTPS link in Chrome, then menu → Install app. After one online visit, solo works offline; multiplayer needs internet.

## Final checks
- [ ] Settings survive a reload
- [ ] Muzzle flash, hit marker, ping (joined phones) show
- [ ] On a 2–3 GB phone, play 3 rounds in Auto and note FPS and heat

## Multiplayer modes
Drone race: most drone kills in 180 s; works from different places. Battle: every player for themselves, drones attack too; needs players in the same place. HP 200.

## Multiplayer test (2+ phones, same HTTPS link)
- [ ] Create room, join by code and by link; a 7th player is refused
- [ ] Scan each band; similar colours are refused
- [ ] Ready, Start; hits lower the other phone’s HP; shield blocks
- [ ] Drone race: kills raise the count on both phones
- [ ] Turn one phone’s network off and on: it rejoins; close the host: others see “Lost the host”

Limits: the host phone decides the game but trusts each phone’s colour detection, so cheating is possible. Keep the host app in the foreground. Some mobile networks need a TURN server.

## Solo test
- [ ] Drones appear all around; arrow and radar lead you to them
- [ ] Each weapon reloads; Sniper zooms; grenade and shield work
- [ ] Red arrow shows where damage came from; HP 0 respawns in 5 s
- [ ] After 180 s the score is shown and the best is kept

## Phase 1 base
Camera view, gyro/touch aim, recenter, hold-to-fire laser, sound, FPS overlay.
Run: `npm install && npm run dev` (phone camera needs HTTPS, so test on Pages).

## Deploy
1. Create a GitHub repo and push these files to `main`.
2. Settings → Pages → Source: GitHub Actions.
3. Actions tab → wait for `deploy` (re-run it if Pages was enabled late) → open the URL.

## Phone test
- [ ] Rear camera shows after Allow; deny shows a clear message
- [ ] Turning the phone moves the floor ring; drag and Recenter work
- [ ] Holding FIRE shoots 4/s with sound and vibration
- [ ] Switch apps and return: camera resumes
- [ ] FPS stays steady for 5 minutes

## Troubleshooting
Black screen: use HTTPS in Chrome, not an in-app browser. No gyro: allow motion sensors in site settings; drag to aim.

## Status
All four phases are in this code.

## Netlify
Add new project → Import from GitHub → pick this repo → Deploy. `netlify.toml` sets the build command and `dist` folder. You can delete `.github/workflows/deploy.yml` if you only use Netlify.
