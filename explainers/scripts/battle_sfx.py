"""Foley for the Job Fight battles (no music, so the hits have to carry it).
    python scripts/battle_sfx.py   -> public/sfx/bt-*.wav   (synthesized, deterministic)"""
import os, wave
import numpy as np
SR = 48000
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "sfx")
rng = np.random.default_rng(11)
def t(d): return np.arange(int(SR * d)) / SR
def nz(d): return rng.standard_normal(int(SR * d))
def band(x, lo, hi):
    f = np.fft.rfft(x); w = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f * ((w > lo) & (w < hi)), len(x))
def sweep(f0, f1, a, curve=1.0):
    d = a[-1] if len(a) else 1
    f = f0 + (f1 - f0) * (a / d) ** curve
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def tail(x, d=1.2, lo=80, hi=3000, g=0.35):
    """cheap room: lowpassed noise shaped by the hit's envelope, smeared out."""
    a = t(len(x) / SR)
    return x + g * band(nz(len(x) / SR), lo, hi) * np.exp(-a / (d / 4)) * (a > 0.01)
def save(name, x, peak):
    x = np.tanh(x / np.max(np.abs(x)) * 1.6)
    x = x / np.max(np.abs(x)) * peak
    n = int(SR * 0.003); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    with wave.open(os.path.join(OUT, f"bt-{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())

# latex glove snap: rubber thwack + a tiny low pop
a = t(0.25)
save("snap", band(nz(0.25), 1200, 6500) * np.exp(-a * 90) + 0.8 * np.sin(2 * np.pi * 180 * a) * np.exp(-a * 60), 0.8)

# sparks: dry crackle bursts
a = t(0.9); x = np.zeros_like(a)
for k in range(70):
    p = int(rng.uniform(0, 0.8) * SR); n = int(rng.uniform(0.002, 0.012) * SR)
    x[p:p + n] += rng.standard_normal(min(n, len(x) - p)) * rng.uniform(0.3, 1)
save("spark", band(x, 1800, 11000) * np.exp(-a * 2.5), 0.7)

# live wire buzz (loopable 2.5 s): mains hum + crackle
a = t(2.5)
hum = sum(np.sign(np.sin(2 * np.pi * 60 * k * a)) / k ** 1.3 for k in (1, 2, 3, 4))
cr = np.zeros_like(a)
for k in range(160):
    p = int(rng.uniform(0, 2.45) * SR); n = int(rng.uniform(0.002, 0.02) * SR)
    cr[p:p + n] += rng.standard_normal(min(n, len(a) - p))
save("buzz", 0.5 * band(hum, 60, 3000) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * a)) + band(cr, 1500, 10000), 0.7)

# landing thud
a = t(0.6)
save("thud", sweep(90, 38, a) * np.exp(-a * 9) + 0.5 * band(nz(0.6), 100, 1400) * np.exp(-a * 22), 0.9)

# dash swoosh: band sweeps upward, fast
a = t(0.38)
sw = band(nz(0.38), 400, 9000)
save("swoosh", sw * np.exp(-((a - 0.2) / 0.08) ** 2) * (0.5 + a * 3), 0.75)

# THE hit: sub drop + crack transient + body + room
a = t(1.6)
hit = (1.3 * sweep(120, 34, a, 0.5) * np.exp(-a * 3.2)
       + 1.4 * band(nz(1.6), 1500, 9000) * np.exp(-a * 70)
       + 0.9 * band(nz(1.6), 150, 1400) * np.exp(-a * 14))
save("hit", tail(hit, 1.6), 0.95)

# hit-stop accent: metallic shing
a = t(0.7)
save("shing", sum(np.sin(2 * np.pi * f * a) * np.exp(-a * (6 + k * 2)) for k, f in enumerate((3150, 4420, 5870, 7310))) + 0.5 * band(nz(0.7), 6000, 12000) * np.exp(-a * 30), 0.55)

# bricks: a wall giving way, then debris raining
a = t(1.8); x = 1.2 * sweep(80, 30, a, 0.6) * np.exp(-a * 4)
for k in range(110):
    p = int(min(1.7, rng.exponential(0.35)) * SR); n = int(0.05 * SR)
    seg = band(rng.standard_normal(n), rng.uniform(150, 500), rng.uniform(1200, 3500)) * np.exp(-np.arange(n) / SR * 70)
    x[p:p + n] += seg[:len(x) - p] * rng.uniform(0.3, 1.1)
