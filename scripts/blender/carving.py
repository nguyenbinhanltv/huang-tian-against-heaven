"""Relief of the sealed valley, as height maps for the game's shaders. Reference: trailer 179 to 184 s.
  paving.webp   the worn court: overlapping whorls of raised arcs, tiles every 6 m
  seal.webp     the travelling seal: rosettes of broken rings on the outer band, rubble in the basin; the disc fills the picture
Grey only, so the picture keeps full resolution when compressed."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from htlib import *
import numpy as np
N = 1024; rng = np.random.default_rng(41)


def grain(lo, hi, seed):
    """Tileable noise with features between lo and hi cycles per picture, 0..1 with mean .5."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((N, N))); k = np.fft.fftfreq(N) * N; q = np.hypot(*np.meshgrid(k, k)); band = np.exp(-(q / hi) ** 2) * (1 - np.exp(-(q / lo) ** 2)) / np.maximum(q, 1)
    a = np.fft.ifft2(f * band).real; return np.clip(.5 + a / a.std() * .17, 0, 1)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def hashed(i, s):
    v = np.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - np.floor(v)


def save(name, h):
    im = bpy.data.images.new(name, N, N, alpha=False); im.colorspace_settings.name = 'Non-Color'; px = np.ones((N, N, 4), np.float32); px[..., :3] = np.clip(h, 0, 1)[::-1, :, None]  # row 0 is the far side (three.js -z)
    im.pixels.foreach_set(px.ravel()); im.file_format = 'WEBP'; im.save(filepath=os.path.join(out_dir(), name), quality=86); print('EXPORTED', name, round(float(h.min()), 3), round(float(h.max()), 3))


def ridges(d, a, period, seed, warp):
    """Slivers of stone laid along arcs at every `period` of distance d. Each tapers at both ends and stands up toward its outer lip; some are missing."""
    t = d / period + warp; k = np.floor(t); n = np.maximum(3, np.round((k + 1) * (1.5 + .9 * hashed(k, seed + 3)))); q = a / math.tau * n + hashed(k, seed) * 7; j = np.floor(q); g = q - j; own = hashed(j + k * 17, seed + 9)
    f = t - k + (own - .5) * .30; fat = np.sin(math.pi * np.clip(g, 0, 1)) ** .55; mid_, half = .52 + .10 * (hashed(j + k * 29, seed + 1) - .5), .47 * fat
    u = (f - mid_) / np.maximum(half, .02); body = step(-1.0, .55, u) * (1 - step(.72, 1.0, u)); return body * np.where(own < .13, .25, .62 + .38 * own)


yy, xx = np.mgrid[0:N, 0:N] / N; w1, w2 = grain(3, 9, 1) - .5, grain(3, 9, 2) - .5; fine, mid, big = grain(60, 220, 3), grain(14, 40, 4), grain(2, 6, 5)

# ---- the court ---------------------------------------------------------------
h = np.zeros((N, N)); M = 6.0
for i in range(230):
    whorl = i % 38 == 37; R = rng.uniform(.30, .5) if whorl else rng.uniform(.45, 1.35) * (1 if i < 150 else .62); cx, cy = rng.random(2); half = int((R / M + .03) * N) + 1; at = np.ix_(np.arange(int(cy * N) - half, int(cy * N) + half) % N, np.arange(int(cx * N) - half, int(cx * N) + half) % N)  # only the pixels it can reach
    dx, dy = (xx[at] - cx + w1[at] * .045 + .5) % 1 - .5, (yy[at] - cy + w2[at] * .045 + .5) % 1 - .5; d = np.hypot(dx, dy) * M; a = np.arctan2(dy, dx); m = d < R
    if not whorl:  # a fan: part of a circle, its heart always buried under the next one
        m &= (np.abs((a - rng.uniform(-3.1, 3.1) + math.pi) % math.tau - math.pi) < rng.uniform(.5, 1.25) + (big[at] - .5) * .8) & (d > R * rng.uniform(.15, .45))
    r = .12 + .88 * ridges(d, a, rng.uniform(.055, .075) if whorl else rng.uniform(.105, .165), i, w1[at] * .9); h[at] = np.where(m, r, h[at])
