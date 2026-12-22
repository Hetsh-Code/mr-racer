import { OPEN_WORLD_ROADS, OPEN_WORLD_LANDMARKS, WORLD_RADIUS } from './openWorld.js';

export function renderTrackPreview(canvas, trackData, compact = false) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const b = trackData.biome;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (b.id === 'coast') { grad.addColorStop(0, '#192948'); grad.addColorStop(1, '#4c2c3f'); }
  else if (b.id === 'alpine') { grad.addColorStop(0, '#18344c'); grad.addColorStop(1, '#123828'); }
  else if (b.id === 'snow') { grad.addColorStop(0, '#1c3a54'); grad.addColorStop(1, '#315472'); }
  else if (b.id === 'desert') { grad.addColorStop(0, '#442415'); grad.addColorStop(1, '#201612'); }
  else if (b.id === 'volcano') { grad.addColorStop(0, '#3a110a'); grad.addColorStop(1, '#150808'); }
  else if (b.id === 'jungle') { grad.addColorStop(0, '#0f3322'); grad.addColorStop(1, '#1b4730'); }
  else if (b.id === 'industrial') { grad.addColorStop(0, '#222a36'); grad.addColorStop(1, '#141a24'); }
  else { grad.addColorStop(0, '#060918'); grad.addColorStop(1, '#131336'); }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (!compact) {
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }

  const { minX, maxX, minZ, maxZ } = trackData.bounds;
  const spanX = Math.max(100, maxX - minX);
  const spanZ = Math.max(100, maxZ - minZ);
  const padX = compact ? 16 : 56;
  const padY = compact ? 14 : 52;
  const scale = Math.min((w - padX) / spanX, (h - padY) / spanZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const toCanvas = (p) => [w * 0.5 + (p.x - cx) * scale, h * 0.5 + (p.z - cz) * scale];

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  trackData.samples.forEach((s, i) => {
    const [px, py] = toCanvas(s.pos);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();

  ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
  ctx.lineWidth = compact ? 7 : 15;
  ctx.stroke();

  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = compact ? 3 : 6.5;
  ctx.stroke();

  ctx.setLineDash(compact ? [3, 3] : [6, 6]);
  ctx.strokeStyle = b.curbA;
  ctx.lineWidth = compact ? 1.2 : 2;
  ctx.stroke();
  ctx.setLineDash([]);

  const [sx, sy] = toCanvas(trackData.samples[0].pos);
  ctx.fillStyle = '#00ff99';
  ctx.beginPath();
  ctx.arc(sx, sy, compact ? 2.5 : 5.5, 0, Math.PI * 2);
  ctx.fill();
}

export function renderOpenWorldPreview(canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, 240);
  g.addColorStop(0, '#0c5f85');
  g.addColorStop(1, '#07243a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const scale = (h - 24) / (WORLD_RADIUS * 2.15);
  const cx = w * 0.5;
  const cy = h * 0.5;

  ctx.fillStyle = '#c8ae7b';
  ctx.beginPath(); ctx.arc(cx, cy, (WORLD_RADIUS + 180) * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2d6d43';
  ctx.beginPath(); ctx.arc(cx, cy, (WORLD_RADIUS - 180) * scale, 0, Math.PI * 2); ctx.fill();

  // Biome patches
  ctx.fillStyle = '#b46f3a';
  ctx.beginPath(); ctx.arc(cx + 2450 * scale, cy - 300 * scale, 1400 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath(); ctx.arc(cx, cy - 2550 * scale, 1300 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#394554';
  ctx.beginPath(); ctx.arc(cx, cy, 740 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a3340';
  ctx.beginPath(); ctx.arc(cx + 2200 * scale, cy + 2200 * scale, 680 * scale, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#eef4ff';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  OPEN_WORLD_ROADS.forEach((poly) => {
    ctx.beginPath();
    poly.forEach(([x, z], i) => {
      const px = cx + x * scale;
      const py = cy + z * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  });

  OPEN_WORLD_LANDMARKS.forEach((lm) => {
    ctx.fillStyle = lm.color;
    ctx.beginPath();
    ctx.arc(cx + lm.x * scale, cy + lm.z * scale, 3.8, 0, Math.PI * 2);
    ctx.fill();
  });
}

export class MinimapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.zoomed = true; // In 100x Open World, default to zoomed local radar
  }

  toggleZoom() {
    this.zoomed = !this.zoomed;
    return this.zoomed;
  }

  render(world, playerState, others = [], nextCheckpointIdx = 0) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (world.type === 'track') {
      this._renderTrack(ctx, w, h, world, playerState, others, nextCheckpointIdx);
    } else {
      this._renderOpenWorld(ctx, w, h, world, playerState, others);
    }
  }

  _renderTrack(ctx, w, h, world, player, others, nextCpIdx) {
    ctx.fillStyle = 'rgba(7, 11, 22, 0.92)';
    ctx.fillRect(0, 0, w, h);

    const { minX, maxX, minZ, maxZ } = world.data.bounds;
    const spanX = Math.max(100, maxX - minX);
    const spanZ = Math.max(100, maxZ - minZ);
    const scale = Math.min((w - 34) / spanX, (h - 38) / spanZ);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const toMap = (x, z) => [w * 0.5 + (x - cx) * scale, h * 0.5 - 4 + (z - cz) * scale];

    ctx.lineJoin = 'round';
    ctx.beginPath();
    world.samples.forEach((s, i) => {
      const [px, py] = toMap(s.pos.x, s.pos.z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 8.5;
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.stroke();

    const sf = world.samples[0];
    const [sx, sy] = toMap(sf.pos.x, sf.pos.z);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();

    const cp = world.checkpoints[nextCpIdx];
    if (cp) {
      const [cpx, cpy] = toMap(cp.pos.x, cp.pos.z);
      ctx.strokeStyle = '#00ff99'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cpx, cpy, 6, 0, Math.PI * 2); ctx.stroke();
    }

    others.forEach((o) => {
      const [ox, oy] = toMap(o.x, o.z);
      ctx.fillStyle = o.isMP ? '#ffb703' : '#ff2d55';
      ctx.beginPath(); ctx.arc(ox, oy, 4.2, 0, Math.PI * 2); ctx.fill();
    });

    const [px, py] = toMap(player.x, player.z);
    this._drawPlayerArrow(ctx, px, py, player.heading);
  }

  _renderOpenWorld(ctx, w, h, world, player, others) {
    ctx.fillStyle = '#072a42';
    ctx.fillRect(0, 0, w, h);

    // Zoomed local radar OR full 8800-unit mega island view
    const scale = this.zoomed ? 0.085 : (w - 18) / (WORLD_RADIUS * 2.1);
    const centerX = this.zoomed ? player.x : 0;
    const centerZ = this.zoomed ? player.z : 0;
    const cx = w * 0.5;
    const cy = h * 0.5 - 2;
    const toMap = (x, z) => [cx + (x - centerX) * scale, cy + (z - centerZ) * scale];

    const [ix, iy] = toMap(0, 0);
    ctx.fillStyle = '#b99f6e';
    ctx.beginPath(); ctx.arc(ix, iy, (WORLD_RADIUS + 180) * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#204d33';
    ctx.beginPath(); ctx.arc(ix, iy, (WORLD_RADIUS - 180) * scale, 0, Math.PI * 2); ctx.fill();

    // Biome patches
    const [dx, dy] = toMap(2450, -300);
    ctx.fillStyle = '#8b5128';
    ctx.beginPath(); ctx.arc(dx, dy, 1400 * scale, 0, Math.PI * 2); ctx.fill();

    const [nx, ny] = toMap(0, -2550);
    ctx.fillStyle = '#9bb8d3';
    ctx.beginPath(); ctx.arc(nx, ny, 1300 * scale, 0, Math.PI * 2); ctx.fill();

    const [px0, py0] = toMap(0, 0);
    ctx.fillStyle = '#2e3a4a';
    ctx.beginPath(); ctx.arc(px0, py0, 740 * scale, 0, Math.PI * 2); ctx.fill();

    const [ax, ay] = toMap(2200, 2200);
    ctx.fillStyle = '#252e3a';
    ctx.beginPath(); ctx.arc(ax, ay, 680 * scale, 0, Math.PI * 2); ctx.fill();

    // Roads
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = this.zoomed ? 3.2 : 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    world.roads.forEach((poly) => {
      ctx.beginPath();
      poly.forEach(([x, z], i) => {
        const [px, py] = toMap(x, z);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });

    // Boost pads
    ctx.fillStyle = '#00e5ff';
    world.boostPads.forEach((b) => {
      const [bx, by] = toMap(b.pos.x, b.pos.z);
      ctx.fillRect(bx - 2, by - 2, 4, 4);
    });

    // Landmarks
    world.landmarks.forEach((lm) => {
      const [lx, ly] = toMap(lm.x, lm.z);
      if (lx < -10 || lx > w + 10 || ly < -10 || ly > h + 10) return;
      ctx.fillStyle = lm.color;
      ctx.beginPath(); ctx.arc(lx, ly, 3.2, 0, Math.PI * 2); ctx.fill();
    });

    // Other cars
    others.forEach((o) => {
      const [ox, oy] = toMap(o.x, o.z);
      ctx.fillStyle = o.isMP ? '#ffb703' : '#ff2d55';
      ctx.beginPath(); ctx.arc(ox, oy, 4, 0, Math.PI * 2); ctx.fill();
    });

    const [plx, ply] = toMap(player.x, player.z);
    this._drawPlayerArrow(ctx, plx, ply, player.heading);
  }

  _drawPlayerArrow(ctx, x, y, heading) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#00e5ff';
    ctx.strokeStyle = '#04101c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
