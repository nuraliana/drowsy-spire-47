// SPROUTSPIRE constants: the isometric grid, the block kinds and the rules that make every block alive.
// One world, a handful of blocks: loam, stone, the four growth stages, crystal shard, sunpetal, the
// heartroot and blight. No names, art or sounds from any other game.

export const WORLD_SIZE = 17;
export const CENTER = (WORLD_SIZE - 1) / 2;
export const RINGS = CENTER + 1; // 9 rings, edge ring 0 to the heartroot's ring 8

// Isometric geometry: a column's top face is TILE_W x TILE_H, each block is BLOCK_H tall on screen.
export const TILE_W = 60;
export const TILE_H = 30;
export const BLOCK_H = 21;
export const ORIGIN_X = 640;
export const ORIGIN_Y = 172;

export const MAX_STACK = 18; // how many blocks a column may hold
export const WIN_HEIGHT = 12; // living blocks in one tower to light the sky-beacon
export const REACH = 4; // tiles the sproutling's hand can reach
export const START_SEEDS = 2;

// How long each growth stage takes before a sunpetal's blessing doubles the pace.
export const GROWTH_TIMES = [5000, 6600, 8400];
export const SUNPETAL_MS = 25000;

// The blight attacks in waves: quiet for a grace period, then one wave every tick.
export const BLIGHT_GRACE_MS = 12000;
export const BLIGHT_TICK_MS = 14000;

// Block kinds. AIR is an empty hole where a column's ground was mined away.
export const B = Object.freeze({
  AIR: 0,
  LOAM: 1,
  STONE: 2,
  SEED: 3,
  SPROUT: 4,
  SAPLING: 5,
  SPIRE: 6,
  CRYSTAL: 7,
  SUNPETAL: 8,
  HEARTROOT: 9,
  BLIGHT: 10,
});

// The four living stages, in order: every stage raises the tower by one block.
export const GROWTH_CHAIN = [B.SEED, B.SPROUT, B.SAPLING, B.SPIRE];

export const LIVING = new Set(GROWTH_CHAIN);

/** Whether a block kind is a living growth stage. */
export function isLiving(kind) {
  return LIVING.has(kind);
}

// resist is how many blight waves a column of that block survives; a column holding any living block
// holds the blight back twice (2 waves), whatever its ground is.
export const BLIGHT_HOLD_LIVING = 2;

export const BLOCK_DEFS = {
  [B.AIR]: { id: 'air', label: 'air', resist: 1, mineable: false },
  [B.LOAM]: {
    id: 'loam',
    label: 'Loam',
    resist: 1,
    mineable: true,
    drops: 'loam',
    top: '#75502f',
    left: '#3d2918',
    right: '#553821',
    edge: '#2b1c10',
  },
  [B.STONE]: {
    id: 'stone',
    label: 'Stone',
    resist: 4,
    mineable: true,
    drops: 'stone',
    top: '#7f8a96',
    left: '#414b55',
    right: '#5b6672',
    edge: '#313a43',
  },
  [B.SEED]: {
    id: 'seed',
    label: 'Seebud',
    resist: BLIGHT_HOLD_LIVING,
    mineable: false,
    top: '#a8ea6a',
    left: '#4c8a3a',
    right: '#6cae4c',
    edge: '#35602a',
    stage: 0,
  },
  [B.SPROUT]: {
    id: 'sprout',
    label: 'Sprout',
    resist: BLIGHT_HOLD_LIVING,
    mineable: false,
    top: '#7fe083',
    left: '#3b8a5c',
    right: '#57aa70',
    edge: '#2c6849',
    stage: 1,
  },
  [B.SAPLING]: {
    id: 'sapling',
    label: 'Sapling',
    resist: BLIGHT_HOLD_LIVING,
    mineable: false,
    top: '#6ce8b4',
    left: '#2f8a74',
    right: '#46aa8c',
    edge: '#236755',
    stage: 2,
  },
  [B.SPIRE]: {
    id: 'spire',
    label: 'Spiretree',
    resist: BLIGHT_HOLD_LIVING,
    mineable: false,
    top: '#c9ffe6',
    left: '#37a98c',
    right: '#5ecfb2',
    edge: '#2a8870',
    stage: 3,
    glow: '#8dffd6',
  },
  [B.CRYSTAL]: {
    id: 'crystal',
    label: 'Crystal shard',
    resist: 3,
    mineable: true,
    drops: 'crystal',
    top: '#e3a0ff',
    left: '#63287f',
    right: '#9146b3',
    edge: '#4a1a63',
    glow: '#d47bff',
  },
  [B.SUNPETAL]: {
    id: 'sunpetal',
    label: 'Sunpetal',
    resist: 1,
    mineable: true,
    drops: 'sunpetal',
    top: '#ffd76a',
    left: '#8f6414',
    right: '#c08f22',
    edge: '#6d4a0d',
    glow: '#ffe9a1',
  },
  [B.HEARTROOT]: {
    id: 'heartroot',
    label: 'Heartroot',
    resist: 0,
    mineable: false,
    top: '#8bffe4',
    left: '#1c6f63',
    right: '#2ea292',
    edge: '#155a4f',
    glow: '#7dffe0',
  },
  [B.BLIGHT]: {
    id: 'blight',
    label: 'Blight',
    resist: 0,
    mineable: false,
    top: '#3b1a45',
    left: '#150a1b',
    right: '#211028',
    edge: '#0d060f',
    glow: '#b44bff',
  },
};

export const PLACEABLE = ['loam', 'stone', 'seed'];
export const PLACEABLE_KIND = { loam: B.LOAM, stone: B.STONE, seed: B.SEED };

export const PLACE_LABELS = { loam: 'Loam', stone: 'Stone', seed: 'Seed' };

// Score values for the things the player does.
export const SCORE = {
  stage: 12,
  crystal: 25,
  sunpetal: 15,
  plant: 4,
  winBase: 500,
  winTower: 50,
  winTimeLeft: 3,
};

/** The ring a tile sits in: 0 at the world's edge, CENTER at the heartroot. */
export function ringOf(x, y) {
  return Math.min(x, y, WORLD_SIZE - 1 - x, WORLD_SIZE - 1 - y);
}

/** The chebyshev distance between two tiles. */
export function tileDistance(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

/** A human-readable clock, mm:ss. */
export function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
