#!/usr/bin/env python3
"""The Unaired Games' score: original music under each Short, composed from its timeline.

  from score import score
  music, report = score(timeline, script)        (stereo float32 at 48 kHz, the file's length)

  .venv/bin/python unaired/tools/score.py 001            writes output/001/score.wav to listen to alone
  .venv/bin/python unaired/tools/score.py 001 --map      prints the music map, writes nothing
  .venv/bin/python unaired/tools/score.py <dir>          any folder holding timeline.json and script.json

Nothing is sampled: oscillators, FM, Karplus-Strong strings and seeded noise only, so the music is
original (licences.md), and the same timeline always gives the same score. The mixer levels it
against the dialogue and ducks it under speech.

THE THEME. Tally's theme is the channel's archive motif (D F E A, tools/sound.py MOTIF) with her count
inside it: three repeated notes, the way she counts, then the motif's turn; where the archive's motif
falls to the low A, the theme's second phrase climbs to the high one instead.

    D D D F | E - - A, | D D D A' | G - F E || F F F A' | Bb - A G | F E D C# | D - - -

It is heard small first, on a music box, then in full; the file closes on the motif it came from.

THE SHAPE, read from the timeline's structure, never from fixed seconds (MOMENTS pins any of it to a
shot when the showrunner wants to):

  sting    the file card: an impact and a string flash on the first frame, a low tremolo bed, a
           timpani stroke on the stamp, a riser into the first shot.
  count    first shot to the dread: a clock at 60 a minute (her count), strings and a plucked
           arpeggio coming in under the words, then a heartbeat growing out of the clock.
  dread    before each name read over the loudspeakers (a short line with fx 'pa'), or before the
           turn when nobody is named: the heartbeat speeds up to the file's tempo, the file's groove
           comes in on the bass, tremolo strings and a timpani roll climb into...
  name     a hit on the cut to the name, then silence while it is heard: the count has stopped.
  after    after the last name, in the same place: low strings, slow, for the one who was called.
  room     the next place, up to the turn: a harp counting in quarter notes, falling to the dominant.
  turn     the turn shot (shot.turn): near-silence, one glass note held, gone before the shot's
           first cue lands.
  promise  after the turn: the theme small and fragile on a music box over the warm chord (the turn's
           dominant resolves to B-flat), its notes slipping into the gaps between words.
  full     from the next change of place: the theme in full, strings and music box over the file's
           groove, heartbeat and timpani.
  ghost    the shot before the end card when it is in the square or carries the archive's marks
           (motif-low, static): a low cluster sagging like slowed tape, bowed metal, the theme's
           count played backwards. A loud tape tear cuts everything dead.
  close    the end card: a low hit, and the archive motif closing the file, doubled by the music box
           and harmonised under the library's bell (played by the score itself when the end card has
           no motif cue).

Room for words: every line on the timeline shapes the score. Under speech the band words live in is
scooped out of the pads, plucks and melody, and in the gaps it blooms; the mixer ducks the whole score
again on top. Cannons duck it. Each file keeps its own tempo and groove (FILES).
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    import sound as _lib  # the library's own building blocks
except Exception:  # pragma: no cover  (the library is rebuilt elsewhere; the score stands alone)
    _lib = None

SR = getattr(_lib, "SR", 48000)
# The archive motif, (Hz, seconds): D4 F4 E4 A3, the channel's signature.
MOTIF = getattr(_lib, "MOTIF", [(293.66, 0.0), (349.23, 0.42), (329.63, 0.84), (220.0, 1.34)])
rng = np.random.default_rng

# ---------------------------------------------------------------- knobs

# A bar's steps for each groove: (step, velocity, interval) with interval as a frequency ratio
# (1 the root, 1.5 the fifth, 2 the octave). Steps are 8ths, or 16ths for 'sixteenths'.
GROOVES = {
    # 3+3+2 accents: the pulse leans forward.
    "tresillo": (8, [(0, 1.0, 1), (1, 0.42, 1), (2, 0.5, 1), (3, 0.92, 1), (4, 0.42, 1), (5, 0.5, 1), (6, 0.9, 2), (7, 0.48, 1.5)]),
    # Even 8ths with a lift on the off-beats: patient, a march held back.
    "straight": (8, [(0, 0.95, 1), (1, 0.4, 1), (2, 0.66, 1), (3, 0.4, 1), (4, 0.88, 1), (5, 0.4, 1), (6, 0.66, 1.5), (7, 0.44, 1)]),
    # Two notes a bar: the clock does the rest.
    "sparse": (8, [(0, 1.0, 1), (4, 0.62, 1), (6, 0.4, 1.5)]),
    # Sixteenths in 3+3+3+3+2+2: the chase.
    "sixteenths": (16, [(i, 1.0 if i in (0, 3, 6, 9, 12, 14) else 0.36, 2 if i == 12 else 1.5 if i == 14 else 1) for i in range(16)]),
}
# Tempo and groove per file; a new file gets one from its number. The dread speeds the count up to
# 'bpm'; the full theme takes FULL_RATIO of it.
FILES = {
    1: {"bpm": 92, "groove": "tresillo"},
    2: {"bpm": 86, "groove": "straight"},
    3: {"bpm": 76, "groove": "sparse"},
    4: {"bpm": 104, "groove": "sixteenths"},
    5: {"bpm": 90, "groove": "tresillo"},
}
COUNT_BPM = 60      # her count: one a second, the clock the score grows out of
BOX_BPM = 60        # the tempo the music box's small theme prefers
FULL_RATIO = 0.82   # the full theme prefers this fraction of the file's tempo
DREAD_MIN, DREAD_MAX = 6.0, 9.0  # seconds of dread before the turn when nobody is named (and the most before a name)

# Named moments, by file number and shot id, for the showrunner to pin the music to the picture once
# the cut settles. Each value is one of:
#   'sting'   an impact on the shot's first frame        'dread'    the dread starts with this shot
#   'name'    a hit on the shot's first line, then quiet  'hold'     treat this shot as the turn
#   'promise' the small theme starts with this shot       'full'     the full theme starts with it
#   'ghost'   the unsettling colour for this shot         'close'    the closing motif starts here
#   'silence' no score under this shot                    'hit'      an extra hit on its first frame
# A shot in script.json can carry the same as `music: '<moment>'` (types.ts would need the field).
# Empty: everything is read from the structure.
MOMENTS = {
    1: {},  # e.g. {"s19": "full", "s20": "ghost"}
}

# Tally's theme: (MIDI note, beats) bar by bar. The archive motif with her count inside it.
THEME = [
    [(74, 1), (74, 1), (74, 1), (77, 1)], [(76, 3), (69, 1)], [(74, 1), (74, 1), (74, 1), (81, 1)], [(79, 2), (77, 1), (76, 1)],
    [(77, 1), (77, 1), (77, 1), (81, 1)], [(82, 2), (81, 1), (79, 1)], [(77, 1), (76, 1), (74, 1), (73, 1)], [(74, 4)],
]
# Its chords, bar by bar: 'warm' after the turn (B-flat first, where the turn's A resolves).
HARMONY = ["Bb", "C", "Dm", "C", "F", "Bb", "A7", "Dm"]
# Chord: (bass MIDI note, string voicing).
CHORDS = {
    "Dm": (38, [50, 53, 57, 62]), "Am": (33, [48, 52, 57, 60]), "Bb": (34, [50, 53, 58, 62]), "C": (36, [48, 52, 55, 60]),
    "F": (41, [48, 53, 57, 60]), "Gm": (31, [50, 55, 58, 62]), "A": (33, [49, 52, 57, 61]), "A7": (33, [49, 52, 55, 57]),
}
COUNT_CHORDS = ["Dm", "Dm", "Bb", "Bb"]  # the count, bar by bar (cycling); its last whole bar is the dominant, A
AFTER_CHORDS = ["Bb", "Gm"]             # after the last name
ROOM_CHORDS = ["Dm", "Bb", "Gm", "A"]    # the bars before the turn, counted back from it: always ends on A

# Layer levels (linear, before the mixer sets the whole score against the dialogue).
LEVEL = {
    "sting": 0.9, "stab": 0.3, "bed": 0.5,             # the file card
    "tick": 0.4, "heart": 0.75, "arp": 0.3, "pad": 0.4,  # the count
    "bass": 0.75, "trem": 0.5, "roll": 0.42, "riser": 0.42, "hit": 1.0, "timp": 0.7,  # dread and names
    "after": 0.45, "room": 0.42, "glass": 0.08,        # after the names, the room, the turn
    "box": 0.5, "promise": 0.3, "melody": 0.5, "full": 0.4,  # the theme
    "ghost": 0.45, "close": 0.5,                       # the end
}
# Buses: (reverb seconds, wet, share of the word band scooped out under speech, broadband duck under speech).
BUS = {
    "low": (1.6, 0.10, 0.0, 0.25),   # bass, heartbeat, timpani, low strings
    "mid": (2.6, 0.28, 0.7, 0.3),    # strings, plucks, melody
    "top": (2.2, 0.20, 0.3, 0.0),    # the clock, glass, bowed metal
    "box": (3.0, 0.38, 0.35, 0.1),   # the music box
    "fx": (3.2, 0.30, 0.0, 0.0),     # hits, risers, swells (placed where the cut is)
}
SCOOP = (250.0, 4000.0)  # the band words live in
SPEECH = {"pre": 0.08, "post": 0.15, "bridge": 0.5, "attack": 0.05, "release": 0.3}


def settings(file_no):
    if file_no in FILES:
        return FILES[file_no]
    names = sorted(GROOVES)
    return {"bpm": 84 + (file_no * 7) % 22, "groove": names[file_no % len(names)]}


# ---------------------------------------------------------------- building blocks

def midi(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def _t(n):
    return np.arange(n) / SR


def bq(x, kind, f, order=2, zero_phase=False):
    """A Butterworth filter along time (works on mono and on stereo (n, 2))."""
    sos = signal.butter(order, f, btype=kind, fs=SR, output="sos")
    return (signal.sosfiltfilt if zero_phase else signal.sosfilt)(sos, x, axis=0)


def env_ar(n, attack, release):
    e = np.ones(n)
    a = min(n, int(attack * SR))
    r = min(n - a, int(release * SR))
    if a > 0:
        e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r > 0:
        e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e


def saw(f, n, phase=0.0):
    """A band-limited sawtooth (polyBLEP); f in Hz, one number or one per sample."""
    dt = np.broadcast_to(np.asarray(f, dtype=np.float64) / SR, (n,))
    ph = (phase + np.cumsum(dt)) % 1.0
    y = 2.0 * ph - 1.0
    m = ph < dt
    x = ph[m] / dt[m]
    y[m] -= x + x - x * x - 1.0
    m = ph > 1.0 - dt
    x = (ph[m] - 1.0) / dt[m]
    y[m] -= x * x + x + x + 1.0
    return y


def put(bus, x, at, pan=0.0, gain=1.0):
    """Add a mono sound (panned, equal power) or a stereo one into a stereo bus at `at` seconds."""
    if gain == 0 or len(x) == 0:
        return
    if x.ndim == 1:
        a = (pan + 1) * np.pi / 4
        x = np.stack([x * np.cos(a), x * np.sin(a)], axis=1) * np.sqrt(2)
    i = int(round(at * SR))
    if i < 0:
        x, i = x[-i:], 0
    if i >= len(bus):
        return
    j = min(len(bus), i + len(x))
    bus[i:j] += x[: j - i] * gain


def space(x, t60, seed, bright=4200.0, pre=0.015):
    """A synthetic room for a bus: each side its own decaying noise, so the tail is wide. Wet only."""
    m = int(t60 * SR)
    out = np.zeros_like(x)
    for ch in range(2):
        ir = rng(seed + ch).standard_normal(m) * np.exp(-6.9 * np.arange(m) / m)
        ir = bq(ir, "low", bright, 1)
        ir[: int(pre * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
        out[:, ch] = signal.fftconvolve(x[:, ch], ir)[: len(x)]
    return out


# ---------------------------------------------------------------- the instruments

def strings(notes, dur, seed, bright=1800.0, attack=0.5, release=0.7, voices=3, detune=0.005, trem=None, sag=0.0):
    """A string section: each note a few detuned band-limited saws on each side, vibrato growing in,
    darkened; the two sides decorrelated so the section is wide. `trem` (rate Hz, depth) bows it in
    tremolo; `sag` lets the pitch fall that fraction over the note, like tape slowing. Stereo."""
    r = rng(seed)
    n = max(2, int(dur * SR))
    t = _t(n)
    out = np.zeros((n, 2))
    bend = 1.0 - sag * t / max(dur, 1e-6)
    grow = np.clip(t / 0.9, 0, 1)
    for m in notes:
        f = midi(m)
        for ch in (0, 1):
            for v in range(voices):
                d = 1.0 + detune * (v - (voices - 1) / 2) / max(1.0, (voices - 1) / 2) + r.uniform(-0.0012, 0.0012)
                vib = 1.0 + 0.0035 * grow * np.sin(2 * np.pi * r.uniform(4.8, 5.9) * t + r.uniform(0, 6.3))
                out[:, ch] += saw(f * d * vib * bend, n, r.uniform())
    out /= np.sqrt(len(notes) * voices) * 2.2
    out = bq(bq(out, "low", bright, 2), "high", 60, 1)
    e = env_ar(n, attack, release)
    if trem:
        rate, depth = trem
        e = e * (1 - depth * 0.5 * (1 + np.sin(2 * np.pi * rate * t + r.uniform(0, 6.3))))
    return out * e[:, None]


def mbox(f, vel, seed, reverse=False):
    """A music-box tine (a celesta bar, near enough): a pure tone with a twin a hair sharp that makes
    it shimmer, a little bright inharmonic ping and the tick of the comb. Higher notes ring shorter.
    `reverse` plays it backwards, swelling up to where it should have struck."""
    r = rng(seed)
    tau = 1.3 * (587.33 / f) ** 0.6
    n = int(min(4.5, 5 * tau) * SR)
    t = _t(n)
    p = r.uniform(0, 6.3)
    x = np.sin(2 * np.pi * f * t + p) * np.exp(-t / tau)
    x += 0.45 * np.sin(2 * np.pi * f * 1.0021 * t + p + 1.0) * np.exp(-t / (tau * 0.8))
    x += 0.2 * np.sin(2 * np.pi * f * 3.0 * t) * np.exp(-t / (tau * 0.25))
    for ratio, a, d in ((5.43, 0.1, 0.05), (8.9, 0.05, 0.018)):
        if f * ratio < SR / 2.2:
            x += a * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / d)
    x *= 1 - np.exp(-t / 0.0012)
    x += bq(r.standard_normal(n), "band", [2500, 9000]) * np.exp(-t / 0.0025) * 0.08
    x *= vel / 1.6
    if reverse:
        x = x[::-1][-int(1.3 * SR):].copy()
        x *= env_ar(len(x), 0.4, 0.004)
    return x


def pluck(f, vel, seed, t60=1.8, bright=0.55, dur=None):
    """A plucked string (Karplus-Strong): a burst of seeded noise circulating in a delay line one
    period long, averaged each pass so the high partials die first. Tuned exactly by playing the
    nearest whole-sample string at the right speed."""
    r = rng(seed)
    dur = dur or min(4.0, t60 * 1.2)
    N = max(2, int(SR / f - 0.5))
    f0 = SR / (N + 0.5)
    n = int(dur * SR * f0 / f) + 2 * N + 2
    y = np.zeros(n)
    burst = bq(r.uniform(-1, 1, N), "low", min(20000.0, 600 + 7000 * bright), 1)
    y[:N] = burst - burst.mean()
    g = 0.5 * 10 ** (-3.0 / (t60 * f0))
    k = 1
    while k * N < n:
        a, b = k * N, min(n, k * N + N)
        prev = y[a - N:b - N]
        prev1 = y[a - N - 1:b - N - 1] if a - N - 1 >= 0 else np.concatenate([[0.0], y[a - N:b - N - 1]])
        y[a:b] = g * (prev + prev1)
        k += 1
    m = int(dur * SR)
    out = np.interp(np.arange(m) * (f / f0), np.arange(n), y)
    return out * env_ar(m, 0.0, min(0.08, dur / 4)) * vel


def bass_note(f, dur, vel, bright, seed):
    """One note of the groove. A plucked saw an octave above the root carries it (a phone speaker
    can play that), over a sub sine on the root for headphones; the pluck's filter opens on the
    attack and closes as it decays, and the whole is a little saturated."""
    r = rng(seed)
    n = int((dur + 0.09) * SR)
    t = _t(n)
    sw = np.zeros(n)
    for det in (-0.0035, 0.0035):
        ph = (2 * f * (1 + det) * t + r.uniform(0, 1)) % 1.0
        sw += 2 * ph - 1
    grit = 2 * ((f * t + r.uniform(0, 1)) % 1.0) - 1
    raw = sw * 0.5 + grit * 0.2
    sweep = np.exp(-t / 0.06)
    pl = bq(raw, "low", 1100 + 1500 * bright) * sweep + bq(raw, "low", 380 + 160 * bright) * (1 - sweep)
    sub = np.sin(2 * np.pi * f * t) * 0.55
    env = np.minimum(1, t / 0.004) * (0.5 + 0.5 * np.exp(-t / 0.1))
    rel = int(0.09 * SR)
    env[-rel:] *= np.linspace(1, 0, rel) ** 2
    return np.tanh(1.6 * (pl + sub) * env) / np.tanh(1.6) * vel


def tick(vel, tock, seed):
    """The clock: a dry tick (or the lower tock) of filtered noise with a small wooden body."""
    r = rng(seed)
    n = int(0.06 * SR)
    t = _t(n)
    hi = bq(r.standard_normal(n), "high", 5200 if not tock else 3600) * np.exp(-t / 0.006)
    body = np.sin(2 * np.pi * (1900 if not tock else 1350) * t) * np.exp(-t / 0.012) * 0.35
    return (hi * 0.8 + body) * vel


def kick(vel):
    """A heartbeat thump: a sine that drops in pitch, with a knock and a click a phone can play."""
    t = _t(int(0.5 * SR))
    f = 98 * np.exp(-t / 0.04) + 46
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.17)
    knock = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.035) * 0.45
    click = np.sin(2 * np.pi * 1100 * t) * np.exp(-t / 0.003) * 0.15
    return (x + knock + click) * vel


def timp(f, vel, seed, dur=2.6):
    """A timpani stroke: the drumhead's inharmonic modes, the pitch settling a little after the
    strike, and the felt of the mallet."""
    r = rng(seed)
    t = _t(int(dur * SR))
    ph = 2 * np.pi * f * np.cumsum(1 + 0.03 * np.exp(-t / 0.05)) / SR
    x = np.zeros(len(t))
    for k, a, d in ((1.0, 1.0, 1.1), (1.504, 0.5, 0.7), (1.742, 0.35, 0.5), (2.0, 0.25, 0.45), (2.245, 0.15, 0.35), (2.494, 0.1, 0.3)):
        x += a * np.sin(k * ph + r.uniform(0, 6.3)) * np.exp(-t / d)
    x += bq(r.standard_normal(len(t)), "low", 1400) * np.exp(-t / 0.012) * 0.5
    return x * (1 - np.exp(-t / 0.0015)) * vel * 0.6


def impact(seed, f=36.71, dur=3.2, bright=1.0):
    """A hit: a low brass-like blast (detuned saws through a filter that opens on the strike and
    closes as it fades, a little driven), a sub that drops, and a crack of noise."""
    r = rng(seed)
    n = int(dur * SR)
    t = _t(n)
    src = np.zeros(n)
    for mult in (1, 2, 3, 4):
        for d in (-0.005, 0.0, 0.005):
            src += saw(f * mult * (1 + d), n, r.uniform()) / mult ** 0.6
    sweep = np.exp(-t / 0.22)
    x = bq(src, "low", 200 + 2400 * bright) * sweep + bq(src, "low", 320) * (1 - sweep)
    x = np.tanh(0.5 * x) * (1 - np.exp(-t / 0.006)) * np.exp(-t / 1.0)
    sub = np.sin(2 * np.pi * np.cumsum(58 * np.exp(-t / 0.35) + 31) / SR) * np.exp(-t / 0.9)
    crack = bq(r.standard_normal(n), "band", [300, 5000]) * np.exp(-t / 0.05) * 0.5
    return x * 0.8 + sub * 0.9 + crack


def riser(dur, seed):
    """Into a cut: a band of noise swept up (a state-variable filter) under a rising tone, swelling
    to the cut and stopping dead on it."""
    r = rng(seed)
    n = max(8, int(dur * SR))
    u = np.arange(n) / (n - 1)
    x = r.standard_normal(n)
    fc = 240 * (6800 / 240) ** (u ** 1.4)
    g = 2 * np.sin(np.pi * fc / SR)
    lp = bp = 0.0
    y = np.zeros(n)
    for i in range(n):
        hp = x[i] - lp - bp / 2.2
        bp += g[i] * hp
        lp += g[i] * bp
        y[i] = bp
    tone = np.sin(2 * np.pi * np.cumsum(150 * (620 / 150) ** u) / SR) * 0.22
    out = (y * 0.12 + tone) * u ** 2.6
    out[-int(0.004 * SR):] *= np.linspace(1, 0, int(0.004 * SR))
    return out


def swell_in(dur, seed):
    """A cymbal played backwards: air rising to the cut and stopping on it."""
    r = rng(seed)
    n = max(8, int(dur * SR))
    u = np.arange(n) / (n - 1)
    x = bq(r.standard_normal(n), "high", 2800) * 0.6 + bq(r.standard_normal(n), "band", [600, 2800]) * 0.25
    x *= u ** 3
    x[-int(0.004 * SR):] *= np.linspace(1, 0, int(0.004 * SR))
    return x


def sub_hit(seed):
    """The end card lands: a low drop and a breath of noise."""
    r = rng(seed)
    t = _t(int(2.4 * SR))
    x = np.sin(2 * np.pi * np.cumsum(64 * np.exp(-t / 0.6) + 31) / SR) * np.exp(-t / 0.75)
    return x + bq(r.standard_normal(len(t)), "low", 900) * np.exp(-t / 0.09) * 0.3


def glass(notes, dur, seed, attack=0.9, release=0.8):
    """A held glass note: pure, two voices a breath apart, a slow shimmer in it."""
    r = rng(seed)
    n = max(2, int(dur * SR))
    t = _t(n)
    x = np.zeros(n)
    for m in notes:
        f = midi(m)
        for d in (0.9994, 1.0006):
            p = r.uniform(0, 6.3)
            x += np.sin(2 * np.pi * f * d * t + p) + 0.22 * np.sin(4 * np.pi * f * d * t + p) + 0.06 * np.sin(6 * np.pi * f * d * t)
    x *= 1 - 0.12 * (0.5 + 0.5 * np.sin(2 * np.pi * 4.3 * t))
    return x * env_ar(n, attack, release) / (2 * len(notes))


def metal(f, dur, seed, sag=0.02):
    """Bowed metal: a plate's inharmonic partials drifting in and out, the pitch sinking."""
    r = rng(seed)
    n = max(2, int(dur * SR))
    t = _t(n)
    bend = 1 - sag * t / max(dur, 1e-6)
    x = np.zeros(n)
    for k, a in ((1.0, 1.0), (2.76, 0.5), (5.40, 0.3), (8.93, 0.15)):
        if f * k < SR / 2.2:
            am = 0.6 + 0.4 * np.sin(2 * np.pi * r.uniform(0.2, 0.9) * t + r.uniform(0, 6.3))
            x += a * am * np.sin(2 * np.pi * np.cumsum(f * k * bend) / SR + r.uniform(0, 6.3))
    x += bq(r.standard_normal(n), "band", [f * 0.9, f * 1.1]) * 0.15
    return x * env_ar(n, dur * 0.35, dur * 0.3) / 2


