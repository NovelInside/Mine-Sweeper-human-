import { W, H } from './maps.js';
import { positionAt } from './animation.js';

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Paint a flat texture atlas, then project its scanlines onto the same north-up plane
// as the grid. Only the cosmetic seed and coordinates are available to this pass.
export function paintPixelGround(ctx, images, random, project) {
  const tileSize = images.soil.width;
  const margin = W / 2;
  const columns = W + margin * 2;
  const north = project(0, 0).y;
  const rowHeight = project(0, 1).y - north;
  const rows = Math.ceil((ctx.canvas.height - north) / rowHeight);
  const atlas = surface(columns * tileSize, rows * tileSize);
  const flat = atlas.getContext('2d');
  flat.fillStyle = flat.createPattern(images.soil, 'repeat');
  flat.fillRect(0, 0, atlas.width, atlas.height);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const cover = 0.5 + 0.24 * (Math.sin(x * 0.72 + y * 0.3) + Math.cos(y * 0.8 - x * 0.23));
      flat.globalAlpha = cover;
      flat.drawImage(images.grass, x * tileSize, y * tileSize);
      const accent = random();
      if (accent < 0.13) {
        flat.globalAlpha = cover > 0.5 ? cover : 0.36;
        flat.drawImage(cover > 0.5 ? images.weeds : images.mud, x * tileSize, y * tileSize);
      }
    }
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(images.horizon, 0, 0, ctx.canvas.width, north);
  for (let y = north; y < ctx.canvas.height; y++) {
    const row = (y - north) / rowHeight;
    const left = project(-margin, row).x;
    const right = project(W + margin, row).x;
    ctx.drawImage(atlas, 0, Math.floor(row * tileSize), atlas.width, 1, left, y, right - left, 1);
  }
  // A low perimeter outside the playable grid frames the southern assembly area.
  for (const start of [58, 734]) {
    for (let i = 0; i < 5; i++) ctx.drawImage(images.sandbags, start + i * 42, 614, 42, 18);
  }
  const shade = ctx.createLinearGradient(0, north, 0, 720);
  shade.addColorStop(0, '#20241945');
  shade.addColorStop(0.65, '#20241900');
  shade.addColorStop(1, '#12181099');
  ctx.fillStyle = shade;
  ctx.fillRect(0, north, ctx.canvas.width, ctx.canvas.height - north);
}

// A separate transparent overlay preserves terrain, selection and hit-test alignment.
export function makeGrid(width, height, project) {
  const layer = surface(width, height);
  const c = layer.getContext('2d');
  c.beginPath();
  function edge(a, b) {
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
  }
  for (let x = 0; x <= W; x++) edge(project(x, 0), project(x, H));
  for (let y = 0; y <= H; y++) edge(project(0, y), project(W, y));
  c.strokeStyle = '#e1d4af88';
  c.lineWidth = 1;
  c.stroke();
  c.font = '10px monospace';
  c.textAlign = 'center';
  c.shadowColor = '#161a12';
  c.shadowBlur = 3;
  c.fillStyle = '#e0dac4';
  for (let x = 0; x < W; x++) {
    const p = project(x + 0.5, 0);
    c.fillText(String.fromCharCode(65 + x), p.x, p.y - 6);
  }
  for (let y = 0; y < H; y++) {
    const p = project(0, y + 0.5);
    c.fillText(String(y + 1).padStart(2, '0'), p.x - 13, p.y + 3);
  }
  c.font = '11px monospace';
  c.fillText('N O R T H  /  OPPOSING  TERRITORY', width / 2, 59);
  c.fillText('S O U T H  /  ASSEMBLY  POINT', width / 2, 687);
  return layer;
}

function walkFrame(art, movement, now, speed) {
  if (movement?.phase !== 'out' && movement?.phase !== 'return') return null;
  const elapsed = Math.max(0, now - movement.start) * speed;
  return Math.floor(elapsed / art.frame.suggested_frame_ms) % art.frame.walk_frames;
}

function sprite(c, art, role, frame, x, y, scale) {
  const { width, height, pivot } = art.frame;
  const sheet = art.images[role + (frame === null ? 'Idle' : 'Walk')];
  c.drawImage(
    sheet,
    (frame ?? 0) * width,
    0,
    width,
    height,
    Math.round(x - pivot[0] * scale),
    Math.round(y - pivot[1] * scale),
    Math.round(width * scale),
    Math.round(height * scale),
  );
}

export function drawPixelActors(ctx, art, queueSize, movement, now, speed, project) {
  ctx.imageSmoothingEnabled = false;
  const deployed = movement && movement.phase !== 'loss' ? 1 : 0;
  for (let j = 0; j < Math.min(queueSize - deployed, 10); j++) {
    sprite(ctx, art, 'prisoner', null, 335 + j * 31, 659, 0.72);
  }
  sprite(ctx, art, 'escort', null, 300, 660, 0.82);
  sprite(ctx, art, 'escort', null, 675, 660, 0.82);
  if (!movement) return;
  const frame = walkFrame(art, movement, now, speed);
  const leader = positionAt(movement, movement.progress);
  const trailing = movement.progress - 0.8;
  const escort = positionAt(movement, trailing);
  if (trailing < 0) escort.y -= trailing;
  const p = project(leader.x, leader.y);
  const e = project(escort.x + 0.15, escort.y);
  if (movement.phase !== 'loss')
    sprite(ctx, art, 'prisoner', frame, p.x, p.y, 0.58 + leader.y * 0.028);
  sprite(ctx, art, 'escort', frame, e.x, e.y, 0.58 + escort.y * 0.028);
}

export function makeCloseupBackground(images) {
  const layer = surface(540, 210);
  const c = layer.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.drawImage(images.horizon, 0, 0, 540, 84);
  c.fillStyle = c.createPattern(images.soil, 'repeat');
  c.fillRect(0, 84, 540, 126);
  return layer;
}

export function drawPixelCloseup(ctx, art, background, movement, now, speed) {
  const frame = walkFrame(art, movement, now, speed);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(background, 0, 0);
  if (movement?.phase !== 'loss') sprite(ctx, art, 'prisoner', frame, 286, 148, 1.45);
  sprite(ctx, art, 'escort', frame, 207, 202, 1.8);
}
