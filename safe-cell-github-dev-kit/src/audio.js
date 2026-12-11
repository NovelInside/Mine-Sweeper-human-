import { tracks } from '../assets/audio/tracks.js';

const storageKey = 'safe-cell.audio.v1';
const defaults = { muted: true, music: 0.5, ambience: 0.5, sfx: 0.7 };
const loopChannels = ['music', 'ambience'];

function savedSettings() {
  const settings = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved?.muted === 'boolean') settings.muted = saved.muted;
    for (const channel of [...loopChannels, 'sfx']) {
      if (Number.isFinite(saved?.[channel]))
        settings[channel] = Math.max(0, Math.min(1, saved[channel]));
    }
  } catch {
    /* Storage may be disabled or contain an older, invalid entry. */
  }
  return settings;
}

export class GameAudio {
  constructor(
    catalog = typeof EMBEDDED_AUDIO_TRACKS === 'undefined' ? tracks : EMBEDDED_AUDIO_TRACKS,
  ) {
    this.catalog = catalog;
    this.settings = savedSettings();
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
    return reason[media.error?.code] ?? (error?.name === 'NotAllowedError' ? '재생 거부' : '재생 실패');
  }

  diagnosticText() {
    if (this.settings.muted) return '음소거';
    if (!this.unlocked) return '사용자 입력 대기';
    if (!this.scene) return '장면 정적';
    return Object.entries({music: '음악', ambience: '환경음', sfx: '효과음'}).map(
      ([key, label]) => label + ' ' + Math.round(this.settings[key] * 100) + '% · ' + this.status[key]
    ).join(' / ');
  }

  save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(this.settings));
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
    this.stopEffects();
    this.syncLoops();
    this.onStatus?.();
  }

  media(path) {
    const base = new URL('./assets/audio/', document.baseURI);
    return new Audio(new URL(path, base).href);
  }

  syncLoops() {
    for (const channel of loopChannels) {
      const path = this.unlocked && !this.settings.muted && this.catalog[this.scene]?.[channel];
      const current = this.loops.get(channel);
      if (current && current.path !== path) {
        current.media.pause();
        this.loops.delete(channel);
      }
      if (!path) {
        this.report(channel, '대기');
        continue;
      }
      if (current?.path === path) {
        current.media.volume = this.settings[channel];
        continue;
      }
      const media = this.media(path);
      media.loop = true;
      media.volume = this.settings[channel];
      this.loops.set(channel, { path, media });
      this.report(channel, '로딩');
      const failed = (error) => {
        if (this.loops.get(channel)?.media !== media) return;
        this.loops.delete(channel);
        this.report(channel, this.playbackError(media, error));
      };
      media.onerror = failed;
      media.onwaiting = () => {
        if (this.loops.get(channel)?.media === media) this.report(channel, '버퍼링');
      };
      media.onplaying = () => {
        if (this.loops.get(channel)?.media === media) this.report(channel, '재생 중');
      };
      media.play().then(media.onplaying, failed);
    }
  }

  stopEffects() {
    for (const cue of this.effects.values()) cue.stop();
    this.effects.clear();
    this.report('sfx', '대기');
  }

  playEffect(kind) {
    if (
      !this.unlocked ||
      this.settings.muted ||
      !this.scene ||
      !this.settings.sfx ||
      this.effects.has(kind)
    )
      return;
    const path = this.catalog.effects[kind];
    if (path) {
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
        this.report('sfx', this.playbackError(media, error) + ' · 합성음 대체 시도');
        this.synth(kind);
      };
      media.onerror = fallback;
      media.play().catch(fallback);
    } else this.synth(kind);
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
