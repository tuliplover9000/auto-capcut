"""Foley for the crime-scene episodes (no music): footstep, switch, swish, splat, lamp hum.
    python scripts/crime_sfx.py   -> public/sfx/crime-*.wav   (synthesized, deterministic)"""
import os, wave
import numpy as np
SR = 48000
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "sfx")
rng = np.random.default_rng(7)
def t(d): return np.arange(int(SR * d)) / SR
def band(x, lo, hi):
    f = np.fft.rfft(x); w = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f * ((w > lo) & (w < hi)), len(x))
def save(name, x, peak):
    x = x / np.max(np.abs(x)) * peak
    n = int(SR * 0.004); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    with wave.open(os.path.join(OUT, f"crime-{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
a = t(0.28); nz = lambda d: rng.standard_normal(int(SR * d))
save("step", np.sin(2 * np.pi * (85 * a - 60 * a * a)) * np.exp(-a * 26) + 0.5 * band(nz(0.28), 300, 1800) * np.exp(-a * 45), 0.8)
a = t(0.09); save("click", band(nz(0.09), 1800, 7000) * (np.exp(-a * 260) + 0.8 * np.exp(-np.abs(a - 0.035) * 400)), 0.7)
a = t(0.42); save("swish", band(nz(0.42), 500, 3600) * np.exp(-((a - 0.2) / 0.075) ** 2), 0.7)
a = t(0.2); save("splat", band(nz(0.2), 250, 2600) * np.exp(-a * 38) + 0.7 * np.sin(2 * np.pi * 210 * a) * np.exp(-a * 50), 0.7)
a = t(2.0); save("hum", sum(np.sin(2 * np.pi * 120 * k * a) / k for k in (1, 2, 3, 5)) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * a)), 0.5)
for name, f0 in (("tick", 2100), ("tock", 1500)):  # wooden wall clock
    a = t(0.22); save(name, np.sin(2 * np.pi * f0 * a) * np.exp(-a * 70) + 0.6 * np.sin(2 * np.pi * 420 * a) * np.exp(-a * 45) + 0.5 * band(nz(0.22), 900, 5000) * np.exp(-a * 160), 0.8)
a = t(0.62); beat = lambda d, g: g * np.sin(2 * np.pi * (72 * np.clip(a - d, 0, 1) - 40 * np.clip(a - d, 0, 1) ** 2)) * (a > d) * np.exp(-np.clip(a - d, 0, 1) * 17)
save("heart", beat(0.01, 1.0) + beat(0.25, 0.7), 0.85)
