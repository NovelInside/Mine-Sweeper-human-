// SAFE CELL v0.2 — based on Ania Kubow's Minesweeper (MIT, 2020).
import { W, stages } from './src/maps.js';
import { planMove, revealTile, toggleFlag } from './src/rules.js';
import { createCampaign, openField, recordLoss, completeField } from './src/campaign.js';
import { startMovement, advanceMovement } from './src/animation.js';
import { createRenderer } from './src/renderer.js';
import { loadFieldArt } from './src/field-art.js';
import { createUI } from './src/ui.js';
import { GameAudio } from './src/audio.js';

const audio = new GameAudio();

const scene = { campaign: null, field: null, animation: null, speed: 1, hover: -1 };
let inBattle = false;
const renderer = createRenderer(
  ...['field', 'worldCanvas', 'closeup'].map((id) => document.getElementById(id)),
);
let borderArt;
loadFieldArt(stages[0].art)
  .then((art) => {
    borderArt = art;
    if (inBattle && stages[scene.field.index].art === art.id)
      renderer.buildTerrain(scene.field, art);
  })
  .catch((error) =>
    console.warn('First-field artwork unavailable; using procedural graphics.', error),
  );
const ui = createUI({
  enterStage,
  click,
  addFlag,
  reset,
  goBack: showWorld,
  quit: () => endCampaign('stopped'),
  setHover: (index) => {
    scene.hover = index;
  },
  audio,
  changeSpeed: () => {
    scene.speed = scene.speed === 4 ? 1 : scene.speed * 2;
    return scene.speed;
  },
  canQuit: () => !scene.animation && !scene.campaign.ended,
  isBusy: () => Boolean(scene.animation),
});

function reset() {
  Object.assign(scene, {
    campaign: createCampaign(),
    field: null,
    animation: null,
    hover: -1,
  });
  ui.hideModal();
  showWorld();
}

function showWorld() {
  if (scene.animation) return;
  inBattle = false;
  audio.setScene(scene.campaign.ended ? null : 'world');
  ui.showWorld(scene.campaign);
  renderer.drawWorld(scene.campaign);
}

function enterStage(index) {
  if (scene.animation) return;
  const field = openField(scene.campaign, index);
  if (!field) return;
  inBattle = true;
  audio.setScene('field');
  scene.field = field;
  scene.hover = -1;
  ui.showBattle(index);
  renderer.buildTerrain(field, borderArt);
  refreshBattle();
  renderer.drawField(performance.now(), scene);
}

function refreshBattle() {
  ui.refreshBattle(scene.field, scene.campaign, scene.animation);
}

function record(text, kind = '') {
  const field = scene.field;
  field.log.unshift({ text, kind, n: field.commands });
  field.last = text;
  refreshBattle();
}

function endCampaign(reason) {
  audio.setScene(null);
  scene.campaign.ended = true;
  ui.ending(scene.campaign, reason);
}

function canCommand() {
  return inBattle && scene.field && !scene.animation && !scene.campaign.ended && !scene.field.done;
}

function addFlag(index) {
  if (canCommand() && toggleFlag(scene.field, index)) renderer.drawField(performance.now(), scene);
}

function click(index) {
  if (!canCommand()) return;
  const move = planMove(scene.field, index);
  if (move.status === 'ignore') return;
  if (move.status === 'flagged') return record('표시된 칸입니다. 우클릭으로 표시를 해제하십시오.');
  if (move.status === 'unreachable')
    return record('남쪽 경계 또는 확인된 안전 구역에 인접한 칸을 선택하십시오.');
  if (!scene.campaign.queue.length) return endCampaign('exhausted');
  if (move.status === 'confirm') return ui.confirmRepeat(() => dispatch(index, move.path));
  dispatch(index, move.path);
}

function dispatch(index, path) {
  if (!canCommand()) return;
  scene.animation = startMovement(path, performance.now(), scene.speed);
  scene.animation.person = scene.campaign.queue[0];
  scene.field.commands++;
  scene.campaign.commands++;
  const cell =
    String.fromCharCode(65 + (index % W)) +
    '-' +
    String(Math.floor(index / W) + 1).padStart(2, '0');
  record(`${scene.campaign.queue[0].name}에게 이동을 명령했습니다. (${cell})`);
  audio.playEffect('step');
}

function arrive(movement) {
  const { campaign, field } = scene;
  movement.phase = revealTile(field.tiles[movement.target]);
  movement.elapsed = 0;
  if (movement.phase === 'loss') {
    const p = recordLoss(campaign, field);
    audio.setScene(null);
    record(`${p.name}, ${p.age}세. 사망. 해당 칸은 여전히 위험합니다.`, 'loss');
  } else {
    record(`${campaign.queue[0].name} 생존. 해당 칸의 안전을 확인했습니다.`, 'good');
    audio.playEffect('safe');
  }
}

function finishMovement(phase) {
  scene.animation = null;
  refreshBattle();
  if (phase === 'escortReturn') {
    if (!scene.campaign.queue.length) return endCampaign('exhausted');
    audio.setScene('field');
  }
  if (phase === 'win') {
    if (completeField(scene.campaign, scene.field)) endCampaign('complete');
    else ui.cleared(scene.field, scene.campaign);
  }
}

function tick(now) {
  if (inBattle) {
    const movement = scene.animation;
    if (movement) {
      const event = advanceMovement(movement, now);
      if (event === 'arrived') arrive(movement);
      if (event === 'finished') finishMovement(movement.phase);
    }
    if (!scene.field.done && !scene.campaign.ended) {
      renderer.drawField(now, scene);
      ui.setCameraLabel(renderer.drawCloseup(now, scene.animation));
    }
  }
  requestAnimationFrame(tick);
}

reset();
requestAnimationFrame(tick);
