import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 * Block ids
 * ------------------------------------------------------------------ */
export const BLOCK = {
  AIR: 0,
  STONE: 1,
  DIRT: 2,
  GRASS: 3,
  ROAD: 4,
  ROAD_LINE: 5,
  CROSSWALK: 6,
  SIDEWALK: 7,
  BRICK: 8,
  BRICK_WIN: 9,
  CONCRETE: 10,
  CONCRETE_WIN: 11,
  GLASS: 12,
  ROOF: 13,
  WOOD: 14,
  LEAVES: 15,
  WATER: 16,
  SAND: 17,
  METAL: 18,
  NEON_PINK: 19,
  NEON_CYAN: 20,
  CONCRETE_DARK: 21,
  PLASTER: 22,
};

/* ------------------------------------------------------------------ *
 * Texture atlas tiles (8 x 4 grid of 16px tiles)
 * ------------------------------------------------------------------ */
export const TILE = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  ROAD: 4,
  ROAD_LINE: 5,
  CROSSWALK: 6,
  SIDEWALK: 7,
  BRICK: 8,
  BRICK_WIN: 9,
  CONCRETE: 10,
  CONCRETE_WIN: 11,
  GLASS: 12,
  ROOF: 13,
  WOOD_SIDE: 14,
  WOOD_TOP: 15,
  LEAVES: 16,
  WATER: 17,
  SAND: 18,
  METAL: 19,
  NEON_PINK: 20,
  NEON_CYAN: 21,
  CONCRETE_DARK: 22,
  PLASTER: 23,
};

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 4;
export const TILE_PX = 16;

const def = (tiles, opaque, color) => ({ tiles, opaque, color });

// tiles = [top, side, bottom] or [all]
export const BLOCKS = [
  def([0], false, '#000000'),                                   // AIR
  def([TILE.STONE], true, '#8b8b8b'),                            // STONE
  def([TILE.DIRT], true, '#7a5230'),                             // DIRT
  def([TILE.GRASS_TOP, TILE.GRASS_SIDE, TILE.DIRT], true, '#5aa02c'), // GRASS
  def([TILE.ROAD], true, '#3a3a3f'),                             // ROAD
  def([TILE.ROAD_LINE, TILE.ROAD_LINE, TILE.ROAD], true, '#514a2f'), // ROAD_LINE
  def([TILE.CROSSWALK], true, '#585862'),                         // CROSSWALK
  def([TILE.SIDEWALK], true, '#b9b9b3'),                          // SIDEWALK
  def([TILE.BRICK], true, '#a5453a'),                             // BRICK
  def([TILE.BRICK_WIN, TILE.BRICK_WIN, TILE.BRICK], true, '#8a5058'), // BRICK_WIN
  def([TILE.CONCRETE], true, '#b5b2a8'),                          // CONCRETE
  def([TILE.CONCRETE_WIN, TILE.CONCRETE_WIN, TILE.CONCRETE], true, '#8f9aa8'), // CONCRETE_WIN
  def([TILE.GLASS], true, '#7fb6d6'),                             // GLASS
  def([TILE.ROOF], true, '#4a4a52'),                              // ROOF
  def([TILE.WOOD_TOP, TILE.WOOD_SIDE, TILE.WOOD_TOP], true, '#6b4a2b'), // WOOD
  def([TILE.LEAVES], true, '#3f7a2a'),                            // LEAVES
  def([TILE.WATER], false, '#2f6fb5'),                            // WATER
  def([TILE.SAND], true, '#e0cf94'),                              // SAND
  def([TILE.METAL], true, '#9aa0a8'),                             // METAL
  def([TILE.NEON_PINK], true, '#ff2d95'),                         // NEON_PINK
  def([TILE.NEON_CYAN], true, '#24e0ff'),                         // NEON_CYAN
  def([TILE.CONCRETE_DARK], true, '#6e6a63'),                     // CONCRETE_DARK
  def([TILE.PLASTER], true, '#e6e0d0'),                           // PLASTER
];

export function tileFor(blockDef, faceIndex) {
  const t = blockDef.tiles;
  if (t.length === 1) return t[0];
  if (faceIndex === 2) return t[0]; // +Y top
  if (faceIndex === 3) return t[2]; // -Y bottom
  return t[1];
}

/* ------------------------------------------------------------------ *
 * Procedural texture atlas
 * ------------------------------------------------------------------ */
function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const px = (ctx, x, y, w, h, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};

function speckle(ctx, ox, oy, r, colors, count, size = 1) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(r() * colors.length) | 0];
    const x = ox + ((r() * 16) | 0);
    const y = oy + ((r() * 16) | 0);
    ctx.fillRect(x, y, size, size);
  }
}

