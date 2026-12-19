#!/usr/bin/env python3
"""Voices for a Short: every line performed by its role's Kokoro pick from voices/casting.json.

  voice.py lines <script.json> <outdir>     perform each line once (cached by text, voice, delivery and
                                            engine), levelled; writes <outdir>/lines.json with their lengths
  voice.py track <timeline.json> <outdir>   lay the dry lines on the timeline as one track (voice-dry.wav),
                                            which Whisper then times word by word
  voice.py say <role> <text> <out.wav> [delivery]
                                            one line, for auditions and tests

A line is performed, not read out:
  phrasing  the text is cut into the phrases its punctuation and shape suggest, and each phrase keeps its
            mark so the voice rises on a comma and lands on a full stop. Pauses are real and vary: longer
            after a sentence than a comma, shorter after a punchy sentence, a little different every
            time. The words are never changed (captions show the line's `text`; only the spoken copy
            loses curly quotes or swaps a mark for a delivery).
  pace      the role's speed, the line's `speed`, its delivery, its shape (a short line slower, a long
            one a touch quicker, the last phrase drawn out) and a small seeded wobble, so no two lines
            run at exactly the same rate. The take is seeded by who says what, so it never changes
            between runs.
  breath    a soft synthesised inhale before a line that follows a pause, and in the longer pauses
            inside one. lines.json reports it as `pre` (seconds of breath before the first word).
  delivery  an optional per-line acting note (DELIVERY below): pace, level, pauses, breath and
            processing (a half whisper, a tremor, strain, a tight throat, an announcer's compression).
  polish    warmth, the vocoder's glassy band and top-end buzz eased, a split-band de-esser, a slow
            light compressor. Pitch moves by tape speed (formants move with it, which is what a child
            or a younger voice needs) instead of a phase vocoder, so there is no metallic edge; only a
            'preserved' formant shift still goes through rubberband.

Run with the project's Python from shorts/. Kokoro-82M runs locally under Apache-2.0 with stock voices
only: no account, no key, no copy of a real person's voice.
"""
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.linalg import solve_toeplitz

TOOLS = Path(__file__).resolve().parent
UNAIRED = TOOLS.parent
sys.path.insert(0, str(TOOLS))
from voices import KOKORO, casting, style_for  # noqa: E402

SR = 48000
KSR = 24000  # Kokoro's own rate
# Bump ENGINE when the performance or the polish changes, so every line is made again.
ENGINE = "perform-4"
# After the voice is made (48 kHz): rumble out, a little chest at 210 Hz, the vocoder's glassy band near
# 3.3 kHz and the hiss above 7.5 kHz eased, its buzz above 11 kHz rolled off, syllable peaks evened by a
# slow, light compressor. The de-esser runs after this chain (deess).
POLISH_CHAIN = [
    "highpass=f=70:p=2",
    "equalizer=f=210:t=q:w=0.9:g=1.8",
    "equalizer=f=3300:t=q:w=1.6:g=-2.2",
    "treble=g=-1.5:f=7500",
    "lowpass=f=11000:p=1",
    "acompressor=threshold=0.0794:ratio=1.8:attack=12:release=180:knee=2.8",
]
SQUEEZE = "acompressor=threshold=0.05:ratio=3.5:attack=5:release=120:knee=3"
ACTIVE_RMS_DB = -20.0  # every line levelled to this over its voiced samples, then its delivery's level
# Pauses after each mark, seconds, before a delivery scales them; each varies by +-15% per take.
PAUSE = {",": 0.15, ";": 0.24, ":": 0.24, "—": 0.26, ".": 0.32, "!": 0.3, "?": 0.36, "…": 0.5}
# A breath before a line that follows a pause, seconds (the inhale and the beat after it), and its
# level against the voice. The narrator is close to the microphone, the characters are in a room.
BREATH_BEFORE = {"narrator": (0.16, -25.0)}
BREATH_DEFAULT = (0.14, -28.0)
BREATH_GAP = 0.3  # a line gets its breath when at least this much silence comes before it

