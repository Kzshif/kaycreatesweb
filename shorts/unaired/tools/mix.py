#!/usr/bin/env python3
"""The soundtrack of a Short of The Unaired Games, built from its timeline and the channel's own sound
library (unaired/sound/, every sound synthesised by tools/sound.py: see licences.md).

  .venv/bin/python unaired/tools/mix.py <outdir>       (outdir = unaired/output/NNN)

Reads timeline.json and script.json from outdir and the dry lines in outdir/voice/. Writes mix.wav
(48 kHz stereo, 24-bit) and mix-report.json. Nobody listens to this mix before it ships, so every
level is measured and reported:

  voice    each line where the timeline puts it; through the square's loudspeakers ('pa'), or with
           the room it was spoken in (a small room, the open square, the platform). Dialogue sits at
           -16 LUFS before mastering.
  ambience the place's bed, changing a few frames before the picture does (a J-cut), ducked under
           speech.
  drone    a held chord under the whole file that turns when the story turns, and resolves on the
           end card under the archive motif. Ducked under speech.
  music    the file's own score (tools/score.py): a pulse that builds to the turn, drops out for it,
           and comes back warmer after. Set MUSIC_LU under the dialogue in the gaps and ducked a
           further MUSIC_UNDER under speech, so the words always sit on top.
  effects  the script's cues. Every library sound is levelled first, so a cue's gain is against the
           dialogue: 0 dB is as loud as the loudest words. A soft tick of tape damage at every
           glitch the picture has.
  master   one fixed gain to -14 LUFS, then a look-ahead limiter for a true peak at or below -2 dB, so the
           AAC encode (which adds up to ~0.7 dB of inter-sample overshoot) still lands under -1 dBTP.
"""
import importlib.util
import json
import os
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

TOOLS = Path(__file__).resolve().parent
UNAIRED = TOOLS.parent
sys.path.insert(0, str(TOOLS))
import sound  # noqa: E402  the library's own building blocks
from score import score as make_score  # noqa: E402  the pulse under each file

# The measured mastering tools (EBU R128 loudness by ffmpeg, a look-ahead limiter, a duck curve) are
# shared with the finance channel's mixer; loaded by path, since both files are called mix.py.
_spec = importlib.util.spec_from_file_location("shared_mix", UNAIRED.parent / "pipeline" / "mix.py")
_shared = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_shared)
duck_curve, fit, loudness, voice_activity = _shared.duck_curve, _shared.fit, _shared.loudness, _shared.voice_activity

SR = 48000
TARGET_LUFS = -14.0
TRUE_PEAK = -2.0
DIALOGUE_LUFS = -16.0
LIB = UNAIRED / "sound"

# Each place's bed, by scene key. A shot can name another with set.amb.
AMB = {"square": "amb-square", "goodbye": "amb-room", "platform": "amb-platform", "card": "amb-archive", "end": "amb-archive",
       "index": "amb-archive", "record": "amb-archive", "static": None, "prairie": "amb-prairie", "hall": "amb-hall", "capitol": "amb-capitol",
       "archive": "amb-archive", "tour": "amb-tour", "yard": "amb-yard", "corridor": "amb-capitol", "glassroom": "amb-capitol",
       "interview": "amb-hall", "torroom": "amb-quarters", "quarry": "amb-quarry", "night": "amb-night", "daytwo": "amb-quarry", "tunnel": "amb-tunnel", "train": "amb-train"}
