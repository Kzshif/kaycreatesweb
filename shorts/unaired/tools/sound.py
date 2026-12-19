#!/usr/bin/env python3
"""The Unaired Games' sound library: every effect and ambience synthesised here, from seeded noise
and oscillators. Nothing is sampled or downloaded, so every sound is original (licences.md).

  .venv/bin/python unaired/tools/sound.py          build unaired/sound/*.wav and library.json
  .venv/bin/python unaired/tools/sound.py motif    build only these

Mono, 48 kHz, 32-bit float. The mixer pans, levels and loops them. Same seed, same file, always.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
OUT = Path(__file__).resolve().parents[1] / "sound"


# ---------------------------------------------------------------- building blocks

def t_(dur):
    return np.arange(int(dur * SR)) / SR


def rng(seed):
    return np.random.default_rng(seed)


def filt(x, kind, f, order=2):
    sos = signal.butter(order, f, btype=kind, fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def env_exp(n, tau):
    """Exponential decay over n samples with time constant tau seconds."""
    return np.exp(-np.arange(n) / (tau * SR))


def adsr(n, a, d, s, r):
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, n)
    e[:na] = np.linspace(0, 1, na, endpoint=False)
    nd = min(nd, n - na)
    e[na:na + nd] = np.linspace(1, s, nd, endpoint=False)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def place(buf, x, at):
    i = int(at * SR)
    j = min(len(buf), i + len(x))
    if j > i:
        buf[i:j] += x[: j - i]


def norm(x, peak=0.89):
    m = np.max(np.abs(x))
    return x * (peak / m) if m > 0 else x


def reverb(x, t60=1.6, mix=0.3, seed=1, bright=4500, pre=0.012):
    """Convolution with a synthetic room: exponentially decaying noise, darker as it decays."""
    r = rng(seed)
    n = int(t60 * SR)
    ir = r.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    ir = filt(ir, "low", bright)
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    wet = np.zeros(len(x) + n)
    conv = signal.fftconvolve(x, ir)
    wet[: len(conv)] = conv[: len(wet)]
    dry = np.concatenate([x, np.zeros(n)])
    return (1 - mix) * dry + mix * wet


def fade(x, fin=0.01, fout=0.05):
    n = len(x)
    a, b = int(fin * SR), int(fout * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)
    return x


def loopable(x, xf=1.5):
    """Crossfade the tail into the head so the ambience loops without a seam."""
    k = int(xf * SR)
    head, tail = x[:k], x[-k:]
    w = np.linspace(0, 1, k)
    y = x[:-k].copy()
    y[:k] = head * w + tail * (1 - w)
    return y


def bell(f, dur, ratio=3.5, index=2.2, tau=0.9, seed=0):
    """A soft FM bell: a little brass, a little glass."""
    t = t_(dur)
    idx = index * np.exp(-t / (tau * 0.4))
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * ratio * t))
    x += 0.25 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / (tau * 0.5))
    return x * np.exp(-t / tau) * adsr(len(t), 0.004, 0.05, 1, 0.05)


def wow(x, rate=0.55, depth_cents=9, seed=3):
    """Tape wow: a slow wander in pitch, by resampling against a wobbling clock."""
    n = len(x)
    t = np.arange(n) / SR
    r = rng(seed)
    dev = depth_cents / 1200 * np.log(2)
    speed = np.exp(dev * (np.sin(2 * np.pi * rate * t + r.uniform(0, 6)) * 0.7 + 0.3 * np.sin(2 * np.pi * rate * 2.3 * t)))
    pos = np.cumsum(speed)
    pos = pos / pos[-1] * (n - 1)
    return np.interp(pos, np.arange(n), x)


def murmur(dur, seed, density=1.0):
    """A crowd holding its breath: band-limited noise, amplitude stirred by slow random swells."""
    r = rng(seed)
    n = int(dur * SR)
    x = filt(r.standard_normal(n), "band", [260, 1400], 2)
    swell = filt(r.standard_normal(n), "low", 1.6, 1)
    swell = 0.55 + 0.45 * swell / (np.max(np.abs(swell)) + 1e-9)
    chatter = filt(r.standard_normal(n), "low", 7, 1)
    chatter = np.clip(0.5 + chatter / (np.max(np.abs(chatter)) + 1e-9), 0, 1) ** 2
    return x * swell * (0.6 + 0.4 * chatter) * density


def wind(dur, seed, lo=180, hi=900, gust=0.12):
    r = rng(seed)
    n = int(dur * SR)
    base = filt(r.standard_normal(n), "band", [lo, hi], 2)
    g = filt(r.standard_normal(n), "low", gust, 1)
    g = 0.5 + 0.5 * g / (np.max(np.abs(g)) + 1e-9)
    whistle = filt(r.standard_normal(n), "band", [hi * 0.9, hi * 1.25], 4) * 0.35 * g ** 2
    return (base * (0.35 + 0.65 * g)) + whistle


def brown(n, seed):
    x = np.cumsum(rng(seed).standard_normal(n))
    x = filt(x, "high", 18, 1)
    return x / (np.max(np.abs(x)) + 1e-9)


def drone(freqs, dur, seed=0, bright=900.0):
    """A held chord for the drone bed: each note a few soft partials, two slightly detuned voices
    that drift in and out of phase, slow breathing in level, darkened. No attack, no rhythm."""
    r = rng(seed)
    t = t_(dur)
    x = np.zeros(len(t))
    for i, f in enumerate(freqs):
        for k, a in ((1, 1.0), (2, 0.42), (3, 0.2), (4, 0.09)):
            for d in (-1, 1):
                det = 1 + d * r.uniform(0.0008, 0.0024)
                lfo = 0.72 + 0.28 * np.sin(2 * np.pi * r.uniform(0.03, 0.11) * t + r.uniform(0, 6.28))
                x += a * lfo * np.sin(2 * np.pi * f * k * det * t + r.uniform(0, 6.28)) / (1 + 0.4 * i)
    x = filt(x, "low", bright, 2)
    air = filt(r.standard_normal(len(t)), "band", [freqs[0] * 6, freqs[0] * 14], 2) * 0.012
    return norm(x + air, 0.5)


# ---------------------------------------------------------------- the library

def typewriter():
    """A record being typed: a run of key strikes, each a bright click on a low thunk."""
    r = rng(11)
    out = np.zeros(int(1.4 * SR))
    at = 0.0
    while at < 1.15:
        k = t_(0.05)
        click = filt(r.standard_normal(len(k)), "band", [1800, 5200], 2) * np.exp(-k / 0.004)
        thunk = np.sin(2 * np.pi * r.uniform(130, 175) * k) * np.exp(-k / 0.012) * 0.7
        place(out, (click + thunk) * r.uniform(0.6, 1.0), at)
        at += r.uniform(0.065, 0.13) + (0.12 if r.random() < 0.12 else 0)
    return norm(reverb(out, 0.35, 0.15, 12, 6000))


def burn():
    """The redaction bar burning: a soft hiss rising, embers popping."""
    r = rng(21)
    n = int(1.5 * SR)
    hiss = filt(r.standard_normal(n), "band", [2500, 9000], 2) * adsr(n, 0.25, 0.3, 0.6, 0.5) * 0.25
    pops = np.zeros(n)
    for _ in range(46):
        i = r.integers(0, n - 800)
        k = np.arange(600)
        pops[i:i + 600] += filt(r.standard_normal(600), "high", 1500, 2) * np.exp(-k / r.uniform(30, 120)) * r.uniform(0.2, 1)
    return norm(hiss + pops * adsr(n, 0.15, 0.2, 0.8, 0.4))


def stamp():
    """A rubber stamp on card over a wooden desk."""
    r = rng(31)
    k = t_(0.7)
    thump = np.sin(2 * np.pi * (95 - 30 * k) * k) * np.exp(-k / 0.06)
    body = filt(r.standard_normal(len(k)), "low", 600, 2) * np.exp(-k / 0.03) * 0.8
    slap = filt(r.standard_normal(len(k)), "band", [1500, 7000], 2) * np.exp(-k / 0.006) * 0.5
    return norm(reverb(thump + body + slap, 0.5, 0.18, 32, 3500))


MOTIF = [(293.66, 0.0), (349.23, 0.42), (329.63, 0.84), (220.0, 1.34)]  # D4 F4 E4 A3: the archive's four notes


def motif():
    """The channel's motif: four notes on a worn bell, falling to rest, with tape wow."""
    out = np.zeros(int(3.6 * SR))
    for i, (f, at) in enumerate(MOTIF):
        place(out, bell(f, 2.2 if i == 3 else 1.1, tau=1.1 if i == 3 else 0.6) * (0.8 if i < 3 else 1.0), at)
    pad = np.zeros_like(out)
    t = t_(3.0)
    pad_note = (np.sin(2 * np.pi * 110 * t) + 0.4 * np.sin(2 * np.pi * 164.8 * t)) * adsr(len(t), 0.9, 0.5, 0.7, 1.2) * 0.18
    place(pad, filt(pad_note, "low", 900), 0.5)
    return norm(wow(reverb(out + pad, 2.4, 0.38, 41, 3800)))


