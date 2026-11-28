// HIGHWATER itself: builds the scene, owns the one loop's worth of state, and ties the world, the
// player, the rising sea, the sky and the HUD together. Mining and placing go through a voxel
// raycast from the eye.
import {
  AIR, BLOCKS, BREATH, HOTBAR, PLAYER, REACH, SEA_START, STEP, VIEW,
  WORLD,
} from './config.js';
import { ChunkRenderer } from './chunk-renderer.js';
import { Hud } from './hud.js';
import { Player } from './player.js';
import { Sea } from './sea.js';
import { Sky } from './sky.js';
import { createAtlas, createSeaTexture } from './textures.js';
import { World } from './world.js';

export const MODE_START = 'start';
export const MODE_PLAY = 'play';
export const MODE_OVER = 'over';
export const MODE_PAUSED = 'paused';

/** Step through the voxels along a ray; the first solid one is the target. */
export function raycastVoxel(world, origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = Math.sign(direction.x) || 0;
  const stepY = Math.sign(direction.y) || 0;
  const stepZ = Math.sign(direction.z) || 0;
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = stepX === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = stepY === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = stepZ === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;

  let normal = { x: 0, y: 0, z: 0 };
  let travelled = 0;
  if (world.solidAt(x, y, z)) return { x, y, z, normal };

  while (travelled <= maxDistance) {
    if (maxX < maxY && maxX < maxZ) {
      x += stepX;
      travelled = maxX;
      maxX += deltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (maxY < maxZ) {
      y += stepY;
      travelled = maxY;
      maxY += deltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      travelled = maxZ;
      maxZ += deltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
    if (x < 0 || x >= WORLD.x || z < 0 || z >= WORLD.z || y < 0 || y >= WORLD.y) return null;
    if (world.solidAt(x, y, z)) return { x, y, z, normal };
  }
  return null;
}

const NONE = { forward: 0, right: 0, jump: false, sprint: false };

export class Game {
  constructor(canvas, seed) {
    this.seed = seed;
    this.canvas = canvas;
    this.mode = MODE_START;
    this.seedValue = seed;
    this.selected = 0;
    this.time = 0;
    this.breath = 1;
    this.score = 0;
    this.target = null;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 420);

    this.atlas = createAtlas();
    this.world = new World(this.seed);
    this.chunks = new ChunkRenderer(this.world, this.scene, this.atlas);
    this.chunks.rebuildAll();

    this.sky = new Sky(this.scene, this.seed);
    this.sea = new Sea(this.scene, createSeaTexture());
    this.player = new Player(this.world, this.camera);
    this.hud = new Hud();

    const highlightGeometry = new THREE.BoxGeometry(1.006, 1.006, 1.006);
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(highlightGeometry),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, fog: false }),
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    this.spawnPlayer();
    this.hud.showHud(false);
    this.hud.showStart(false);
    this.hud.showEnd(false);
    this.hud.selectSlot(0);
    this.resize();
  }

  spawnPlayer() {
    const spawn = this.world.findSpawn();
    this.player.spawn(spawn);
    this.player.yaw = Math.PI * 0.82;
    this.player.pitch = -0.12;
    this.player.updateCamera();
  }

  resize() {
    const width = window.innerWidth || VIEW.width;
    const height = window.innerHeight || VIEW.height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  /** Regenerate the island and reset the run. */
  reset() {
    this.world = new World(this.seed);
    this.chunks.world = this.world;
    this.chunks.rebuildAll();
    this.sea.reset();
    this.sky.setTime(0.235);
    this.spawnPlayer();
    this.time = 0;
    this.breath = 1;
    this.score = 0;
    this.target = null;
    this.highlight.visible = false;
    this.hud.showPause(false);
  }

  begin() {
    this.reset();
    this.mode = MODE_PLAY;
    this.hud.showStart(false);
    this.hud.showEnd(false);
    this.hud.showPause(false);
    this.hud.showHud(true);
    this.hud.selectSlot(this.selected);
  }

  end() {
    if (this.mode === MODE_OVER) return;
    this.mode = MODE_OVER;
    this.score = Math.floor(this.time) + Math.floor(this.player.highest);
    this.hud.showHud(false);
    this.hud.showPause(false);
    this.hud.fillEnd({ time: this.time, height: this.player.highest, score: this.score });
    this.hud.showEnd(true);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  togglePause() {
    if (this.mode === MODE_PLAY) {
      this.mode = MODE_PAUSED;
      this.hud.showPause(true);
    } else if (this.mode === MODE_PAUSED) {
      this.mode = MODE_PLAY;
      this.hud.showPause(false);
    }
  }

  /** Advance one frame. `dt` is in seconds and already clamped by the caller. */
  tick(dt, controls = NONE, actions = null) {
    const playing = this.mode === MODE_PLAY;
    if (playing) {
      this.player.update(dt, controls, this.sea.level);
      this.time += dt;

      const underwater = this.player.isUnderwater(this.sea.level);
      if (underwater) {
        this.breath -= dt / BREATH;
        if (this.breath <= 0) {
          this.breath = 0;
          this.end();
          return;
        }
      } else {
        this.breath = Math.min(1, this.breath + dt * 0.9);
      }

      if (this.player.position.y < -6) this.end();

      if (actions) {
        if (actions.mine) this.mine();
        if (actions.place) this.place();
      }
      this.updateTarget();
    } else {
      this.highlight.visible = false;
    }

    this.sea.update(dt, playing);
    const underwater = this.player.isUnderwater(this.sea.level);
    this.sky.update(dt, underwater);
    this.chunks.update(2);

    if (playing || this.mode === MODE_PAUSED) {
      this.score = Math.floor(this.time) + Math.floor(this.player.highest);
      this.hud.update({
        seaLevel: this.sea.level,
        playerHeight: this.player.position.y,
        time: this.time,
        score: this.score,
        breath: this.breath,
        underwater,
      });
    }
  }

  /** Draw without simulating; used by the screenshot scenes. */
  renderFrame() {
    this.renderer.render(this.scene, this.camera);
  }

  updateTarget() {
    const origin = this.player.eye();
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const hit = raycastVoxel(this.world, origin, direction, REACH);
    this.target = hit;
    if (hit) {
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.highlight.visible = false;
    }
  }

  mine() {
    const hit = this.target;
    if (!hit) return false;
    if (hit.y === 0) return false; // bedrock holds the island together
    return this.world.set(hit.x, hit.y, hit.z, AIR);
  }

  place() {
    const hit = this.target;
    if (!hit) return false;
    const x = hit.x + hit.normal.x;
    const y = hit.y + hit.normal.y;
    const z = hit.z + hit.normal.z;
    if (!this.world.inside(x, y, z)) return false;
    if (this.world.get(x, y, z) !== AIR) return false;
    if (this.player.occupies(x, y, z)) return false;
    if (y <= 0) return false;
    return this.world.set(x, y, z, HOTBAR[this.selected]);
  }

  selectSlot(index) {
    if (index < 0 || index >= HOTBAR.length) return;
    this.selected = index;
    this.hud.selectSlot(index);
  }

  /** The top of the sea, for the HUD and for the shot scenes. */
  get seaLevel() {
    return this.sea.level;
  }

  /** Stats the end screen and the score use. */
  get stats() {
    return {
      time: this.time,
      height: this.player.highest,
      score: Math.floor(this.time) + Math.floor(this.player.highest),
      blocks: BLOCKS.length,
      seaStart: SEA_START,
      step: STEP,
      playerHeight: PLAYER.height,
    };
  }
}