# ---------------------------------------------------------------- reading the film

def speech(lines, n):
    """Where the words are: the merged spans, and a smooth envelope that is 1 under speech."""
    S = SPEECH
    spans = []
    for a, b in sorted((max(0.0, l["start"] - S["pre"]), l["end"] + S["post"]) for l in lines):
        if spans and a - spans[-1][1] < S["bridge"]:
            spans[-1][1] = max(spans[-1][1], b)
        else:
            spans.append([a, b])
    m = n * 1000 // SR + 2
    target = np.zeros(m)
    for a, b in spans:
        target[int(a * 1000):int(b * 1000)] = 1.0
    ka, kr = 1 - np.exp(-1 / (S["attack"] * 1000)), 1 - np.exp(-1 / (S["release"] * 1000))
    out = np.empty(m)
    g = 0.0
    for i, v in enumerate(target):
        g += (v - g) * (ka if v > g else kr)
        out[i] = g
    return spans, np.interp(np.arange(n) * 1000.0 / SR, np.arange(m), out)


def _name(shot, start, end):
    hit = shot["start"] if 0 <= start - shot["start"] <= 0.5 else start - 0.06
    return {"hit": hit, "end": end, "shot": shot["id"], "scene": shot["scene"]}


def read_map(tl, script):
    """Every structural time the score is written to, from the timeline and the script."""
    shots, sc, cues = tl["shots"], script["shots"], tl["cues"]
    T = float(tl["seconds"])
    moments = dict(MOMENTS.get(int(tl["file"]), {}))
    for s in shots:
        if isinstance(sc[s["index"]].get("music"), str):
            moments[s["id"]] = sc[s["index"]]["music"]
    byid = {s["id"]: s for s in shots}
    pinned = lambda what: [byid[k] for k, v in moments.items() if v == what and k in byid]
    starts = [s["start"] for s in shots]

    body = next((s["start"] for s in shots if s["scene"] != "card"), 0.0)
    end_shot = next((s for s in shots if s["scene"] == "end"), None)
    for s in pinned("close"):
        end_shot = s
    end = end_shot["start"] if end_shot else T
    turn = next((s for s in shots if sc[s["index"]].get("turn")), None)
    for s in pinned("hold"):
        turn = s
    if turn is not None and not body < turn["start"] < end:
        turn = None
    limit = turn["start"] if turn else end

    # Names read over the loudspeakers: short PA lines before the turn.
    names = []
    for ln in tl["lines"]:
        if ln.get("fx") == "pa" and len(ln["text"].split()) <= 4 and body < ln["start"] < limit:
            names.append(_name(byid.get(ln["shot"]) or next(x for x in shots if x["start"] <= ln["start"] < x["end"]), ln["start"], ln["end"]))
    for s in pinned("name"):
        ls = [l for l in tl["lines"] if l["shot"] == s["id"]]
        first = min((l["start"] for l in ls), default=s["start"])
        if all(abs(nm["hit"] - first) > 1.0 for nm in names):
            names.append(_name(s, first, max((l["end"] for l in ls), default=s["start"] + 1.0)))
    kept = []
    for nm in sorted(names, key=lambda x: x["hit"]):
        if not kept or nm["hit"] - kept[-1]["end"] > 1.2:
            kept.append(nm)
    names = kept

    # The dread before each name; after it, quiet until the next dread (or the next cut).
    dreads = [s["start"] for s in pinned("dread")]
    floor = body
    for nm in names:
        cand = [x for x in starts if floor <= x <= nm["hit"] - 1.5]
        a = max(max(cand) if cand else max(floor, nm["hit"] - 2.5), nm["hit"] - DREAD_MAX)
        pin = [x for x in dreads if floor <= x < nm["hit"] - 0.5]
        nm["dread"] = max(pin) if pin else a
        floor = nm["end"] + 0.8
    for k, nm in enumerate(names):
        if k + 1 < len(names):
            nm["hush"] = names[k + 1]["dread"]
        else:
            nxt = [x for x in starts if x >= nm["end"] + 0.3]
            nm["hush"] = min(nxt[0] if nxt else T, nm["end"] + 2.5, limit)
        nm["hush"] = max(nm["hush"], nm["hit"] + 0.6)

    if turn:
        turn_a, turn_b = turn["start"], turn["end"]
    else:  # no turn: the theme still comes, past the middle, at a cut
        want = max((names[-1]["hush"] if names else body) + 4.0, body + 0.55 * (end - body))
        near = [x for x in starts if want <= x < end - 4]
        turn_a = turn_b = near[0] if near else min(want, end)

    turn_dread = None
    if not names:
        lo = body + 0.4 * (turn_a - body)
        cand = [x for x in starts if lo <= x <= turn_a - DREAD_MIN]
        turn_dread = max(max(cand) if cand else max(body, turn_a - DREAD_MIN), turn_a - DREAD_MAX, body)
        pin = [x for x in dreads if body <= x < turn_a]
        if pin:
            turn_dread = max(pin)

    after = room = None
    if names:
        last = names[-1]
        room_a = next((x["start"] for x in shots if x["start"] >= last["hush"] and x["scene"] != last["scene"] and x["start"] < turn_a), turn_a)
        after, room = (last["hush"], room_a), (room_a, turn_a)

    ghost = None
    if end_shot is not None and shots.index(end_shot) > 0:
        g = shots[shots.index(end_shot) - 1]
        marks = {c["sound"] for c in cues if c["shot"] == g["id"]}
        if g["scene"] == "square" or marks & {"motif-low", "static"}:
            ghost = g
    for s in pinned("ghost"):
        ghost = s
    if ghost is not None and ghost["start"] < turn_b + 3.0:
        ghost = None
    stop = ghost["start"] if ghost else end

    # The theme: small from the turn, in full from the next change of place.
    span = max(0.0, stop - turn_b)
    prom_a = max([turn_b] + [s["start"] for s in pinned("promise")][:1])
    pin = pinned("full")
    if pin:
        full_a = pin[0]["start"]
    else:
        cand = next((x["start"] for x in shots if turn and x["start"] >= turn_b and x["scene"] != turn["scene"] and x["start"] < stop), None)
        lo, hi = prom_a + min(4.0, 0.35 * span), prom_a + 0.7 * span
        if cand is None or not lo <= cand <= hi:
            want = prom_a + 0.45 * span if cand is None else min(max(cand, lo), hi)
            near = [x for x in starts if lo <= x <= hi]
            best = min(near, key=lambda x: abs(x - want)) if near else None
            cand = best if best is not None and abs(best - want) <= 3.5 else want
        full_a = cand
    full_a = min(max(full_a, prom_a), stop)

    cut = turn_b
    if turn:
        tc = [c["t"] for c in cues if c["shot"] == turn["id"] and c["t"] >= turn_a + 1.0]
        if tc:
            cut = min(tc) - 0.15
    return {
        "T": T, "body": body, "end": end, "turn": turn["id"] if turn else None, "turn_a": turn_a, "turn_b": turn_b, "cut": cut,
        "names": names, "turn_dread": turn_dread, "after": after, "room": room, "promise": (prom_a, full_a), "full": (full_a, stop),
        "ghost": (ghost["start"], end) if ghost else None, "ghost_shot": ghost["id"] if ghost else None,
        "silence": [(s["start"], s["end"]) for s in pinned("silence")],
        "hits": [s["start"] for s in pinned("hit")] + [s["start"] for s in pinned("sting") if s["start"] > 0.5],
    }


