import { W, H } from './maps.js';

const muster = { x: 5.5, y: H + 1.5 };
const tileMs = 1000;

export function startMovement(path, now, speed) {
  if (!path.length) throw new RangeError('A movement needs at least one field tile.');
  const points = [muster];
  const entryX = (path[0] % W) + 0.5;
  // Walk along the assembly area before turning into the selected column.
  const across = entryX - muster.x;
  for (let i = 1; i <= Math.abs(across); i++) {
    points.push({ x: muster.x + i * Math.sign(across), y: muster.y });
  }
  points.push({ x: entryX, y: H + 0.5 });
  for (const i of path) points.push({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 });
  return {
    points,
    phase: 'out',
    lastFrame: now,
    elapsed: 0,
    gait: 0,
    progress: 0,
    speed,
    target: path.at(-1),
  };
}

export function positionAt(movement, progress) {
  if (!movement || progress <= 0) return { x: muster.x, y: muster.y - progress };
  const offset = Math.min(movement.points.length - 1, progress);
  const index = Math.floor(offset);
  const fraction = offset - index;
  const weight = fraction * fraction * (3 - 2 * fraction);
  const from = movement.points[index];
  const to = movement.points[index + 1] ?? from;
  return { x: from.x + (to.x - from.x) * weight, y: from.y + (to.y - from.y) * weight };
}

export function actorPositions(movement) {
  const progress = movement?.progress ?? 0;
  const prisoner = positionAt(movement, progress);
  const escort = positionAt(movement, progress - 0.95);
  escort.x += 0.45;
  return { prisoner, escort };
}

export function prisonerAbsent(movement) {
  return movement?.phase === 'loss' || movement?.phase === 'escortReturn';
}

export function isWalking(movement) {
  return (
    movement?.phase === 'out' || movement?.phase === 'return' || movement?.phase === 'escortReturn'
  );
}

export function advanceMovement(movement, now) {
  // A delayed RAF (including a background tab) cannot skip a tile or its consequence.
  const dt = Math.min(80, Math.max(0, now - movement.lastFrame)) * movement.speed;
  movement.lastFrame = now;
  movement.elapsed += dt;
  if (isWalking(movement)) movement.gait += dt;
  const end = movement.points.length - 1;
  switch (movement.phase) {
    case 'out':
      movement.progress = Math.min(end, movement.elapsed / tileMs);
      if (movement.progress === end) return 'arrived';
      break;
    case 'return':
    case 'escortReturn':
      movement.progress = Math.max(0, end - movement.elapsed / tileMs);
      if (movement.progress === 0) return 'finished';
      break;
    case 'loss':
      if (movement.elapsed >= 2000) {
        movement.phase = 'escortReturn';
        movement.elapsed = 0;
      }
      break;
    case 'win':
      if (movement.elapsed >= 1000) return 'finished';
      break;
  }
}
