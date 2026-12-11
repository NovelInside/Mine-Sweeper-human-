import { actorPositions, prisonerAbsent, isWalking } from './animation.js';

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Paint a flat texture atlas, then project its scanlines onto the same north-up plane
// as the grid. Only the cosmetic seed and coordinates are available to this pass.
export function paintPixelGround(ctx, images, random, project, { width: W, height: H }) {
  const tileSize = images.soil.width;
  const margin = Math.ceil(ctx.canvas.width / 90);
  const columns = W + margin * 2;
  const firstRow = H - 10;
  const north = project(0, firstRow).y;
  const rowHeight = project(0, firstRow + 1).y - north;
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
    const left = project(-margin, firstRow + row).x;
    const right = project(W + margin, firstRow + row).x;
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
export function makeGrid(width, height, project, { width: W, height: H }) {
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

function walkFrame(art, movement, escort = false) {
  if (!isWalking(movement)) return null;
  const beat = Math.floor(movement.progress * art.frame.walk_frames);
  return (beat + Number(escort)) % art.frame.walk_frames;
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

export function drawPixelActors(ctx, art, queueSize, movement, project, depthOffset) {
  ctx.imageSmoothingEnabled = false;
  const absent = prisonerAbsent(movement);
  const waiting = Math.min(queueSize - (absent ? 0 : 1), 9);
  for (let j = 0; j < waiting; j++) {
    sprite(ctx, art, 'prisoner', null, 160 + j * 31, 659, 0.72);
  }
  sprite(ctx, art, 'escort', null, 675, 660, 0.82);
  const { prisoner, escort } = actorPositions(movement);
  const p = project(prisoner.x, prisoner.y);
  const e = project(escort.x, escort.y);
  const drawPrisoner = () => {
    if (!absent && queueSize)
      sprite(ctx, art, 'prisoner', walkFrame(art, movement), p.x, p.y, 0.65 + (prisoner.y + depthOffset) * 0.028);
  };
  const drawEscort = () =>
    sprite(ctx, art, 'escort', walkFrame(art, movement, true), e.x, e.y, 0.6 + (escort.y + depthOffset) * 0.028);
  if (e.y < p.y) {
    drawEscort();
    drawPrisoner();
  } else {
    drawPrisoner();
    drawEscort();
  }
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

export function drawPixelCloseup(ctx, art, background, movement) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(background, 0, 0);
  if (!prisonerAbsent(movement))
    sprite(ctx, art, 'prisoner', walkFrame(art, movement), 298, 155, 1.75);
  sprite(ctx, art, 'escort', walkFrame(art, movement, true), 203, 202, 1.8);
}
