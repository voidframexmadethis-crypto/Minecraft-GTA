import * as THREE from 'three';
import { World } from './world/world.js';
import { generateWorld, GROUND_Y, WORLD_SIZE, CELL, CELLS } from './world/worldgen.js';
import { BLOCK, BLOCKS } from './world/blocks.js';
import { Player } from './player/player.js';
import { Input } from './player/input.js';
import { PoliceCar, TrafficSystem } from './entities/vehicles.js';
import { PedestrianSystem } from './entities/pedestrians.js';
import { HUD } from './ui/hud.js';
import { Minimap } from './ui/minimap.js';

const HOTBAR = [
  BLOCK.GRASS,
  BLOCK.SIDEWALK,
  BLOCK.BRICK,
  BLOCK.CONCRETE,
  BLOCK.GLASS,
  BLOCK.ROAD,
  BLOCK.WOOD,
  BLOCK.LEAVES,
  BLOCK.NEON_PINK,
];

const DAY_SECONDS = 12 * 60; // one full in-game day
const START_HOUR = 8.5;

const SKY_KEYS = [
  [0, 0x05080f],
  [4.5, 0x0a1330],
  [6.0, 0xdd8a54],
  [7.5, 0x9ec9ef],
  [12, 0x8fc7f2],
  [17.5, 0x9ec2ea],
  [19.0, 0xe3784a],
  [20.5, 0x131d3a],
  [24, 0x05080f],
];

