import assert from 'node:assert/strict';
import test from 'node:test';
import { GameAudio } from '../src/audio.js';

const catalog = {
  world: { music: 'map.ogg', ambience: 'wind.ogg' },
  field: { music: 'field.ogg', ambience: 'wind.ogg' },
  effects: { step: 'step.wav', explosion: 'blast.ogg', gunshot: 'gunshot.ogg', fear: 'fear.ogg' },
};

function mixer() {
  const audio = new GameAudio(catalog);
  const created = [];
  audio.media = (path) => {
    const media = {
      path,
      plays: 0,
      pauses: 0,
      volume: 1,
      loop: false,
      play() {
        this.plays++;
        return Promise.resolve();
      },
      pause() {
        this.pauses++;
      },
    };
    created.push(media);
    return media;
  };
  audio.setScene('world');
  audio.setMuted(false);
  return { audio, created };
}

test('music, ambience and effects honor their own levels and do not stack', () => {
  const { audio, created } = mixer();
  assert.equal(created.length, 0);
  audio.unlock();
  audio.unlock();
  audio.playEffect('step');
  audio.playEffect('step');
  assert.equal(created.length, 3);
  const [music, wind, step] = created;
  audio.setLevel('music', 0.2);
  audio.setLevel('ambience', 0.4);
  audio.setLevel('sfx', 0.6);
  assert.deepEqual(
    created.map((m) => m.volume),
    [0.2, 0.4, 0.6],
  );
  assert.deepEqual(
    created.map((m) => m.loop),
    [true, true, false],
  );
  assert.ok(created.every((m) => m.plays === 1));

  step.onended();
  audio.playEffect('step');
  audio.setScene('field');
  assert.equal(music.pauses, 1);
  assert.equal(wind.pauses, 0);
  assert.equal(created[3].pauses, 1);
  assert.equal(created[4].path, 'field.ogg');
  audio.setScene(null);
  assert.equal(wind.pauses, 1);
  assert.equal(created[4].pauses, 1);
  audio.playEffect('step');
  assert.equal(created.length, 5);
  audio.setScene('field');
  audio.setMuted(true);
  assert.equal(audio.loops.size, 0);
  assert.equal(audio.effects.size, 0);
});

test('late cue events cannot restart or remove a replacement after mute', () => {
  const { audio, created } = mixer();
  audio.unlock();
  audio.playEffect('step');
  const first = created.at(-1);
  audio.setMuted(true);
  audio.setMuted(false);
  audio.playEffect('step');
  first.onerror();
  first.onended();
  assert.equal(audio.effects.get('step').media, created.at(-1));
  const replacement = created.at(-1);
  const count = created.length;
  replacement.onerror();
  replacement.onerror();
  assert.equal(created.length, count);
  assert.equal(audio.effects.has('step'), false);
  assert.match(audio.diagnosticText(), /step.wav · 재생 실패/);
});

test('invalid or unavailable storage allows play with sane volume defaults', (t) => {
  const key = 'localStorage';
  const original = Object.getOwnPropertyDescriptor(globalThis, key);
  t.after(() => {
    if (original) Object.defineProperty(globalThis, key, original);
    else delete globalThis[key];
  });
  let value = 'broken';
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: {
      getItem() {
        return value;
      },
      setItem() {
        throw Error('read only');
      },
    },
  });
  assert.equal(new GameAudio().settings.muted, true);
  value = JSON.stringify({ muted: false, music: 2, sfx: -1, ambience: 'x' });
  const audio = new GameAudio();
  assert.deepEqual(audio.settings, { muted: false, music: 1, ambience: 0.5, sfx: 0 });
  audio.setLevel('music', 0.6);
  assert.equal(audio.settings.music, 0.6);
});

test('diagnostics distinguish a rejected start, decoder failure and successful retry', async () => {
  const { audio } = mixer();
  let reject = true;
  audio.media = () => ({
    pause() {},
    play() {
      return reject ? Promise.reject(new DOMException('blocked', 'NotAllowedError')) : Promise.resolve();
    },
  });
  assert.match(audio.diagnosticText(), /사용자 입력 대기/);
  audio.unlock();
  await Promise.resolve();
  assert.match(audio.diagnosticText(), /재생 거부/);
  reject = false;
  audio.unlock();
  await Promise.resolve();
  assert.match(audio.diagnosticText(), /음악 50% · 재생 중/);
  const media = audio.loops.get('music').media;
  media.error = {code: 3};
  media.onerror();
  assert.match(audio.diagnosticText(), /디코딩 오류/);
  audio.setMuted(true);
  assert.equal(audio.diagnosticText(), '음소거');
});


test('a failed explosion uses the gunshot once, then gives way to fear and silence', () => {
  const { audio, created } = mixer();
  audio.unlock();
  audio.playIncident();
  const blast = created.at(-1);
  assert.equal(blast.path, 'blast.ogg');
  blast.error = { code: 3 };
  blast.onerror();
  const shot = created.at(-1);
  assert.equal(shot.path, 'gunshot.ogg');
  blast.onerror();
  assert.equal(created.at(-1), shot);
  audio.advanceIncident(230);
  assert.equal(shot.pauses, 1);
  const fear = created.at(-1);
  assert.equal(fear.path, 'fear.ogg');
  audio.advanceIncident(650);
  assert.equal(fear.pauses, 1);
  assert.equal(audio.effects.size, 0);
  assert.equal(audio.loops.size, 0);
});
