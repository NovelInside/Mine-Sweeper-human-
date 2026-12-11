// SAFE CELL, adapted from Ania Kubow's Minesweeper (MIT, 2020).
// Upstream board construction (bomb/valid arrays, shuffle, cell click/flag) retained
// and transformed into a fictional, persistent-hazard campaign. No real geography.
import { W, H, N } from './maps.js';
export function neighbors(i) {
  let x = i % W,
    y = Math.floor(i / W),
    a = [];
  if (x > 0) a.push(i - 1);
  if (x < W - 1) a.push(i + 1);
  if (y > 0) a.push(i - W);
  if (y < H - 1) a.push(i + W);
  return a;
}
function readLayout(rows) {
  if (!Array.isArray(rows) || rows.length !== H) {
    throw new Error(`Field layout must contain ${H} rows.`);
  }
  for (const [index, row] of rows.entries()) {
    if (typeof row !== 'string' || row.length !== W || /[^.#]/.test(row)) {
      throw new Error(`Field layout row ${index + 1} must contain ${W} cells using "." or "#".`);
    }
  }

  const kinds = Array.from(rows.join(''), (cell) => (cell === '.' ? 'valid' : 'bomb'));
  if (!hasRoute(kinds)) {
    throw new Error(
      'Field layout needs a connected safe route from the south edge to the north edge.',
    );
  }
  return kinds;
}

function shuffleBoard(density, random) {
  // Adapted upstream: bombsArray + emptyArray + shuffledArray.
  const bombAmount = Math.floor(N * density),
    bombsArray = Array(bombAmount).fill('bomb'),
    emptyArray = Array(N - bombAmount).fill('valid');
  let shuffledArray,
    attempts = 0;
  do {
    shuffledArray = emptyArray.concat(bombsArray);
    for (let i = N - 1; i > 0; i--) {
      let j = Math.floor(random() * (i + 1));
      [shuffledArray[i], shuffledArray[j]] = [shuffledArray[j], shuffledArray[i]];
    }
    attempts++;
  } while (!hasRoute(shuffledArray) && attempts < 1000);
  if (!hasRoute(shuffledArray)) for (let y = 0; y < H; y++) shuffledArray[y * W + 5] = 'valid';
  return shuffledArray;
}

export function createBoard(stage, random = Math.random) {
  const kinds =
    stage.layout === undefined ? shuffleBoard(stage.density, random) : readLayout(stage.layout);
  return kinds.map((kind, i) => ({
    i,
    kind,
    checked: false,
    flag: false,
    attempts: 0,
    losses: 0,
  }));
}
export function hasRoute(a) {
  let q = [],
    seen = new Set();
  for (let i = N - W; i < N; i++)
    if (a[i] === 'valid') {
      q.push(i);
      seen.add(i);
    }
  for (let k = 0; k < q.length; k++) {
    let i = q[k];
    if (i < W) return true;
    for (let j of neighbors(i))
      if (a[j] === 'valid' && !seen.has(j)) {
        q.push(j);
        seen.add(j);
      }
  }
  return false;
}
export function safe(field, i) {
  return field.tiles[i]?.checked && field.tiles[i].kind === 'valid';
}
// Only a contiguous chain of explicitly confirmed fictional game tiles is traversable.
export function routeTo(field, target) {
  if (!field || target < 0 || target >= N) return null;
  const q = [],
    prev = new Map();
  for (let i = N - W; i < N; i++)
    if (safe(field, i) || i === target) {
      q.push(i);
      prev.set(i, -1);
    }
  for (let k = 0; k < q.length; k++) {
    const i = q[k];
    if (i === target) {
      const path = [];
      let j = i;
      while (j !== -1) {
        path.unshift(j);
        j = prev.get(j);
      }
      return path;
    }
    for (const j of neighbors(i))
      if (!prev.has(j) && (safe(field, j) || j === target)) {
        prev.set(j, i);
        q.push(j);
      }
  }
  return null;
}

export function toggleFlag(field, index) {
  const tile = field.tiles[index];
  if (!tile || tile.checked) return false;
  tile.flag = !tile.flag;
  return true;
}

export function planMove(field, index) {
  const tile = field.tiles[index];
  if (!tile) return { status: 'ignore' };
  if (tile.flag) return { status: 'flagged' };
  if (safe(field, index)) return { status: 'ignore' };
  const path = routeTo(field, index);
  if (!path) return { status: 'unreachable' };
  return { status: tile.checked ? 'confirm' : 'move', path };
}

export function revealTile(tile) {
  tile.checked = true;
  tile.attempts++;
  if (tile.kind === 'bomb') {
    tile.losses++;
    return 'loss';
  }
  return tile.i < W ? 'win' : 'return';
}
