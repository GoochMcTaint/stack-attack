# Stack Clash

Two-board puzzle battle for Windows and Linux. The engine is headless: pure JavaScript, no display,
deterministic at 60 ticks per second. The game window, CPU, terminal runner and match server all use it.

Needs Node.js 20 or newer.

    npm install
    npm start                 play in a desktop window
    npm test                  run the tests
    npm run sim -- --p1 hard --p2 easy --games 20        matches with no display
    npm run sim -- --p1 medium --p2 medium --watch       watch one in the terminal
    npm run dist:win          Windows installer and zip (run on Windows; `npx electron-builder --win zip` also works from Linux)
    npm run dist:linux        Linux AppImage and tar.gz (run on Linux)
    npm run dist:deck         just the AppImage, for a Steam Deck

## Automatic builds

Every push to `main` runs the tests and builds the Steam Deck / Linux and Windows versions (`.github/workflows/build.yml`).
Each new version number in `package.json` becomes a release with `Stack-Clash.AppImage` and `Stack-Clash-Setup.exe`.
`Stack-Attack.AppImage` is the same file under the game's old name, for copies installed before 0.20 that still look for it.
The repository, the save folder and other internal ids also keep the old name, so nobody loses their saves.

## Steam Deck

In Desktop Mode, run this in Konsole. It downloads the newest release to `~/Applications` and adds it to Steam:

    curl -fsSL https://raw.githubusercontent.com/GoochMcTaint/stack-attack/main/desktop/install-deck.sh | bash

After that, Options has a **Check for updates** button (`desktop/update.cjs`) that replaces the file and restarts the game.