def grid(a, b, bpm0, bpm1, ramp_from):
    """Beats from a up to b (b itself not included), counted back from b so that b falls on a
    downbeat: bpm0 until ramp_from, then speeding up to bpm1 at b. (times, beat in the bar)."""
    out, t = [], b
    while True:
        u = 0.0 if t <= ramp_from or b <= ramp_from else (t - ramp_from) / (b - ramp_from)
        t -= 60.0 / (bpm0 + (bpm1 - bpm0) * u ** 1.2)
        if t < a - 1e-6:
            break
        out.append(t)
    out.reverse()
    k = len(out)
    return np.array(out), [(i - k) % 4 for i in range(k)]


def clock(beats, b):
    """The time of a fractional beat index (0 the first beat, len(beats) is b)."""
    bt = np.append(beats, b)
    first = bt[1] - bt[0] if len(bt) > 1 else 1.0
    return lambda x: float(bt[0] + x * first) if x < 0 else float(np.interp(x, np.arange(len(bt)), bt))


def third(ch):
    return 3 if ch.endswith("m") else 4


def fit_theme(a, b, pref, lo, hi, options):
    """How many bars of the theme fill a..b, and at what tempo: the whole-phrase count whose tempo is
    nearest the preferred one, inside lo..hi; else the shortest, clamped (and cut at b)."""
    span = max(0.1, b - a)
    best = None
    for nb in options:
        bpm = nb * 240.0 / span
        if lo <= bpm <= hi and (best is None or abs(bpm - pref) < best[0]):
            best = (abs(bpm - pref), nb, bpm)
    if best:
        return best[1], best[2]
    return options[0], float(np.clip(options[0] * 240.0 / span, lo, hi))


