import test from 'node:test';
import assert from 'node:assert/strict';
import { maybeHesitate } from '../src/narrative.js';
import { createCampaign, openField } from '../src/campaign.js';
import { actorPoses, advanceMovement, restingPose, startMovement } from '../src/animation.js';

test('hesitation skips the opening command and has field and campaign cooldowns', () => {
  const campaign = { commands: 1 };
  const field = {};
  assert.equal(maybeHesitate(campaign, field, () => 0), false);
  campaign.commands = 2;
  assert.equal(maybeHesitate(campaign, field, () => 0.1), false);
  assert.equal(maybeHesitate(campaign, field, () => 0.09), true);
  campaign.commands = 8;
  const otherField = {};
  assert.equal(maybeHesitate(campaign, otherField, () => 0), false);
  campaign.commands = 9;
  assert.equal(maybeHesitate(campaign, field, () => 0), false);
  assert.equal(maybeHesitate(campaign, otherField, () => 0), true);
});

test('the 650 ms hold freezes both feet and headings before normal movement', () => {
  const field = openField(createCampaign(), 0);
  const movement = startMovement(field, 21, 0, 1);
  movement.phase = 'hesitation';
  const resting = actorPoses(restingPose(field));
  for (let time = 50; time < 650; time += 50) {
    assert.equal(advanceMovement(movement, time), undefined);
    assert.equal(movement.phase, 'hesitation');
    assert.deepEqual(actorPoses(movement), resting);
  }
  assert.equal(advanceMovement(movement, 650), 'started');
  assert.equal(movement.phase, 'out');
  const normal = startMovement(field, 21, 0, 1);
  for (let time = 50; time < 1000; time += 50) {
    assert.equal(advanceMovement(movement, time + 650), advanceMovement(normal, time));
    assert.deepEqual(actorPoses(movement), actorPoses(normal));
  }
});
