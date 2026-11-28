import { BLOCK, BLOCKS } from './blocks.js';

export const WORLD_SIZE = 160;
export const WORLD_HEIGHT = 48;
export const CHUNK_SIZE = 16;
export const GROUND_Y = 4; // y of the top solid surface block
export const CELL = 20; // city grid cell size
export const ROAD_W = 6; // road width inside a cell
export const SIDEWALK_W = 2;
export const CELLS = WORLD_SIZE / CELL; // 8 x 8 city blocks

export function mulberry32(a) {
  let s = a >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const idx = (x, y, z) => (y * WORLD_SIZE + z) * WORLD_SIZE + x;

export function generateWorld(seed = 20260420) {
  const rnd = mulberry32(seed);
  const data = new Uint8Array(WORLD_SIZE * WORLD_HEIGHT * WORLD_SIZE);

  const inBounds = (x, y, z) =>
    x >= 0 && y >= 0 && z >= 0 && x < WORLD_SIZE && y < WORLD_HEIGHT && z < WORLD_SIZE;

  const set = (x, y, z, b) => {
    if (!inBounds(x, y, z)) return;
    data[idx(x, y, z)] = b;
  };
  const get = (x, y, z) => (inBounds(x, y, z) ? data[idx(x, y, z)] : BLOCK.AIR);

  /* ---------------- ground + street grid ---------------- */
  const lx = (x) => x % CELL;
  const lz = (z) => z % CELL;

  for (let x = 0; x < WORLD_SIZE; x++) {
    for (let z = 0; z < WORLD_SIZE; z++) {
      set(x, 0, z, BLOCK.STONE);
      set(x, 1, z, BLOCK.STONE);
      set(x, 2, z, BLOCK.DIRT);
      set(x, 3, z, BLOCK.DIRT);

      const ax = lx(x);
      const az = lz(z);
      const roadX = ax < ROAD_W; // north-south road band
      const roadZ = az < ROAD_W; // east-west road band
      const walkX = (ax >= 6 && ax < 8) || ax >= 18;
      const walkZ = (az >= 6 && az < 8) || az >= 18;

      let surface;
      if (roadX && roadZ) {
        surface = BLOCK.ROAD;
      } else if (roadX && walkZ) {
        surface = BLOCK.CROSSWALK;
      } else if (roadZ && walkX) {
        surface = BLOCK.CROSSWALK;
      } else if (roadX) {
        surface = ax === 2 || ax === 3 ? BLOCK.ROAD_LINE : BLOCK.ROAD;
      } else if (roadZ) {
        surface = az === 2 || az === 3 ? BLOCK.ROAD_LINE : BLOCK.ROAD;
      } else if (walkX || walkZ) {
        surface = BLOCK.SIDEWALK;
      } else {
        surface = BLOCK.SIDEWALK; // interiors are overwritten below
      }
      set(x, GROUND_Y, z, surface);
    }
  }

  /* ---------------- city blocks ---------------- */
  const distanceFromCenter = (x, z) =>
    Math.hypot(x - WORLD_SIZE / 2, z - WORLD_SIZE / 2);

  for (let cx = 0; cx < CELLS; cx++) {
    for (let cz = 0; cz < CELLS; cz++) {
      const bx = cx * CELL + 8;
      const bz = cz * CELL + 8;
      const d = distanceFromCenter(bx + 5, bz + 5);
      const roll = rnd();

      if (roll < 0.14) {
        buildPark(bx, bz, rnd, set, get, d);
      } else if (roll < 0.21) {
        buildParkingLot(bx, bz, rnd, set);
      } else {
        buildCityBlock(bx, bz, rnd, set, get, d);
      }
      // sidewalk corners decorations
      if (rnd() < 0.45) {
        const px0 = cx * CELL + (rnd() < 0.5 ? 6 : 18);
        const pz0 = cz * CELL + (rnd() < 0.5 ? 6 : 18);
        addLamp(px0, pz0, set);
      }
    }
  }

  /* ---------------- tree scatter in parks ---------------- */
  for (let cx = 0; cx < CELLS; cx++) {
    for (let cz = 0; cz < CELLS; cz++) {
      const bx = cx * CELL + 8;
      const bz = cz * CELL + 8;
      if (get(bx + 5, GROUND_Y, bz + 5) !== BLOCK.GRASS) continue;
      const n = 2 + ((rnd() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const tx = bx + 1 + ((rnd() * 8) | 0);
        const tz = bz + 1 + ((rnd() * 8) | 0);
        if (get(tx, GROUND_Y, tz) !== BLOCK.GRASS) continue;
        if (get(tx, GROUND_Y + 1, tz) !== BLOCK.AIR) continue;
        addTree(tx, GROUND_Y + 1, tz, rnd, set);
      }
    }
  }

  /* ---------------- minimap colours ---------------- */
  const mapColors = new Uint8ClampedArray(WORLD_SIZE * WORLD_SIZE * 4);
  for (let x = 0; x < WORLD_SIZE; x++) {
    for (let z = 0; z < WORLD_SIZE; z++) {
      let top = BLOCK.AIR;
      for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
        const b = get(x, y, z);
        if (b !== BLOCK.AIR) {
          top = b;
          break;
        }
      }
      const hex = BLOCKS[top] ? BLOCKS[top].color : '#000000';
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const o = (z * WORLD_SIZE + x) * 4;
      mapColors[o] = r;
      mapColors[o + 1] = g;
      mapColors[o + 2] = b;
      mapColors[o + 3] = 255;
    }
  }

  /* ---------------- spawn ---------------- */
  const spawn = findSidewalkSpawn(get);
  const cashSpawns = collectCashSpawns(get, rnd);

  return { data, mapColors, spawn, cashSpawns, seed };
}

/* ------------------------------------------------------------------ *
 * helpers
 * ------------------------------------------------------------------ */
function findSidewalkSpawn(get) {
  const mid = WORLD_SIZE / 2;
  for (let r = 0; r < 60; r++) {
    for (let a = 0; a < 40; a++) {
      const ang = (a / 40) * Math.PI * 2;
      const x = Math.round(mid + Math.cos(ang) * r);
      const z = Math.round(mid + Math.sin(ang) * r);
      if (x < 2 || z < 2 || x >= WORLD_SIZE - 2 || z >= WORLD_SIZE - 2) continue;
      if (
        get(x, GROUND_Y, z) === BLOCK.SIDEWALK &&
        get(x, GROUND_Y + 1, z) === BLOCK.AIR &&
        get(x, GROUND_Y + 2, z) === BLOCK.AIR
      ) {
        return { x: x + 0.5, y: GROUND_Y + 1, z: z + 0.5 };
      }
    }
  }
  return { x: mid, y: GROUND_Y + 1, z: mid };
}

function collectCashSpawns(get, rnd) {
  const out = [];
  let guard = 0;
  while (out.length < 26 && guard++ < 4000) {
    const x = 2 + ((rnd() * (WORLD_SIZE - 4)) | 0);
    const z = 2 + ((rnd() * (WORLD_SIZE - 4)) | 0);
    if (get(x, GROUND_Y, z) !== BLOCK.SIDEWALK) continue;
    if (get(x, GROUND_Y + 1, z) !== BLOCK.AIR) continue;
    out.push({ x: x + 0.5, y: GROUND_Y + 1.2, z: z + 0.5 });
  }
  return out;
}

function addLamp(x, z, set) {
  for (let y = GROUND_Y + 1; y <= GROUND_Y + 3; y++) set(x, y, z, BLOCK.WOOD);
  set(x, GROUND_Y + 4, z, BLOCK.NEON_CYAN);
}

function addTree(x, y, z, rnd, set) {
  const h = 3 + ((rnd() * 3) | 0);
  for (let i = 0; i < h; i++) set(x, y + i, z, BLOCK.WOOD);
  const cy = y + h;
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dy = -1; dy <= 2; dy++) {
        const dist = Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * 1.4;
        if (dist > 3.4) continue;
        if (dist > 2.6 && rnd() < 0.45) continue;
        if (dx === 0 && dz === 0 && dy <= 0) continue;
        if (set) set(x + dx, cy + dy, z + dz, BLOCK.LEAVES);
      }
    }
  }
}