def motif_low():
    """The motif's first two notes an octave down, slow, half heard."""
    out = np.zeros(int(4.0 * SR))
    place(out, bell(146.83, 2.0, ratio=2.0, index=1.2, tau=1.2), 0)
    place(out, bell(174.61, 2.4, ratio=2.0, index=1.2, tau=1.4), 0.9)
    return norm(wow(reverb(filt(out, "low", 2200), 2.8, 0.45, 42, 2600), rate=0.4, depth_cents=14))


def hum():
    """A woman humming one low note under her breath: the turbines' note."""
    t = t_(2.8)
    f = 174.6 * (1 + 0.004 * np.sin(2 * np.pi * 4.6 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 1.4 for k in range(1, 12))
    x = filt(x, "low", 700, 2) + 0.3 * filt(x, "band", [220, 420], 2)
    return norm(x * adsr(len(t), 0.5, 0.3, 0.85, 0.9))


def rustle():
    """Paper slips stirred in a glass ball."""
    r = rng(51)
    n = int(1.0 * SR)
    x = np.zeros(n)
    for _ in range(70):
        i = r.integers(0, n - 2400)
        k = np.arange(2400)
        x[i:i + 2400] += filt(r.standard_normal(2400), "band", [2200, 8500], 2) * np.exp(-k / r.uniform(80, 400)) * r.uniform(0.1, 0.7)
    x += filt(r.standard_normal(n), "band", [900, 2400], 2) * 0.05
    return norm(reverb(x * adsr(n, 0.1, 0.2, 0.7, 0.3), 0.6, 0.25, 52, 5000))


def pa_hum():
    """The square's loudspeakers, switched on: mains hum and a little hiss."""
    t = t_(4.0)
    x = sum(np.sin(2 * np.pi * 60 * k * t) / k ** 1.2 for k in range(1, 7))
    x += rng(61).standard_normal(len(t)) * 0.05
    return norm(filt(x, "band", [50, 3000]) * adsr(len(t), 0.2, 0.1, 1, 0.6))


def swell():
    """One low swell under everything: the floor dropping away."""
    r = rng(71)
    t = t_(3.6)
    x = np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 82.4 * t) + 0.3 * np.sin(2 * np.pi * 110.5 * t)
    x += filt(r.standard_normal(len(t)), "low", 220) * 2.5
    e = np.sin(np.pi * np.clip(t / 3.4, 0, 1)) ** 1.6
    return norm(filt(x, "low", 400) * e)


def chime():
    """A small brass note: the key, in her hand."""
    x = bell(880, 1.6, ratio=2.76, index=1.4, tau=0.5) * 0.9
    place(x, bell(1318.5, 1.2, ratio=2.0, index=0.8, tau=0.35) * 0.3, 0)
    return norm(reverb(x, 1.4, 0.3, 81, 6000))


def steam():
    """A train's steam let off at the platform."""
    r = rng(91)
    n = int(3.2 * SR)
    x = filt(r.standard_normal(n), "band", [900, 7000], 2)
    x += filt(r.standard_normal(n), "low", 300, 2) * 0.6
    return norm(x * adsr(n, 0.12, 0.6, 0.55, 1.4))


def whistle():
    """A whistle far down the line: two tones, a long way off."""
    t = t_(2.2)
    e = adsr(len(t), 0.12, 0.2, 0.9, 0.7)
    x = sum(np.sign(np.sin(2 * np.pi * f * t)) * 0.3 + np.sin(2 * np.pi * f * t) for f in (466.2, 587.3, 698.5))
    x = filt(x, "band", [300, 1600], 2) * e
    return norm(reverb(x, 2.6, 0.6, 92, 1800))


def static():
    """The tape tearing: a burst of hiss and crackle with a sweep through it."""
    r = rng(101)
    n = int(0.8 * SR)
    hiss = filt(r.standard_normal(n), "high", 900, 2)
    crack = (r.random(n) < 0.004) * r.standard_normal(n) * 6
    k = np.arange(n) / SR
    sweep = np.sin(2 * np.pi * np.cumsum(4000 - 3600 * k / k[-1]) / SR) * 0.25
    return norm((hiss + crack + sweep) * adsr(n, 0.005, 0.1, 0.8, 0.25))


def cannon():
    """The cannon: a deep boom off the arena's walls, then its echo. The channel's signature."""
    r = rng(111)
    t = t_(5.5)
    f = 62 * np.exp(-t / 0.5) + 34
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.9)
    crack = filt(r.standard_normal(len(t)), "low", 1400, 2) * np.exp(-t / 0.05) * 1.6
    rumble = filt(r.standard_normal(len(t)), "low", 120, 2) * np.exp(-t / 1.6) * 3
    x = boom + crack + rumble
    echo = np.zeros_like(x)
    place(echo, filt(x, "low", 500)[: len(x) - int(0.62 * SR)] * 0.35, 0.62)
    return norm(reverb(x + echo, 3.8, 0.35, 112, 1400))


