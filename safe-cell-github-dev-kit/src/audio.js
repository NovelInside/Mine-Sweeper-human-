let sound = false;
let audioCtx;
export function toggleSound() {
  sound = !sound;
  if (sound) playSound('safe');
  return sound;
}
export function playSound(kind) {
  if (!sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    let t = audioCtx.currentTime,
      o = audioCtx.createOscillator(),
      g = audioCtx.createGain();
    o.type = kind === 'loss' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(kind === 'loss' ? 85 : kind === 'safe' ? 310 : 120, t);
    o.frequency.exponentialRampToValueAtTime(
      kind === 'loss' ? 35 : kind === 'safe' ? 260 : 80,
      t + 0.35,
    );
    g.gain.setValueAtTime(kind === 'loss' ? 0.12 : 0.025, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g).connect(audioCtx.destination);
    o.start(t);
    o.stop(t + 0.52);
  } catch (e) {}
}
