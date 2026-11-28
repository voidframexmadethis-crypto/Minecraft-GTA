import * as THREE from 'three';
import { GROUND_Y, WORLD_SIZE, CELL, mulberry32 } from '../world/worldgen.js';

const CAR_COLORS = [
  0xd64541, 0x2f6fb5, 0xe8c33a, 0x3ba55d, 0x8e44ad, 0xe67e22,
  0xecf0f1, 0x34495e, 0x1abc9c, 0xc0392b, 0x7f8c8d, 0x2c3e50,
];

export function angleFor(axis, sign) {
  // axis 0 = along X, axis 1 = along Z
  if (axis === 0) return sign > 0 ? -Math.PI / 2 : Math.PI / 2;
  return sign > 0 ? Math.PI : 0;
}

export class Vehicle {
  constructor(scene, opts = {}) {
    const { x = 80, z = 80, axis = 0, sign = 1, color = null, police = false } = opts;

    this.scene = scene;
    this.pos = new THREE.Vector3(x, GROUND_Y + 1, z);
    this.axis = axis;
    this.sign = sign;
    this.angle = angleFor(axis, sign);
    this.speed = police ? 0 : 6 + Math.random() * 5;
    this.baseSpeed = this.speed;
    this.police = police;
    this.occupied = false;
    this.color = color ?? CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0];
    this.turnCooldown = 0;
    this.collisionCooldown = 0;

