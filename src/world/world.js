import * as THREE from 'three';
import { BLOCK, BLOCKS, ATLAS_COLS, ATLAS_ROWS, TILE_PX, createAtlas, tileFor } from './blocks.js';
import { WORLD_SIZE, WORLD_HEIGHT, CHUNK_SIZE } from './worldgen.js';

/* Face table: normal, u tangent, v tangent (u x v = n) */
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], shade: 0.84 },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], shade: 0.84 },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], shade: 1.0 },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], shade: 0.58 },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], shade: 0.92 },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], shade: 0.92 },
];

const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

export class World {
  constructor(scene, worldData) {
    this.scene = scene;
    this.data = worldData.data;
    this.chunksX = WORLD_SIZE / CHUNK_SIZE;
    this.chunksZ = WORLD_SIZE / CHUNK_SIZE;

    const { texture } = createAtlas();
    this.atlas = texture;
    this.material = new THREE.MeshLambertMaterial({ map: texture, vertexColors: true });
    this.waterMaterial = new THREE.MeshLambertMaterial({
      map: texture,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });

    this.chunkMeshes = new Map();
    this.dirty = new Set();
  }

  /* ---------------- block access ---------------- */
  getBlock(x, y, z) {
    if (x < 0 || z < 0 || x >= WORLD_SIZE || z >= WORLD_SIZE) return BLOCK.AIR;
    if (y < 0) return BLOCK.STONE;
    if (y >= WORLD_HEIGHT) return BLOCK.AIR;
    return this.data[(y * WORLD_SIZE + z) * WORLD_SIZE + x];
  }

  isOpaque(x, y, z) {
    const b = this.getBlock(x, y, z);
    return b !== BLOCK.AIR && BLOCKS[b] ? BLOCKS[b].opaque : false;
  }

  /** Solid for player / vehicle collision. World border is a soft invisible wall. */
  isSolid(x, y, z) {
    if (x < 0 || z < 0 || x >= WORLD_SIZE || z >= WORLD_SIZE) return true;
    if (y < 0) return true;
    if (y >= WORLD_HEIGHT) return false;
    const b = this.getBlock(x, y, z);
    return b !== BLOCK.AIR && BLOCKS[b] ? BLOCKS[b].opaque : false;
  }

  boxCollides(minX, minY, minZ, maxX, maxY, maxZ) {
    const x0 = Math.floor(minX);
    const x1 = Math.floor(maxX);
    const y0 = Math.floor(minY);
    const y1 = Math.floor(maxY);
    const z0 = Math.floor(minZ);
    const z1 = Math.floor(maxZ);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          if (this.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  setBlock(x, y, z, id) {
    if (x < 0 || z < 0 || x >= WORLD_SIZE || z >= WORLD_SIZE) return false;
    if (y < 0 || y >= WORLD_HEIGHT) return false;
    this.data[(y * WORLD_SIZE + z) * WORLD_SIZE + x] = id;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    this.markDirty(cx, cz);
    const lx = x % CHUNK_SIZE;
    const lz = z % CHUNK_SIZE;
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);
    return true;
  }

  markDirty(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= this.chunksX || cz >= this.chunksZ) return;
    this.dirty.add(cz * this.chunksX + cx);
  }

  /* ---------------- meshing ---------------- */
  buildChunk(cx, cz) {
    const key = cz * this.chunksX + cx;
    const existing = this.chunkMeshes.get(key);
    if (existing) {
      for (const mesh of existing) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
      }
      this.chunkMeshes.delete(key);
    }

    const solid = this.meshChunk(cx, cz);
    const meshes = [];

