(() => {
  'use strict';

  const step = n => '#steps button:nth-child(' + (n + 1) + ')';
  const pressed = (doc, id) => doc.querySelector(id)?.getAttribute('aria-pressed') === 'true';
  const compact = s => s.replace(/\s+/g, '');

  // Go through the exhibit's own buttons: the active phase, geometry, calculations
  // and ledger are redrawn together, including when a cue is replayed out of order.
  async function show(c, n) {
    const doc = c.doc();
    await c.until(() => doc.querySelector(step(5)), 6000);
    const oldTotal = doc.querySelector('#ledger .total');
    await c.tap(step(n));
    await c.until(() => {
      const total = doc.querySelector('#ledger .total');
      return total && total !== oldTotal && !doc.querySelector('#ledger').hidden &&
        doc.querySelector(step(n)).getAttribute('aria-current') === 'step';
    }, 3500);
    return doc;
  }

  async function split(c, n, site, k, divisor) {
    const doc = await show(c, n);
    const spatial = doc.querySelector('#error').hidden;
    if (spatial) {
      await c.until(() => pressed(doc, '#share') && !doc.querySelector('#shareStrip').hidden &&
        pressed(doc, '#separation'), 2500);
      // The native view already opens apart. Start the first reveal with one
      // sphere, then leave it separated so pupils can turn it and count.
      if (n === 1) {
        await c.tap('#separation');
        await c.wait(750);
        await c.tap('#separation');
      }
      await c.wait(550);
    }
    const formula = c.text('#math .calc b');
    const row = compact(c.text('#ledger tbody tr.is-current'));
    if (doc.querySelector(step(n)).getAttribute('aria-current') !== 'step' ||
        compact(formula) !== k + '×1/' + divisor + '=' + (k / divisor) + '个Cl⁻' ||
        row !== site + 'Cl⁻' + k + '1/' + divisor + k / divisor ||
        (spatial && (!pressed(doc, '#share') || !pressed(doc, '#separation') ||
          !compact(c.text('#shareInfo')).includes('其余' + (divisor - 1) + '个相邻晶胞')))) {
      throw new Error('请重做这一步，让共享视图、位置和计数对应起来。');
    }
    const cue = spatial ? (n === 1 ? '亮框占一份，另外七份在邻格。' : '这次只有一张面穿过球心，两边各占一半。')
      : '三维画面未启动，按计数表读数。';
    return site + '：' + formula + '。' + cue;
  }

  async function count(c) {
    const doc = await show(c, 5);
    if (doc.querySelector('#error').hidden) {
      await c.tap('#cut');
      await c.tap('#home');
      await c.until(() => pressed(doc, '#cut'), 2000);
    }
    const [cl, na] = Array.from(doc.querySelectorAll('#math .pair'), el => el.textContent.trim());
    const total = c.text('#ledger .total').replace(/\s+/g, ' ');
    const rows = Array.from(doc.querySelectorAll('#ledger tbody tr'), tr =>
      Array.from(tr.cells, td => compact(td.textContent)).join('|'));
    if (!cl || !na || compact(cl) !== '8×1/8＋6×1/2=4' || compact(na) !== '12×1/4＋1=4' ||
        rows.join(';') !== '顶点|Cl⁻|8|1/8|1;棱心|Na⁺|12|1/4|3;面心|Cl⁻|6|1/2|3;体心|Na⁺|1|1|1' ||
        compact(total) !== '本晶胞合计Cl⁻4｜Na⁺4' ||
        doc.querySelector(step(5)).getAttribute('aria-current') !== 'step') {
      throw new Error('离子分项和总数没有对上，请复位后再核算。');
    }
    return total + '。Cl⁻：' + cl + '；Na⁺：' + na + '。';
  }

  window.LessonData = {
    id: 'crystal',
    title: '八个角和六个面，谁分得更多？',
    subject: '化学 · 晶体结构',
    duration: '3 分钟',
    lab: '../exhibits/crystals.html',
    goal: '把一个共享的离子拆开看，再算清 NaCl 晶胞里的两种离子。',
    hook: '把两个晶胞紧贴在一起。左边的右面和右边的左面，画的是不是同一颗氯离子？',
    prediction: {
      q: '一个 NaCl 常规晶胞中，8 个顶点和 6 个面心都画着 Cl⁻。算给这个晶胞的 Cl⁻，哪组更多？',
      options: ['8 个顶点更多', '6 个面心更多', '两组一样多'],
      correct: 1,
      why: '顶点有 8 处，每处只算 1/8；面心虽只有 6 处，每处却能算 1/2。面心合起来是 3 个，顶点合起来只有 1 个。'
    },
    steps: [
      { label: '拆开一个角', prompt: '盯住亮框。左右、前后、上下，各分几份？',
        run: async c => split(c, 1, '顶点', 8, 8) },
      { label: '换到面心', prompt: '还是氯离子。这次有几格要分这一颗？',
        run: async c => split(c, 3, '面心', 6, 2) },
      { label: '切回整格', prompt: '找金色的 Na⁺。棱上的要分，正中间那颗呢？',
        run: count }
    ],
    debrief: '把手指放在离子中心，数有几个晶胞在这里相遇。顶点有 8 格，棱心有 4 格，面心有 2 格，体心只在 1 格里。这个常规晶胞里两种离子各有 4 个，化学式 NaCl 写的是最简比。',
    transfer: {
      q: '换一张立方晶胞图：8 个顶点和 1 个体心各放一个 X，12 条棱的中点各放一个 Y，其余位置空着。X∶Y 是多少？',
      options: ['3∶4', '1∶3', '2∶3'],
      correct: 2,
      why: 'X：8 × 1/8 + 1 = 2。Y：12 × 1/4 = 3。选 3∶4 是直接数图上的球；选 1∶3 则漏了体心的一整个 X。'
    },
    boundary: '拆开的是计数模型，离子没有被切碎。球的大小和颜色是示意，细线是晶胞边界。这里算的是常规立方晶胞中的 4 个 NaCl 化学式单位，不是 4 个独立分子。',
    focusCSS: `
      body>header,body>footer,.lab-nav,.stage-rail,#steps,#kicker,#question,#description,#options,#exercise,#footnote,#explain>.bottom{display:none!important}
      body main{width:100%;max-width:none;padding:0!important;border:0;border-radius:0;min-height:100svh;grid-template-columns:minmax(0,1fr) clamp(290px,38vw,410px)}
      main:has(#ledger[hidden]){grid-template-columns:1fr}
      main:has(#ledger[hidden]) #explain{display:none}
      body #stage,body #stage.is-share{height:100svh;min-height:0!important}
      #viewport{min-height:145px}
      #explain{padding:12px;justify-content:center}
      #explain #body{justify-content:center;flex:0 0 auto}
      #ledger th,#ledger td{padding:6px 3px}
      #math .calc b{font-size:clamp(18px,2.25vw,27px)}
      #stage #toprow{padding:10px 10px 0}
      #stage #legend{padding:0 5px 10px}
      #stage #legend small{display:none}
      @media(max-width:740px){
        body main{display:flex;flex-direction:column}
        body #stage,body #stage.is-share{height:max(282px,calc(100svh - 64px))}
        main:has(#ledger[hidden]) #stage{height:100svh}
        #stage #toprow{padding:5px 5px 0}
        #stage #toprow button{font-size:12px;min-height:34px;padding:4px 7px}
        #vp-label{font-size:12px;padding:4px 7px}
        #vp-label b{font-size:15px}
        #shareStrip{padding:0 9px 6px}
        #shareStrip .shareInfo{font-size:12px}
        #explain{padding:6px}
        #math .calc{padding:6px;text-align:center}
        #math .calc small{display:none}
        #body:has(.is-current) #ledger{display:none}
        main:has(#steps button:last-child[aria-current]) #stage{height:max(244px,calc(100svh - 209px))}
        #ledger table{font-size:13px}
        #ledger td,#ledger th{padding:3px}
        #ledger caption{display:none}
      }
    `
  };
})();