def whoosh():
    """A whip pan: air torn past the lens, a band of noise swept up and back down (a state-variable filter)."""
    r = rng(131)
    n = int(0.55 * SR)
    u = np.arange(n) / (n - 1)
    x = r.standard_normal(n)
    fc = 260 + 3100 * np.sin(np.pi * u) ** 2
    q = 1.7
    lp = bp = 0.0
    y = np.zeros(n)
    for i in range(n):
        f = 2 * np.sin(np.pi * fc[i] / SR)
        hp = x[i] - lp - bp / q
        bp += f * hp
        lp += f * bp
        y[i] = bp
    return norm(reverb(y * np.sin(np.pi * u) ** 1.6, 0.5, 0.15, 132, 7000))


def punch():
    """A zoom cut's hit: a short low thump with a breath of air on top. No tune."""
    r = rng(141)
    t = t_(0.7)
    f = 90 * np.exp(-t / 0.06) + 42
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
    air = filt(r.standard_normal(len(t)), "high", 2500, 2) * np.exp(-t / 0.04) * 0.35
    return norm(reverb(thump + air, 0.8, 0.2, 142, 3000))


def step(kind):
    r = rng(121 if kind == "stone" else 122)
    k = t_(0.28)
    if kind == "stone":
        x = filt(r.standard_normal(len(k)), "band", [180, 2400], 2) * np.exp(-k / 0.018) + np.sin(2 * np.pi * 110 * k) * np.exp(-k / 0.02) * 0.6
    else:
        x = filt(r.standard_normal(len(k)), "band", [800, 6000], 2) * np.exp(-k / 0.05) * (r.random(len(k)) < 0.3)
    return norm(reverb(x, 0.4, 0.15, 123, 4000))


def knock():
    """Two knuckle knocks on a wall, listening between them."""
    out = np.zeros(int(1.3 * SR))
    for i, at in enumerate((0.0, 0.42)):
        k = t_(0.2)
        x = np.sin(2 * np.pi * 190 * k) * np.exp(-k / 0.025) + filt(rng(130 + i).standard_normal(len(k)), "band", [400, 2000], 2) * np.exp(-k / 0.008) * 0.6
        place(out, x, at)
    return norm(reverb(out, 0.8, 0.22, 131, 2500))


def applause():
    """An audience in a hall, applauding."""
    r = rng(141)
    n = int(3.4 * SR)
    x = np.zeros(n)
    for _ in range(2600):
        i = r.integers(0, n - 1200)
        k = np.arange(1200)
        x[i:i + 1200] += filt(r.standard_normal(1200), "band", [700, 5000], 2) * np.exp(-k / r.uniform(40, 110)) * r.uniform(0.2, 1)
    return norm(reverb(x * adsr(n, 0.25, 0.4, 0.8, 1.2), 1.8, 0.35, 142, 4500))


def knock1():
    """One knuckle on a cut block of stone: dense and short, a little ring in the stone."""
    k = t_(0.5)
    x = np.sin(2 * np.pi * 150 * k) * np.exp(-k / 0.02) * 0.9
    x += filt(rng(132).standard_normal(len(k)), "band", [350, 1800], 2) * np.exp(-k / 0.006) * 0.7
    x += np.sin(2 * np.pi * 820 * k) * np.exp(-k / 0.035) * 0.12
    return norm(reverb(x, 1.3, 0.22, 133, 2600))


def whet():
    """A whetstone drawn once down a blade: a rasp that rises and falls, the steel ringing after."""
    r = rng(151)
    n = int(1.1 * SR)
    k = np.arange(n) / SR
    stroke = np.clip(k / 0.62, 0, 1)
    env = np.sin(np.pi * stroke) ** 0.8 * (k < 0.62)
    centre = 2600 + 1800 * stroke  # the stone moves toward the tip
    rasp = np.zeros(n)
    noise = r.standard_normal(n)
    for a, b in ((0, n // 3), (n // 3, 2 * n // 3), (2 * n // 3, n)):
        f = float(np.mean(centre[a:b]))
        rasp[a:b] = filt(noise, "band", [f * 0.6, min(f * 1.7, 20000)], 2)[a:b]
    grit = (r.random(n) < 0.02) * r.standard_normal(n) * 0.6
    ring = sum(np.sin(2 * np.pi * f * k) * np.exp(-np.maximum(0, k - 0.6) / d) * (k > 0.6) for f, d in ((2310, 0.25), (3720, 0.16), (5130, 0.1))) * 0.05
    return norm(reverb((rasp + grit) * env + ring, 0.9, 0.18, 152, 6000))


def click():
    """A soft click of the tongue, the way you settle a calf."""
    k = t_(0.25)
    x = np.sin(2 * np.pi * 1150 * k) * np.exp(-k / 0.007) + 0.5 * np.sin(2 * np.pi * 2350 * k) * np.exp(-k / 0.004)
    x += filt(rng(161).standard_normal(len(k)), "band", [600, 4000], 2) * np.exp(-k / 0.002) * 0.4
    return norm(reverb(x, 0.6, 0.12, 162, 5000))


def whistle2():
    """Two soft whistled notes, falling, the way miners find each other in the dark; the stone sends
    them back late."""
    r = rng(171)
    out = np.zeros(int(3.6 * SR))
    for at, f, d in ((0.0, 1175.0, 0.34), (0.42, 880.0, 0.5)):
        k = t_(d)
        vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * k)
        ph = 2 * np.pi * np.cumsum(f * vib) / SR
        e = adsr(len(k), 0.04, 0.05, 0.85, 0.12)
        tone = np.sin(ph) * e + filt(r.standard_normal(len(k)), "band", [f * 0.8, f * 1.3], 2) * e * 0.08
        place(out, tone, at)
    echo = np.zeros_like(out)
    place(echo, filt(out, "low", 2400)[: len(out) - int(0.62 * SR)] * 0.28, 0.62)
    return norm(reverb(out + echo, 2.4, 0.42, 172, 3800))


def stylus():
    """A silver stylus clicked once: press and release, small and dry."""
    k = t_(0.12)
    out = np.zeros(len(k))
    for i, at in enumerate((0.0, 0.014)):
        m = t_(0.05)
        x = filt(rng(181 + i).standard_normal(len(m)), "band", [3000, 9000], 2) * np.exp(-m / 0.0015)
        x += np.sin(2 * np.pi * 4200 * m) * np.exp(-m / 0.012) * (0.35 if i == 0 else 0.2)
        place(out, x * (1.0 if i == 0 else 0.6), at)
    return norm(out)


def thread():
    """A thread drawn through the fingers, then pulled tight."""
    r = rng(191)
    n = int(0.9 * SR)
    k = np.arange(n) / SR
    draw = filt(r.standard_normal(n), "band", [1500, 6500], 2) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * k)) * np.clip(k / 0.05, 0, 1) * (k < 0.62) * 0.5
    snap_t = k - 0.66
    snap = (np.sin(2 * np.pi * 190 * snap_t) * np.exp(-snap_t / 0.03) * 0.5 + filt(r.standard_normal(n), "high", 2500, 2) * np.exp(-snap_t / 0.003)) * (snap_t > 0)
    return norm(reverb(draw + snap, 0.4, 0.1, 192, 6000))