export class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.hud = new HUD();
    this.input = null;
    this.started = false;
    this.hour = START_HOUR;
    this.wanted = 0;
    this.calmTimer = 0;
    this.wastedTimer = 0;
    this.time = 0;
    this.police = [];
    this.selectedSlot = 0;
    this.ready = false;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ec2ea);
    this.scene.fog = new THREE.Fog(0x9ec2ea, 90, 240);

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.08,
      420,
    );
    this.camera.rotation.order = 'YXZ';

    this.hemi = new THREE.HemisphereLight(0xbcd8ff, 0x4a4030, 0.85);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 220;
    const s = 46;
    this.sun.shadow.camera.left = -s;
    this.sun.shadow.camera.right = s;
    this.sun.shadow.camera.top = s;
    this.sun.shadow.camera.bottom = -s;
    this.sun.shadow.bias = -0.0012;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.clock = new THREE.Clock();
    this._onResize = () => this.onResize();
    window.addEventListener('resize', this._onResize);
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  async boot() {
    this.hud.setStatus('Generating city…');

    const t0 = performance.now();
    const worldData = generateWorld();
    this.worldData = worldData;
    this.spawn = worldData.spawn;

    this.world = new World(this.scene, worldData);
    // buildAll yields to the browser between chunks, so it must be awaited
    // before the game reports itself ready and enables the play button.
    await this.world.buildAll((p) => {
      this.hud.setStatus(`Building city… ${Math.round(p * 100)}%`);
    });
    const genMs = Math.round(performance.now() - t0);

    this.player = new Player(this.world, this.scene, this.camera);
    this.player.pos.set(this.spawn.x, this.spawn.y, this.spawn.z);
    this.player.respawn(this.spawn);

    this.input = new Input(this.canvas);
    this.wireInput();

    this.traffic = new TrafficSystem(this.scene, this.world);
    this.peds = new PedestrianSystem(this.scene, this.world);

    this.createPickups();
    this.createHighlight();

    this.minimap = new Minimap(document.getElementById('minimap'), worldData.mapColors);
    this.hud.buildHotbar(HOTBAR.map((id) => ({ color: BLOCKS[id].color })));
    this.hud.setActiveSlot(0);

    // cinematic look at downtown until the player starts
    this.cinematicAngle = 0;

    this.hud.setStatus('City ready');
    this.hud.enablePlay();
    this.ready = true;
    this.genMs = genMs;

    this.hud.playBtn.addEventListener('click', () => this.start());

    this.clock.start();
    requestAnimationFrame(() => this.loop());
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.hud.show();
    this.hud.setThirdPerson(this.player.thirdPerson);
    this.input.requestLock();
    this.hud.toast('WELCOME TO BLOCK CITY', 2.4);
  }

  wireInput() {
    const input = this.input;
    input.handlers.toggleView = () => {
      if (!this.started) return;
      this.player.thirdPerson = !this.player.thirdPerson;
      this.player.mesh.visible = this.player.thirdPerson && !this.player.vehicle;
      this.hud.setThirdPerson(this.player.thirdPerson);
    };
    input.handlers.interact = () => {
      if (!this.started) return;
      this.toggleVehicle();
    };
    input.handlers.slot = (i) => {
      this.selectedSlot = i;
      this.hud.setActiveSlot(i);
    };
    input.handlers.wheel = (dir) => {
      this.selectedSlot = (this.selectedSlot + dir + HOTBAR.length) % HOTBAR.length;
      this.hud.setActiveSlot(this.selectedSlot);
    };
    input.handlers.break = () => {
      if (!this.started || this.wastedTimer > 0) return;
      this.breakBlock();
    };
    input.handlers.place = () => {
      if (!this.started || this.wastedTimer > 0) return;
      this.placeBlock();
    };
  }

  /* ------------------------------------------------------------------ *
   * block editing
   * ------------------------------------------------------------------ */
  createHighlight() {
    const geo = new THREE.BoxGeometry(1.004, 1.004, 1.004);
    const edges = new THREE.EdgesGeometry(geo);
    this.highlight = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x101010, transparent: true, opacity: 0.75 }),
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);
  }

  currentTarget() {
    const origin = this.player.eyePosition;
    const dir = this.player.getLookDirection();
    return this.world.raycast(origin, dir, 8);
  }

  breakBlock() {
    const hit = this.currentTarget();
    if (!hit) return;
    // keep the ground intact so the city cannot be undermined
    if (hit.y <= 2) {
      this.hud.toast('BEDROCK', 0.8);
      return;
    }
    this.world.setBlock(hit.x, hit.y, hit.z, BLOCK.AIR);
  }

  placeBlock() {
    const hit = this.currentTarget();
    if (!hit) return;
    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    if (px < 0 || pz < 0 || px >= WORLD_SIZE || pz >= WORLD_SIZE) return;
    if (py < 0 || py >= 40) return;
    if (this.world.getBlock(px, py, pz) !== BLOCK.AIR) return;

    // do not entomb the player
    const p = this.player.pos;
    const overlaps =
      px + 1 > p.x - 0.35 && px < p.x + 0.35 &&
      pz + 1 > p.z - 0.35 && pz < p.z + 0.35 &&
      py + 1 > p.y && py < p.y + 1.8;
    if (overlaps) return;

    this.world.setBlock(px, py, pz, HOTBAR[this.selectedSlot]);
  }

  /* ------------------------------------------------------------------ *
   * vehicles
   * ------------------------------------------------------------------ */
  toggleVehicle() {
    if (this.player.vehicle) {
      this.exitVehicle();
      return;
    }
    const target = this.traffic.nearestCar(this.player.pos, 5);
    const cop = target || this.nearestPolice(this.player.pos, 5);
    if (!cop) {
      this.hud.toast('NO VEHICLE NEARBY', 1);
      return;
    }
    this.enterVehicle(cop);
  }

  nearestPolice(pos, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const car of this.police) {
      const d = Math.hypot(car.pos.x - pos.x, car.pos.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = car;
      }
    }
    return best;
  }

  enterVehicle(car) {
    car.occupied = true;
    car.speed = 0;
    this.player.vehicle = car;
    this.player.mesh.visible = false;

    if (car.police) {
      const i = this.police.indexOf(car);
      if (i >= 0) this.police.splice(i, 1);
      this.traffic.cars.push(car);
      this.addWanted(1);
      this.hud.toast('POLICE CRUISER STOLEN', 1.6);
    } else {
      this.hud.toast('VEHICLE STOLEN', 1.2);
    }
  }

  exitVehicle() {
    const car = this.player.vehicle;
    if (!car) return;
    const right = { x: Math.cos(car.angle), z: -Math.sin(car.angle) };
    const x = car.pos.x + right.x * 2.0;
    const z = car.pos.z + right.z * 2.0;
    this.player.placeAt(x, car.pos.y + 0.2, z);
    this.player.vehicle = null;
    car.occupied = false;
    car.speed = Math.max(4, car.baseSpeed);
    this.player.mesh.visible = this.player.thirdPerson;
    this.hud.updateSpeed(0, false);
  }

  /* ------------------------------------------------------------------ *
   * pickups
   * ------------------------------------------------------------------ */
  createPickups() {
    const geo = new THREE.BoxGeometry(0.5, 0.32, 0.5);
    const mat = new THREE.MeshLambertMaterial({
      color: 0xffcf3a,
      emissive: 0x6b4f00,
      emissiveIntensity: 0.9,
    });
    this.pickups = [];
    for (const spot of this.worldData.cashSpawns) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(spot.x, spot.y + 0.4, spot.z);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.pickups.push({
        mesh,
        home: spot,
        active: true,
        timer: 0,
        value: 50 * (1 + ((Math.random() * 9) | 0)) * 2,
      });
    }
  }

  updatePickups(dt) {
    const p = this.player.pos;
    for (const pickup of this.pickups) {
      if (!pickup.active) {
        pickup.timer -= dt;
        if (pickup.timer <= 0) {
          pickup.active = true;
          pickup.mesh.visible = true;
        }
        continue;
      }
      pickup.mesh.rotation.y += dt * 2.2;
      pickup.mesh.position.y = pickup.home.y + 0.4 + Math.sin(this.time * 2.4 + pickup.home.x) * 0.12;

      const d = Math.hypot(pickup.mesh.position.x - p.x, pickup.mesh.position.z - p.z);
      if (d < 1.6 && Math.abs(pickup.mesh.position.y - p.y) < 2.4) {
        pickup.active = false;
        pickup.mesh.visible = false;
        pickup.timer = 45;
        this.player.money += pickup.value;
        this.hud.updateMoney(this.player.money);
        this.hud.toast(`+$${pickup.value}`, 1.1);
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * crime + police
   * ------------------------------------------------------------------ */
  addWanted(n) {
    if (!this.started) return;
    const before = this.wanted;
    this.wanted = Math.min(5, this.wanted + n);
    this.calmTimer = 0;
    if (this.wanted > before) {
      this.hud.updateStars(this.wanted);
      if (this.wanted === 1 && before === 0) this.hud.toast('WANTED', 1.2);
      if (this.wanted >= 3 && before < 3) this.hud.toast('POLICE ALERT', 1.4);
    }
  }

  clearWanted() {
    this.wanted = 0;
    this.calmTimer = 0;
    this.hud.updateStars(0);
    for (const car of this.police) car.dispose();
    this.police.length = 0;
  }

  spawnPolice() {
    if (this.police.length >= Math.min(4, this.wanted)) return;
    const p = this.player.pos;
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 28 + Math.random() * 34;
      const tx = p.x + Math.cos(ang) * dist;
      const tz = p.z + Math.sin(ang) * dist;
      if (tx < 8 || tz < 8 || tx > WORLD_SIZE - 8 || tz > WORLD_SIZE - 8) continue;
      const cellX = Math.max(0, Math.min(CELLS - 1, Math.round(tx / CELL)));
      const cellZ = Math.max(0, Math.min(CELLS - 1, Math.round(tz / CELL)));
      const x = cellX * CELL + 2.5;
      const z = cellZ * CELL + 2.5;
      if (this.world.boxCollides(x - 1.2, GROUND_Y + 1, z - 1.2, x + 1.2, GROUND_Y + 2.4, z + 1.2)) continue;

      const car = new PoliceCar(this.scene, { x, z, axis: 0, sign: 1 });
      car.angle = Math.atan2(-(p.x - x), -(p.z - z));
      car.pos.set(x, GROUND_Y + 1, z);
      car.syncMesh();
      this.police.push(car);
      return;
    }
  }

  updatePolice(dt) {
    if (this.wanted > 0) this.spawnPolice();

    let near = false;
    for (let i = this.police.length - 1; i >= 0; i--) {
      const car = this.police[i];
      if (car.occupied) continue;
      const dist = car.updateChase(dt, this.world, this.player.pos);

      if (dist < 26) near = true;
      if (dist < 15 && this.player.health < 30) {
        // too far gone - the cruiser gives up and disappears
      }

      if (dist > 190) {
        car.dispose();
        this.police.splice(i, 1);
        continue;
      }

      if (dist < 3.6 && this.wastedTimer <= 0) {
        this.hurtPlayer(26 * dt);
      }
    }

    if (this.wanted > 0) {
      if (!near) {
        this.calmTimer += dt;
        if (this.calmTimer > 11) {
          this.calmTimer = 0;
          this.wanted = Math.max(0, this.wanted - 1);
          this.hud.updateStars(this.wanted);
          if (this.wanted === 0) {
            this.hud.toast('YOU LOST THE COPS', 1.6);
            for (const car of this.police) car.dispose();
            this.police.length = 0;
          }
        }
      } else {
        this.calmTimer = 0;
      }
    }
  }

  hurtPlayer(amount) {
    if (this.wastedTimer > 0) return;
    this.player.health = Math.max(0, this.player.health - amount);
    this.player.lastDamage = this.time;
    this.hud.updateHealth(this.player.health);
    this.hud.flashDamage();
    if (this.player.health <= 0) this.wasted();
  }

  wasted() {
    this.wastedTimer = 2.6;
    this.hud.showWasted(true);
    if (this.player.vehicle) this.exitVehicle();
    this.player.money = Math.max(0, this.player.money - 150);
    this.hud.updateMoney(this.player.money);
  }

  respawnPlayer() {
    this.player.respawn(this.spawn);
    this.player.health = 100;
    this.hud.updateHealth(100);
    this.hud.showWasted(false);
    this.clearWanted();
    this.hud.toast('BACK ON THE STREET', 1.6);
  }

  /* ------------------------------------------------------------------ *
   * main loop
   * ------------------------------------------------------------------ */
  loop() {
    requestAnimationFrame(() => this.loop());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.tick(dt);
    this.renderer.render(this.scene, this.camera);
  }

  tick(dt) {
    this.time += dt;

    // day / night
    this.hour += (dt / DAY_SECONDS) * 24;
    if (this.hour >= 24) this.hour -= 24;
    this.updateSky();

    if (!this.started) {
      this.cinematicUpdate(dt);
      this.hud.tick(dt);
      return;
    }

    if (this.wastedTimer > 0) {
      this.wastedTimer -= dt;
      if (this.wastedTimer <= 0) this.respawnPlayer();
      this.hud.tick(dt);
      this.updateEffects(dt);
      return;
    }

    if (this.player.vehicle) {
      this.input.clearMouse();
      this.player.vehicle.updateDriven(dt, this.input, this.world);
      this.player.pos.copy(this.player.vehicle.pos);
      this.updateCarCamera(dt);
      this.hud.updateSpeed(Math.abs(this.player.vehicle.speed) * 3.6, true);

      const car = this.player.vehicle;
      if (Math.abs(car.speed) > 2.2) {
        const hits = this.peds.hitByVehicle(
          { pos: { x: car.pos.x, y: car.pos.y, z: car.pos.z } },
          null,
        );
        if (hits > 0) {
          this.addWanted(1);
          this.hud.toast('HIT AND RUN', 1.2);
        }
        for (const cop of this.police) {
          if (cop.occupied) continue;
          if (Math.hypot(cop.pos.x - car.pos.x, cop.pos.z - car.pos.z) < 3.4) {
            cop.speed = 0;
            car.speed *= 0.4;
            this.addWanted(1);
          }
        }
      }
    } else {
      this.player.update(dt, this.input);
      this.updateHighlight();
      this.checkTrafficHits(dt);
    }

    this.traffic.update(dt);
    this.peds.update(dt);
    this.updatePolice(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);

    this.world.update();
    this.updateSunTarget();
    this.updateHud();

    this.hud.tick(dt);
  }

  updateEffects(dt) {
    // slow health regeneration when out of danger
    if (this.player.health < 100 && this.time - this.player.lastDamage > 6 && this.wastedTimer <= 0) {
      this.player.health = Math.min(100, this.player.health + 4 * dt);
      this.hud.updateHealth(this.player.health);
    }
  }

  updateHud() {
    this.hud.updateHealth(this.player.health);
    this.hud.updateMoney(this.player.money);
    this.hud.updateStars(this.wanted);
    this.hud.updateClock(this.hour);
    if (!this.player.vehicle) this.hud.updateSpeed(0, false);
    this.hud.updateDistrict(this.districtName(this.player.pos.x, this.player.pos.z));

    const blips = [];
    const px = this.player.pos.x;
    const pz = this.player.pos.z;

    for (const car of this.traffic.cars) {
      if (Math.abs(car.pos.x - px) > 60 || Math.abs(car.pos.z - pz) > 60) continue;
      blips.push({ x: car.pos.x, z: car.pos.z, color: '#5fa8e8', size: 2.4 });
    }
    for (const car of this.police) {
      blips.push({ x: car.pos.x, z: car.pos.z, color: '#ff3b30', size: 3.4, outline: '#fff' });
    }
    for (const pickup of this.pickups) {
      if (!pickup.active) continue;
      if (Math.abs(pickup.mesh.position.x - px) > 55 || Math.abs(pickup.mesh.position.z - pz) > 55) continue;
      blips.push({ x: pickup.mesh.position.x, z: pickup.mesh.position.z, color: '#7ef08a', size: 2.6 });
    }

    this.minimap.render(px, pz, this.player.yaw, blips);
  }

  districtName(x, z) {
    const cx = WORLD_SIZE / 2;
    const dx = (x - cx) / cx;
    const dz = (z - cx) / cx;
    const r = Math.hypot(dx, dz);
    if (r < 0.22) return 'DOWNTOWN';
    if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 'EAST BLOCKS' : 'WEST BLOCKS';
    return dz > 0 ? 'SOUTH BLOCKS' : 'NORTH BLOCKS';
  }

  checkTrafficHits(dt) {
    const p = this.player.pos;
    for (const car of this.traffic.cars) {
      if (car.occupied) continue;
      if (Math.abs(car.speed) < 3) continue;
      const d = Math.hypot(car.pos.x - p.x, car.pos.z - p.z);
      if (d < 2.2) {
        this.hurtPlayer(30);
        // knock the player back
        const kx = p.x - car.pos.x;
        const kz = p.z - car.pos.z;
        const len = Math.hypot(kx, kz) || 1;
        this.player.vel.x += (kx / len) * 9;
        this.player.vel.z += (kz / len) * 9;
        this.player.vel.y = 5;
        break;
      }
    }
  }

  updateHighlight() {
    if (this.player.vehicle) {
      this.highlight.visible = false;
      return;
    }
    const hit = this.currentTarget();
    if (hit) {
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.highlight.visible = false;
    }
  }

  updateCarCamera(dt) {
    const car = this.player.vehicle;
    const f = car.forward;
    const targetX = car.pos.x - f.x * 10.5;
    const targetY = car.pos.y + 5.2;
    const targetZ = car.pos.z - f.z * 10.5;

    const lerp = Math.min(1, dt * 6);
    this.camera.position.x += (targetX - this.camera.position.x) * lerp;
    this.camera.position.y += (targetY - this.camera.position.y) * lerp;
    this.camera.position.z += (targetZ - this.camera.position.z) * lerp;
    this.camera.lookAt(car.pos.x + f.x * 4, car.pos.y + 1.1, car.pos.z + f.z * 4);
  }

  updateSky() {
    let a = SKY_KEYS[0];
    let b = SKY_KEYS[SKY_KEYS.length - 1];
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      if (this.hour >= SKY_KEYS[i][0] && this.hour <= SKY_KEYS[i + 1][0]) {
        a = SKY_KEYS[i];
        b = SKY_KEYS[i + 1];
        break;
      }
    }
    const span = b[0] - a[0] || 1;
    const t = Math.max(0, Math.min(1, (this.hour - a[0]) / span));
    const color = new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), t);
    this.scene.background.copy(color);
    this.scene.fog.color.copy(color);

    const ang = ((this.hour - 6) / 24) * Math.PI * 2;
    const elev = Math.sin(ang);
    const daylight = Math.max(0, Math.min(1, elev * 1.6 + 0.15));

    this.hemi.intensity = 0.25 + daylight * 0.7;
    this.sun.intensity = 0.12 + daylight * 1.55;

    const px = this.player ? this.player.pos.x : WORLD_SIZE / 2;
    const pz = this.player ? this.player.pos.z : WORLD_SIZE / 2;
    this.sun.position.set(
      px + Math.cos(ang) * 70,
      30 + elev * 70,
      pz + 45,
    );
    this.sunTarget = { x: px, y: 0, z: pz };
  }

  updateSunTarget() {
    if (!this.sunTarget) return;
    this.sun.target.position.set(this.sunTarget.x, this.sunTarget.y, this.sunTarget.z);
    this.sun.target.updateMatrixWorld();
  }

  cinematicUpdate(dt) {
    this.cinematicAngle += dt * 0.07;
    const cx = WORLD_SIZE / 2;
    this.camera.position.set(
      cx + Math.cos(this.cinematicAngle) * 92,
      58,
      cx + Math.sin(this.cinematicAngle) * 92,
    );
    this.camera.lookAt(cx, 14, cx);
    this.updateSunTarget();
  }
}
