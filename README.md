# Saber Duel — first-person prototype

One file: `index.html`. Graphics are placeholders: stick figures with a visible brain and heart.

## Play
- **On this PC:** double-click `index.html`, or run `powershell -File serve.ps1` and open http://localhost:8123
- **Controls:** the phone is the only controller (no mouse or keyboard play). The QR code to connect it pops up as soon as the game opens. Swing the phone as the hilt, use the thumb pad to move your hand, and put a finger on the back camera to walk. Restart and Recenter are on the phone. Without a phone connected, your fighter just holds guard. The side panel's Toggle view button switches to a third-person camera.
- **Public lobby:** the game puts you in a public lobby and pairs you with another real player automatically, with no codes. Until someone shows up you play the AI. When you're paired, the screen says ONLINE · VS A REAL PLAYER and a green REAL PLAYER tag floats over your opponent (the AI gets a grey AI tag). If the other player leaves, you go back to the AI and the lobby finds you someone new (it notices a closed window within about 8 seconds).
- **Matches:** you start with practice rounds that repeat and don't count. The middle of the monitor says to press READY UP on your phone, and shows whether you and your opponent are ready. When both phones have pressed READY UP, a best-of-7 match starts: the first to win 4 rounds wins, and a round where both die is replayed. The score shows at the top. After the match it goes back to practice rounds until you both ready up for a rematch. Invite a friend and Join with code still work for private matches, with the same rules.
- **Your name:** type it on your phone before tapping Connect (the phone remembers it). It's shown over your fighter for your opponent, used in the messages and score, and sent to online opponents.
- **Your stats (saved on your phone):** the phone keeps your record by itself: matches played, won and lost, best-of-7 rounds won and lost, rounds against the AI, kills and deaths, limbs cut off, beheadings, cut in half, stabs, cuts, heart and brain hits, which body parts you cut off most, and which you've lost. They show on the phone's connect screen, with a small "reset stats" link. Online, your stats are sent to your own phone, so each player keeps theirs; in local splitscreen each phone keeps its own player's.
- **Join public lobby:** the PC button (it used to say Duel vs AI). You don't need to calibrate first (it's still recommended for better control); you play the AI while you wait.
- **Phone inputs panel:** the bottom-left corner of the monitor shows what your phone is sending, live: a little 3D phone (with its saber) that turns the way your phone is tilted compared with your last Recenter, your thumb on the pad (yellow), your finger on the back camera (green when it's covering the lens) with an arrow for the way it's walking you, and a purple crouch bar. In local splitscreen each player gets their own. Turn it off with **Show phone inputs** in the side panel.
- **Dual wield:** after your phone connects, tap **Dual wield** on it. A QR code pops up: scan it with a second phone and tap **Connect as 2nd saber**. That phone is a second saber in your other hand. Hold it the mirror way round (screen facing the other way). Both sabers cut, stab and clash, and it works vs AI, online and in local splitscreen. Recenter on either phone recenters both. If the second phone disconnects, the second saber goes away.
- **Walking calibration pauses:** each box waits 1.2 s before it starts, then your finger has to sit still on the camera for 1 s (counted down on screen) before it records or moves you. Lifting your finger restarts the countdown, so you can settle it where you want first.
- **Voice chat:** after your phone connects, tap **🎤 Tap to turn on mic** on it (phones only allow the mic from a tap). If the mic is blocked, a red note on the phone says why and how to allow it (iPhone: "aA" > Website Settings > Microphone; Chrome: the icon left of the address > Permissions > Microphone), then reload the page. Your voice goes from the phone to your PC and on to the other player's PC, and theirs plays through your PC's speakers, during online matches (public lobby, Invite a friend, Join with code). Tap **🎤 Mic on** on the phone to mute or unmute. If the browser blocks sound, click anywhere on the PC page once. Headphones on the PC stop your opponent hearing themselves echo back. The status line (top left) shows "voice: mic on · hearing them".
- **Robes:** every fighter wears a hooded cloth cape that hangs from the shoulders, flares toward the hem and swings as they move, draping over the body and legs. Blue wears a brown monk robe. The red duelist is the scary one: a dark crimson robe and hood over a grey suit (bright enough to see against the dark arena), ashen face, sunken black eyes that glow red, and black streaks. The brain and heart targets are now see-through so faces show.
- **Mic meters:** the phone inputs panel also shows two voice meters: **you** (your phone's mic, green) and the other player (orange, with their name). Each phone measures its own mic and sends the level along with its motion, so the meter works without hearing yourself and without clicking the PC. "off" means that phone's mic isn't turned on.
- **Free facing (experimental):** tick **Free facing (no lock-on: view turns with the phone)** on the PC to turn off the lock-on. You and the camera then face whichever way the phone faces, instantly: turn the phone left or right and your view turns with it, all the way round if you like. Tilting the blade forward and back (turning the phone around its screen axis, as in the hilt grip) doesn't turn you. Recenter keeps you facing where you are. It works online too (the host applies it), and a dual-wield second saber turns with you. Untick it to lock on again.
- **Phone connection status:** while connecting, the phone shows which step it's on (1 of 2: reaching the matchmaking server; 2 of 2: linking to your computer). If a step fails, or hangs for 15 seconds, it says what's probably wrong and what to try, with a **Retry** button. Retry also appears after a disconnect.
- **Tutorial video:** the first time a phone connects to a PC, a window plays the phone controls tutorial (https://www.youtube.com/watch?v=HBUL9geqibU), with sound if you've already clicked or pressed a key on the PC page; otherwise it starts muted (browsers require that) and your first click or key anywhere turns the sound on. The **Tutorial video** button in the side panel shows it again any time.
- **Arena:** the duel takes place on the 3D model in `arena-model/`, scaled so its length is 30× a fighter's height (about 50 m). Its platform top is the floor: fighters walk up and down its raised rings, and bodies, blood and capes land on it. You can walk out to near the platform's edge; anything knocked over the edge falls into the void. The model's big texture PNGs are converted to smaller JPEGs (`arena-*.jpg`) for loading; the originals are kept out of the repo. If the model fails to load, the old flat arena is used.
- **Connection tip:** the QR window and the phone's connect screen remind you to put the phone on Wi‑Fi (or a very strong cell signal). A weak connection makes the saber lag.
- **Defaults:** game speed starts at 0.50× against the AI (a match against a real player always runs at full speed, 1×), and the field of view is always the widest (125°). The PC side panel only has the mode buttons, Calibration room, Local splitscreen, the game speed and Left-handed. The QR window comes back by itself if no phone is connected.
- **Local splitscreen:** two players on one PC. Click **Local splitscreen**: the window has a separate QR code for each player. Each player scans their own code with their own phone and types their name there, then click **Start split screen**. Player 1 plays on the left half of the monitor and player 2 on the right, each in first person with their own name and HUD. Same rules as online: practice rounds until both phones press READY UP, then best of 7. In split screen the side panel tucks behind a **Menu** button (top right) so it doesn't cover player 2. Both players share the PC's arm-range calibration; each phone keeps its own finger-walking calibration.
- **Cutting:** a solid slash through the waist or chest cuts a body in half, and the halves fall apart. Limbs come off, stabs leave burnt holes (in and out the back if the blade went through), and grazing cuts leave burnt gashes. Cut ends show a charred rim, raw flesh and bone, with a glowing burn that fades. Blood sprays in the direction of the swing, cut ends and fresh holes keep dripping, and charred bits fly off. Blood and bits stay on the floor until the next round.
- **Fighters** have a face, hair, hands, shoes, rounded joints, and clothing tinted in their team color. The heart and brain still show through like an x-ray.
- First-person field of view and left-handed mode are in the side panel. Both are remembered.
- Game speed defaults to 0.10× (slow-mo). Everything slows down (the AI, bodies, falling limbs, walking) except the sabers of human players, which keep moving in real time, so you get jedi reflexes. Drag the slider up to 1× for full speed.
- The arena is 20 m across, ringed by tall laser pillars, so you can see yourself moving.
- **Sound:** swinging a saber makes a whoosh that gets louder and higher the faster you swing. Blades clashing make a hissing, flickering plasma burn, and cutting a body makes a sharp slice followed by a searing sizzle. Set the volume with the Sound volume slider. Browsers only allow sound after your first click or key press.
- **Practice room:** a ring of dummies with their sabers frozen in different guards. You face whichever one is nearest. Their blades still block you.
- When a round ends (or the practice room is cleared), the next one starts automatically after 3 seconds.

## Online with a friend (P2P, no server to run)
Click **Invite a friend** and send them the link or the 5-letter code. They click **Join with code**.
The public PeerJS broker is only used for the handshake. After that the two browsers talk directly.
Your PC runs the physics and streams the result to your friend.

## Phone as the saber hilt
Click **Use phone as saber** and scan the QR code. On the phone, tap *Connect & ignite*. Hold the phone upright like a hilt, side-on to your monitor. Its screen should face left if you use your right hand, or right if you tick **Left-handed**. Then tap *Recenter* on the phone, or press C. Both the PC and the phone show a diagram of this grip.

**Thumb pad:** once connected, the phone shows a pad at middle-right (middle-left when left-handed). Rest your thumb on it and slide to move your hand, which is the saber's pivot. It works like a joystick: left/right moves your hand left/right and up/down moves it up/down, whichever way the phone is held. Two other direction modes are in Calibrate. Double-tap the pad to recenter. Tap **Calibrate** on the phone to tune thumb travel, how far the hand reaches in each direction (left reaches farthest by default, and the body twists to reach across), direction, deadzone, curve, smoothing and more. **Copy calibration** (on the phone, or in the PC's phone window) gives you text you can paste back in, or send to Claude to set better defaults.

**Sound on the phone:** when sabers touch or cut, the phone plays the same hit sound. On iPhone it plays even with the silent switch on. Set the volume under Calibrate, in "Sound".



**Calibration room (easiest):** connect your phone, then click the yellow **Calibrate** button that appears at the bottom of the screen. Both results are saved on the PC: the yellow button stops appearing once you are calibrated (use **Calibration room** in the menu to redo it), and the walking calibration is sent to the phone every time it connects. The QR window closes by itself when the phone connects. It sets up everything in one go:
1. **Copy the trainer.** A trainer stands in front of you and does guard, big circles, left-right sweeps and up-down sweeps with their saber. Copy them like a mirror. This records how far you swing in each direction (your arm range).
2. **Walk to the boxes.** The view switches to a high camera behind you so you can see boxes on every side. Glowing boxes appear ahead, behind, left and right of you, eight in all. Put your finger on the phone's back camera the way that feels right for walking toward each one. While your finger is on, you walk to the box, and the room records what your finger looks like for that direction. The result is saved to your phone as your finger joystick calibration.

You can do just one of the two parts, or stop at any time. The game runs at full speed during calibration, then goes back to your speed. The older separate calibrations below still work.

**Restart button on the phone:** against the AI it restarts the round straight away. In an online duel both players have to press it (or R) within 15 seconds; the first press shows a message asking the other player to agree.
**Arm range calibration:** in **Use phone as saber**, click **Calibrate arm range**. Follow the steps on the PC screen. The phone buzzes at each new step.
1. Hold your guard.
2. With your arm straight out, draw the biggest comfortable circle.
3. Sweep left and right.
4. Sweep up and down.

Move from the shoulder and keep your wrist locked. After that, your character's hand follows where you point the phone: your full swing is the character's full reach, and big swings stretch the arm out. The thumb pad still adds on top. In the same window you can set the strength or turn it off. The calibration is included in **Copy calibration**.


**Phone screen:** once connected the phone shows only Recenter, Restart, the thumb pad, the finger-camera grid (bottom-left: red = where your finger covers the lens, dot = where you are walking) and the hilt picture behind it. Walking always uses the finger on the back camera; set it up with the PC's **Calibrate** button. The sections below describe older options that are no longer on the phone screen.
**Moving around with the phone (experimental):** tap **Move** on the phone to cycle the movement source. The phone cannot track its position exactly, so each mode guesses:
- **finger:** a joystick on the back camera. Press a finger on the lens: the darker part of the image is where your finger presses, and you walk toward that side. Press evenly to walk forward, and lift your finger to stop. On phones with several back lenses, use the main one. The phone shows the camera's name and a darkness map with a dot for the joystick. Pick this mode with the lens uncovered, so it can learn what "uncovered" looks like. If the directions come out turned, fix them under Calibrate, in "Finger joystick".
  - **Guided finger calibration:** tap Calibrate on the phone, then *Guided finger calibration*. With your finger off, it learns what the uncovered camera looks like. Then it asks you to walk forward, walk backward, step left and step right, 4 seconds each. Only lifting your finger off makes you stand still: with your finger on the camera you always walk. Do whatever feels natural with your finger on the camera. It records how the camera looks for each one, and from then on your finger moves are matched to those recordings, blending between them. Redo it any time. It is included in Copy calibration.
- **motion:** the motion sensors. A quick shift of your body forward, back or sideways makes your character dash that way. Stepping in place walks forward. A quick dip of your knees ducks for a moment. Fast saber swings are ignored so they do not move you.
- **camera:** the rear camera watches the room slide past and walks your character at a matching speed. This needs camera permission, a lit room and walls with some detail.
- **both:** the camera sets the direction and the motion sensors count steps.

A live readout at the bottom of the phone screen shows what it detects. Tune it under Calibrate, in the "Moving around" section. WASD still works and overrides the phone. X crouches from the keyboard.

**Phones only share motion data with https pages**, so the file has to be hosted somewhere first. Free options:
- **GitHub Pages:** make a repo, upload `index.html`, then Settings → Pages → deploy from main. You get `https://<you>.github.io/<repo>/`
- **Netlify Drop:** drag this folder onto https://app.netlify.com/drop

Using the hosted https link also means your friend just clicks the invite link.

## How cutting works
- Every limb is a capsule. The blade is checked against each limb's position and its sweep since the last physics step.
- **Sweeping all the way through** severs the limb. The piece becomes a ragdoll with a glowing cauterized end.
- **Only the tip going in** (a partial cut) leaves the limb hinged and dangling. It no longer obeys the fighter.
- **A thrust** (blade moving along its own axis) is a stab wound.
- **Death:** a blade through the brain or heart, a cut through the neck, or cutting the torso in half.
- **Losing the saber hand** drops the saber. If the other arm still works, the fighter force-pulls it into that hand.
- **Losing a leg** makes the fighter drop and hobble. Losing both means fighting from the stumps.
