import { stages } from './maps.js';
const $ = (id) => document.getElementById(id);
const stat = (label, value, loss = false) =>
  `<div class="stat ${loss ? 'loss' : ''}"><small>${label}</small><b>${value}</b></div>`;
const pad = (n) => String(n).padStart(2, '0');
function showModal(html) {
  $('modalContent').innerHTML = html;
  $('modalContent').querySelector('h2').id = 'dialogHeading';
  $('app').inert = true;
  $('modal').classList.remove('hidden');
  $('modalContent').querySelector('button')?.focus();
}
function hideModal() {
  $('app').inert = false;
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
  startIntro,
  openMap,
  pauseForQuit,
  stageAt,
  tileAt,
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
  function showView(active) {
    for (const id of ['titleScreen', 'intro', 'world', 'battle'])
      $(id).classList.toggle('hidden', id !== active);
    $('restart').classList.toggle('hidden', active === 'titleScreen' || active === 'intro');
  }
  function showTitle() {
    showView('titleScreen');
    $('titleHeading').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function showIntro() {
    showView('intro');
    $('introHeading').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  $('startCampaign').onclick = startIntro;
  $('introBack').onclick = reset;
  $('openMap').onclick = openMap;
  $('titleVolume').onclick = () => {
    const mixer = document.querySelector('details.mixer');
    mixer.open = true;
    mixer.querySelector('summary').focus();
  };

  function showBattle(index) {
    const stage = stages[index];
    canvas.setAttribute('aria-label', `${stage.width}열 ${stage.height}행 가상 지뢰밭`);
    showView('battle');
    $('battleCode').textContent = 'FIELD / ' + pad(index + 1);
    $('battleTitle').textContent = stages[index].name;
    $('battleDesc').textContent = stages[index].desc;
  }
  function showWorld(campaign) {
    showView('world');
    $('worldHeading').focus({ preventScroll: true });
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
    const waiting = movement?.phase === 'hesitation';
    const known = field.tiles.filter((t) => t.checked && t.kind === 'valid').length;
    $('battleStats').innerHTML =
      stat('대기 인원', campaign.queue.length) +
      stat('전장 사망', field.dead.length, true) +
      stat('안전 확인', known) +
      stat('지뢰 총량', '?');
    const p = movement?.person ?? campaign.queue[0];
    $('prisoner').innerHTML = p
      ? `<div><small>포로 / ${String(p.id).padStart(4, '0')}</small><b>${p.name}</b><small>${p.age}세 · ${quiet ? '기록 종료' : waiting ? '멈춤' : busy ? '이동 중' : '대기 중'}</small></div>`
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
    $('restart').disabled = busy;
    $('speed').disabled = busy;
    setFieldPhase(movement?.phase);
  }
  function setFieldPhase(phase) {
    const text = {
      hesitation: '포로가 잠시 멈춰 섰습니다.',
      loss: '현장 기록 / 신호 끊김',
      escortReturn: '현장 기록 / 호위병 귀환',
      out: '이동 중 / 명령 대기',
      win: '북쪽 경계 도달',
    }[phase] ?? '북쪽 경계까지 이어지는 경로를 찾으십시오.';
    if ($('fieldBanner').textContent !== text) $('fieldBanner').textContent = text;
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
    const { title, summary, closing } = {
      complete: {
        title: '작전 성공',
        summary: '수도 방어선을 통과했습니다. 작전 보고서는 성공으로 끝나지만, 돌아오지 못한 사람들의 이름은 남습니다.',
        closing: '전선은 움직였습니다. 돌아오지 못한 사람들의 시간은 그 자리에 남았습니다.',
      },
      exhausted: {
        title: '작전 실패',
        summary: '더 이상 전장에 내보낼 포로가 없습니다. 북쪽에 닿지 못한 길 위에 사망 기록이 남았습니다.',
        closing: '지도에는 미확보 구역으로, 이 기록에는 사람들의 이름으로 남습니다.',
      },
      stopped: {
        title: '작전 중단',
        summary: '전진 명령을 중단했습니다. 살아남은 사람들은 더 이상 이 작전에 투입되지 않습니다.',
        closing: '명령은 멈췄고, 그때까지의 기록은 남았습니다.',
      },
    }[reason];
    const memorial = campaign.dead.length
      ? `<ul>${campaign.dead.map(p => `<li>${p.name} · ${p.age}세 · ${stages[p.stage].name}</li>`).join('')}</ul>`
      : '<p>기록된 사망자 없음</p>';
    showModal(
      `<div class="ending-brand">Mine Sweeper · A CAMPAIGN OF SILENCE</div><h2>${title}</h2><p>${summary}</p><div class="stats">${stat('전장 확보', campaign.completed + ' / ' + stages.length)}${stat('전체 인원', campaign.serial)}${stat('누적 사망', campaign.dead.length, true)}${stat('생존 인원', campaign.queue.length)}</div><p class="endline">${closing}</p><h3 class="memorial-title">추모 명단</h3><div class="memorial">${memorial}</div><div class="actions"><button id="review" class="quiet">기록 지도</button><button id="returnTitle">타이틀로</button></div>`,
    );
    $('review').onclick = () => {
      hideModal();
      goBack();
    };
    $('returnTitle').onclick = reset;
  }
  function confirmQuit() {
    if (!canQuit()) return;
    const trigger = document.activeElement;
    pauseForQuit(true);
    showModal(
      '<span class="eyebrow">ORDER / CANCEL</span><h2>작전을 중단하시겠습니까?</h2><p>이 명령 이후로 누구도 전장에 내보내지 않습니다.</p><div class="actions"><button id="cancelQuit" class="quiet">돌아가기</button><button id="confirmQuit" class="danger">중단</button></div>',
    );
    $('cancelQuit').onclick = () => {
      hideModal();
      pauseForQuit(false);
      trigger?.focus();
    };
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
    setHover(tileAt(coords(e, canvas)));
  });
  canvas.addEventListener('pointerleave', () => {
    setHover(-1);
  });
  canvas.addEventListener('click', (e) => click(tileAt(coords(e, canvas))));
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    addFlag(tileAt(coords(e, canvas)));
  });
  map.addEventListener('click', (e) => {
    let p = coords(e, map);
    const i = stageAt(p);
    if (i >= 0) enterStage(i);
  });
  function showMute() {
    const enabled = !audio.settings.muted;
    $('audio').textContent = enabled ? '소리 켜짐' : '소리 꺼짐';
    $('audio').setAttribute('aria-pressed', String(enabled));
  }
  audio.onStatus = () => {
    $('audioStatus').textContent = audio.diagnosticText();
    $('audio').setAttribute('aria-pressed', String(!audio.settings.muted));
    if (audio.settings.muted) {
      $('audio').textContent = '소리 꺼짐';
      return;
    }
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
    audio.retry();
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
  const localInput = $('localAudio');
  localInput.onchange = () => {
    const { loaded, rejected } = audio.loadLocal(localInput.files);
    const messages = [];
    if (loaded.length) messages.push(`불러옴 · ${loaded.join(', ')}`);
    if (rejected.length) messages.push(`지원 파일명 또는 내용 확인 · ${rejected.join(', ')}`);
    if (messages.length) $('localAudioStatus').textContent = messages.join(' / ');
    $('clearLocalAudio').disabled = audio.local.size === 0;
    localInput.value = '';
  };
  $('clearLocalAudio').onclick = () => {
    audio.clearLocal();
    $('localAudioStatus').textContent = '내장 음원을 사용합니다.';
    $('clearLocalAudio').disabled = true;
  };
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
    showTitle,
    showIntro,
    showBattle,
    showWorld,
    refreshBattle,
    cleared,
    ending,
    confirmRepeat,
    hideModal,
    setFieldPhase,
  };
}
