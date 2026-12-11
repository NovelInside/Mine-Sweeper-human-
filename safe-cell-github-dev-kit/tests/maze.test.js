import test from 'node:test';
import assert from 'node:assert/strict';
import { stages } from '../src/maps.js';
import { createBoard, neighbors, revealTile } from '../src/rules.js';
import { createCampaign, openField } from '../src/campaign.js';

const {width: W, height: H} = stages[0];
const N = W * H;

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
  revealTile(field, N - 1);
  const next = openField(createCampaign(), 0, () => 0.8);
  assert.deepEqual(next.tiles, tiles);
});

test('mazes progress from a short introduction to longer routes with more branches and dead ends', () => {
  let lastDistance = 0, lastBranches = 0, lastEnds = 0;
  for (const stage of stages) {
    const tiles = createBoard(stage);
    const entry = tiles.find(t => t.kind === 'valid' && t.i >= tiles.length - stage.width);
    const queue = [entry.i], distances = new Map([[entry.i, 0]]);
    let branches = 0, ends = 0;
    for (const i of queue) {
      const adjacent = neighbors(i, stage).filter(j => tiles[j].kind === 'valid');
      if (adjacent.length >= 3) branches++;
      if (adjacent.length === 1 && i >= stage.width && i < tiles.length - stage.width) ends++;
      for (const j of adjacent) {
        if (distances.has(j)) continue;
        distances.set(j, distances.get(i) + 1);
        queue.push(j);
      }
    }
    assert.equal(distances.size, tiles.filter(t => t.kind === 'valid').length);
    const exit = queue.find(i => i < stage.width);
    assert.notEqual(exit, undefined);
    const distance = distances.get(exit);
    if (stage === stages[0]) assert.equal(distance, 5);
    assert.ok(distance > lastDistance);
    lastDistance = distance;
    assert.ok(branches > lastBranches && ends > lastEnds);
    lastBranches = branches;
    lastEnds = ends;
  }
});

test('layout validation rejects incorrect height, width and unknown cell symbols', () => {
  const open = Array(H).fill('.'.repeat(W));
  assert.throws(() => createBoard({ ...stages[0], layout: open.slice(1) }), /5 rows/);
  for (const row of [null, '.'.repeat(W - 1), '.'.repeat(W + 1), '?'.repeat(W)]) {
    assert.throws(() => createBoard({ ...stages[0], layout: [row, ...open.slice(1)] }), /row 1/);
  }
});

test('a closed edge or a diagonal-only connection fails validation before play', () => {
  const open = '.'.repeat(W);
  const wall = '#'.repeat(W);
  for (const row of [0, 4, H - 1]) {
    const layout = Array(H).fill(open);
    layout[row] = wall;
    assert.throws(() => createBoard({ ...stages[0], layout }), /south edge to the north edge/);
  }
  const diagonal = Array.from(
    { length: H },
    (_, row) => '#'.repeat(row) + '.' + '#'.repeat(W - row - 1),
  );
  assert.throws(() => createBoard({ ...stages[0], layout: diagonal }), /south edge to the north edge/);
});