def chalk_snap():
    """A stonecutter's chalk line snapped on a cut block: the cord drawn taut, let go so it slaps the
    face, a low thump in the stone and a puff of chalk dust after."""
    r = rng(201)
    n = int(0.9 * SR)
    k = np.arange(n) / SR
    creak = filt(r.standard_normal(n), "band", [900, 3200], 2) * np.clip(k / 0.1, 0, 1) * (k < 0.1) * 0.12
    s = k - 0.11
    on = s > 0
    sp = np.maximum(s, 0)
    slap = filt(r.standard_normal(n), "band", [400, 5200], 2) * np.exp(-sp / 0.004) * on
    thump = np.sin(2 * np.pi * 110 * s) * np.exp(-sp / 0.025) * on * 0.8
    twang = np.sin(2 * np.pi * 330 * s) * np.exp(-sp / 0.06) * on * 0.12
    dust = filt(r.standard_normal(n), "high", 2500, 2) * np.exp(-np.maximum(s - 0.01, 0) / 0.18) * on * 0.08
    return norm(reverb(creak + slap + thump + twang + dust, 1.1, 0.2, 202, 5000))


def crowd_cough():
    """Somebody at the back of a cold square: two dry coughs into a glove, quickly stifled."""
    r = rng(411)
    x = np.zeros(int(1.6 * SR))
    for at, force in ((0.0, 1.0), (0.24, 0.55)):
        m = int(0.22 * SR)
        k = np.arange(m) / SR
        env = np.clip(k / 0.005, 0, 1) * np.exp(-k / 0.05)
        noise = r.standard_normal(m)
        # A dry "uh" through the throat: three formants, no water in it.
        voc = sum(filt(noise, "band", [f * 0.85, f * 1.15], 2) * a for f, a in ((560, 1.0), (1050, 0.55), (2500, 0.2)))
        f0 = 140 * (1 - 0.2 * k / k[-1])
        buzz = filt(np.sign(np.sin(2 * np.pi * np.cumsum(f0) / SR)), "low", 1200, 2) * 0.18
        place(x, (voc + buzz) * env * force, at)
    # The glove over the mouth and the distance make it dull; then the square's stone answers.
    x = filt(x, "low", 2200, 2)
    return norm(reverb(x, 1.3, 0.38, 412, 3200, pre=0.03))


def card_down():
    """A speech card laid face down on a wooden lectern, heard through the microphone on it and the
    square's loudspeakers: a paper slap, the knock of the wood, and the stone fronts throwing it back."""
    r = rng(421)
    n = int(1.2 * SR)
    k = np.arange(n) / SR
    s = k - 0.02
    on = s > 0
    sp = np.maximum(s, 0)
    paper = filt(r.standard_normal(n), "band", [1200, 5200], 2) * np.exp(-sp / 0.006) * on * 0.5
    wood = np.sin(2 * np.pi * 190 * s) * np.exp(-sp / 0.022) * on * 0.7
    boom = filt(r.standard_normal(n), "low", 140, 2) * np.exp(-sp / 0.03) * on * 1.6
    # The loudspeakers: a narrow band driven a little, and two slaps back off the buildings.
    pa = np.tanh(2.2 * filt(paper + wood + boom, "band", [260, 3800], 2)) * 0.8
    x = pa.copy()
    for d, g in ((0.13, 0.32), (0.29, 0.16)):
        place(x, pa * g, d)
    return norm(reverb(x, 1.1, 0.2, 422, 3500))

def hum_m():
    """A young man humming low over his work, hardly aware of it."""
    t = t_(2.4)
    f0 = 112 * (1 + 0.004 * np.sin(2 * np.pi * 4.6 * t)) * (1 - 0.015 * t / t[-1])
    ph = 2 * np.pi * np.cumsum(f0) / SR
    x = sum(np.sin(k * ph) / k ** 1.5 for k in range(1, 12))
    x = filt(x, "low", 700, 2) + 0.3 * filt(x, "band", [220, 300], 2)
    return norm(x * adsr(len(t), 0.25, 0.3, 0.8, 0.7) * 0.8)


def drips(n, seed, rate, t60=2.2):
    """Water dripping somewhere in stone: a chirp now and then, a long way off."""
    r = rng(seed)
    x = np.zeros(n)
    t = 0.3
    while t < n / SR - 0.2:
        k = t_(0.03)
        f = r.uniform(1400, 2600)
        place(x, np.sin(2 * np.pi * np.cumsum(f * (1 - 0.5 * k / k[-1])) / SR) * np.exp(-k / 0.008) * r.uniform(0.4, 1.0), t)
        t += r.exponential(1 / rate) + 0.25
    return reverb(x, t60, 0.65, seed + 1, 3000)


def amb_yard():
    """The yard by day: a high, hollow stone pit; air moving through the grating; water dripping."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    air = filt(rng(281).standard_normal(n), "band", [180, 1600], 2) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.05 * t))
    city = filt(rng(282).standard_normal(n), "low", 110, 2) * 1.6
    scuffs = np.zeros(n)
    r = rng(283)
    for _ in range(6):
        i = int(r.integers(0, n - 6000))
        k = np.arange(6000)
        scuffs[i:i + 6000] += filt(r.standard_normal(6000), "band", [300, 2500], 2) * np.exp(-k / 900) * r.uniform(0.05, 0.12)
    x = air * 0.45 + city * 0.5 + reverb(scuffs, 1.8, 0.5, 284, 2500)[:n] + drips(n, 285, 0.45)[:n] * 0.5
    return norm(loopable(x), 0.6)


def amb_yard_night():
    """The yard at night: the drip, and now and then traffic far above the grating."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    swells = sum(np.exp(-((t - c) / 2.2) ** 2) for c in (3.0, 9.5, 15.5, 19.0))
    traffic = filt(rng(291).standard_normal(n), "band", [60, 500], 2) * (0.25 + swells)
    x = traffic * 0.45 + drips(n, 292, 0.3, 2.6)[:n] * 0.6 + brown(n, 293) * 0.08
    return norm(loopable(x), 0.5)


