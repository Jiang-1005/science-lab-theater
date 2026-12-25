(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CondensationCupProof = api;
})(globalThis, function () {
  'use strict';

  const WIDTH = 384, BENCH = 229, SECTION = 305;
  const Y_LIQUID = 131;
  const FONT = 'Noto Sans CJK SC,PingFang SC,Microsoft YaHei,system-ui,sans-serif';
  const TEXT = '#243f3e';
  const MINUS = '\u2212';
  const states = Object.freeze({
    dry: Object.freeze({ label:'杯外未见水珠', tie:'略高于露点 · 未见' }),
    threshold: Object.freeze({ label:'处于露点边界', tie:null }),
    droplets: Object.freeze({ label:'杯外可见水珠', tie:'略低于露点 · 有珠' })
  });
  let sequence = 0;

  function escape(value) {
    return String(value).replace(/[&<>"']/g, c => ({
      '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
    })[c]);
  }
  const finite = n => typeof n === 'number' && Number.isFinite(n);
  const validTemp = n => finite(n) && n >= -1000 && n <= 1000;
  function fmt(n) {
    if (n === null) return '—';
    if (n !== 0 && Math.abs(n) < 0.005) return n < 0 ? '>−0.01' : '<0.01';
    return String(Number(n.toFixed(2))).replace('-', MINUS);
  }
  function readout(q) {
    if (!q || q.ok === false || !validTemp(q.airC) ||
        !finite(q.rhPct) || q.rhPct < 0 || q.rhPct > 100 ||
        !(validTemp(q.dewC) || q.dewC === null) ||
        !Array.isArray(q.cups) || q.cups.length !== 2) return null;
    const byId = Object.create(null);
    for (const c of q.cups) {
      if (!c || (c.id !== 'A' && c.id !== 'B') || byId[c.id] ||
          !validTemp(c.wallC) || typeof c.state !== 'string' || !Object.hasOwn(states, c.state)) return null;
      if (q.dewC === null && c.state !== 'dry') return null;
      byId[c.id] = Object.freeze({ id:c.id, wallC:c.wallC, wallText:fmt(c.wallC),
        state:c.state, label:states[c.state].label, displayTie:q.dewC !== null &&
        c.state !== 'threshold' && fmt(c.wallC) === fmt(q.dewC) });
    }
    return Object.freeze({ airC:q.airC, rhPct:q.rhPct, dewC:q.dewC,
      airText:fmt(q.airC), humidityText:fmt(q.rhPct), dewText:fmt(q.dewC),
      a:byId.A, b:byId.B });
  }

  function defs(p) {
    return `<defs>
  <linearGradient id="${p}-back" x2="0%" y2="100%"><stop stop-color="#fffef7"/><stop offset="1" stop-color="#eef6f0"/></linearGradient>
  <linearGradient id="${p}-glass" x2="100%" y2="14%"><stop stop-color="#b4d5d0"/><stop offset=".23" stop-color="#e2efec"/><stop offset=".61" stop-color="#f8fdf6"/><stop offset="1" stop-color="#a5c8c7"/></linearGradient>
  <linearGradient id="${p}-lid" x2="0%" y2="100%"><stop stop-color="#e1eeea"/><stop offset="1" stop-color="#9fbdb8"/></linearGradient>
  <radialGradient id="${p}-dew" cx="29%" cy="25%" r="76%"><stop stop-color="#fafffa"/><stop offset=".58" stop-color="#d8edf0"/><stop offset="1" stop-color="#7fa7af"/></radialGradient>
  <pattern id="${p}-inside" patternUnits="userSpaceOnUse" width="7" height="7"><rect width="7" height="7" fill="#e1c79c"/><path d="M-1 1l2-2M0 7L7 0M6 8l2-2" stroke="#82694e" opacity=".68" stroke-width=".9"/></pattern>
</defs>`;
  }
  const DROPLET = 'M0-5C3-4 8-.5 8 3.5c0 4.5-3.6 7.7-7.1 6.7C-.4 9.7-1 8.9-1 7.4v-9.6Z';
  function outerX(y) {
    // At any visible drop's y, the straight right wall is 53 − 6 × (y−77)/91.
    return (53 - 6 * (y - 77) / 91).toFixed(3);
  }
  function droplets(p) {
    return `<g data-dew-symbol="outside-wall" aria-hidden="true" stroke="#264a52" stroke-width="1.25" fill="url(#${p}-dew)">
      <path data-dew-drop="outside" d="${DROPLET}" transform="translate(${outerX(99)} 99)"/>
      <path data-dew-drop="outside" d="${DROPLET}" transform="translate(${outerX(115)} 115) scale(.7)"/>
      <path data-dew-drop="outside" d="${DROPLET}" transform="translate(${outerX(142)} 142) scale(.8)"/>
    </g>`;
  }
  function statusMark(c, p) {
    if (c.state === 'droplets') return `<path d="${DROPLET}" transform="scale(.63)" fill="url(#${p}-dew)" stroke="#264a52" stroke-width="1.75"/>`;
    if (c.state === 'threshold') return '<path d="M0-5 5 0 0 5-5 0Z" fill="#fffef6" stroke="#264a52" stroke-width="1.55"/>';
    return '<path d="M-4.7 0H4.7" stroke="#264a52" stroke-width="2" stroke-linecap="round"/>';
  }
  function cup(c, p, x, revealed) {
    const tie = revealed && c.displayTie;
    return `<g transform="translate(${x} 0)" data-cup="${c.id}" data-cup-state="${revealed ? c.state : 'hidden'}" data-wall-c="${c.wallC}">
    <g data-cup-geometry="same-shape" aria-hidden="true">
      <ellipse cx="0" cy="186" rx="51" ry="4.5" fill="#426660" opacity=".19"/>
      <path d="M-53 77h106l-6 91q-1.5 12-15 15h-64q-13.2-3-15-15Z" fill="url(#${p}-glass)" stroke="#4e7375" stroke-width="1.9"/>
      <path d="M-43 ${Y_LIQUID}h86l-2.6 32q-.9 9-10 11h-60q-9-1.3-10-11Z" fill="url(#${p}-inside)"/>
      <path data-liquid-level="fixed" d="M-43 ${Y_LIQUID}h86" stroke="#503a28" stroke-width="1.8"/>
      <path d="M-41 134h82" stroke="#fff6df" stroke-width="1.08" opacity=".86"/>
      <path d="M-48 90l5 75q.4 7.6 7 10m78-83-4 67" fill="none" stroke="#f6fff8" stroke-width="2.3" stroke-linecap="round" opacity=".88"/>
      <path d="M-42 167q3 10 14 11h56q10-.8 14-11" fill="none" stroke="#608987" stroke-width="1.15" opacity=".9"/>
      <path d="M-54 70q3-8 13-8h82q9 0 13 8l3 5H-57Z" fill="url(#${p}-lid)" stroke="#4e7375" stroke-width="1.5"/>
      <rect x="-58" y="73" width="116" height="10" rx="3" fill="url(#${p}-lid)" stroke="#4e7375" stroke-width="1.4"/>
      <path d="M-53 75h106" stroke="#f1fcf5" stroke-width="1.4" stroke-linecap="round"/>
    </g>
    ${revealed && c.state === 'droplets' ? droplets(p) : ''}
    <circle cx="-48" cy="50" r="10.4" fill="#fdfef5" stroke="#496c66" stroke-width="1.3"/>
    <text x="-48" y="55.1" font-size="14.2" font-weight="780">${c.id}</text>
    <text x="10" y="54.55" font-size="13" font-weight="650" data-read="wall">杯壁 ${tie ? '≈' : ''}${escape(c.wallText)} °C</text>
    <g transform="translate(${tie ? -53 : -49} 207)" aria-hidden="true">${revealed ? statusMark(c,p) : ''}</g>
    <text x="${tie ? 7 : 4}" y="211.4" font-size="${tie ? 12.4 : 13.4}" font-weight="720" data-read="state">${revealed ? (tie ? states[c.state].tie : c.label) : '待观察'}</text>
  </g>`;
  }
  function cutaway(c, p) {
    const hasBeads = c.state === 'droplets';
    return `<g data-wall-section="${c.id}" data-section-state="${c.state}" text-anchor="start">
  <rect x="21" y="225" width="342" height="65" rx="10" fill="#fffff8" stroke="#a1b7a9"/>
  <text x="36" y="243" font-size="12" font-weight="730">${c.id} 杯壁剖示</text>
  <path d="M36 268h119v12H36Z" fill="url(#${p}-inside)" stroke="#896f54" stroke-width="1"/>
  <path d="M36 268h119" stroke="#503a28" stroke-width="1.6"/>
  <path data-section-wall="continuous" d="M155 232h17v48h-17Z" fill="url(#${p}-glass)" stroke="#3d6469" stroke-width="1.5"/>
  <path d="M158 234v44m10-44v44" stroke="#fbfff9" stroke-width="1.2"/>
  <text x="67" y="262" font-size="12.5" font-weight="720">杯内液体</text>
  <text x="220" y="251" font-size="12.5" font-weight="720">杯外空气</text>
  ${hasBeads ? `<path data-section-dew="outside" d="${DROPLET}" transform="translate(173 251) scale(1.18)" fill="url(#${p}-dew)" stroke="#264a52" stroke-width="1.2"/>
      <path data-vapor-label-pointer="to-outer-side" d="M199 257H185l3.6-3.2m-3.6 3.2 3.6 3.2" fill="none" stroke="#315d64" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="208" y="274" font-size="12.25" font-weight="680">空气中的水汽凝在外侧</text>`
    : `<text x="208" y="274" font-size="12.25" font-weight="680">${c.label}</text>`}
</g>`;
  }
  const preferSection = r => r.b.state === 'droplets' || r.a.state !== 'droplets' ? r.b : r.a;
  function defaultSectionCup(q) {
    const r = readout(q);
    return r && preferSection(r).id;
  }

  function render(q, options) {
    const r = readout(q);
    const p = 'cold-cup-proof-' + (++sequence);
    if (!r) return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="65" viewBox="0 0 ${WIDTH} 65" role="img" aria-label="暂无有效的杯壁状态" data-condensation-proof="invalid" style="display:block;width:100%;height:auto"><text x="192" y="38" text-anchor="middle" fill="${TEXT}" font-family="${FONT}" font-size="14">暂无有效观察</text></svg>`;
    const revealed = !(options && options.revealed === false);
    const section = revealed && options && options.showSection === true;
    const selected = section && (options.sectionCup === 'A' ? r.a :
      options.sectionCup === 'B' ? r.b : preferSection(r));
    const h = section ? SECTION : BENCH;
    const dew = r.dewC === null ? r.dewText : r.dewText + ' °C';
    const roundNote = revealed && [r.a, r.b].some(c => c.displayTie)
      ? '温度显示已取舍，具体状态按未取舍的模型判断。' : '';
    const base = `模型示意。同型带盖杯，杯内液面一致。空气 ${r.airText} °C，相对湿度 ${r.humidityText}%。A 杯壁 ${r.a.wallText} °C，B 杯壁 ${r.b.wallText} °C。`;
    const desc = base + (revealed
      ? `露点 ${dew}。A ${r.a.label}；B ${r.b.label}。${roundNote}从干壁开始的模型观察；水珠符号不能数作数量或速率。${selected ? selected.id+' 杯的剖示显示完整杯壁把杯内与杯外空气隔开。' : ''}`
      : '杯外情况与露点待观察。');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${h}" viewBox="0 0 ${WIDTH} ${h}" role="img" aria-labelledby="${p}-title ${p}-desc" data-condensation-proof="ok" data-air-c="${r.airC}" data-rh-pct="${r.rhPct}" ${revealed ? `data-dew-c="${r.dewC === null ? '' : r.dewC}" ` : ''}data-revealed="${revealed}" style="display:block;width:100%;height:auto">
<title id="${p}-title">同一空气中的两只带盖杯</title>
<desc id="${p}-desc">${escape(desc)}</desc>
${defs(p)}
<rect x="4" y="4" width="376" height="${h-8}" rx="14" fill="url(#${p}-back)" stroke="#a2b8aa" stroke-width="1.15"/>
<g font-family="${FONT}" fill="${TEXT}" text-anchor="middle">
  <g font-size="12.4" font-weight="690" aria-hidden="true">
    <text x="79" y="26" data-read="air">空气 ${escape(r.airText)} °C</text>
    <text x="191" y="26" data-read="humidity">湿度 ${escape(r.humidityText)}%</text>
    <text x="307" y="26" data-read="dew">${revealed ? '露点 '+escape(dew) : '露点待观察'}</text>
    <path d="M134 16v13m114-13v13" stroke="#9bb4a7" stroke-width="1.05"/>
  </g>
  <path d="M44 174h291l16 17H28Z" fill="#dce8df" stroke="#a5bab0" stroke-width="1.15"/>
  <path d="M28 191h323v3.5H28Z" fill="#abc3b7" stroke="#93aea2"/>
  ${cup(r.a, p, 103, revealed)}
  ${cup(r.b, p, 268, revealed)}
  <path d="M156 ${Y_LIQUID}h62" fill="none" stroke="#576f64" stroke-width="1.25" stroke-dasharray="4 4"/>
  <text x="186" y="124" font-size="11.8" font-weight="720">同液位</text>
  ${selected ? cutaway(selected,p) : ''}
</g>
</svg>`;
  }

  return Object.freeze({ render, readout, defaultSectionCup });
});
