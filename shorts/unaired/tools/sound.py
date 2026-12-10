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
    "hum-m": (hum_m, "A young man humming low over his work."),
    "amb-yard": (amb_yard, "Ambience: a stone pit by day, air through a grating, water dripping. Loops."),
    "amb-yard-night": (amb_yard_night, "Ambience: the stone pit at night, a drip, traffic far above. Loops."),
    "amb-quarters": (amb_quarters, "Ambience: a sealed room at night, the city far below. Loops."),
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
