// The sky: a sun that arcs overhead, a daylight colour that fades to a warm dusk and a blue night,
// matching fog, and a slow drift of flat clouds. One instance, updated once per frame.
import { COLORS, VIEW } from './config.js';
import { createRandom } from './random.js';

const DAY_LENGTH = 300; // seconds for a full day; the flood is always faster than this.

export class Sky {
  constructor(scene, seed) {
    this.scene = scene;
    this.time = 0.24;
    this.dayLight = 1;

    this.background = new THREE.Color(COLORS.daySky);
    this.scene.background = this.background;
    this.scene.fog = new THREE.Fog(COLORS.daySky, 55, 165);

    this.hemisphere = new THREE.HemisphereLight(0xd8ecff, 0x3d4d2f, 0.95);
    scene.add(this.hemisphere);

    this.sunLight = new THREE.DirectionalLight(0xfff4dd, 1.35);
    this.sunLight.position.set(60, 100, 40);
    scene.add(this.sunLight);

    this.sun = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 12),
      new THREE.MeshBasicMaterial({ color: COLORS.sun, fog: false }),
    );
    this.sun.position.set(60, 100, 40);
    scene.add(this.sun);

    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xd9e6f7, fog: false }),
    );
    scene.add(this.moon);

    this.clouds = this.buildClouds(seed);
    scene.add(this.clouds.object);
  }

  buildClouds(seed) {
    const rng = createRandom(seed ^ 0x7c1d);
    const count = 30;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.3, fog: false });
    const object = new THREE.InstancedMesh(box, material, count);
    object.frustumCulled = false;
    const puffs = [];
    for (let i = 0; i < count; i += 1) {
      puffs.push({
        x: (rng() - 0.5) * 340,
        y: 54 + rng() * 16,
        z: (rng() - 0.5) * 340,
        w: 7 + rng() * 13,
        h: 0.7 + rng() * 1.1,
        d: 5 + rng() * 9,
        speed: 0.5 + rng() * 0.7,
      });
    }
    return { object, puffs, dummy: new THREE.Object3D() };
  }

  /** Advance the clock and paint the sky, sun and clouds. */
  update(dt, underwater) {
    this.time = (this.time + dt / DAY_LENGTH) % 1;
    const angle = this.time * Math.PI * 2 - Math.PI / 2;
    const elevation = Math.sin(angle);
    this.dayLight = Math.max(0, Math.min(1, elevation * 1.6 + 0.28));

    const skyColor = new THREE.Color(COLORS.nightSky);
    const dusk = new THREE.Color(COLORS.duskSky);
    const day = new THREE.Color(COLORS.daySky);
    const twilight = Math.max(0, 1 - Math.abs(elevation) * 3.2);
    skyColor.lerp(day, Math.max(0, this.dayLight - 0.15) / 0.85);
    skyColor.lerp(dusk, twilight * 0.55);
    this.background.copy(skyColor);

    const radius = 150;
    const sunX = Math.cos(angle) * radius;
    const sunY = Math.sin(angle) * radius;
    this.sun.position.set(sunX, sunY, 55);
    this.moon.position.set(-sunX, -sunY, 55);
    this.sunLight.position.set(sunX * 0.7, Math.max(6, sunY), 55);
    this.sunLight.intensity = 0.15 + this.dayLight * 1.3;
    this.hemisphere.intensity = 0.28 + this.dayLight * 0.75;
    this.sun.visible = elevation > -0.2;
    this.moon.visible = elevation < 0.2;

    const fog = this.scene.fog;
    if (underwater) {
      fog.color.setHex(COLORS.deepSea);
      fog.near = 1;
      fog.far = 22;
    } else {
      fog.color.copy(skyColor);
      fog.near = 45;
      fog.far = 160;
    }

    const { object, puffs, dummy } = this.clouds;
    for (let i = 0; i < puffs.length; i += 1) {
      const puff = puffs[i];
      puff.x += puff.speed * dt;
      if (puff.x > 170) puff.x = -170;
      dummy.position.set(puff.x, puff.y, puff.z);
      dummy.scale.set(puff.w, puff.h, puff.d);
      dummy.rotation.y = 0;
      dummy.updateMatrix();
      object.setMatrixAt(i, dummy.matrix);
    }
    object.instanceMatrix.needsUpdate = true;
    object.material.opacity = 0.16 + this.dayLight * 0.3;
  }

  /** A hand-tuned daylight level for the staged screenshot scenes. */
  setTime(time) {
    this.time = time;
  }
}

export const SKY_SIZE = VIEW;
export { DAY_LENGTH };
