"""Generate the original ending cue, soft blast and breath cue for PRESENTATION-FINAL."""
import math
from pathlib import Path
import random
import struct
import subprocess
import tempfile
import wave

RATE = 22050
ROOT = Path(__file__).resolve().parents[1] / "assets" / "audio"


def encode(name, duration, signal):
    with tempfile.TemporaryDirectory() as folder:
        wav_path = Path(folder) / "signal.wav"
        with wave.open(str(wav_path), "wb") as wav:
            wav.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            frames = [round(32767 * signal(i / RATE)) for i in range(round(RATE * duration))]
            wav.writeframes(struct.pack(f"<{len(frames)}h", *frames))
        subprocess.run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav_path),
            "-c:a", "libvorbis", "-q:a", "4", str(ROOT / f"{name}.ogg"),
        ], check=True)


noise = random.Random(142)
filtered = 0


def breath(t):
    global filtered
    filtered = 0.67 * filtered + 0.33 * noise.uniform(-1, 1)
    envelope = math.sin(math.pi * t / 0.30) ** 2
    voice = math.sin(math.tau * (224 * t - 98 * t * t))
    return envelope * (0.14 * filtered + 0.048 * voice)


def blast(t):
    low = math.sin(math.tau * (81 * t - 132 * t * t))
    return min(t / 0.008, 1) * math.exp(-25 * t) * (0.28 * low + 0.065 * noise.uniform(-1, 1))


def ending(t):
    fade = min(t / 1.4, (12 - t) / 3.2, 1)
    lower = math.sin(math.tau * 48.999 * t) + 0.28 * math.sin(math.tau * 98.0 * t)
    upper = math.sin(math.tau * 73.416 * t) * math.exp(-0.16 * t)
    return fade * (0.06 * lower + 0.038 * upper)


if __name__ == "__main__":
    encode("explosion", 0.19, blast)
    encode("fear", 0.30, breath)
    encode("ending_music", 12.0, ending)