    if (solid.positions.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(solid.positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(solid.normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(solid.uvs, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(solid.colors, 3));
      geo.setIndex(solid.indices);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.scene.add(mesh);
      meshes.push(mesh);
    }

    if (solid.waterPositions.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(solid.waterPositions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(solid.waterNormals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(solid.waterUvs, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(solid.waterColors, 3));
      geo.setIndex(solid.waterIndices);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.waterMaterial);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.scene.add(mesh);
      meshes.push(mesh);
    }

    this.chunkMeshes.set(key, meshes);
  }

  meshChunk(cx, cz) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const waterPositions = [];
    const waterNormals = [];
    const waterUvs = [];
    const waterColors = [];
    const waterIndices = [];

    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;
    const x1 = Math.min(x0 + CHUNK_SIZE, WORLD_SIZE);
    const z1 = Math.min(z0 + CHUNK_SIZE, WORLD_SIZE);

    const invCols = 1 / ATLAS_COLS;
    const invRows = 1 / ATLAS_ROWS;

    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        for (let y = 0; y < WORLD_HEIGHT; y++) {
          const b = this.getBlock(x, y, z);
          if (b === BLOCK.AIR) continue;
          const def = BLOCKS[b];
          if (!def) continue;
          const isWater = b === BLOCK.WATER;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const n = face.n;
            const nx = x + n[0];
            const ny = y + n[1];
            const nz = z + n[2];
            const nb = this.getBlock(nx, ny, nz);
            const nbOpaque = nb !== BLOCK.AIR && BLOCKS[nb] ? BLOCKS[nb].opaque : false;

            if (isWater) {
              if (nb === BLOCK.WATER || nbOpaque) continue;
            } else if (nbOpaque) {
              continue;
            }

            const tile = tileFor(def, f);
            const tx = tile % ATLAS_COLS;
            const ty = Math.floor(tile / ATLAS_COLS);
            const u0 = tx * invCols;
            const v0 = 1 - (ty + 1) * invRows;

            const ox = n[0] > 0 ? 1 : 0;
            const oy = n[1] > 0 ? 1 : 0;
            const oz = n[2] > 0 ? 1 : 0;

            const P = isWater ? waterPositions : positions;
            const N = isWater ? waterNormals : normals;
            const U = isWater ? waterUvs : uvs;
            const C = isWater ? waterColors : colors;
            const I = isWater ? waterIndices : indices;

            const base = P.length / 3;
            const aoVals = [];

            for (let ci = 0; ci < 4; ci++) {
              const [cu, cv] = CORNERS[ci];
              const px = x + ox + face.u[0] * cu + face.v[0] * cv;
              const py = y + oy + face.u[1] * cu + face.v[1] * cv;
              const pz = z + oz + face.u[2] * cu + face.v[2] * cv;
              P.push(px, py, pz);
              N.push(n[0], n[1], n[2]);
              U.push(u0 + cu * invCols, v0 + cv * invRows);

              let ao = 1;
              if (!isWater) {
                const du = cu ? 1 : -1;
                const dv = cv ? 1 : -1;
                const sx = nx + face.u[0] * du;
                const sy = ny + face.u[1] * du;
                const sz = nz + face.u[2] * du;
                const s2x = nx + face.v[0] * dv;
                const s2y = ny + face.v[1] * dv;
                const s2z = nz + face.v[2] * dv;
                const cx2 = sx + face.v[0] * dv;
                const cy2 = sy + face.v[1] * dv;
                const cz2 = sz + face.v[2] * dv;
                const a1 = this.isOpaque(sx, sy, sz) ? 1 : 0;
                const a2 = this.isOpaque(s2x, s2y, s2z) ? 1 : 0;
                const a3 = this.isOpaque(cx2, cy2, cz2) ? 1 : 0;
                const occ = a1 && a2 ? 0 : 3 - (a1 + a2 + a3);
                ao = 0.48 + 0.52 * (occ / 3);
              }
              aoVals.push(ao);
              const shade = ao * (isWater ? 1 : face.shade);
              C.push(shade, shade, shade);
            }

            I.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
    }

    return {
      positions, normals, uvs, colors, indices,
      waterPositions, waterNormals, waterUvs, waterColors, waterIndices,
    };
  }

  async buildAll(onProgress) {
    const total = this.chunksX * this.chunksZ;
    let done = 0;
    for (let cz = 0; cz < this.chunksZ; cz++) {
      for (let cx = 0; cx < this.chunksX; cx++) {
        this.buildChunk(cx, cz);
        done++;
        if (onProgress) onProgress(done / total);
        if (done % 5 === 0) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      }
    }
    this.dirty.clear();
  }

  /** Rebuild a small number of dirty chunks per frame. */
  update() {
    if (this.dirty.size === 0) return;
    let budget = 2;
    for (const key of this.dirty) {
      const cx = key % this.chunksX;
      const cz = Math.floor(key / this.chunksX);
      this.dirty.delete(key);
      this.buildChunk(cx, cz);
      if (--budget <= 0) break;
    }
  }

  /* ---------------- voxel raycast (Amanatides & Woo) ---------------- */
  raycast(origin, direction, maxDist = 8) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const dx = direction.x;
    const dy = direction.y;
    const dz = direction.z;

    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    const stepZ = Math.sign(dz);

    const tDeltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
    const tDeltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
    const tDeltaZ = dz === 0 ? Infinity : Math.abs(1 / dz);

    let tMaxX = dx === 0 ? Infinity : ((stepX > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX);
    let tMaxY = dy === 0 ? Infinity : ((stepY > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY);
    let tMaxZ = dz === 0 ? Infinity : ((stepZ > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ);

    let normal = { x: 0, y: 0, z: 0 };
    let t = 0;

    for (let i = 0; i < 256; i++) {
      const b = this.getBlock(x, y, z);
      if (b !== BLOCK.AIR && b !== BLOCK.WATER) {
        return { x, y, z, block: b, nx: normal.x, ny: normal.y, nz: normal.z, distance: t };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        normal = { x: -stepX, y: 0, z: 0 };
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        normal = { x: 0, y: -stepY, z: 0 };
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        normal = { x: 0, y: 0, z: -stepZ };
      }
      if (t > maxDist) break;
    }
    return null;
  }
}

export { TILE_PX };