save("crumble", x, 0.9)

# glass: bright shards
a = t(1.4); x = 0.8 * band(nz(1.4), 3000, 12000) * np.exp(-a * 18)
for k in range(45):
    p = int(rng.exponential(0.25) * SR); f = rng.uniform(2500, 7500)
    if p >= len(a): continue
    b = a[: len(a) - p]; x[p:] += np.sin(2 * np.pi * f * b) * np.exp(-b * rng.uniform(15, 40)) * rng.uniform(0.2, 0.6)
save("glass", x, 0.6)

# defib charge whine, then the ready beep
a = t(1.4)
wh = sweep(700, 4200, a, 1.6) * np.minimum(1, a * 3) * (a < 1.15)
bp = np.sin(2 * np.pi * 2700 * a) * ((a > 1.18) & (a < 1.36))
save("charge", wh * 0.6 + bp * 0.8, 0.6)

# beam clash: rumbling roar that climbs (3 s)
a = t(3.0)
roar = (band(nz(3.0), 40, 400) * (0.6 + a / 3) + 0.5 * band(np.sign(np.sin(2 * np.pi * (55 + 25 * a) * a)), 50, 2500)
        + 0.6 * band(nz(3.0), 2500, 9000) * (0.5 + 0.5 * np.sin(2 * np.pi * 13 * a) ** 2) * a / 3)
save("clash", roar, 0.8)

# white-out boom: the biggest one, long tail
a = t(3.2)
boom = 1.5 * sweep(70, 25, a, 0.4) * np.exp(-a * 1.6) + 1.2 * band(nz(3.2), 1200, 10000) * np.exp(-a * 25) + 0.8 * band(nz(3.2), 60, 900) * np.exp(-a * 2.2)
save("boom", tail(boom, 3.0, g=0.5), 0.97)
print("ok")

# ── Job Fight #3 (mechanics) ──
# wheel gun: pneumatic impact-wrench ratchet burst (brrrt)
a = t(0.42); x = np.zeros_like(a)
for k in range(int(0.38 * 55)):
    p = int(k / 55 * SR); n = int(0.006 * SR)
    x[p:p + n] += rng.standard_normal(n) * (1 - k / 25 * 0.3)
x = band(x, 900, 9000) + 0.5 * band(nz(0.42), 200, 1400) * np.exp(-a * 3)
save("wheelgun", x * np.exp(-np.maximum(0, a - 0.3) * 30), 0.8)
# whistle: two-tone finger whistle
a = t(0.75)
f = np.where(a < 0.28, 2400 + 500 * np.minimum(1, a / 0.08), 2900 - 900 * np.clip((a - 0.28) / 0.47, 0, 1) ** 0.6) + 25 * np.sin(2 * np.pi * 7 * a)
x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, a / 0.02) * np.where(a < 0.26, 1, np.where(a < 0.3, 0.35, 1)) * np.exp(-np.maximum(0, a - 0.6) * 12)
save("whistle", x + 0.05 * band(nz(0.75), 2000, 6000), 0.6)
# engine rev: V-engine growl rising then settling
a = t(2.2)
f0 = 40 + 120 * np.clip(a / 0.6, 0, 1) ** 0.7 - 50 * np.clip((a - 0.9) / 1.0, 0, 1)
ph = 2 * np.pi * np.cumsum(f0) / SR
x = sum(np.sin(ph * h) / h for h in range(1, 9)) * (1 + 0.4 * np.sin(ph * 0.5)) + 0.3 * band(nz(2.2), 100, 2000)
save("rev", x * np.minimum(1, a / 0.05) * np.exp(-np.maximum(0, a - 1.6) * 5), 0.85)
# electric surge: rising crackle hum
a = t(1.6)
x = np.sin(2 * np.pi * np.cumsum(60 + 140 * a) / SR) * 0.6 + band(nz(1.6), 1500, 9000) * (np.abs(np.sin(2 * np.pi * 13 * a)) > 0.7) * 0.8
save("surge", x * np.minimum(1, a / 0.8), 0.75)
