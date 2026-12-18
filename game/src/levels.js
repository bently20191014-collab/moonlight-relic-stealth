// Table layouts for Pinball Heist '94. Coordinates are world units (960x600).
// Each level is a 90s pinball table you must also sneak across: launch from the
// shooter lane (right), roll as a chrome ball, steal the jackpot relic and
// reach the exit ramp while lantern wardens patrol with vision cones.
// walls: solid rails/blocks (block ball + sight). crates: low cover blocks
// (block sight while braking/sneaking behind them). shadows: dark alcoves.
// bumpers: pop bumpers — bounce + score, but the ding draws wardens.
// targets: standup targets; light them all for a score multiplier.
// rollovers: lane sensors; light the whole word for a bonus + decoy ball.
// rails: [x1,y1,x2,y2,kick?] angled wire guides / slingshot faces (ball only).
// slings: triangle art above the flippers. guards patrol waypoint loops.
export const WORLD = { w: 960, h: 600 };

const LANE = [876, 170, 10, 414]; // shooter-lane divider (gap at the top)
const FLIPPERS = [[372, 522, -1], [588, 522, 1]]; // pivot x, y, side (-1 left)
const GUIDES = [
  [286, 452, 366, 518], [674, 452, 594, 518],          // inlane guides
  [302, 388, 366, 452, 1], [658, 388, 594, 452, 1],    // slingshot faces (kick)
];
const SLINGS = [
  [[302, 388], [366, 452], [302, 452]],
  [[658, 388], [594, 452], [658, 452]],
];

