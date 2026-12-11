import { stages } from './maps.js';
import { createBoard } from './rules.js';
const names = [
  '이안',
  '미하',
  '아린',
  '엘리',
  '노아',
  '루카',
  '사샤',
  '레온',
  '유나',
  '다니',
  '카이',
  '에밀',
  '리나',
  '마라',
  '라일',
  '니코',
  '소렌',
  '세라',
  '밀로',
  '아델',
  '에바',
  '타린',
  '루나',
  '레아',
];
const surnames = ['렌', '바르', '로엔', '메르', '벨', '노르', '린', '하르'];
function addPeople(campaign, n) {
  for (let i = 0; i < n; i++) {
    const id = ++campaign.serial;
    campaign.queue.push({
      id,
      name:
        names[(id * 7) % names.length] +
        ' ' +
        surnames[Math.floor((id - 1) / names.length) % surnames.length],
      age: 19 + ((id * 13) % 39),
    });
  }
}

export function createCampaign() {
  const campaign = {
    queue: [],
    serial: 0,
    dead: [],
    completed: 0,
    fields: [],
    commands: 0,
    ended: false,
  };
  addPeople(campaign, 22);
  return campaign;
}

export function openField(campaign, index, random = Math.random) {
  if (campaign.ended || index !== campaign.completed || !stages[index]) return null;
  return (campaign.fields[index] ??= {
    index,
    width: stages[index].width,
    height: stages[index].height,
    position: null,
    trail: [],
    tiles: createBoard(stages[index]),
    log: [],
    dead: [],
    commands: 0,
    done: false,
    seed: Math.floor(random() * 1e8),
    last: '남쪽 경계에서 첫 이동 위치를 선택하십시오.',
  });
}

export function recordLoss(campaign, field) {
  const person = campaign.queue.shift();
  campaign.dead.push({ ...person, stage: field.index });
  field.dead.push(person);
  return person;
}

export function completeField(campaign, field) {
  field.done = true;
  campaign.completed++;
  if (campaign.completed === stages.length) return true;
  addPeople(campaign, stages[field.index].reinforce);
  return false;
}
