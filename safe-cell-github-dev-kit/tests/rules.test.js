import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, N, stages } from '../src/maps.js';
import {
  createBoard,
  hasRoute,
  neighbors,
  planMove,
  revealTile,
  toggleFlag,
} from '../src/rules.js';
import { createCampaign, openField, recordLoss, completeField } from '../src/campaign.js';
import {
  startMovement,
  advanceMovement,
  actorPositions,
  prisonerAbsent,
} from '../src/animation.js';

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('the four procedural fields keep their original dimensions and densities', () => {
  assert.deepEqual([W, H], [12, 10]);
  const random = seededRandom(42);
  const counts = stages.slice(1).map((stage) => {
    const tiles = createBoard(stage, random);
    assert.equal(tiles.length, N);
    assert.ok(
      tiles.every((t, i) => t.i === i && !t.checked && !t.flag && !t.attempts && !t.losses),
    );
    assert.ok(hasRoute(tiles.map((t) => t.kind)));
    return tiles.filter((t) => t.kind === 'bomb').length;
  });
  assert.deepEqual(counts, [36, 39, 43, 46]);
});

test('an impassable shuffle uses the existing fallback column', () => {
  const tiles = createBoard(stages[1], () => 0.999999);
  for (let row = 0; row < H; row++) assert.equal(tiles[row * W + 5].kind, 'valid');
  assert.equal(tiles[N - 1].kind, 'bomb');
});

test('only the target is revealed and movement uses connected orthogonal safe cells', () => {
  const field = { tiles: createBoard({ density: 0 }, seededRandom(0)) };
  assert.deepEqual(neighbors(11), [10, 23]);
  assert.equal(planMove(field, 96).status, 'unreachable');
  assert.deepEqual(planMove(field, 108), { status: 'move', path: [108] });
  assert.equal(revealTile(field.tiles[108]), 'return');
  assert.equal(field.tiles.filter((t) => t.checked).length, 1);
  assert.deepEqual(planMove(field, 96).path, [108, 96]);
  assert.equal(planMove(field, 97).status, 'unreachable');
  assert.equal(planMove(field, 108).status, 'ignore');
  assert.equal(revealTile(field.tiles[0]), 'win');
});

test('a flag blocks orders and a known hazard remains lethal on repeat', () => {
  const campaign = createCampaign();
  const field = openField(campaign, 0, () => 0.999999);
  const target = N - 1;
  assert.ok(toggleFlag(field, target));
  assert.equal(planMove(field, target).status, 'flagged');
  assert.ok(toggleFlag(field, target));
  for (const status of ['move', 'confirm']) {
    assert.equal(planMove(field, target).status, status);
    assert.equal(revealTile(field.tiles[target]), 'loss');
    recordLoss(campaign, field);
  }
  assert.equal(toggleFlag(field, target), false);
  assert.equal(field.tiles[target].attempts, 2);
  assert.equal(field.tiles[target].losses, 2);
  assert.equal(campaign.queue.length, 20);
  assert.deepEqual(
    field.dead.map((p) => p.id),
    [1, 2],
  );
  assert.deepEqual(
    campaign.dead,
    field.dead.map((p) => ({ ...p, stage: 0 })),
  );
});

test('the active field survives a map visit and reinforcements unlock in sequence', () => {
  const campaign = createCampaign();
  const random = seededRandom(24);
  assert.equal(openField(campaign, 1), null);
  assert.deepEqual(campaign.queue[0], { id: 1, name: '레온 렌', age: 32 });
  const totals = [34, 50, 70, 94, 94];
  for (const [index, total] of totals.entries()) {
    const field = openField(campaign, index, random);
    assert.equal(openField(campaign, index, random), field);
    assert.equal(completeField(campaign, field), index === 4);
    assert.equal(campaign.queue.length, total);
    assert.equal(openField(campaign, index), null);
  }
  assert.equal(campaign.completed, 5);
});

function nextMovementEvent(movement) {
  for (let frame = 0; frame < 1000; frame++) {
    const event = advanceMovement(movement, movement.lastFrame + 50);
    if (event) return event;
  }
  assert.fail(`Movement did not complete phase ${movement.phase}`);
}

test('a command walks from muster to the selected entry and back, including corners', () => {
  for (const speed of [1, 2, 4]) {
    const movement = startMovement([108, 96, 97], 0, speed);
    assert.deepEqual(actorPositions(movement), actorPositions(null));
    for (let i = 1; i < movement.points.length; i++) {
      const a = movement.points[i - 1],
        b = movement.points[i];
      assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1);
    }
    let now = 0;
    const end = movement.points.length - 1;
    for (let i = 1; i <= end; i++) {
      let event;
      for (let f = 0; f < 20; f++) event = advanceMovement(movement, (now += 50 / speed));
      assert.deepEqual(actorPositions(movement).prisoner, movement.points[i]);
      assert.equal(event, i === end ? 'arrived' : undefined);
    }
    const arrival = actorPositions(movement);
    movement.phase = 'return';
    movement.elapsed = 0;
    assert.deepEqual(actorPositions(movement), arrival);
    assert.equal(nextMovementEvent(movement), 'finished');
    assert.deepEqual(actorPositions(movement), actorPositions(null));
  }
});

test('a suspended frame cannot skip a tile, and a loss holds the escort before a solo return', () => {
  const movement = startMovement([113], 0, 1);
  advanceMovement(movement, 60000);
  assert.ok(movement.progress > 0 && movement.progress < 0.1);
  assert.equal(nextMovementEvent(movement), 'arrived');
  let now = movement.lastFrame;
  movement.phase = 'loss';
  movement.elapsed = 0;
  const atLoss = actorPositions(movement);
  for (let i = 0; i < 39; i++) advanceMovement(movement, (now += 50));
  assert.equal(movement.phase, 'loss');
  assert.deepEqual(actorPositions(movement), atLoss);
  advanceMovement(movement, (now += 50));
  assert.equal(movement.phase, 'escortReturn');
  assert.ok(prisonerAbsent(movement));
  assert.deepEqual(actorPositions(movement), atLoss);
  assert.equal(nextMovementEvent(movement), 'finished');
  assert.deepEqual(actorPositions(movement).escort, actorPositions(null).escort);
});
