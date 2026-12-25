/* 凸透镜成像 · 近轴理想薄透镜。长度单位 cm；光从左向右，光心在 (0,0)，向上为正。
 * u、s 为物体和光屏离光心的正距离；v、m、height 均保留符号。
 * 先算光学上的像，再判断光屏能否接到它。镜头、取景和光屏裁切不改变像的位置。
 */
(function attach(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (root) root.ImagingCore = core;
})(typeof globalThis === 'object' ? globalThis : this, function imagingFactory() {
  'use strict';

  const defaults = Object.freeze({ f: 6, u: 12, s: 9, h: 2.25 });
  const screenMin = 2, screenMax = 24;
  // Half a 0.1 cm ruler division. This is a reading tolerance, not depth of field.
  const focusTolerance = 0.05;
  const roundoff = 32 * Number.EPSILON * screenMax;
  function read(x, fallback, min, max) {
    const n = typeof x === 'string' && x.trim() ? Number(x) : x;
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }

  function solve(input) {
    const raw = input || {};
    const f = read(raw.f, defaults.f, 1, 24);
    const u = read(raw.u, defaults.u, 3, 20);
    const s = read(raw.s, defaults.s, screenMin, screenMax);
    const h = read(raw.h, defaults.h, 0.01, 16);
    const difference = u - f;
    // Avoid a fictitious finite image caused by floating-point noise at u = f.
    // Independent of the screen's reading tolerance: e.g. 6.01 and 5.99 are distinct.
    const parallel = Math.abs(difference) <= 8 * Number.EPSILON * Math.max(u, f);
    const kind = parallel ? 'parallel' : difference > 0 ? 'real' : 'virtual';
    const v = parallel ? null : f * u / difference;
    const m = parallel ? null : -f / difference;
    const height = parallel ? null : h * m;
    const reach = kind !== 'real' ? kind
      : v >= screenMin - roundoff && v <= screenMax + roundoff ? 'on-stage' : 'beyond';
    const focus = reach === 'on-stage' && Math.abs(s - v) <= focusTolerance + roundoff;

    // Two rays from the arrowhead. Compute their slopes directly, without ever
    // dividing by v. They remain drawable even when the image is at infinity.
    function ray(id, y, slope) {
      const backX = kind === 'virtual' ? Math.max(-screenMax, v) : null;
      return {
        id,
        incoming: [[-u, h], [0, y]],
        outgoing: [[0, y], [screenMax, y + slope * screenMax]],
        virtual: backX === null ? null
          : [[0, y], [backX, backX === v ? height : y + slope * backX]]
      };
    }
    const rays = [
      ray('parallel', h, -h / f), // parallel incident ray exits through F'
      ray('chief', 0, -h / u)    // central ray is undeviated
    ];
    // These are two sampled intersections, not a radiometric blur diameter.
    // Keep their separation even when a ruler reading is accepted as in focus.
    const upper = h - h / f * s;
    const axial = -h / u * s;
    const distance = Math.abs(upper - axial);
    const spread = distance <= roundoff ? 0 : distance;
    const screenHeight = (upper + axial) / 2;
    return { f, u, s, h, v, m, height, kind, focus, reach, spread, screenHeight, rays };
  }
  return Object.freeze({ solve, defaults, focusTolerance });
});