# How a line is acted (a script line's optional `delivery`). pace: speed against the role's; level: dB
# against an ordinary line; pauses: scale of the pauses inside it; breath: (seconds before the line,
# dB against the voice); air: how much of the voice turns to breath (a half whisper); tremor: (cents,
# Hz, depth) of a shaking voice; drive: strain; punct: the mark every sentence is spoken with; eq:
# ffmpeg filters after the polish; squeeze: harder compression; exhale: a breath out after the words.
DELIVERY = {
    "whisper": {"pace": 0.97, "level": -6.0, "pauses": 1.15, "breath": (0.3, -20.0), "air": 0.8,
                "eq": ["highpass=f=240:p=2", "equalizer=f=4200:t=q:w=1.2:g=2"]},
    "soft": {"pace": 1.0, "level": -3.0, "pauses": 1.1, "breath": (0.26, -22.0), "air": 0.25, "eq": ["treble=g=-1:f=6000"]},
    "warm": {"pace": 0.99, "level": -1.0, "pauses": 1.12, "breath": (0.26, -24.0),
             "eq": ["equalizer=f=240:t=q:w=1.0:g=2.2", "treble=g=-1.5:f=5000"]},
    "tight": {"pace": 1.04, "level": -1.5, "pauses": 0.75, "breath": (0.16, -21.0), "squeeze": True,
              "eq": ["highpass=f=120:p=2", "equalizer=f=1800:t=q:w=1.2:g=2"]},
    "breaking": {"pace": 0.93, "level": -2.5, "pauses": 1.4, "breath": (0.4, -17.0), "air": 0.18,
                 "tremor": (26, 5.6, 0.12), "exhale": True},
    "shout": {"pace": 1.03, "level": 4.0, "pauses": 0.85, "breath": (0.3, -18.0), "drive": 2.4, "punct": "!",
              "eq": ["highpass=f=130:p=2", "equalizer=f=2600:t=q:w=1.0:g=3"]},
    "urgent": {"pace": 1.08, "level": 0.0, "pauses": 0.7, "breath": (0.18, -21.0)},
    "flat": {"pace": 0.98, "level": -2.0, "pauses": 1.1, "breath": (0.2, -26.0), "punct": "."},
    "pa": {"pace": 0.93, "level": 0.0, "pauses": 1.25, "breath": (0.18, -30.0), "squeeze": True,
           "eq": ["highpass=f=140:p=2", "equalizer=f=2200:t=q:w=1.0:g=2"]},
}


def pick(role_id):
    roles = {r["id"]: r for r in casting()["roles"]}
    private = UNAIRED / "voices" / "private.json"
    if private.exists():
        for r in json.loads(private.read_text()).get("roles", []):
            roles[r["id"]] = r
    # Two characters must never share a voice, whoever changed a pick (a blend counts every voice in it).
    seen = {}
    for r in roles.values():
        for name in r["candidates"][r["pick"]]["mix"]:
            if seen.setdefault(name, r["id"]) != r["id"]:
                sys.exit(f"voices/casting.json: {seen[name]} and {r['id']} both pick {name}; pick another voice for one of them")
    if role_id not in roles:
        sys.exit(f"voices/casting.json has no role {role_id}")
    r = roles[role_id]
    return r["candidates"][r["pick"]]


def delivery_of(name):
    if not name:
        return {}
    if name not in DELIVERY:
        sys.exit(f"unknown delivery {name!r}: use one of {', '.join(DELIVERY)}")
    return DELIVERY[name]


# ---------------------------------------------------------------- phrasing

def spoken(text):
    """The copy of a line the voice reads: the same words, plainer marks."""
    t = text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("...", "…")
    return re.sub(r"\s+", " ", t).strip()


