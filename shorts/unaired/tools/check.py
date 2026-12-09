#!/usr/bin/env python3
"""Picture checks for a finished Short. The make pipeline's check stage calls both commands.

  check.py zones <dir> <report.json>
      Reads the words-only frames in <dir> (<frame>.png: everything written on screen, on black) and
      reports any ink in YouTube's button zones, the bottom 20% and the right 15% of the frame.

  check.py sheet <out.png> <label>=<image> ...
      A contact sheet of the check stills, with the button zones tinted so overlaps are plain to see.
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


if __name__ == "__main__":
    cmd, *rest = sys.argv[1:]
    if cmd == "zones":
        zones(*rest)
    elif cmd == "sheet":
        sheet(rest[0], rest[1:])
    else:
        sys.exit(__doc__)