def theme_bars(nb):
    if nb <= 8:
        return list(range(nb))
    return list(range(8)) + ([4, 5, 6, 7] if nb == 12 else list(range(8)))


def dodge(t, raw):
    """A music-box note that would strike inside a word slips to the end of it if that is near;
    otherwise it plays softer."""
    for a, b in raw:
        if a <= t < b:
            return (b + 0.03, 1.0) if b - t <= 0.3 else (t, 0.7)
    return t, 1.0


# ---------------------------------------------------------------- the sections

def sting(B, m, cues, seed):
    """The file card: impact and string flash on the first frame, a low bed, the stamp, a riser."""
    L, body = LEVEL, m["body"]
    put(B["fx"], impact(seed, 36.71, 3.5), 0.0, gain=L["sting"])
    put(B["fx"], timp(midi(38), 1.0, seed + 1), 0.0, gain=L["timp"])
    put(B["mid"], strings([62, 69, 74, 76], 0.9, seed + 2, bright=4200, attack=0.004, release=0.75, voices=4, detune=0.008), 0.0, gain=L["stab"])
    if body > 1.5:
        put(B["low"], strings([38, 45], body + 0.6, seed + 3, bright=600, attack=0.8, release=0.7, trem=(3.5, 0.35)), 0.25, gain=L["bed"])
        for c in cues:
            if c["sound"] == "stamp" and c["t"] < body:
                put(B["fx"], timp(midi(38), 0.55, seed + 4), c["t"], gain=L["timp"])
        d = min(1.2, body - 0.3)
        put(B["fx"], riser(d, seed + 5), body - d, gain=L["riser"])
        put(B["fx"], timp(midi(38), 0.6, seed + 6), body, gain=L["timp"] * 0.7)


