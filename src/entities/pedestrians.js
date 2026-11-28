import * as THREE from 'three';
import { buildCharacter } from '../player/player.js';
import { GROUND_Y, WORLD_SIZE, mulberry32 } from '../world/worldgen.js';
import { BLOCK } from '../world/blocks.js';

const SHIRTS = [0xd94f3d, 0x3b6ea5, 0x2fa36b, 0xe0a730, 0x8e5bbd, 0x2c3e50, 0xe07a2b, 0xc0392b];
const SKINS = [0xf0c090, 0xd9a066, 0xa9713f, 0x8d5524, 0x6b4226];
const PANTS = [0x263043, 0x3f3f46, 0x54432f, 0x1f2937];

class Pedestrian {
  constructor(scene, world, rnd, x, z) {
    this.scene = scene;
    this.world = world;
    this.rnd = rnd;
    this.pos = new THREE.Vector3(x, GROUND_Y + 1, z);
    this.angle = rnd() * Math.PI * 2;
    this.speed = 1.1 + rnd() * 0.9;
    this.dead = false;
    this.deadTimer = 0;
    this.walkPhase = rnd() * 6;

    this.mesh = buildCharacter({
      shirt: SHIRTS[(rnd() * SHIRTS.length) | 0],
      skin: SKINS[(rnd() * SKINS.length) | 0],
      pants: PANTS[(rnd() * PANTS.length) | 0],
    });
    this.mesh.scale.setScalar(0.92);
    this.mesh.position.copy(this.pos);
    scene.add(this.mesh);
  }

  isSolidAt(x, z) {
    return this.world.boxCollides(
      x - 0.3, this.pos.y + 0.1, z - 0.3,
      x + 0.3, this.pos.y + 1.6, z + 0.3,
    );
  }

  update(dt) {
    if (this.dead) {
      this.deadTimer -= dt;
      if (this.deadTimer <= 0) this.revive();
      return;
    }

    // wander, turning away from walls
    if (this.rnd() < dt * 0.7) {
      this.angle += (this.rnd() - 0.5) * 1.8;
    }

    const step = this.speed * dt;
    const nx = this.pos.x - Math.sin(this.angle) * step;
    const nz = this.pos.z - Math.cos(this.angle) * step;

    if (!this.isSolidAt(nx, nz)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else {
      this.angle += Math.PI * (0.5 + this.rnd() * 0.6);
    }

    if (this.pos.x < 2 || this.pos.x > WORLD_SIZE - 2 || this.pos.z < 2 || this.pos.z > WORLD_SIZE - 2) {
      this.angle += Math.PI;
    }

    this.walkPhase += dt * 7;
    const swing = Math.sin(this.walkPhase) * 0.55;
    const parts = this.mesh.userData;
    parts.legL.rotation.x = swing;
    parts.legR.rotation.x = -swing;
    parts.armL.rotation.x = -swing * 0.7;
    parts.armR.rotation.x = swing * 0.7;

    // stay on top of the pavement when standing over a block
    const groundY = this.groundHeightAt(this.pos.x, this.pos.z);
    this.pos.y += (groundY - this.pos.y) * Math.min(1, dt * 10);

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.angle;
  }

  groundHeightAt(x, z) {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    for (let y = GROUND_Y + 2; y >= GROUND_Y - 1; y--) {
      if (this.world.isSolid(bx, y, bz)) return y + 1;
    }
    return GROUND_Y + 1;
  }

  kill() {
    if (this.dead) return;
    this.dead = true;
    this.deadTimer = 6;
    this.mesh.rotation.z = Math.PI / 2;
    this.mesh.position.y = this.pos.y + 0.1;
  }

  revive() {
    this.dead = false;
    this.deadTimer = 0;
    this.mesh.rotation.z = 0;
    this.mesh.position.copy(this.pos);
  }

  relocate(spawnPos) {
    this.pos.set(spawnPos.x, spawnPos.y, spawnPos.z);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(0, this.angle, 0);
  }
}

export class PedestrianSystem {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.rnd = mulberry32(4242);
    this.peds = [];
    this.spawn(26);
  }

  findStandSpot() {
    for (let i = 0; i < 200; i++) {
      const x = 4 + this.rnd() * (WORLD_SIZE - 8);
      const z = 4 + this.rnd() * (WORLD_SIZE - 8);
      const bx = Math.floor(x);
      const bz = Math.floor(z);
      const b = this.world.getBlock(bx, GROUND_Y, bz);
      if (b === BLOCK.SIDEWALK || b === BLOCK.GRASS || b === BLOCK.CROSSWALK) {
        if (!this.world.isSolid(bx, GROUND_Y + 1, bz) && !this.world.isSolid(bx, GROUND_Y + 2, bz)) {
          return { x: bx + 0.5, y: GROUND_Y + 1, z: bz + 0.5 };
        }
      }
    }
    return { x: 80.5, y: GROUND_Y + 1, z: 80.5 };
  }

  spawn(count) {
    for (let i = 0; i < count; i++) {
      const spot = this.findStandSpot();
      this.peds.push(new Pedestrian(this.scene, this.world, this.rnd, spot.x, spot.z));
    }
  }

  update(dt) {
    for (const ped of this.peds) ped.update(dt);
  }

  /** Kill peds hit by a moving vehicle; returns number of hits. */
  hitByVehicle(vehicle, onHit) {
    let hits = 0;
    for (const ped of this.peds) {
      if (ped.dead) continue;
      const dx = ped.pos.x - vehicle.pos.x;
      const dz = ped.pos.z - vehicle.pos.z;
      if (Math.hypot(dx, dz) < 2.6) {
        ped.kill();
        hits++;
        if (onHit) onHit(ped);
      }
    }
    return hits;
  }
}
