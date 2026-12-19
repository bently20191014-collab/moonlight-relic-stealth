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

// ---- Sprint expansion: 12 tables, 3 zones, 3 warden types, 36 relics ----
// Warden types: 'lantern' (balanced vision cone), 'listener' (hears noise
// 1.7x farther, narrower cone, punishes fast balls), 'bulwark' (wide cone,
// slow, needs knockout speed 470+ to flatten).
const ZONES = ['Zone I · Neon District', 'Zone II · Carnival Vaults', 'Zone III · Lunar Crown'];
const TYPE_CYCLE = ['lantern', 'listener', 'lantern', 'bulwark', 'listener', 'lantern', 'bulwark', 'listener'];
LEVELS.forEach((lv, i) => {
  lv.zone = ZONES[0]; lv.par = [60, 75, 90, 105][i];
  lv.guards.forEach((g, j) => { g.type = i === 0 ? 'lantern' : TYPE_CYCLE[(j + i) % TYPE_CYCLE.length]; });
  lv.gems = [[150, 470], [810, 120]];
});
function table(n, name, zone, sub, relicName, theme, relic, walls, crates, shadows, bumpers, targets, word, guards, pebbles, vision = 212) {
  return {
    name: `Table ${n} · ${name}`, zone, par: 75 + n * 6, vision, sub, relicName, theme,
    start: [912, 518], relic, exit: [76, 512],
    walls: [LANE, ...walls], crates, shadows,
    bumpers: bumpers.map(([x, y, color], i) => ({ x, y, r: 26 + (i % 3), color })),
    targets,
    rollovers: word.split('').map((ch, i) => [300 + i * 120, 104 + (i % 2) * 6, ch]),
    rails: GUIDES, slings: SLINGS, flippers: FLIPPERS,
    guards: guards.map(([path, speed, type]) => ({ path, speed, type })),
    gems: [[148, 462], [812, 128]], pebbles,
  };
}
LEVELS.push(
  table(5, 'Emerald Arcade', ZONES[1], 'Listeners hear every ding. Sneak the Jade Pagoda out', 'Jade Pagoda',
    { felt: '#06382a', felt2: '#021a12', neon: '#2ee6a8', neon2: '#ffd23e', accent: '#ff2e88', art: 'planet' }, [480, 92],
    [[170, 210, 24, 210], [766, 210, 24, 210], [330, 150, 120, 18], [510, 150, 120, 18], [404, 300, 152, 24]],
    [[230, 340, 62, 42], [668, 340, 62, 42], [449, 400, 62, 42], [230, 110, 56, 40], [674, 110, 56, 40]],
    [[44, 44, 150, 110], [44, 400, 140, 100], [710, 44, 120, 110], [710, 400, 120, 100]],
    [[300, 250, '#2ee6a8'], [660, 250, '#ffd23e'], [480, 380, '#ff2e88'], [250, 480, '#22d3ee'], [710, 480, '#a3e635']],
    [[110, 250], [850, 250], [360, 96], [600, 96]], 'JADE',
    [[[[330, 200], [630, 200]], 70, 'listener'], [[[630, 262], [330, 262]], 66, 'lantern'], [[[110, 220], [110, 430]], 64, 'lantern'], [[[850, 430], [850, 220]], 64, 'listener'], [[[690, 492], [270, 492]], 72, 'bulwark']], 6),
  table(6, 'Sapphire Speedway', ZONES[1], 'A bulwark guards the Sapphire Wheel. Speed or silence', 'Sapphire Wheel',
    { felt: '#0a1e4a', felt2: '#040b24', neon: '#3e9bff', neon2: '#ff8a3e', accent: '#5affbe', art: 'burst' }, [792, 100],
    [[240, 130, 24, 290], [420, 310, 280, 24], [640, 420, 24, 120], [150, 150, 180, 20]],
    [[120, 290, 64, 42], [330, 420, 64, 42], [566, 150, 64, 42], [720, 300, 56, 42], [330, 190, 56, 40]],
    [[44, 420, 150, 90], [44, 44, 150, 110], [700, 44, 120, 90], [44, 230, 110, 90]],
    [[360, 240, '#3e9bff'], [560, 180, '#ff8a3e'], [560, 390, '#5affbe'], [770, 470, '#ff2e88'], [180, 380, '#ffd23e']],
    [[150, 180], [360, 92], [700, 250], [150, 470]], 'RACE',
    [[[[96, 180], [96, 420]], 66, 'lantern'], [[[330, 120], [640, 120]], 64, 'listener'], [[[620, 282], [330, 282]], 62, 'lantern'], [[[826, 420], [826, 200]], 58, 'bulwark'], [[[700, 492], [300, 492]], 70, 'listener']], 6),
  table(7, 'Ruby Roulette', ZONES[1], 'Six wardens, one Ruby Heart. Bet on the shadows', 'Ruby Heart',
    { felt: '#3d0a1e', felt2: '#1c0410', neon: '#ff3e6c', neon2: '#ffd23e', accent: '#22d3ee', art: 'vault' }, [480, 92],
    [[150, 150, 240, 24], [570, 150, 240, 24], [150, 424, 200, 24], [610, 424, 200, 24], [404, 262, 152, 70]],
    [[250, 240, 60, 42], [650, 240, 60, 42], [250, 336, 60, 42], [650, 336, 60, 42], [450, 186, 60, 40]],
    [[44, 44, 160, 100], [700, 44, 120, 100], [44, 450, 130, 90], [740, 450, 110, 90]],
    [[262, 114, '#ff3e6c'], [698, 114, '#ffd23e'], [200, 300, '#22d3ee'], [760, 300, '#a3e635'], [480, 392, '#ff8a3e']],
    [[110, 220], [850, 220], [350, 480], [610, 480]], 'RUBY',
    [[[[360, 104], [600, 104]], 74, 'bulwark'], [[[680, 492], [280, 492]], 72, 'listener'], [[[110, 230], [110, 390]], 64, 'lantern'], [[[850, 390], [850, 230]], 64, 'lantern'], [[[600, 216], [600, 356]], 56, 'listener'], [[[360, 356], [360, 216]], 56, 'lantern']], 7),
  table(8, 'Topaz Observatory', ZONES[1], 'The Topaz Lens watches back. Break every sightline', 'Topaz Lens',
    { felt: '#2e2408', felt2: '#171102', neon: '#ffb03a', neon2: '#8ab6ff', accent: '#ff5a7a', art: 'planet' }, [480, 92],
    [[300, 180, 24, 240], [636, 180, 24, 240], [404, 286, 152, 24], [250, 452, 120, 18], [590, 452, 120, 18]],
    [[220, 330, 62, 42], [678, 330, 62, 42], [449, 392, 62, 42], [220, 104, 58, 40], [682, 104, 58, 40]],
    [[44, 44, 150, 120], [710, 44, 120, 110], [44, 400, 140, 100], [700, 400, 120, 100], [410, 470, 140, 62]],
    [[300, 238, '#ffb03a'], [660, 238, '#8ab6ff'], [480, 356, '#ff5a7a'], [250, 500, '#22d3ee'], [710, 500, '#a3e635']],
    [[110, 250], [850, 250], [360, 96], [600, 96]], 'STAR',
    [[[[330, 196], [630, 196]], 74, 'listener'], [[[630, 262], [330, 262]], 68, 'lantern'], [[[110, 220], [110, 430]], 66, 'bulwark'], [[[850, 430], [850, 220]], 66, 'lantern'], [[[690, 492], [270, 492]], 76, 'listener'], [[[380, 445], [580, 445]], 58, 'lantern']], 7),
  table(9, 'Midnight Menagerie', ZONES[2], 'Beasts of brass patrol the Violet Menagerie', 'Violet Menagerie',
    { felt: '#241040', felt2: '#0e0620', neon: '#b46cff', neon2: '#2ee6a8', accent: '#ffd23e', art: 'burst' }, [480, 92],
    [[180, 240, 24, 180], [756, 240, 24, 180], [318, 132, 104, 18], [538, 132, 104, 18], [404, 320, 152, 22]],
    [[250, 430, 64, 42], [646, 430, 64, 42], [448, 392, 64, 42], [250, 180, 56, 40], [654, 180, 56, 40]],
    [[44, 44, 150, 110], [44, 400, 140, 90], [770, 44, 90, 110], [770, 400, 90, 100]],
    [[360, 214, '#b46cff'], [600, 214, '#2ee6a8'], [480, 250, '#ffd23e'], [250, 500, '#ff2e88'], [710, 500, '#22d3ee']],
    [[252, 150], [708, 150], [150, 340], [810, 340]], 'WILD',
    [[[[300, 170], [660, 170]], 72, 'listener'], [[[560, 452], [400, 452]], 64, 'bulwark'], [[[110, 220], [110, 430]], 68, 'lantern'], [[[850, 430], [850, 220]], 68, 'listener'], [[[690, 492], [270, 492]], 74, 'lantern'], [[[330, 262], [630, 262]], 66, 'lantern']], 7),
  table(10, 'Crystal Conservatory', ZONES[2], 'Glass flowers sing. The Crystal Orchid is listening', 'Crystal Orchid',
    { felt: '#08303a', felt2: '#03161c', neon: '#4de8e0', neon2: '#ff9ad5', accent: '#ffe9a8', art: 'planet' }, [792, 100],
    [[240, 130, 24, 290], [420, 310, 280, 24], [640, 420, 24, 120], [570, 150, 240, 20]],
    [[120, 290, 64, 42], [330, 420, 64, 42], [566, 150, 64, 42], [720, 300, 56, 42], [330, 190, 56, 40]],
    [[44, 420, 150, 90], [44, 44, 150, 110], [700, 44, 120, 90], [44, 230, 110, 90]],
    [[360, 240, '#4de8e0'], [560, 180, '#ff9ad5'], [560, 390, '#ffe9a8'], [770, 470, '#a3e635'], [180, 380, '#ffd23e']],
    [[150, 180], [360, 92], [700, 250], [150, 470]], 'BLOOM'.slice(0, 4),
    [[[[96, 180], [96, 420]], 68, 'listener'], [[[330, 120], [640, 120]], 66, 'lantern'], [[[620, 282], [330, 282]], 64, 'bulwark'], [[[826, 420], [826, 200]], 60, 'listener'], [[[700, 492], [300, 492]], 72, 'lantern'], [[[480, 180], [480, 380]], 54, 'lantern']], 8),
  table(11, 'Obsidian Bank', ZONES[2], 'Two bulwarks hold the Obsidian Ledger. Ghost it', 'Obsidian Ledger',
    { felt: '#14141c', felt2: '#06060a', neon: '#e8c578', neon2: '#ff5040', accent: '#8ab6ff', art: 'vault' }, [480, 92],
    [[150, 150, 240, 24], [570, 150, 240, 24], [150, 424, 200, 24], [610, 424, 200, 24], [404, 262, 152, 70]],
    [[250, 240, 60, 42], [650, 240, 60, 42], [250, 336, 60, 42], [650, 336, 60, 42], [450, 186, 60, 40]],
    [[44, 44, 160, 100], [700, 44, 120, 100], [44, 450, 130, 90], [740, 450, 110, 90]],
    [[262, 114, '#e8c578'], [698, 114, '#ff5040'], [200, 300, '#8ab6ff'], [760, 300, '#a3e635'], [480, 392, '#ff8a3e']],
    [[110, 220], [850, 220], [350, 480], [610, 480]], 'GOLD',
    [[[[360, 104], [600, 104]], 70, 'bulwark'], [[[680, 492], [280, 492]], 70, 'bulwark'], [[[110, 230], [110, 390]], 66, 'listener'], [[[850, 390], [850, 230]], 66, 'listener'], [[[600, 216], [600, 356]], 58, 'lantern'], [[[360, 356], [360, 216]], 58, 'lantern'], [[[480, 470], [480, 380]], 52, 'listener']], 8),
  table(12, 'Grand Eclipse Finale', ZONES[2], 'Eight wardens. Three kinds. One Eclipse Crown Jewel', 'Eclipse Crown Jewel',
    { felt: '#101a3d', felt2: '#03050f', neon: '#ffe9a8', neon2: '#ff5a7a', accent: '#8ab6ff', art: 'moon' }, [480, 96],
    [[150, 196, 24, 210], [786, 196, 24, 210], [300, 150, 120, 18], [540, 150, 120, 18], [404, 286, 152, 24], [250, 452, 120, 18], [590, 452, 120, 18]],
    [[220, 330, 62, 42], [678, 330, 62, 42], [449, 392, 62, 42], [220, 104, 58, 40], [682, 104, 58, 40]],
    [[44, 44, 150, 120], [710, 44, 120, 110], [44, 400, 140, 100], [700, 400, 120, 100], [410, 470, 140, 62]],
    [[300, 238, '#ffe9a8'], [660, 238, '#ff5a7a'], [480, 356, '#8ab6ff'], [250, 500, '#22d3ee'], [710, 500, '#a3e635'], [480, 210, '#ff2e88']],
    [[110, 250], [850, 250], [360, 96], [600, 96]], 'ECLIPSE'.slice(0, 4),
    [[[[330, 196], [630, 196]], 76, 'listener'], [[[630, 262], [330, 262]], 70, 'lantern'], [[[110, 220], [110, 430]], 68, 'bulwark'], [[[850, 430], [850, 220]], 68, 'listener'], [[[690, 492], [270, 492]], 78, 'bulwark'], [[[380, 445], [580, 445]], 60, 'lantern'], [[[480, 140], [480, 250]], 52, 'listener'], [[[200, 470], [760, 470]], 62, 'lantern']], 9, 220),
);
export const WARDEN_TYPES = {
  lantern: { label: 'Lantern Warden', counter: 'break line of sight, hide in shadow' },
  listener: { label: 'Listener', counter: 'hears noise 1.7x farther — sneak, decoy far away' },
  bulwark: { label: 'Bulwark', counter: 'wide cone, armoured — needs 470+ speed to flatten' },
};

