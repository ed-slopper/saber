# Saber Duel: notes for Claude

Browser lightsaber-style duel. The PC (or TV) shows the game, the phone is the saber. No build step: `index.html` + `film.js` (renderer, saber hall) + `duelists.js` (the two saber fighters), and for Standoff `standoff.js` (rules, revolver), `range.js` (the shooting range), `west.js` (street, daylight) and `cowboys.js` (the two gunslingers). `README.md` explains every feature.

## Where things are
- **Work branch:** `claude/eloquent-heisenberg-y7bvig`. The new game lives at its root.
- **`main` is the live site** (GitHub Pages; takes about a minute to update):
  - `/saber/` = the OLD game (root of `main`). Leave it alone unless the owner asks.
  - `/saber/new/` = the NEW game = `new/` on `main`.
  - `/saber/swing.html` = tiny swing test page, "version three".
- **To publish the new game:** commit on the work branch, then copy the changed files (`index.html`, `film.js`, `standoff.js`, `range.js`, `sports.js`, `west.js`, `duelists.js`, `cowboys.js`, `art/...`) into `new/` on `main` and push. Use a temporary `git worktree` for `main`. Never merge the work branch into `main`: it would replace the old game and put the video files on the site.
- Raise the `build 2026-..x` letter in `index.html` with every published change; it shows in the bottom left corner, so the owner can tell whether they have the newest one.
- The new page has its own online lobby (`v2`), so old and new players never meet.

## What the owner decided (don't undo)
- **Hand tracking is "version three". Do not change how the hand moves** (`WAVE`, `imuStep`, `waveTrack`) unless asked. Longer left reach was tried and was "much worse"; a switch for it was also rejected.
- Motion only: no thumb and no camera needed to move.
- The phone is held upright with its **screen facing left** (right for left-handers). The tracking assumes this, and it has to stay obvious on the PC and the phone.
- First-person view is 110 degrees, with a slider in the menu. A narrower "film" view was too hard to see with.
- Look: Empire Strikes Back style lighting, but original characters, arena and names. No Star Wars characters or names.
- Menus: full-bleed art, Italiana titles, Jost text, one white pill button, few words. The owner called an earlier busy design horrible.
- No made-up online players: no named bots, no padded player count. The AI opponent stays and is labelled AI.
- The owner prefers plain language, links and small pictures.

## Standoff mode (cowboy duel)
- One site: it is a mode picked in the menu, not a separate game. Its code is in `standoff.js`; `index.html` switches to it while `GUN` is true. `/saber/new/#standoff` opens straight in it.
- One shot each per round. Head or chest wins, anywhere else they survive. Raising early is a misfire: the round just restarts, with no free shot and no point. No fake-out calls from the ref; the wait from Steady to FIRE is random, 5 to 20 seconds. Aim is calibrated by sighting along the phone's edge at the enemy's head (always the middle of the picture) with one tap, and turns 1:1 with the phone. Split screen only: a second tap at the boots sets how far the aim turns, and only the Calibrate again button may change it. The boots step was tried in single player too and the owner said it messed it up; don't put it back there. No crosshair at all, not even while calibrating; the laser exists only in the Aim test (`#aimtest`), which the owner asked for. The winning shot replays in slow motion, following the bullet.
- Look: a dusty frontier street in warm afternoon sun, from a picture the owner gave. Always first person: the man in the brown poncho is the player's own character (blue side), the man in the black hat and long coat is the enemy. The revolver is traced from a photo the owner gave and sits in the holster until it's raised. Lettering is dark because the sky is bright. The saber duel keeps its own dark hall and fighters.
- Music: the owner's own song, `art/standoff.m4a`, loops in Standoff only (`SONG` in `standoff.js`), and dips when the ref calls FIRE.
- `film.look(on)` switches between the two sets. `cowboys.js` is made by `node art/west.mjs` (see the top of that file).

## The Range (practice mode)
- Third mode in the same menu, code in `range.js`, on while `RANGE` is true (`GUN` is true too, so it shares Standoff's street, people and phone reading). `/saber/new/#range` opens straight in it. One player only, never joins the public lobby.
- Modelled on a picture of hickok45's range, set at the end of the Standoff street with trees down the sides. Lever-action rifle; the phone is held sideways in two hands and sighted along its top edge at the red spot, which is always the exact middle of the picture. No crosshair. Tap shoots, tipping the phone upright works the lever after every shot.
- The owner wants to look right down the sights: level, the rifle sits at the eye and the front post touches exactly what the shot hits (`sight()` in `range.js`). Tipped up to work the lever, it moves out in front. The phone has a **Recalibrate** button. Calibrating is nine taps: middle, left, right, top, bottom, corners (the owner's idea, because 1:1 turning went wrong away from the middle). The spots drawn on the screen are only for that.
- Steel must ring with a nice ping. Bottles, melons and fruit break. The owner's song stays in Standoff only.

## Table tennis and bowling (first tries)
- Code in `sports.js`, on while `SPORT` is `pong` or `bowl` (`GUN` and `RANGE` are off). They use the saber hall and fighters on purpose: the owner wants to try them before paying for settings of their own. Links: `#tabletennis`, `#bowling`. Tennis and boxing were tried and the owner had them removed ("doesn't work for this"); their code is in git before build 28h.
- Bowling: twisting the phone spins the ball. Table tennis: the phone is the paddle, calibrated with its back flat towards the TV (not its top end pointed at it); seen from behind, with only your own paddle drawn, so the whole paddle and table stay in view.
- One player, never in the public lobby. In the ball games the player runs to the ball by themselves; the phone only gives the swing (timing sets direction, speed sets power). They read how the phone turns and leave the saber hand tracking alone.

## Family version
- `node tools/family.js https://the-web-address/` packs the whole game into one file in `family/` (not in git): `index.html` goes on the web, `Saber Duel.html` is the same file for email.
- Invite only, no blood, no tutorial video, and nothing in it may lead to this repo or the owner's accounts. Never write its web address in this repo.

## Testing
- Real test: open the live page on the PC and scan the code with the phone. Phones only share motion data on https pages, so a page on localhost can't be tested with a phone.
- `tools/shot.js` opens the game in headless Chromium: `node tools/shot.js <output prefix> <script>` (needs `npm i playwright` and `npx playwright install chromium`; `SIZE=960x540` sets the window). Example, with `K=right`: `node tools/shot.js out_ tools/checks/hold.js` simulates a connected phone. Some older scripts in `tools/checks` had cloud paths or need small updates.
- Not yet confirmed by a person: online matches between two homes, split screen with two phones, dual wield, voice chat in the new version.

## Promo video
- Finished: `marketing/saber-duel-1080.mp4` (post this) and `saber-duel-small.mp4`.
- Source in `marketing/src`: `edit.py` builds the 720 frames (30 s, 24 fps, 120 bpm) from `footage/`; run it as `python edit.py 0 1` (numpy, scipy, pillow), run `python music.py` for `music.wav`, then join with ffmpeg (`-framerate 24 -i o/%04d.jpg -i music.wav -af volume=-2.2dB`). Changing words or order only needs `edit.py`.
- `room.py`, `shots.py`, `people.py` render the rooms and people (Blender `bpy`, slow). `cap.js`, `capd.js`, `find.js` capture game footage and still expect the old cloud folder layout.
- Map data: Natural Earth (public domain). Music is original.

## Ideas not done
- Better AI blocking at high difficulty.
- A 15 second cut of the video.
