(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OpticsOrbit = api;
})(globalThis, function () {
  'use strict';
  const DEFAULT = Object.freeze({ azimuth: 336, elevation: 31, zoom: 1 });
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const round = x => Number.isFinite(x) ? x : 0;
  const wrap = v => ((round(v) % 360) + 360) % 360;
  function turn(s, yaw, pitch) {
    return { ...s, azimuth: wrap(s.azimuth + yaw), elevation: clamp(s.elevation + pitch, -24, 87) };
  }
  function magnify(s, factor) {
    return { ...s, zoom: clamp(s.zoom * (Number.isFinite(factor) && factor > 0 ? factor : 1), .72, 3.2) };
  }
  function pose(s, center, radius = 77) {
    const a = wrap(s.azimuth) * Math.PI / 180, e = s.elevation * Math.PI / 180, p = radius * Math.cos(e);
    return [center[0] + p * Math.sin(a), center[1] + radius * Math.sin(e), center[2] + p * Math.cos(a)];
  }
  return Object.freeze({ DEFAULT, turn, magnify, pose });
});
