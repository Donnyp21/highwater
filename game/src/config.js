// Every tuning number of HIGHWATER in one place: world size, the block palette, the player's body,
// how fast the sea climbs and how long a held breath lasts.

/** Fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** Screenshot / render size, in pixels. */
export const VIEW = { width: 1280, height: 720 };

/** The voxel world, in blocks. */
export const WORLD = { x: 96, y: 56, z: 96 };
/** Terrain is meshed in chunkSize x chunkSize columns. */
export const CHUNK = 16;
/** The sea's first surface, in blocks above the world floor. */
export const SEA_START = 10;
/** Seconds the player may keep their head under before it is over. */
export const BREATH = 5;
/** The sea climbs one block each time; that wait starts here and shrinks a little every step. */
export const FLOOD_FIRST_WAIT = 20;
export const FLOOD_ACCEL = 0.945;
export const FLOOD_MIN_WAIT = 3.2;
/** Blocks mined out of reach; the highlighted block and the one you place beside it. */
export const REACH = 7;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const PLANKS = 5;
export const LOG = 6;
export const LEAVES = 7;
export const GLASS = 8;
export const BEDROCK = 9;

/**
 * Each block kind: its name, whether it collides, whether it hides the faces behind it, whether it is
 * drawn as translucent, and its three atlas tiles (top, side, bottom).
 */
export const BLOCKS = [
  { name: 'Air', solid: false, opaque: false, seeThrough: true, tiles: [0, 0, 0] },
  { name: 'Grass', solid: true, opaque: true, seeThrough: false, tiles: [0, 1, 2] },
  { name: 'Dirt', solid: true, opaque: true, seeThrough: false, tiles: [2, 2, 2] },
  { name: 'Stone', solid: true, opaque: true, seeThrough: false, tiles: [3, 3, 3] },
  { name: 'Sand', solid: true, opaque: true, seeThrough: false, tiles: [4, 4, 4] },
  { name: 'Planks', solid: true, opaque: true, seeThrough: false, tiles: [5, 5, 5] },
  { name: 'Log', solid: true, opaque: true, seeThrough: false, tiles: [7, 6, 7] },
  { name: 'Leaves', solid: true, opaque: true, seeThrough: false, tiles: [8, 8, 8] },
  { name: 'Glass', solid: true, opaque: false, seeThrough: true, tiles: [9, 9, 9] },
  { name: 'Bedrock', solid: true, opaque: true, seeThrough: false, tiles: [10, 10, 10] },
];

/** Blocks that count as tree foliage and wood, cleared to open a view for a screenshot. */
export const LEAVE_TYPES = [LEAVES, LOG];

/** Hotbar, keys 1-7: exactly the blocks the player can place. */
export const HOTBAR = [GRASS, DIRT, STONE, PLANKS, LOG, LEAVES, GLASS];

export const PLAYER = {
  width: 0.6,
  height: 1.8,
  eye: 1.62,
  walk: 4.6,
  sprint: 7.6,
  gravity: 26,
  jump: 8.6,
  /** How quickly the view turns with the mouse, radians per pixel. */
  look: 0.0024,
};

/** The sky and sea palette. */
export const COLORS = {
  daySky: 0x8fc4e8,
  duskSky: 0xe9a56b,
  nightSky: 0x0b1424,
  sea: 0x2f7fae,
  deepSea: 0x16455f,
  sun: 0xfff1c9,
};
