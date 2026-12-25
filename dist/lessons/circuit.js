(() => {
  'use strict';

  const parallel = 'button[data-preset="parallel"]';
  const value = (c, selector) => c.doc().querySelector(selector)?.textContent.trim() ?? '';
  const label = id => '#schematic [data-part="' + id + '"] .part-label:not(.detail):not(.polar)';
  const amps = id => '#schematic [data-part="' + id + '"] .part-label.detail';
  const voltage = id => '#schematic [data-node="' + id + '"] .node-voltage';
  const sourceV = '#gauges .tile:nth-child(1) strong';
  const sourceI = '#gauges .tile:nth-child(2) strong';

  // Each action also works when re-entered after another step or a fresh load.
  async function baseline(c) {
    await c.until(() => !!c.doc().querySelector(parallel), 4000);
    await c.tap(parallel);
    await c.until(() => c.doc().querySelector('#selected')?.value === 'S1' &&
      c.doc().querySelector('#switch')?.getAttribute('aria-pressed') === 'true' &&
      value(c, sourceI) === '3 A', 2500);
  }

  function select(c, id) {
    const d = c.doc();
    const input = d.querySelector('#selected');
    input.value = id;
    input.dispatchEvent(new d.defaultView.Event('change', {bubbles:true}));
  }

  // Read the displayed branch magnitudes and source output, not the signed
  // passive-convention battery current in the full editor's data table.
  async function observe(c, closed, resistance, right, total) {
    await c.until(() =>
      c.doc().querySelector('#switch')?.getAttribute('aria-pressed') === String(closed) &&
      value(c, sourceV) === '6 V' &&
      value(c, voltage('C')) === '6 V' && value(c, voltage('F')) === '0 V' &&
      value(c, label('R1')) === 'R1 · 6 Ω' &&
      value(c, label('R2')) === 'R2 · ' + resistance + ' Ω' &&
      value(c, amps('R1')) === '1 A' && value(c, amps('R2')) === right + ' A' &&
      value(c, amps('E1')) === total + ' A' && value(c, sourceI) === total + ' A', 2500);

    const leftA = value(c, amps('R1')), rightA = value(c, amps('R2')), sumA = value(c, sourceI);
    // Compact projection caption uses only the three readouts from this solve.
    const d = c.doc(), hint = d.querySelector('#hint');
    if (hint) {
      const term = (name, current, side) => {
        const t = d.createElement('span'), n = d.createElement('b');
        t.className = 'circuit-term ' + side;
        n.textContent = current;
        t.append(name + ' ', n);
        return t;
      };
      hint.replaceChildren(term('左路 R1', leftA, 'left'), '＋', term('右路 R2', rightA, 'right'),
        '＝', term('干路', sumA, 'sum'));
    }
    return {leftA, rightA, sumA};
  }

  window.LessonData = {
    id: 'circuit',
    title: '断右路，左路会不会变？',
    subject: '物理 · 并联电路',
    duration: '3 分钟',
    lab: '../circuits/index.html',
    goal: '用两条支路的读数解释干路电流为什么会变。',
    hook: '有人说，右路一断，原来的电流都会挤到左路。你同意吗？',
    prediction: {
      q: '两条支路并联在 6 V 理想电源上。左路 R1 是 6 Ω，右路 R2 是 3 Ω。只断开右路，左路电流会怎样？',
      options: ['降到 0 A，两路都停', '保持 1 A', '升到 3 A，全部走左路'],
      correct: 1,
      why: '左路两端仍是 6 V，电阻还是 6 Ω。按 I = U ÷ R，左路仍是 1 A。'
    },
    async prepare(c) {
      await baseline(c);
      await observe(c, true, 3, 2, 3);
    },
    steps: [
      {
        label: '两路都通',
        prompt: '三位同学分别报出 R1、R2 和电源电流。哪两个数加起来等于第三个？',
        async run(c) {
          await baseline(c);
          const {leftA, rightA, sumA} = await observe(c, true, 3, 2, 3);
          return '左路 ' + leftA + ' ＋ 右路 ' + rightA + ' ＝ 干路 ' + sumA + '。两路电压相同，电阻较小的右路电流更大。';
        }
      },
      {
        label: '只断右路',
        prompt: '盯住左路上下两点 C、F。断开 S1 后，哪两个电流读数变了？',
        async run(c) {
          await baseline(c);
          const before = value(c, sourceI);
          await c.tap('#switch');
          const {leftA, rightA, sumA} = await observe(c, false, 3, 0, 1);
          return '干路 ' + before + ' → ' + sumA + '，右路降到 ' + rightA + '。左路两端仍是 6 V 和 0 V，电流仍为 ' + leftA + '。';
        }
      },
      {
        label: '右路改成 12 Ω',
        prompt: '和第一次比：两路都通，只把右路电阻变为原来的 4 倍。左路会分到更多电流吗？',
        async run(c) {
          await baseline(c);
          select(c, 'R2');
          await c.number('#value', 12);
          // The native editor commits a numeric edit on change, not input.
          if (value(c, label('R2')) !== 'R2 · 12 Ω') {
            const d = c.doc();
            d.querySelector('#value').dispatchEvent(new d.defaultView.Event('change', {bubbles:true}));
          }
          select(c, 'S1');
          const {leftA, rightA, sumA} = await observe(c, true, 12, 0.5, 1.5);
          return '右路 6 V ÷ 12 Ω ＝ ' + rightA + '，左路仍为 ' + leftA + '。干路变为 ' + sumA + '，不必凑满 3 A。';
        }
      }
    ],
    debrief: '这里的电源保持电压，不固定总电流。每条支路的电流由它两端的电压和自身电阻决定，干路电流是两路之和。',
    transfer: {
      q: '左路仍是 6 Ω。要让它从 1 A 降到 0.5 A，只改哪一项就够？',
      options: ['把右路电阻再加倍', '把右路断开', '把电源从 6 V 调到 3 V'],
      correct: 2,
      why: '3 V ÷ 6 Ω ＝ 0.5 A。只改右路不会改变左路两端的电压。'
    },
    boundary: '这是理想直流电路的稳态模拟。真实电源有内阻，也可能限流。读数不是实物测量结果。',
    focusCSS: `
      html,body,main,.sheet,.workarea,.stage { width:100%; height:100%; min-height:0; margin:0; }
      html,body { background:#0c192a; }
      .mast,.rail,.console,.closer,footer,.port,.board-foot>span,.badge { display:none!important; }
      .sheet { border:none; border-radius:0; box-shadow:none; }
      .workarea { display:block; }
      .stage { --left:#86f5c7; --right:#ffc078; --sum:#b1dcff; }
      .board-top { padding:clamp(8px,2.2vh,20px) 2.5% 0; gap:6px; align-items:center; }
      .board-top h2 { font-size:clamp(15px,2.65vw,27px); }
      .tile { padding:3px clamp(5px,1.4vw,16px); }
      .tile span { font-size:clamp(11px,1.5vw,16px); }
      .tile strong { font-size:clamp(15px,2.6vw,28px); }
      .tile:nth-child(2) strong { color:var(--sum); }
      .canvas { min-height:0; flex:1 1 0; position:relative; }
      .canvas #board { position:absolute; inset:0; width:100%; height:100%; max-height:none; pointer-events:none; touch-action:auto; }
      #board [data-part=R1] { --branch:var(--left); }
      #board [data-part=R2],#board [data-part=S1] { --branch:var(--right); }
      #board [data-part=E1] { --branch:var(--sum); }
      #board .svg-branch .trace { stroke:var(--branch,#a6c2d1); stroke-width:4; }
      #board .svg-branch:not(.on-current) .trace { stroke:#7894a7; }
      #board .svg-branch .chip { stroke:var(--branch,#adc8d8); stroke-width:4; }
      #board .current { fill:var(--branch,#d6edfa); }
      #board .part-label:not(.polar) { text-anchor:start; font-size:26px; transform:translate(5px,-6px); }
      #board [data-part=R2] .part-label,#board [data-part=S1] .part-label { text-anchor:end; transform:translate(-83px,-6px); }
      #board .part-label.detail { display:block; font-weight:800; fill:var(--branch); font-size:32px; translate:0 11px; }
      #board .node-tag { font-size:21px; }
      #board .node-voltage { display:none; }
      #board [data-node=C] .node-voltage,#board [data-node=F] .node-voltage { display:block; fill:var(--left); font-size:23px; translate:6px 6px; }
      .board-foot { padding:0 2.5% clamp(8px,2.25vh,20px); }
      #hint { padding:clamp(4px,1.3vh,10px) 1%; font-weight:650; font-size:clamp(16px,3vw,32px);
        width:100%; display:grid; grid-template-columns:1fr auto 1fr auto 1fr; align-items:center; text-align:center;
        background:#07172580; border:1px solid #92d3f033; border-radius:14px; }
      #hint .circuit-term { display:block; font-size:clamp(13px,1.9vw,20px); font-weight:550; color:#dfecf4; white-space:nowrap; }
      #hint b { font-size:clamp(21px,3.8vw,42px); margin-left:.25em; font-variant-numeric:tabular-nums; }
      #hint .left b { color:var(--left); } #hint .right b { color:var(--right); } #hint .sum b { color:var(--sum); }
      @media(prefers-reduced-motion:no-preference) {
        @keyframes circuitCue { from { filter:drop-shadow(0 0 8px currentColor); } to { filter:none; } }
        #hint .right b,#hint .sum b { animation:circuitCue .65s ease-out; }
      }
      @media(max-width:620px) { .tile:last-child { display:none; } #hint b { display:block; margin:0; } }
      @media(max-width:420px) { .board-top h2 { font-size:14px; } .tile { padding-inline:4px; } }
      @media(max-height:340px) { #hint b { display:inline; margin-left:.24em; font-size:18px; } .board-top h2 { font-size:15px; } }
    `
  };
})();