def phrases(text, d):
    """[(spoken phrase, mark after it, words)] for a line: sentences, and inside a long sentence its
    clauses, where both sides keep at least three words (a shorter piece stays with its neighbour, and
    the voice makes its own small pause on that comma)."""
    out = []
    for s in re.split(r"(?<=[.!?…])\s+", spoken(text)):
        if not s:
            continue
        m = re.search(r"[.!?…]+$", s)
        end = m.group(0)[-1] if m else "."
        body = s[: m.start()] if m else s
        parts = []  # [text, mark]
        for piece, mark in re.findall(r"([^,;:—–]+)([,;:—–]?)", body):
            piece = piece.strip()
            if not piece:
                continue
            mark = "—" if mark in "—–" and mark else mark
            if parts and (len(piece.split()) < 3 or len(parts[-1][0].split()) < 3):
                prev = parts[-1]
                glue = "," if prev[1] in ("—", "") else prev[1]
                parts[-1] = [f"{prev[0]}{glue} {piece}", mark]
            else:
                parts.append([piece, mark])
        if not parts:
            continue
        parts[-1][1] = end
        punct = d.get("punct")
        for i, (piece, mark) in enumerate(parts):
            last = i == len(parts) - 1
            say_mark = (punct if punct and last and mark != "?" else mark) if last else ("," if mark == "—" else mark)
            out.append((f"{piece}{say_mark}", mark, len(piece.split())))
    return out


# ---------------------------------------------------------------- the take

def active_rms(x, below_db=-35.0):
    a = np.abs(x)
    if not len(a) or a.max() <= 0:
        return 1e-9
    v = x[a > a.max() * 10 ** (below_db / 20)]
    return float(np.sqrt(np.mean(v ** 2))) if len(v) else 1e-9


def trim(x, sr, floor_db=-48.0, head=0.01, tail=0.07):
    """Cut the silence Kokoro leaves at either end, keeping a breath of air."""
    a = np.abs(x)
    win = max(1, int(sr * 0.01))
    env = np.convolve(a, np.ones(win) / win, mode="same")
    on = np.where(env > a.max() * 10 ** (floor_db / 20))[0] if len(a) else []
    if not len(on):
        return x
    return x[max(0, on[0] - int(head * sr)): min(len(x), on[-1] + int(tail * sr))]


