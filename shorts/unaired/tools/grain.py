#!/usr/bin/env python3
"""The archive's film grain, made once instead of every frame.

  grain.py <dir>    writes g0.png ... g5.png (1400x2240, grey + alpha) into <dir>, if any is missing

The Finish layer used to draw its grain with an SVG feTurbulence filter (fractal noise, 2 octaves at
0.85 cycles a pixel) recomputed for every frame, which was close to half the time of a full-size frame.
These tiles have the same grain: the same grey (linear 0.5, which the filter showed as sRGB 187.5) and
the same alpha, drawn from the filter's own measured distribution (the quantiles below, read from
Chrome's rendering of it). At that frequency the noise is all but white, so each pixel is independent.
The Finish layer lays one tile at a fresh offset every frame, so no two frames show the same grain.
Seeded: the tiles are identical on every machine and every run.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

W, H, N = 1400, 2240, 6
GREY = 188  # round(187.5): sRGB of the filter's linear 0.5
# Quantiles (0%, 2.5%, ... 100%) of the filter's alpha, measured from Chrome (two seeds, 512x512 each).
Q = [0.0000, 0.0000, 0.0118, 0.0392, 0.0627, 0.0784, 0.0980, 0.1137, 0.1294, 0.1412, 0.1529, 0.1647, 0.1765, 0.1882,
     0.1961, 0.2078, 0.2157, 0.2275, 0.2353, 0.2431, 0.2510, 0.2588, 0.2667, 0.2784, 0.2863, 0.2941, 0.3059, 0.3137,
     0.3255, 0.3373, 0.3451, 0.3569, 0.3725, 0.3843, 0.4000, 0.4157, 0.4353, 0.4588, 0.4863, 0.5255, 0.7608]


def tile(seed: int) -> Image.Image:
    u = np.random.default_rng(seed).random((H, W))
    a = np.interp(u, np.linspace(0, 1, len(Q)), Q)
    la = np.empty((H, W, 2), np.uint8)
    la[..., 0] = GREY
    la[..., 1] = np.round(a * 255).astype(np.uint8)
    return Image.fromarray(la)  # (H, W, 2) uint8: grey + alpha


def main(out: str) -> None:
    d = Path(out)
    d.mkdir(parents=True, exist_ok=True)
    made = 0
    for i in range(N):
        p = d / f"g{i}.png"
        if not p.exists():
            tile(9100 + i).save(p, optimize=True)
            made += 1
    print(f"grain: {made} tile(s) made in {d}" if made else f"grain: {N} tiles present in {d}")


if __name__ == "__main__":
    main(sys.argv[1])
