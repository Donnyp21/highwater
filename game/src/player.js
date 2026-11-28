// The player's body: an axis-aligned box moved and resolved against the voxels, with mouse-look on
// the camera. Walking, sprinting, jumping, swimming and a very short step up onto ledges.
import { PLAYER, WORLD } from './config.js';

const HALF = PLAYER.width / 2;

export class Player {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.08;
    this.onGround = false;
    this.highest = 0;
    this.spawnPoint = new THREE.Vector3();
  }

  spawn(point) {
    this.spawnPoint.set(point.x, point.y, point.z);
    this.position.copy(this.spawnPoint);
    this.velocity.set(0, 0, 0);
    this.highest = this.position.y;
    this.onGround = false;
    this.updateCamera();
  }

  look(dx, dy) {
    this.yaw -= dx * PLAYER.look;
    this.pitch -= dy * PLAYER.look;
    const limit = Math.PI / 2 - 0.02;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch));
  }

  forward(out) {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  right(out) {
    return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
  }

  collidesAt(x, y, z) {
    const minX = Math.floor(x - HALF + 0.001);
    const maxX = Math.floor(x + HALF - 0.001);
    const minY = Math.floor(y + 0.001);
    const maxY = Math.floor(y + PLAYER.height - 0.001);
    const minZ = Math.floor(z - HALF + 0.001);
    const maxZ = Math.floor(z + HALF - 0.001);
    for (let by = minY; by <= maxY; by += 1) {
      for (let bz = minZ; bz <= maxZ; bz += 1) {
        for (let bx = minX; bx <= maxX; bx += 1) {
          if (this.world.solidAt(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** True when the body's eye is under the sea's surface. */
  isUnderwater(seaLevel) {
    return this.position.y + PLAYER.eye < seaLevel;
  }

  /** True when the body's feet are below the surface (in the water). */
  isInWater(seaLevel) {
    return this.position.y < seaLevel - 0.15;
  }

  update(dt, controls, seaLevel) {
    const inWater = this.isInWater(seaLevel);
    const sprinting = controls.sprint && controls.forward > 0;
    const speed = (sprinting ? PLAYER.sprint : PLAYER.walk) * (inWater ? 0.62 : 1);

    const wish = new THREE.Vector3();
    const forward = this.forward(new THREE.Vector3());
    const right = this.right(new THREE.Vector3());
    wish.addScaledVector(forward, controls.forward);
    wish.addScaledVector(right, controls.right);
    if (wish.lengthSq() > 1) wish.normalize();
    wish.multiplyScalar(speed);

    // Accelerate toward the wished velocity; a little air control, less drag than ice.
    const accel = this.onGround ? 14 : 5;
    this.velocity.x += (wish.x - this.velocity.x) * Math.min(1, accel * dt);
    this.velocity.z += (wish.z - this.velocity.z) * Math.min(1, accel * dt);

    if (inWater) {
      this.velocity.y -= PLAYER.gravity * 0.28 * dt;
      this.velocity.y *= 1 - Math.min(1, 2.4 * dt);
      if (controls.jump) this.velocity.y = Math.min(this.velocity.y + 22 * dt, 3.6);
    } else {
      this.velocity.y -= PLAYER.gravity * dt;
      if (controls.jump && this.onGround) {
        this.velocity.y = PLAYER.jump;
        this.onGround = false;
      }
    }
    this.velocity.y = Math.max(this.velocity.y, -38);

    this.moveAxis('x', this.velocity.x * dt);
    this.moveAxis('z', this.velocity.z * dt);
    this.moveAxis('y', this.velocity.y * dt);

    // Step up a single block when walking into it, as a hand-built staircase should feel.
    if (this.onGround && (Math.abs(this.velocity.x) > 0.5 || Math.abs(this.velocity.z) > 0.5)) {
      this.tryStepUp();
    }

    this.position.y = Math.max(-20, this.position.y);
    this.highest = Math.max(this.highest, this.position.y);
    this.updateCamera();
  }

  moveAxis(axis, amount) {
    if (amount === 0) return;
    this.position[axis] += amount;
    if (this.collidesAt(this.position.x, this.position.y, this.position.z)) {
      this.position[axis] -= amount;
      if (axis === 'y') {
        if (this.velocity.y < 0) this.onGround = true;
        this.velocity.y = 0;
      } else {
        this.velocity[axis] = 0;
      }
    } else if (axis === 'y' && amount < 0) {
      this.onGround = this.collidesAt(this.position.x, this.position.y - 0.04, this.position.z);
    } else if (axis === 'y' && amount > 0) {
      this.onGround = false;
    }
  }

  tryStepUp() {
    const probeY = this.position.y + 1.02;
    if (this.collidesAt(this.position.x, probeY, this.position.z)) return;
    const aheadX = this.position.x + Math.sign(this.velocity.x) * (HALF + 0.12);
    const aheadZ = this.position.z + Math.sign(this.velocity.z) * (HALF + 0.12);
    const ahead = this.velocity.x !== 0
      ? this.collidesAt(aheadX, probeY, this.position.z)
      : this.collidesAt(this.position.x, probeY, aheadZ);
    if (!ahead) return;
    this.position.y += 1;
    this.onGround = true;
  }

  updateCamera() {
    this.camera.position.set(this.position.x, this.position.y + PLAYER.eye, this.position.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  /** Where the eyes are, clamped inside the buildable world. */
  eye(out = new THREE.Vector3()) {
    return out.set(this.position.x, this.position.y + PLAYER.eye, this.position.z);
  }

  /** True if placing a block at this cell would trap the player. */
  occupies(x, y, z) {
    return (
      x + 1 > this.position.x - HALF && x < this.position.x + HALF &&
      y + 1 > this.position.y && y < this.position.y + PLAYER.height &&
      z + 1 > this.position.z - HALF && z < this.position.z + HALF
    );
  }

  get height() {
    return this.position.y;
  }

  withinWorld() {
    return this.position.x > 0 && this.position.x < WORLD.x && this.position.z > 0 && this.position.z < WORLD.z;
  }
}
