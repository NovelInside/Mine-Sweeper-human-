import { stages } from './maps.js';
import { hitTile } from './renderer.js';
const $ = (id) => document.getElementById(id);
const stat = (label, value, loss = false) =>
  `<div class="stat ${loss ? 'loss' : ''}"><small>${label}</small><b>${value}</b></div>`;
const pad = (n) => String(n).padStart(2, '0');
function portrait(p) {
  const tone = ['#b2a48b', '#8e7a65', '#c0ab92', '#a59076'][p.id % 4];
  return `<svg viewBox="0 0 44 56"><path d="M3 56V48Q8 36 22 36T41 48V56" fill="#777969"/><path d="M17 31v8h10v-8" fill="${tone}"/><ellipse cx="22" cy="21" rx="11" ry="14" fill="${tone}"/><path d="M11 19Q8 4 23 5Q36 6 33 19L29 13 15 14Z" fill="#33382f"/><path d="M16 23h3m7 0h3M18 31h8" stroke="#4b443c" stroke-width="1.3"/><path d="M4 53h36" stroke="#5b6354"/></svg>`;
}
function showModal(html) {
  $('modalContent').innerHTML = html;
  $('modal').classList.remove('hidden');
  $('modalContent').querySelector('button')?.focus();
}
function hideModal() {
  $('modal').classList.add('hidden');
}
function coords(e, el) {
  let r = el.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * el.width) / r.width,
    y: ((e.clientY - r.top) * el.height) / r.height,
  };
}

