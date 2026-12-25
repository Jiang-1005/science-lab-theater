(() => {
  'use strict';
  const lab = c => c.doc().defaultView.FreeLab;
  const spec = c => c.doc().defaultView.BenchMeasures.BOUNCE;
  const m = v => v.toFixed(2) + ' m';

  // Read the actual solver probe, not the current height or the largest point
  // in a trace (the release point would win). One board per lesson iframe.
  function board(c, a, b, active = '') {
    const d = c.doc(), {gate, low, high} = spec(c);
    d.body.dataset.peakPhase = active || (b?.done ? 'B' : a?.done ? 'A' : 'ready');
    let el = d.getElementById('peakBoard');
    if (!el) {
      el = d.createElement('div');
      el.id = 'peakBoard';
      el.setAttribute('aria-live', 'polite');
      d.querySelector('.meter-head').after(el);
    }
    el.replaceChildren();
    for (const [id, e, p] of [['A', low, a], ['B', high, b]]) {
      const cell = d.createElement('div');
      const label = d.createElement('strong'), value = d.createElement('b'), note = d.createElement('span');
      label.textContent = id + ' 首峰 · e = ' + e.toFixed(2);
      value.textContent = p?.done ? m(p.max) : '—';
      note.textContent = p?.done
        ? (p.max > gate ? '高于标线 ' : p.max < gate ? '低于标线 ' : '正好压线 ') + m(Math.abs(p.max - gate))
        : active === id ? '等待回弹到顶' : '待释放';
      cell.append(label, value, note);
      el.append(cell);
    }
  }

  async function prepare(c) {
    await c.until(() => !!lab(c), 16000);
    await c.tap('#bounce');
    await c.until(() => !c.doc().getElementById('bouncePanel').hidden && lab(c).trial().activePreset === 'bounce', 2500);
    board(c, null, null);
  }

  // A click on either e preset returns the ball to its original position.
  // Waiting for a fresh run ID prevents accepting the previous paused peak.
  async function release(c, isB) {
    const api = lab(c), {low, high, ball} = spec(c);
    const id = api.trial().runId;
    if (api.trial().playing) await c.tap('#reset');
    await c.tap(isB ? '#bouncy' : '#soft');
    await c.tap('[data-metric="y"]');
    const scene = api.snapshot(), n = scene.nodes.find(n => n.id === ball);
    if (!n || n.e !== (isB ? high : low) || n.p[1] !== 3.85 || api.selected() !== ball) {
      throw new Error('对照条件变了，请重新做 A 组。');
    }
    board(c, isB ? api.baseline()?.probe : null, null, isB ? 'B' : 'A');
    await c.tap('#run');
    await c.until(() => {
      const t = api.trial(), p = t.probe;
      const d = c.doc();
      const save = (isB && d.getElementById('freeze-b')) || d.getElementById('freeze');
      return t.runId > id && !t.playing && p?.done && p.rising && p.contactAt != null &&
        p.peakAt > p.contactAt && save && !save.disabled &&
        c.doc().getElementById('bounceLive').dataset.cleared === String(p.cleared);
    }, 18000);
    const t = api.trial();
    if (t.probe.cleared !== isB || !t.history.length || Math.abs(t.history[0].y - n.p[1]) > .001) {
      throw new Error('首跳记录不完整，请重新做这组实验。');
    }
    return t.probe;
  }

  async function runA(c) {
    await prepare(c);
    const a = await release(c, false);
    await c.tap('#freeze');
    await c.until(() => {
      const saved = lab(c).baseline();
      return saved?.probe?.done && saved.run === lab(c).trial().runId &&
        saved.meta.restitution === spec(c).low && saved.probe.max === a.max &&
        c.text('#baselineStatus').includes('首峰 ' + m(a.max));
    }, 3000);
    board(c, a, null);
    return 'A 的球心只弹到 ' + m(a.max) + '，比标线低 ' + m(spec(c).gate - a.max) + '。第一次向下穿线不算。';
  }

  async function runB(c) {
    await c.until(() => !!lab(c), 16000);
    const api = lab(c), {ball, low, gate} = spec(c);
    const P = c.doc().defaultView.FreePhysics;
    const inPlace = () => {
      const a = api.baseline(), scene = api.snapshot();
      if (a?.id !== ball || !a.probe?.done || a.meta.restitution !== low || api.trial().activePreset !== 'bounce') return false;
      const n = scene.nodes.find(n => n.id === ball);
      if (!n) return false;
      n.e = low; // Only the detached snapshot changes.
      return JSON.stringify(scene) === JSON.stringify(P.sanitize(P.presets('bounce')));
    };
    // If the player reloaded the iframe between steps, reconstruct A first.
    // Normal repeats of B never save or replace A.
    if (!inPlace()) await runA(c);
    const saved = api.baseline(), a = saved.probe;
    const b = await release(c, true);
    const run = api.trial().runId;
    if (c.doc().getElementById('freeze-b')) {
      await c.tap('#freeze-b');
      if (typeof api.comparison === 'function') {
        await c.until(() => {
          const savedB = api.comparison()?.b;
          const p = savedB?.probe;
          return savedB?.id === ball && savedB.run === run &&
            savedB.meta?.restitution === spec(c).high && savedB.trace?.length > 1 &&
            p?.done && p.rising && p.max === b.max &&
            p.contactAt === b.contactAt && p.peakAt === b.peakAt && p.cleared === b.cleared;
        }, 3500);
      }
    }
    if (!inPlace() || api.baseline().run !== saved.run || api.baseline().probe.max !== a.max ||
        api.trial().runId !== run || run === saved.run) {
      throw new Error('A 组或平台参数已改变，请重做对照。');
    }
    board(c, a, b);
    await c.until(() => c.doc().querySelectorAll('#plot [data-trace]').length === 2 &&
      c.text('#trialStatus').includes('首峰 ' + m(b.max)), 3500);
    return 'B 的球心弹到 ' + m(b.max) + '，越过标线 ' + m(b.max - gate) + '。两次首峰相差 ' + m(b.max - a.max) + '。';
  }

  window.LessonData = {
    id: 'mechanics', title: '这一跳，能过线吗？', subject: '物理 · 力学', duration: '3 分钟',
    goal: '用两条高度曲线，判断只改小球的恢复系数会怎样影响首跳。',
    hook: '球刚落下就穿过了黄线。现在能喊“过了”吗？',
    lab: '../sandbox/index.html', prepare,
    prediction: {
      q: '球心都从 3.85 m 静止释放。A 的恢复系数是 0.05，B 是 0.85。首次回弹，谁的球心能越过 2.30 m？',
      options: ['两次都能', '只有 B 能', '两次都不能'], correct: 1,
      why: '只看碰到平台后向上弹的那一段。把两次的最高点和黄线比一比。'
    },
    steps: [
      { label: '释放 A · 留下首峰', prompt: '先让学生指着黄线。小球落下时别喊停，等它碰到平台，再找第一次弹到顶的位置。', run: runA },
      { label: '释放 B · 只改 e', prompt: '平台和起点不动。请盯着橙色轮廓，那是 A 弹到的地方。B 的曲线从哪里开始和 A 分开？', run: runB }
    ],
    debrief: '触台前，两条线重合；触台后，橙点在黄线下，绿点在黄线上。同样的下落过程，回弹却不同。这次只改了小球的恢复系数。',
    transfer: {
      q: '换个实验：B 从更高处释放，恢复系数也更大。它弹得更高，能说全是恢复系数的作用吗？',
      options: ['能，B 的首峰更高', '不能，必须换一个平台', '不能，要从同一高度重做'], correct: 2,
      why: '释放高度也会影响碰撞前的速度。用同一平台、同一高度、同样静止释放，只改一个量才好比较。'
    },
    boundary: '读数是刚体模拟中的球心离地高度，不是从台面起算的弹起距离。平台也参与碰撞，球的 e = 0.85 不代表能弹回原高度的 85%。',
    focusCSS: `
      .mast,.toolbar,.rack,.inspector,footer,.protocol-main,.protocol-choices .tools,
      .meter-actions,.meter-head .over,.toolbar-chart,.compare-info,.measure-note,
      .metrics,.viewport-footer,.camera-tools,#modeText,.spatial .divider{display:none}
      .shell{padding:8px;max-width:none}.work{display:block}
      .protocol{padding:9px 14px;margin:0 0 8px;min-height:45px}
      .protocol .lesson-state{margin:0;font-size:clamp(15px,2vw,20px);line-height:1.35}
      .middle{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:9px}
      .comparison .viewport,.viewport,.meter{height:max(350px,calc(100dvh - 72px));min-width:0}
      .gate-mark{bottom:10px;left:10px;font-size:13px}.spatial{font-size:15px}
      #stage{pointer-events:none}.meter{margin:0;padding:12px;display:flex;flex-direction:column;gap:9px}
      .meter h2{margin:0;font-size:clamp(16px,2vw,21px)}
      #plot{flex:1 1 auto;height:0;min-height:145px;margin:0}#plot text{font-size:12px}
      body[data-peak-phase="A"] #plot [data-trace="B"]{stroke:#ffbf80;stroke-dasharray:7 5}
      body[data-peak-phase="A"] #plot circle{fill:#ffbf80}
      #peakBoard{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-variant-numeric:tabular-nums}
      #peakBoard>div{display:grid;gap:3px;padding:9px;border-radius:8px;background:#0c1b23;color:#ffbf80;border-top:2px dashed}
      #peakBoard>div+div{color:#82f0ce;border-top-style:solid}
      #peakBoard strong,#peakBoard span{font-size:clamp(12px,1.5vw,16px)}
      #peakBoard b{font-size:clamp(23px,3.4vw,40px);letter-spacing:-.03em;line-height:1.25}
      #peakBoard span{color:#d1dfe1}
      @media(max-width:735px){
        .middle{grid-template-columns:minmax(0,1fr);gap:6px}
        .comparison .viewport,.viewport{height:clamp(215px,44dvh,360px)}
        .meter{height:max(270px,calc(56dvh - 76px));padding:8px;gap:6px}
        .meter-head{display:none}#peakBoard>div{padding:5px 9px;gap:0}
        .protocol{padding:7px 10px;min-height:38px}.gate-mark{font-size:11px;bottom:5px}
      }`
  };
})();