# How far each bed sits under the dialogue in the gaps, and under speech (dB).
AMB_GAPS, AMB_UNDER = -10.0, -20.0
DRONE_GAPS, DRONE_UNDER = -12.0, -22.0  # under the score as well as the words since v4
# The score: its loudness against the dialogue's in the gaps (LU), and how far it ducks under speech.
MUSIC_LU, MUSIC_UNDER = -7.0, -8.0
# The least the score may sit under the voice while someone speaks (dB, RMS over the spoken stretches).
MUSIC_CLEAR = 12.0
# The voice in its place: (reverb seconds, wet mix). The narrator is close, in a small dead booth: just
# enough air that the voice sits in the film instead of on top of it (bone dry, it read as synthetic).
NARRATOR_ROOM = (0.3, 0.05)
ROOM = {"square": (0.9, 0.09), "goodbye": (0.45, 0.12), "platform": (0.7, 0.1), "card": (0.25, 0.04), "end": (0.25, 0.04),
        "yard": (1.6, 0.16), "corridor": (0.9, 0.1), "glassroom": (0.6, 0.08), "interview": (1.2, 0.1), "torroom": (0.4, 0.06),
        "quarry": (1.8, 0.13), "train": (0.35, 0.08)}
# The drone's chords (Hz). Before the turn: an open fifth with a ninth worrying at it. After: the
# sixth chord, warmer and sadder. The end card: D minor, under the archive's D-F-E-A.
CHORDS = {"before": [73.42, 110.0, 164.81], "after": [58.27, 87.31, 146.83], "end": [73.42, 110.0, 174.61]}


def tp_limit(x, ceiling_db, lookahead=0.005, release=0.08):
    """A true-peak limiter: the shared look-ahead limiter's gain law, driven by the peaks between
    samples too (4x oversampled), so nothing reconstructs above the ceiling on playback."""
    from scipy import signal as sig

    c = 10 ** (ceiling_db / 20)
    up = np.abs(sig.resample_poly(x, 4, 1, axis=0))
    up = up[: len(x) * 4].reshape(len(x), 4, -1).max(axis=(1, 2))
    peak = np.maximum(up, np.abs(x).max(axis=1))
    need = np.minimum(1.0, c / np.maximum(peak, 1e-9))
    if need.min() >= 1.0:
        return x, 0
    w = int(lookahead * SR)
    ahead = np.lib.stride_tricks.sliding_window_view(np.concatenate([need, np.ones(w)]), w + 1).min(axis=1)
    g = np.ones(len(x))
    k = 1 - np.exp(-1 / (release * SR))
    hot = np.flatnonzero(ahead < 1.0)
    i, n = 0, len(x)
    while i < len(hot):
        j, cur = hot[i], 1.0
        while j < n and (ahead[j] < 1.0 or cur < 0.9999):
            cur = ahead[j] if ahead[j] < cur else cur + (1.0 - cur) * k
            g[j] = cur
            j += 1
        while i < len(hot) and hot[i] < j:
            i += 1
    return (x * g[:, None]).astype(np.float32), int((need < 1.0).sum())


def stereo(x, pan=0.0):
    a = (pan + 1) * np.pi / 4
    return np.stack([x * np.cos(a) * np.sqrt(2), x * np.sin(a) * np.sqrt(2)], axis=1).astype(np.float32)


def add(bus, x, t, gain_db=0.0):
    """Add a stereo or mono clip into a stereo bus at t seconds."""
    if x.ndim == 1:
        x = stereo(x)
    s = int(round(t * SR))
    if s < 0:
        x, s = x[-s:], 0
    if s >= len(bus):
        return
    x = x[: len(bus) - s]
    bus[s : s + len(x)] += x * 10 ** (gain_db / 20)


def peak_rms_db(x, win=0.4):
    """The level of a sound's loudest 400 ms, in dB: how loud it sounds at its height."""
    m = x if x.ndim == 1 else x.mean(axis=1)
    w = int(win * SR)
    if len(m) <= w:
        return 20 * np.log10(np.sqrt(np.mean(m ** 2)) + 1e-12)
    c = np.cumsum(np.concatenate([[0.0], m.astype(np.float64) ** 2]))
    return 10 * np.log10(np.max((c[w:] - c[:-w]) / w) + 1e-12)


_lib = {}


def lib(name, ref_db):
    """A library sound, levelled so its loudest 400 ms sit at ref_db."""
    if name not in _lib:
        x, sr = sf.read(str(LIB / f"{name}.wav"), dtype="float32")
        assert sr == SR, f"{name}: {sr} Hz"
        _lib[name] = x
    x = _lib[name]
    return (x * 10 ** ((ref_db - peak_rms_db(x)) / 20)).astype(np.float32)


