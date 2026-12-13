#!/usr/bin/env python3
"""The Unaired Games' score: an original pulse under each Short, synthesised from its timeline.

  from score import score
  music, report = score(timeline, script)        (stereo float32 at 48 kHz, the file's length)

  .venv/bin/python unaired/tools/score.py 001    writes output/001/score.wav to listen to alone

Nothing is sampled: oscillators and seeded noise only, so the music is original (licences.md). It
follows the shape of the story, read from the timeline:

  card    no pulse: the archive motif has the opening to itself. A riser pulls into the first shot.
  build   from the first shot to the turn: a low ostinato on the file's chord, a clock ticking over
          it, then a heartbeat kick, each layer coming in as the turn gets nearer.
  turn    a riser into the turn shot, then the pulse drops out: the turn plays over the drone alone.
  after   from the shot after the turn to the end card: the ostinato again, on the warmer chord,
          at half the drive.
  end     a low hit as the end card lands; the motif and the drone close the file.

Cannons cut through it (the music ducks out of each one's way, with a short riser in), and where
the feed tears the music stops dead for a moment. Each file has its own tempo and groove (FILES),
the way each has its own camera language. The mixer levels it and ducks it under speech.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sound import SR, filt, rng  # noqa: E402  the library's own building blocks

# The drone's roots (tools/mix.py CHORDS): D before the turn, B-flat after it.
ROOT = {"build": 73.42, "after": 58.27}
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
# Tempo and groove per file; a new file gets one from its number.
FILES = {
    1: {"bpm": 92, "groove": "tresillo"},
    2: {"bpm": 86, "groove": "straight"},
    3: {"bpm": 76, "groove": "sparse"},
    4: {"bpm": 104, "groove": "sixteenths"},
    5: {"bpm": 90, "groove": "tresillo"},
}
# Layer levels (linear, before the mixer sets the bus against the dialogue).
BASS, TICK, KICK, RISE, HIT = 1.0, 0.55, 0.9, 0.5, 0.8
# Where the layers come in, by how far the build has got (0 at the first shot, 1 at the turn).
TICK_FROM, KICK_FROM = 0.3, 0.62


def settings(file_no):
    if file_no in FILES:
        return FILES[file_no]
    names = sorted(GROOVES)
    return {"bpm": 84 + (file_no * 7) % 22, "groove": names[file_no % len(names)]}


def _t(n):
    return np.arange(n) / SR


def bass_note(f, dur, vel, bright, seed):
    """One note of the ostinato. A plucked saw an octave above the root carries it (a phone speaker
    can play that), over a sub sine on the root for headphones; the pluck's filter opens on the
    attack and closes as it decays, and the whole is a little saturated."""
    r = rng(seed)
    n = int((dur + 0.09) * SR)
    t = _t(n)
    saw = np.zeros(n)
    for det in (-0.0035, 0.0035):
        ph = (2 * f * (1 + det) * t + r.uniform(0, 1)) % 1.0
        saw += 2 * ph - 1
    grit = 2 * ((f * t + r.uniform(0, 1)) % 1.0) - 1
    raw = saw * 0.5 + grit * 0.2
    open_ = filt(raw, "low", 1100 + 1500 * bright, 2)
    shut = filt(raw, "low", 380 + 160 * bright, 2)
    sweep = np.exp(-t / 0.06)
    pluck = open_ * sweep + shut * (1 - sweep)
    sub = np.sin(2 * np.pi * f * t) * 0.55
    env = np.minimum(1, t / 0.004) * (0.5 + 0.5 * np.exp(-t / 0.1))
    rel = int(0.09 * SR)
    env[-rel:] *= np.linspace(1, 0, rel) ** 2
    x = np.tanh(1.6 * (pluck + sub) * env) / np.tanh(1.6)
    return x * vel


def tick(vel, tock, seed):
    """The clock: a dry tick (or the lower tock) of filtered noise with a small wooden body."""
    r = rng(seed)
    n = int(0.06 * SR)
    t = _t(n)
    noise = r.standard_normal(n)
    hi = filt(noise, "high", 5200 if not tock else 3600, 2) * np.exp(-t / 0.006)
    body_f = 1900 if not tock else 1350
    body = np.sin(2 * np.pi * body_f * t) * np.exp(-t / 0.012) * 0.35
    return (hi * 0.8 + body) * vel


def kick(vel):
    """A heartbeat thump: a sine that drops in pitch, with a soft click so a phone speaker hears it."""
    n = int(0.5 * SR)
    t = _t(n)
    f = 98 * np.exp(-t / 0.04) + 46
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.17)
    # The part a phone can play: a short knock an octave and a half up, and a click.
    knock = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.035) * 0.45
    click = np.sin(2 * np.pi * 1100 * t) * np.exp(-t / 0.003) * 0.15
    return (x + knock + click) * vel


def riser(dur, seed):
    """Into a cut: a band of noise swept up (a state-variable filter) under a rising tone, swelling
    to the cut and stopping dead on it."""
    r = rng(seed)
    n = max(8, int(dur * SR))
    u = np.arange(n) / (n - 1)
    x = r.standard_normal(n)
    fc = 240 * (6800 / 240) ** (u ** 1.4)
    q = 2.2
    lp = bp = 0.0
    y = np.zeros(n)
    for i in range(n):
        g = 2 * np.sin(np.pi * fc[i] / SR)
        hp = x[i] - lp - bp / q
        bp += g * hp
        lp += g * bp
        y[i] = bp
    tone_f = 150 * (620 / 150) ** u
    tone = np.sin(2 * np.pi * np.cumsum(tone_f) / SR) * 0.22
    swell = u ** 2.6
    out = (y * 0.12 + tone) * swell
    out[-int(0.004 * SR):] *= np.linspace(1, 0, int(0.004 * SR))
    return out


def sub_hit(seed):
    """The end card lands: a low drop and a breath of noise, two seconds long."""
    r = rng(seed)
    n = int(2.4 * SR)
    t = _t(n)
    f = 64 * np.exp(-t / 0.6) + 31
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.75)
    air = filt(r.standard_normal(n), "low", 900, 2) * np.exp(-t / 0.09) * 0.3
    return x + air


def add(bus, x, at, pan=0.0):
    i = int(round(at * SR))
    if i >= len(bus) or i + len(x) <= 0:
        return
    if i < 0:
        x, i = x[-i:], 0
    j = min(len(bus), i + len(x))
    a = (pan + 1) * np.pi / 4
    bus[i:j, 0] += x[: j - i] * np.cos(a) * np.sqrt(2)
    bus[i:j, 1] += x[: j - i] * np.sin(a) * np.sqrt(2)


def sections(tl, script):
    """(build start, turn start, turn end, end-card start) in seconds. With no turn, the build runs
    to the end card and there is no 'after'."""
    shots = tl["shots"]
    body = next((s["start"] for s in shots if s["scene"] != "card"), 0.0)
    end = next((s["start"] for s in shots if s["scene"] == "end"), tl["seconds"])
    turn = next((s for s in shots if script["shots"][s["index"]].get("turn")), None)
    if turn is None or turn["start"] <= body:
        return body, end, end, end
    return body, turn["start"], turn["end"], end


def score(tl, script):
    file_no = int(tl["file"])
    cfg = settings(file_no)
    beat = 60.0 / cfg["bpm"]
    steps, pattern = GROOVES[cfg["groove"]]
    step = 4 * beat / steps
    n = int(round(tl["seconds"] * SR))
    bus = np.zeros((n, 2), dtype=np.float64)
    body, turn_a, turn_b, end = sections(tl, script)
    seed = 9000 + file_no * 101
    counts = {"notes": 0, "ticks": 0, "kicks": 0, "risers": 0}

    # ------------------------------------------------ the pulse: build, then after
    def play(a, b, name):
        if b - a < beat:
            return
        root = ROOT[name]
        bars = int(np.ceil((b - a) / (4 * beat)))
        for bar in range(bars):
            t_bar = a + bar * 4 * beat
            for k, vel, ratio in pattern:
                t = t_bar + k * step
                if t >= b - 0.02:
                    continue
                prog = (t - a) / max(1e-6, b - a)
                if name == "build":
                    drive = prog
                    level = 0.55 + 0.45 * prog
                else:
                    # After the turn: half the drive (quarter notes only), easing up toward the end.
                    if k % (steps // 4) != 0:
                        continue
                    drive = 0.25 + 0.2 * prog
                    level = 0.6 + 0.15 * prog
                dur = min(step * (0.9 if steps == 8 else 0.8), b - t)
                x = bass_note(root * ratio, dur, vel * level * BASS, drive, seed + counts["notes"] % 37)
                add(bus, x, t)
                counts["notes"] += 1
            # The clock: 16ths (8ths after the turn), coming in once the build is under way.
            per = 16 if name == "build" else 8
            for j in range(per):
                t = t_bar + j * 4 * beat / per
                if t >= b - 0.02:
                    continue
                prog = (t - a) / max(1e-6, b - a)
                if name == "build":
                    if prog < TICK_FROM:
                        continue
                    level = min(1.0, (prog - TICK_FROM) / 0.15) * (0.6 + 0.4 * prog)
                else:
                    level = 0.55
                accent = 1.0 if j % (per // 4) == 0 else 0.55 if j % 2 == 0 else 0.35
                add(bus, tick(accent * level * TICK, j % (per // 2) == per // 4, seed + 7 + j), t, 0.25 if j % 2 else -0.15)
                counts["ticks"] += 1
            # The heartbeat: lub-dub on beats 1 and 3, late in the build only.
            if name == "build":
                for bt in (0, 2):
                    t = t_bar + bt * beat
                    prog = (t - a) / max(1e-6, b - a)
                    if t >= b - 0.05 or prog < KICK_FROM:
                        continue
                    level = min(1.0, (prog - KICK_FROM) / 0.12)
                    add(bus, kick(level * KICK), t)
                    add(bus, kick(level * KICK * 0.62), t + 0.17)
                    counts["kicks"] += 2

    play(body, turn_a, "build")
    if turn_b < end:
        play(turn_b, end, "after")

    # ------------------------------------------------ gates: the turn, the cannons, the tears
    gain = np.ones(n)
    ramp = lambda m: np.linspace(0, 1, max(1, m))

    def hole(a, b, fade_in=0.02, fade_out=0.25):
        i, j = int(a * SR), int(b * SR)
        if j <= i:
            return
        fi, fo = int(fade_in * SR), int(fade_out * SR)
        gain[max(0, i - fi):i] *= 1 - ramp(min(fi, i))
        gain[i:j] = 0
        gain[j:j + fo] *= ramp(len(gain[j:j + fo]))

    if turn_b > turn_a:
        hole(turn_a, turn_b, 0.015, 0.6)
    hole(end, tl["seconds"] + 1, 0.02, 0.0)
    for c in tl["cues"]:
        if c["sound"] == "cannon":
            i = int(c["t"] * SR)
            m = int(0.9 * SR)
            seg = gain[i:i + m]
            dip = 0.15 + 0.85 * (np.arange(len(seg)) / m) ** 0.7
            seg *= dip
        elif c["sound"] == "static" and c.get("gain", -20) >= -8:
            hole(c["t"], c["t"] + 0.5, 0.01, 0.35)
    bus *= gain[:, None]

    # ------------------------------------------------ risers and hits (outside the gates)
    def rise(at, dur, level):
        if at - dur < 0.2:
            dur = at - 0.2
        if dur < 0.25:
            return
        x = riser(dur, seed + 300 + counts["risers"]) * level * RISE
        add(bus, x, at - dur, 0.1)
        counts["risers"] += 1

    rise(body, 1.1, 0.8)
    if turn_b > turn_a:
        rise(turn_a, 1.6, 1.0)
    cannons = sorted(c["t"] for c in tl["cues"] if c["sound"] == "cannon" and body + 1 < c["t"] < end)
    for k, t in enumerate(cannons):
        rise(t, 0.55, 0.7 if k == 0 or t - cannons[k - 1] > 4 else 0.45)
    if end < tl["seconds"]:
        rise(end, 1.2, 0.85)
        add(bus, sub_hit(seed + 500) * HIT, end)

    out = bus.astype(np.float32)
    report = {"bpm": cfg["bpm"], "groove": cfg["groove"], "build": [round(body, 2), round(turn_a, 2)],
              "turn": [round(turn_a, 2), round(turn_b, 2)], "after": [round(turn_b, 2), round(end, 2)], **counts}
    return out, report


if __name__ == "__main__":
    import soundfile as sf
    no = sys.argv[1]
    d = Path(__file__).resolve().parents[1] / "output" / no
    tl = json.loads((d / "timeline.json").read_text())
    sc = json.loads((d / "script.json").read_text())
    x, rep = score(tl, sc)
    peak = float(np.max(np.abs(x))) or 1.0
    sf.write(str(d / "score.wav"), x / peak * 0.89, SR, subtype="PCM_24")
    print(json.dumps(rep))
