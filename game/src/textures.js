// Every pixel in HIGHWATER is drawn here, at load, with the canvas 2D API: a 4x4 block atlas (16 px
// tiles) plus the sea's ripple texture. No image files, no fonts and no network.
import { createRandom } from './random.js';

const TILE = 16;
const ATLAS_TILES = 4;

function px(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

/** Fill a tile with a base colour and per-pixel brightness noise. */
function noisyTile(ctx, originX, originY, base, spread, rng) {
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      px(ctx, originX + x, originY + y, shade(base, Math.round((rng() - 0.5) * spread)));
    }
  }
}

const PAINTERS = [
  // 0: grass top - living green with darker blades.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#5a9c3e', 34, rng);
    for (let i = 0; i < 22; i += 1) px(ctx, x + Math.floor(rng() * TILE), y + Math.floor(rng() * TILE), shade('#3d7a2b', Math.round(rng() * 20)));
    for (let i = 0; i < 8; i += 1) px(ctx, x + Math.floor(rng() * TILE), y + Math.floor(rng() * TILE), '#7cbb56');
  },
  // 1: grass side - brown earth with a green cap and a ragged edge.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#8a5a36', 30, rng);
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < TILE; j += 1) px(ctx, x + j, y + i, shade('#5a9c3e', Math.round((rng() - 0.5) * 26)));
    }
    for (let j = 0; j < TILE; j += 1) {
      if (rng() > 0.45) px(ctx, x + j, y + 4, shade('#4e8b36', Math.round((rng() - 0.5) * 20)));
      if (rng() > 0.8) px(ctx, x + j, y + 5, '#4e8b36');
    }
    for (let i = 0; i < 10; i += 1) px(ctx, x + Math.floor(rng() * TILE), y + 6 + Math.floor(rng() * 10), shade('#6b4426', 0));
  },
  // 2: dirt.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#8a5a36', 32, rng);
    for (let i = 0; i < 14; i += 1) px(ctx, x + Math.floor(rng() * TILE), y + Math.floor(rng() * TILE), '#6d452a');
  },
  // 3: stone - grey with darker seams.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#7d818a', 26, rng);
    for (let i = 0; i < 6; i += 1) {
      const sx = Math.floor(rng() * TILE);
      const sy = Math.floor(rng() * TILE);
      const len = 2 + Math.floor(rng() * 4);
      for (let j = 0; j < len; j += 1) px(ctx, x + ((sx + j) % TILE), y + sy, '#666a73');
    }
  },
  // 4: sand.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#ddc887', 22, rng);
    for (let i = 0; i < 18; i += 1) px(ctx, x + Math.floor(rng() * TILE), y + Math.floor(rng() * TILE), '#c9b170');
  },
  // 5: planks - warm boards with seams.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#b98a52', 20, rng);
    for (let row = 0; row < TILE; row += 4) {
      for (let j = 0; j < TILE; j += 1) px(ctx, x + j, y + row, '#8f6738');
    }
    for (let row = 0; row < TILE; row += 4) {
      const joint = (row * 3 + 5) % TILE;
      for (let j = 1; j < 4; j += 1) px(ctx, x + joint, y + row + j, '#8f6738');
    }
  },
  // 6: log side - vertical bark.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#6f4a29', 22, rng);
    for (let j = 0; j < TILE; j += 3) {
      for (let i = 0; i < TILE; i += 1) px(ctx, x + j + (i % 2), y + i, '#5b3b21');
    }
  },
  // 7: log top - growth rings.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#a87c4b', 16, rng);
    const c = TILE / 2 - 0.5;
    for (let ring = 2; ring <= 6; ring += 2) {
      for (let a = 0; a < 48; a += 1) {
        const t = (a / 48) * Math.PI * 2;
        px(ctx, x + Math.round(c + Math.cos(t) * ring), y + Math.round(c + Math.sin(t) * ring), '#7c5731');
      }
    }
    px(ctx, x + 7, y + 7, '#6b4a2a');
  },
  // 8: leaves - dense canopy with lighter flecks.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#2f6b2c', 30, rng);
    for (let i = 0; i < 30; i += 1) {
      const lx = Math.floor(rng() * TILE);
      const ly = Math.floor(rng() * TILE);
      px(ctx, x + lx, y + ly, rng() > 0.5 ? '#3f8a36' : '#244f22');
    }
  },
  // 9: glass - a pale pane with a bright frame.
  (ctx, x, y, rng) => {
    for (let i = 0; i < TILE; i += 1) {
      for (let j = 0; j < TILE; j += 1) {
        const edge = i === 0 || j === 0 || i === TILE - 1 || j === TILE - 1;
        px(ctx, x + j, y + i, edge ? 'rgba(214,244,255,0.92)' : 'rgba(176,225,242,0.30)');
      }
    }
    for (let i = 0; i < TILE; i += 1) px(ctx, x + i, y + i, 'rgba(255,255,255,0.45)');
    void rng;
  },
  // 10: bedrock - the world floor.
  (ctx, x, y, rng) => {
    noisyTile(ctx, x, y, '#3b3d44', 26, rng);
    for (let i = 0; i < 16; i += 1) px(ctx, x + Math.floor(rng() * TILE), y + Math.floor(rng() * TILE), '#24262b');
  },
];

/** Build the 64x64 block atlas as a canvas texture. */
export function createAtlas() {
  const size = TILE * ATLAS_TILES;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRandom(0x51a7);
  for (let index = 0; index < ATLAS_TILES * ATLAS_TILES; index += 1) {
    const painter = PAINTERS[index];
    const x = (index % ATLAS_TILES) * TILE;
    const y = Math.floor(index / ATLAS_TILES) * TILE;
    ctx.clearRect(x, y, TILE, TILE);
    if (painter) painter(ctx, x, y, rng);
    else noisyTile(ctx, x, y, '#8d8d8d', 20, rng);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, texture, tiles: ATLAS_TILES };
}

/** A soft sea surface: pale streaks on transparent, tiled and scrolled slowly. */
export function createSeaTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const rng = createRandom(0x9e11);
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 8 + rng() * 34;
    ctx.strokeStyle = `rgba(214,242,255,${0.05 + rng() * 0.12})`;
    ctx.lineWidth = 1 + Math.round(rng() * 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.5, y - 3, x + w, y);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
