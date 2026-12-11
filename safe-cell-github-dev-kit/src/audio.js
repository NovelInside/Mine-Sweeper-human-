import { tracks } from '../assets/audio/tracks.js';

const storageKey = 'safe-cell.audio.v1';
const defaults = { muted: true, music: 0.5, ambience: 0.5, sfx: 0.7 };
const loopChannels = ['music', 'ambience'];
const localNames = new Set([
  'world_music.ogg', 'field_music.ogg', 'ending_music.ogg', 'step.ogg',
  'explosion.ogg', 'fear.ogg', 'gunshot.ogg', 'wind.ogg', 'cloth.ogg',
]);

function savedSettings() {
  const settings = { ...defaults };
  let mutePreference = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved?.muted === 'boolean') {
      mutePreference = true;
      settings.muted = saved.muted;
    }
    for (const channel of [...loopChannels, 'sfx']) {
      if (Number.isFinite(saved?.[channel]))
        settings[channel] = Math.max(0, Math.min(1, saved[channel]));
    }
  } catch {
    /* Storage may be disabled or contain an older, invalid entry. */
  }
  return { settings, mutePreference };
}

export class GameAudio {
  constructor(
    catalog = typeof EMBEDDED_AUDIO_TRACKS === 'undefined' ? tracks : EMBEDDED_AUDIO_TRACKS,
  ) {
    this.catalog = catalog;
    Object.assign(this, savedSettings());
    this.local = new Map();
    this.invalidLocal = new Set();
    this.errors = new Map();
    this.scene = null;
    this.status = { music: '대기', ambience: '대기', sfx: '대기' };
    this.unlocked = false;
    this.loops = new Map();
    this.effects = new Map();
  }

  report(channel, message) {
    this.status[channel] = message;
    this.onStatus?.();
  }

  playbackError(media, error) {
    const reason = { 2: '네트워크 오류', 3: '디코딩 오류', 4: '지원되지 않는 음원' };
    const code = media.error?.code;
    if (reason[code]) return `${reason[code]} (코드 ${code})`;
    return error?.name === 'NotAllowedError' ? '재생 거부 (NotAllowedError)'
      : `재생 실패${error?.name ? ' (' + error.name + ')' : ''}`;
  }

  diagnosticText() {
    if (this.settings.muted) return '음소거';
    const details = !this.unlocked ? '사용자 입력 대기'
        : !this.scene && !this.incident ? '장면 정적'
          : Object.entries({ music: '음악', ambience: '환경음', sfx: '효과음' }).map(
            ([key, label]) => label + ' ' + Math.round(this.settings[key] * 100) + '% · ' + this.status[key],
          ).join(' / ');
    return [details, ...this.errors.values()].join(' / ');
  }

  noteFailure(key, path, media, error) {
    const localName = [...this.local].find(([, url]) => url === path)?.[0];
    const source = localName ? `로컬 ${localName}`
      : path.startsWith('data:') ? '내장 음원' : path;
    const channel = { music: '음악', ambience: '환경음' }[key] ?? '효과음';
    this.errors.set(key, `${channel} · ${source} · ${this.playbackError(media, error)}`);
    if (localName && error?.name !== 'NotAllowedError') this.invalidLocal.add(path);
    this.onStatus?.();
    return this.invalidLocal.has(path);
  }

  localPath(name) {
    const path = this.local.get(name);
    return this.invalidLocal.has(path) ? undefined : path;
  }

  loadLocal(files) {
    const loaded = [], rejected = [], retired = [];
    for (const file of files) {
      const name = file.name.toLowerCase();
      if (!localNames.has(name) || !file.size) {
        rejected.push(file.name);
        continue;
      }
      const path = URL.createObjectURL(file);
      if (this.local.has(name)) retired.push(this.local.get(name));
      this.local.set(name, path);
      loaded.push(name);
    }
    if (loaded.length) this.updateLocal(retired);
    return { loaded, rejected };
  }

  clearLocal() {
    const retired = [...this.local.values()];
    this.local.clear();
    this.updateLocal(retired);
  }

  updateLocal(retired) {
    this.stopEffects();
    this.errors.clear();
    this.syncLoops();
    for (const path of retired) {
      URL.revokeObjectURL(path);
      this.invalidLocal.delete(path);
    }
    this.onStatus?.();
  }

  retry() {
    this.errors.clear();
    this.invalidLocal.clear();
    this.unlock();
  }

  startCampaign() {
    this.unlock();
    if (!this.mutePreference) this.setMuted(false);
  }

  save() {
    try {
      const { muted, ...levels } = this.settings;
      localStorage.setItem(storageKey, JSON.stringify(this.mutePreference ? { muted, ...levels } : levels));
    } catch {
      /* Session settings still apply. */
    }
  }

  unlock() {
    this.unlocked = true;
    if (this.context?.state === 'suspended') this.context.resume().catch(() => {});
    this.syncLoops();
    this.onStatus?.();
  }

  setMuted(muted) {
    this.mutePreference = true;
    this.settings.muted = muted;
    this.save();
    if (muted) this.stopEffects();
    this.syncLoops();
    this.onStatus?.();
  }

