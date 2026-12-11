import { actorPoses, positionAt, prisonerAbsent, walkTick } from './animation.js';

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function cover(c, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const w = width / scale, h = height / scale;
  c.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, y, width, height);
}

function paintBoundary(ctx, image, project, column, side) {
  const { width, height } = ctx.canvas;
  const layer = surface(width, height).getContext('2d');
  const top = 135, bottom = 627;
  const north = project(0, 0).y;
  const row = project(0, 1).y - north;
  const start = project(column, (top - north) / row).x + side * 18;
  const end = project(column, (bottom - north) / row).x + side * 18;
  const far = side < 0 ? 0 : width;
  const inner = side < 0 ? Math.max(start, end) : Math.min(start, end);
  layer.save();
  layer.beginPath();
  layer.moveTo(far, top);
  layer.lineTo(start, top);
  layer.lineTo(end, bottom);
  layer.lineTo(far, bottom);
  layer.closePath();
  layer.clip();
  layer.imageSmoothingEnabled = false;
  cover(layer, image, Math.min(far, inner), top, Math.abs(far - inner), bottom - top);
  layer.globalCompositeOperation = 'destination-in';
  const fade = layer.createLinearGradient(0, top, 0, bottom);
  fade.addColorStop(0, '#0000');
  fade.addColorStop(0.22, '#000');
  fade.addColorStop(0.76, '#000');
  fade.addColorStop(1, '#0000');
  layer.fillStyle = fade;
  layer.fillRect(0, top, width, bottom - top);
  layer.restore();
  // Feather the grid-facing edge while keeping every scenic pixel outside the playable grid.
  layer.globalCompositeOperation = 'destination-out';
  const middle = (start + end) / 2;
  const seam = layer.createLinearGradient(middle + side * 65, 0, middle - side * 8, 0);
  seam.addColorStop(0, '#0000');
  seam.addColorStop(1, '#000');
  layer.fillStyle = seam;
  layer.fillRect(0, 0, width, height);
  ctx.drawImage(layer.canvas, 0, 0);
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
  cover(ctx, images.horizon, 0, 0, ctx.canvas.width, north);
  for (let y = north; y < ctx.canvas.height; y++) {
    const row = (y - north) / rowHeight;
    const left = project(-margin, firstRow + row).x;
    const right = project(W + margin, firstRow + row).x;
    ctx.drawImage(atlas, 0, Math.floor(row * tileSize), atlas.width, 1, left, y, right - left, 1);
  }
  paintBoundary(ctx, images.left, project, 0, -1);
  paintBoundary(ctx, images.right, project, W, 1);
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
export function makeGrid(width, height, project, { width: W, height: H }, border) {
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
  if (border) {
    const exit = project(W / 2, -0.73);
    c.fillStyle = '#f1e5c7';
    c.font = '600 13px system-ui, sans-serif';
    c.fillText('북쪽 통로', exit.x, exit.y);
    c.beginPath();
    c.moveTo(exit.x - 5, exit.y + 13);
    c.lineTo(exit.x, exit.y + 8);
    c.lineTo(exit.x + 5, exit.y + 13);
    c.stroke();
    c.fillText('남쪽 집결지', width * 0.65, height * border.assembly_y);
  } else {
    c.font = '11px monospace';
    c.fillText('N O R T H  /  OPPOSING  TERRITORY', width / 2, 59);
    c.fillText('S O U T H  /  ASSEMBLY  POINT', width / 2, 687);
  }
  return layer;
}

function sprite(c, art, role, pose, x, y, scale, returning = false) {
  const { width, height, pivot, walk_frames } = art.frame;
  // Distance drives the gait. The quicker return takes one full cycle per tile.
  const tick = pose.walking ? walkTick(pose.distance, returning, role === 'escort', walk_frames) : 0;
  const frame = (tick % walk_frames + walk_frames) % walk_frames;
  const sheet = art.images[`${role}_${pose.walking ? 'walk' : 'idle'}_${pose.direction}`];
  c.beginPath();
  c.ellipse(x, y + scale, 16 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  c.fillStyle = '#17120e77';
  c.fill();
  c.drawImage(
    sheet, frame * width, 0, width, height,
    x - pivot[0] * scale, y - pivot[1] * scale, width * scale, height * scale,
  );
}

export function drawPixelActors(ctx, art, queueSize, movement, project, height, border, firstField) {
  ctx.imageSmoothingEnabled = false;
  const absent = prisonerAbsent(movement);
  const waiting = Math.min(queueSize - (absent ? 0 : 1), 9);
  const north = { direction: 'north', walking: false };
  const actors = Object.entries(actorPoses(movement)).flatMap(([role, pose]) => {
    if (role === 'prisoner' && (absent || !queueSize)) return [];
    const depth = pose.y + 10 - height;
    const scale = firstField
      ? ((role === 'escort' ? 0.6 : 0.65) + depth * 0.028) * 1.08
      : ((role === 'escort' ? 0.82 : 0.78) + depth * 0.035) * (border ? 0.46 : 0.43);
    return [{ role, pose, scale, ...project(pose.x, pose.y), returning: movement.phase === 'escortReturn' }];
  });
  for (let j = 0; j < waiting; j++) {
    const point = border
      ? project(0.65 + (j % 5) * 0.31, height + 1.56 + Math.floor(j / 5) * 0.83)
      : { x: 160 + j * 31, y: 659 };
    actors.push({ role: 'prisoner', pose: north, scale: firstField ? 0.76 : border ? 0.40 : 0.37, ...point });
  }
  if (!border) actors.push({ role: 'escort', pose: north, x: 675, y: 660, scale: 0.44 });
  for (const actor of actors.sort((a, b) => a.y - b.y))
    sprite(ctx, art, actor.role, actor.pose, actor.x, actor.y, actor.scale, actor.returning);
}

export function drawTitleActors(ctx, art) {
  const pose = { walking: false, direction: 'north' };
  const { width, height } = ctx.canvas;
  sprite(ctx, art, 'prisoner', pose, width * 0.65, height * 0.80, 1.37);
  sprite(ctx, art, 'prisoner', pose, width * 0.69, height * 0.86, 1.48);
  sprite(ctx, art, 'escort', pose, width * 0.75, height * 0.90, 1.51);
}

function strip(ctx, art, name, fraction, point, width, opacity) {
  if (fraction >= 1) return;
  const { frame: [w, h], count } = art.effects[name];
  const scale = width / w;
  const index = Math.floor(fraction * count);
  ctx.globalAlpha = opacity * (1 - fraction * 0.65);
  // The source strips all have six transparent pixels below the ground line.
  ctx.drawImage(art.images[name], w * index, 0, w, h,
    point.x - width / 2, point.y - (h - 6) * scale, width, h * scale);
  ctx.globalAlpha = 1;
}

export function drawPixelEffects(ctx, art, movement, project) {
  if (!movement.route) return;
  if (prisonerAbsent(movement)) {
    const impact = movement.points.at(-1);
    const point = project(impact.x, impact.y);
    strip(ctx, art, 'blast', movement.elapsed / 360, point, 46, 0.48);
    strip(ctx, art, 'smoke', movement.elapsed / 680, point, 54, 0.68);
  }
  const sign = movement.phase === 'escortReturn' ? -1 : 1;
  for (const [role, pose] of Object.entries(actorPoses(movement))) {
    if (!pose.walking) continue;
    const progress = pose.distance * sign * 2;
    const fraction = progress - Math.floor(progress);
    const start = movement.route[movement.leg].start + pose.distance - movement.progress;
    const contact = Math.max(sign * start, sign * pose.distance - fraction / 2);
    const footfall = positionAt(movement, contact * sign);
    const point = project(footfall.x + (role === 'escort' ? 0.45 : 0), footfall.y);
    strip(ctx, art, 'dust', fraction, point, 18, 0.42);
  }
}
