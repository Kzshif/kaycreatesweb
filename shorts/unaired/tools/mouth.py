#!/usr/bin/env python3
"""Mouth tracks: how a figure's mouth moves while it speaks, frame by frame, from the line's words and
its recording.

  mouth.py <timeline.json> <outdir>    adds `mouth` to every line a character speaks (the narrator is
                                       never on screen, so its lines get none), in place

Loudness alone cannot animate a mouth: across a phrase like "who here knows" the sound hardly dips, so
a mouth driven by it hangs open. So the words drive it. Each word (timed by Whisper, in the timeline
once the align stage has run) is split into syllables by its vowels, and every syllable opens the mouth
once, shaped by its vowel: a and o open it, ee and i widen it, oo and ou round it. Lips that must meet
(m, b, p) shut it at the start of their syllable, and f and v nearly do. The recording then has the
last word: silence closes the mouth whatever the text says, and a quiet line opens it less. Without
word timings (before the align stage) the syllables are spread over the voiced stretches of the
recording instead.

The picture leads the sound by a frame, as animators time lip-sync: a mouth seen opening after the
sound reads as late.

Run with the project's Python from shorts/ (numpy and soundfile).
"""
import json
import os
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

FPS = 30
LEAD = 1.0 / FPS  # seconds the mouth leads the sound
WIN = 0.04  # seconds of sound each frame looks at

VOWELS = re.compile(r"[aeiouy]+")


def syllables(word):
    """The word's syllables as (consonants before the vowel, vowel group), and its last consonants."""
    w = re.sub(r"[^a-z]", "", word.lower())
    groups = [(m.start(), m.end()) for m in VOWELS.finditer(w)]
    # A word-initial y is a consonant (you, yes) unless it is the only vowel (my, by: not initial).
    if groups and w.startswith("y") and groups[0][1] > 1:
        groups[0] = (1, groups[0][1])
    # A silent final e (here, made, done), but not in -le (little) or a word of one vowel group (the, be).
    if len(groups) > 1 and w.endswith("e") and groups[-1] == (len(w) - 1, len(w)) and not w.endswith("le"):
        groups.pop()
    if not groups:
        return [("", "a")], ""
    out, at = [], 0
    for a, b in groups:
        out.append((w[at:a], w[a:b]))
        at = b
    return out, w[at:]


def shape(v):
    """open, wide, round for a vowel group."""
    if v.startswith(("oo", "u", "ou", "ew", "ue", "ui")):
        return 0.55, 0.0, 1.0
    if v.startswith(("ow", "oa", "o", "aw", "au")):
        return 0.8, 0.0, 0.7
    if v.startswith(("ai", "ay", "ee", "ea", "ei", "ey", "ie", "i", "e", "y")):
        return 0.6, 0.9, 0.0
    if v.startswith("a"):
        return 1.0, 0.45, 0.0
    return 0.7, 0.3, 0.0


def keys_for_words(words):
    """(time, open, wide, round) keys in line time from timed words [(text, start, end)]."""
    keys = [(0.0, 0.0, 0.0, 0.0)]
    prev_end = None
    for text, s, e in words:
        if prev_end is not None and s - prev_end > 0.08:
            keys.append((prev_end + 0.04, 0.0, 0.0, 0.0))
            keys.append((s - 0.02, 0.0, 0.0, 0.0))
        syl, tail = syllables(text)
        weights = [0.6 * len(c) + len(v) + 1.0 for c, v in syl]
        total = sum(weights)
        t = s
        for (cons, v), wgt in zip(syl, weights):
            d = (e - s) * wgt / total
            o, wd, rd = shape(v)
            if any(ch in cons for ch in "mbp"):
                keys.append((t + 0.15 * d, 0.0, wd * 0.3, 0.0))
            elif any(ch in cons for ch in "fv"):
                keys.append((t + 0.15 * d, 0.12, wd * 0.4, 0.0))
            elif "w" in cons:
                keys.append((t + 0.15 * d, 0.3, 0.0, 0.9))
            else:
                keys.append((t + 0.1 * d, o * 0.35, wd * 0.5, rd * 0.5))
            keys.append((t + 0.5 * d, o, wd, rd))
            t += d
        if any(ch in tail[-1:] for ch in "mbp"):
            keys.append((e - 0.01, 0.0, 0.0, 0.0))
        else:
            keys.append((e, 0.3, 0.0, 0.0))
        prev_end = e
    keys.sort(key=lambda k: k[0])
    return keys