def pulse(B, a, b, dread_a, bpm0, cfg, seed, into, chords):
    """The count, then the dread. The count: a clock at bpm0, strings and a plucked arpeggio coming in,
    a heartbeat growing out of the clock. From dread_a: the heartbeat speeds up to the file's tempo,
    the groove comes in on the bass, tremolo strings and a timpani roll climb into b, where a name is
    read ('hit') or the turn falls silent ('turn')."""
    if b - a < 1.0:
        return 0
    L = LEVEL
    beats, pos = grid(a, b, bpm0, cfg["bpm"], dread_a)
    if len(beats) < 2:
        return 0
    at = clock(beats, b)
    steps, pattern = GROOVES[cfg["groove"]]
    count_len, dlen = max(0.0, dread_a - a), b - dread_a
    heart_from = a + 0.45 * count_len if count_len > 8 else a
    bars = [(i0, at(i0), at(i0 + 4)) for i0 in range(-pos[0], len(beats), 4)]
    whole = [k for k, (_, t0, t1) in enumerate(bars) if t1 <= dread_a + 0.05]
    seq = []
    for k, (_, t0, t1) in enumerate(bars):
        if t1 > dread_a + 0.05:
            seq.append("Dm")
        elif whole and k == whole[-1] and len(whole) >= 3:
            seq.append("A")
        else:
            seq.append(COUNT_CHORDS[k % len(COUNT_CHORDS)])
    # The count's strings, one chord per run of equal bars, with a low string at each change.
    k = 0
    while k < len(bars) and bars[k][1] < dread_a - 0.05:
        r = k
        while r + 1 < len(bars) and bars[r + 1][1] < dread_a - 0.05 and seq[r + 1] == seq[k]:
            r += 1
        t0, t1 = max(a, bars[k][1]), min(bars[r][2], dread_a)
        bass, notes = CHORDS[seq[k]]
        put(B["mid"], strings(notes, t1 - t0 + 0.9, seed + k, bright=1100, attack=1.2 if k == 0 else 0.7, release=0.9), t0, gain=L["pad"])
        put(B["low"], pluck(midi(bass), 0.6, seed + 40 + k, t60=3.5, bright=0.15), t0, gain=L["pad"])
        chords.append((t0, t1, seq[k]))
        k = r + 1
    # The arpeggio, in 8ths, from the second bar of the count.
    for k, (i0, t0, t1) in enumerate(bars):
        if t0 >= dread_a:
            break
        root = CHORDS[seq[k]][0] + 12
        arp = [root, root + 7, root + 12, root + 14, root + 12 + third(seq[k]), root + 14, root + 12, root + 7]
        if k >= 1 or count_len < 8:
            for j in range(8):
                t = at(i0 + j * 0.5)
                if a <= t < dread_a:
                    grow = min(1.0, (t - a) / 6.0)
                    put(B["mid"], pluck(midi(arp[j]), (0.8 if j % 2 == 0 else 0.6) * (0.5 + 0.5 * grow), seed + 300 + 8 * k + j, t60=1.4, bright=0.45),
                        t, pan=-0.3 if j % 2 else 0.3, gain=L["arp"])
        if k >= 2 and k % 2 == 0:
            put(B["low"], timp(midi(38), 0.35, seed + 500 + k), t0, gain=L["timp"])
    # The clock on every beat, dividing as the dread climbs; the heartbeat under it.
    for i, t in enumerate(beats):
        u = 0.0 if t < dread_a else (t - dread_a) / max(1e-6, dlen)
        lvl = min(1.0, (t - a) / 3.0 + 0.25) * (0.75 + 0.25 * u)
        put(B["top"], tick((1.0 if pos[i] == 0 else 0.62) * lvl, pos[i] == 2, seed + 600 + i % 16), t, pan=0.2 if i % 2 else -0.15, gain=L["tick"])
        sub = 4 if u > 0.75 else 2 if u > 0.35 else 1
        for j in range(1, sub):
            tt = at(i + j / sub)
            if tt < b - 0.03:
                put(B["top"], tick(0.4 * lvl, False, seed + 700 + j), tt, pan=0.3, gain=L["tick"])
        if t >= heart_from:
            hv = 0.45 + 0.25 * min(1.0, (t - heart_from) / max(1.0, dread_a - heart_from)) if t < dread_a else 0.7 + 0.3 * u
            put(B["low"], kick(hv), t, gain=L["heart"])
            put(B["low"], kick(hv * 0.6), t + min(0.17, 0.3 * (at(i + 1) - t)), gain=L["heart"])
    if dlen > 0.8:
        n = int((dlen + 0.05) * SR)
        u = np.arange(n) / n
        tr = strings([62, 65, 69], dlen + 0.05, seed + 800, bright=2600, attack=min(0.8, dlen * 0.3), release=0.02, trem=(10.5, 0.6))
        put(B["mid"], tr * (0.25 + 0.75 * u ** 1.5)[:, None], dread_a, gain=L["trem"])
        if dlen > 2.0:
            h = dlen * 0.45
            u2 = np.arange(int((h + 0.05) * SR)) / int((h + 0.05) * SR)
            cl = strings([74, 75], h + 0.05, seed + 801, bright=3200, attack=h * 0.6, release=0.02, trem=(12.0, 0.5))
            put(B["top"], cl * (u2 ** 1.2)[:, None], b - h, gain=L["trem"] * 0.6)
        chords.append((dread_a, b, "Dm"))
        for i0, t0, t1 in bars:
            for k, vel, ratio in pattern:
                x = i0 + k * 4.0 / steps
                t = at(x)
                if dread_a <= t < b - 0.03:
                    uu = (t - dread_a) / dlen
                    d = (at(x + 4.0 / steps) - t) * (0.9 if steps == 8 else 0.8)
                    put(B["low"], bass_note(midi(38) * ratio, d, vel * (0.55 + 0.45 * uu), uu, seed + 900 + k), t, gain=L["bass"])
        roll = min(2.2, dlen)
        x = float(next((i for i in range(len(beats)) if beats[i] >= b - roll), len(beats)))
        while at(x) < b - 0.02:
            t = at(x)
            uu = max(0.0, 1 - (b - t) / roll)
            put(B["low"], timp(midi(38), 0.15 + 0.6 * uu ** 1.5, seed + 1000 + int(x * 4)), t, pan=0.15 * (-1) ** int(x * 4), gain=L["roll"])
            x += 0.25
        d = min(1.8 if into == "hit" else 1.6, dlen)
        put(B["fx"], (riser if into == "hit" else swell_in)(d, seed + 1100), b - d, gain=L["riser"])
    return len(beats)


