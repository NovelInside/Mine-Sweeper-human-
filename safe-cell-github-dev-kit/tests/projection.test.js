import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stages } from '../src/maps.js';
import { fieldProjection } from '../src/field-projection.js';

const border = JSON.parse(
  readFileSync(new URL('../assets/rework/manifest.json', import.meta.url)),
).background;

const [mountain, capital] = JSON.parse(
  readFileSync(new URL('../assets/rework/scenes-extension.json', import.meta.url)),
).scenes;
const scenes = [border, mountain, capital];

test('the border projection fits the manifest corners and places the muster in the foreground', () => {
  const stage = stages[0];
  const canvas = { width: 1080, height: 720 };
  const { project, hitTile } = fieldProjection(stage, border, canvas);
  const corners = [[0, 0], [stage.width, 0], [stage.width, stage.height], [0, stage.height]];
  for (const [i, corner] of corners.entries()) {
    const { x, y } = project(...corner);
    assert.ok(Math.abs(x / canvas.width - border.grid_quad[i][0]) < 1e-10);
    assert.ok(Math.abs(y / canvas.height - border.grid_quad[i][1]) < 1e-10);
  }
  const muster = project(2.5, stage.height + 1.5);
  assert.ok(Math.abs(muster.y / canvas.height - border.assembly_y) < 1e-10);
  assert.equal(hitTile(muster), -1);
  assert.equal(hitTile(project(2.5, -0.7)), -1);
  assert.equal(hitTile(project(-0.1, 2)), -1);
  assert.equal(hitTile(project(stage.width + 0.1, 2)), -1);
});

test('clicking each tile center in all three projections returns its board index', () => {
  for (const [i, stage] of stages.entries()) {
    const { project, hitTile } = fieldProjection(
      stage, scenes[i], { width: scenes[i] ? 1080 : 1000, height: 720 },
    );
    for (let y = 0; y < stage.height; y++) {
      for (let x = 0; x < stage.width; x++) {
        assert.equal(hitTile(project(x + 0.5, y + 0.5)), y * stage.width + x);
      }
    }
  }
});

for (const scene of [mountain, capital]) {
  test(`${scene.name} uses its four manifest corners and foreground assembly line`, () => {
    const stage = stages[scene.stage_id - 1];
    const { width, height } = stage;
    assert.deepEqual([width, height], [scene.columns, scene.rows]);
    const canvas = { width: 1080, height: 720 };
    const { project, hitTile } = fieldProjection(stage, scene, canvas);
    const corners = [[0, 0], [width, 0], [width, height], [0, height]];
    for (const [i, [col, row]] of corners.entries()) {
      const { x, y } = project(col, row);
      assert.ok(Math.abs(x / canvas.width - scene.grid_quad[i][0]) < 1e-10);
      assert.ok(Math.abs(y / canvas.height - scene.grid_quad[i][1]) < 1e-10);
    }
    const muster = project(width / 2, height + 1.5);
    assert.ok(Math.abs(muster.y / canvas.height - scene.assembly_y) < 1e-10);
    assert.equal(hitTile(muster), -1);
  });
}
