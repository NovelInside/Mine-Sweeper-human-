const tileMs = 2500;
const returnTileMs = 650;
const lossHoldMs = 700;
const hesitationMs = 650;
const turnMs = 200;
const escortLag = 0.95;
const compass = ['north', 'east', 'south', 'west'];

export function muster(field) {
  return { x: Math.floor((field.width - 1) / 2) + 0.5, y: field.height + 1.5 };
}

export function restingPose(field) {
  const points = field.trail?.length ? field.trail : [muster(field)];
  return { points, progress: points.length - 1, phase: 'idle', escortFacing: field.escortFacing };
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
  const movement = { points, target, start, escortFacing: field.escortFacing, phase: 'out', lastFrame: now, elapsed: 0, progress: start, speed };
  beginRoute(movement, points.length - 1, false);
  return movement;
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
  const prisoner = positionAt(movement, movement.progress);
  const escort = positionAt(movement, movement.progress - escortLag);
  escort.x += 0.45;
  return { prisoner, escort };
}

function facing(points, progress) {
  const i = Math.floor(progress);
  if (i < 0 || points.length === 1) return 'north';
  const from = points[Math.min(i, points.length - 2)];
  const to = points[Math.min(i + 1, points.length - 1)];
  if (to.x !== from.x) return to.x > from.x ? 'east' : 'west';
  return to.y > from.y ? 'south' : 'north';
}

function routeDirections(points, sample, returning) {
  const prisoner = facing(points, sample);
  const escort = facing(points, sample - escortLag);
  return { prisoner, escort: returning ? compass[(compass.indexOf(escort) + 2) % 4] : escort };
}

function turnFacing(from, to, fraction) {
  const first = compass.indexOf(from), last = compass.indexOf(to);
  const clockwise = (last - first + 4) % 4;
  const steps = clockwise === 3 ? -1 : clockwise;
  return compass[(first + Math.round(Math.abs(steps) * fraction) * Math.sign(steps) + 4) % 4];
}

function restingDirections(movement) {
  const directions = routeDirections(movement.points, movement.progress - 0.001, false);
  if (movement.progress === 0 && movement.escortFacing) directions.escort = movement.escortFacing;
  return directions;
}

function beginRoute(movement, destination, returning) {
  const { points, progress, speed } = movement;
  const directions = movement.route?.at(-1).directions ?? restingDirections(movement);
  const corners = [];
  for (let i = Math.floor(progress < destination ? progress : destination); i < points.length; i++) {
    if (!returning) corners.push(i);
    corners.push(i + escortLag);
  }
  const step = returning ? -1 : 1;
  const stops = corners.filter(n => (n - progress) * step > 0 && (destination - n) * step > 0)
    .sort((a, b) => (a - b) * step);
  const route = [];
  let start = progress, previous = directions;
  for (const end of [...stops, destination]) {
    const next = routeDirections(points, (start + end) / 2, returning);
    if ((!returning && previous.prisoner !== next.prisoner) || previous.escort !== next.escort) {
      route.push({ start, end: start, duration: turnMs, from: previous, directions: next });
    }
    // coalesce straight legs so that the gait does not reset at intermediate waypoints
    const prior = route.at(-1);
    const duration = Math.abs(end - start) * (returning ? returnTileMs : tileMs / speed);
    if (prior && !prior.from && prior.directions.prisoner === next.prisoner &&
        prior.directions.escort === next.escort) {
      prior.end = end;
      prior.duration += duration;
    } else route.push({ start, end, duration, directions: next });
    start = end;
    previous = next;
  }
  movement.route = route;
  movement.leg = 0;
  movement.legElapsed = 0;
}

export function actorPoses(movement) {
  const positions = actorPositions(movement);
  const leg = movement.phase === 'hesitation' ? null : movement.route?.[movement.leg];
  const directions = leg?.directions ?? restingDirections(movement);
  const moving = isWalking(movement) && !leg?.from;
  return Object.fromEntries(['prisoner', 'escort'].map(role => [role, {
    ...positions[role],
    direction: leg?.from && isWalking(movement)
      ? turnFacing(leg.from[role], directions[role], movement.legElapsed / leg.duration)
      : directions[role],
    walking: moving && (role === 'escort' || movement.phase === 'out'),
    distance: role === 'escort' ? movement.progress - escortLag : movement.progress,
  }]));
}

export function walkTick(distance, returning = false, escort = false, frames = 6) {
  const gait = returning ? -distance : distance * 2;
  return Math.floor(gait * frames + Number(escort));
}

export function prisonerAbsent(movement) {
  return movement?.phase === 'loss' || movement?.phase === 'escortReturn';
}

export function isWalking(movement) {
  return movement?.phase === 'out' || movement?.phase === 'escortReturn';
}

function advanceRoute(movement, dt) {
  let leg = movement.route[movement.leg];
  movement.legElapsed += dt;
  while (movement.legElapsed + 1e-8 >= leg.duration) {
    movement.progress = leg.end;
    if (movement.leg === movement.route.length - 1) return true;
    movement.legElapsed = Math.max(0, movement.legElapsed - leg.duration);
    leg = movement.route[++movement.leg];
  }
  movement.progress = leg.start + (leg.end - leg.start) * movement.legElapsed / leg.duration;
  return false;
}

export function advanceMovement(movement, now) {
  // A suspended tab cannot jump across multiple cells.
  const dt = Math.min(80, Math.max(0, now - movement.lastFrame));
  movement.lastFrame = now;
  movement.elapsed += dt;
  switch (movement.phase) {
    case 'hesitation':
      if (movement.elapsed >= hesitationMs) {
        movement.phase = 'out';
        advanceRoute(movement, movement.elapsed - hesitationMs);
        movement.elapsed = 0;
        return 'started';
      }
      break;
    case 'out':
      if (advanceRoute(movement, dt)) return 'arrived';
      break;
    case 'escortReturn':
      if (advanceRoute(movement, dt)) return 'finished';
      break;
    case 'loss':
      if (movement.elapsed >= lossHoldMs) {
        movement.phase = 'escortReturn';
        beginRoute(movement, 0, true);
        if (advanceRoute(movement, movement.elapsed - lossHoldMs)) return 'finished';
      }
      break;
    case 'win':
      if (movement.elapsed * movement.speed >= 1000) return 'finished';
      break;
  }
}
