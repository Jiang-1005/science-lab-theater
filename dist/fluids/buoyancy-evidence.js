/* 正侧测量。主图横纵同尺度，标尺最小分度 0.5 cm；右侧读数窗单独放大。
 * 展示的是同一帧 BuoyancyCore 计算值，不根据图中像素或取整后的读数重新求力。 */
(function attach(root, make) {
  const diagram = make();
  if (typeof module === 'object' && module.exports) module.exports = diagram;
  if (typeof define === 'function' && define.amd) define([], () => diagram);
  if (root) root.BuoyancyEvidence = diagram;
})(typeof globalThis === 'object' ? globalThis : this, function make() {
  'use strict';
  const H = 294, unitN = 66;
  const round = n => Number(n.toFixed(5));
  const distance = n => n.toFixed(2);
  const newtons = n => n.toFixed(3);
  const ink = '#193e4c', muted = '#496775', blue = '#055caa', green = '#046d55', copper = '#ac420e';
  const states = ['air', 'partial', 'submerged'];
  const views = new WeakMap();
  let serial = 0;
  function widthFor({clientWidth:w, clientHeight:h}) {
    return w > 0 && h > 0 ? Math.max(370, Math.min(500, Math.round(w / h * H))) : 460;
  }

  // Use the *rendered* viewBox, including letterboxing. Never clamp here:
  // the parent subtracts two readings to retain the initial grab offset.
  function liftAt(svg, clientY) {
    const view = views.get(svg);
    if (!view || !Number.isFinite(clientY)) return null;
    const rect = svg.getBoundingClientRect?.();
    if (!rect || !Number.isFinite(rect.top)) return null;
    const scale = Math.min(rect.width / view.width, rect.height / H);
    if (!Number.isFinite(scale) || scale <= 0) return null;
    const ordinate = (clientY - rect.top - (rect.height - scale * H) / 2) / scale;
    return (view.floor - ordinate) / view.cm - 2;
  }

  function valid(q) {
    if (!q || !states.includes(q.mode)) return false;
    const between = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
    return between(q.bottom, 3, 12) && between(q.immersed, 0, 4) &&
      between(q.waterline, 8, 8.6) && between(q.volume, 0, 80) &&
      between(q.mass, 160, 240) && between(q.density, 1000, 1120) &&
      between(q.weight, 0, 2.36) && between(q.tension, 0, q.weight) &&
      between(q.buoyancy, 0, .88);
  }

  function render(svg, q, options) {
    if (!svg || typeof svg.setAttribute !== 'function') return;
    const W = widthFor(svg), reveal = !!options && options.showForces === true,roundShape=options?.shape==='round',shape=roundShape?'round':'rectangular';
    // Leave room for the station's drag hint on views that are both narrow
    // and short. Keep the 16 cm mark in place by using a smaller, equal scale
    // on both axes, not by compressing only the tank or changing its depth.
    const short = W <= 400 && svg.clientHeight <= 280;
    const floor = short ? 248 : 269, cm = short ? 12.7 : 14;
    const yAt = h => floor - h * cm;
    const ok = valid(q);
    const attrs = {
      viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'xMidYMid meet', role: 'img',
      'data-y-floor': floor, 'data-cm-scale': cm, 'data-state': ok ? q.mode : 'invalid',
      'data-forces': ok && reveal,'data-shape':ok?shape:'invalid'
    };
    for (const [name, value] of Object.entries(attrs)) svg.setAttribute(name, String(value));
    if (!ok) {
      views.delete(svg);
      svg.setAttribute('aria-label', '测量数据暂不可用');
      svg.innerHTML = '<text x="50%" y="50%" text-anchor="middle" fill="' + ink + '">测量数据暂不可用</text>';
      return;
    }
    const prefix = views.get(svg)?.prefix || 'bmeasure-' + (++serial) + '-';
    views.set(svg, {prefix, width:W, floor, cm});
    const shift = Math.round((W - 370) * .23);
    const left = shift + 47, right = left + 12 * cm, center = (left + right) / 2;
    const wallTop = yAt(12), axis = left - 16;
    // Same 96-facet equal-area cylinder as the original 3D donor. This is
    // its side projection, not a wider rectangular volume.
    const blockWidth = (roundShape?2*Math.sqrt(40/(96*Math.sin(2*Math.PI/96))):4) * cm, blockHeight = 4 * cm, bx = center - blockWidth / 2;
    const by = yAt(q.bottom + 4), base = yAt(q.bottom), surface = yAt(q.waterline);
    const wetTop = yAt(q.bottom + q.immersed), start = yAt(8);
    const inset = right + 15, end = W - 6 - shift, mid = (inset + end) / 2;
    const small = end - inset < 163;
    const wet = q.immersed > 0, denser = q.density > 1000;
    const liquidName = denser ? '较密液体' : '水';
    const density = (q.density / 1000).toFixed(2);
    const rise = q.waterline - 8;
    // The exact half preset (113/18 cm) differs from the 6.28 slider stop.
    const bottomLabel = q.bottom.toFixed(Math.abs(q.bottom - 113/18) < 1e-7 ? 3 : 2);
    const description = (roundShape?'等体积圆柱正侧投影。':'正侧测量。')+'测力计读数 ' + newtons(q.tension) + ' 牛。' +
      '物块底面距槽底 ' + bottomLabel + ' 厘米，浸入 ' + distance(q.immersed) +
      ' 厘米。' + liquidName + '密度为 ' + density + ' 克每立方厘米。' +
      '液面距槽底 ' + distance(q.waterline) + ' 厘米，排液体积 ' + distance(q.volume) + ' 立方厘米。' +
      (reveal ? '拉力向上，重力向下 ' + newtons(q.weight) + ' 牛。' +
        (wet ? '浮力向上 ' + (q.buoyancy < .0005 ? '小于 0.001' : newtons(q.buoyancy)) + ' 牛。' : '不计空气浮力。') : '') +
      '拖动物块升降，或用物块底面距槽底滑块调节。';
    svg.setAttribute('aria-label', description);
    const out = [];
    const add = s => out.push(s);
    const fill = id => 'url(#' + prefix + id + ')';
    const gradient = (id, vertical, colors) => {
      add('<linearGradient id="' + prefix + id + '" x2="' + (vertical ? 0 : 1) + '" y2="' + (vertical ? 1 : 0) + '">');
      colors.forEach((c,i) => add('<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>'));
      add('</linearGradient>');
    };
    const line = (x, y, x2, y2, color, size = 1, extra = '') =>
      add('<line x1="' + x + '" y1="' + round(y) + '" x2="' + x2 + '" y2="' + round(y2) +
        '" stroke="' + color + '" stroke-width="' + size + '" ' + extra + '/>');
    const rect = (x, y, w, h, radius, color, extra = '') =>
      add('<rect x="' + x + '" y="' + round(y) + '" width="' + w + '" height="' + round(h) +
        '" rx="' + radius + '" fill="' + color + '" ' + extra + '/>');
    const text = (x, y, message, color = ink, size = 14, weight = 600, anchor = 'middle') =>
      add('<text x="' + x + '" y="' + round(y) + '" text-anchor="' + anchor + '" fill="' + color +
        '" font-size="' + size + '" font-weight="' + weight + '">' + message + '</text>');
    const dot = (x, y, r, color) => add('<circle cx="' + x + '" cy="' + round(y) + '" r="' + r + '" fill="' + color + '"/>');
    const dash = 'stroke-dasharray="3 3"';
    add('<title>' + description + '</title><defs>');
    gradient('liquid', true, denser ? ['#b5f4e5','#62d7cf','#47b8bf'] : ['#bdeeff','#77d8fc','#62baf0']);
    gradient('alloy', false, ['#fea340','#ffd57e','#ffb442','#e06b1c']);
    gradient('grip', true, ['#904413','#be5d15','#a94e0d']);
    gradient('glass', false, ['#eefbff','#fbfeff','#edf8fa']);
    gradient('rim', true, ['#b7d2da','#ecf8f9','#97b9c5']);
    add('</defs><g font-family="Arial, Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif" ' +
        'style="font-variant-numeric:tabular-nums;user-select:none" stroke-linejoin="round" stroke-linecap="round" pointer-events="none" aria-hidden="true">');

    // The inner edges, not the decorative glass rim, correspond to 0 and 12 cm.
    rect(left, wallTop, 12 * cm, floor - wallTop, 0, fill('glass'));
    rect(left, surface, 12 * cm, floor - surface, 0, fill('liquid'), 'data-role="liquid"');
    for (let h = 2; h <= 10; h += 2)
      line(left, yAt(h), right, yAt(h), '#659cae', .7, 'stroke-opacity=".27"');
    rect(left - 3, floor + 2, 12 * cm + 6, 5, 2, fill('rim'), 'stroke="#84aab8"');
    for (const x of [left, right]) {
      const sign = x === left ? -1 : 1;
      line(x + sign * 2, wallTop, x + sign * 2, floor + 2, '#80a9b9', 5);
      line(x + sign * 2, wallTop, x + sign * 2, floor, '#e8fbff', 2.5);
      line(x - sign * 2, wallTop, x + sign * 6, wallTop, '#6794a7', 3);
      line(x - sign * 2, wallTop - 1, x + sign * 6, wallTop - 1, '#f8ffff', 1);
      line(x - sign * 6, wallTop + 7, x - sign * 6, floor - 5, '#fff', 3, 'stroke-opacity=".66"');
    }
    line(left, floor, right, floor, '#5a91a2', 1.5);
    text(axis - 4, 24, 'cm', muted, 14, 700);
    line(axis, yAt(16), axis, floor, '#567789', 1.2);
    for (let step = 0; step <= 32; step++) {
      const h = step / 2, py = yAt(h), major = step % 4 === 0;
      line(axis, py, axis + (major ? 9 : step % 2 ? 3 : 6), py,
           major ? '#2f586a' : '#6d8995', major ? 1.6 : 1, 'data-tick-cm="' + h + '"');
      if (major) text(axis - 6, py + 4.5, h, muted, 13, 600, 'end');
    }

    // Suspender and eyelet. Even at 12 cm, the hook stays below the display.
    line(center, 34, center, by - 7, '#315261', 1.9);
    add('<circle cx="' + center + '" cy="' + round(by - 3) + '" r="4" fill="none" stroke="#446775" stroke-width="2.1"/>');
    rect(center - 79, 5, 158, 30, 7, '#154c4d', 'stroke="#0d3837"');
    text(center - 48, 25, '测力计', '#dcfffa', 14, 650);
    rect(center - 17, 8, 92, 24, 4, '#d8ffed');
    text(center + 29, 26.5, newtons(q.tension) + ' N', '#0d524d', 19, 750);

    // Fixed unperturbed reference behind the solid. Never draw a liquid line
    // through the block: the solid replaces that part of the water column.
    if (wet) line(left, start, right, start, '#36769c', 1.2, dash + ' data-role="initial-level"');
    rect(bx, by, blockWidth, blockHeight, 2.5, fill('alloy'), 'data-role="block" stroke="#a94c0f" stroke-width="1.4"');
    rect(bx + 3, by + 3, blockWidth - 6, blockHeight - 6, 1, 'none', 'stroke="#fff2be" stroke-width="1.5"');
    // Six tactile studs mark the grip without introducing a fourth vector.
    rect(center - 13, by + 11, 26, 35, 7, '#ffe4a3');
    rect(center - 13, by + 10, 26, 35, 7, fill('grip'), 'stroke="#b0500e" stroke-width=".8"');
    for (const x of [center - 4.5, center + 4.5]) for (const dy of [18.5,27.5,36.5]) {
      dot(x, by + dy + .9, 2.7, '#78350c');
      dot(x, by + dy, 2.5, '#ffedb4');
    }
    if (wet) {
      rect(bx, wetTop, blockWidth, q.immersed * cm, 0, '#167eae', 'data-role="wet-block" opacity=".27"');
      if (q.immersed < 4) line(bx + 1, wetTop, bx + blockWidth - 1, wetTop, '#f6ffff', 1.2);
    }
    const crosses = by < surface && base > surface;
    const surfaceInk = denser ? '#00756f' : '#067fac';
    line(left, surface, crosses ? bx : right, surface, surfaceInk, 2.2, 'data-role="waterline"');
    if (crosses) line(bx + blockWidth, surface, right, surface, surfaceInk, 2.2);
    if (Math.abs(base - surface) > 1.5)
      line(axis + 1, base, bx - 2, base, '#9e541d', 1.3, dash);
    dot(axis, base, 3, copper);
    const bracket = bx + blockWidth + 15;
    if (wet) {
      line(bracket, wetTop, bracket, base, blue, 2.3, 'data-role="wet-height"');
      for (const level of [wetTop,base]) line(bracket - 4, level, bracket + 4, level, blue, 1.8);
    }
    rect(inset, 8, end - inset, 229, 11, '#fbfeff', 'stroke="#c1dbe1" stroke-width="1.2"');
    if (!reveal) {
      // The separate enlargement has its own graduations. The bottom of this
      // window is the initial level, NOT the bottom of the tank.
      text(mid, 30, '液面变化放大', ink, small ? 15 : 16, 700);
      const low = 151, zoom = 160, now = low - rise * zoom;
      const gaugeL = inset + 45, gaugeR = end - (small ? 54 : 65);
      rect(gaugeL, low - 96, gaugeR - gaugeL, 96, 0, '#e6f3f7');
      if (wet) rect(gaugeL, now, gaugeR - gaugeL, low - now, 0, fill('liquid'));
      for (let i = 0; i <= 6; i++) {
        const py = low - zoom * i / 10;
        const major = i % 2 === 0;
        line(gaugeL, py, gaugeL + (major ? 10 : 5), py, muted, major ? 1.3 : .95);
        if (major) text(gaugeL - 6, py + 4.4, distance(8 + i / 10), muted, 13.5, 550, 'end');
      }
      if (wet) line(gaugeL, low, gaugeR, low, '#36769c', 1.3, dash);
      line(gaugeL, now, gaugeR + 1, now, surfaceInk, 2.5, 'data-role="magnified-level"');
      dot(gaugeR, now, 2.9, surfaceInk);
      text(end - 8, now + 5.8, distance(q.waterline), blue, small ? 16 : 18, 750, 'end');
      text(mid, 180, '初始 8.00 cm', muted, 13.5);
      line(inset + 12, 192, end - 12, 192, '#d8e8ed');
      text(mid, 219, '浸入 ' + distance(q.immersed) + ' cm', blue, small ? 15 : 17, 700);
    } else {
      // Head-to-tail sum at left, the opposite weight at right. All three
      // share an invariant scale. These are vectors, not points of application.
      text(mid, 30, '受力对照 / N', ink, small ? 15 : 16, 700);
      const origin = 213, joint = origin - unitN * q.tension, top = origin - unitN * q.weight;
      const colL = mid - 10, colR = mid + 10;
      function arrow(x, from, to, color, name) {
        if (to === from) return;
        const sign = Math.sign(to - from), length = Math.abs(to - from);
        const head = Math.min(10, length * .67), w = Math.min(6, head * .66);
        const neck = to - sign * head, shaft = Math.min(2.15, w * .48);
        const pts = [[x,to],[x+w,neck],[x+shaft,neck],[x+shaft,from],[x-shaft,from],[x-shaft,neck],[x-w,neck]];
        add('<path data-force="' + name + '" data-from="' + round(from) + '" data-to="' + round(to) +
          '" fill="' + color + '" d="M' + pts.map(([a,b]) => round(a) + ' ' + round(b)).join('L') + 'Z"/>');
      }
      for (const y of [top,origin]) line(colL - 6, y, colR + 6, y, '#809fa9', 1.4, dash);
      arrow(colL, origin, joint, green, 'tension');
      if (wet && q.buoyancy > 0) arrow(colL, joint, joint - unitN * q.buoyancy, blue, 'buoyancy');
      arrow(colR, top, origin, copper, 'weight');
      const leftX = (inset + colL - 6) / 2, rightX = (end + colR + 6) / 2;
      function label(x, y, key, value, color) {
        text(x, y - 3, key, color, 13.5, 650);
        text(x, y + 14, value > 0 && value < .0005 ? '＜0.001' : newtons(value), color, small ? 15 : 17, 750);
      }
      label(leftX, (origin + joint) / 2, '拉力 T', q.tension, green);
      if (wet) label(leftX, (top + joint) / 2, '浮力 ↑', q.buoyancy, blue);
      label(rightX, (origin + top) / 2, '重力 G', q.weight, copper);
    }
    text(mid, 253, liquidName + ' · ' + density + ' g/cm³', muted, small ? 12.5 : 13.5, 650);
    add('</g>');
    // Stable delegated hit target; retain at least the full visible block.
    rect(bx - 3.6, by - 3.6, blockWidth + 7.2, blockHeight + 7.2, 3, 'none',
      'data-lift="block" pointer-events="all" cursor="ns-resize"');
    svg.innerHTML = out.join('');
  }

  return Object.freeze({render, liftAt});
});