def name_hit(B, t, seed, weight):
    put(B["fx"], impact(seed, 36.71, 3.4), t, gain=LEVEL["hit"] * weight)
    put(B["fx"], timp(midi(38), 1.0, seed + 1), t, gain=LEVEL["timp"] * weight)


def aftermath(B, a, b, seed, chords):
    """After the last name: low strings, slow, and a low string plucked at each change."""
    if b - a < 1.0:
        return
    seg = (b - a) / len(AFTER_CHORDS) if b - a <= 10 else 4.2
    t, i = a, 0
    while t < b - 0.5:
        ch = AFTER_CHORDS[i % len(AFTER_CHORDS)]
        t1 = min(b, t + seg)
        bass, notes = CHORDS[ch]
        put(B["mid"], strings(notes, t1 - t + 1.2, seed + i, bright=900, attack=1.6 if i == 0 else 0.9, release=1.2), t, gain=LEVEL["after"])
        put(B["low"], pluck(midi(bass), 0.6, seed + 50 + i, t60=3.0, bright=0.2), t, gain=LEVEL["after"])
        chords.append((t, t1, ch))
        t, i = t1, i + 1


def room(B, a, b, seed, chords):
    """Up to the turn: a harp counting quarter notes over soft strings, the bars counted back from the
    turn so the last falls on the dominant; a swell into the turn."""
    if b - a < 1.5:
        return
    beats, pos = grid(a, b, COUNT_BPM, COUNT_BPM, b)
    if len(beats) < 1:
        return
    at = clock(beats, b)
    bars = list(range(-pos[0], len(beats), 4))
    for k, i0 in enumerate(bars):
        ch = ROOM_CHORDS[(k - len(bars)) % len(ROOM_CHORDS)]
        bass, notes = CHORDS[ch]
        t0, t1 = max(a, at(i0)), at(i0 + 4)
        last = k == len(bars) - 1
        put(B["mid"], strings(notes, t1 - t0 + 0.8, seed + k, bright=1300, attack=0.8, release=0.6 if last else 1.0), t0, gain=LEVEL["room"] * (1.15 if last else 1.0))
        chords.append((t0, t1, ch))
        root = bass + 12
        for j, note in enumerate((root, root + 7, root + 12, root + 12 + third(ch))):
            t = at(i0 + j)
            if a <= t < b - 0.05:
                put(B["mid"], pluck(midi(note), 0.75 if j == 0 else 0.6, seed + 100 + 4 * k + j, t60=2.2, bright=0.4), t, pan=-0.25 + 0.17 * j, gain=LEVEL["room"])
    d = min(1.5, b - a)
    put(B["fx"], swell_in(d, seed + 200), b - d, gain=LEVEL["riser"] * 0.6)


