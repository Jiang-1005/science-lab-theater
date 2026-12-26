/* 直流双量程表。两组数字共用 30 格；只有量程端和极性都正确时才画测量指针。
 * 这里只读 MeterCore 的瞬时结果，不解电路，也不把待核对的答案写进说明文字。 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MeterDial = factory();
})(typeof globalThis === 'object' ? globalThis : this, function meterDialFactory() {
  'use strict';

  const cx = 180, cy = 187, steps = 30;
  const radii = { outer: 172, tick: 152, inner: 121 };
  const scales = {
    A: { name: '电流表', outer: 3, inner: 0.6, ink: '#075f58', wash: '#d6f2e9' },
    V: { name: '电压表', outer: 15, inner: 3, ink: '#164e87', wash: '#ddeefc' }
  };
  const reasons = {
    off: '开关断开，暂不读数',
    unwired: '未接完整，请检查接线',
    floating: '两线已接，浮空无读数',
    conflict: '量程冲突，只接一个量程端',
    blocked: '接法异常，先断开开关',
    reversed: '正负接反，断开后对调表线',
    overload: '超量程，先断开开关',
    invalid: '读数不可用，请检查接线'
  };
  const protective = new Set(['short','conflict','ammeter-across','overload']);
  const fmt = n => String(Number(n.toFixed(4)));
  const angle = fraction => -60 + 120 * fraction;
  const point = (radius, fraction) => {
    const rad = angle(fraction) * Math.PI / 180;
    return [fmt(cx + Math.sin(rad) * radius), fmt(cy - Math.cos(rad) * radius)];
  };
  const arc = radius => 'M' + point(radius, 0).join(' ') + 'A' + radius + ' ' +
    radius + ' 0 0 1 ' + point(radius, 1).join(' ');

  // Reject incomplete snapshots, rather than converting null to a false zero.
  function classify(m, range) {
    const { value, status } = m;
    // A protected/preview transition cannot leave a valid old needle even
    // if a caller's input still includes an earlier finite measured value.
    if (m.energized === false && status === 'reading')
      return protective.has(m.trip) ? (m.trip==='conflict'?'conflict':'blocked') : 'off';
    if (status==='unwired' && m.wired===true && m.floating===true) return 'floating';
    if (status !== 'reading') {
      return typeof status === 'string' && Object.prototype.hasOwnProperty.call(reasons, status) ? status : 'invalid';
    }
    if (m.connected === false || m.floating === true) return 'unwired';
    if (!range || !Number.isFinite(value)) return 'invalid';
    if (m.overload || Math.abs(value) > range + 1e-10) return 'overload';
    if (m.reversed || value < 0) return 'reversed';
    return 'reading';
  }

  function accessibleCue(value, range) {
    const n = Math.max(0,Math.min(steps,value/range*steps));
    if (n < 1e-8) return '指针正对零线。';
    if (Math.abs(n-Math.round(n)) < 1e-8) return '指针从零数第 '+Math.round(n)+' 小格。';
    const lo=Math.floor(n), hi=lo+1;
    return '指针位于'+(lo===0?'零线与第 1 小格':('第 '+lo+' 至第 '+hi+' 小格'))+
      (Math.abs(n-lo-.5)<1e-8?'正中。':n-lo<.5?'之间，靠近开始一格。':'之间，靠近后一格。');
  }

  function ticks() {
    let s = '<g data-layer="ticks" fill="none" stroke="#253f49" stroke-linecap="round">' +
      '<path d="' + arc(radii.tick) + '" stroke-width="1.15"/>';
    for (let i = 0; i <= steps; ++i) {
      const major = i % 5 === 0;
      s += '<path data-tick="' + i + '" stroke-width="' + (major ? 2.25 : 1.25) +
        '" d="M' + point(radii.tick, i / steps).join(' ') + 'L' + point(major ? 137 : 144, i / steps).join(' ') + '"/>';
    }
    return s + '</g>';
  }
  const graduations = ticks();

  function scale(face, kind, which, selected) {
    const isOuter = which === 'outer', radius = radii[which];
    const x = isOuter ? 69 : 291, name = isOuter ? '外圈' : '内圈';
    const limit = face[which], active = selected === limit;
    const ink = active ? face.ink : '#516974', fill = active ? face.wash : '#f8fbfa';
    let s = '<g data-scale="' + which + '" data-selected="' + active + '" fill="' + ink + '">';
    // Paint a paper-coloured halo only around the glyphs: a needle crossing the
    // inner numerals never obscures the number or its decimal point.
    s += '<g font-size="' + (active ? 17.5 : 15) + '" font-weight="' + (active ? 750 : 550) +
      '" stroke="' + fill + '" stroke-width="3" stroke-linejoin="round" paint-order="stroke fill">';
    for (let i = 0; i <= steps; i += 5) {
      const [tx, ty] = point(radius, i / steps);
      s += '<text x="' + tx + '" y="' + fmt(Number(ty) + (active ? 6 : 5)) + '">' +
        fmt(limit * i / steps) + '</text>';
    }
    s += '</g><rect x="' + (x - 63) + '" y="142" width="126" height="68" rx="8" fill="' + fill +
      '" stroke="' + (active ? ink : '#d4e1e1') + '" stroke-width="' + (active ? 1.55 : 1) + '"/>' +
      '<text x="' + x + '" y="168" font-size="15" font-weight="' + (active ? 750 : 500) + '">' +
      name + ' 0–' + limit + ' ' + kind + '</text>' +
      '<text x="' + x + '" y="198" font-size="13.5" font-weight="' + (active ? 650 : 450) + '">' +
      '每格 ' + fmt(limit / steps) + ' ' + kind + '</text>';
    return s + '</g>';
  }

  function render(svg, input) {
    if (!svg || typeof svg.setAttribute !== 'function') return;
    const m = input || {}, kind = m.kind === 'V' || m.kind === 'A' ? m.kind : null;
    const face = kind && scales[kind];
    const selected = face && (m.range === face.outer || m.range === face.inner) ? m.range : null;
    const status = face ? classify(m, selected) : 'invalid';
    const range = status==='conflict'?null:selected;
    const message = status === 'overload'
      ? m.reversed || (Number.isFinite(m.value) && m.value < 0)
        ? '超量程且反接，先断开开关'
        : range===face.inner?'超量程，断开后换大量程':range===face.outer?'超量程，先断开并降低被测量':reasons.overload
      : status==='blocked'&&m.trip==='overload'?'另一表超量程，已断电':reasons[status];
    const reading = status === 'reading';
    const needleAngle = reading ? fmt(angle(Math.max(0, Math.min(1, m.value / range)))) : null;
    // Free MeterCore certifies the boundary from the input decimal(s).
    // The angle formatter alone rounds a true under-range value to the
    // same terminal tick, so preserve that distinction without moving it.
    const nearFull = reading && m.fullScale === false && needleAngle === '60';
    const nearFullMessage = '略低于量程上限';
    const cue = nearFull ? '指针图示接近末格，实际' + nearFullMessage + '。'
      : m.fullScale === true && needleAngle === '60' ? '指针正对满量程线。'
      : reading && m.accessibleTicks === true ? accessibleCue(m.value, range) : '';
    const warning = !reading && status !== 'off' && status !== 'unwired' && status !== 'floating';
    const legend = range ? '读' + (range === face.outer ? '外圈' : '内圈') + '，量程 0 至 ' +
      range + ' ' + kind + '，每格 ' + fmt(range / steps) + ' ' + kind : '未选定量程';
    const description = (face ? '直流' + face.name : '仪表') + '。' + legend + '。' +
      (reading ? cue + '请根据指针读数，按“核对读数”查看数值。' : message + '，无有效读数。');
    svg.setAttribute('viewBox', '0 0 360 212');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', description);
    svg.setAttribute('data-status', status);

    const parts = [
      '<title>' + description + '</title>',
      '<g text-anchor="middle" font-family="Arial, Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif" style="font-variant-numeric:tabular-nums">',
      '<rect x="1" y="1" width="358" height="210" rx="12" fill="#f8fbfa" stroke="#d2e2e0"/>'
    ];
    if (face) {
      parts.push('<g fill="' + face.ink + '"><text x="28" y="36" font-size="26" font-weight="700">' + kind +
        '</text><path d="M15 42h26v1.6H15zM15 47h6v1.6h-6zM25 47h6v1.6h-6zM35 47h6v1.6h-6z"/></g>', graduations);
      // Highlight the selected scale behind the pointer. Keep the two keys
      // outside its swept area even at zero and full scale.
      if (range) {
        const radius = range === face.outer ? radii.outer : radii.inner;
        parts.push('<path d="' + arc(radius) + '" fill="none" stroke="' + face.wash + '" stroke-width="25" stroke-linecap="round"/>');
      }
      if (reading) {
        parts.push('<g data-needle="true" transform="rotate(' + needleAngle + ' 180 187)">' +
          '<path d="M177.35 194L178.95 39L180 33L181.05 39L182.65 194Z" fill="#cf421e" stroke="#a72d12" stroke-width=".45"/>' +
          '<path d="M179 177L180 85" stroke="#f9935d" stroke-width=".8"/></g>');
      }
      parts.push(scale(face, kind, 'outer', range), scale(face, kind, 'inner', range));
    }
    if (!reading) {
      parts.push('<text x="180" y="125" fill="' + (warning ? '#963810' : '#395764') +
        '" font-size="14" font-weight="650">' + message + '</text>');
    } else if (nearFull) {
      parts.push('<text x="180" y="125" fill="#395764" font-size="13.5" font-weight="650" data-near-full="true">' +
        nearFullMessage + '</text>');
    }
    parts.push('<g fill="#2a4651"><circle cx="180" cy="187" r="14" fill="#dfe9e8"/>' +
      '<circle cx="180" cy="187" r="10.5"/><circle cx="180" cy="187" r="6" fill="#becfce"/>' +
      '<path d="M177 189L183 185" stroke="#385761" stroke-width="1.6" stroke-linecap="round"/></g></g>');
    svg.innerHTML = parts.join('');
  }

  return Object.freeze({ render });
});
