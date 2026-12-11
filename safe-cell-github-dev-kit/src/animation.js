const tileMs = 2500;

export function muster(field) {
  return { x: Math.floor((field.width - 1) / 2) + 0.5, y: field.height + 1.5 };
}

export function restingPose(field) {
  const points = field.trail?.length ? field.trail : [muster(field)];
  return { points, progress: points.length - 1, phase: 'idle' };
}

export function startMovement(field, target, now, speed) {
  const points = [...restingPose(field).points];
  const start = points.length - 1;
  const x = target % field.width + 0.5;
  if (field.position == null) {
    const origin = points[0];
    for (let i = 1; i <= Math.abs(x - origin.x); i++)
      points.push({ x: origin.x + i * Math.sign(x - origin.x), y: origin.y });
    points.push({ x, y: field.height + 0.5 });
  }
  points.push({ x, y: Math.floor(target / field.width) + 0.5 });
  return { points, target, start, phase: 'out', lastFrame: now, elapsed: 0, progress: start, speed };
}

// Keep the last edge for the escort pose. Earlier loops add no distance to its way home.
export function restingTrail(points) {
  const previous = points.at(-2);
  const firstVisit = points.findIndex(p => p.x === previous.x && p.y === previous.y);
  return [...points.slice(0, firstVisit + 1), points.at(-1)];
}

export function positionAt(movement, progress) {
  if (progress <= 0) return { x: movement.points[0].x, y: movement.points[0].y - progress };
  const offset = Math.min(movement.points.length - 1, progress);
  const index = Math.floor(offset);
  const fraction = offset - index;
  const from = movement.points[index];
  const to = movement.points[index + 1] ?? from;
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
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
    movement?.phase === 'out' || movement?.phase === 'escortReturn'
  );
}

export function advanceMovement(movement, now) {
  // A delayed RAF (including a background tab) cannot skip a tile or its consequence.
  const dt = Math.min(80, Math.max(0, now - movement.lastFrame)) * movement.speed;
  movement.lastFrame = now;
  movement.elapsed += dt;
  const end = movement.points.length - 1;
  switch (movement.phase) {
    case 'out':
      movement.progress = Math.min(end, movement.start + movement.elapsed / tileMs);
      if (movement.progress === end) return 'arrived';
      break;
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