def hold(B, m, seed):
    """The turn: near-silence, one glass note (E and A, the dominant's top) held and gone before the
    shot's first cue."""
    a, cut = m["turn_a"], m["cut"]
    if cut - a > 0.6:
        put(B["top"], glass([76, 81], cut - a, seed, attack=min(1.0, (cut - a) * 0.4), release=min(0.6, (cut - a) * 0.3)), a, gain=LEVEL["glass"])


def promise(B, a, b, seed, raw, chords):
    """The theme small: the music box, its notes slipping into the gaps between words, over soft
    strings and a low string on each bar."""
    if b - a < 1.5:
        return None
    nb, bpm = fit_theme(a, b, BOX_BPM, 42, 88, [2, 4])
    beat = 60.0 / bpm
    for q, bi in enumerate(theme_bars(nb)):
        bar_t = a + q * 4 * beat
        if bar_t >= b - 0.1:
            break
        ch = HARMONY[bi]
        bass, notes = CHORDS[ch]
        put(B["mid"], strings(notes, min(4 * beat, b - bar_t) + 1.0, seed + q, bright=1200, attack=0.9, release=1.0), bar_t, gain=LEVEL["promise"])
        put(B["low"], pluck(midi(bass), 0.5, seed + 20 + q, t60=3.5, bright=0.15), bar_t, gain=LEVEL["promise"])
        chords.append((bar_t, min(b, bar_t + 4 * beat), ch))
        x = 0.0
        for k, (note, beats_) in enumerate(THEME[bi]):
            tn = bar_t + x * beat
            x += beats_
            if tn >= b - 0.05:
                break
            tn, vm = dodge(tn, raw)
            put(B["box"], mbox(midi(note + 12), (0.9 if k == 0 else 0.75) * vm, seed + 100 + 8 * q + k), tn, pan=0.15 * np.sin(k + q), gain=LEVEL["box"])
    return {"bars": nb, "bpm": round(bpm, 1)}


def full(B, a, b, cfg, seed, chords):
    """The theme in full: the melody on strings with the music box an octave over it, the harmony,
    the file's groove on the bass, the heartbeat on 1 and 3, timpani on the downbeat, the clock in
    8ths. A swell and a hit bring it in."""
    if b - a < 1.5:
        return None
    pref = cfg["bpm"] * FULL_RATIO
    nb, bpm = fit_theme(a, b, pref, 0.6 * pref, 1.35 * pref, [2, 4, 8, 12, 16])
    beat = 60.0 / bpm
    steps, pattern = GROOVES[cfg["groove"]]
    L = LEVEL
    put(B["fx"], swell_in(1.4, seed), a - 1.4, gain=L["riser"])
    put(B["fx"], impact(seed + 1, midi(CHORDS[HARMONY[0]][0] - 12), 2.8, bright=0.6), a, gain=L["hit"] * 0.45)
    for q, bi in enumerate(theme_bars(nb)):
        bar_t = a + q * 4 * beat
        if bar_t >= b - 0.1:
            break
        ch = HARMONY[bi]
        bass, notes = CHORDS[ch]
        grow = 0.75 + 0.25 * q / max(1, nb - 1)
        bar_len = min(4 * beat, b - bar_t)
        put(B["mid"], strings(notes + [notes[1] + 12, notes[2] + 12], bar_len + 0.6, seed + 10 + q, bright=2000, attack=0.25, release=0.6), bar_t, gain=L["full"] * grow)
        chords.append((bar_t, bar_t + bar_len, ch))
        x = 0.0
        for k, (note, nbeats) in enumerate(THEME[bi]):
            tn = bar_t + x * beat
            x += nbeats
            if tn >= b - 0.05:
                break
            d = min(nbeats * beat, b - tn)
            put(B["mid"], strings([note], d + 0.25, seed + 200 + 8 * q + k, bright=2600, attack=0.05, release=0.3, detune=0.004), tn, gain=L["melody"] * grow)
            put(B["box"], mbox(midi(note + 12), 0.8, seed + 300 + 8 * q + k), tn, pan=0.2, gain=L["box"] * 0.7)
        for k, vel, ratio in pattern:
            tn = bar_t + k * 4 * beat / steps
            if tn < b - 0.03:
                d = min(4 * beat / steps * (0.9 if steps == 8 else 0.8), b - tn)
                put(B["low"], bass_note(midi(bass) * ratio, d, vel * grow, 0.5, seed + 400 + k), tn, gain=L["bass"])
        for bt in (0, 2):
            tn = bar_t + bt * beat
            if tn < b - 0.05:
                put(B["low"], kick(0.8 * grow), tn, gain=L["heart"])
                put(B["low"], kick(0.5 * grow), tn + 0.16, gain=L["heart"])
        put(B["low"], timp(midi(bass + 12), 0.7 * grow, seed + 500 + q), bar_t, gain=L["timp"])
        for j in range(8):
            tn = bar_t + j * beat / 2
            if tn < b - 0.03:
                put(B["top"], tick(0.5 if j % 2 == 0 else 0.3, j % 4 == 2, seed + 600 + j), tn, pan=0.2 if j % 2 else -0.2, gain=L["tick"] * 0.8)
    return {"bars": nb, "bpm": round(bpm, 1)}


def ghost(B, a, b, seed, chords):
    """The hooded figure's shot: a low cluster (D, E-flat, A) sagging like slowed tape, bowed metal on
    the tritone, the theme's count played backwards and out of tune, one late heartbeat."""
    dur = b - a
    if dur < 0.8:
        return
    L = LEVEL
    put(B["low"], strings([38, 39, 45], dur + 0.3, seed, bright=650, attack=min(1.2, dur * 0.3), release=0.6, sag=0.012), a, gain=L["ghost"])
    put(B["top"], metal(midi(68), dur, seed + 1), a + 0.15, pan=0.4, gain=L["ghost"] * 0.5)
    for k, note in enumerate((89, 86, 86, 86)):
        tn = a + 0.9 + k * 0.8
        if tn < b - 0.1:
            x = mbox(midi(note) * 0.983, 0.7, seed + 10 + k, reverse=True)
            put(B["box"], x, tn - len(x) / SR, pan=-0.3 + 0.2 * k, gain=L["box"] * 0.6)
    put(B["low"], kick(0.5), a + 1.3, gain=L["heart"])
    put(B["low"], kick(0.3), a + 1.47, gain=L["heart"])
    chords.append((a, b, "D-Eb-A"))