function buildPark(bx, bz, rnd, set, get, d) {
  for (let x = bx; x < bx + 10; x++) {
    for (let z = bz; z < bz + 10; z++) set(x, GROUND_Y, z, BLOCK.GRASS);
  }
  // pond in the middle for the odd park
  if (rnd() < 0.4) {
    const cx = bx + 5;
    const cz = bz + 5;
    for (let x = cx - 2; x <= cx + 2; x++) {
      for (let z = cz - 2; z <= cz + 2; z++) {
        if (Math.abs(x - cx) + Math.abs(z - cz) > 3) continue;
        set(x, GROUND_Y, z, BLOCK.WATER);
        set(x, GROUND_Y - 1, z, BLOCK.SAND);
      }
    }
  }
  // a couple of benches
  for (let i = 0; i < 3; i++) {
    const x = bx + 1 + ((rnd() * 8) | 0);
    const z = bz + 1 + ((rnd() * 8) | 0);
    if (get(x, GROUND_Y, z) === BLOCK.GRASS) {
      set(x, GROUND_Y + 1, z, BLOCK.WOOD);
    }
  }
}

function buildParkingLot(bx, bz, rnd, set) {
  for (let x = bx; x < bx + 10; x++) {
    for (let z = bz; z < bz + 10; z++) set(x, GROUND_Y, z, BLOCK.ROAD);
  }
  for (let x = bx + 1; x < bx + 9; x += 3) {
    for (let z = bz + 1; z < bz + 9; z++) set(x, GROUND_Y, z, BLOCK.CROSSWALK);
  }
  if (rnd() < 0.5) {
    for (let y = GROUND_Y + 1; y <= GROUND_Y + 2; y++) set(bx + 9, y, bz + 9, BLOCK.METAL);
  }
}