def sample(keys, ts):
    """The keys eased between (smoothstep), at times ts."""
    kt = np.array([k[0] for k in keys])
    vals = np.array([k[1:] for k in keys])
    out = np.zeros((len(ts), 3))
    for n, t in enumerate(ts):
        j = np.searchsorted(kt, t)
        if j <= 0:
            out[n] = vals[0]
        elif j >= len(kt):
            out[n] = vals[-1]
        else:
            a, b = kt[j - 1], kt[j]
            u = 0.0 if b <= a else (t - a) / (b - a)
            u = u * u * (3 - 2 * u)
            out[n] = vals[j - 1] * (1 - u) + vals[j] * u
    return out


def loudness(y, sr, n):
    """dB per frame, each frame's window led by LEAD."""
    hop = sr / FPS
    win = int(sr * WIN)
    db = np.full(n, -120.0)
    for i in range(n):
        c = int(round(i * hop + LEAD * sr))
        a = max(0, c - win // 2)
        seg = y[a:a + win]
        if len(seg) < win:
            seg = np.pad(seg, (0, win - len(seg)))
        db[i] = 20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-9)
    return db


def voiced_words(text, db, dur):
    """Without Whisper's timings: the words spread over the voiced stretches, by their letters."""
    on = db > (np.percentile(db[db > -100], 95) if (db > -100).any() else 0) - 30
    spans, i, n = [], 0, len(on)
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            spans.append((i / FPS, min(dur, j / FPS)))
            i = j
        else:
            i += 1
    words = [w for w in text.split() if re.sub(r"[^a-z]", "", w.lower())]
    if not spans or not words:
        return []
    voiced = sum(b - a for a, b in spans)
    lens = [len(re.sub(r"[^a-z]", "", w.lower())) + 1 for w in words]
    per = voiced / sum(lens)
    out, k, used = [], 0, 0.0
    for w, L in zip(words, lens):
        need = L * per
        # Fill this word from the current span onward.
        while k < len(spans) and spans[k][1] - (spans[k][0] + used) <= 1e-6:
            k, used = k + 1, 0.0
        if k >= len(spans):
            break
        s = spans[k][0] + used
        e = min(spans[k][1], s + need)
        used += e - s
        out.append((w, s, e))
    return out


def track(y, sr, words, text):
    dur = len(y) / sr
    n = int(np.ceil(dur * FPS)) + 1
    db = loudness(y, sr, n)
    if not words:
        words = voiced_words(text, db, dur)
    keys = keys_for_words(words) if words else [(0.0, 0.0, 0.0, 0.0)]
    ts = np.arange(n) / FPS + LEAD
    m = sample(keys, ts)
    ref = np.percentile(db[db > -100], 95) if (db > -100).any() else 0.0
    gate = np.clip((db - (ref - 30)) / 8, 0, 1)
    level = 0.7 + 0.3 * np.clip((db - (ref - 14)) / 14, 0, 1)
    opened = m[:, 0] * gate * level
    talking = (opened > 0.08).astype(float)
    wide = m[:, 1] * talking
    round_ = m[:, 2] * talking
    opened[0] = 0.0
    opened[-1] = 0.0
    r2 = lambda x: [round(float(v), 2) for v in x]
    return {"open": r2(opened), "wide": r2(wide), "round": r2(round_)}


def main(timeline_path, outdir):
    tl_path = Path(timeline_path)
    tl = json.loads(tl_path.read_text())
    outdir = Path(outdir)
    by_line = {}
    for w in tl.get("words") or []:
        by_line.setdefault(w.get("line"), []).append(w)
    n = timed = 0
    for ln in tl["lines"]:
        ln.pop("mouth", None)
        if ln["who"] == "narrator" or ln.get("silent"):
            continue
        wav = outdir / "voice" / f"{ln['id']}.wav"
        if not wav.exists():
            continue
        y, sr = sf.read(str(wav), dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        words = [(w["text"], w["start"] - ln["start"], w["end"] - ln["start"]) for w in by_line.get(ln["id"], [])]
        timed += bool(words)
        ln["mouth"] = track(y, sr, words, ln["text"])
        n += 1
    tmp = tl_path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(tl, indent=2) + "\n")
    os.replace(tmp, tl_path)
    print(f"  mouths for {n} spoken lines ({timed} from Whisper's word timings)")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