  setLevel(channel, level) {
    if (!Object.hasOwn(defaults, channel) || channel === 'muted' || !Number.isFinite(level)) return;
    this.settings[channel] = Math.max(0, Math.min(1, level));
    this.save();
    if (channel === 'sfx') {
      if (this.sfxGain) this.sfxGain.gain.value = this.settings.sfx;
      for (const cue of this.effects.values()) {
        if (cue.media) cue.media.volume = this.settings.sfx;
      }
    } else this.syncLoops();
    this.onStatus?.();
  }

  setScene(scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.incident = null;
    this.stopEffects();
    this.syncLoops();
    this.onStatus?.();
  }

  media(path) {
    const base = new URL('./assets/audio/', document.baseURI);
    return new Audio(new URL(path, base).href);
  }

  syncLoops() {
    const shouldLoop = this.scene !== 'ending';
    for (const channel of loopChannels) {
      const slot = channel === 'music' ? `${this.scene}_music.ogg` : 'wind.ogg';
      const defaults = this.catalog[this.scene];
      const override = channel === 'music' || shouldLoop ? this.localPath(slot) : undefined;
      const path = this.scene && this.unlocked && !this.settings.muted &&
        (override ?? defaults?.[channel]);
      const current = this.loops.get(channel);
      if (current && (current.path !== path || current.media.loop !== shouldLoop)) {
        current.media.pause();
        this.loops.delete(channel);
      }
      if (!path) {
        this.report(channel, '대기');
        continue;
      }
      if (this.loops.get(channel) === current && current?.path === path) {
        current.media.volume = this.settings[channel];
        continue;
      }
      const media = this.media(path);
      media.loop = shouldLoop;
      media.volume = this.settings[channel];
      this.loops.set(channel, { path, media });
      this.report(channel, '로딩');
      const failed = (error) => {
        if (this.loops.get(channel)?.media !== media) return;
        this.loops.delete(channel);
        media.pause();
        this.report(channel, '오류');
        if (this.noteFailure(channel, path, media, error)) this.syncLoops();
      };
      media.onerror = failed;
      media.onwaiting = () => {
        if (this.loops.get(channel)?.media === media) this.report(channel, '버퍼링');
      };
      media.onplaying = () => {
        if (this.loops.get(channel)?.media === media) this.report(channel, '재생 중');
      };
      media.onended = () => {
        if (this.loops.get(channel)?.media === media) this.report(channel, '재생 완료');
      };
      media.play().then(media.onplaying, failed);
    }
  }

  stopEffects() {
    for (const cue of this.effects.values()) cue.stop();
    this.effects.clear();
    this.report('sfx', '대기');
  }

  playIncident() {
    this.setScene(null);
    this.incident = { fear: false };
    this.playEffect('explosion', true);
  }

  advanceIncident(elapsed) {
    if (!this.incident) return;
    if (elapsed >= 650) {
      this.stopEffects();
      this.incident = null;
      this.onStatus?.();
    } else if (elapsed >= 230 && !this.incident.fear) {
      this.incident.fear = true;
      this.effects.get('explosion')?.stop();
      this.effects.delete('explosion');
      this.playEffect('fear', true);
    }
  }

  playEffect(kind, duringIncident = false) {
    if (
      !this.unlocked ||
      this.settings.muted ||
      (!this.scene && !(duringIncident && this.incident)) ||
      !this.settings.sfx ||
      this.effects.has(kind)
    ) return;
    const local = this.localPath(`${kind}.ogg`) ??
      (kind === 'explosion' ? this.localPath('gunshot.ogg') : undefined);
    const path = local ?? this.catalog.effects[kind];
    if (!path) {
      this.synth(kind);
      return;
    }
    const media = this.media(path);
    const cue = { media, stop: () => media.pause() };
    this.effects.set(kind, cue);
    media.volume = this.settings.sfx;
    media.onended = () => {
      if (this.effects.get(kind) === cue) {
        this.effects.delete(kind);
        this.report('sfx', '재생 완료');
      }
    };
    media.onplaying = () => {
      if (this.effects.get(kind) === cue) this.report('sfx', '재생 중');
    };
    const fallback = (error) => {
      if (this.effects.get(kind) !== cue) return;
      this.effects.delete(kind);
      media.pause();
      if (this.noteFailure(kind, path, media, error)) this.playEffect(kind, duringIncident);
      else this.synth(kind);
    };
    media.onerror = fallback;
    media.play().then(media.onplaying, fallback);
  }

  synth(kind) {
    if (kind !== 'step' && kind !== 'safe') return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!this.context) {
      try {
        this.context = new AudioContext();
      } catch {
        return;
      } // Audio output is optional, including when a device is unavailable.
      this.sfxGain = this.context.createGain();
      this.sfxGain.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    this.sfxGain.gain.value = this.settings.sfx;
    const t = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.frequency.setValueAtTime(kind === 'safe' ? 310 : 120, t);
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'safe' ? 260 : 80, t + 0.35);
    envelope.gain.setValueAtTime(0.025, t);
    envelope.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    oscillator.connect(envelope);
    envelope.connect(this.sfxGain);
    const cue = {
      stop: () => {
        envelope.disconnect();
        oscillator.stop();
      },
    };
    this.effects.set(kind, cue);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      if (this.effects.get(kind) === cue) this.effects.delete(kind);
    };
    oscillator.start(t);
    oscillator.stop(t + 0.52);
  }
}
