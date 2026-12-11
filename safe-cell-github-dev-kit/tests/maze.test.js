import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, N, stages } from '../src/maps.js';
import { createBoard, neighbors, revealTile, routeTo } from '../src/rules.js';
import { createCampaign, openField } from '../src/campaign.js';

test('the first field loads its authored cells without shuffling or revealing any', () => {
  const stage = stages[0];
  const tiles = createBoard(stage, () => assert.fail('authored layouts must not shuffle'));
  assert.equal(tiles.length, W * H);
  assert.deepEqual(
    tiles.map((t) => t.kind),
    [...stage.layout.join('')].map((cell) => (cell === '.' ? 'valid' : 'bomb')),
  );
  assert.ok(tiles.every((t, i) => t.i === i && !t.checked && !t.flag && !t.losses && !t.attempts));

  const field = openField(createCampaign(), 0, () => 0.1);
  revealTile(field.tiles[N - 1]);
  const next = openField(createCampaign(), 0, () => 0.8);
  assert.deepEqual(next.tiles, tiles);
});

test('the playable maze route bends and branches into reachable dead ends', () => {
  const field = { tiles: createBoard(stages[0]) };
  const corridors = field.tiles.filter((t) => t.kind === 'valid');
  // Inspect the full graph on a test board. Production play only reveals visited cells.
  for (const tile of corridors) tile.checked = true;
  const exits = corridors.filter((t) => t.i < W);
  const paths = exits.map((t) => routeTo(field, t.i)).filter(Boolean);
  assert.ok(paths.length > 0, 'at least one exit must be reachable');
  const shortest = paths.reduce((best, path) => (path.length < best.length ? path : best));
  const steps = shortest.slice(1).map((cell, i) => cell - shortest[i]);
  const turns = steps.filter((step, i) => i > 0 && step !== steps[i - 1]);
  assert.ok(turns.length >= 2, 'even the shortest solution must turn');

  const degree = (i) => neighbors(i).filter((j) => field.tiles[j].kind === 'valid').length;
  assert.ok(
    shortest.some((i) => degree(i) >= 3),
    'a junction on the route',
  );
  assert.ok(
    corridors.some(
      ({ i }) =>
        i >= W && i < N - W && !shortest.includes(i) && degree(i) === 1 && routeTo(field, i),
    ),
    'a reachable interior dead end off the route',
  );
});

test('layout validation rejects incorrect height, width and unknown cell symbols', () => {
  const open = Array(H).fill('.'.repeat(W));
  assert.throws(() => createBoard({ layout: open.slice(1) }), /10 rows/);
  for (const row of [null, '.'.repeat(W - 1), '.'.repeat(W + 1), '?'.repeat(W)]) {
    assert.throws(() => createBoard({ layout: [row, ...open.slice(1)] }), /row 1/);
  }
});

test('a closed edge or a diagonal-only connection fails validation before play', () => {
  const open = '.'.repeat(W);
  const wall = '#'.repeat(W);
  for (const row of [0, 4, H - 1]) {
    const layout = Array(H).fill(open);
    layout[row] = wall;
    assert.throws(() => createBoard({ layout }), /south edge to the north edge/);
  }
  const diagonal = Array.from(
    { length: H },
    (_, row) => '#'.repeat(row) + '.' + '#'.repeat(W - row - 1),
  );
  assert.throws(() => createBoard({ layout: diagonal }), /south edge to the north edge/);
});
