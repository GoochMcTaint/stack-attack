// Every gameplay number lives here. The engine runs at a fixed 60 ticks/second.
export const TICKS_PER_SECOND = 60;
export const COLS = 8;
export const ROWS = 16;
export const HIDDEN_ROWS = 4; // space above the visible board where garbage enters
export const START_ROWS = 4;
export const MATCH_MIN = 3; // blocks in a line needed to clear

export const COLORS = ['red', 'blue', 'yellow', 'green']; // gorilla, bird, snake, frog

export const SWAP_TICKS = 4;
export const FALL_TICKS = 2; // per row
export const GARBAGE_FALL_TICKS = 2; // per row

// What happens between a match and the fall, in ticks.
//   flash: matched blocks blink.  face: they hold a surprised face.  pop: gap between blocks
//   popping one by one.  hover: blocks above hang in the air before dropping.
//   stonePop: the same gap for stone turning into blocks (stoneMax caps the total).
// 'classic' follows the rhythm of the SNES game and leaves time to build chains by hand.
// 'quick' is the original Stack Attack rule: everything vanishes in 0.083 s.
export const TIMINGS = {
  classic: { flash: 28, face: 9, pop: 7, hover: 9, stonePop: 4, stoneMax: 96 },
  quick: { flash: 5, face: 0, pop: 0, hover: 0, stonePop: 0, stoneMax: 0 },
};
export const RULES = { timing: 'classic' }; // <- change to 'quick' to go back

export const COUNTDOWN_TICKS = 150; // 3, 2, 1: the selector moves but nothing else does

// Stop time: combos and chains hold the stack still. Raising by hand cancels it.
export const DANGER_ROWS = 3; // this close to the top counts as danger
export const DANGER_STOP = 2; // stops last this many times longer in danger
export const comboStop = (n) => (n <= 3 ? 0 : Math.min(120, 30 + (n - 4) * 15));
export const chainStop = (links) => Math.min(200, 40 + links * 25);

// Stack rise: ticks per row, one entry per LEVEL_TICKS of match time.
export const LEVEL_TICKS = 25 * TICKS_PER_SECOND;
export const BLITZ_STEP = 60 * TICKS_PER_SECOND, BLITZ_LEVELS = 2; // Blitz instead gets this many levels faster every minute
export const RISE_PERIODS = [588, 511, 441, 381, 329, 284, 246, 214, 186, 162, 141, 123];
export const RISE_UNITS = 100000; // integer sub-row units, so there is no float drift
export const RAISE_STEP = Math.ceil(RISE_UNITS / 6); // manual raise: one press lifts one full row in 6 ticks
export const TOP_GRACE_TICKS = 180; // time to recover once the stack touches the top

// Attacks. Points from one combo/chain are added up, then shaped into ONE garbage block.
export const GARBAGE_MAX_W = 8;
export const GARBAGE_MAX_H = 2;
export const GARBAGE_MIN_W = 3;
export const GARBAGE_DELAY_TICKS = 60;
export const comboPoints = (n) => (n <= MATCH_MIN ? 0 : Math.min(8, n - 1)); // 4 blocks -> 3, 5 -> 4 ...
export const CHAIN_POINTS = 4; // for each link after the first

// Score: 100 for 3 blocks, 200 for 4, 300 for 5 ... times a multiplier that takes off as a chain grows.
// Links past the end of the list double each time. It never affects play.
const CHAIN_MULT = [1, 4, 12, 32, 80, 200, 500, 1000, 2000, 4000];
export const chainMult = (chain) => (chain <= CHAIN_MULT.length ? CHAIN_MULT[Math.max(1, chain) - 1] : CHAIN_MULT.at(-1) * 2 ** (chain - CHAIN_MULT.length));
export const matchScore = (n, chain = 1) => (n - MATCH_MIN + 1) * 100 * chainMult(chain);

// Shoves: big combos and long chains also push the rival's stack up, whole rows at a time.
export const comboPush = (n) => (n < 5 ? 0 : n < 7 ? 1 : n < 9 ? 2 : 3); // 5 or 6 blocks -> 1 row, 7 or 8 -> 2, 9 or more -> 3
export const chainPush = (link) => (link >= 4 && link % 3 === 1 ? 1 : 0); // a row at 4, 7, 10 links ...
export const PUSH_MAX = 3; // from one combo or chain
export const PUSH_DELAY_TICKS = 45; // warning time
export const PUSH_ROW_TICKS = 9;