wear = step(.46, .70, big * .55 + mid * .45); chips = step(.42, .62, grain(26, 80, 6)); h = h * (1 - .72 * wear) + (.10 + .42 * chips) * wear; h = h * (.86 + .5 * (mid - .5)) + (fine - .5) * .22 + .05
save('paving.webp', h)

# ---- the seal ----------------------------------------------------------------
px, py = (xx - .5) * 2, (yy - .5) * 2; r = np.hypot(px, py); w3, w4 = grain(8, 22, 7) - .5, grain(8, 22, 8) - .5; wx, wy = px + w1 * .07 + w3 * .016, py + w2 * .07 + w4 * .016; best = np.full((N, N), 9.0); who = np.zeros((N, N)); ang = np.zeros((N, N))
seeds = [(math.tau * (i + rng.uniform(-.25, .25)) / 13, rng.uniform(.70, .84), rng.uniform(.85, 1.2)) for i in range(13)] + [(math.tau * (i + .5 + rng.uniform(-.3, .3)) / 13, rng.uniform(.90, 1.02), rng.uniform(.7, 1.0)) for i in range(13)] + [(math.tau * (i + .5 + rng.uniform(-.3, .3)) / 9, rng.uniform(.53, .62), rng.uniform(.7, 1.0)) for i in range(9)]
for i, (a, q, s) in enumerate(seeds):  # ovals, longest along the band
    dx, dy = wx - q * math.cos(a), wy - q * math.sin(a); tilt = a + rng.uniform(-.45, .45); u, v = dx * math.cos(tilt) + dy * math.sin(tilt), dy * math.cos(tilt) - dx * math.sin(tilt); d = np.hypot(u * 1.25, v * .72) / s; m = d < best; best = np.where(m, d, best); who = np.where(m, i, who); ang = np.where(m, np.arctan2(v, u), ang)
t = best / .036 + (mid - .5) * .22; k = np.floor(t); f = t - k; n = np.maximum(3, np.round((k + .5) * 2.9)); q = ang / math.tau * n + hashed(k + who * 31, 5) * 9; j = np.floor(q); g = q - j; own = hashed(j + k * 13 + who * 7, 2)
ring = np.exp(-((f - .5 - (own - .5) * .34) / .17) ** 2) * np.where(own < .12, .3, 1); lean = g + (f - .5) * (own - .5) * .9
spoke = np.exp(-(np.minimum(np.abs(lean), np.abs(1 - lean)) / .10) ** 2) * (own < .78); net = np.maximum(ring * (.5 + .5 * step(.25, .6, mid)), spoke * .9)
band = .20 + .80 * net; band = band * (1 - .5 * step(.50, .70, big * .45 + mid * .55)) + (fine - .5) * .16
cells = np.full((N, N), 9.0); second = np.full((N, N), 9.0)
for i in range(420):  # rubble: distance to the nearest two of many scattered points
    a, q = rng.uniform(0, math.tau), .56 * math.sqrt(rng.random()); d = np.hypot(px - q * math.cos(a), py - q * math.sin(a)); second = np.where(d < cells, cells, np.minimum(second, d)); cells = np.minimum(cells, d)
rub = step(.0, .020, second - cells) * step(.40, .60, grain(24, 70, 9)) * (.45 + .55 * grain(50, 130, 10)) + (fine - .5) * .55; basin = .12 + .62 * rub
edge = step(.525, .555, r + (mid - .5) * .02); h = basin * (1 - edge) + band * edge; h = np.where(r > .975, .26 + .40 * mid + (fine - .5) * .3, h); h *= 1 - .9 * np.exp(-((r - .968) / .008) ** 2); h *= 1 - .7 * np.exp(-((r - .54 - (mid - .5) * .02) / .010) ** 2)
save('seal.webp', h)
