#!/usr/bin/env python3
"""Voices for a Short: every line rendered with its role's Kokoro pick from voices/casting.json.

  voice.py lines <script.json> <outdir>     render each line once (cached by text and voice), trimmed
                                            and levelled; writes <outdir>/lines.json with their lengths
  voice.py track <timeline.json> <outdir>   lay the dry lines on the timeline as one track (voice-dry.wav),
                                            which Whisper then times word by word

Run with the project's Python from shorts/. Kokoro-82M runs locally under Apache-2.0 with stock voices
only: no account, no key, no copy of a real person's voice.
"""
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

TOOLS = Path(__file__).resolve().parent
UNAIRED = TOOLS.parent
sys.path.insert(0, str(TOOLS))
from voices import KOKORO, casting, style_for  # noqa: E402

SR = 48000
# Every line, after the voice is made: a gentle polish so the synthetic edge does not tire the ear over a
# whole file. Rumble out, a little body at 200 Hz, the vocoder's glassy band near 3.3 kHz and the hiss
# above 7 kHz eased, sibilants tamed, syllable peaks evened by a slow, light compressor. Bump POLISH when
# the chain changes so every line is made again.
POLISH = "polish-1"
POLISH_CHAIN = [
    "highpass=f=75:p=2",
    "equalizer=f=200:t=q:w=1.0:g=1.5",
    "equalizer=f=3300:t=q:w=1.6:g=-2.2",
    "treble=g=-1.5:f=7500",
    "deesser=i=0.25:m=0.4:f=0.5",
    "acompressor=threshold=0.0794:ratio=1.8:attack=12:release=180:knee=2.8",
]
ACTIVE_RMS_DB = -20.0  # every line levelled to this, measured over its voiced samples; gains apply in the mix


def pick(role_id):
    roles = {r["id"]: r for r in casting()["roles"]}
    private = UNAIRED / "voices" / "private.json"
    if private.exists():
        for r in json.loads(private.read_text()).get("roles", []):
            roles[r["id"]] = r
    # Two characters must never share a voice, whoever changed a pick.
    seen = {}
    for r in roles.values():
        for name in r["candidates"][r["pick"]]["mix"]:
            if seen.setdefault(name, r["id"]) != r["id"]:
                sys.exit(f"voices/casting.json: {seen[name]} and {r['id']} both pick {name}; pick another voice for one of them")
    r = roles[role_id]
    return r["candidates"][r["pick"]]


def trim(x, sr, floor_db=-46.0, keep=0.03):
    """Cut the silence Kokoro leaves at either end, keeping a breath of 30 ms."""
    a = np.abs(x)
    win = max(1, int(sr * 0.01))
    env = np.convolve(a, np.ones(win) / win, mode="same")
    on = np.where(env > a.max() * 10 ** (floor_db / 20))[0]
    if not len(on):
        return x
    i = max(0, on[0] - int(keep * sr))
    j = min(len(x), on[-1] + int(keep * sr))
    return x[i:j]


def level(x):
    a = np.abs(x)
    active = x[a > 10 ** (-40 / 20) * a.max()]
    rms = np.sqrt(np.mean(active ** 2)) if len(active) else 1e-9
    y = x * (10 ** (ACTIVE_RMS_DB / 20) / rms)
    peak = np.abs(y).max()
    return y * (10 ** (-1 / 20) / peak) if peak > 10 ** (-1 / 20) else y


def render_line(k, text, cand, speed):
    style = style_for(k, cand["mix"])
    a, sr = k.create(text, voice=style, speed=cand.get("speed", 1.0) * speed, lang=cand.get("lang", "en-us"))
    a = trim(np.asarray(a, dtype=np.float32), sr)
    chain = []
    if cand.get("pitch"):
        chain.append(f"rubberband=pitch={2 ** (float(cand['pitch']) / 12):.5f}:formant={cand.get('formant', 'preserved')}")
    chain.append(f"aresample={SR}")
    chain.extend(POLISH_CHAIN)
    with tempfile.TemporaryDirectory() as d:
        raw, out = Path(d) / "raw.wav", Path(d) / "out.wav"
        sf.write(str(raw), a, sr, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", ",".join(chain), "-ac", "1", "-c:a", "pcm_f32le", str(out)], check=True)
        y, _ = sf.read(str(out), dtype="float32")
    return level(soft_edges(trim(y, SR)))


def soft_edges(x, fin=0.012, fout=0.04):
    """Raised-cosine fades at both ends, so no line starts or stops on a click."""
    x = x.copy()
    for n, sl in ((int(fin * SR), slice(None, None)), (int(fout * SR), slice(None, None, -1))):
        n = min(n, len(x) // 2)
        if n > 0:
            x[sl][:n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))).astype(x.dtype)
    return x


def cmd_lines(script_path, outdir):
    sc = json.loads(Path(script_path).read_text())
    outdir = Path(outdir)
    (outdir / "voice").mkdir(parents=True, exist_ok=True)
    index_path = outdir / "lines.json"
    old = json.loads(index_path.read_text()) if index_path.exists() else {}
    index, k = {}, None
    for shot in sc["shots"]:
        for ln in shot.get("lines", []):
            cand = pick(ln["who"])
            key = hashlib.sha1(json.dumps([ln["text"], ln["who"], cand, ln.get("speed", 1.0), "kokoro-v1.0", POLISH], sort_keys=True).encode()).hexdigest()[:16]
            wav = outdir / "voice" / f"{ln['id']}.wav"
            if old.get(ln["id"], {}).get("key") == key and wav.exists():
                index[ln["id"]] = old[ln["id"]]
                continue
            if k is None:
                from kokoro_onnx import Kokoro
                k = Kokoro(str(KOKORO / "kokoro-v1.0.onnx"), str(KOKORO / "voices-v1.0.bin"))
            y = render_line(k, ln["text"], cand, ln.get("speed", 1.0))
            sf.write(str(wav), y, SR, subtype="FLOAT")
            index[ln["id"]] = {"key": key, "file": f"voice/{ln['id']}.wav", "seconds": round(len(y) / SR, 4), "who": ln["who"], "text": ln["text"]}
            print(f"  {ln['id']} {ln['who']:<14} {len(y) / SR:5.2f}s  {ln['text']}")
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


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("lines", "track"):
        sys.exit(__doc__)
    (cmd_lines if sys.argv[1] == "lines" else cmd_track)(sys.argv[2], sys.argv[3])
