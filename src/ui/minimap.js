import { WORLD_SIZE } from '../world/worldgen.js';

export class Minimap {
  constructor(canvas, mapColors) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    // static top-down city image used as the map base
    this.base = document.createElement('canvas');
    this.base.width = WORLD_SIZE;
    this.base.height = WORLD_SIZE;
    const bctx = this.base.getContext('2d');
    const img = bctx.createImageData(WORLD_SIZE, WORLD_SIZE);
    img.data.set(mapColors);
    bctx.putImageData(img, 0, 0);

    this.viewSize = 90; // blocks visible across the map
    this.size = canvas.width;
  }

  worldToMap(wx, wz, sx, sz) {
    const scale = this.size / this.viewSize;
    return {
      x: (wx - sx) * scale,
      y: (wz - sz) * scale,
    };
  }

  render(playerX, playerZ, playerYaw, blips) {
    const ctx = this.ctx;
    const size = this.size;
    const half = this.viewSize / 2;
    const sx = playerX - half;
    const sz = playerZ - half;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0b0f18';
    ctx.fillRect(0, 0, size, size);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.base, sx, sz, this.viewSize, this.viewSize, 0, 0, size, size);

    // subtle vignette so the map reads like a GTA radar
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.25, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (const blip of blips) {
      const p = this.worldToMap(blip.x, blip.z, sx, sz);
      if (p.x < -8 || p.y < -8 || p.x > size + 8 || p.y > size + 8) continue;
      ctx.beginPath();
      const r = blip.size ?? 3;
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = blip.color;
      ctx.fill();
      if (blip.outline) {
        ctx.strokeStyle = blip.outline;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // player arrow
    const cx = size / 2;
    const cy = size / 2;
    ctx.translate(cx, cy);
    ctx.rotate(-playerYaw);
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.restore();
  }
}
