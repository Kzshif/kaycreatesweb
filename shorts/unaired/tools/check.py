#!/usr/bin/env python3
"""Picture checks for a finished Short. The make pipeline's check stage calls both commands.

  check.py zones <dir> <report.json>
      Reads the words-only frames in <dir> (<frame>.png: everything written on screen, on black) and
      reports any ink in YouTube's button zones, the bottom 20% and the right 15% of the frame.

  check.py sheet <out.png> <label>=<image> ...
      A contact sheet of the check stills, with the button zones tinted so overlaps are plain to see.

  check.py motion <spec.json> <report.json>
      Smoothness of the 3D shots: every frame has its own plate, and neither the plates nor the uploaded
      video repeat or blend frames (the v1-v3 fault: half the frames drawn, the rest blended between).
"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# A pixel brighter than this on the black ground is part of a word, a mark or a card.
INK = 48
# Fewer stray pixels than this (the edge of a glow) is not a word in the zone.
TOLERANCE = 40
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def zones(folder: str, report: str) -> None:
    frames = sorted(pathlib.Path(folder).glob("*.png"), key=lambda p: int(p.stem))
    hits, box = [], None
    for f in frames:
        a = np.asarray(Image.open(f).convert("RGB"))
        h, w, _ = a.shape
        ink = a.max(axis=2) > INK
        bottom, right = round(h * 0.8), round(w * 0.85)
        ys, xs = np.nonzero(ink)
        if len(xs):
            b = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
            box = b if box is None else [min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3])]
        zb, zr = ink[bottom:, :], ink[:bottom, right:]
        nb, nr = int(zb.sum()), int(zr.sum())
        if nb + nr >= TOLERANCE:
            hit = {"frame": int(f.stem), "bottom_px": nb, "right_px": nr}
            if nb:
                hit["bottom_depth"] = int(np.nonzero(zb)[0].max()) + 1
            if nr:
                hit["right_depth"] = int(np.nonzero(zr)[1].max()) + 1
            hits.append(hit)
    out = {
        "frames": len(frames),
        "zone": {"bottom_from_y": round(1920 * 0.8), "right_from_x": round(1080 * 0.85)},
        "ink_box": box,
        "hits": hits,
    }
    pathlib.Path(report).write_text(json.dumps(out, indent=2) + "\n")
    print(f"  {len(frames)} frames read; words reach x {box[0]}-{box[2]}, y {box[1]}-{box[3]}; " f"{len(hits)} frames with words in a button zone" if box else f"  {len(frames)} frames read; nothing written")


def sheet(out: str, items: list[str]) -> None:
    pairs = [i.split("=", 1) for i in items]
    tw, th, pad, head = 300, 533, 14, 34
    cols = 4
    rows = (len(pairs) + cols - 1) // cols
    W, H = cols * tw + (cols + 1) * pad, rows * (th + head) + (rows + 1) * pad
    canvas = Image.new("RGB", (W, H), (12, 12, 14))
    d = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(MONO, 15)
    for i, (label, path) in enumerate(pairs):
        im = Image.open(path).convert("RGB").resize((tw, th), Image.LANCZOS)
        tint = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        td = ImageDraw.Draw(tint)
        # YouTube's buttons and title: the bottom 20% and the right 15%.
        td.rectangle([0, round(th * 0.8), tw, th], fill=(255, 40, 40, 52))
        td.rectangle([round(tw * 0.85), 0, tw, round(th * 0.8)], fill=(255, 40, 40, 52))
        td.line([0, round(th * 0.8), tw, round(th * 0.8)], fill=(255, 60, 60, 160), width=1)
        td.line([round(tw * 0.85), 0, round(tw * 0.85), round(th * 0.8)], fill=(255, 60, 60, 160), width=1)
        im = Image.alpha_composite(im.convert("RGBA"), tint).convert("RGB")
        r, c = divmod(i, cols)
        x, y = pad + c * (tw + pad), pad + r * (th + head + pad)
        d.text((x, y + 8), label, fill=(225, 214, 190), font=font)
        canvas.paste(im, (x, y + head))
    canvas.save(out)
    print(f"  {out}")


# Frames skipped at each end of a shot: the transitions into and out of it.
EDGE = 8
# Mean frame-to-frame difference (luma levels at 135x240) under which a shot is too still to judge.
STILL = 0.12
# Two consecutive frames this close are the same picture.
SAME = 0.01
# A shot whose odd and even frame steps differ by more than this factor (smaller / larger) moves in a
# stutter: every second frame repeats or is blended from its neighbours.
ALTERNATE = 0.35
SMALL = (135, 240)


def _judge(frames: list) -> dict:
    """Steps (each frame against the one before) and residuals (each frame against the mean of its two
    neighbours). A repeated frame makes every second step zero; a frame blended from its neighbours makes
    every second residual zero. Real motion keeps both even from frame to frame."""
    f = np.stack(frames)
    d = np.abs(f[1:] - f[:-1]).mean(axis=(1, 2))
    r = np.abs(f[1:-1] - (f[:-2] + f[2:]) / 2).mean(axis=(1, 2))
    if len(d) < 8:
        return {"steps": int(len(d)), "still": True}

    def ratio(x: np.ndarray) -> float:
        a, b = float(np.median(x[1::2])), float(np.median(x[0::2]))
        return round(min(a, b) / max(a, b), 3) if max(a, b) > 0 else 1.0

    # How much the shot moves: the larger of the odd and even step medians, so a shot whose every second
    # frame repeats still counts as moving (its repeats are the fault, not stillness).
    move = max(float(np.median(d[1::2])), float(np.median(d[0::2])))
    return {
        "steps": int(len(d)),
        "move": round(move, 3),
        "ratio": min(ratio(d), ratio(r)),
        "step_ratio": ratio(d),
        "blend_ratio": ratio(r),
        "repeats": int((d < SAME).sum()),
        "still": move < STILL,
    }


def motion(spec_path: str, report: str) -> None:
    import subprocess

    spec = json.loads(pathlib.Path(spec_path).read_text())
    w, h = SMALL
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", spec["video"], "-vf", f"scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-"],
        capture_output=True,
        check=True,
    ).stdout
    video = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
    shots, problems = [], []
    for s in spec["shots"]:
        a, n = s["from"], s["frames"]
        lo, hi = a + EDGE, a + n - EDGE
        r = {"id": s["id"], "from": a, "frames": n}
        if hi - lo < 10:
            r["skipped"] = "too short to judge"
            shots.append(r)
            continue
        names = [pathlib.Path(s["dir"]) / f"{f}.jpg" for f in range(a, a + n)]
        missing = [a + i for i, p in enumerate(names) if not p.exists()]
        r["missing"] = len(missing)
        if missing:
            problems.append(f"{s['id']} has no plate for {len(missing)} of its {n} frames (first {missing[0]})")
        else:
            imgs = []
            for p in names[lo - a : hi - a]:
                im = Image.open(p)
                im.draft("L", (w * 2, h * 2))
                imgs.append(np.asarray(im.convert("L").resize(SMALL, Image.BILINEAR), np.float32))
            r["plates"] = _judge(imgs)
        r["video"] = _judge(list(video[lo:hi]))
        for k in ("plates", "video"):
            j = r.get(k)
            if not j or j["still"]:
                continue
            if j["repeats"] > max(1, j["steps"] // 50):
                problems.append(f"{s['id']} {k}: {j['repeats']} of {j['steps']} frames repeat the one before")
            if j["ratio"] < ALTERNATE:
                problems.append(f"{s['id']} {k}: every second frame repeats or blends (odd/even ratio: steps {j['step_ratio']}, blends {j['blend_ratio']})")
        shots.append(r)
    pathlib.Path(report).write_text(json.dumps({"frames": int(len(video)), "shots": shots, "problems": problems}, indent=1))
    judged = [r for r in shots if r.get("video") and not r["video"]["still"]]
    print(f"  {len(shots)} 3D shots, {len(judged)} moving enough to judge, {len(problems)} problems")


if __name__ == "__main__":
    cmd, *rest = sys.argv[1:]
    if cmd == "zones":
        zones(*rest)
    elif cmd == "sheet":
        sheet(rest[0], rest[1:])
    elif cmd == "motion":
        motion(*rest)
    else:
        sys.exit(__doc__)
