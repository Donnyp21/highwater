// The flood. The sea's surface is one large translucent plane that climbs one block at a time; the
// wait between blocks starts at twenty seconds and shrinks, so the climb never stops and speeds up.
import { COLORS, FLOOD_ACCEL, FLOOD_FIRST_WAIT, FLOOD_MIN_WAIT, SEA_START } from './config.js';

export class Sea {
  constructor(scene, rippleTexture) {
    this.scene = scene;
    this.ripple = rippleTexture;
    this.level = SEA_START;
    this.target = SEA_START;
    this.steps = 0;
    this.timer = 0;
    this.riseFlash = 0;

    const geometry = new THREE.PlaneGeometry(520, 520, 1, 1);
    this.material = new THREE.MeshPhongMaterial({
      color: COLORS.sea,
      map: rippleTexture,
      transparent: true,
      opacity: 0.74,
      shininess: 90,
      specular: 0x9fd8ff,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = this.level;
    this.mesh.renderOrder = 3;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.deep = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 520, 1, 1),
      new THREE.MeshBasicMaterial({ color: COLORS.deepSea, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.deep.rotation.x = -Math.PI / 2;
    this.deep.renderOrder = 2;
    this.deep.frustumCulled = false;
    scene.add(this.deep);
  }

  reset() {
    this.level = SEA_START;
    this.target = SEA_START;
    this.steps = 0;
    this.timer = 0;
    this.riseFlash = 0;
    this.mesh.position.y = this.level;
    this.deep.position.y = this.level - 2.4;
  }

  /** Seconds until the next block of sea arrives at the current pace. */
  waitForNext() {
    return Math.max(FLOOD_MIN_WAIT, FLOOD_FIRST_WAIT * FLOOD_ACCEL ** this.steps);
  }

  /**
   * Advance the sea. With `climb` false only the visual surface is smoothed (used by the title
   * screen and the shot scenes), so the flood itself never runs there.
   */
  update(dt, climb = true) {
    if (climb) {
      this.timer += dt;
      const wait = this.waitForNext();
      while (this.timer >= wait) {
        this.timer -= wait;
        this.steps += 1;
        this.target += 1;
        this.riseFlash = 1.6;
      }
    }
    this.level += (this.target - this.level) * Math.min(1, dt * 1.6);
    if (this.target - this.level < 0.002) this.level = this.target;
    this.mesh.position.y = this.level;
    this.deep.position.y = this.level - 2.4;
    this.riseFlash = Math.max(0, this.riseFlash - dt * 0.8);

    this.ripple.offset.x += dt * 0.006;
    this.ripple.offset.y += dt * 0.003;
    const bob = Math.sin(performance.now() * 0.0006) * 0.035;
    this.material.opacity = 0.7 + Math.sin(performance.now() * 0.0009) * 0.04;
    this.mesh.position.y = this.level + bob;
  }

  /** Jump the sea forward without animating, for a staged screenshot. */
  setLevel(level) {
    this.steps = Math.max(0, Math.round(level - SEA_START));
    this.level = level;
    this.target = level;
    this.timer = 0;
    this.mesh.position.y = level;
    this.deep.position.y = level - 2.4;
  }

  /** How far the surface is below a point, in blocks. */
  depthBelow(y) {
    return y - this.level;
  }
}