def bed(name, n, seed):
    """n samples of a looping bed, starting at a seeded point in the loop."""
    x, _ = sf.read(str(LIB / f"{name}.wav"), dtype="float32")
    start = int(np.random.default_rng(seed).uniform(0, len(x)))
    reps = int(np.ceil((n + start) / len(x))) + 1
    return np.tile(x, reps)[start : start + n]


def ramp(n, fin, fout):
    e = np.ones(n, dtype=np.float32)
    a, b = min(n, int(fin * SR)), min(n, int(fout * SR))
    if a:
        e[:a] = np.linspace(0, 1, a)
    if b:
        e[n - b :] *= np.linspace(1, 0, b)
    return e


def compress(x, threshold_db=-13.0, ratio=3.5, attack=0.002, release=0.09, knee=6.0):
    """A dialogue compressor: the loudest syllables come down so the words sit evenly, as broadcast
    speech does. Peak-sensing at a 1 ms control rate, soft knee, gain smoothed (fast down, slow up)."""
    blk = 48
    m = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    nb = int(np.ceil(len(m) / blk))
    peaks = np.pad(m, (0, nb * blk - len(m))).reshape(nb, blk).max(axis=1)
    lvl = 20 * np.log10(peaks + 1e-9)
    over = lvl - threshold_db
    # soft knee: a quadratic blend over `knee` dB around the threshold
    red = np.where(over <= -knee / 2, 0.0, np.where(over >= knee / 2, over * (1 - 1 / ratio), (1 - 1 / ratio) * (over + knee / 2) ** 2 / (2 * knee)))
    ka, kr = 1 - np.exp(-1 / (attack * 1000)), 1 - np.exp(-1 / (release * 1000))
    g = np.empty(nb)
    cur = 0.0
    for i, r in enumerate(red):
        cur += (r - cur) * (ka if r > cur else kr)
        g[i] = cur
    gain = 10 ** (-np.interp(np.arange(len(m)) / blk, np.arange(nb), g) / 20)
    return (x * (gain[:, None] if x.ndim == 2 else gain)).astype(np.float32)


def fx_pa(x):
    """A voice through the square's loudspeakers: horn band, a little breakup, the slap of the
    Justice Building's front coming back twice, then the open air."""
    y = sound.filt(x, "high", 330, 2)
    y = sound.filt(y, "low", 3500, 2)
    y = np.tanh(y * 2.4) / np.tanh(2.4)
    out = np.concatenate([y, np.zeros(int(1.2 * SR))])
    for d, g in ((0.17, 0.42), (0.33, 0.2), (0.5, 0.09)):
        k = int(d * SR)
        out[k : k + len(y)] += sound.filt(y, "low", 2400, 1) * g
    return sound.reverb(out, 1.3, 0.22, seed=301, bright=3000)


def fx_radio(x):
    y = sound.filt(sound.filt(x, "high", 420, 2), "low", 2900, 2)
    y = np.tanh(y * 3) / np.tanh(3)
    return y + sound.filt(np.random.default_rng(311).standard_normal(len(y)), "band", [1500, 4000], 2) * 0.01


def in_room(x, scene):
    t60, wet = ROOM.get(scene, (0.5, 0.08))
    return sound.reverb(x, t60, wet, seed=321, bright=5200, pre=0.008)


AT = __import__("re").compile(r"^(l\d+|end)(?:\.(start|end))?([+-]\d+(?:\.\d+)?)?$")
FLAT = {"card", "end", "record", "index", "static"}  # every scene not in scenes/plated.ts


def at_in(at, lines, dur):
    """files/timing.ts atIn: seconds from a shot's start for a number, 'l07', 'l07.end+0.2' or 'end-1'."""
    if isinstance(at, (int, float)):
        return float(at)
    m = AT.match(at)
    if not m:
        raise ValueError(f"cannot read the time {at!r}")
    off = float(m.group(3)) if m.group(3) else 0.0
    if m.group(1) == "end":
        return dur + off
    ln = next(x for x in lines if x["id"] == m.group(1))
    return (ln["end"] if m.group(2) == "end" else ln["start"]) + off


