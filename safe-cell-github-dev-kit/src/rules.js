// SAFE CELL, adapted from Ania Kubow's Minesweeper (MIT, 2020).
// Adapted cell selection and flagging for the fictional campaign.
export function neighbors(i, { width: W, height: H }) {
  let x = i % W,
    y = Math.floor(i / W),
    a = [];
  if (x > 0) a.push(i - 1);
  if (x < W - 1) a.push(i + 1);
  if (y > 0) a.push(i - W);
  if (y < H - 1) a.push(i + W);
  return a;
}
function readLayout(stage) {
  const { width: W, height: H, layout: rows } = stage;
  if (!Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1) throw new Error('Invalid field dimensions');
  if (!Array.isArray(rows) || rows.length !== H) {
    throw new Error(`Field layout must contain ${H} rows.`);
  }
  for (const [index, row] of rows.entries()) {
    if (typeof row !== 'string' || row.length !== W || /[^.#]/.test(row)) {
      throw new Error(`Field layout row ${index + 1} must contain ${W} cells using "." or "#".`);
    }
  }

  const kinds = Array.from(rows.join(''), (cell) => (cell === '.' ? 'valid' : 'bomb'));
  if (!hasRoute(kinds, stage)) {
    throw new Error(
      'Field layout needs a connected safe route from the south edge to the north edge.',
    );
  }
  return kinds;
}

export function createBoard(stage) {
  const kinds = readLayout(stage);
  return kinds.map((kind, i) => ({
    i,
    kind,
    checked: false,
    flag: false,
    attempts: 0,
    losses: 0,
  }));
}
export function hasRoute(a, stage) {
  const W = stage.width, N = a.length;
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
    for (let j of neighbors(i, stage))
      if (a[j] === 'valid' && !seen.has(j)) {
        q.push(j);
        seen.add(j);
      }
  }
  return false;
}
// A fresh deployment may enter any southern tile. Every subsequent order is one step.
export function routeTo(field, target) {
  if (!field?.tiles[target]) return null;
  if (field.position == null)
    return target >= field.tiles.length - field.width ? [target] : null;
  return neighbors(field.position, field).includes(target) ? [target] : null;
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
  if (field.position === index) return { status: 'ignore' };
  const path = routeTo(field, index);
  if (!path) return { status: 'unreachable' };
  return { status: tile.checked && tile.kind === 'bomb' ? 'confirm' : 'move', path };
}

export function revealTile(field, index) {
  const tile = field.tiles[index];
  tile.checked = true;
  tile.attempts++;
  if (tile.kind === 'bomb') {
    field.position = null;
    tile.losses++;
    return 'loss';
  }
  field.position = index;
  return index < field.width ? 'win' : 'idle';
}