    this.group = this.buildMesh();
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.angle;
    scene.add(this.group);
  }

  get halfX() {
    return 0.95;
  }

  get halfZ() {
    return 2.1;
  }

  buildMesh() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: this.color });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x14161a });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x9fd0ea });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.2), bodyMat);
    body.position.y = 0.62;
    body.castShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.0), glassMat);
    cabin.position.set(0, 1.18, -0.15);
    cabin.castShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 1.9), bodyMat);
    roof.position.set(0, 1.48, -0.15);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.3, 0.3), darkMat);
    bumperF.position.set(0, 0.45, -2.15);
    const bumperB = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.3, 0.3), darkMat);
    bumperB.position.set(0, 0.45, 2.15);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
    const wheelPositions = [
      [-0.98, 0.42, -1.35],
      [0.98, 0.42, -1.35],
      [-0.98, 0.42, 1.35],
      [0.98, 0.42, 1.35],
    ];
    for (const [wx, wy, wz] of wheelPositions) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      g.add(w);
    }

    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
    const lampL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), lightMat);
    lampL.position.set(-0.6, 0.75, -2.12);
    const lampR = lampL.clone();
    lampR.position.x = 0.6;
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), tailMat);
    tailL.position.set(-0.6, 0.78, 2.12);
    const tailR = tailL.clone();
    tailR.position.x = 0.6;

    g.add(body, cabin, roof, bumperF, bumperB, lampL, lampR, tailL, tailR);

    if (this.police) {
      const barMat = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.4), barMat);
      bar.position.set(0, 1.62, -0.1);
      g.add(bar);
      const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf4f6f8 });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.2, 1.2), stripeMat);
      stripe.position.set(0, 0.7, 0);
      g.add(stripe);
      this.lightBar = bar;
    }

    return g;
  }

  get forward() {
    return { x: -Math.sin(this.angle), z: -Math.cos(this.angle) };
  }

  collidesAt(x, z, world) {
    const c = Math.abs(Math.cos(this.angle));
    const s = Math.abs(Math.sin(this.angle));
    const hx = this.halfX * c + this.halfZ * s;
    const hz = this.halfX * s + this.halfZ * c;
    const y = this.pos.y;
    return world.boxCollides(x - hx, y + 0.15, z - hz, x + hx, y + 1.3, z + hz);
  }

  syncMesh() {
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.angle;
  }

  /** Autonomous traffic driving. */
  updateAI(dt, world) {
    if (this.occupied) return;
    this.turnCooldown -= dt;
    this.collisionCooldown -= dt;

    const f = this.forward;
    const step = this.speed * dt;
    const nx = this.pos.x + f.x * step;
    const nz = this.pos.z + f.z * step;

    if (!this.collidesAt(nx, nz, world)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else {
      // blocked: try a turn instead of grinding into the wall
      this.maybeTurn(true);
      if (this.collidesAt(this.pos.x + f.x * 0.2, this.pos.z + f.z * 0.2, world)) {
        this.speed = 0;
      }
    }

    // wandering onto the world edge
    if (this.pos.x < 4 || this.pos.x > WORLD_SIZE - 4 || this.pos.z < 4 || this.pos.z > WORLD_SIZE - 4) {
      this.maybeTurn(true);
    }

    // occasionally turn at an intersection
    if (this.turnCooldown <= 0 && this.atIntersection() && Math.random() < dt * 1.6) {
      this.maybeTurn(false);
    }

    this.syncMesh();
  }

  atIntersection() {
    const lx = ((this.pos.x % CELL) + CELL) % CELL;
    const lz = ((this.pos.z % CELL) + CELL) % CELL;
    return lx > 1 && lx < 5 && lz > 1 && lz < 5;
  }

  maybeTurn(force) {
    if (this.turnCooldown > 0 && !force) return;
    this.turnCooldown = 1.2;

    const options = [
      { axis: 0, sign: 1 },
      { axis: 0, sign: -1 },
      { axis: 1, sign: 1 },
      { axis: 1, sign: -1 },
    ].filter((o) => !(o.axis === this.axis && o.sign === this.sign));

    const pick = options[(Math.random() * options.length) | 0];
    this.axis = pick.axis;
    this.sign = pick.sign;
    this.angle = angleFor(pick.axis, pick.sign);

    // snap onto the correct lane for the new direction
    const cellX = Math.floor(this.pos.x / CELL) * CELL;
    const cellZ = Math.floor(this.pos.z / CELL) * CELL;
    if (pick.axis === 1) {
      this.pos.x = cellX + (pick.sign > 0 ? 4.2 : 1.6);
    } else {
      this.pos.z = cellZ + (pick.sign > 0 ? 1.6 : 4.2);
    }
    this.syncMesh();
  }

  /** Player-driven physics. */
  updateDriven(dt, input, world) {
    const throttle = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
    const steer = (input.isDown('KeyA') ? 1 : 0) - (input.isDown('KeyD') ? 1 : 0);
    const handbrake = input.isDown('Space');
    const maxSpeed = 27;

    if (throttle > 0) this.speed += 16 * dt;
    else if (throttle < 0) this.speed -= 22 * dt;
    else this.speed *= Math.pow(0.28, dt);

    if (handbrake) this.speed *= Math.pow(0.05, dt);

    this.speed = Math.max(-12, Math.min(maxSpeed, this.speed));

    const grip = Math.min(1, Math.abs(this.speed) / 6);
    const dirSign = this.speed < 0 ? -1 : 1;
    this.angle += steer * 2.0 * dt * grip * dirSign;

    const f = this.forward;
    const nx = this.pos.x + f.x * this.speed * dt;
    const nz = this.pos.z + f.z * this.speed * dt;

    if (!this.collidesAt(nx, nz, world)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else {
      // try a half step so we can slide along walls
      const hx = this.pos.x + f.x * this.speed * dt * 0.4;
      const hz = this.pos.z + f.z * this.speed * dt * 0.4;
      if (!this.collidesAt(hx, hz, world)) {
        this.pos.x = hx;
        this.pos.z = hz;
        this.speed *= 0.6;
      } else {
        this.speed *= -0.22;
      }
    }

    this.syncMesh();
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}

export class PoliceCar extends Vehicle {
  constructor(scene, opts = {}) {
    super(scene, { ...opts, police: true });
    this.baseSpeed = 0;
    this.chaseSpeed = 15;
    this.stuckTimer = 0;
  }

  updateChase(dt, world, targetPos) {
    const dx = targetPos.x - this.pos.x;
    const dz = targetPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 1) {
      const desired = Math.atan2(-dx, -dz);
      let diff = desired - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
    }

    const speed = dist < 8 ? 9 : this.chaseSpeed;
    const f = this.forward;
    const nx = this.pos.x + f.x * speed * dt;
    const nz = this.pos.z + f.z * speed * dt;

    if (!this.collidesAt(nx, nz, world)) {
      this.pos.x = nx;
      this.pos.z = nz;
      this.stuckTimer = Math.max(0, this.stuckTimer - dt);
    } else {
      this.stuckTimer += dt;
      this.angle += 2.2 * dt;
      if (this.stuckTimer > 1.5) {
        // teleport back onto the nearest road when hopelessly stuck
        this.recoverToRoad(world);
        this.stuckTimer = 0;
      }
    }

    if (this.lightBar) {
      this.lightBar.material.color.setHex(Math.sin(performance.now() * 0.012) > 0 ? 0xff2d55 : 0x2d6bff);
    }

    this.syncMesh();
    return dist;
  }

  recoverToRoad(world) {
    const cellX = Math.round(this.pos.x / CELL) * CELL;
    const cellZ = Math.round(this.pos.z / CELL) * CELL;
    const candidates = [
      [cellX + 2.5, cellZ + 2.5],
      [cellX + 2.5, cellZ + 10],
      [cellX + 10, cellZ + 2.5],
    ];
    for (const [x, z] of candidates) {
      if (x < 3 || z < 3 || x > WORLD_SIZE - 3 || z > WORLD_SIZE - 3) continue;
      if (!world.boxCollides(x - 1.2, GROUND_Y + 1, z - 1.2, x + 1.2, GROUND_Y + 2.4, z + 1.2)) {
        this.pos.set(x, GROUND_Y + 1, z);
        return;
      }
    }
  }
}

export class TrafficSystem {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.cars = [];
    this.rnd = mulberry32(9911);
    this.spawnTraffic(16);
  }

  randomRoadSpot() {
    const rnd = this.rnd;
    const cellX = 1 + ((rnd() * 6) | 0);
    const cellZ = 1 + ((rnd() * 6) | 0);
    const axis = rnd() < 0.5 ? 0 : 1;
    const sign = rnd() < 0.5 ? 1 : -1;
    let x;
    let z;
    if (axis === 1) {
      x = cellX * CELL + (sign > 0 ? 4.2 : 1.6);
      z = cellZ * CELL + 10;
    } else {
      x = cellX * CELL + 10;
      z = cellZ * CELL + (sign > 0 ? 1.6 : 4.2);
    }
    return { x, z, axis, sign };
  }

  spawnTraffic(count) {
    for (let i = 0; i < count; i++) {
      const spot = this.randomRoadSpot();
      const car = new Vehicle(this.scene, spot);
      car.pos.y = GROUND_Y + 1;
      if (car.collidesAt(car.pos.x, car.pos.z, this.world)) {
        car.dispose();
        continue;
      }
      this.cars.push(car);
    }
  }

  nearestCar(pos, maxDist = 4.5) {
    let best = null;
    let bestDist = maxDist;
    for (const car of this.cars) {
      const d = Math.hypot(car.pos.x - pos.x, car.pos.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = car;
      }
    }
    return best;
  }

  update(dt) {
    for (const car of this.cars) {
      if (!car.occupied) car.updateAI(dt, this.world);
    }
  }
}