def fade(x, sr, fin=0.008, fout=0.07):
    """Raised-cosine-squared fades, so a line starts without a click and dies away instead of stopping."""
    x = x.copy()
    n = min(int(fin * sr), len(x) // 2)
    if n > 0:
        x[:n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))).astype(x.dtype)
    n = min(int(fout * sr), len(x) // 2)
    if n > 0:
        x[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2).astype(x.dtype)
    return x


def breath(sr, dur, rng, out=False):
    """A soft breath of unit RMS: noise through the open mouth's resonances, a slow rise and a quick
    fall for an inhale (the reverse for a breath out), with a little flutter."""
    n = max(16, int(sr * dur))
    w = rng.standard_normal(n + 512)
    y = np.zeros(n + 512)
    for fc, bw, g in ((620, 520, 0.55), (1350, 760, 1.0), (2450, 950, 0.7), (3700, 1300, 0.3)):
        fc *= rng.uniform(0.92, 1.08)
        sos = signal.butter(2, [max(90.0, fc - bw / 2), min(sr / 2 - 200.0, fc + bw / 2)], "bandpass", fs=sr, output="sos")
        y += g * signal.sosfilt(sos, w)
    y = y[512:]
    t = np.linspace(0, 1, n)
    if out:
        env = np.minimum(1, t / 0.12) * (1 - t) ** 1.7
    else:
        top = 0.7
        env = np.where(t < top, np.sin(np.pi / 2 * t / top) ** 2, np.cos(np.pi / 2 * (t - top) / (1 - top)) ** 2)
    env *= 1 + 0.08 * np.sin(2 * np.pi * rng.uniform(7, 11) * t * dur + rng.uniform(0, 6.3))
    y *= env
    return (y / max(1e-9, np.sqrt(np.mean(y ** 2)))).astype(np.float32)


def whisperise(x, sr, amount, rng):
    """Turn part of the voice to breath: each 25 ms frame's spectral envelope (LPC) drives noise instead
    of the vocal folds, so the words stay and the pitch goes. amount 1 is a full whisper."""
    if amount <= 0 or len(x) < 1024:
        return x
    n, order = int(0.025 * sr), 20
    hop = n // 2
    win = np.hanning(n)
    out = np.zeros(len(x) + n)
    noise = rng.standard_normal(len(x) + n)
    for i in range(0, len(x) - n, hop):
        f = x[i:i + n] * win
        r = np.correlate(f, f, "full")[n - 1:n + order]
        if r[0] < 1e-10:
            continue
        r[0] *= 1.001  # a little white noise keeps the solve stable
        a = solve_toeplitz(r[:order], -r[1:order + 1])
        y = signal.lfilter([1.0], np.concatenate([[1.0], a]), noise[i:i + n]) * win
        out[i:i + n] += y * (np.sqrt(np.mean(f ** 2)) / max(1e-9, np.sqrt(np.mean(y ** 2))))
    w = signal.sosfiltfilt(signal.butter(2, 300, "highpass", fs=sr, output="sos"), out[:len(x)])
    return ((1 - amount) * x + amount * w).astype(np.float32)


def tremor(x, sr, rng, cents, rate, depth):
    """A shaking voice: pitch wobbles by `cents` at about `rate` Hz (a drifting rate, as a real tremor
    has), with the level wobbling along."""
    t = np.arange(len(x)) / sr
    f = rate * (1 + 0.1 * np.sin(2 * np.pi * 0.35 * t + rng.uniform(0, 6.3)))
    ph = 2 * np.pi * np.cumsum(f) / sr
    d = 2 ** (cents / 1200) - 1
    pos = np.arange(len(x)) - d * sr / (2 * np.pi * rate) * np.cos(ph)
    y = np.interp(np.clip(pos, 0, len(x) - 1), np.arange(len(x)), x)
    return (y * (1 + depth * np.sin(ph + 0.7))).astype(np.float32)


def drive(x, k):
    """Strain: a soft saturation, as a raised voice pushes past clean."""
    p = float(np.abs(x).max()) or 1.0
    return (np.tanh(k * x / p) / np.tanh(k) * p).astype(np.float32)


def deess(x, sr, split=5500.0, threshold_db=-9.0, ratio=0.8, max_cut=6.0):
    """A split-band de-esser: where the band above `split` dominates the voice (an s, a sh), that band
    alone comes down, up to `max_cut` dB; vowels and the rest of the voice are untouched."""
    hi = signal.sosfiltfilt(signal.butter(4, split, "highpass", fs=sr, output="sos"), x)
    lo = x - hi
    blk = sr // 1000
    nb = len(x) // blk
    if nb < 4:
        return x
    e_hi = np.sqrt(np.mean(hi[: nb * blk].reshape(nb, blk) ** 2, axis=1))
    e_all = np.sqrt(np.mean(x[: nb * blk].reshape(nb, blk) ** 2, axis=1))
    k = np.ones(5) / 5
    e_hi, e_all = np.convolve(e_hi, k, "same"), np.convolve(e_all, k, "same")
    rel = 20 * np.log10(np.maximum(e_hi, 1e-9) / np.maximum(e_all, 1e-9))
    loud = e_all > e_all.max() * 10 ** (-40 / 20)
    want = np.where(loud, np.clip((rel - threshold_db) * ratio, 0, max_cut), 0.0)
    cut, g = np.zeros(nb), 0.0
    for i, w in enumerate(want):  # 1 ms blocks: fast down (1 ms), slow back (30 ms)
        g = w if w > g else g + (w - g) * (1 / 30)
        cut[i] = g
    gain = 10 ** (-np.interp(np.arange(len(x)) / blk, np.arange(nb), cut) / 20)
    return (lo + hi * gain).astype(np.float32)


def level(x, offset_db=0.0):
    rms = active_rms(x, -40.0)
    y = x * (10 ** ((ACTIVE_RMS_DB + offset_db) / 20) / rms)
    peak = np.abs(y).max()
    return y * (10 ** (-1 / 20) / peak) if peak > 10 ** (-1 / 20) else y


def seed_of(*parts):
    return zlib.crc32("|".join(str(p) for p in parts).encode())


def shape_pace(text, words):
    """A short line is given weight, a long one runs a touch quicker, a question eases."""
    f = 0.96 if words <= 3 else 1.02 if words >= 12 else 1.0
    return f * (0.98 if text.rstrip().endswith("?") else 1.0)


def perform(k, text, cand, speed=1.0, delivery=None, pre=0.0, who=""):
    """One line as 48 kHz mono float32, levelled to ACTIVE_RMS_DB plus its delivery's level."""
    d = delivery_of(delivery)
    rng = np.random.default_rng(seed_of(who, text, delivery or ""))
    style = style_for(k, cand["mix"])
    lang = cand.get("lang", "en-us")
    pitch = float(cand.get("pitch", 0) or 0)
    tape = pitch and cand.get("formant", "preserved") == "shifted"
    ratio = 2 ** (pitch / 12) if tape else 1.0  # tape speed: synthesise slower, play back faster
    plan = phrases(text, d)
    words = sum(p[2] for p in plan)
    base = cand.get("speed", 1.0) * speed * d.get("pace", 1.0) * shape_pace(text, words) * (1 + rng.uniform(-0.025, 0.025))
    takes = []
    for i, (say, mark, n) in enumerate(plan):
        pace = base * (0.97 if len(plan) > 1 and i == len(plan) - 1 else 1.0) * (0.95 if n <= 2 and len(plan) > 1 else 1.0)
        a, _ = k.create(say, voice=style, speed=float(np.clip(pace / ratio, 0.5, 2.0)), lang=lang)
        a = trim(np.asarray(a, dtype=np.float32), KSR)
        if d.get("air"):
            a = whisperise(a, KSR, d["air"], rng)
        if d.get("tremor"):
            a = tremor(a, KSR, rng, *d["tremor"])
        if d.get("drive"):
            a = drive(a, d["drive"])
        takes.append(a)
    # Phrases spoken apart come out at slightly different levels: bring each most of the way to the middle.
    lv = np.array([20 * np.log10(active_rms(a)) for a in takes])
    mid = float(np.median(lv))
    takes = [a * 10 ** (0.7 * (mid - v) / 20) for a, v in zip(takes, lv)]
    voice_rms = float(np.median([active_rms(a) for a in takes]))
    b_dur, b_db = d.get("breath") or BREATH_BEFORE.get(who, BREATH_DEFAULT)

    def inhale(sec, db):
        return breath(KSR, sec, rng) * voice_rms * 10 ** (db / 20)

    parts = []
    if pre > 0:  # the breath, then a beat before the first word
        parts += [inhale(pre * 0.78 * ratio, b_db), np.zeros(int(pre * 0.22 * ratio * KSR), np.float32)]
    for i, (a, (say, mark, n)) in enumerate(zip(takes, plan)):
        parts.append(a)
        if i == len(plan) - 1:
            break
        p = PAUSE.get(mark, 0.2) * d.get("pauses", 1.0) * rng.uniform(0.85, 1.15)
        if mark in ".!?…" and n <= 3:
            p *= 0.85  # a punchy sentence is followed quickly
        p *= ratio
        if mark in ".!?…" and p >= 0.38 * ratio:  # a long pause takes a breath, ending just before the words
            b = 0.55 * p
            parts += [np.zeros(int((p - b - 0.05 * ratio) * KSR), np.float32), inhale(b, b_db - 4), np.zeros(int(0.05 * ratio * KSR), np.float32)]
        else:
            parts.append(np.zeros(int(p * KSR), np.float32))
    if d.get("exhale"):
        parts += [np.zeros(int(0.04 * KSR), np.float32), breath(KSR, 0.24, rng, out=True) * voice_rms * 10 ** ((b_db - 4) / 20)]
    x = fade(np.concatenate(parts).astype(np.float32), KSR, fout=0.06 if not d.get("exhale") else 0.02)

    chain = []
    if pitch and not tape:
        chain.append(f"rubberband=pitch={2 ** (pitch / 12):.5f}:formant={cand.get('formant', 'preserved')}")
    chain.append(f"aresample={SR}")
    chain.extend(POLISH_CHAIN)
    if d.get("squeeze"):
        chain.append(SQUEEZE)
    chain.extend(d.get("eq", []))
    with tempfile.TemporaryDirectory() as tmp:
        raw, out = Path(tmp) / "raw.wav", Path(tmp) / "out.wav"
        sf.write(str(raw), x, int(round(KSR * ratio)), subtype="FLOAT")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", ",".join(chain), "-ac", "1", "-c:a", "pcm_f32le", str(out)], check=True)
        y, _ = sf.read(str(out), dtype="float32")
    y = fade(deess(y, SR), SR, fin=0.004, fout=0.03)
    return level(y, d.get("level", 0.0)).astype(np.float32)


def kokoro():
    from kokoro_onnx import Kokoro
    return Kokoro(str(KOKORO / "kokoro-v1.0.onnx"), str(KOKORO / "voices-v1.0.bin"))


def breath_before(who, gap, delivery, silent, first):
    """Seconds of breath before a line: when a pause comes before it, never on the file's first words."""
    if silent or first:
        return 0.0
    d = delivery_of(delivery)
    dur = (d.get("breath") or BREATH_BEFORE.get(who, BREATH_DEFAULT))[0]
    return dur if gap >= BREATH_GAP or d.get("breath") else 0.0


# ---------------------------------------------------------------- the stages

def cmd_lines(script_path, outdir):
    sc = json.loads(Path(script_path).read_text())
    outdir = Path(outdir)
    (outdir / "voice").mkdir(parents=True, exist_ok=True)
    index_path = outdir / "lines.json"
    old = json.loads(index_path.read_text()) if index_path.exists() else {}
    index, k, first = {}, None, True
    for shot in sc["shots"]:
        for i, ln in enumerate(shot.get("lines", [])):
            cand = pick(ln["who"])
            dl = ln.get("delivery")
            delivery_of(dl)
            gap = shot.get("lead", 0.3) if i == 0 else ln.get("after", 0.3)
            pre = breath_before(ln["who"], gap, dl, ln.get("silent"), first)
            first = False
            key = hashlib.sha1(json.dumps([ln["text"], ln["who"], cand, ln.get("speed", 1.0), dl, pre, "kokoro-v1.0", ENGINE], sort_keys=True).encode()).hexdigest()[:16]
            wav = outdir / "voice" / f"{ln['id']}.wav"
            if old.get(ln["id"], {}).get("key") == key and wav.exists():
                index[ln["id"]] = old[ln["id"]]
                continue
            k = k or kokoro()
            y = perform(k, ln["text"], cand, ln.get("speed", 1.0), dl, pre, ln["who"])
            sf.write(str(wav), y, SR, subtype="FLOAT")
            index[ln["id"]] = {"key": key, "file": f"voice/{ln['id']}.wav", "seconds": round(len(y) / SR, 4), "pre": pre, "who": ln["who"], "text": ln["text"]}
            if dl:
                index[ln["id"]]["delivery"] = dl
            print(f"  {ln['id']} {ln['who']:<14} {len(y) / SR:5.2f}s  {dl or '':<8} {ln['text']}")
    index_path.write_text(json.dumps(index, indent=2) + "\n")
    print(f"{len(index)} lines, {sum(v['seconds'] for v in index.values()):.1f}s of voice")


def cmd_track(timeline_path, outdir):
    tl = json.loads(Path(timeline_path).read_text())
    outdir = Path(outdir)
    buf = np.zeros(int((tl["seconds"] + 1) * SR), dtype=np.float32)
    for ln in tl["lines"]:
        y, _ = sf.read(str(outdir / "voice" / f"{ln['id']}.wav"), dtype="float32")
        i = int(round(ln["start"] * SR))
        buf[i:i + len(y)] += y[: len(buf) - i]
    sf.write(str(outdir / "voice-dry.wav"), buf, SR, subtype="FLOAT")
    words = [w for ln in tl["lines"] for w in ln["text"].split()]
    (outdir / "script-words.json").write_text(json.dumps(words) + "\n")
    print(f"voice-dry.wav {tl['seconds']:.1f}s, {len(words)} words")


def cmd_say(role, text, out, delivery=None):
    y = perform(kokoro(), text, pick(role), 1.0, delivery, breath_before(role, 1.0, delivery, False, False), role)
    sf.write(out, y, SR, subtype="FLOAT")
    print(f"{out} {len(y) / SR:.2f}s")


if __name__ == "__main__":
    if len(sys.argv) >= 5 and sys.argv[1] == "say":
        cmd_say(*sys.argv[2:6])
    elif len(sys.argv) == 4 and sys.argv[1] in ("lines", "track"):
        (cmd_lines if sys.argv[1] == "lines" else cmd_track)(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