def amb_quarters():
    """A tribute's room at night: sealed, the air handling, the city a long way down."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    x = brown(n, 301) * 0.2 + filt(rng(302).standard_normal(n), "low", 160, 2) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.04 * t)) + filt(rng(303).standard_normal(n), "band", [300, 900], 2) * 0.05
    return norm(loopable(x), 0.45)


def bubble(f0, dur, rise=0.4, tau=0.035):
    """One bubble breaking free: a damped sine whose pitch climbs as it shrinks (Minnaert resonance)."""
    t = t_(dur)
    f = f0 * (1 + rise * t / max(dur, 1e-6))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau)


def bubbles(dur, seed, rate=18.0, lo=280, hi=1300):
    """A stream of bubbles: Poisson-timed, each its own size."""
    r = rng(seed)
    n = int(dur * SR)
    x = np.zeros(n)
    t = r.exponential(1 / rate)
    while t < dur - 0.08:
        f0 = np.exp(r.uniform(np.log(lo), np.log(hi)))
        b = bubble(f0, 0.08, r.uniform(0.2, 0.9), r.uniform(0.012, 0.04)) * r.uniform(0.25, 1.0)
        place(x, b, t)
        t += r.exponential(1 / rate)
    return x


def drain():
    """The arena's drain opened under the water: a sluice gate clanks, then a roar builds and holds,
    deep enough to feel, with the water gulping at the throat; it eases off as the level drops."""
    r = rng(311)
    dur = 7.0
    n = int(dur * SR)
    t = np.arange(n) / SR
    # The gate: a heavy steel clank and its ring off the stone.
    k = t_(1.6)
    clank = np.sin(2 * np.pi * 70 * k) * np.exp(-k / 0.18) * 0.8
    clank += filt(r.standard_normal(len(k)), "band", [180, 1200], 2) * np.exp(-k / 0.03) * 0.9
    clank += sum(np.sin(2 * np.pi * f * k) * np.exp(-k / d) * a for f, d, a in ((233, 0.5, 0.12), (377, 0.35, 0.08), (611, 0.25, 0.05)))
    # The roar: rises over a second and a half, holds, eases over the last two.
    shape = np.clip(t / 1.5, 0, 1) ** 1.6 * np.clip((dur - t) / 2.2, 0, 1) ** 0.8
    stir = 0.75 + 0.25 * filt(r.standard_normal(n), "low", 0.8, 1) / 0.02
    stir = np.clip(stir, 0.4, 1.2)
    low = filt(np.cumsum(r.standard_normal(n)), "band", [28, 160], 2)
    low /= np.max(np.abs(low)) + 1e-9
    rush = filt(r.standard_normal(n), "band", [250, 1600], 2)
    rush /= np.max(np.abs(rush)) + 1e-9
    throat = filt(r.standard_normal(n), "band", [95, 125], 4)
    throat /= np.max(np.abs(throat)) + 1e-9
    gulps = filt(bubbles(dur, 312, rate=9, lo=90, hi=320), "low", 900, 2)
    gulps /= np.max(np.abs(gulps)) + 1e-9
    roar = (low * 1.0 + rush * 0.45 + throat * 0.5) * stir + gulps * 0.35 * (0.3 + shape)
    x = roar * shape
    place(x, clank * 1.4, 0.0)
    return norm(reverb(x, 2.6, 0.3, 313, 1800))


def splash():
    """A body going into deep water off a ledge: the slap, the plunge's bubbles, water falling back."""
    r = rng(321)
    dur = 2.4
    n = int(dur * SR)
    x = np.zeros(n)
    k = t_(0.3)
    slap = filt(r.standard_normal(len(k)), "high", 700, 2) * np.exp(-k / 0.012) * 1.2
    slap += filt(r.standard_normal(len(k)), "band", [120, 600], 2) * np.exp(-k / 0.05) * 0.9
    place(x, slap, 0.0)
    plunge = filt(r.standard_normal(int(0.9 * SR)), "band", [200, 2500], 2) * env_exp(int(0.9 * SR), 0.22) * 0.5
    place(x, plunge, 0.01)
    place(x, bubbles(1.4, 322, rate=55, lo=220, hi=1500) * np.exp(-t_(1.4) / 0.45) * 0.8, 0.03)
    # Drops falling back onto the surface: small bright chirps, thinning out.
    t = 0.25
    while t < 1.9:
        place(x, bubble(np.exp(r.uniform(np.log(900), np.log(2600))), 0.05, 0.6, 0.01) * r.uniform(0.15, 0.45), t)
        t += r.exponential(0.05 + (t - 0.25) * 0.08)
    return norm(reverb(x, 1.6, 0.22, 323, 4000))


