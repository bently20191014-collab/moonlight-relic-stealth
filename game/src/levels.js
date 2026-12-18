// Level layouts for Moonlight Relic. Coordinates are in world units (960x600 hall).
// walls: solid blocks that block movement and sight. crates: low cover (blocks sight
// when crouching behind them, blocks movement always). shadows: dark patches where
// detection builds far slower. guards patrol waypoint loops.
export const WORLD = { w: 960, h: 600 };

export const LEVELS = [
  {
    name: 'Gallery of Tides',
    sub: 'Steal the Moon Pearl, then slip out the east door',
    start: [70, 520], relic: [480, 110], exit: [880, 520],
    walls: [
      [180, 120, 26, 300], [754, 120, 26, 300],
      [320, 300, 320, 26], [320, 120, 26, 110], [614, 120, 26, 110],
    ],
    crates: [
      [250, 460, 64, 44], [646, 460, 64, 44], [448, 400, 64, 44],
      [250, 190, 56, 40], [654, 190, 56, 40], [448, 210, 64, 40],
    ],
    shadows: [[60, 60, 150, 120], [750, 60, 150, 120], [380, 470, 200, 90]],
    guards: [
      { path: [[300, 160], [660, 160]], speed: 62 },
      { path: [[660, 430], [300, 430]], speed: 56 },
      { path: [[480, 260], [480, 380]], speed: 48 },
    ],
    pebbles: 3,
  },
  {
    name: 'Hall of Bells',
    sub: 'Four bells, four watchmen. Patience is a key',
    start: [70, 90], relic: [880, 510], exit: [70, 520],
    walls: [
      [240, 0, 26, 380], [694, 220, 26, 380],
      [240, 380, 300, 26], [420, 194, 300, 26],
      [452, 60, 56, 56], [452, 484, 56, 56],
    ],
    crates: [
      [120, 280, 64, 44], [330, 280, 64, 44], [566, 90, 64, 44],
      [790, 120, 64, 44], [790, 380, 64, 44], [330, 480, 64, 44],
      [566, 330, 56, 40],
    ],
    shadows: [[40, 420, 160, 130], [760, 40, 160, 110], [300, 60, 170, 100]],
    guards: [
      { path: [[130, 170], [130, 430]], speed: 64 },
      { path: [[360, 120], [620, 120]], speed: 70 },
      { path: [[620, 300], [360, 300]], speed: 60 },
      { path: [[830, 430], [830, 180]], speed: 66 },
    ],
    pebbles: 4,
  },
  {
    name: 'The Vault of Stars',
    sub: 'The Star Sapphire sleeps under five lanterns',
    start: [480, 545], relic: [480, 95], exit: [480, 545],
    walls: [
      [150, 150, 260, 26], [550, 150, 260, 26],
      [150, 424, 260, 26], [550, 424, 260, 26],
      [150, 150, 26, 140], [784, 150, 26, 140],
      [150, 310, 26, 140], [784, 310, 26, 140],
      [400, 262, 160, 76],
    ],
    crates: [
      [250, 240, 60, 42], [650, 240, 60, 42], [250, 330, 60, 42],
      [650, 330, 60, 42], [450, 180, 60, 40], [90, 270, 52, 60],
      [818, 270, 52, 60],
    ],
    shadows: [[40, 40, 180, 110], [740, 40, 180, 110], [40, 450, 180, 110], [740, 450, 180, 110]],
    guards: [
      { path: [[280, 110], [680, 110]], speed: 72 },
      { path: [[680, 490], [280, 490]], speed: 72 },
      { path: [[110, 220], [110, 380]], speed: 62 },
      { path: [[850, 380], [850, 220]], speed: 62 },
      { path: [[480, 210], [480, 390]], speed: 54 },
    ],
    pebbles: 5,
  },
];