// A short stack refills fast, so nobody can empty the board and coast.
export const LOW_ROWS = 4; // refill whenever the stack is shorter than this
export const LOW_ROW_TICKS = 40;

// What Adventure perks can change, on one board. These are the plain rules; see src/shared/perks.js.
// bombW, bombH: how far a blast reaches from its middle.  links: extra links when scoring a chain.
// ward: stones blocked.  heavy: extra attack points.  double: attacks count twice.  rise, score: percent.
// luck: 1 or 2 for more power-ups.  encore: percent chance to keep one.  eater: stone blocks broken for a free one.
// bond: a color; every bondEvery-th match with it adds BOND_STONE attack points.  stand: extra attack points in danger.
// patience: ticks without raising for each extra attack point on the next chain.
export const MODS = { bombW: 1, bombH: 1, links: 0, ward: 0, heavy: 0, double: false, rise: 100, score: 100, luck: 0, encore: 0, ballTicks: 300, ballBlocks: 10, eater: 0, bond: -1, bondEvery: 0, stand: 0, patience: 0 };
export const BOND_STONE = 3;
export const PATIENCE_MAX = 8; // most points it can store

export const DAS_DELAY = 10; // hold time before a direction repeats
export const DAS_REPEAT = 2;

// Power-ups arrive as special blocks in the rising rows. A match beside one collects it.
// In the grid their color is POWER_BASE + their place in this list; they never match each other.
export const POWERS = ['freeze', 'bomb', 'scramble', 'surge', 'vine', 'colorblind', 'pinball', 'petrify'];
export const COMMON_POWERS = 7; // the ones anybody can find. Petrify belongs to the boss.
export const PETRIFY_MAX = 3, PETRIFY_GAP = 480; // at most this many in a battle, and never closer together than 8 seconds
export const POWER_BASE = 10;
export const POWER_ROWS = [2, 4]; // a power-up arrives every 1 to 3 new rows
export const POWER_FLIGHT_TICKS = 30; // from pressing the button to hitting the rival: a warning
export const FREEZE_TICKS = 60; // 1 second without moving the selector
export const SCRAMBLE_TICKS = 42; // blocks are locked while they spin
export const SURGE_TICKS = 300; // 5 seconds
// A surge rises one row per SURGE_ROW_TICKS, or SURGE_SPEED times the normal speed if that is
// faster, and does not stop for clears, falls or stop time: about 3 rows in 5 seconds.
export const SURGE_SPEED = 1.2;
export const SURGE_ROW_TICKS = 97;
export const BOMB_FUSE_TICKS = 42;
export const COLORBLIND_TICKS = 360; // 6 seconds
// Pinball: whichever runs out first, then it fades. Positions are whole numbers, BALL_UNIT to a block.
export const PINBALL_TICKS = MODS.ballTicks; // 5 seconds
export const PINBALL_BLOCKS = MODS.ballBlocks;
export const PINBALL_FADE = 48;
export const BALL_UNIT = 1024;
export const BALL_RADIUS = 370;

// Character abilities. Matches fill a meter, bigger ones much faster, and a full meter lets the player set the ability off.
// None of them use up a power-up. Which character has which is in the cast file of the theme.
// The stronger an ability, the more it takes to fill its meter. Tuned with thousands of simulated battles.
export const ABILITY_COST = { nap: 26, sticky: 101, tricky: 140, flap: 82, forget: 36, chameleon: 109, roll: 43, roar: 27 };
export const abilityCharge = (size, link) => size + (size - MATCH_MIN) * 3 + (link - 1) * 4;
export const ABILITY_DRIP_TICKS = 90; // one point also comes with time, so slow players see theirs too
export const ABILITY_REST_TICKS = 900; // the meter cannot be full again for 15 seconds after it was used
export const ABILITY_FLIGHT_TICKS = 48; // warning time
export const NAP_TICKS = 120; // asleep: no buttons at all
export const GOO_TILES = 10; // each takes one try to pull free, and a second to move
export const FLAP_TICKS = 120; // a long scramble
export const FORGET_USES = 3; // how often the next power-up can be used
export const SHIFT_TICKS = 300, SHIFT_EVERY = 30; // colors change every half second
export const ROLL_TICKS = 240; // directions are reversed
export const ROAR_TICKS = 180; // the selector shakes in place

// Input is one bitmask per tick: small, replayable and network friendly.
export const BTN = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, SWAP: 16, ROTATE: 32, RAISE: 64, POWER: 128, SPECIAL: 256 };
export const BTN_MASK = 511;
