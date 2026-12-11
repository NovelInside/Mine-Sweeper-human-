// Mine Sweeper — based on Ania Kubow's Minesweeper (MIT, 2020).
import { planMove, revealTile, toggleFlag } from './src/rules.js';
import { createCampaign, openField, recordLoss, completeField } from './src/campaign.js';
import { actorPoses, startMovement, advanceMovement, restingTrail, walkTick } from './src/animation.js';
import { createRenderer } from './src/renderer.js';
import { loadArt } from './src/field-art.js';
import { createUI } from './src/ui.js';
import { GameAudio } from './src/audio.js';
import { maybeHesitate } from './src/narrative.js';

const audio = new GameAudio();

const scene = {
  view: 'title', campaign: null, field: null, animation: null, paused: false, speed: 1, hover: -1,
};
const titleCanvas = document.getElementById('titleScene');
const renderer = createRenderer(
  ...['field', 'worldCanvas'].map((id) => document.getElementById(id)),
);
let art;
loadArt()
  .then((pack) => {
    art = pack;
    renderer.drawTitle(titleCanvas, art);
    renderer.drawTitle(document.getElementById('briefingScene'), art, false);
    if (scene.view === 'battle') {
      renderer.buildTerrain(scene.field, art);
      renderer.drawField(performance.now(), scene);
    } else if (scene.view === 'world') renderer.drawWorld(scene.campaign, art);
  })
  .catch((error) =>
    console.warn('Regional artwork unavailable; using fallback graphics.', error),
  );
const ui = createUI({
  enterStage,
  startIntro,
  openMap: showWorld,
  pauseForQuit,
  stageAt: (point) => renderer.hitStage(point, art),
  tileAt: renderer.hitTile,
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
  canQuit: () => !scene.campaign.ended,
  isBusy: () => Boolean(scene.animation),
});

function reset() {
  Object.assign(scene, {
    view: 'title',
    campaign: createCampaign(),
    field: null,
    animation: null,
    paused: false,
    hover: -1,
  });
  ui.hideModal();
  audio.setScene('world');
  ui.showTitle();
}

function startIntro() {
  audio.startCampaign();
  scene.view = 'intro';
  ui.showIntro();
}

function pauseForQuit(paused) {
  scene.paused = paused;
  if (scene.animation) scene.animation.lastFrame = performance.now();
}

function showWorld() {
  if (scene.animation) return;
  scene.view = 'world';
  audio.setScene(scene.campaign.ended ? null : 'world');
  ui.showWorld(scene.campaign);
  renderer.drawWorld(scene.campaign, art);
}

function enterStage(index) {
  if (scene.view !== 'world') return;
  const field = openField(scene.campaign, index);
  if (!field) return;
  scene.view = 'battle';
  audio.setScene('field');
  scene.field = field;
  scene.hover = -1;
  ui.showBattle(index);
  renderer.buildTerrain(field, art);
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
  audio.setScene('ending');
  scene.campaign.ended = true;
  scene.animation = null;
  scene.paused = false;
  ui.ending(scene.campaign, reason);
}

function canCommand() {
  return scene.view === 'battle' && scene.field && !scene.paused && !scene.animation && !scene.campaign.ended && !scene.field.done;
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
    return record('첫 투입은 남쪽 경계에서, 이후에는 현재 위치에 인접한 칸을 선택하십시오.');
  if (!scene.campaign.queue.length) return endCampaign('exhausted');
  if (move.status === 'confirm') return ui.confirmRepeat(() => dispatch(index));
  dispatch(index);
}

function dispatch(index) {
  if (!canCommand()) return;
  scene.animation = startMovement(scene.field, index, performance.now(), scene.speed);
  scene.animation.person = scene.campaign.queue[0];
  scene.field.commands++;
  scene.campaign.commands++;
  const W = scene.field.width;
  const cell =
    String.fromCharCode(65 + (index % W)) +
    '-' +
    String(Math.floor(index / W) + 1).padStart(2, '0');
  const person = scene.animation.person;
  if (maybeHesitate(scene.campaign, scene.field)) {
    scene.animation.phase = 'hesitation';
    audio.setScene(null);
    record(`${person.name}에게 이동을 명령했습니다. (${cell}) 포로가 잠시 발을 떼지 못합니다.`);
  } else {
    record(`${person.name}에게 이동을 명령했습니다. (${cell})`);
    audio.playEffect('cloth');
  }
}

function arrive(movement) {
  const { campaign, field } = scene;
  movement.phase = revealTile(field, movement.target);
  movement.elapsed = 0;
  if (movement.phase === 'loss') {
    field.trail = [];
    const p = recordLoss(campaign, field);
    audio.playIncident();
    record(`${p.name}, ${p.age}세. 사망. 해당 칸은 여전히 위험합니다.`, 'loss');
  } else {
    field.trail = restingTrail(movement.points);
    if (movement.phase === 'idle') scene.animation = null;
    record(`${campaign.queue[0].name} 생존. 해당 칸의 안전을 확인했습니다.`, 'good');
    audio.playEffect('safe');
  }
}

function finishMovement(movement) {
  const { phase } = movement;
  scene.animation = null;
  refreshBattle();
  if (phase === 'escortReturn') {
    scene.field.escortFacing = movement.route.at(-1).directions.escort;
    if (!scene.campaign.queue.length) return endCampaign('exhausted');
    audio.setScene('field');
  }
  if (phase === 'win') {
    if (completeField(scene.campaign, scene.field)) endCampaign('complete');
    else ui.cleared(scene.field, scene.campaign);
  }
}

function tick(now) {
  if (scene.view === 'battle' && !scene.paused) {
    const movement = scene.animation;
    if (movement) {
      const event = advanceMovement(movement, now);
      if (event === 'started') {
        audio.setScene('field');
        audio.playEffect('cloth');
        refreshBattle();
      }
      if (movement.phase === 'loss' || movement.phase === 'escortReturn') {
        audio.advanceIncident(movement.elapsed);
      } else if (movement.phase === 'out' && event !== 'arrived') {
        const prisoner = actorPoses(movement).prisoner;
        if (prisoner.walking) {
          // Frames zero and three mark alternating contacts in the six-frame gait.
          const contact = Math.floor(walkTick(prisoner.distance) / 3);
          if (contact !== movement.lastContact) {
            movement.lastContact = contact;
            audio.playEffect('step');
          }
        }
      }
      if (event === 'arrived') arrive(movement);
      if (event === 'finished') finishMovement(movement);
    }
    if (!scene.field.done && !scene.campaign.ended) {
      renderer.drawField(now, scene);
      ui.setFieldPhase(scene.animation?.phase);
    }
  }
  requestAnimationFrame(tick);
}

reset();
requestAnimationFrame(tick);