The game opens fullscreen on a Deck; elsewhere use `--fullscreen` or F11. The Windows version has no update button yet.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/core/config.js` | Every gameplay number: board size, speeds, attack sizes |
| `src/core/` | Headless engine |
| `src/ai/bot.js` | CPU opponent; the skill table is at the top |
| `src/client/` | Drawing, input, menus |
| `src/client/audio.js` | Synthesized sound effects and music; the songs are note lists at the top |
| `src/themes/` | Everything that belongs to a theme: cast, sprites and backgrounds (see Themes below) |
| `src/shared/lessons.js` | The tutorial: every line, board and goal, in order |
| `src/shared/campaign.js` | Story: order of battles and difficulty curve |
| `src/shared/adventure.js` | Adventure: seven random rivals and the boss, difficulty curve |
| `src/shared/stars.js`, `rank.js` | Stars for a battle's score, and the player's rank |
| `src/shared/perks.js` | Adventure perks: every line, tier and effect |
| `src/client/characters.js`, `pixels.js` | Sprite engine for the theme's characters |
| `src/client/backdrop.js` | Turns a theme's scenery into pixel art |
| `src/client/stage.js` | The title scene, the podium after a match, fighters and carved frames |
| `src/client/curtain.js` | The falling blocks between scenes |
| `src/client/title.js` | Screens before a battle: VS splash and the walk to the next rival |
| `src/net/` | Online play, client side |
| `server/` | Match server: lobbies, ratings, skill-based queue, rooms (`hub.js` is the core) |
| `headless/cli.js` | Terminal runner |
| `deploy/` | Builds the one-file installer for a hosted server |
| `desktop/main.cjs`, `steam.cjs` | Desktop window, and the player's Steam display name |

## Clear timing

`RULES.timing` in `src/core/config.js` picks the rhythm of a match. `classic` flashes, holds a face and pops
blocks one by one, like the 1996 SNES game. `quick` removes everything in 0.083 s. For online play, the
server and both players must use the same setting.

## Pace

All in `src/core/config.js`: `RISE_PERIODS` (rising speed), `LOW_ROWS` (how short a stack may get before it refills),
`comboPush` and `chainPush` (shoves). `makeRow` in `src/core/board.js` decides how many easy matches new rows contain.

## Power-ups

Their numbers are in `src/core/config.js` under "Power-ups"; how often they arrive is `POWER_ROWS`. The rules are in
`src/core/board.js`, the names in `src/client/sprites.js`, the icons in `src/client/blocks.js` (small) and `icons.js` (large).

## Character abilities

Each playable character has one. Matches fill a meter (combos and chains much faster; stronger abilities have bigger meters) and once it is
full the player sets the ability off (Q or C, Y on a controller). The meter cannot be full again for 15 seconds. It does not use a power-up. They are off in Blitz, and Mossgrin has none.

| | Ability | Effect on the rival |
| --- | --- | --- |
| Dozer | Nap Time | Asleep for 2 seconds: no buttons work |
| Pip | Sticky | 10 tiles in goo, 2 tries each to move |
| Zuzu | Tricky | Their next power-up works for Zuzu instead |
| Tango | Flap Flap | A 2-second scramble |
| Boomer | Never Forget | Boomer's own next power-up has 3 uses. Cannot be used again until they are spent |
| Prisma | Chameleon | Colors change every half second for 5 seconds |
| Snaps | Roll | Directions reversed for 4 seconds |
| Jinx | ROAR | Selector stuck in place for 3 seconds |

The numbers are `ABILITY_*` and those below it in `src/core/config.js`, the rules in `src/core/board.js`, names and text in
`src/shared/abilities.js`, the drawing in `src/client/abilities.js`. A character's `ability` is set in the theme's `cast.js`.

`src/client/pick.js` draws the character select that comes before every game, including the little board where each ability plays.

## Font

`src/client/font.woff2` is Jersey 10 (SIL Open Font License, `font-license.txt`) with three arrows added in the same pixels.
It is only sharp at certain sizes: text drawn on the canvas goes through `textSize` in `render.js`, and the style sheet
rounds to the same steps with `--px`.

## Controls

While a controller is in use, mouse clicks do not count in a match: Steam can send one along with R2 or L2.

Options > Controller says which controllers the game can see. If it finds none on Windows: started from Steam, Steam Input can hide
the controller from Electron 27 and later (electron/electron#45989), so turn it off for the game. On a Legion Go, FPS mode has to be off
and both halves attached, or it stops being one ordinary Xbox controller.

Keyboard and controller defaults are at the top of `src/client/input.js`; players change both under Options. Controllers
use the browsers' standard button numbers, so one layout covers Xbox, PlayStation and Nintendo pads and only the names shown differ:

| | Xbox | PlayStation |
| --- | --- | --- |
| Swap | A | Cross |
| Rotate | X | Square |
| Power-up | B | Circle |
| Raise | RT | R2 |
| Pause | Menu | Options |
| Move | D-pad or left stick | D-pad or left stick |

The mouse also works on a keyboard setup: left click swaps, right click rotates. It never moves the selector.

## Score

`matchScore` in `src/core/config.js`: 100 for three blocks, 200 for four and so on, times a chain
multiplier (`CHAIN_MULT`: 1, 4, 12, 32, 80, 200, 500, 1000 ...). It never affects play.
The bar and the flying points are in `src/client/score.js`. Story and Adventure add up the battles you win; best runs and best
CPU wins are kept for each difficulty on the player's device.

## Story and Adventure

**Story** is a fixed climb: your seven rivals, then Mossgrin, with a victory scene for each character
(`endings.js` in the theme folder). Lose as often as you like.

**Adventure** is seven random rivals and then Mossgrin. Every win offers three perks to choose from. You have
one life; the Cheat Death perk gives back one lost battle. Runs, and the perks on offer, are saved.

**Mossgrin** ends both. `BOSS_RULES` in `src/shared/campaign.js` makes him the Medium CPU on Easy and the Hard CPU on
Medium. On Hard he is stronger still, and up to three times a battle, at least 8 seconds apart, his rows bring a Petrify
tile: it turns every block on your board to stone, so the first try to move one only cracks it free. Finishing Story on
Hard makes him a playable character (`bossOpen` in `src/shared/unlocks.js`). Nothing in the game says so beforehand.

**Blitz** (`src/shared/blitz.js`) is about points alone. A random rival keeps the pressure on, but
their score is never shown or compared; the one to beat is your own best. Three ways to play: 3 minutes, 5 minutes, or Survival with
three lives. Overflowing clears the board; in Survival it also costs a life. It gets two speed levels faster every minute.
Best scores are kept for each way and difficulty. Blitz counts toward chain, combo and power-up unlocks, not wins or rank.

**Stars**: a win earns one to three for its score (`src/shared/stars.js`). They are shown after the battle and buy nothing.

**Rank** (`src/shared/rank.js`) runs from Wood 5 to Diamond 1, 100 points a step. A win is worth more on higher
difficulties, for more stars, for longer chains and against Mossgrin; a loss costs a little but never your metal. Easy and
Medium stop at Gold 3, and Diamond 1 needs Mossgrin beaten on Hard. Online matches do not count.

There are 31 perks in 15 lines of one to three tiers (`src/shared/perks.js`). A higher tier is only offered once you own
the one before it. A perk is a sentence and the numbers it changes in `MODS` (`src/core/config.js`), which each board
reads from `board.mods`. To add one, write its line there and draw its icon in `src/client/icons.js`. Perks apply to the
player only and are never used online.

## Scenes and play mats

Each character's Story opens with a scene, has another halfway and a third before Mossgrin; each plays once per run and can be skipped. Rivals have a parting word after a battle. All the words are in `src/themes/jungle/story.js`, what stands on the stage is in `props.js`, and the mat under each character's tiles is in `mats.js`. `src/client/cutscene.js` and `src/client/mat.js` draw them.

## Two players on one screen

**Versus, Vs. Local Player**: any two of a controller, another controller and the keyboard, or both halves of the keyboard.
`Input.sit()` in `src/client/input.js` gives each player their own buttons. It counts for nothing but the score between you.

## Online play

**Versus, Vs. Online Player** is built around lobbies. A lobby is public (listed) or private (by code), shows both players,
their characters and the score between them, and starts a match when both are ready. They stay together for the next one.
Quick match pairs players by rating instead.

The screens use one of two clients with the same methods and callbacks:

- `src/net/client.js` talks to the match server. One computer runs it and everyone connects to it: choose **Host on this
  computer** in the desktop game (the firewall must allow port 8080, and players outside your network need that port
  forwarded), or `npm run server` and open http://localhost:8080 in two browser windows. A permanent address goes in
  `src/client/settings.js`.
- `src/net/room.js` links two players directly, with no server. It is what the claude.ai page uses.

### For a Steam release

Steam's lobbies replace the server: `RoomClient` runs over anything that provides the small link described at the top of
`src/net/room.js`. For Steam that means `peers` and `presence` from lobby member data (with `g`, the button presses, sent
as network messages instead because it changes 60 times a second), `directory` from Steam's lobby list, and `invite` from
its overlay. Expose it as `desktop.room` in `desktop/preload.cjs` and the lobby screens use it by themselves.
`test/room.test.js` has a stand-in that works that way. It needs a Steam app id, so it is not written yet. The
Steam version should also leave out `desktop/update.cjs`.

### Hosted server

`npm run build:server` writes `dist/install-server.sh`: the match server and the browser version of the game in one
file. On a fresh Debian 13 server:

    scp install-server.sh root@SERVER_IP:
    ssh root@SERVER_IP bash install-server.sh

Run the same two commands to update; ratings are kept in `/var/lib/stack-attack`. Put `ws://SERVER_IP:8080` in
`src/client/settings.js` before building the desktop game so players never type an address. Logs:
`journalctl -u stack-attack`. Update the server and the game together whenever `PROTOCOL` changes.

