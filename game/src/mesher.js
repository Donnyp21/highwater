// Turns the voxel volume into one merged BufferGeometry per 16x16 chunk: every visible face is a
// quad in a single draw call, with simple directional shading baked into vertex colours. Opaque
// blocks and translucent glass are built separately.
import { AIR, BLOCKS, CHUNK, WORLD } from './config.js';

const TILE_INSET = 0.5 / 64;

// Four corners per face, wound counter-clockwise when seen from outside, with matching UVs.
const FACES = [
  {
    dir: [1, 0, 0],
    corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
    uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
    light: 0.82,
  },
  {
    dir: [-1, 0, 0],
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    light: 0.74,
  },
  {
    dir: [0, 1, 0],
    corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
    uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
    light: 1,
  },
  {
    dir: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    light: 0.6,
  },
  {
    dir: [0, 0, 1],
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
    light: 0.9,
  },
  {
    dir: [0, 0, -1],
    corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]],
    uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
    light: 0.68,
  },
];

function faceTile(faceIndex, id) {
  const tiles = BLOCKS[id].tiles;
  if (faceIndex === 2) return tiles[0];
  if (faceIndex === 3) return tiles[2];
  return tiles[1];
}

function tileUv(tile, u, v) {
  const col = tile % 4;
  const row = Math.floor(tile / 4);
  const size = 1 / 4;
  return [col * size + u * size, 1 - (row + 1) * size + v * size];
}

/** Build one chunk's two geometries (null when empty). */
export function buildChunk(world, cx, cz) {
  const opaque = { position: [], normal: [], uv: [], color: [], index: [] };
  const glass = { position: [], normal: [], uv: [], color: [], index: [] };

  const x0 = cx * CHUNK;
  const z0 = cz * CHUNK;
  const x1 = Math.min(x0 + CHUNK, WORLD.x);
  const z1 = Math.min(z0 + CHUNK, WORLD.z);

  for (let z = z0; z < z1; z += 1) {
    for (let x = x0; x < x1; x += 1) {
      for (let y = 0; y < WORLD.y; y += 1) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;
        const isGlass = id === 8;
        const target = isGlass ? glass : opaque;

        for (let f = 0; f < FACES.length; f += 1) {
          const face = FACES[f];
          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];
          const neighbour = world.get(nx, ny, nz);
          if (neighbour !== AIR) {
            // Same kind of glass hides its own internal faces; anything else solid hides this face.
            if (neighbour === id && isGlass) continue;
            if (BLOCKS[neighbour].opaque) continue;
            if (isGlass && BLOCKS[neighbour].seeThrough) continue;
          }
          if (ny < 0) continue;

          // Soft occlusion: a hidden corner darkens the vertex a little.
          const tile = faceTile(f, id);
          const base = target.position.length / 3;
          const light = face.light;

          for (let c = 0; c < 4; c += 1) {
            const corner = face.corners[c];
            target.position.push(x + corner[0], y + corner[1], z + corner[2]);
            target.normal.push(face.dir[0], face.dir[1], face.dir[2]);
            const uv = tileUv(tile, face.uvs[c][0], face.uvs[c][1]);
            target.uv.push(uv[0] + TILE_INSET, uv[1] + TILE_INSET);
            const ao = cornerOcclusion(world, x, y, z, face.dir, corner);
            const shade = light * (0.72 + 0.28 * ao);
            target.color.push(shade, shade, shade);
          }
          target.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  return {
    opaque: toGeometry(opaque),
    glass: toGeometry(glass),
  };
}

function cornerOcclusion(world, x, y, z, dir, corner) {
  // Sample the two side neighbours and the diagonal at this corner in the layer the face looks at.
  const nx = x + dir[0];
  const ny = y + dir[1];
  const nz = z + dir[2];
  const sx = corner[0] === 0 ? -1 : 1;
  const sy = corner[1] === 0 ? -1 : 1;
  const sz = corner[2] === 0 ? -1 : 1;

  let sideA;
  let sideB;
  let diagonal;
  if (dir[1] !== 0) {
    sideA = world.solidAt(nx + sx, ny, nz);
    sideB = world.solidAt(nx, ny, nz + sz);
    diagonal = world.solidAt(nx + sx, ny, nz + sz);
  } else if (dir[0] !== 0) {
    sideA = world.solidAt(nx, ny + sy, nz);
    sideB = world.solidAt(nx, ny, nz + sz);
    diagonal = world.solidAt(nx, ny + sy, nz + sz);
  } else {
    sideA = world.solidAt(nx + sx, ny, nz);
    sideB = world.solidAt(nx, ny + sy, nz);
    diagonal = world.solidAt(nx + sx, ny + sy, nz);
  }
  if (sideA && sideB) return 0;
  return 1 - (sideA ? 0.34 : 0) - (sideB ? 0.34 : 0) - (diagonal ? 0.16 : 0);
}

function toGeometry(parts) {
  if (parts.position.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(parts.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(parts.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(parts.uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(parts.color, 3));
  geometry.setIndex(parts.index);
  geometry.computeBoundingSphere();
  return geometry;
}