def close(B, a, T, cues, seed, chords):
    """The end card: a low hit; the archive motif, the music box an octave over the library's bell and
    low strings an octave under it, harmonised D minor, A minor under its E, D minor under its last A."""
    L = LEVEL
    put(B["fx"], sub_hit(seed), a, gain=L["hit"] * 0.8)
    put(B["fx"], timp(midi(38), 0.6, seed + 1), a, gain=L["timp"])
    mc = [c["t"] for c in cues if c["sound"] == "motif" and a - 0.05 <= c["t"] < T]
    tm = mc[0] if mc else a + 0.3
    segs = [(a, tm + MOTIF[2][1], "Dm"), (tm + MOTIF[2][1], tm + MOTIF[3][1], "Am"), (tm + MOTIF[3][1], T, "Dm")]
    for i, (s0, s1, ch) in enumerate(segs):
        if s1 - s0 < 0.05:
            continue
        bass, notes = CHORDS[ch]
        rel = 1.4 if i == 2 else 0.3
        put(B["mid"], strings(notes, s1 - s0 + rel, seed + 20 + i, bright=1500, attack=0.15 if i else 0.4, release=rel), s0, gain=L["close"])
        put(B["low"], pluck(midi(bass), 0.7, seed + 30 + i, t60=3.0, bright=0.2), s0, gain=L["close"])
        chords.append((s0, min(s1, T), ch))
    for i, (f, off) in enumerate(MOTIF):
        put(B["box"], mbox(f * 2, 0.6 if mc else 0.9, seed + 40 + i), tm + off, gain=L["box"])
        d = (MOTIF[i + 1][1] - off) if i + 1 < len(MOTIF) else max(0.5, T - tm - off)
        low = int(round(12 * np.log2(f / 440.0) + 69)) - 12
        put(B["mid"], strings([low], d + 0.4, seed + 50 + i, bright=1100, attack=0.08, release=0.5 if i < 3 else 1.2), tm + off, gain=L["close"] * 0.6)


# ---------------------------------------------------------------- the score

def score(tl, script):
    file_no = int(tl["file"])
    cfg = settings(file_no)
    T = float(tl["seconds"])
    n = int(round(T * SR))
    m = read_map(tl, script)
    seed = 9000 + file_no * 101
    B = {k: np.zeros((n, 2)) for k in BUS}
    chords = []
    spans, talk = speech(tl["lines"], n)
    raw = [(l["start"], l["end"]) for l in tl["lines"]]
    cues = tl["cues"]
    beats = 0

    if m["body"] > 0.5:
        sting(B, m, cues, seed + 10)
    if m["names"]:
        first = m["names"][0]
        beats += pulse(B, m["body"], first["hit"], first["dread"], COUNT_BPM, cfg, seed + 100, "hit", chords)
        for k, nm in enumerate(m["names"]):
            if k:
                beats += pulse(B, nm["dread"], nm["hit"], nm["dread"], cfg["bpm"] * 0.85, cfg, seed + 100 + 37 * k, "hit", chords)
            name_hit(B, nm["hit"], seed + 200 + 7 * k, 1.0 if k == 0 else 0.8)
        aftermath(B, *m["after"], seed + 300, chords)
        room(B, *m["room"], seed + 400, chords)
    else:
        beats += pulse(B, m["body"], m["turn_a"], m["turn_dread"], COUNT_BPM, cfg, seed + 100, "turn", chords)
    if m["turn"]:
        hold(B, m, seed + 500)
    small = promise(B, *m["promise"], seed + 600, raw, chords)
    big = full(B, *m["full"], cfg, seed + 700, chords)
    if m["ghost"]:
        ghost(B, *m["ghost"], seed + 800, chords)
    if m["end"] < T - 0.3:
        close(B, m["end"], T, cues, seed + 900, chords)
    for k, t in enumerate(m["hits"]):
        name_hit(B, t, seed + 950 + k, 0.8)

    # Gates: quiet after a name and in pinned silences (the rooms ring on); a loud tape tear stops
    # everything dead; cannons push the score down for a moment.
    soft, hard, dip = np.ones(n), np.ones(n), np.ones(n)

    def hole(g, a, b, fin, fout):
        i, j = int(a * SR), min(n, int(b * SR))
        if j <= i:
            return
        i0 = max(0, i - int(fin * SR))
        if i > i0:
            g[i0:i] *= np.linspace(1, 0, i - i0)
        g[i:j] = 0
        k = min(n, j + int(fout * SR))
        if k > j:
            g[j:k] *= np.linspace(0, 1, k - j)

    for nm in m["names"]:
        hole(soft, nm["hit"], nm["hush"], 0.012, 0.3)
    for a, b in m["silence"]:
        hole(soft, a, b, 0.05, 0.3)
    for c in cues:
        if c["sound"] == "static" and c.get("gain", -20) >= -10 and c["t"] < m["end"] - 0.05:
            e = min(c["t"] + 0.45, m["end"])
            hole(hard, c["t"], e, 0.008, 0.0 if e >= m["end"] else 0.3)
        elif c["sound"] == "cannon":
            i = int(c["t"] * SR)
            seg = dip[i:i + int(0.9 * SR)]
            seg *= 0.15 + 0.85 * (np.arange(len(seg)) / (0.9 * SR)) ** 0.7

    out = np.zeros((n, 2))
    for k, (t60, wet, scoop, duck) in BUS.items():
        x = B[k] if k == "fx" else B[k] * (soft * dip)[:, None]
        if wet:
            x = x + space(x, t60, seed + 50 + len(k)) * wet
        if scoop:
            x = x - bq(x, "band", list(SCOOP), 2, zero_phase=True) * (scoop * talk)[:, None]
        if duck:
            x = x * (1 - duck * talk)[:, None]
        out += x * hard[:, None]
    f = min(n, int(0.6 * SR))
    out[n - f:] *= np.linspace(1, 0, f)[:, None]

    r2 = lambda x: round(float(x), 2)
    sec = [("sting", 0.0, m["body"])]
    if m["names"]:
        sec.append(("count", m["body"], m["names"][0]["dread"]))
        for nm in m["names"]:
            sec += [("dread", nm["dread"], nm["hit"]), ("name", nm["hit"], nm["hush"])]
        sec += [("after", *m["after"]), ("room", *m["room"])]
    else:
        sec += [("count", m["body"], m["turn_dread"]), ("dread", m["turn_dread"], m["turn_a"])]
    if m["turn"]:
        sec.append(("turn", m["turn_a"], m["turn_b"]))
    sec += [("promise", *m["promise"]), ("full", *m["full"])]
    if m["ghost"]:
        sec.append(("ghost", *m["ghost"]))
    sec.append(("close", m["end"], T))
    first_peak = m["names"][0]["hit"] if m["names"] else m["turn_a"]
    report = {
        "bpm": cfg["bpm"], "groove": cfg["groove"],
        "build": [r2(m["body"]), r2(first_peak)], "turn": [r2(m["turn_a"]), r2(m["turn_b"])], "after": [r2(m["turn_b"]), r2(m["end"])],
        "sections": [[s, r2(a), r2(b)] for s, a, b in sec if b - a > 0.05],
        "names": [r2(nm["hit"]) for nm in m["names"]],
        "theme": {"promise": small, "full": big},
        "ghost_shot": m["ghost_shot"],
        "chords": [[r2(a), r2(b), c] for a, b, c in sorted(chords)],
        "beats": beats,
        "speech_spans": len(spans),
    }
    return out.astype(np.float32), report


if __name__ == "__main__":
    import soundfile as sf
    arg = sys.argv[1]
    d = Path(arg) if Path(arg).is_dir() else Path(__file__).resolve().parents[1] / "output" / arg
    tl = json.loads((d / "timeline.json").read_text())
    sc = json.loads((d / "script.json").read_text())
    if "--map" in sys.argv:
        print(json.dumps(read_map(tl, sc), indent=1, default=str))
        raise SystemExit
    x, rep = score(tl, sc)
    peak = float(np.max(np.abs(x))) or 1.0
    sf.write(str(d / "score.wav"), x / peak * 0.89, SR, subtype="PCM_24")
    print(json.dumps(rep))
