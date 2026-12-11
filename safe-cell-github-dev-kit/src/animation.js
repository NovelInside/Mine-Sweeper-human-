import { W } from './maps.js';
export function positionAt(movement, progress) {
  const points = movement.points;
  const offset = Math.max(0, Math.min(points.length - 1, progress));
  const index = Math.floor(offset);
  const fraction = offset - index;
  const from = points[index];
  const to = points[Math.min(index + 1, points.length - 1)];
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
}

export function startMovement(path, now, speed) {
  const points = [
    { x: (path[0] % W) + 0.5, y: 10.85 },
    ...path.map((i) => ({
      x: (i % W) + 0.5,
      y: Math.floor(i / W) + 0.5,
    })),
  ];
  return { points, phase: 'out', start: now, step: 650 / speed, progress: 0, target: path.at(-1) };
}

export function advanceMovement(movement, now, speed) {
  const steps = movement.points.length - 1;
  const elapsed = now - movement.start;
  switch (movement.phase) {
    case 'out':
      movement.progress = Math.min(steps, elapsed / movement.step);
      if (movement.progress >= steps) return 'arrived';
      break;
    case 'return':
      movement.progress = Math.max(0, steps - elapsed / (movement.step * 0.58));
      if (movement.progress === 0) return 'finished';
      break;
    case 'loss':
      if (elapsed > 1050 / speed) return 'finished';
      break;
    case 'win':
      if (elapsed > 800 / speed) return 'finished';
      break;
  }
}