def jround(x):
    """JavaScript's Math.round (halves go up), so frames land where the compositor puts them."""
    return int(np.floor(x + 0.5))


def bursts(script, tl):
    """The picture's glitches, the same as the compositor's (short/Short.tsx bursts): the script's
    own, a catch as each elimination card cuts in and a tear as it goes, the glitch transition, and a
    catch where a flat card meets a shot without a transition of its own. Returns
    (seconds, length s, amount, scripted)."""
    fps = tl["fps"]
    shots = tl["shots"]
    out = []
    for i, ts in enumerate(shots):
        shot = script["shots"][ts["index"]]
        t0 = ts["from"] / fps
        dur = ts["frames"] / fps
        local = [{"id": l["id"], "start": l["start"] - t0, "end": l["end"] - t0} for l in tl["lines"] if l["shot"] == ts["id"]]
        for g in shot.get("glitch") or []:
            f = ts["from"] + jround(at_in(g["at"], local, dur) * fps)
            out.append((f / fps, max(2, jround(g.get("len", 0.3) * fps)) / fps, g.get("amount", 0.8), True))
        for o in shot.get("overlays") or []:
            if o.get("kind") != "fallen":
                continue
            a = at_in(o["at"], local, dur)
            e = at_in(o["until"], local, dur) if o.get("until") is not None else a + 1.8
            out.append(((ts["from"] + jround(a * fps)) / fps, 3 / fps, 0.4, False))
            out.append(((ts["from"] + jround(e * fps) - 3) / fps, 4 / fps, 0.5, False))
        prev = shots[i - 1] if i else None
        enter = shot.get("enter")
        if prev and enter and enter.get("kind") == "glitch":
            out.append(((ts["from"] - 4) / fps, 10 / fps, 0.9, False))
        elif prev and not enter and prev["scene"] != ts["scene"] and (prev["scene"] in FLAT or ts["scene"] in FLAT):
            out.append((ts["from"] / fps, 5 / fps, 0.45, False))
    return out