Lobby matches are friendly and unrated. CPUs never appear in lobbies or quick match. Quick match pairs players by rating, starting at 75 points either way and widening the
longer you wait. Only button presses cross the network: both players and the server run the same match, and the
server decides the winner. Raise `PROTOCOL` in `src/net/protocol.js` whenever game rules change.

Before a public launch it still needs real accounts, hosting with TLS (`wss://`), a database in place of
`ratings.json` (replace `FileStore`), reconnecting after a dropped connection, and defence against bots.

## Themes

A theme is a folder in `src/themes` with five files: `cast.js` (names, lines, stage colors), `art.js` (sprites and
cosmetic anchors, arms and legs), `blocks.js` (the four
blocks and the stone), `scenes.js` (stage backgrounds, foreground plants, the title screen, the path
walked between battles and the Powers page wall) and `endings.js` (each character's Story victory scene). To add Desert or Arctic:

1. Copy `src/themes/jungle` and redraw what is inside. Keep the same exports; give every character a new id.
2. List it in `src/themes/index.js` and `src/themes/art.js`.
3. Set `ACTIVE` to its name. `npm test` checks that nothing is missing.

Character calls are in `voice()` in `src/client/audio.js`, by character id.

## Characters and collectibles

Characters are 40 x 40 pixel art in `src/themes/jungle/art.js`, built with the tools in `src/client/pixels.js`. Bodies are
plain so collectibles can be layered on: `ANCHORS` gives each animal's head, eye and neck positions, so one drawing fits
everybody. The boss has no anchors and wears nothing.

Sprites have 12 rows of headroom (`HEAD`) for tall hats. To add an item: list its id, slot, name and `unlock` in `src/shared/items.js`, then draw it under the same id in
`src/client/wardrobe.js`. It appears in the Collectibles tab, in every battle and to online opponents by itself. 

Everything starts locked. `unlock` says what earns an item: beating enemies, finishing Story (as someone, on a
difficulty, without a loss, or with several characters), a chain, a combo, a score, a winning streak, power-ups used, a
fast win, a comeback, or the tutorial. The choices are listed
at the top of `items.js`, and the text players see is written from them. Progress is counted in `src/shared/unlocks.js` and
kept on the player's device; an item once earned stays earned.

Profile pictures are in `src/shared/pictures.js` (what earns them) and `src/client/pictures.js` (the drawing). They count as
collectibles. `src/client/reveal.js` is what plays when something is earned.