def amb_under():
    """Under the water: pressure in the ears, the world gone to a low rumble, bubbles leaving, and a
    heartbeat that is suddenly the loudest thing there is."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    rumble = filt(brown(n, 331), "low", 220, 2)
    rumble /= np.max(np.abs(rumble)) + 1e-9
    swell = 0.7 + 0.3 * np.sin(2 * np.pi * 0.21 * t) * np.sin(2 * np.pi * 0.047 * t + 1)
    up = filt(bubbles(21.5, 332, rate=6, lo=180, hi=700), "low", 1400, 2)
    up /= np.max(np.abs(up)) + 1e-9
    beat = np.zeros(n)
    k = t_(0.25)
    thud = np.sin(2 * np.pi * 52 * k) * np.exp(-k / 0.05) + 0.5 * np.sin(2 * np.pi * 38 * k) * np.exp(-k / 0.08)
    p = 0.0
    while p < 21.3:
        place(beat, thud, p)
        place(beat, thud * 0.6, p + 0.26)
        p += 0.78
    x = rumble * swell * 0.6 + up * 0.35 + beat * 0.55
    return norm(loopable(x), 0.6)


def cough():
    """A girl coughing up water on stone: three hard coughs, wet, then a ragged pull of air."""
    r = rng(341)
    dur = 2.3
    x = np.zeros(int(dur * SR))
    for at, force in ((0.0, 1.0), (0.38, 0.85), (0.7, 0.6)):
        m = int(0.32 * SR)
        k = np.arange(m) / SR
        env = np.clip(k / 0.006, 0, 1) * np.exp(-k / 0.085)
        noise = r.standard_normal(m)
        # Turbulence through an open throat, shaped by the vowel of a cough ("uh"): three formants.
        voc = sum(filt(noise, "band", [f * 0.85, f * 1.15], 2) * a for f, a in ((650, 1.0), (1150, 0.6), (2700, 0.25)))
        # A little voice in it: the glottis buzzing at a girl's pitch, falling.
        f0 = 260 * (1 - 0.25 * k / k[-1])
        buzz = filt(np.sign(np.sin(2 * np.pi * np.cumsum(f0) / SR)), "low", 1600, 2) * 0.22
        c = (voc + buzz) * env * force
        place(x, c, at)
        # Water in it: a few low wet pops.
        for _ in range(4):
            place(x, bubble(r.uniform(140, 320), 0.06, 0.5, 0.015) * 0.25 * force, at + r.uniform(0.02, 0.16))
    m = int(0.75 * SR)
    k = np.arange(m) / SR
    gasp = filt(r.standard_normal(m), "band", [900, 4200], 2) * np.sin(np.pi * np.clip(k / 0.7, 0, 1)) ** 1.5
    gasp *= 1 + 0.6 * np.sin(2 * np.pi * 23 * k)  # the catch in it
    place(x, gasp * 0.45, 1.3)
    return norm(reverb(x, 1.4, 0.18, 342, 5000))


def crate():
    """A supply crate set down hard on wet stone: a hollow wooden thump, the lid rattling once."""
    r = rng(351)
    k = t_(1.0)
    box = sum(np.sin(2 * np.pi * f * k) * np.exp(-k / d) * a for f, d, a in ((92, 0.11, 1.0), (176, 0.07, 0.6), (311, 0.05, 0.35), (523, 0.03, 0.2)))
    knock = filt(r.standard_normal(len(k)), "band", [400, 3200], 2) * np.exp(-k / 0.008) * 0.9
    x = box + knock
    rattle = filt(r.standard_normal(len(k)), "band", [900, 3500], 2) * np.exp(-((k - 0.11) / 0.012) ** 2) * 0.35
    rattle += filt(r.standard_normal(len(k)), "band", [900, 3500], 2) * np.exp(-((k - 0.17) / 0.008) ** 2) * 0.2
    return norm(reverb(x + rattle, 1.5, 0.25, 352, 3000))


def creak():
    """A rope ladder taking weight: hemp and wood rubbing, a slow squeal of fibres."""
    r = rng(361)
    dur = 1.1
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = np.sin(np.pi * np.clip(t / 0.95, 0, 1)) ** 1.2
    f = 520 + 160 * np.sin(2 * np.pi * 0.9 * t) + 60 * filt(r.standard_normal(n), "low", 6, 1) / 0.05
    # Stick-slip friction: a pulse train at the rubbing rate, through the rope's resonance.
    rate = 38 + 14 * np.sin(2 * np.pi * 1.3 * t)
    stick = (np.sin(2 * np.pi * np.cumsum(rate) / SR) > 0.97).astype(float)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    grain = filt(stick + r.standard_normal(n) * 0.05, "band", [350, 1400], 2)
    x = (grain / (np.max(np.abs(grain)) + 1e-9) + tone) * env
    return norm(reverb(x, 1.8, 0.3, 362, 3000))


def grab():
    """A wet hand closing round a wrist: a slap, water squeezed out, drops falling."""
    r = rng(371)
    x = np.zeros(int(0.8 * SR))
    k = t_(0.2)
    slap = filt(r.standard_normal(len(k)), "high", 900, 2) * np.exp(-k / 0.006)
    slap += filt(r.standard_normal(len(k)), "band", [200, 900], 2) * np.exp(-k / 0.02) * 0.6
    place(x, slap, 0.0)
    place(x, filt(r.standard_normal(int(0.25 * SR)), "band", [1500, 5000], 2) * env_exp(int(0.25 * SR), 0.06) * 0.25, 0.03)
    for at in (0.18, 0.31, 0.47, 0.6):
        place(x, bubble(r.uniform(1100, 2400), 0.04, 0.6, 0.008) * r.uniform(0.15, 0.3), at)
    return norm(reverb(x, 1.0, 0.15, 372, 5000))


def crack():
    """Wet stone giving way at a ledge's lip: a sharp crack, the dull break of the slab, then chips
    skittering down the face and plinking into the water below."""
    r = rng(381)
    x = np.zeros(int(1.6 * SR))
    k = t_(0.4)
    snap = filt(r.standard_normal(len(k)), "high", 1200, 2) * np.exp(-k / 0.004) * 1.3
    snap += np.sin(2 * np.pi * 72 * k) * np.exp(-k / 0.045) * 0.9
    place(x, snap, 0.0)
    brk = filt(r.standard_normal(len(k)), "band", [180, 1400], 2) * np.exp(-k / 0.09) * 0.8
    place(x, brk, 0.025)
    # Chips skittering down the wall: short dry clicks, closer together, then thinning out.
    t, a = 0.06, 0.55
    while t < 0.62:
        c = t_(0.03)
        place(x, filt(r.standard_normal(len(c)), "band", [1400, 5200], 2) * np.exp(-c / 0.003) * a * r.uniform(0.5, 1), t)
        t += r.exponential(0.035 + t * 0.06)
        a *= 0.93
    # And into the water: small bright plinks.
    for at in r.uniform(0.38, 1.0, 7):
        place(x, bubble(r.uniform(900, 2200), 0.05, 0.6, 0.01) * r.uniform(0.12, 0.3), float(at))
    return norm(reverb(x, 1.5, 0.24, 382, 3600))


def tap():
    """Two fingers tapping a thigh through wet cloth: one soft, dull pat."""
    r = rng(391)
    k = t_(0.3)
    x = filt(r.standard_normal(len(k)), "band", [140, 900], 2) * np.exp(-k / 0.009)
    x += np.sin(2 * np.pi * 135 * k) * np.exp(-k / 0.014) * 0.35
    return norm(reverb(x, 0.5, 0.12, 392, 2500))


def amb_quarry():
    """The flooded quarry at nine in the morning: cold air sliding over a stone bowl, black water
    slapping at the cut walls far below, drips echoing, and under it the faint hum of a machine that
    is the whole arena."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    r = rng(381)
    air = wind(21.5, 382, 140, 700, gust=0.09)
    lap = np.zeros(n)
    p = 0.3
    while p < 21.2:
        m = int(0.5 * SR)
        k = np.arange(m) / SR
        lap_one = filt(r.standard_normal(m), "band", [180, 900], 2) * np.sin(np.pi * np.clip(k / 0.45, 0, 1)) ** 2
        place(lap, lap_one * r.uniform(0.25, 0.6), p)
        p += r.uniform(0.9, 2.1)
    lap = reverb(lap, 2.4, 0.45, 383, 1500)[:n]
    hum = (np.sin(2 * np.pi * 55 * t) + 0.35 * np.sin(2 * np.pi * 110 * t)) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.13 * t)) * 0.035
    x = air * 0.6 + lap * 0.55 + drips(n, 384, 0.35, 3.2)[:n] * 0.45 + hum
    return norm(loopable(x), 0.62)


def face():
    """A face struck onto the fog: a projector's shutter, then a low, hollow bloom of light that hangs
    in the air over the bowl and fades. Two open notes, no tune: it must never sound like an anthem."""
    dur = 2.6
    t = t_(dur)
    r = rng(401)
    shutter = np.zeros(len(t))
    for i, at in enumerate((0.0, 0.018)):
        m = t_(0.04)
        place(shutter, filt(r.standard_normal(len(m)), "band", [900, 5200], 2) * np.exp(-m / 0.004) * (1.0 if i == 0 else 0.55), at)
    env = np.clip(t / 0.05, 0, 1) * np.exp(-t / 0.75)
    f0 = 92.5 * (1 + 0.0035 * np.sin(2 * np.pi * 0.7 * t))
    tone = (np.sin(2 * np.pi * np.cumsum(f0) / SR) + 0.55 * np.sin(2 * np.pi * np.cumsum(f0 * 1.498) / SR)) * env
    air = filt(r.standard_normal(len(t)), "band", [1800, 4200], 2) * np.clip(t / 0.08, 0, 1) * np.exp(-t / 0.45) * 0.16
    x = shutter * 0.5 + filt(tone, "low", 900) * 0.9 + air
    return norm(reverb(wow(x, 0.4, 6, 402), 3.0, 0.5, 403, 2600))


def craft():
    """A hovercraft crossing overhead, high: turbines and a whine, rising, passing and falling away,
    the pitch dropping as it goes over (Doppler)."""
    dur = 7.5
    t = t_(dur)
    r = rng(411)
    mid = 3.4
    pas = np.tanh((t - mid) / 1.3)
    shift = 1 + 0.06 * (-pas)
    amp = 1 / (1 + ((t - mid) / 1.6) ** 2)
    ph = 2 * np.pi * np.cumsum(118 * shift) / SR
    turb = sum(np.sin(k * ph + r.uniform(0, 6)) / k ** 1.2 for k in range(1, 9))
    whine = np.sin(2 * np.pi * np.cumsum(1640 * shift) / SR) * 0.07 + np.sin(2 * np.pi * np.cumsum(2470 * shift) / SR) * 0.035
    rush = filt(r.standard_normal(len(t)), "band", [250, 2200], 2) * 0.9
    x = (filt(turb, "low", 1400) * 0.55 + whine + rush * 0.6) * amp
    return norm(reverb(x, 2.4, 0.35, 412, 3000) * 0.95)


