import test from 'node:test';
import { readFileSync } from 'node:fs';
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
  actorPositions, actorPoses, restingPose, restingTrail,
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
  const { world: { nodes } } = JSON.parse(readFileSync(new URL('../assets/v03/manifest.json', import.meta.url)));
  assert.deepEqual(nodes.map(({ name, width, height }) => [name, width, height]),
    stages.map(({ name, width, height }) => [name, width, height]));
  assert.ok(nodes.every((node, i) => i === 0 || node.y < nodes[i - 1].y));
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

function advanceBy(movement, duration) {
  let event;
  while (duration > 0) {
    const dt = Math.min(50, duration);
    event = advanceMovement(movement, movement.lastFrame + dt);
    duration -= dt;
  }
  return event;
}

test('direction changes preserve the resting feet and translating one tile takes 2.5 seconds', () => {
  const field = openField(createCampaign(), 0);
  const commands = [[22, 'north'], [17, 'north'], [12, 'north'], [7, 'north'],
    [6, 'west'], [7, 'east'], [12, 'south']];
  for (const [target, direction] of commands) {
    const rest = restingPose(field);
    const movement = startMovement(field, target, 0, 1);
    assert.deepEqual(actorPositions(movement), actorPositions(rest));
    const legs = movement.route.filter(leg => leg.start !== leg.end);
    const tiles = movement.points.length - 1 - movement.start;
    assert.equal(legs.reduce((ms, leg) => ms + leg.duration, 0), tiles * 2500);
    if (actorPoses(rest).prisoner.direction !== direction) {
      advanceBy(movement, 200);
      const poses = actorPoses(movement);
      assert.deepEqual(actorPositions(movement), actorPositions(rest));
      assert.equal(poses.prisoner.direction, direction);
      assert.equal(poses.escort.direction, actorPoses(rest).escort.direction);
    }
    assert.equal(nextMovementEvent(movement), 'arrived');
    revealTile(field, target);
    field.trail = restingTrail(movement.points);
    assert.deepEqual(actorPositions(movement), actorPositions(restingPose(field)));
    assert.equal(actorPoses(restingPose(field)).prisoner.direction, direction);
  }
});

test('loss holds 700 ms, then turns in place for 200 ms and retraces the escort path at 650 ms per tile', () => {
  const field = openField(createCampaign(), 0);
  const movement = startMovement(field, 21, 0, 1);
  advanceMovement(movement, 60000);
  assert.equal(movement.progress, 0);
  assert.equal(nextMovementEvent(movement), 'arrived');
  movement.phase = 'loss';
  movement.elapsed = 0;
  const atLoss = actorPositions(movement).escort;
  const outboundFacing = actorPoses(movement).escort.direction;
  advanceBy(movement, 699);
  assert.equal(movement.phase, 'loss');
  assert.deepEqual(actorPositions(movement).escort, atLoss);
  assert.equal(actorPoses(movement).escort.direction, outboundFacing);
  advanceBy(movement, 101);
  assert.equal(movement.phase, 'escortReturn');
  assert.ok(prisonerAbsent(movement));
  assert.deepEqual(actorPositions(movement).escort, atLoss);
  assert.equal(actorPoses(movement).escort.walking, false);
  advanceBy(movement, 100);
  assert.deepEqual(actorPositions(movement).escort, atLoss);
  assert.equal(actorPoses(movement).escort.direction, 'south');

  const expected = new Set(['south', 'east']);
  let previous = actorPoses(movement).escort, result;
  for (let i = 0; !result && i < 150; i++) {
    result = advanceBy(movement, 25);
    const escort = actorPoses(movement).escort;
    const dx = escort.x - previous.x, dy = escort.y - previous.y;
    assert.ok(Math.hypot(dx, dy) <= 25 / 650 + 1e-8);
    if (Math.hypot(dx, dy) > 1e-8 && escort.walking && escort.direction === previous.direction) {
      const direction = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
      assert.equal(escort.direction, direction);
      expected.delete(direction);
    }
    previous = escort;
  }
  assert.equal(result, 'finished');
  assert.equal(expected.size, 0);
  assert.deepEqual(actorPositions(movement).escort, actorPositions(restingPose(field)).escort);
});
