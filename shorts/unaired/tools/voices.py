#!/usr/bin/env python3
"""The Unaired Games: voice casting with Kokoro (local, Apache-2.0; no account or key).

  voices.py samples [role...]   render every candidate in voices/casting.json (or only these roles'),
                                then check each clip: Whisper must hear the line as written, and its
                                pitch is measured so the chosen voices can be told apart
  voices.py reel [role...]      build the casting reel, a 1080x1920 MP4 to choose from (for a role cast
                                later, a reel of only its candidates)
  voices.py audition <dir> [role...]
                                every candidate of these roles (or all) performing its casting lines, with
                                their deliveries, as <dir>/voice-<role>-<letter>.mp3 at -14 LUFS

Samples and auditions are performed by tools/voice.py, as the Short's own lines are, so a candidate
sounds here as it will in the film. A pick may blend stock voices ("mix": {"af_bella": 0.7, ...}); every
voice in a picked blend belongs to that role alone.

Run with the project's Python from shorts/:  .venv/bin/python unaired/tools/voices.py samples
Output goes to unaired/output/voice-casting/ (never stored in git).
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

UNAIRED = Path(__file__).resolve().parents[1]
SHORTS = UNAIRED.parent
sys.path.insert(0, str(SHORTS / "pipeline"))
from transcribe import norm  # noqa: E402  (word normaliser shared with the caption checks)

CASTING = UNAIRED / "voices" / "casting.json"
OUT = UNAIRED / "output" / "voice-casting"
CLIPS = OUT / "clips"
KOKORO = SHORTS / ".models" / "kokoro"
WHISPER = SHORTS / ".models" / "faster-whisper-small.en"
FONTS = SHORTS / "node_modules" / "@fontsource"

W, H = 1080, 1920
INK = (233, 225, 207)  # parchment
BG = (12, 12, 14)  # near-black


def casting():
    return json.loads(CASTING.read_text())


# ---------------------------------------------------------------- rendering

def style_for(k, mix):
    """The style of a voice or a weighted blend of voices (weights are normalised to sum to one)."""
    total = sum(float(w) for w in mix.values())
    style = None
    for name, weight in mix.items():
        s = k.get_voice_style(name) * (float(weight) / total)
        style = s if style is None else style + s
    return style.astype(np.float32)


TARGET_LUFS, CEILING_DBTP = -14.0, -1.5


def ebur128(path):
    """Integrated loudness (LUFS) and true peak (dBTP) by ffmpeg's ITU-R BS.1770 meter."""
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true",
                          "-f", "null", "-"], capture_output=True, text=True, check=True).stderr
    s = err[err.rfind("Summary:"):]
    return (float(re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", s).group(1)),
            float(re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", s).group(1)))


def level(src, dst):
    """Static gain to -14 LUFS, so every candidate is heard at the same loudness.

    ffmpeg's two-pass loudnorm falls back to its dynamic mode on clips of two or three seconds and
    misses the target by up to 4 dB, which would make some voices sound better only for being louder.
    A look-ahead limiter is added only when the gain would push the true peak past -1.5 dBTP."""
    lufs, peak = ebur128(src)
    gain = TARGET_LUFS - lufs
    for _ in range(4):
        chain = f"volume={gain:.2f}dB"
        if peak + gain > CEILING_DBTP:
            limit = 10 ** ((CEILING_DBTP - 0.8) / 20)  # sample-peak limiter, with room for inter-sample peaks
            chain += f",alimiter=limit={limit:.4f}:attack=1:release=60:level=false:latency=true"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", chain, "-ar", "48000",
                        "-c:a", "pcm_s16le", str(dst)], check=True)
        out_lufs, out_peak = ebur128(dst)
        if abs(out_lufs - TARGET_LUFS) <= 0.3 and out_peak <= CEILING_DBTP:
            break
        gain += TARGET_LUFS - out_lufs
    return {"lufs": out_lufs, "true_peak_db": out_peak}


_VOICE = None


def performer():
    """tools/voice.py, loaded by path: pipeline/ (on the path for transcribe) has a voice.py of its own,
    and voice.py imports this file, so it is loaded only when a take is made."""
    global _VOICE
    if _VOICE is None:
        import importlib.util
        spec = importlib.util.spec_from_file_location("unaired_voice", Path(__file__).with_name("voice.py"))
        _VOICE = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(_VOICE)
    return _VOICE


def render(k, lines, cand, pause, dst, deliveries=None, who=""):
    SR, perform = performer().SR, performer().perform  # the pipeline's own performance
    deliveries = deliveries or [None] * len(lines)
    parts = []
    for line, dl in zip(lines, deliveries):
        parts += [perform(k, line, cand, 1.0, dl, 0.0, who), np.zeros(int(SR * pause), np.float32)]
    x = np.concatenate(parts[:-1])
    with tempfile.TemporaryDirectory() as d:
        pre = Path(d) / "pre.wav"
        sf.write(str(pre), np.stack([x, x], axis=1), SR, subtype="FLOAT")  # the videos carry the voice on both channels
        return level(pre, dst)


# ---------------------------------------------------------------- checks

def mono(path):
    x, sr = sf.read(str(path), dtype="float32")
    return (x.mean(axis=1) if x.ndim > 1 else x), sr


def median_f0(x, sr, fmin=65.0, fmax=500.0, threshold=0.12):
    """Median pitch of the voiced frames, by YIN (de Cheveigné & Kawahara, 2002).

    The cumulative-mean-normalised difference function avoids the octave errors a plain
    autocorrelation peak-pick makes on voices with a strong second harmonic."""
    W, hop = int(0.03 * sr), int(0.01 * sr)
    tmin, tmax = int(sr / fmax), int(sr / fmin) + 1
    L = W + tmax
    if len(x) < L:
        return None
    idx = np.arange(L)[None, :] + hop * np.arange(1 + (len(x) - L) // hop)[:, None]
    F = x[idx].astype(np.float64)
    rms = np.sqrt((F[:, :W] ** 2).mean(axis=1))
    F = F[rms > 0.1 * np.percentile(rms, 90)]  # skip pauses and breaths
    if not len(F):
        return None
    n = 1 << int(np.ceil(np.log2(L + W)))
    r = np.fft.irfft(np.conj(np.fft.rfft(F[:, :W], n)) * np.fft.rfft(F, n), n)[:, :tmax + 1]
    cs = np.concatenate([np.zeros((len(F), 1)), np.cumsum(F ** 2, axis=1)], axis=1)
    tau = np.arange(tmax + 1)
    d = cs[:, [W]] + (cs[:, tau + W] - cs[:, tau]) - 2 * r  # sum (x_j - x_j+tau)^2
    d[:, 0] = 0
    cmnd = np.ones_like(d)
    cmnd[:, 1:] = d[:, 1:] * tau[1:] / np.maximum(np.cumsum(d[:, 1:], axis=1), 1e-12)
    f0 = []
    for row in cmnd:
        below = np.nonzero(row[tmin:tmax] < threshold)[0]
        if not len(below):
            continue
        t = below[0] + tmin
        while t + 1 < tmax and row[t + 1] < row[t]:
            t += 1  # walk down to the bottom of this dip
        a, b, c = row[t - 1], row[t], row[t + 1]
        den = a - 2 * b + c
        f0.append(sr / (t + (0.5 * (a - c) / den if den > 1e-12 else 0.0)))
    return round(float(np.median(f0)), 1) if len(f0) >= 5 else None


ORDINALS = {w: i for i, w in enumerate(
    "zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth "
    "fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth".split())}
ORDINALS.update({w: 10 * i for i, w in enumerate(
    "_ _ twentieth thirtieth fortieth fiftieth sixtieth seventieth eightieth ninetieth".split()) if w != "_"})


def ordinal(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def words(text):
    """Comparable tokens: norm() from the caption checks, plus compound numbers and ordinals,
    so "twenty-three" matches "23" and "seventeenth" matches "17th"."""
    toks = [t for t in (norm(w) for w in re.split(r"[\s\-–—]+", text)) if t]
    toks = [ordinal(ORDINALS[t]) if t in ORDINALS else t for t in toks]
    out = []
    for t in toks:
        prev = out[-1] if out else ""
        if prev.isdigit() and int(prev) in range(20, 100, 10):
            if t.isdigit() and 0 < int(t) < 10:
                out[-1] = str(int(prev) + int(t))
                continue
            m = re.fullmatch(r"([1-9])(st|nd|rd|th)", t)
            if m:
                out[-1] = ordinal(int(prev) + int(m.group(1)))
                continue
        out.append(t)
    return out


def invented_names():
    cast = json.loads((UNAIRED / "bible" / "characters" / "cast.json").read_text())
    cast = cast if isinstance(cast, list) else cast.get("cast", [])
    return {norm(part) for p in cast for part in p["name"].split()}


def misheard(ref, hyp, names):
    """Align the words (Levenshtein, with backtrace). Returns the (said, heard) pairs that differ,
    leaving out spellings of our invented names: Whisper cannot know them."""
    a, b = words(ref), words(hyp)
    D = np.zeros((len(a) + 1, len(b) + 1), int)
    D[:, 0], D[0, :] = np.arange(len(a) + 1), np.arange(len(b) + 1)
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            D[i, j] = min(D[i - 1, j] + 1, D[i, j - 1] + 1, D[i - 1, j - 1] + (a[i - 1] != b[j - 1]))
    i, j, ops = len(a), len(b), []
    while i or j:
        if i and j and D[i, j] == D[i - 1, j - 1] + (a[i - 1] != b[j - 1]):
            if a[i - 1] != b[j - 1]:
                ops.append((a[i - 1], b[j - 1]))
            i, j = i - 1, j - 1
        elif i and D[i, j] == D[i - 1, j] + 1:
            ops.append((a[i - 1], None))
            i -= 1
        else:
            ops.append((None, b[j - 1]))
            j -= 1
    return [op for op in reversed(ops) if op[0] not in names], len(a)


def accent_problems(c):
    out = []
    for role in c["roles"]:
        home = role.get("district")
        if home is None:
            continue
        want = c["accents"]["Capitol" if home == "Capitol" else "district"]
        for letter, cand in role["candidates"].items():
            if cand.get("lang", "en-us") != want:
                out.append(f"{role['id']} {letter} speaks {cand.get('lang', 'en-us')}, but home ({home}) speaks {want}")
    return out


def picked_voices(c):
    """Every stock voice a role has picked, by voice name."""
    return {name: r["id"] for r in c["roles"] for name in r["candidates"][r["pick"]]["mix"]}


def cast_problems(c, casting_now=None):
    """Picked voices must stay distinct: no two roles pick the same stock voice, and a role being cast is
    never offered a voice another role has picked. (The first casting offered every voice to one role only;
    a role cast later may be offered a voice an earlier role was offered but did not pick. If a pick is
    changed later onto a voice someone else has picked, the voice stage refuses to render: voice.py.)"""
    problems, picked = accent_problems(c), {}
    for r in c["roles"]:
        for name in r["candidates"][r["pick"]]["mix"]:
            if picked.setdefault(name, r["id"]) != r["id"]:
                problems.append(f"{name} is picked by both {picked[name]} and {r['id']}")
    for r in c["roles"]:
        if casting_now is not None and r["id"] not in casting_now:
            continue
        for letter, cand in r["candidates"].items():
            for name in cand["mix"]:
                if picked.get(name, r["id"]) != r["id"]:
                    problems.append(f"{r['id']} {letter} offers {name}, which {picked[name]} has picked")
    return problems


def cmd_samples(only=()):
    from faster_whisper import WhisperModel
    from kokoro_onnx import Kokoro

    c = casting()
    problems = cast_problems(c, set(only) if only else None)
    if problems:
        sys.exit("casting.json:\n" + "\n".join(f"  - {p}" for p in problems))
    roles = [r for r in c["roles"] if not only or r["id"] in only]
    if only and len(roles) != len(set(only)):
        sys.exit(f"casting.json has no role {sorted(set(only) - {r['id'] for r in roles})}")
    CLIPS.mkdir(parents=True, exist_ok=True)
    k = Kokoro(str(KOKORO / "kokoro-v1.0.onnx"), str(KOKORO / "voices-v1.0.bin"))
    asr = WhisperModel(str(WHISPER), device="cpu", compute_type="int8")
    names = invented_names()
    report_path = OUT / "report.json"
    report = [r for r in json.loads(report_path.read_text()) if r["role"] not in {x["id"] for x in roles}] if report_path.exists() else []
    for role in roles:
        text = " ".join(role["lines"])
        for letter, cand in role["candidates"].items():
            dst = CLIPS / f"{role['id']}-{letter}.wav"
            level = render(k, role["lines"], cand, c["pause_between_lines"], dst, role.get("deliveries"), role["id"])
            # decode with ffmpeg, as pipeline/transcribe.py does (this PyAV build rejects faster-whisper's own decoder)
            pcm = np.frombuffer(subprocess.run(
                ["ffmpeg", "-loglevel", "error", "-i", str(dst), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                check=True, capture_output=True).stdout, np.float32)
            segs, _ = asr.transcribe(pcm, beam_size=5, language="en", condition_on_previous_text=False)
            heard = " ".join(s.text.strip() for s in segs)
            wrong, n = misheard(text, heard, names)
            row = {
                "role": role["id"], "letter": letter, "voice": " + ".join(cand["mix"]), "lang": cand.get("lang", "en-us"),
                "seconds": round(len(pcm) / 16000, 2), "f0_hz": median_f0(pcm, 16000), "lufs": round(level["lufs"], 1),
                "true_peak_db": round(level["true_peak_db"], 1), "word_errors": round(len(wrong) / max(1, n), 2),
                "misheard": [f"{a or '-'} -> {b or '-'}" for a, b in wrong], "heard": heard,
            }
            report.append(row)
            flag = f"  <-- {', '.join(row['misheard'])}" if wrong else ""
            print(f"{role['id']:<14} {letter} {row['voice']:<12} {row['lang']}  {row['seconds']:>5}s  "
                  f"f0 {row['f0_hz']!s:>6} Hz  {row['lufs']} LUFS  heard: {heard}{flag}")
    order = [r["id"] for r in c["roles"]]
    report.sort(key=lambda r: (order.index(r["role"]) if r["role"] in order else len(order), r["letter"]))
    report_path.write_text(json.dumps(report, indent=2) + "\n")


# ---------------------------------------------------------------- the reel

def font(family, weight, size):
    from PIL import ImageFont
    return ImageFont.truetype(str(FONTS / family / "files" / f"{family}-latin-{weight}-normal.woff2"), size)


def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if draw.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + ([cur] if cur else [])


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


_GRAIN = None


def canvas():
    from PIL import Image
    global _GRAIN
    if _GRAIN is None:
        rng = np.random.default_rng(23)
        n = rng.normal(0, 7, (H, W, 1))
        yy, xx = np.mgrid[0:H, 0:W]
        vig = 1 - 0.55 * (((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.7)) ** 2)
        base = np.array(BG, float)[None, None, :] * np.clip(vig, 0.35, 1)[..., None] + n
        _GRAIN = np.clip(base, 0, 255).astype(np.uint8)
    return Image.fromarray(_GRAIN.copy())


def tone(alpha):
    """Parchment at an opacity over the near-black ground, mixed by hand: Pillow replaces pixels
    rather than blending when it draws on an RGB image."""
    a = alpha / 255
    return tuple(int(round(b + (i - b) * a)) for i, b in zip(INK, BG))


def centred(draw, y, text, f, fill):
    w = draw.textlength(text, font=f)
    draw.text(((W - w) / 2, y), text, font=f, fill=fill)


def header(draw, label):
    centred(draw, 150, f"THE UNAIRED GAMES · VOICE CASTING{' · ' + label if label else ''}", font("dm-mono", 400, 30), tone(150))


def new_card():
    from PIL import ImageDraw
    img = canvas()
    return img, ImageDraw.Draw(img)


def intro_card(roles, path):
    img, d = new_card()
    header(d, "")
    centred(d, 640, "Voice casting", font("fraunces", 600, 120), INK)
    d.rectangle([(W - 160) / 2, 820, (W + 160) / 2, 826], fill=tone(200))
    n = len(roles)
    centred(d, 880, f"{n} role{'s' if n != 1 else ''} · three stock voices each", font("dm-mono", 400, 38), INK)
    for k, ln in enumerate(["Every clip is levelled to -14 LUFS,", "so no voice wins by being louder."]):
        centred(d, 980 + 58 * k, ln, font("dm-sans", 400, 40), tone(215))
    centred(d, 1180, "Kokoro-82M · Apache-2.0 · stock voices only", font("dm-mono", 400, 28), tone(120))
    img.save(path)


def role_card(role, i, n, path):
    img, d = new_card()
    header(d, f"{i}/{n}")
    col = hexrgb(role["colour"])
    title = font("fraunces", 600, 104)
    y = 640
    for ln in wrap(d, role["name"], title, 900):
        centred(d, y, ln, title, INK)
        y += 124
    d.rectangle([(W - 160) / 2, y + 30, (W + 160) / 2, y + 36], fill=col)
    who = font("dm-mono", 400, 34)
    y += 80
    for ln in wrap(d, role["who"], who, 900):
        centred(d, y, ln, who, col)
        y += 48
    y += 50
    brief = font("dm-sans", 400, 44)
    for ln in wrap(d, role["brief"], brief, 860):
        centred(d, y, ln, brief, tone(225))
        y += 62
    img.save(path)


ACCENT = {"en-us": "American vowels", "en-gb": "British vowels"}


def cand_card(role, letter, cand, i, n, path, measured=None):
    img, d = new_card()
    header(d, f"{i}/{n}")
    col = hexrgb(role["colour"])
    centred(d, 330, role["name"], font("fraunces", 600, 64), INK)
    centred(d, 470, letter, font("fraunces", 700, 400), col)
    y = 1020
    line_f = font("dm-mono", 400, 46)
    for line in role["lines"]:
        for ln in wrap(d, f"“{line}”", line_f, 880):
            centred(d, y, ln, line_f, INK)
            y += 66
        y += 18
    recipe = [" + ".join(cand["mix"]), ACCENT[cand.get("lang", "en-us")], f"speed {cand.get('speed', 1.0):g}"]
    if cand.get("pitch"):
        recipe.append(f"pitch {cand['pitch']:+g}" + (" (child)" if cand.get("formant") == "shifted" and cand["pitch"] > 2 else ""))
    centred(d, 1400, " · ".join(recipe), font("dm-mono", 400, 28), tone(140))
    if measured:
        centred(d, 1450, f"measured pitch {measured:.0f} Hz", font("dm-mono", 400, 26), tone(110))
    img.save(path)


def ballot_card(roles, path):
    img, d = new_card()
    header(d, "")
    centred(d, 330, "Reply with one letter", font("fraunces", 600, 76), INK)
    centred(d, 425, "for each role" if len(roles) != 1 else "", font("fraunces", 600, 76), INK)
    row_f, abc_f = font("dm-sans", 500, 42), font("dm-mono", 500, 40)
    y = 600
    for role in roles:
        d.ellipse([150, y + 16, 170, y + 36], fill=hexrgb(role["colour"]))
        d.text((196, y), role["name"], font=row_f, fill=INK)
        abc = "A   B   C"
        d.text((930 - d.textlength(abc, font=abc_f), y + 2), abc, font=abc_f, fill=tone(190))
        d.line([196, y + 66, 930, y + 66], fill=tone(40), width=1)
        y += 86
    example = ", ".join(f"{r['name'].replace('The ', '').split()[0]} {'BAC'[i % 3]}" for i, r in enumerate(roles[:3]))
    centred(d, y + 50, f"e.g. “{example}{' …' if len(roles) > 3 else ''}”", font("dm-mono", 400, 30), tone(150))
    img.save(path)


def cmd_reel(only=()):
    c = casting()
    roles = [r for r in c["roles"] if not only or r["id"] in only]
    cards = OUT / "cards"
    cards.mkdir(parents=True, exist_ok=True)
    sr = 48000
    audio, segments = [], []  # segments: (png, seconds)

    def silence(sec):
        audio.append(np.zeros((int(round(sr * sec)), 2), np.float32))

    def still(png, sec):
        silence(sec)
        segments.append((png, sec))

    report = OUT / "report.json"
    measured = {(r["role"], r["letter"]): r["f0_hz"] for r in json.loads(report.read_text())} if report.exists() else {}
    intro_card(roles, cards / "00-intro.png")
    still(cards / "00-intro.png", 3.0)
    for i, role in enumerate(roles, 1):
        rc = cards / f"{i:02d}-{role['id']}.png"
        role_card(role, i, len(roles), rc)
        still(rc, 2.4)
        for letter, cand in role["candidates"].items():
            clip = CLIPS / f"{role['id']}-{letter}.wav"
            x, csr = sf.read(str(clip), dtype="float32")
            if csr != sr:
                raise SystemExit(f"{clip}: expected {sr} Hz")
            if x.ndim == 1:
                x = np.stack([x, x], axis=1)
            cc = cards / f"{i:02d}-{role['id']}-{letter}.png"
            cand_card(role, letter, cand, i, len(roles), cc, measured.get((role["id"], letter)))
            lead, tail = 0.4, 0.9
            silence(lead)
            audio.append(x)
            silence(tail)
            segments.append((cc, lead + len(x) / sr + tail))
    ballot_card(roles, cards / "99-ballot.png")
    still(cards / "99-ballot.png", 6.0)
    track = np.concatenate(audio)
    with tempfile.TemporaryDirectory() as dtmp:
        wav = Path(dtmp) / "reel.wav"
        sf.write(str(wav), track, sr, subtype="PCM_16")
        lst = Path(dtmp) / "cards.txt"
        body = "".join(f"file '{p}'\nduration {s:.3f}\n" for p, s in segments)
        lst.write_text(body + f"file '{segments[-1][0]}'\n")
        out = OUT / ("voice-casting.mp4" if not only else f"voice-casting-{'-'.join(r['id'] for r in roles)}.mp4")
        subprocess.run([
            "ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-i", str(wav),
            "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(out),
        ], check=True)
    print(f"wrote {out} ({len(track) / sr:.1f}s, {len(segments)} cards)")


def cmd_audition(outdir, only=()):
    from kokoro_onnx import Kokoro

    c = casting()
    problems = cast_problems(c, set(only) if only else None)
    if problems:
        sys.exit("casting.json:\n" + "\n".join(f"  - {p}" for p in problems))
    roles = [r for r in c["roles"] if not only or r["id"] in only]
    out = Path(outdir)
    out.mkdir(parents=True, exist_ok=True)
    k = Kokoro(str(KOKORO / "kokoro-v1.0.onnx"), str(KOKORO / "voices-v1.0.bin"))
    for role in roles:
        for letter, cand in role["candidates"].items():
            mp3 = out / f"voice-{role['id']}-{letter}.mp3"
            with tempfile.TemporaryDirectory() as d:
                wav = Path(d) / "take.wav"
                lv = render(k, role["lines"], cand, c["pause_between_lines"], wav, role.get("deliveries"), role["id"])
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libmp3lame", "-q:a", "2", str(mp3)], check=True)
            print(f"{mp3.name:<34} {' + '.join(f'{n} {w:g}' for n, w in cand['mix'].items()):<34} {lv['lufs']:.1f} LUFS {lv['true_peak_db']:.1f} dBTP")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "audition" and len(sys.argv) > 2:
        cmd_audition(sys.argv[2], sys.argv[3:])
    elif cmd == "samples":
        cmd_samples(sys.argv[2:])
    elif cmd == "reel":
        cmd_reel(sys.argv[2:])
    else:
        sys.exit(__doc__)