export function createUI({
  enterStage,
  click,
  addFlag,
  setHover,
  audio,
  changeSpeed,
  goBack,
  quit,
  reset,
  canQuit,
  isBusy,
}) {
  const canvas = $('field'),
    map = $('worldCanvas');
  let stage = stages[0];
  function showBattle(index) {
    stage = stages[index];
    canvas.setAttribute('aria-label', `${stage.width}열 ${stage.height}행 가상 지뢰밭`);
    $('world').classList.add('hidden');
    $('battle').classList.remove('hidden');
    $('battleCode').textContent = 'FIELD / ' + pad(index + 1);
    $('battleTitle').textContent = stages[index].name;
    $('battleDesc').textContent = stages[index].desc;
  }
  function showWorld(campaign) {
    $('world').classList.remove('hidden');
    $('battle').classList.add('hidden');
    $('worldStats').innerHTML =
      stat('전장 확보', `${campaign.completed} / ${stages.length}`) +
      stat('대기 인원', campaign.queue.length) +
      stat('누적 사망', campaign.dead.length, true) +
      stat('이동 명령', campaign.commands);
    $('stageList').innerHTML = stages
      .map(
        (s, i) =>
          `<button class="stage" data-stage="${i}" ${i !== campaign.completed || campaign.ended ? 'disabled' : ''}><span class="num">${pad(i + 1)}</span><span><b>${s.name}</b><small>${s.region}</small></span><span class="state">${i < campaign.completed ? '완료' : i === campaign.completed ? '진입 ›' : '잠김'}</span></button>`,
      )
      .join('');
    $('stageList')
      .querySelectorAll('button')
      .forEach((b) => (b.onclick = () => enterStage(+b.dataset.stage)));
  }
  function refreshBattle(field, campaign, movement) {
    if (!field) return;
    const busy = Boolean(movement);
    const quiet = movement?.phase === 'loss' || movement?.phase === 'escortReturn';
    const known = field.tiles.filter((t) => t.checked && t.kind === 'valid').length;
    $('battleStats').innerHTML =
      stat('대기 인원', campaign.queue.length) +
      stat('전장 사망', field.dead.length, true) +
      stat('안전 확인', known) +
      stat('지뢰 총량', '?');
    const p = movement?.person ?? campaign.queue[0];
    $('prisoner').innerHTML = p
      ? `<div class="portrait">${portrait(p)}</div><div><small>포로 / ${String(p.id).padStart(4, '0')}</small><b>${p.name}</b><small>${p.age}세 · ${quiet ? '기록 종료' : busy ? '이동 중' : '대기 중'}</small></div>`
      : '<div class="muted">대기 인원 없음</div>';
    $('message').textContent = field.last;
    $('logCount').textContent = field.log.length + '건';
    $('log').innerHTML = field.log.length
      ? field.log
          .slice(0, 80)
          .map((e) => `<div class="entry ${e.kind}"><time>${pad(e.n)}</time>${e.text}</div>`)
          .join('')
      : '<div class="entry muted">아직 기록된 이동이 없습니다.</div>';
    $('back').disabled = busy;
    $('quitBattle').disabled = busy;
    $('restart').disabled = busy;
    $('speed').disabled = busy;
    $('fieldBanner').textContent = quiet
      ? '현장 기록 / 명령 대기'
      : busy
        ? '이동 중 / 명령 대기'
        : '북쪽 경계까지 이어지는 경로를 찾으십시오.';
  }
  function cleared(field, campaign) {
    const s = stages[field.index];
    showModal(
      `<span class="eyebrow">SECTOR CLEARED / ${pad(field.index + 1)}</span><h2>전장 확보</h2><p>북쪽 경계로 이어지는 길이 확인되었습니다.\n생존 포로가 다음 전장에 합류합니다. 새 포로 ${s.reinforce}명은 생존자 명단 뒤에 배정됩니다.</p><div class="stats">${stat('이번 전장 사망', field.dead.length, true)}${stat('누적 사망', campaign.dead.length, true)}${stat('대기 인원', campaign.queue.length)}${stat('확보한 전장', campaign.completed + ' / ' + stages.length)}</div><p class="endline">지도 위의 한 칸은 더 이상 비어 있지 않습니다.</p><div class="actions"><button id="continue">전선 지도로</button></div>`,
    );
    $('continue').onclick = () => {
      hideModal();
      goBack();
    };
  }
  function ending(campaign, reason) {
    const complete = reason === 'complete',
      exhausted = reason === 'exhausted';
    showModal(
      `<span class="eyebrow">CAMPAIGN RECORD / CLOSED</span><h2>${complete ? '작전 성공' : exhausted ? '작전 실패' : '작전 중단'}</h2><p>${complete ? '적국의 수도 방어선을 통과했습니다.\n작전 보고서에는 성공이라고 기록됩니다.' : exhausted ? '더 이상 내보낼 사람이 없습니다.' : '더 이상 이동 명령을 내리지 않았습니다.'}</p><div class="stats">${stat('전장 확보', campaign.completed + ' / ' + stages.length)}${stat('전체 투입 가능 인원', campaign.serial)}${stat('누적 사망', campaign.dead.length, true)}${stat('생존 인원', campaign.queue.length)}</div><p class="endline">${complete ? '당신이 확보한 것은 무엇입니까?' : '살아 있는 사람은 아직 숫자가 아닙니다.'}</p><div class="memorial">${campaign.dead.length ? campaign.dead.map((p) => `${p.name} · ${p.age}세 · ${stages[p.stage].name}`).join('<br>') : '기록된 사망자 없음'}</div><div class="actions"><button id="review" class="quiet">기록 지도</button><button id="newGame">새 캠페인</button></div>`,
    );
    $('review').onclick = () => {
      hideModal();
      goBack();
    };
    $('newGame').onclick = reset;
  }
  function confirmQuit() {
    if (!canQuit()) return;
    showModal(
      `<span class="eyebrow">ORDER / CANCEL</span><h2>작전을 중단하시겠습니까?</h2><p>아직 대기 중인 사람들에게 더 이상 명령을 내리지 않습니다.</p><div class="actions"><button id="cancelQuit" class="quiet">돌아가기</button><button id="confirmQuit" class="danger">중단</button></div>`,
    );
    $('cancelQuit').onclick = hideModal;
    $('confirmQuit').onclick = quit;
  }
  function confirmRepeat(onRepeat) {
    showModal(
      `<span class="eyebrow">KNOWN HAZARD</span><h2>이미 확인된 지뢰밭</h2><p>이 칸은 폭발 후에도 위험 구역으로 남습니다. 같은 칸에 사람을 보내도 안전해지지 않습니다.</p><div class="actions"><button id="cancelRepeat">취소</button><button id="repeat" class="danger">명령 재발행</button></div>`,
    );
    $('cancelRepeat').onclick = hideModal;
    $('repeat').onclick = () => {
      hideModal();
      onRepeat();
    };
  }
  canvas.addEventListener('pointermove', (e) => {
    setHover(hitTile(coords(e, canvas), stage));
  });
  canvas.addEventListener('pointerleave', () => {
    setHover(-1);
  });
  canvas.addEventListener('click', (e) => click(hitTile(coords(e, canvas), stage)));
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    addFlag(hitTile(coords(e, canvas), stage));
  });
  map.addEventListener('click', (e) => {
    let p = coords(e, map);
    let i = stages.findIndex((s) => Math.hypot(p.x - s.x, p.y - s.y) < 32);
    if (i >= 0) enterStage(i);
  });
  function showMute() {
    const enabled = !audio.settings.muted;
    $('audio').textContent = enabled ? '소리 켜짐' : '소리 꺼짐';
    $('audio').setAttribute('aria-pressed', String(enabled));
  }
  audio.onStatus = () => {
    $('audioStatus').textContent = audio.diagnosticText();
    if (audio.settings.muted) return;
    const audibleLoop = ['music', 'ambience'].some(
      channel => audio.status[channel] === '재생 중' && audio.settings[channel] > 0
    );
    let label = '소리 상태 확인';
    if (!audio.unlocked) label = '소리 입력 대기';
    else if (!audio.scene) label = '장면 정적';
    else if (audibleLoop) label = '소리 켜짐';
    $('audio').textContent = label;
  };
  $('retryAudio').onclick = () => {
    audio.unlock();
    audio.playEffect('safe');
  };
  showMute();
  audio.onStatus();
  // Browsers require a user gesture even when an enabled preference was restored.
  const unlock = () => audio.unlock();
  document.addEventListener('click', unlock, { capture: true, once: true });
  document.addEventListener('keydown', unlock, { capture: true, once: true });
  $('audio').onclick = () => {
    audio.setMuted(!audio.settings.muted);
    if (!audio.settings.muted) {
      audio.unlock();
      audio.playEffect('safe');
    }
    showMute();
    audio.onStatus();
  };
  for (const channel of ['music', 'ambience', 'sfx']) {
    const slider = $(channel);
    const output = slider.parentElement.querySelector('output');
    slider.value = Math.round(audio.settings[channel] * 100);
    output.value = slider.value + '%';
    slider.oninput = () => {
      audio.setLevel(channel, Number(slider.value) / 100);
      output.value = slider.value + '%';
    };
  }
  $('speed').onclick = () => {
    if (isBusy()) return;
    const speed = changeSpeed();
    $('speed').textContent = `속도 ${speed}×`;
  };
  $('back').onclick = goBack;
  $('quitWorld').onclick = confirmQuit;
  $('quitBattle').onclick = confirmQuit;
  $('restart').onclick = () => {
    if (isBusy()) return;
    showModal(
      '<span class="eyebrow">RESET</span><h2>새 캠페인</h2><p>현재 캠페인의 기록이 지워집니다.</p><div class="actions"><button id="cancelReset" class="quiet">취소</button><button id="doReset">초기화</button></div>',
    );
    $('cancelReset').onclick = hideModal;
    $('doReset').onclick = reset;
  };
  return {
    showBattle,
    showWorld,
    refreshBattle,
    cleared,
    ending,
    confirmRepeat,
    hideModal,
    setCameraLabel: (text) => {
      $('cameraLabel').textContent = text;
    },
  };
}
