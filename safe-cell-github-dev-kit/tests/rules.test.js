import test from 'node:test';
import assert from 'node:assert/strict';
import { stages } from '../src/maps.js';
import {
  neighbors,
  planMove,
  revealTile,
  toggleFlag,
} from '../src/rules.js';
import { createCampaign, openField, recordLoss, completeField } from '../src/campaign.js';
import {
  startMovement,
  advanceMovement,
  actorPositions, restingPose, restingTrail,
  prisonerAbsent,
} from '../src/animation.js';

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('the campaign contains the three approved fields in south-to-north order', () => {
  assert.deepEqual(stages.map(s => [s.name, s.width, s.height]), [
    ['남부 국경', 5, 5],
    ['내륙 산악지대', 7, 6],
    ['수도 방어선', 8, 8],
  ]);
  assert.ok(stages.every((stage, i) => i === 0 || stage.y < stages[i - 1].y));
});

test('one prisoner changes direction, revisits safety and cannot skip or wrap cells', () => {
  const campaign = createCampaign(), field = openField(campaign, 0);
  const person = campaign.queue[0];
  assert.equal(planMove(field, 17).status, 'unreachable');
  for (const i of [22,17,12,7,6,7,8,3]) {
    assert.equal(planMove(field, i).status, 'move');
    assert.equal(revealTile(field, i), i === 3 ? 'win' : 'idle');
    assert.equal(field.position, i);
    assert.equal(openField(campaign, 0).position, i);
    assert.equal(campaign.queue[0], person);
  }
  assert.equal(field.tiles.filter(t => t.checked).length, 7);
  assert.ok(!neighbors(5, field).includes(4));
});

test('a flag blocks orders and a known hazard remains lethal on repeat', () => {
  const campaign = createCampaign();
  const field = openField(campaign, 0, () => 0.999999);
  const target = field.tiles.length - 1;
  assert.ok(toggleFlag(field, target));
  assert.equal(planMove(field, target).status, 'flagged');
  assert.ok(toggleFlag(field, target));
  for (const status of ['move', 'confirm']) {
    assert.equal(planMove(field, target).status, status);
    assert.equal(revealTile(field, target), 'loss');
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

test('survivors retain their identities and order as new prisoners join behind them', () => {
  const campaign = createCampaign();
  const random = seededRandom(24);
  const memorial = [];
  const totals = [34, 50, 50];
  assert.deepEqual(campaign.queue[0], { id: 1, name: '레온 렌', age: 32 });
  for (const [index, total] of totals.entries()) {
    assert.equal(openField(campaign, index + 1, random), null);
    const field = openField(campaign, index, random);
    assert.equal(openField(campaign, index, random), field);
    const [casualty, ...survivors] = campaign.queue.map(person => ({ ...person }));
    assert.deepEqual(recordLoss(campaign, field), casualty);
    assert.deepEqual(field.dead, [casualty]);
    memorial.push({ ...casualty, stage: index });

    const serial = campaign.serial;
    assert.equal(completeField(campaign, field), index === 2);
    assert.equal(campaign.serial, total);
    assert.deepEqual(campaign.queue.slice(0, survivors.length), survivors);
    assert.deepEqual(
      campaign.queue.slice(survivors.length).map(person => person.id),
      Array.from({ length: total - serial }, (_, i) => serial + i + 1),
    );
    assert.deepEqual(campaign.dead, memorial);
    assert.ok(memorial.every(dead => !campaign.queue.some(person => person.id === dead.id)));
    assert.equal(openField(campaign, index), null);
  }
  assert.equal(campaign.completed, 3);
  assert.equal(campaign.queue.length, 47);
  assert.equal(openField(campaign, 3), null);
});

function nextMovementEvent(movement) {
  for (let frame = 0; frame < 1000; frame++) {
    const event = advanceMovement(movement, movement.lastFrame + 50);
    if (event) return event;
  }
  assert.fail(`Movement did not complete phase ${movement.phase}`);
}

test('successive commands start at the resting feet and cover a tile in 2.5 seconds', () => {
  const field = openField(createCampaign(), 0);
  for (const target of [22,17,12,7,6,7]) {
    const movement = startMovement(field, target, 0, 1);
    assert.deepEqual(actorPositions(movement), actorPositions(restingPose(field)));
    const segments = movement.points.length - 1 - movement.start;
    for (let t = 50; t <= segments * 2500; t += 50)
      assert.equal(advanceMovement(movement,t), t === segments * 2500 ? 'arrived' : undefined);
    revealTile(field, target);
    field.trail = restingTrail(movement.points);
    assert.deepEqual(actorPositions(movement), actorPositions(restingPose(field)));
  }
});

test('a suspended frame cannot skip a tile, and a loss holds the escort before a solo return', () => {
  const field = openField(createCampaign(), 0);
  const movement = startMovement(field, 21, 0, 1);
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
  assert.deepEqual(actorPositions(movement).escort, actorPositions(restingPose(field)).escort);
});
