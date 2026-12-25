/* 测滑动摩擦力 · 同一时间轴上的力与速度。只显示模型快照，不参与匀速判定。 */
(function (root) {
  'use strict';
  const seconds = 8;
  const ink = '#233f49', muted = '#44636c', grid = '#d7e5e9';
  const orange = '#d85215', blue = '#165bcc', teal = '#08756b';
  const px = n => Math.round(n * 100) / 100;
  // The ideal 1.225 N plateau can differ by ~1e-14 N between the two tracks.
  const fmt = n => Math.abs(n) >= 10000 ? n.toExponential(1) : (Math.round(n * 100 + 1e-9) / 100).toFixed(2);
  const tick = n => Math.abs(n) >= 10000 ? n.toExponential(1) : String(Number(n.toFixed(3)));
  const numeric = n => Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER / 1000;

  // A restart must not join the previous trial. Keep the latest snapshot at a
  // duplicate timestamp. Never bridge a missing reading with an invented line.
  function recent(input) {
    const data = [];
    if (!Array.isArray(input)) return data;
    let later, gap = false;
    for (let i = input.length - 1; i >= 0; --i) {
      const s = input[i];
      if (!s || !numeric(s.t) || s.t < 0 || !numeric(s.pull) || !numeric(s.friction) || !numeric(s.v)) {
        gap = true;
        continue;
      }
      if (later) {
        if (s.t > later.t || data[0].t - s.t > seconds) break;
        if (s.t === later.t) continue;
        later.gap = gap || later.mode === 'end' || later.t - s.t > 1;
      }
      later = { t:s.t, pull:s.pull, friction:Math.abs(s.friction), v:s.v, mode:s.mode, gap:true };
      data.push(later);
      gap = false;
    }
    return data.reverse();
  }

  // Use a small number of stable, readable scale steps. The two force traces
  // always share an axis; velocity has its own physical units and zero.
  function scale(data, fields, minSpan, top, bottom, divisions) {
    let peak = minSpan, signed = false;
    for (const s of data) for (const key of fields) {
      peak = Math.max(peak, Math.abs(s[key]));
      if (s[key] < 0) signed = true;
    }
    const raw = peak * (signed ? 2 : 1) / divisions;
    const base = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(a => a * base >= raw) || 10;
    const span = step * base * divisions, low = signed ? -span / 2 : 0;
    return {
      y: n => px(bottom - (n - low) / span * (bottom - top)),
      ticks: Array.from({ length:divisions + 1 }, (_, i) => low + span * i / divisions)
    };
  }

  // Retain extrema in time order per horizontal pixel. Taking every nth sample
  // or smoothing would erase precisely the breakaway peak the class is studying.
  function trace(data, field, X, Y) {
    let d = '', dots = '';
    for (let i = 0; i < data.length;) {
      const first = i, col = Math.floor(X(data[i].t));
      let lo = i, hi = i;
      while (++i < data.length && !data[i].gap && Math.floor(X(data[i].t)) === col) {
        if (data[i][field] < data[lo][field]) lo = i;
        if (data[i][field] > data[hi][field]) hi = i;
      }
      const last = i - 1;
      let previous = -1;
      for (const j of [first, Math.min(lo, hi), Math.max(lo, hi), last]) {
        if (j === previous) continue;
        previous = j;
        const s = data[j], x = X(s.t), y = Y(s[field]);
        d += (s.gap ? 'M' : 'L') + x + ' ' + y;
        if (j === data.length - 1 || (s.gap && data[j + 1].gap))
          dots += '<circle cx="' + x + '" cy="' + y + '" r="' + (field === 'pull' ? 5.4 : 3.3) + '"/>';
      }
    }
    return { d, dots };
  }

  function windowIn(data, m) {
    if (!m || !data.length || !numeric(m.duration) || m.duration <= 0) return null;
    const last = data[data.length - 1], end = m.endTime === undefined ? last.t : m.endTime;
    if (!numeric(end)) return null;
    const begin = end - m.duration, close = (a,b) => Math.abs(a-b) < 1e-7;
    const first = data.findIndex(s => close(s.t, begin));
    const final = data.findIndex(s => close(s.t, end));
    if (first < 0 || final <= first) return null;
    for (let i = first; i <= final; i++) {
      if (data[i].mode !== 'sliding' || data[i].v <= 0 || (i > first && data[i].gap)) return null;
    }
    const tag = m.cleared === true ? '记录已清除' : m.recorded === true ? '已记录' : final === data.length - 1 ? '可取样' : '匀速段';
    return { begin, end, tag };
  }

  function render(svg, samples, showFriction = true, measurement = null) {
    if (!svg) return;
    const data = recent(samples), last = data[data.length - 1];
    const width = Math.round(svg.clientWidth) || 740, compact = width < 690;
    const W = Math.max(360, Math.min(1160, width)), shift = compact ? 28 : 0, H = 224 + shift;
    const left = compact ? 42 : 53, right = W - (compact ? 59 : 75);
    const forceTop = 41 + shift, forceBase = 128 + shift, speedTop = 150 + shift, speedBase = 193 + shift;
    const start = Math.max(0, (last ? last.t : 0) - seconds);
    const X = t => px(left + (right - left) * (t - start) / seconds);
    const atEnd = last && last.mode === 'end';
    // Only a window accepted by the instrument is marked. In particular, two
    // overlapping traces at rest must never produce an "accepted" region.
    const window = windowIn(data, measurement);
    const force = scale(data, showFriction ? ['pull','friction'] : ['pull'], 2, forceTop, forceBase, 4);
    const speed = scale(data, ['v'], .2, speedTop, speedBase, 2);
    const phase = !last ? '' : last.mode === 'rest' ? '静止' : last.mode === 'sliding' ? '滑动' : last.mode === 'end' ? '到达台端' : '';
    const label = last
      ? '力与速度随时间的变化。' + fmt(data[0].t) + ' 至 ' + fmt(last.t) + ' 秒。' + (phase ? '当前' + phase + '，' : '当前') +
        '拉力 ' + fmt(last.pull) + ' 牛，' + (showFriction && !atEnd ? '摩擦力大小 ' + fmt(last.friction) + ' 牛，' : '') + '速度 ' + fmt(last.v) + ' 米每秒。' +
        (window ? fmt(window.begin) + ' 至 ' + fmt(window.end) + ' 秒，' + window.tag + '。' : '') + (atEnd ? '台端不计摩擦力读数。' : '')
      : '力与速度随时间的变化。尚无采样。';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    const out = ['<g font-family="system-ui, Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif" style="font-variant-numeric:tabular-nums" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'];
    const text = (x, y, s, anchor = 'start', color = muted, size = compact ? 12 : 14, weight = 500) =>
      out.push('<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" font-size="' + size + '" font-weight="' + weight + '" fill="' + color + '">' + s + '</text>');
    const line = (x, y, xx, yy, color, weight = 1, extra = '') =>
      out.push('<path d="M' + x + ' ' + y + 'L' + xx + ' ' + yy + '" fill="none" stroke="' + color + '" stroke-width="' + weight + '" ' + extra + '/>');
    const dash = 'stroke-dasharray="5 7"';
    function legend(x, y, name, field, unit, color) {
      const length = compact ? 20 : 28;
      line(x, y - 5, x + length, y - 5, color, field === 'pull' ? 4.6 : 3, field === 'friction' ? dash : '');
      const value = last && !(atEnd && field === 'friction') ? fmt(last[field]) : '—';
      text(x + length + 9, y, name + ' ' + value + ' ' + unit, 'start', ink, compact ? 13 : 15, 650);
    }
    legend(9, 21, '拉力', 'pull', 'N', orange);
    const compareX = Math.round(W * (compact ? .44 : .24));
    if (showFriction) legend(compareX, 21, '摩擦力大小', 'friction', 'N', blue);
    else text(compareX, 21, '勾选「看受力」对比两力');
    legend(compact ? 9 : Math.round(W * .55), 21 + shift, '速度', 'v', 'm/s', teal);
    if (last) text(W - 8, 21 + shift, fmt(last.t) + ' s' + (phase ? ' · ' + phase : ''), 'end', ink, compact ? 13 : 15, 600);
    for (const [axis, top, bottom, fill] of [[force, forceTop, forceBase, '#f7fafc'], [speed, speedTop, speedBase, '#f1f9f7']]) {
      out.push('<rect x="' + left + '" y="' + top + '" width="' + (right - left) + '" height="' + (bottom - top) + '" fill="' + fill + '"/>');
      if (window) {
        const x0 = X(window.begin);
        out.push('<rect data-window="sample" x="' + x0 + '" y="' + top + '" width="' + px(X(window.end) - x0) +
                 '" height="' + (bottom - top) + '" fill="#c8eee0"/>');
      }
      for (const n of axis.ticks) {
        const y = axis.y(n);
        line(left, y, right, y, n === 0 ? '#92afb7' : grid, n === 0 ? 1.4 : 1);
        text(left - 9, y + 4.5, tick(n), 'end');
      }
    }
    const firstTick = 2 * Math.ceil(start / 2);
    for (let i = 0; i <= 4; i++) {
      const t = firstTick + i * 2;
      if (t > start + seconds) break;
      const x = X(t);
      line(x, forceTop, x, forceBase, grid);
      line(x, speedTop, x, speedBase, grid);
      text(x, H - 8, tick(t), 'middle');
    }
    const gutter = (right + W) / 2;
    text(gutter, forceTop + 39, '力', 'middle', ink);
    text(gutter, forceTop + 55, 'N', 'middle');
    text(gutter, speedTop + 17, '速度', 'middle', ink);
    text(gutter, speedTop + 33, 'm/s', 'middle');
    text(gutter, H - 8, '时间 / s', 'middle');
    if (!last) {
      text(W / 2, (forceTop + forceBase) / 2 + 5, '尚无采样', 'middle', muted, compact ? 13 : 15);
    } else {
      const x = X(last.t);
      if (window) {
        const from = X(window.begin), to = X(window.end);
        line(from, forceBase + 11, to, forceBase + 11, teal, 2);
        line(from, forceBase + 8, from, forceBase + 14, teal, 2);
        line(to, forceBase + 8, to, forceBase + 14, teal, 2);
        const before = to > (left + right) / 2;
        text(before ? from - 7 : to + 7, forceBase + 15, window.tag + ' ' + fmt(measurement.duration) + ' s', before ? 'end' : 'start', teal, 12, 650);
      }
      line(x, forceTop, x, speedBase, '#829ea7', 1.1, 'stroke-dasharray="2 4"');
      for (const [field, color, weight, axis] of [['pull', orange, 4.7, force], ['friction', blue, 2.6, force], ['v', teal, 2.8, speed]]) {
        if (field === 'friction' && !showFriction) continue;
        // At the stop an additional contact reaction balances the scale. The
        // solver's bookkeeping zero is not a reading of kinetic friction.
        const readings = atEnd && field === 'friction' ? data.slice(0, -1) : data;
        if (!readings.length) continue;
        const { d, dots } = trace(readings, field, X, axis.y);
        // The blue dashed centre and wider orange line remain visible even at exact equality.
        out.push('<path data-series="' + field + '" d="' + d + '" stroke="' + color + '" stroke-width="' + weight +
                 '" fill="none" ' + (field === 'friction' ? dash : '') + '/>');
        out.push('<g fill="' + color + '" stroke="#fff" stroke-width="1.1">' + dots + '</g>');
      }
    }
    out.push('</g>');
    // Only finite numeric renderings and local fixed strings enter the SVG.
    svg.innerHTML = out.join('');
  }

  const api = Object.freeze({ render });
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FrictionChart = api;
})(typeof globalThis === 'object' ? globalThis : this);
