// Owns one merged mesh per chunk (plus one for its glass) and rebuilds only the chunks marked dirty,
// at most a couple per frame so an edit never stalls the game.
import { CHUNK } from './config.js';
import { buildChunk } from './mesher.js';

export class ChunkRenderer {
  constructor(world, scene, atlas) {
    this.world = world;
    this.scene = scene;
    this.atlas = atlas;
    this.meshes = new Map();
    this.materials = {
      opaque: new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true }),
      glass: new THREE.MeshLambertMaterial({
        map: atlas.texture,
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    };
  }

  /** Rebuild up to `budget` dirty chunks; returns how many were rebuilt. */
  update(budget = 2) {
    let built = 0;
    for (const key of this.world.dirty) {
      if (built >= budget) break;
      this.rebuild(key);
      this.world.dirty.delete(key);
      built += 1;
    }
    return built;
  }

  rebuildAll() {
    this.world.markAllDirty();
    while (this.world.dirty.size > 0) {
      for (const key of this.world.dirty) this.rebuild(key);
      this.world.dirty.clear();
    }
  }

  rebuild(key) {
    const [cx, cz] = key.split(',').map(Number);
    const existing = this.meshes.get(key);
    if (existing) {
      for (const mesh of existing) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
      }
    }

    const parts = buildChunk(this.world, cx, cz);
    const meshes = [];
    if (parts.opaque) {
      const mesh = new THREE.Mesh(parts.opaque, this.materials.opaque);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.scene.add(mesh);
      meshes.push(mesh);
    }
    if (parts.glass) {
      const mesh = new THREE.Mesh(parts.glass, this.materials.glass);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.scene.add(mesh);
      meshes.push(mesh);
    }
    this.meshes.set(key, meshes);
    return meshes;
  }

  /** How many chunk quads exist in total, for the HUD's performance line. */
  countMeshes() {
    return this.meshes.size;
  }
}

export { CHUNK };
