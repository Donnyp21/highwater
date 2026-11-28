// The island: one seeded voxel volume, its terrain, trees and shoreline, and the block edits the
// player makes. Chunks report themselves dirty so the mesher can rebuild only what changed.
import { AIR, BEDROCK, BLOCKS, CHUNK, DIRT, GRASS, LEAVES, LOG, SAND, SEA_START, STONE, WORLD } from './config.js';
import { fbm } from './noise.js';
import { createRandom } from './random.js';

export class World {
  constructor(seed) {
    this.seed = seed;
    this.blocks = new Uint8Array(WORLD.x * WORLD.y * WORLD.z);
    this.chunksX = Math.ceil(WORLD.x / CHUNK);
    this.chunksZ = Math.ceil(WORLD.z / CHUNK);
    this.dirty = new Set();
    this.meshes = new Map();
    this.generate();
  }

  index(x, y, z) {
    return (y * WORLD.z + z) * WORLD.x + x;
  }

  inside(x, y, z) {
    return x >= 0 && x < WORLD.x && y >= 0 && y < WORLD.y && z >= 0 && z < WORLD.z;
  }

  get(x, y, z) {
    if (y < 0) return BEDROCK;
    if (!this.inside(x, y, z)) return AIR;
    return this.blocks[this.index(x, y, z)];
  }

  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return false;
    const i = this.index(x, y, z);
    if (this.blocks[i] === id) return false;
    this.blocks[i] = id;
    this.markDirty(x, z);
    return true;
  }

  isSolid(id) {
    return BLOCKS[id].solid;
  }

  /** True if the voxel at (x, y, z) blocks movement. */
  solidAt(x, y, z) {
    return BLOCKS[this.get(x, y, z)].solid;
  }

  markDirty(x, z) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    this.dirty.add(`${cx},${cz}`);
    // A face on the seam depends on the neighbour chunk, so rebuild it too.
    const lx = x - cx * CHUNK;
    const lz = z - cz * CHUNK;
    if (lx === 0 && cx > 0) this.dirty.add(`${cx - 1},${cz}`);
    if (lx === CHUNK - 1 && cx < this.chunksX - 1) this.dirty.add(`${cx + 1},${cz}`);
    if (lz === 0 && cz > 0) this.dirty.add(`${cx},${cz - 1}`);
    if (lz === CHUNK - 1 && cz < this.chunksZ - 1) this.dirty.add(`${cx},${cz + 1}`);
  }

  /** The topmost solid block in a column, or -1 for none. */
  surfaceY(x, z) {
    for (let y = WORLD.y - 1; y >= 0; y -= 1) {
      if (this.solidAt(x, y, z)) return y;
    }
    return -1;
  }

  /** Height of the original terrain column, used only while generating. */
  terrainHeight(x, z) {
    const dx = (x - (WORLD.x - 1) / 2) / (WORLD.x * 0.48);
    const dz = (z - (WORLD.z - 1) / 2) / (WORLD.z * 0.48);
    const distance = Math.sqrt(dx * dx + dz * dz);
    const wobble = (fbm(x * 0.03, z * 0.03, this.seed + 71, 3) - 0.5) * 0.22;
    const d = distance + wobble;
    const inland = Math.max(0, Math.min(1, 1 - smoothstep(0.36, 0.94, d)));
    const hills = fbm(x * 0.032, z * 0.032, this.seed + 3, 4);
    const detail = fbm(x * 0.085, z * 0.085, this.seed + 17, 3);
    const height = 3.5 + inland * (7 + hills * 15 + detail * 3.5);
    return Math.max(1, Math.min(WORLD.y - 12, Math.floor(height)));
  }

  generate() {
    this.blocks.fill(AIR);
    const heights = new Int16Array(WORLD.x * WORLD.z);

    for (let z = 0; z < WORLD.z; z += 1) {
      for (let x = 0; x < WORLD.x; x += 1) {
        const h = this.terrainHeight(x, z);
        heights[z * WORLD.x + x] = h;
        const beach = h <= SEA_START + 2;
        for (let y = 0; y <= h; y += 1) {
          let id = STONE;
          if (y === 0) id = BEDROCK;
          else if (y > h - 4) id = DIRT;
          if (y === h) id = beach ? SAND : GRASS;
          this.blocks[this.index(x, y, z)] = id;
        }
        // Wet sand under the first few blocks of water hides the seam with the shore.
        if (beach && h > SEA_START - 3) {
          this.blocks[this.index(x, h, z)] = SAND;
        }
      }
    }

    this.plantTrees(heights);
    this.markAllDirty();
  }

  plantTrees(heights) {
    const rng = createRandom(this.seed ^ 0x2f6b9d);
    const taken = [];
    for (let attempt = 0; attempt < 900 && taken.length < 46; attempt += 1) {
      const x = 3 + Math.floor(rng() * (WORLD.x - 6));
      const z = 3 + Math.floor(rng() * (WORLD.z - 6));
      const h = heights[z * WORLD.x + x];
      if (h <= SEA_START + 2 || this.get(x, h, z) !== GRASS) continue;
      if (taken.some(([tx, tz]) => Math.abs(tx - x) < 5 && Math.abs(tz - z) < 5)) continue;
      taken.push([x, z]);
      const trunk = 4 + Math.floor(rng() * 3);
      for (let i = 1; i <= trunk; i += 1) this.blocks[this.index(x, h + i, z)] = LOG;
      const top = h + trunk;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            const dist = Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * 1.4;
            if (dist > 3.4) continue;
            if (dist > 2.6 && rng() > 0.55) continue;
            const bx = x + dx;
            const by = top + dy;
            const bz = z + dz;
            if (by >= WORLD.y || !this.inside(bx, by, bz)) continue;
            if (this.get(bx, by, bz) === AIR) this.blocks[this.index(bx, by, bz)] = LEAVES;
          }
        }
      }
      // Cap the trunk so leaves never float over an open top.
      if (this.get(x, top + 1, z) === AIR && rng() > 0.4) this.blocks[this.index(x, top + 1, z)] = LEAVES;
    }
  }

  markAllDirty() {
    for (let cz = 0; cz < this.chunksZ; cz += 1) {
      for (let cx = 0; cx < this.chunksX; cx += 1) this.dirty.add(`${cx},${cz}`);
    }
  }

  /** A dry, fairly central spawn point on the island's high ground. */
  findSpawn() {
    let best = { x: Math.floor(WORLD.x / 2), z: Math.floor(WORLD.z / 2), y: 0 };
    let bestScore = -Infinity;
    for (let z = 20; z < WORLD.z - 20; z += 2) {
      for (let x = 20; x < WORLD.x - 20; x += 2) {
        const y = this.surfaceY(x, z);
        if (y < 0) continue;
        const centre = 1 - Math.hypot(x - WORLD.x / 2, z - WORLD.z / 2) / (WORLD.x / 2);
        const score = y + centre * 14;
        if (score > bestScore) {
          bestScore = score;
          best = { x, z, y };
        }
      }
    }
    return { x: best.x + 0.5, y: best.y + 1, z: best.z + 0.5 };
  }

  /** Highest player-reachable surface at a column, ignoring trees. */
  groundY(x, z) {
    for (let y = WORLD.y - 1; y >= 0; y -= 1) {
      const id = this.get(Math.floor(x), y, Math.floor(z));
      if (BLOCKS[id].solid && id !== LEAVES && id !== LOG) return y + 1;
    }
    return SEA_START + 1;
  }
}

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