function paintTile(ctx, ox, oy, tile) {
  const r = rng(1000 + tile * 7919);

  switch (tile) {
    case TILE.GRASS_TOP: {
      px(ctx, ox, oy, 16, 16, '#5aa02c');
      speckle(ctx, ox, oy, r, ['#4d8c25', '#68b334', '#549627', '#71bd3c'], 46, 1);
      break;
    }
    case TILE.GRASS_SIDE: {
      px(ctx, ox, oy, 16, 16, '#7a5230');
      speckle(ctx, ox, oy, r, ['#6b4626', '#8b613a', '#5f3f22'], 40, 1);
      // green fringe along the top
      for (let x = 0; x < 16; x++) {
        const h = 3 + ((r() * 3) | 0);
        px(ctx, ox + x, oy, 1, h, r() > 0.5 ? '#5aa02c' : '#4d8c25');
      }
      break;
    }
    case TILE.DIRT: {
      px(ctx, ox, oy, 16, 16, '#7a5230');
      speckle(ctx, ox, oy, r, ['#6b4626', '#8b613a', '#5f3f22', '#93684a'], 60, 1);
      break;
    }
    case TILE.STONE: {
      px(ctx, ox, oy, 16, 16, '#8b8b8b');
      speckle(ctx, ox, oy, r, ['#7d7d7d', '#999999', '#767676', '#a2a2a2'], 55, 1);
      px(ctx, ox + 3, oy + 4, 4, 1, '#6f6f6f');
      px(ctx, ox + 9, oy + 11, 5, 1, '#6f6f6f');
      break;
    }
    case TILE.ROAD:
    case TILE.ROAD_LINE: {
      px(ctx, ox, oy, 16, 16, '#38383d');
      speckle(ctx, ox, oy, r, ['#333338', '#3e3e44', '#2f2f34'], 50, 1);
      if (tile === TILE.ROAD_LINE) {
        px(ctx, ox + 6, oy, 4, 16, '#c9b23c');
        px(ctx, ox + 7, oy, 2, 16, '#e8cf4a');
      }
      break;
    }
    case TILE.CROSSWALK: {
      px(ctx, ox, oy, 16, 16, '#38383d');
      speckle(ctx, ox, oy, r, ['#333338', '#3e3e44'], 30, 1);
      for (let y = 0; y < 16; y += 4) px(ctx, ox + 1, oy + y, 14, 2, '#d8d8d2');
      break;
    }
    case TILE.SIDEWALK: {
      px(ctx, ox, oy, 16, 16, '#b9b9b3');
      speckle(ctx, ox, oy, r, ['#b0b0aa', '#c4c4be', '#a8a8a2'], 40, 1);
      px(ctx, ox, oy, 16, 1, '#9d9d97');
      px(ctx, ox, oy, 1, 16, '#9d9d97');
      px(ctx, ox + 8, oy, 1, 8, '#a5a59f');
      px(ctx, ox, oy + 8, 8, 1, '#a5a59f');
      break;
    }
    case TILE.BRICK: {
      px(ctx, ox, oy, 16, 16, '#9c3f37');
      for (let y = 0; y < 16; y += 4) {
        px(ctx, ox, oy + y, 16, 1, '#6e2c26');
        const off = (y / 4) % 2 === 0 ? 0 : 4;
        for (let x = off; x < 16; x += 8) px(ctx, ox + x, oy + y, 1, 4, '#6e2c26');
      }
      speckle(ctx, ox, oy, r, ['#a9483f', '#8f382f', '#b3524a'], 24, 1);
      break;
    }
    case TILE.BRICK_WIN:
    case TILE.CONCRETE_WIN: {
      const wall = tile === TILE.BRICK_WIN ? '#9c3f37' : '#b5b2a8';
      px(ctx, ox, oy, 16, 16, wall);
      speckle(ctx, ox, oy, r, [wall, wall, wall], 10, 1);
      // window pane with frame
      px(ctx, ox + 2, oy + 2, 12, 12, '#33363c');
      px(ctx, ox + 3, oy + 3, 10, 10, '#2c4763');
      px(ctx, ox + 3, oy + 3, 10, 4, '#3d6285');
      px(ctx, ox + 4, oy + 4, 3, 2, '#7aa2c4');
      px(ctx, ox + 8, oy + 3, 1, 10, '#33363c');
      px(ctx, ox + 3, oy + 8, 10, 1, '#33363c');
      break;
    }
    case TILE.CONCRETE: {
      px(ctx, ox, oy, 16, 16, '#b5b2a8');
      speckle(ctx, ox, oy, r, ['#ad a9a0'.replace(' ', ''), '#bdbab0', '#a6a39a', '#c4c1b8'], 48, 1);
      break;
    }
    case TILE.GLASS: {
      px(ctx, ox, oy, 16, 16, '#6ea9cd');
      px(ctx, ox, oy, 16, 2, '#8fc4e2');
      for (let y = 0; y < 16; y += 5) px(ctx, ox, oy + y, 16, 1, '#4d7fa3');
      px(ctx, ox + 2, oy + 3, 1, 9, '#c6e6f7');
      px(ctx, ox + 11, oy + 4, 1, 7, '#c6e6f7');
      px(ctx, ox + 4, oy + 6, 6, 1, '#bfe3f6');
      break;
    }
    case TILE.ROOF: {
      px(ctx, ox, oy, 16, 16, '#4a4a52');
      speckle(ctx, ox, oy, r, ['#44444c', '#525259', '#3d3d44'], 50, 1);
      px(ctx, ox, oy, 16, 1, '#5c5c64');
      px(ctx, ox, oy + 8, 16, 1, '#3a3a41');
      break;
    }
    case TILE.WOOD_SIDE: {
      px(ctx, ox, oy, 16, 16, '#6b4a2b');
      for (let x = 0; x < 16; x += 3) px(ctx, ox + x, oy, 1, 16, '#573a20');
      speckle(ctx, ox, oy, r, ['#7a5633', '#5e4024'], 20, 1);
      break;
    }
    case TILE.WOOD_TOP: {
      px(ctx, ox, oy, 16, 16, '#8a5f36');
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) ctx.strokeRect(ox + 8 - i * 2.5, oy + 8 - i * 2.5, i * 5, i * 5);
      break;
    }
    case TILE.LEAVES: {
      px(ctx, ox, oy, 16, 16, '#3f7a2a');
      speckle(ctx, ox, oy, r, ['#356a22', '#4a8c33', '#2c5a1c', '#529a38'], 90, 1);
      break;
    }
    case TILE.WATER: {
      px(ctx, ox, oy, 16, 16, '#2f6fb5');
      for (let y = 2; y < 16; y += 4) {
        px(ctx, ox, oy + y, 16, 1, '#3d84cf');
        px(ctx, ox + ((r() * 8) | 0), oy + y + 1, 6, 1, '#5aa3e6');
      }
      break;
    }
    case TILE.SAND: {
      px(ctx, ox, oy, 16, 16, '#e0cf94');
      speckle(ctx, ox, oy, r, ['#d6c487', '#e9d9a2', '#cbb87c'], 55, 1);
      break;
    }
    case TILE.METAL: {
      px(ctx, ox, oy, 16, 16, '#9aa0a8');
      px(ctx, ox, oy, 16, 1, '#b3b9c1');
      px(ctx, ox, oy + 15, 16, 1, '#7c828a');
      px(ctx, ox + 2, oy + 2, 2, 2, '#6f757d');
      px(ctx, ox + 12, oy + 2, 2, 2, '#6f757d');
      px(ctx, ox + 2, oy + 12, 2, 2, '#6f757d');
      px(ctx, ox + 12, oy + 12, 2, 2, '#6f757d');
      break;
    }
    case TILE.NEON_PINK: {
      px(ctx, ox, oy, 16, 16, '#ff2d95');
      px(ctx, ox + 2, oy + 2, 12, 12, '#ff8ac4');
      px(ctx, ox + 5, oy + 5, 6, 6, '#ffffff');
      break;
    }
    case TILE.NEON_CYAN: {
      px(ctx, ox, oy, 16, 16, '#24e0ff');
      px(ctx, ox + 2, oy + 2, 12, 12, '#8beeff');
      px(ctx, ox + 5, oy + 5, 6, 6, '#ffffff');
      break;
    }
    case TILE.CONCRETE_DARK: {
      px(ctx, ox, oy, 16, 16, '#6e6a63');
      speckle(ctx, ox, oy, r, ['#66625b', '#78746c', '#5e5a54'], 45, 1);
      break;
    }
    case TILE.PLASTER: {
      px(ctx, ox, oy, 16, 16, '#e6e0d0');
      speckle(ctx, ox, oy, r, ['#ddd7c6', '#efe9da', '#d3cdbc'], 40, 1);
      break;
    }
    default: {
      px(ctx, ox, oy, 16, 16, '#ff00ff');
      break;
    }
  }
}

export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_PX;
  canvas.height = ATLAS_ROWS * TILE_PX;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const tileCount = ATLAS_COLS * ATLAS_ROWS;
  for (let t = 0; t < tileCount; t++) {
    const ox = (t % ATLAS_COLS) * TILE_PX;
    const oy = Math.floor(t / ATLAS_COLS) * TILE_PX;
    paintTile(ctx, ox, oy, t);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return { texture, canvas };
}