// Security cameras from Zone II on: rotating sweep cones that raise the alarm.
LEVELS.forEach((lv, i) => {
  lv.cameras = i < 4 ? [] : [
    { x: 480, y: 64, base: Math.PI / 2, sweep: 0.85, speed: 0.55 + i * 0.03 },
    { x: 120, y: 300, base: 0, sweep: 0.7, speed: 0.45 + i * 0.02 },
  ];
});

// ---- 48 heists: 12 tables x 4 acts, 12 security unit types ----
// Acts II-IV revisit each table as Encore / Remix / Finale with escalating
// guard mixes drawn from all 12 unit types, extra cameras and laser tripwires.
export const ALL_UNIT_TYPES = ['lantern', 'listener', 'bulwark', 'sentry', 'hound', 'drone', 'sniper', 'nightvision', 'commander', 'tracker'];
Object.assign(WARDEN_TYPES, {
  sentry: { label: 'Sentry', counter: 'stationary rotating scan - time the sweep' },
  hound: { label: 'Hound', counter: 'smells you up close, fastest chase - sneak in shadow' },
  drone: { label: 'Drone', counter: 'flies over cover, narrow cone - walls still block it' },
  sniper: { label: 'Searchlight Sniper', counter: 'very long narrow beam - never cross it lit' },
  nightvision: { label: 'Nightvision Warden', counter: 'shadow does not hide you - use crates and timing' },
  commander: { label: 'Commander', counter: 'buffs nearby wardens - knock him out first' },
  tracker: { label: 'Tracker', counter: 'relentless chase, long memory - decoy and break sight twice' },
  camera: { label: 'Security Camera', counter: 'rotating sweep alarm - shadow-sneak defeats it' },
  laser: { label: 'Laser Tripwire', counter: 'cross slowly while sneaking, or go around' },
});
const ACTS = [
  { suffix: 'Encore', zone: 'Act II · Encore', speed: 1.0, vision: 0 },
  { suffix: 'Remix', zone: 'Act III · Remix', speed: 1.04, vision: 4 },
  { suffix: 'Finale', zone: 'Act IV · Finale', speed: 1.08, vision: 8 },
];
const BASE12 = LEVELS.slice(0, 12);
ACTS.forEach((act, ai) => {
  BASE12.forEach((base, bi) => {
    const lv = structuredClone(base);
    const n = 13 + ai * 12 + bi;
    lv.name = `Table ${n} · ${base.name.split('· ')[1]}: ${act.suffix}`;
    lv.zone = act.zone + ' · ' + base.zone.split('· ')[1];
    lv.sub = `${act.suffix} heist: ${base.sub}`;
    lv.relicName = base.relicName + ' (' + act.suffix + ')';
    lv.par = base.par + 15 * (ai + 1);
    lv.vision = base.vision + act.vision;
    lv.pebbles = base.pebbles + ai + 1;
    lv.theme = { ...base.theme, neon: base.theme.neon2, neon2: base.theme.neon };
    lv.guards = base.guards.map((g, gi) => ({
      path: g.path, speed: Math.round(g.speed * act.speed),
      type: ALL_UNIT_TYPES[(gi * 3 + bi + ai * 4) % ALL_UNIT_TYPES.length],
    }));
    // act extras: a sentry post mid-table, then a hound, then a commander
    lv.guards.push({ path: [[480, 300], [480, 300]], speed: 0, type: ai === 2 ? 'sniper' : 'sentry' });
    if (ai >= 1) lv.guards.push({ path: [[240, 470], [720, 470]], speed: 68, type: 'hound' });
    if (ai >= 2) lv.guards.push({ path: [[480, 180], [480, 420]], speed: 52, type: 'commander' });
    lv.cameras = [
      { x: 480, y: 64, base: Math.PI / 2, sweep: 0.85, speed: 0.55 + ai * 0.08 },
      { x: 120, y: 300, base: 0, sweep: 0.7, speed: 0.45 + ai * 0.06 },
      ...(ai >= 1 ? [{ x: 840, y: 300, base: Math.PI, sweep: 0.7, speed: 0.5 }] : []),
    ];
    lv.lasers = ai === 0
      ? [[480, 200, 480, 320]]
      : [[480, 200, 480, 320], [240, 360, 420, 360]];
    LEVELS.push(lv);
  });
});
BASE12.forEach((lv) => { lv.lasers = []; });
