(() => {
  'use strict';
  const preset = 'button[data-preset="focus"]';

  // Rebuild the controlled scene on each cue, even after a learner has dragged a part.
  // The optical engine redraws all metrics on the next frame; reject stale readings.
  async function measure(c, x) {
    const doc = c.doc();
    await c.until(() => doc.querySelector(preset) && doc.querySelector('#hero-metrics .metric'), 10000);
    const last = doc.querySelector('#hero-metrics .metric');
    await c.tap(preset);
    await c.until(() => doc.querySelector(preset).getAttribute('aria-pressed') === 'true'
      && Number(doc.querySelector('#p-x')?.value) === 7, 4000);
    if (x !== 7) {
      const access = () => doc.querySelector('#viewport')?.getAttribute('data-access');
      const editable = value => value === 'above' || value === 'side' || value === 'plan';
      // A teacher cue is an intentional edit. Return to the table first instead
      // of sending an edit through the underside guard or accepting a stale reading.
      if (access() && !editable(access())) {
        await c.tap('#top');
        await c.until(() => access() === 'above' || access() === 'plan', 4000);
      }
      await c.number('#p-x', x);
    }
    let result;
    await c.until(() => {
      const metrics = doc.querySelectorAll('#hero-metrics .metric');
      if (!metrics[0] || last === metrics[0] || Number(doc.querySelector('#p-x')?.value) !== x) return false;
      const read = label => [...metrics].find(m => m.querySelector('small')?.textContent.trim() === label)
        ?.querySelector('strong')?.textContent.replace(/\s+/g, '');
      const count = read('落到当前光屏');
      const span = read('最远两点间距')?.match(/^([\d.]+)cm$/);
      if (count !== '5束' || !span) return false;
      // With aperture 5 cm, a collimated beam spans 5|1 − (x + 2)/6| at the screen.
      if (Math.abs(Number(span[1]) - 5 * Math.abs(1 - (x + 2) / 6)) > 0.0051) return false;
      result = 'x = ' + x + ' cm，' + count + '光全部落屏，最远两点相距 ' + span[1] + ' cm。';
      return true;
    }, 5000);
    return result;
  }

  window.LessonData = {
    id: 'optics',
    title: '焦距 6 厘米，光屏放在 6 吗？',
    subject: '物理 · 凸透镜',
    duration: '3 分钟',
    lab: '../optical/index.html?preset=focus#optical-bench',
    prepare: async c => { await measure(c, 7); },
    goal: '通过移动光屏，区分焦距和焦点在刻度尺上的位置。',
    hook: '请一位同学指一指：量焦距，尺子的零刻度该对准哪里？',
    prediction: {
      q: '透镜中心在 x = −2 cm，焦距是 6 cm。五条平行于主光轴的光线从左射来，光屏放在哪儿，五个落点会重合？',
      options: ['x = 6 cm', 'x = 4 cm', 'x = 7 cm'],
      correct: 1,
      why: '焦距从透镜的光心量起。沿光轴向右数 6 cm，焦点坐标是 −2 + 6 = 4 cm。'
    },
    steps: [
      {
        label: '先看远屏',
        prompt: '先把屏放在 x = 7 cm。五束光都打在屏上，就能说它们聚成一点了吗？',
        run: async c => (await measure(c, 7)) + '看最上和最下两个落点，先记住这段距离。'
      },
      {
        label: '向左移屏',
        prompt: '只把屏往左移 3 cm。落点变少了，还是一束光也没丢？',
        run: async c => (await measure(c, 4)) + '五束光仍在，落点重合了。请从透镜中心数到光屏。'
      },
      {
        label: '再试刻度 6',
        prompt: '把屏向右移到 x = 6 cm。沿最上面那条入射光往右看，它穿过光轴后去了哪里？',
        run: async c => (await measure(c, 6)) + '光线交叉后又分开了；此时屏离透镜有 8 cm。'
      }
    ],
    debrief: '同样是五束光，判断聚焦要看落点的间距。焦距是从光心量出的距离，刻度读数取决于尺子的零点。',
    transfer: {
      q: '另一组把透镜放在 x = 3 cm，光屏放在 x = 8 cm。焦距仍是 6 cm，平行光仍从左射入。只动光屏，怎么重新聚焦？',
      options: ['向左移 2 cm，放到刻度 6', '不动，已经聚焦', '向右移 1 cm，放到刻度 9'],
      correct: 2,
      why: '现在屏距是 8 − 3 = 5 cm，还差 1 cm。目标刻度是 3 + 6 = 9 cm。'
    },
    boundary: '这里用理想薄透镜追踪五条几何光线。0.00 cm 指五个落点在显示精度内重合，不代表真实光斑没有大小。',
    focusCSS: `
      .mast,.intro,.presets,.shelf,.inspector,.evidence,footer{display:none!important}
      main{padding:0!important;max-width:none!important}
      .desk-grid{display:block!important}
      .studio,.bench{border:0!important;border-radius:0!important}
      #viewport{height:clamp(240px,calc(100dvh - 270px),650px)!important}
      .toolbar #full,.toolbar #move-mode{display:none!important}
      #hero-metrics .metric:nth-child(2) strong{color:#ffe194}
    `
  };
})();