def main(outdir):
    outdir = Path(outdir)
    tl = json.loads((outdir / "timeline.json").read_text())
    script = json.loads((outdir / "script.json").read_text())
    n = int(round(tl["seconds"] * SR))
    shots = tl["shots"]
    scene_at = lambda t: next((s for s in shots if s["start"] <= t < s["end"]), shots[-1])

    # ---------------------------------------------------------------- voice
    voice = np.zeros((n, 2), dtype=np.float32)
    for ln in tl["lines"]:
        x, sr = sf.read(str(outdir / "voice" / f"{ln['id']}.wav"), dtype="float32")
        assert sr == SR, f"{ln['id']}: {sr} Hz"
        ts = scene_at(ln["start"])
        # A shot can hear its lines in another room (a voice from the yard over the file card).
        scene = (script["shots"][ts["index"]].get("set") or {}).get("room", ts["scene"])
        if ln.get("fx") == "pa":
            x = fx_pa(x)
        elif ln.get("fx") == "radio":
            x = fx_radio(x)
        elif ln["who"] != "narrator":
            x = in_room(x, scene)
        else:
            x = sound.reverb(x, NARRATOR_ROOM[0], NARRATOR_ROOM[1], seed=331, bright=4200, pre=0.012)
        add(voice, x.astype(np.float32), ln["start"], ln.get("gain", 0))
    with tempfile.TemporaryDirectory() as d:
        v_lufs, _ = loudness(voice, d, "v")
        if v_lufs is None:
            raise SystemExit("the voice track is silent")
        voice *= 10 ** ((DIALOGUE_LUFS - v_lufs) / 20)
        voice = compress(voice)
        v_lufs, _ = loudness(voice, d, "vc")
        voice *= 10 ** ((DIALOGUE_LUFS - v_lufs) / 20)
        # The level every other sound is set against: the loudest 400 ms of speech.
        ref = peak_rms_db(voice)
        active, _ = voice_activity(voice)

        def ducked(x, gaps_db, under_db):
            g = duck_curve(active, len(x), 10 ** (gaps_db / 20), 10 ** (under_db / 20))
            return x * g[:, None]

        # ------------------------------------------------------------ ambience
        amb = np.zeros((n, 2), dtype=np.float32)
        runs = []  # consecutive shots in the same place share one bed
        for ts in shots:
            shot = script["shots"][ts["index"]]
            name = (shot.get("set") or {}).get("amb", AMB.get(ts["scene"]))
            if runs and runs[-1][0] == name:
                runs[-1][2] = ts["end"]
            else:
                runs.append([name, ts["start"], ts["end"]])
        lead = 0.12  # the sound of the next place arrives a few frames before its picture
        for i, (name, a, b) in enumerate(runs):
            if not name:
                continue
            s = max(0.0, a - (lead if i else 0))
            m = int((b - s) * SR) + int(0.25 * SR)
            x = bed(name, m, seed=int(tl["file"]) * 31 + i) * ramp(m, 0.2 if i else 0.6, 0.25)
            x = x * 10 ** ((ref - 3 - peak_rms_db(x)) / 20)
            add(amb, stereo(x.astype(np.float32)), s)
        amb = ducked(amb, AMB_GAPS, AMB_UNDER)

        # ------------------------------------------------------------ drone
        turn = next((ts for ts in shots if script["shots"][ts["index"]].get("turn")), None)
        t_turn = None
        if turn:
            cues = [c for c in tl["cues"] if c["shot"] == turn["id"]]
            t_turn = min((c["t"] for c in cues), default=turn["start"])
        end = next((ts for ts in shots if ts["scene"] == "end"), None)
        t_end = end["start"] if end else tl["seconds"]
        sections = [("before", 0.0, t_turn or t_end), ("after", t_turn, t_end), ("end", t_end, tl["seconds"])]
        drone = np.zeros((n, 2), dtype=np.float32)
        for k, (chord, a, b) in enumerate(sections):
            if a is None or b - a < 0.1:
                continue
            xf = 1.6 if chord == "after" else 0.8  # the turn blooms; the end card arrives
            s = max(0.0, a - xf / 2)
            m = int((min(tl["seconds"], b + xf / 2) - s) * SR)
            x = sound.drone(CHORDS[chord], m / SR + 0.01, seed=401 + k)[:m] * ramp(m, xf if k else 1.2, xf if b < tl["seconds"] else 1.5)
            x = x * 10 ** ((ref - 4 - peak_rms_db(x)) / 20)
            # A little width: the two channels breathe a moment apart.
            st = np.stack([x, np.concatenate([np.zeros(240), x[:-240]])], axis=1).astype(np.float32)
            add(drone, st, s)
        drone = ducked(drone, DRONE_GAPS, DRONE_UNDER)

        # ------------------------------------------------------------ music
        music, score_report = make_score(tl, script)
        music = np.pad(music[:n], ((0, max(0, n - len(music))), (0, 0))).astype(np.float32)
        m_lufs, _ = loudness(music, d, "m")
        if m_lufs is not None:
            music *= 10 ** ((DIALOGUE_LUFS + MUSIC_LU - m_lufs) / 20)
        music = ducked(music, 0.0, MUSIC_UNDER)

        # ------------------------------------------------------------ effects
        fxbus = np.zeros((n, 2), dtype=np.float32)
        for c in tl["cues"]:
            add(fxbus, stereo(lib(c["sound"], ref), c.get("pan", 0)), c["t"], c.get("gain", 0))
        scripted = {round(c["t"], 1) for c in tl["cues"] if c["sound"] == "static"}
        ticks = 0
        for t, length, amount, own in bursts(script, tl):
            if round(t, 1) in scripted:
                continue
            x = lib("static", ref)[: int((length + 0.08) * SR)]
            x = x * ramp(len(x), 0.004, 0.05)
            add(fxbus, stereo(x, 0), t, -24 + 12 * amount)
            ticks += 1

        # ------------------------------------------------------------ master
        # Each bus's own peaks are caught first (a plosive, a stamp's transient), so the master's
        # limiter only ever shaves; then one gain to the target, re-measured until it lands.
        # No peak more than 10 dB over the dialogue's loudness, so the master never has to squash words.
        voice, v_lim = tp_limit(voice, DIALOGUE_LUFS + 10)
        fxbus, f_lim = tp_limit(fxbus, DIALOGUE_LUFS + 10)
        total = voice + amb + drone + music + fxbus
        if os.environ.get("STEMS"):
            (outdir / "stems").mkdir(exist_ok=True)
            for name, x in (("voice", voice), ("ambience", amb), ("drone", drone), ("music", music), ("effects", fxbus)):
                sf.write(str(outdir / "stems" / f"{name}.wav"), x, SR, subtype="FLOAT")
        # How far the score sits under the words where someone is speaking.
        spoken = fit(active.astype(np.float32), n) > 0.5
        rms_db = lambda x: 10 * np.log10(np.mean(x[spoken].astype(np.float64) ** 2) + 1e-12) if spoken.any() else -120.0
        music_clear = round(rms_db(voice) - rms_db(music), 1)
        stems = {}
        for name, x in (("voice", voice), ("ambience", amb), ("drone", drone), ("music", music), ("effects", fxbus)):
            lu, tp = loudness(x, d, name)
            stems[name] = {"lufs": lu, "true_peak_db": tp}
        lufs, _ = loudness(total, d, "pre")
        gain = TARGET_LUFS - lufs
        ceiling = TRUE_PEAK - 0.2
        for _ in range(6):
            y, limited = tp_limit((total * 10 ** (gain / 20)).astype(np.float32), ceiling)
            out_lufs, tp = loudness(y, d, "post")
            if tp is not None and tp > TRUE_PEAK + 0.05:
                ceiling -= 0.3  # inter-sample peaks: bring the ceiling down and try again
                continue
            if out_lufs is None or abs(out_lufs - TARGET_LUFS) <= 0.1:
                break
            gain += TARGET_LUFS - out_lufs
        sf.write(str(outdir / "mix.wav"), y, SR, subtype="PCM_24")

    problems = []
    if out_lufs is None or abs(out_lufs - TARGET_LUFS) > 0.5:
        problems.append(f"mix is {out_lufs} LUFS, target {TARGET_LUFS}")
    if tp is not None and tp > TRUE_PEAK + 0.1:
        problems.append(f"true peak {tp} dBTP, ceiling {TRUE_PEAK}")
    for name in ("ambience", "drone"):
        lu = stems[name]["lufs"]
        if lu is not None and stems["voice"]["lufs"] - lu < 10:
            problems.append(f"{name} only {stems['voice']['lufs'] - lu:.1f} dB under the voice")
    if music_clear < MUSIC_CLEAR:
        problems.append(f"the score is only {music_clear} dB under the words while they are spoken (want {MUSIC_CLEAR})")
    report = {
        "file": tl["file"],
        "seconds": round(tl["seconds"], 3),
        "final": {"lufs": out_lufs, "true_peak_db": tp, "limited_samples": limited, "gain_db": round(gain, 2), "limiter_ceiling_db": round(ceiling, 2)},
        "bus_limited_samples": {"voice": v_lim, "effects": f_lim},
        "stems_before_master": stems,
        "turn_at": t_turn,
        "score": {**score_report, "under_speech_db": music_clear},
        "tape_ticks": ticks,
        "cues": len(tl["cues"]),
        "problems": problems,
    }
    (outdir / "mix-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"mix.wav {tl['seconds']:.1f}s  {out_lufs} LUFS  {tp} dBTP  voice {stems['voice']['lufs']}  amb {stems['ambience']['lufs']}  drone {stems['drone']['lufs']}  music {stems['music']['lufs']} ({music_clear} dB under speech)  fx {stems['effects']['lufs']}")
    for p in problems:
        print(f"  PROBLEM {p}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