function buildCityBlock(bx, bz, rnd, set, get, distanceFromCenter) {
  // choose a layout of 1, 2 or 4 lots
  const layouts = [
    [[0, 0, 10, 10]],
    [[0, 0, 5, 10], [5, 0, 5, 10]],
    [[0, 0, 10, 5], [0, 5, 10, 5]],
    [[0, 0, 5, 5], [5, 0, 5, 5], [0, 5, 5, 5], [5, 5, 5, 5]],
  ];
  const layout = layouts[(rnd() * layouts.length) | 0];

  for (const [ox, oz, w, d] of layout) {
    const x0 = bx + ox + 1;
    const z0 = bz + oz + 1;
    const x1 = bx + ox + w - 2;
    const z1 = bz + oz + d - 2;
    if (x1 < x0 || z1 < z0) continue;

    const central = Math.max(0, 1 - distanceFromCenter / 90);
    const base = 5 + ((rnd() * 12) | 0);
    const height = Math.min(30, Math.round(base + central * (10 + rnd() * 18) + rnd() * 6));

    const style = rnd();
    let wall;
    let win;
    if (style < 0.42) {
      wall = BLOCK.BRICK;
      win = BLOCK.BRICK_WIN;
    } else if (style < 0.78) {
      wall = BLOCK.CONCRETE;
      win = BLOCK.CONCRETE_WIN;
    } else {
      wall = BLOCK.CONCRETE_DARK;
      win = BLOCK.GLASS;
    }

    const y0 = GROUND_Y + 1;
    for (let y = y0; y < y0 + height; y++) {
      const floorPos = y - y0;
      const windowRow = floorPos % 3 === 1 && floorPos > 0;
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const onEdge = x === x0 || x === x1 || z === z0 || z === z1;
          if (!onEdge) continue; // hollow interior
          const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
          let b = wall;
          if (windowRow && !corner) b = win;
          set(x, y, z, b);
        }
      }
    }

    // roof slab + parapet
    const roofY = y0 + height;
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const onEdge = x === x0 || x === x1 || z === z0 || z === z1;
        set(x, roofY, z, onEdge && rnd() < 0.6 ? BLOCK.METAL : BLOCK.ROOF);
      }
    }

    // neon sign on taller towers
    if (height > 16 && rnd() < 0.55) {
      const signY = y0 + height - 3;
      const colour = rnd() < 0.5 ? BLOCK.NEON_PINK : BLOCK.NEON_CYAN;
      for (let i = 0; i < 4; i++) {
        set(x0 - 1 >= 0 ? x0 : x1, signY + i, z0, colour);
      }
    }

    // rooftop AC units
    if (height > 8 && rnd() < 0.7) {
      const ax = x0 + 1 + ((rnd() * Math.max(1, x1 - x0 - 1)) | 0);
      const az = z0 + 1 + ((rnd() * Math.max(1, z1 - z0 - 1)) | 0);
      set(ax, roofY + 1, az, BLOCK.METAL);
      set(ax, roofY + 2, az, BLOCK.METAL);
    }
  }
}