def clank():
    """A boot on an iron ladder rung, high on a crane: a dull tonk and a short metal ring."""
    r = rng(421)
    k = t_(0.9)
    x = filt(r.standard_normal(len(k)), "band", [300, 2500], 2) * np.exp(-k / 0.006)
    for f, a, tau in ((612, 0.5, 0.18), (1347, 0.3, 0.12), (2215, 0.15, 0.08)):
        x += np.sin(2 * np.pi * f * k) * np.exp(-k / tau) * a
    return norm(reverb(x, 1.6, 0.35, 422, 4000))


def knuckle():
    """Knuckles cracked, slowly, one hand: three small dry pops."""
    out = np.zeros(int(0.7 * SR))
    for i, at in enumerate((0.0, 0.17, 0.31)):
        k = t_(0.03)
        x = filt(rng(431 + i).standard_normal(len(k)), "band", [1200, 5500], 2) * np.exp(-k / 0.0018)
        x += np.sin(2 * np.pi * (520 + 90 * i) * k) * np.exp(-k / 0.004) * 0.4
        place(out, x * (1.0, 0.75, 0.9)[i], at)
    return norm(reverb(out, 0.35, 0.12, 434, 5000))


def amb_tunnel():
    """Inside an old cutting tunnel in the quarry wall: close, dead air; water dripping near and far
    with a short stone echo; the wick fluttering in its tin; the quarry a dull wash at the mouth."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    r = rng(441)
    room = filt(brown(n, 442), "low", 220, 2) * 0.35
    mouth = filt(wind(21.5, 443, 120, 500, gust=0.08), "low", 450, 2) * 0.25
    near = drips(n, 444, 0.5, 0.9)[:n] * 0.7
    far = filt(drips(n, 445, 0.3, 2.6)[:n], "low", 2200) * 0.35
    flutter = filt(r.standard_normal(n), "band", [300, 1200], 2) * (0.5 + 0.5 * filt(r.standard_normal(n), "low", 3, 1) / 0.05).clip(0, 1) * 0.03
    x = room + mouth + near + far + flutter
    return norm(loopable(x), 0.5)


def amb_night():
    """The quarry at night: the wind down to a breath, water lapping a long way below, a drip, and
    the faint hum of the fog itself, as if it were a screen left on."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    r = rng(451)
    air = wind(21.5, 452, 110, 520, gust=0.06) * 0.45
    lap = np.zeros(n)
    p = 0.5
    while p < 21.0:
        m = int(0.6 * SR)
        k = np.arange(m) / SR
        place(lap, filt(r.standard_normal(m), "band", [150, 700], 2) * np.sin(np.pi * np.clip(k / 0.55, 0, 1)) ** 2 * r.uniform(0.15, 0.4), p)
        p += r.uniform(1.4, 3.0)
    lap = reverb(lap, 2.8, 0.5, 453, 1200)[:n]
    hum = (np.sin(2 * np.pi * 60 * t) * 0.6 + np.sin(2 * np.pi * 180 * t) * 0.25) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.09 * t)) * 0.02
    x = air + lap * 0.5 + drips(n, 454, 0.2, 3.4)[:n] * 0.35 + hum
    return norm(loopable(x), 0.5)


def amb_train():
    """Inside the dining car at speed, at dusk: the bogies' rumble, a rail joint every 0.91 s taken by
    two wheelsets (da-dum), the china answering it on the table, the lacquer creaking, air rushing past
    the windows. The joints are 22 to the loop's 20 s, so the rhythm runs straight through the seam."""
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    r = rng(461)
    rumble = filt(brown(n, 462), "low", 170, 2) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.37 * t)) * 0.9
    roar = filt(r.standard_normal(n), "band", [90, 600], 2) * 0.06
    air = wind(21.5, 463, 300, 1600, gust=0.08) * 0.28
    joints = np.zeros(n)
    china = np.zeros(n)
    period = 20.0 / 22
    m = int(0.09 * SR)
    k = np.arange(m) / SR
    thump = filt(r.standard_normal(m), "band", [45, 320], 2) * np.exp(-k / 0.026)
    tick = filt(r.standard_normal(m), "band", [1800, 5200], 2) * np.exp(-k / 0.006)
    q = int(0.5 * SR)
    kq = np.arange(q) / SR
    for i in range(int(21.5 / period) + 1):
        at = 0.2 + i * period
        for j, g in ((0, 1.0), (0.2, 0.75)):
            place(joints, thump * g + tick * g * 0.6, at + j)
        if i % 3 == 1:
            ping = sum(np.sin(2 * np.pi * f0 * kq) * a for f0, a in ((3150, 1), (4730, 0.6), (6120, 0.3))) * np.exp(-kq / 0.07) * 0.012
            place(china, ping, at + 0.02)
    creaks = np.zeros(n)
    p = 1.1
    while p < 20.5:
        cm = int(r.uniform(0.12, 0.3) * SR)
        ck = np.arange(cm) / SR
        f0 = r.uniform(260, 820)
        c = filt(r.standard_normal(cm), "band", [f0 * 0.9, f0 * 1.1], 2) * np.sin(np.pi * ck / ck[-1]) ** 2
        place(creaks, c * r.uniform(0.05, 0.12), p)
        p += r.uniform(1.6, 3.8)
    x = rumble * 0.5 + roar + air + joints * 2.6 + china + creaks
    return norm(loopable(x), 0.6)


# Ambiences: 20 s, loopable.

def amb_square():
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    turb = (np.sin(2 * np.pi * 43.6 * t) + 0.5 * np.sin(2 * np.pi * 87.2 * t)) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.9 * t)) * 0.18
    x = wind(21.5, 201) * 0.8 + murmur(21.5, 202) * 0.5 + filt(turb, "low", 200)
    return norm(loopable(x), 0.7)


def amb_room():
    n = int(21.5 * SR)
    x = brown(n, 211) * 0.25 + filt(murmur(21.5, 212), "low", 380, 2) * 0.9
    return norm(loopable(x), 0.6)


def amb_platform():
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    chug = filt(rng(221).standard_normal(n), "low", 160, 2) * (0.55 + 0.45 * np.sin(2 * np.pi * 1.7 * t) ** 8)
    x = chug * 1.4 + wind(21.5, 222, 250, 1200) * 0.35 + filt(rng(223).standard_normal(n), "band", [1500, 6000], 2) * 0.04
    return norm(loopable(x), 0.7)


def amb_archive():
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    tube = sum(np.sin(2 * np.pi * 120 * k * t) / k ** 1.5 for k in range(1, 6)) * 0.04
    x = brown(n, 231) * 0.3 + tube + filt(rng(232).standard_normal(n), "band", [3000, 9000], 2) * 0.01
    return norm(loopable(x), 0.55)


def amb_prairie():
    x = wind(21.5, 241, 300, 1800, gust=0.2) + 0.4 * filt(rng(242).standard_normal(int(21.5 * SR)), "band", [3500, 8000], 2) * 0.2
    return norm(loopable(x), 0.7)


