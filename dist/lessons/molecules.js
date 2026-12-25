(() => {
  'use strict';

  // Every cue is repeatable even if the teacher turned or changed the models.
  async function show(c, layer) {
    const doc = c.doc();
    const get = selector => doc.querySelector(selector);
    const cards = () => [...doc.querySelectorAll('#pair .mcard')];
    await c.until(() => cards().length === 2 && get('#presetWater')?.onclick, 8000);
    await c.tap('#presetWater'); // Re-centre and exit any open challenge.
    const switches = {angular:true, pairs:layer === 'domains', domains:layer === 'domains',
      polar:layer === 'dipoles', space:false};
    const active = key => get('#' + key)?.getAttribute('aria-pressed') === 'true';
    for (const [key, on] of Object.entries(switches)) {
      if (active(key) !== on) await c.tap('#' + key);
    }
    await c.until(() =>
      Object.entries(switches).every(([key, on]) => active(key) === on) &&
      cards().every((card,i) => card.dataset.molecule === ['H2O','CO2'][i] &&
        !card.querySelector('.theta-wrap').hidden && card.querySelector('.theta b').textContent.endsWith('°')) &&
      get('#polarKey').hidden === !switches.polar, 4000);
    doc.body.dataset.moleculeCue = layer;
    // The two lone pairs overlap head-on. Orbit via the lab's existing keyboard control.
    if (layer === 'domains') {
      const view = get('#pair .viewport');
      const win = doc.defaultView;
      const reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (let i=0; i<4; i++) {
        if (c.signal?.aborted) throw new DOMException('已切换镜头', 'AbortError');
        view.dispatchEvent(new win.KeyboardEvent('keydown', {key:'ArrowRight', cancelable:true}));
        if (!reduced) await c.wait(65);
      }
    }
    return cards().map(card => ({
      formula:card.querySelector('select').selectedOptions[0].textContent.split('·')[0].trim(),
      angle:card.querySelector('.theta b').textContent,
      shape:card.querySelector('.shape').textContent,
      counts:[...card.querySelectorAll('.metric b')].map(n => n.textContent)
    }));
  }

  window.LessonData = {
    id:'molecules',
    subject:'化学 · 分子构型',
    title:'同是三个原子，为什么一弯一直？',
    duration:'3 分钟',
    lab:'../exhibits/molecules.html',
    goal:'数中心原子的电子域解释键角，再判断键偶极能否抵消。',
    hook:'把两支笔的笔尾碰在一起，笔尖代表两端的原子。你会把它们摆成多大的角？',
    prediction:{
      q:'H₂O 和 CO₂ 的中心原子都连着两个原子。哪一种分子的三个原子排成直线？',
      options:['都是直线','只有 CO₂','只有 H₂O'],
      correct:1,
      why:'碳周围的两个双键各算一个成键方向。水中的氧还带两对孤电子，四个电子域近似按四面体排布，两个氢不在一条直径上。'
    },
    prepare:async c => { await show(c, 'angles'); },
    steps:[
      {
        label:'正看键角',
        prompt:'看中心原子。连着的原子一样多，键角一样大吗？',
        run:async c => {
          const data = await show(c, 'angles');
          return data.map(m => m.formula + ' ' + m.angle + '，' + m.shape).join('；') + '。';
        }
      },
      {
        label:'转出孤对',
        prompt:'转一下水分子。氧上方两团橙色的孤电子对，也要占位置吗？',
        run:async c => {
          const data = await show(c, 'domains');
          const count = m => m.formula + '：' + m.counts[0] + '＋' + m.counts[1] + '＝' + m.counts[2];
          return '成键方向＋孤对数＝电子域数。' + data.map(count).join('；') + '。每个双键只算一个方向。';
        }
      },
      {
        label:'叠上箭头',
        prompt:'把金色的键偶极箭头首尾相接。哪一组能回到起点？',
        run:async c => {
          const [a,b] = await show(c, 'dipoles');
          return b.formula + ' 的两支箭头等大反向，恰好抵消。' + a.formula + ' 的左右分量抵消，沿夹角平分线的分量相加。';
        }
      }
    ],
    debrief:'数电子域要把孤对算上，给分子定形时只看原子。判断分子极性还要看各个键偶极的大小和方向。',
    transfer:{
      q:'NH₃ 与 CH₄ 的中心都有四个电子域。氮有一对孤电子，碳没有。哪一种的键偶极能完全抵消？',
      options:['都能，电子域数相同','只有 NH₃，三个键刚好围成一圈','只有 CH₄，四个等价键对称分布'],
      correct:2,
      why:'CH₄ 的四个氢占据正四面体的四个顶点，四个键偶极合为零。NH₃ 是三角锥形，三个 N—H 键不共面，沿锥轴的分量相加。'
    },
    boundary:'角度取气相常用近似值，不是量屏幕上的投影。电子域模型能解释形状，不能精确算出 104.5°。橙色只示意中心原子的孤对，箭头不是力。',
    focusCSS:`
      .stage-rail,.lab-nav,main>.top,main>.intro,main>.bar,.analysis,.foot,.round-trip,.axisInfo,.pair-title{display:none!important}
      body,main{padding:0!important;margin:0!important;width:100%!important}
      #pair{gap:clamp(4px,1vw,12px)}
      #pair .mhead{justify-content:center;min-height:0;padding:5px}
      #pair select{min-height:33px;max-width:100%;font-size:clamp(12px,2vw,18px);padding:3px 7px}
      #pair .stage{height:max(175px,calc(100dvh - 88px))}
      body[data-molecule-cue="domains"] #pair .stage{height:max(169px,calc(100dvh - 150px))}
      body:not([data-molecule-cue="domains"]) .metrics{display:none}
      #pair .theta b{font-size:clamp(27px,6vw,7.6vh)}
      #pair .theta-wrap{left:4%;bottom:3%}
      #pair .shape{top:3%;right:4%;bottom:auto}
      .pict{margin-top:5px}
      @media(max-width:490px),(max-height:370px){
        #pair .theta small{display:none}
        #pair .metric{padding:3px 0;flex-direction:column;gap:2px}
        #pair .metric b{font-size:18px}
        #pair .metric span{font-size:10px}
      }
      @media(max-height:330px){.pict{display:none} #pair .stage{height:max(145px,calc(100dvh - 50px))} body[data-molecule-cue="domains"] #pair .stage{height:max(145px,calc(100dvh - 98px))}}
    `
  };
})();