export const LEVELS = [
  {
    name: 'Table 1 · Neon Alley', vision: 168,
    sub: 'Tutorial table: launch, steal the Moon Pearl, exit bottom-left',
    relicName: 'Moon Pearl',
    theme: { felt: '#1b1040', felt2: '#0d0726', neon: '#ff2e88', neon2: '#22d3ee', accent: '#ffd23e', art: 'burst' },
    start: [912, 518], relic: [480, 96], exit: [76, 512],
    walls: [LANE, [180, 240, 24, 180], [756, 240, 24, 180], [318, 132, 104, 18], [538, 132, 104, 18]],
    crates: [[250, 430, 64, 42], [646, 430, 64, 42], [448, 392, 64, 42]],
    shadows: [[44, 44, 150, 110], [44, 400, 140, 90], [770, 44, 90, 110]],
    bumpers: [
      { x: 360, y: 214, r: 29, color: '#ff2e88' },
      { x: 600, y: 214, r: 29, color: '#22d3ee' },
      { x: 480, y: 308, r: 29, color: '#ffd23e' },
    ],
    targets: [[252, 150], [708, 150], [150, 340], [810, 340]],
    rollovers: [[300, 110, 'N'], [420, 104, 'E'], [540, 104, 'O'], [660, 110, 'N']],
    rails: GUIDES, slings: SLINGS, flippers: FLIPPERS,
    guards: [
      { path: [[300, 170], [660, 170]], speed: 54 },
      { path: [[560, 452], [400, 452]], speed: 48 },
    ],
    pebbles: 3,
  },
  {
    name: 'Table 2 · Cosmic Carnival', vision: 205,
    sub: 'Four wardens, one Star Sapphire. Mind the bumpers — they sing',
    relicName: 'Star Sapphire',
    theme: { felt: '#06283d', felt2: '#03141f', neon: '#22d3ee', neon2: '#a3e635', accent: '#ff8a3e', art: 'planet' },
    start: [912, 518], relic: [792, 104], exit: [76, 512],
    walls: [LANE, [240, 120, 24, 300], [420, 300, 280, 24], [640, 420, 24, 130]],
    crates: [[120, 280, 64, 42], [330, 420, 64, 42], [566, 140, 64, 42], [720, 300, 56, 42], [330, 180, 56, 40]],
    shadows: [[44, 420, 150, 90], [44, 44, 150, 110], [700, 44, 120, 90]],
    bumpers: [
      { x: 360, y: 240, r: 28, color: '#22d3ee' },
      { x: 560, y: 180, r: 28, color: '#a3e635' },
      { x: 560, y: 390, r: 28, color: '#ff8a3e' },
      { x: 770, y: 470, r: 28, color: '#ff2e88' },
    ],
    targets: [[150, 170], [360, 90], [700, 250], [150, 470]],
    rollovers: [[320, 110, 'S'], [440, 104, 'T'], [560, 104, 'A'], [680, 110, 'R']],
    rails: GUIDES, slings: SLINGS, flippers: FLIPPERS,
    guards: [
      { path: [[96, 180], [96, 420]], speed: 64 },
      { path: [[330, 120], [640, 120]], speed: 62 },
      { path: [[620, 282], [330, 282]], speed: 60 },
      { path: [[826, 420], [826, 200]], speed: 57 },
    ],
    pebbles: 4,
  },
  {
    name: 'Table 3 · Vault Jackpot', vision: 205,
    sub: 'Five lanterns guard the Golden Relic. Go quiet, or go loud',
    relicName: 'Golden Relic',
    theme: { felt: '#2b0a2e', felt2: '#14041a', neon: '#ffd23e', neon2: '#ff2e88', accent: '#22d3ee', art: 'vault' },
    start: [912, 518], relic: [480, 92], exit: [76, 512],
    walls: [LANE, [150, 150, 240, 24], [570, 150, 240, 24], [150, 424, 200, 24], [610, 424, 200, 24], [404, 262, 152, 70]],
    crates: [[250, 240, 60, 42], [650, 240, 60, 42], [250, 336, 60, 42], [650, 336, 60, 42], [450, 186, 60, 40]],
    shadows: [[44, 44, 160, 100], [700, 44, 120, 100], [44, 450, 130, 90], [740, 450, 110, 90]],
    bumpers: [
      { x: 262, y: 114, r: 25, color: '#ffd23e' },
      { x: 698, y: 114, r: 25, color: '#ff2e88' },
      { x: 200, y: 300, r: 27, color: '#22d3ee' },
      { x: 760, y: 300, r: 27, color: '#a3e635' },
      { x: 480, y: 392, r: 27, color: '#ff8a3e' },
    ],
    targets: [[110, 220], [850, 220], [350, 480], [610, 480]],
    rollovers: [[320, 106, 'G'], [430, 100, 'O'], [530, 100, 'L'], [640, 106, 'D']],
    rails: GUIDES, slings: SLINGS, flippers: FLIPPERS,
    guards: [
      { path: [[360, 104], [600, 104]], speed: 72 },
      { path: [[680, 492], [280, 492]], speed: 72 },
      { path: [[110, 230], [110, 390]], speed: 62 },
      { path: [[850, 390], [850, 230]], speed: 62 },
      { path: [[600, 216], [600, 356]], speed: 54 },
    ],
    pebbles: 5,
  },
  {
    name: 'Table 4 · Lunar Eclipse', vision: 205,
    sub: 'Six wardens under a blood moon. Steal the Eclipse Crown',
    relicName: 'Eclipse Crown',
    theme: { felt: '#101a3d', felt2: '#050816', neon: '#8ab6ff', neon2: '#ff5a7a', accent: '#ffe9a8', art: 'moon' },
    start: [912, 518], relic: [480, 100], exit: [76, 512],
    walls: [LANE, [150, 196, 24, 210], [786, 196, 24, 210], [300, 150, 120, 18], [540, 150, 120, 18], [404, 286, 152, 24], [250, 452, 120, 18], [590, 452, 120, 18]],
    crates: [[220, 330, 62, 42], [678, 330, 62, 42], [449, 392, 62, 42], [220, 104, 58, 40], [682, 104, 58, 40]],
    shadows: [[44, 44, 150, 120], [710, 44, 120, 110], [44, 400, 140, 100], [700, 400, 120, 100], [410, 470, 140, 62]],
    bumpers: [
      { x: 300, y: 238, r: 28, color: '#8ab6ff' },
      { x: 660, y: 238, r: 28, color: '#ff5a7a' },
      { x: 480, y: 356, r: 29, color: '#ffe9a8' },
      { x: 250, y: 500, r: 26, color: '#22d3ee' },
      { x: 710, y: 500, r: 26, color: '#a3e635' },
    ],
    targets: [[110, 250], [850, 250], [360, 96], [600, 96]],
    rollovers: [[272, 112, 'M'], [392, 104, 'O'], [568, 104, 'O'], [688, 112, 'N']],
    rails: GUIDES, slings: SLINGS, flippers: FLIPPERS,
    guards: [
      { path: [[330, 196], [630, 196]], speed: 74 },
      { path: [[630, 262], [330, 262]], speed: 68 },
      { path: [[110, 220], [110, 430]], speed: 66 },
      { path: [[850, 430], [850, 220]], speed: 66 },
      { path: [[690, 492], [270, 492]], speed: 76 },
      { path: [[380, 445], [580, 445]], speed: 58 },
    ],
    pebbles: 6,
  },
];
