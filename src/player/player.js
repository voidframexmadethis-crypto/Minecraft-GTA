import * as THREE from 'three';
import { BLOCK } from '../world/blocks.js';

const GRAVITY = 30;
const JUMP_SPEED = 9.4;
const WALK_SPEED = 4.6;
const SPRINT_SPEED = 7.6;

export function buildCharacter(colors = {}) {
  const {
    skin = 0xf0c090,
    shirt = 0x3b6ea5,
    pants = 0x2a2f3a,
    shoes = 0x1a1a1a,
  } = colors;

  const group = new THREE.Group();
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(skin));
  head.position.y = 1.55;
  head.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.28), mat(shirt));
  torso.position.y = 0.95;
  torso.castShadow = true;

  const armGeo = new THREE.BoxGeometry(0.16, 0.62, 0.2);
  const armL = new THREE.Mesh(armGeo, mat(shirt));
  armL.position.set(-0.33, 0.95, 0);
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, mat(shirt));
  armR.position.set(0.33, 0.95, 0);
  armR.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.2, 0.6, 0.22);
  const legL = new THREE.Mesh(legGeo, mat(pants));
  legL.position.set(-0.13, 0.3, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, mat(pants));
  legR.position.set(0.13, 0.3, 0);
  legR.castShadow = true;

  const shoeGeo = new THREE.BoxGeometry(0.22, 0.1, 0.3);
  const shoeL = new THREE.Mesh(shoeGeo, mat(shoes));
  shoeL.position.set(-0.13, 0.05, 0.04);
  const shoeR = new THREE.Mesh(shoeGeo, mat(shoes));
  shoeR.position.set(0.13, 0.05, 0.04);

  group.add(head, torso, armL, armR, legL, legR, shoeL, shoeR);
  group.userData = { head, armL, armR, legL, legR, walkPhase: 0 };
  return group;
}

export class Player {
  constructor(world, scene, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3(80, 5, 80);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.radius = 0.3;
    this.height = 1.8;
    this.eyeHeight = 1.62;
    this.health = 100;
    this.money = 0;
    this.thirdPerson = false;
    this.vehicle = null;
    this.lastDamage = 0;
    this.walkPhase = 0;

    this.mesh = buildCharacter({ shirt: 0xd94f3d, pants: 0x263043, skin: 0xf0c090 });
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  get eyePosition() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
  }

  getLookDirection() {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  collides(x, y, z) {
    return this.world.boxCollides(
      x - this.radius, y + 0.05, z - this.radius,
      x + this.radius, y + this.height, z + this.radius,
    );
  }

  look(dx, dy, sensitivity = 0.0023) {
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    const lim = Math.PI / 2 - 0.02;
    this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
  }

  update(dt, input) {
    if (this.vehicle) {
      this.pos.copy(this.vehicle.pos);
      this.updateCamera();
      return;
    }

    const [dx, dy] = input.takeMouse();
    this.look(dx, dy);

    // keyboard look fallback (arrow keys)
    const keyLook = 2.2 * dt;
    if (input.isDown('ArrowLeft')) this.yaw += keyLook;
    if (input.isDown('ArrowRight')) this.yaw -= keyLook;
    if (input.isDown('ArrowUp')) this.pitch = Math.min(Math.PI / 2 - 0.02, this.pitch + keyLook);
    if (input.isDown('ArrowDown')) this.pitch = Math.max(-Math.PI / 2 + 0.02, this.pitch - keyLook);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    let mx = 0;
    let mz = 0;
    if (input.isDown('KeyW')) mz += 1;
    if (input.isDown('KeyS')) mz -= 1;
    if (input.isDown('KeyD')) mx += 1;
    if (input.isDown('KeyA')) mx -= 1;

    const wish = new THREE.Vector3()
      .addScaledVector(forward, mz)
      .addScaledVector(right, mx);
    if (wish.lengthSq() > 0) wish.normalize();

    const sprinting = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    const targetVX = wish.x * speed;
    const targetVZ = wish.z * speed;

    // snappy ground acceleration, floaty in the air
    const accel = this.onGround ? 16 : 5;
    this.vel.x += (targetVX - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (targetVZ - this.vel.z) * Math.min(1, accel * dt);

    if (this.onGround && input.isDown('Space')) {
      this.vel.y = JUMP_SPEED;
      this.onGround = false;
    }

    this.vel.y -= GRAVITY * dt;
    if (this.vel.y < -55) this.vel.y = -55;

    this.moveWithCollision(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);

    // animation + mesh
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.6 && this.onGround;
    if (moving) {
      this.walkPhase += dt * (sprinting ? 13 : 9);
    } else {
      this.walkPhase *= 0.85;
    }
    const swing = Math.sin(this.walkPhase) * (moving ? 0.65 : 0.05);
    const parts = this.mesh.userData;
    parts.legL.rotation.x = swing;
    parts.legR.rotation.x = -swing;
    parts.armL.rotation.x = -swing * 0.8;
    parts.armR.rotation.x = swing * 0.8;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this.mesh.visible = this.thirdPerson;

    // fell out of the world
    if (this.pos.y < -12) this.respawn();

    this.updateCamera();
  }

  moveWithCollision(dx, dy, dz) {
    const p = this.pos;
    if (dx !== 0) {
      if (!this.collides(p.x + dx, p.y, p.z)) p.x += dx;
      else this.vel.x = 0;
    }
    if (dz !== 0) {
      if (!this.collides(p.x, p.y, p.z + dz)) p.z += dz;
      else this.vel.z = 0;
    }
    if (dy !== 0) {
      if (!this.collides(p.x, p.y + dy, p.z)) {
        p.y += dy;
        this.onGround = false;
      } else {
        if (dy < 0) this.onGround = true;
        this.vel.y = 0;
      }
    } else {
      // keep ground state fresh when standing still
      this.onGround = this.collides(p.x, p.y - 0.06, p.z);
    }
  }

  updateCamera() {
    if (this.vehicle) return;
    const eye = this.eyePosition;
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    if (this.thirdPerson) {
      const dir = this.getLookDirection();
      const dist = 4.4;
      this.camera.position.set(
        eye.x - dir.x * dist,
        eye.y - dir.y * dist + 0.5,
        eye.z - dir.z * dist,
      );
    } else {
      this.camera.position.copy(eye);
    }
  }

  damage(amount, now) {
    this.health = Math.max(0, this.health - amount);
    this.lastDamage = now;
    return this.health <= 0;
  }

  respawn(spawn) {
    if (spawn) this.pos.set(spawn.x, spawn.y, spawn.z);
    else this.pos.set(80, 6, 80);
    this.vel.set(0, 0, 0);
    this.health = 100;
    this.onGround = false;
  }

  /** Nudge the player out of a spot (used when exiting a car). */
  placeAt(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    if (this.collides(this.pos.x, this.pos.y, this.pos.z)) {
      this.pos.y += 1;
    }
  }
}

export { BLOCK };
