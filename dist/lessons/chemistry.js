(() => {
  'use strict';

  // The two views are projections of the same real beaker, not separate simulations.
  // Make every SVG paint server and clipping path local to its own snapshot.
  function beaker(doc, key) {
    const source = doc.querySelector('#beaker');
    if (!source) throw Error('还没有可复制的烧杯画面，请复位实验后重试。');
    const svg = source.cloneNode(true);
    // An isolated fallback may be hidden in the free lab, but a classroom snapshot is visible.
    svg.removeAttribute('hidden');
    const prefix = 'lesson-' + key + '-';
    for (const el of [svg, ...svg.querySelectorAll('[id]')]) el.id = prefix + el.id;
    for (const el of svg.querySelectorAll('[fill],[stroke],[clip-path]')) {
      for (const attr of ['fill', 'stroke', 'clip-path']) {
        const value = el.getAttribute(attr);
        if (value?.startsWith('url(#')) el.setAttribute(attr, value.replace('url(#', 'url(#' + prefix));
      }
    }
    return svg;
  }

  const atStart = c => c.text('#volume') === '160 mL'
    && c.text('#concentration') === '50.00 mmol/L'
    && Number(c.doc().querySelector('#lab-waterV-num').value) === 0;

  function read(c) {
    const delta = c.text('#snap b').match(/ΔpH\s*([+−-]\d+\.\d{4})/);
    if (!delta) throw Error('没有锁定 pH 起点，请复位后再试。');
    return {pH: c.text('#ph'), amount: c.text('#concentration'), part: c.text('#salt-frac'),
      volume: c.text('#volume'), delta: delta[1]};
  }

  function draw(c, key, start, now, water) {
    const doc = c.doc(), card = doc.querySelector('[data-glass="' + key + '"]');
    const put = (target, text) => { card.querySelector(target).textContent = text; };
    put('.water', water ? '＋' + water + ' mL 水' : '起点');
    put('.ph-pair', water ? start.pH + ' → ' + now.pH : start.pH);
    put('.reading', water ? now.delta : '待稀释');
    put('.ct', now.amount);
    put('.part', water ? start.part + ' → ' + now.part : start.part);
    put('.vol', now.volume);
    card.dataset.wet = String(!!water);
    card.querySelector('.liquid').replaceChildren(beaker(doc, key));
    // Both scales are 0 to +0.10; don't exaggerate the nearly invisible buffer change.
    card.querySelector('.track i').style.width = (Number(now.delta) / 0.10 * 100) + '%';
  }

  async function select(c, key) {
    const button = '[data-preset="' + key + '"]';
    await c.tap(button);
    await c.until(() => c.doc().querySelector(button).getAttribute('aria-pressed') === 'true' && atStart(c), 2500);
    await c.tap('#save-snap');
    const start = read(c);
    if (Number(start.delta) !== 0) throw Error('起点没有归零。');
    draw(c, key, start, start, 0);
    return start;
  }

  async function prepare(c) {
    const doc = c.doc();
    await c.until(() => doc.querySelector('#lab-waterV-num') && c.text('#ph') !== '—', 5000);
    await c.tap('#reset');
    let board = doc.querySelector('#chem-pair');
    if (!board) {
      board = doc.createElement('section');
      board.id = 'chem-pair';
      board.setAttribute('aria-label', '两杯等体积、等乙酸系总浓度的虚拟稀释对照');
      board.innerHTML = '<div class="cx-title">起点均为 160 mL · 乙酸系总浓度 50.00 mmol/L</div>' +
        [['weak', 'A　仅乙酸'], ['buffer', 'B　等量缓冲液']].map(([key, label]) =>
          '<article data-glass="' + key + '"><header><h2>' + label + '</h2><span class="water"></span></header>' +
          '<div class="meter">pH <b class="ph-pair"></b></div><div class="liquid"></div>' +
          '<dl><div><dt>体积</dt><dd class="vol"></dd></div><div><dt>总浓度</dt><dd class="ct"></dd></div>' +
          '<div><dt>乙酸根占比</dt><dd class="part"></dd></div></dl>' +
          '<div class="delta">ΔpH <output class="reading"></output></div>' +
          '<div class="track" aria-hidden="true"><i></i></div></article>').join('') +
        '<div class="cx-note">两条刻度相同：0 至 +0.10　·　ΔpH 先求差，再取四位小数</div>';
      doc.querySelector('main').append(board);
    }
    await select(c, 'buffer');
    await select(c, 'weak');
  }

  const waterField = '#lab-waterV-num';
  const applyField = '#ph-apply';
  const waterCommitted = (c, water) =>
    c.text('#volume') === (160 + water) + ' mL'
    && Number(c.doc().querySelector(waterField)?.value) === water;

  async function commitWater(c, water) {
    await c.number(waterField, water);
    // Old benches commit on change; the transactional bench requires an explicit successful apply.
    // Only the new control's presence opts in. A staged input alone is not an experiment result.
    if (c.doc().querySelector(applyField) && !waterCommitted(c, water)) {
      await c.until(() => {
        const apply = c.doc().querySelector(applyField);
        return waterCommitted(c, water) || (apply && !apply.disabled);
      }, 1500);
      if (!waterCommitted(c, water)) await c.tap(applyField);
    }
    await c.until(() => waterCommitted(c, water), 3500);
  }

  async function dilute(c, key) {
    const doc = c.doc();
    if (key === 'weak' || !doc.querySelector('#chem-pair')) await prepare(c);
    const start = await select(c, key);
    const card = doc.querySelector('[data-glass="' + key + '"]');
    const skipMotion = doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let end;
    for (const water of skipMotion ? [80] : [20, 40, 60, 80]) {
      await commitWater(c, water);
      end = read(c);
      draw(c, key, start, end, water);
      if (water !== 80) await c.wait(420);
    }
    const expected = key === 'weak' ? '+0.0890' : '+0.0003';
    if (end.delta !== expected || end.amount !== '33.33 mmol/L') {
      throw Error('本次稀释与标准对照不符，先复位核对两杯起点。');
    }
    if (key === 'buffer') {
      if (doc.querySelector('#example').hidden) await c.tap('#show-example');
      const comparison = doc.querySelectorAll('#example .demo-row b');
      const first = doc.querySelector('[data-glass="weak"] .reading').textContent;
      if (first !== '+0.0890' || !comparison[0]?.textContent.includes(first)
          || !comparison[1]?.textContent.includes(end.delta) || !card.isConnected) {
        throw Error('两杯记录不完整，请先重做 A 杯，再做 B 杯。');
      }
    }
    return '总浓度 ' + parseFloat(start.amount).toFixed(2) + ' → ' + end.amount +
      '，乙酸根占比 ' + start.part + ' → ' + end.part + '，ΔpH ' + end.delta + '。' +
      (key === 'weak' ? '再看 B 杯，别只比最终 pH。' : '两次都显示 ' + end.pH + '，差值却不是零。');
  }

  window.LessonData = {
    id: 'chemistry', title: '同样稀释，谁的 pH 变得更多？', subject: '化学 · 酸碱平衡',
    duration: '3 分钟', lab: '../chemistry/index.html', prepare,
    goal: '同加 80 mL 水，比两杯各自的 ΔpH',
    hook: '只看最后的 pH，能知道哪杯变化更大吗？先给两杯各记一个起点。',
    prediction: {
      q: '两杯起初都是 160 mL，乙酸系总浓度相同。A 只有乙酸，B 含等物质的量的乙酸和乙酸钠。分别模拟加水 80 mL，哪杯的 pH 升得更多？',
      options: ['A 杯升得更多', '两杯升得一样多', 'B 杯升得更多'], correct: 0,
      why: 'A 杯的乙酸根与乙酸之比相对变化更大。B 杯两者一起变稀，比值仍接近 1，所以 pH 只略微上升。'
    },
    steps: [
      {label: '稀释 A 杯', prompt: '看液面升高。总浓度和乙酸根占比同向变化吗？', run: c => dilute(c, 'weak')},
      {label: '稀释 B 杯', prompt: '水量相同。若面板读数没变，能断定 ΔpH 为零吗？', run: c => dilute(c, 'buffer')}
    ],
    debrief: '两杯总浓度都降了三分之一。区别在于乙酸根与乙酸的比例：A 杯变得明显，B 杯仍接近一比一。pH 对这个比值敏感。B 杯的变化很小，两位小数的显示屏看不出来。',
    transfer: {
      q: '两份等体积的缓冲液，乙酸根与乙酸之比都接近 1。甲的总浓度是乙的 10 倍。面对同样微小的酸性扰动，哪份的 pH 更容易变？',
      options: ['甲，总浓度高的那份', '乙，稀释更多的那份', '一样，起始 pH 接近'], correct: 1,
      why: '等体积下，乙杯里可接受质子的乙酸根更少。同样的扰动会让它的比例变化更大。起始 pH 接近，不代表缓冲能力相同。这是推论，前面的两杯只模拟了稀释。'
    },
    boundary: '25 °C 理想稀溶液模型，pKₐ 取 4.76。占比的分母只含乙酸和乙酸根。颜色和粒子仅示意，四位小数来自计算，并非电极实测精度。仅作虚拟演示，不作配液指导。',
    focusCSS: `
      main{margin:0;width:100%;padding:0} main>:not(#chem-pair){display:none!important}
      #chem-pair{min-height:100dvh;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto 1fr auto;gap:clamp(5px,1.35vw,16px);padding:clamp(6px,1.45vw,18px);font-size:clamp(13px,1.95vw,21px);line-height:1.35}
      .cx-title,.cx-note{grid-column:1/-1;text-align:center;color:#c7e2ee;text-wrap:balance}
      .cx-note{font-size:.87em;color:#accbd9}
      [data-glass]{--accent:#ffc38d;display:flex;flex-direction:column;min-width:0;padding:clamp(9px,2vw,23px);border:1px solid #3d5668;border-radius:14px;background:radial-gradient(ellipse at center,#193648,#102330 73%)}
      [data-glass="buffer"]{--accent:#8af2db}
      [data-glass] header,.delta,[data-glass] dl>div{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:2px 6px}
      [data-glass] h2{font-size:1.1em;color:var(--accent)}.water{font-size:.85em;color:#b7d8f3}
      .meter,.delta{font:700 1em/1.2 var(--mono);color:#b0cfe4}
      .meter{margin-top:.6em;text-align:center}
      .ph-pair,.reading{font-size:1.6em;letter-spacing:-.045em;color:#f5fbff}
      .liquid{flex:1;min-height:102px;position:relative}
      .liquid svg{position:absolute;inset:0;height:100%;max-height:none;width:100%}
      [data-glass] dl{margin:0 0 .5em;font-variant-numeric:tabular-nums;font-size:.9em;color:#bad3df}
      [data-glass] dl>div{padding:.22em 0;border-bottom:1px solid #385567}
      [data-glass] dd{margin:0 0 0 auto;color:white;font-weight:650}
      .reading{color:var(--accent)}[data-wet="false"] .reading{font:600 1em/1.92 system-ui;color:#aec8d5}
      .track{height:.57em;border-radius:.23em;background:repeating-linear-gradient(90deg,#3e5b70 0 1px,#263f51 1px 10%);overflow:hidden;margin-top:.35em}
      .track i{display:block;height:100%;background:var(--accent);border-radius:inherit}
      @media(prefers-reduced-motion:no-preference){.track i{transition:width .24s ease-out}[data-wet="true"] .liquid [id$="-physicalDrop"]{animation:cx-drop .36s ease-in}}
      @keyframes cx-drop{0%{opacity:0}15%{opacity:1}100%{opacity:0;transform:translateY(118px)}}
      @media(max-width:520px){#chem-pair{font-size:13px;padding:5px;gap:5px}.cx-title{font-size:12px}.cx-note{font-size:11px}[data-glass]{padding:8px 6px;border-radius:8px}[data-glass] header{flex-direction:column}.meter{margin-top:.3em}.ph-pair{font-size:clamp(13px,4.2vw,19px)}.reading{font-size:1.36em}[data-glass] dl{font-size:11px}[data-glass] dl>div{gap:0 3px}.liquid{min-height:88px}}
    `
  };
})();
