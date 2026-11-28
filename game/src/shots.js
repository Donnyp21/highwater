// The three screenshot scenes behind ?shot=start|play|end. Each one resets the same seeded island,
// builds the scene with the game's own blocks and sea, and leaves the real screen on show.
import { AIR, GLASS, LEAVE_TYPES, PLANKS, SEA_START, STONE, WORLD } from './config.js';

const TREE_PARTS = new Set(LEAVE_TYPES);

/** Open a wedge of forest in front of the viewpoint so the sea and the terrain show through. */
function clearView(world, x, z, yaw, range) {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  for (let d = 0; d <= range; d += 1) {
    const spread = 1.5 + d * 0.45;
    for (let side = -spread; side <= spread; side += 1) {
      const bx = Math.round(x + fx * d - fz * side);
      const bz = Math.round(z + fz * d + fx * side);
      const ground = world.groundY(bx, bz);
      for (let y = Math.max(1, ground); y < ground + 12 && y < WORLD.y; y += 1) {
        const id = world.get(bx, y, bz);
        if (TREE_PARTS.has(id)) world.set(bx, y, bz, AIR);
      }
    }
  }
}

/** The compass direction (as a look yaw) with the lowest ground ahead: downhill, toward the sea. */
function seawardYaw(world, x, z) {
  let best = 0;
  let lowest = Infinity;
  for (let i = 0; i < 24; i += 1) {
    const yaw = (i / 24) * Math.PI * 2;
    let sum = 0;
    for (let d = 8; d <= 34; d += 6) {
      sum += world.groundY(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d);
    }
    if (sum < lowest) {
      lowest = sum;
      best = yaw;
    }
  }
  return best;
}

/** A stone-and-plank watchtower to stand on, with a glass rail and a stair up. */
function buildTower(game, x, z, height) {
  const world = game.world;
  const base = world.groundY(x, z) - 1;
  for (let y = base; y <= base + height; y += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const shell = Math.abs(dx) === 1 || Math.abs(dz) === 1;
        world.set(x + dx, y, z + dz, shell ? STONE : PLANKS);
      }
    }
  }
  const top = base + height + 1;
  // A plank deck with a glass rail, and a stone stair down to the hillside.
  for (let dz = -2; dz <= 2; dz += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
      world.set(x + dx, top, z + dz, PLANKS);
    }
  }
  for (let dz = -2; dz <= 2; dz += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
      if ((dx + dz) % 2 === 0) world.set(x + dx, top + 1, z + dz, GLASS);
    }
  }
  for (let i = 0; i < height; i += 1) {
    world.set(x + 2, base + i, z + 3, STONE);
  }
  return { x, z, top: top + 1 };
}

/** A low stone hut on the hillside, for scale. */
function buildHut(game, x, z) {
  const world = game.world;
  const base = world.groundY(x, z);
  for (let dz = 0; dz <= 3; dz += 1) {
    for (let dx = 0; dx <= 3; dx += 1) {
      world.set(x + dx, base, z + dz, PLANKS);
      const edge = dx === 0 || dz === 0 || dx === 3 || dz === 3;
      if (!edge) continue;
      for (let y = 1; y <= 2; y += 1) {
        world.set(x + dx, base + y, z + dz, (dx === 1 && dz === 0 && y === 2) ? GLASS : STONE);
      }
    }
  }
  for (let dz = 0; dz <= 3; dz += 1) {
    for (let dx = 0; dx <= 3; dx += 1) world.set(x + dx, base + 3, z + dz, PLANKS);
  }
}

function aim(game, yaw, pitch) {
  game.player.yaw = yaw;
  game.player.pitch = pitch;
  game.player.updateCamera();
}

export function stageShot(name, game) {
  game.reset();
  game.hud.showStart(false);
  game.hud.showEnd(false);
  game.hud.showPause(false);

  const spawn = game.world.findSpawn();
  const yaw = seawardYaw(game.world, spawn.x, spawn.z);
  const ground = spawn.y - 1;

  if (name === 'start') {
    game.mode = 'start';
    game.hud.showHud(false);
    game.hud.showStart(true);
    game.sky.setTime(0.33);
    game.sea.setLevel(SEA_START);
    clearView(game.world, spawn.x, spawn.z, yaw, 26);
    game.player.spawn({ x: spawn.x, y: ground + 3, z: spawn.z });
    aim(game, yaw, -0.07);
    game.chunks.rebuildAll();
    return;
  }

  if (name === 'play') {
    game.mode = 'play';
    game.hud.showHud(true);
    game.hud.selectSlot(3);
    game.sky.setTime(0.30);

    const tx = Math.floor(spawn.x);
    const tz = Math.floor(spawn.z);
    clearView(game.world, tx, tz, yaw, 22);
    const tower = buildTower(game, tx, tz, 5);
    buildHut(game, tx - 8, tz - 4);

    game.sea.setLevel(Math.max(SEA_START + 4, ground - 3));
    game.player.spawn({ x: tower.x + 0.5, y: tower.top + 0.1, z: tower.z + 0.5 });
    aim(game, yaw, -0.17);
    game.time = 118;
    game.breath = 1;
    game.player.highest = game.player.position.y;
    game.chunks.rebuildAll();
    game.updateTarget();
    return;
  }

  // The drowned screen: the island is mostly gone under a high sea, one tower left standing.
  game.mode = 'over';
  game.hud.showHud(false);
  game.sky.setTime(0.38);
  const tx = Math.floor(spawn.x) + 1;
  const tz = Math.floor(spawn.z) + 1;
  clearView(game.world, tx, tz, yaw, 20);
  const tower = buildTower(game, tx, tz, 7);
  game.sea.setLevel(ground + 1.5);
  game.player.spawn({ x: tower.x + 0.5, y: tower.top + 0.1, z: tower.z + 0.5 });
  aim(game, yaw, -0.14);
  game.player.highest = 27;
  game.time = 226;
  game.score = 253;
  game.chunks.rebuildAll();
  game.hud.fillEnd({ time: 226, height: 27, score: 253 });
  game.hud.showEnd(true);
}