def amb_tour():
    """A winter square: cold low wind, a crowd held quiet, now and then a boot in the snow."""
    n = int(21.5 * SR)
    r = rng(273)
    boots = np.zeros(n)
    for _ in range(9):
        i = r.integers(0, n - 4000)
        k = np.arange(4000)
        boots[i:i + 4000] += filt(r.standard_normal(4000), "band", [250, 1400], 2) * np.exp(-k / 600) * r.uniform(0.05, 0.12)
    x = wind(21.5, 271, 180, 900, gust=0.3) * 0.9 + murmur(21.5, 272) * 0.32 + boots
    return norm(loopable(x), 0.65)


def amb_hall():
    n = int(21.5 * SR)
    x = reverb(murmur(21.5, 251, 0.8), 2.2, 0.5, 252, 3000)[:n] + brown(n, 253) * 0.15
    return norm(loopable(x), 0.6)


def amb_capitol():
    n = int(21.5 * SR)
    t = np.arange(n) / SR
    hvac = filt(rng(261).standard_normal(n), "band", [80, 400], 2) * 0.6
    city = filt(rng(262).standard_normal(n), "low", 250, 2) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.07 * t))
    return norm(loopable(hvac + city * 0.8 + np.sin(2 * np.pi * 50 * t) * 0.02), 0.55)


LIBRARY = {
    "typewriter": (typewriter, "A record typed: key strikes on a low thunk."),
    "burn": (burn, "A redaction bar burning away: hiss and embers."),
    "stamp": (stamp, "A rubber stamp on card on a wooden desk."),
    "motif": (motif, "The archive motif: four notes (D F E A) on a worn bell, with tape wow."),
    "motif-low": (motif_low, "The motif's first two notes, an octave down."),
    "hum": (hum, "A woman humming one low note."),
    "rustle": (rustle, "Paper slips stirred in a glass ball."),
    "pa-hum": (pa_hum, "Loudspeakers switched on: mains hum and hiss."),
    "swell": (swell, "A low swell under everything."),
    "chime": (chime, "A small brass note."),
    "steam": (steam, "A train letting off steam."),
    "whistle": (whistle, "A train whistle a long way off."),
    "static": (static, "The tape tearing: hiss, crackle, a sweep."),
    "cannon": (cannon, "The cannon: a deep boom and its echo. The channel's signature."),
    "step-stone": (lambda: step("stone"), "A footstep on stone."),
    "step-gravel": (lambda: step("gravel"), "A footstep on gravel."),
    "knock": (knock, "Two knocks on a wall."),
    "applause": (applause, "An audience in a hall, applauding."),
    "amb-square": (amb_square, "Ambience: wind, the turbines' hum, a held-down crowd. Loops."),
    "amb-room": (amb_room, "Ambience: a closed room, a crowd outside. Loops."),
    "amb-platform": (amb_platform, "Ambience: a train idling at a platform. Loops."),
    "amb-archive": (amb_archive, "Ambience: the archive's hum. Loops."),
    "amb-prairie": (amb_prairie, "Ambience: wind through tall grass. Loops."),
    "amb-tour": (amb_tour, "Ambience: a winter square, cold wind, a crowd held quiet. Loops."),
    "amb-hall": (amb_hall, "Ambience: a large hall, an audience settling. Loops."),
    "amb-capitol": (amb_capitol, "Ambience: a sealed glass room high over a city. Loops."),
    "knock1": (knock1, "One knuckle on a cut block of stone."),
    "whet": (whet, "A whetstone drawn once down a blade."),
    "click": (click, "A soft click of the tongue."),
    "whistle2": (whistle2, "Two soft whistled notes, falling, and their echo."),
    "stylus": (stylus, "A silver stylus clicked once."),
    "thread": (thread, "A thread drawn through fingers, pulled tight."),
    "chalk-snap": (chalk_snap, "A chalk line snapped on cut stone: the cord let go, a puff of dust."),
    "crowd-cough": (crowd_cough, "One dry cough at the back of a cold square, stifled in a glove."),
    "card-down": (card_down, "A card laid face down on a lectern, heard through the microphone and the square's loudspeakers."),
    "hum-m": (hum_m, "A young man humming low over his work."),
    "amb-yard": (amb_yard, "Ambience: a stone pit by day, air through a grating, water dripping. Loops."),
    "amb-yard-night": (amb_yard_night, "Ambience: the stone pit at night, a drip, traffic far above. Loops."),
    "amb-quarters": (amb_quarters, "Ambience: a sealed room at night, the city far below. Loops."),
    "drain": (drain, "A sluice gate clanks open and the drain roars, then eases as the water falls."),
    "splash": (splash, "A body into deep water: the slap, the plunge's bubbles, drops falling back."),
    "cough": (cough, "A girl coughing up water: three wet coughs and a ragged breath."),
    "crate": (crate, "A wooden supply crate set down hard on wet stone."),
    "creak": (creak, "A rope ladder taking weight."),
    "grab": (grab, "A wet hand closing round a wrist."),
    "crack": (crack, "Wet stone giving way at a ledge's lip: a crack, the break, chips falling into water."),
    "tap": (tap, "Two fingers tapping a thigh through wet cloth."),
    "amb-quarry": (amb_quarry, "Ambience: a flooded stone quarry at morning, wind, water lapping, a machine hum. Loops."),
    "amb-under": (amb_under, "Ambience: under the water, a low rumble, bubbles, a heartbeat. Loops."),
    "face": (face, "A face struck onto the fog: a projector shutter and a low, hollow bloom. No tune."),
    "craft": (craft, "A hovercraft crossing high overhead: turbines and a whine, the pitch falling as it passes."),
    "clank": (clank, "A boot on an iron ladder rung: a dull tonk and a short metal ring."),
    "knuckle": (knuckle, "Knuckles cracked slowly, one hand: three small dry pops."),
    "amb-tunnel": (amb_tunnel, "Ambience: inside a stone tunnel, dead air, drips near and far, a wick fluttering. Loops."),
    "amb-night": (amb_night, "Ambience: the quarry at night, a breath of wind, water far below, the fog's faint hum. Loops."),
    "amb-train": (amb_train, "Ambience: inside a train's dining car at speed, rail joints, china on the table, creaks, wind. Loops."),
    "whoosh": (whoosh, "A whip pan: air torn past the lens, swept up and back down."),
    "punch": (punch, "A zoom cut's hit: a short low thump and a breath of air."),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    only = sys.argv[1:]
    lib = {"licence": "Original. Synthesised by unaired/tools/sound.py from seeded noise and oscillators; no samples.", "sample_rate": SR, "sounds": {}}
    for name, (fn, desc) in LIBRARY.items():
        path = OUT / f"{name}.wav"
        if not only or name in only or not path.exists():
            x = np.asarray(fn(), dtype=np.float32)
            x = fade(x, 0.002, 0.02)
            sf.write(str(path), x, SR, subtype="FLOAT")
        info = sf.info(str(path))
        lib["sounds"][name] = {"file": f"{name}.wav", "seconds": round(info.duration, 3), "loop": name.startswith("amb-"), "what": desc}
    (OUT / "library.json").write_text(json.dumps(lib, indent=2) + "\n")
    print(f"{len(lib['sounds'])} sounds in {OUT}")


if __name__ == "__main__":
    main()
