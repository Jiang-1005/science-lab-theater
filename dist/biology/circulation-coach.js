(function expose(factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./circulation-core.js'));
  } else {
    globalThis.CirculationCoach = factory(globalThis.CirculationCore);
  }
})(function circulationCoach(Core) {
  'use strict';
  // The coach elaborates on Core's verdict, never changes the student's route,
  // displays Core.expected, or accepts a later step as evidence after an error.
  const scope = '这是简化的教学模型，未采集真人数据，也未做课堂实测。';
  const texts = Object.freeze({
    'wrong-heart-side': [
      '回到了心脏，但这一步的侧别还要核对。不要只按画面左、右选。',
      '沿肺部交换后的回流线，按图上标的人体左、右，找它进入哪一侧心房。'
    ],
    'bypass-lung': [
      '这一跳跨过了一段。先沿目前这条线追一站，不直接跳到回流段。',
      '放大肺部，找同一团血的含氧标记在哪一处改变；只跟它刚到的那支箭头。'
    ],
    'bypass-tissue': [
      '这一跳把离心段和回心段直接接在一起了。沿离开的箭头再追一站。',
      '放大全身组织，找含氧标记在哪里改变；先追到交换的位置，再想回流。'
    ],
    'skip-valve': [
      '看起来只差一点，其实中间少了一站。每次只顺箭头走一段。',
      '打开瓣膜标记，找两个箭头之间的停靠点。别把跨门和离开并成一步。'
    ],
    'reverse-valve': [
      '这次从单向门的反面走了。先停在原处，核一核门上的箭头。',
      '打开瓣膜标记，在刚才逆穿的那扇门上查箭头。若箭头指向当前站，就在这里重新找通出的箭头。'
    ],
    'reverse-flow': [
      '这两站之间有线，但这次逆着箭头走了。',
      '把当前站当作箭尾找下一段：只沿从此处离开的箭头，不沿指向此处的那支。'
    ],
    'loops-separate': [
      '别在一段局部循环里折回起点。继续追同一小团血。',
      '切回全图，找这次回心以后经过的心内单向门，看它怎样接入另一路。'
    ],
    'same-node': [
      '原地还不是一段路。选另一站再试。',
      '从当前站出发，选一条离开它的箭头所指的那一站。'
    ],
    'not-adjacent': [
      '这两站不能直接这样接。先只找当前站通出的一段。',
      '先找箭尾，再看第一个箭头落在哪里，不跳着按熟悉的名字选。'
    ]
  });
  const standardLoops = () => [Core.loops.pulmonary, Core.loops.systemic];
  function kindOf(failure) {
    const { code, from, to } = failure;
    if (code === 'reverse_valve') return 'reverse-valve';
    if (code === 'reverse_flow') return 'reverse-flow';
    if (code === 'same_node') return 'same-node';
    if (code !== 'not_adjacent') return null;
    // For nonadjacent attempts this is a coaching label, not another validator.
    // These two identity-specific confusions are distinguished by the anatomy graph.
    if (from === 'pulmonaryVeins' && to === 'rightAtrium') return 'wrong-heart-side';
    if (standardLoops().some(loop => from === loop.to && to === loop.from)) return 'loops-separate';
    const first = Core.edges.find(edge => edge.from === from);
    const second = first && Core.edges.find(edge => edge.from === first.to);
    const third = second && Core.edges.find(edge => edge.from === second.to);
    if (!second) return 'not-adjacent';
    if (second.to === to || third?.to === to) {
      const between = second.to === to ? [first.to] : [first.to, second.to];
      if (between.includes('lungCapillaries')) return 'bypass-lung';
      if (between.includes('bodyCapillaries')) return 'bypass-tissue';
      if (second.to === to && (first.valve || second.valve)) return 'skip-valve';
    }
    return 'not-adjacent';
  }
  function result(kind, invalid, text, level = 0, details = {}) {
    return Object.freeze({ kind, invalid, text, level, ...details });
  }
  const unavailable = () => result('unavailable', true, '图上的路线模型未加载，暂不能核对。');
  const invalidInput = () => result('invalid-input', true, '请从图上选择有效的起点或下一站。');
  const blockedLast = () => result('last-step-blocked', true, '草稿已到一圈的步数上限，没加新站。先核对这条路，或撤回一步再接。');
  const prefixBlocked = (mark) => result('earlier-step-blocked', true,
    '第 ' + mark.index + ' 段还接不通。先核对或撤回到那一段；后面仍只是草稿。', 0,
    { at: mark.index, verifiedEdges: mark.verifiedEdges });
  function create() {
    const repeats = new Map(); // Memory is scoped to this draft session, kept across an explicit undo.
    const available = Core && typeof Core.checkStep === 'function' && typeof Core.checkRoute === 'function' &&
      Array.isArray(Core.edges) && Array.isArray(Core.route) && Core.loops;

    function feedback(mark, retry) {
      const kind = kindOf(mark);
      if (!kind) return invalidInput();
      const key = kind + ':' + mark.from;
      const previous = repeats.get(key) || 0;
      // Rechecking the unchanged draft cannot uncover hints by repeated button clicks.
      const level = previous === 0 ? 1 : retry ? Math.min(2, previous + 1) : previous;
      repeats.set(key, level);
      return result(kind, true, texts[kind][level - 1], level,
        Number.isInteger(mark.index) ? { at: mark.index, verifiedEdges: mark.verifiedEdges } : {});
    }

    // Call once per user-initiated draftAdd, with the path AFTER addition. A
    // refused add uses the retained path + blocked:true. from/to alone also
    // supports other graph UIs that want a single attempted-step diagnostic.
    function attempt(input) {
      if (!available) return unavailable();
      if (!input || typeof input !== 'object' || Array.isArray(input)) return invalidInput();
      const { path, from, to, blocked = false } = input;
      if (typeof blocked !== 'boolean') return invalidInput();
      if (blocked) return Array.isArray(path) && path.length === Core.route.length + 1 ? blockedLast() : invalidInput();
      let verdict;
      if (path !== undefined) {
        if (!Array.isArray(path) || path.length < 2 || path.length > Core.route.length + 1) return invalidInput();
        const a = path[path.length - 2], b = path[path.length - 1];
        if ((from !== undefined && from !== a) || (to !== undefined && to !== b)) return invalidInput();
        verdict = Core.checkRoute(path, { closed: false });
        if (!verdict.ok && Number.isInteger(verdict.index) && verdict.index < path.length - 1) return prefixBlocked(verdict);
      } else {
        verdict = Core.checkStep(from, to);
      }
      if (!verdict.ok) return feedback(verdict, true);
      return result('step-accepted', false, '这一段顺箭头接上了。整圈还要按「核对一圈」确认。');
    }

    // Call on explicit review. A completed whole circle is only reported from
    // Core.checkRoute().complete, not merely from equal start/end or length.
    function check(input) {
      if (!available) return unavailable();
      if (!input || typeof input !== 'object' || Array.isArray(input)) return invalidInput();
      const { path, closed = true } = input;
      if (!Array.isArray(path) || typeof closed !== 'boolean') return invalidInput();
      const verdict = Core.checkRoute(path, { closed });
      if (verdict.ok && verdict.complete) {
        return result('complete', false, '你沿箭头把同一小团血带回了起点。经过肺和全身的两段，接成了同一圈。',
          0, { verifiedEdges: verdict.edges.length });
      }
      if (verdict.ok || verdict.code === 'incomplete_cycle') {
        const count = verdict.ok ? verdict.edges.length : verdict.verifiedEdges;
        const localOnly = standardLoops().some(loop => path[0] === loop.from && path[path.length - 1] === loop.to);
        const text = localOnly
          ? '这段局部路线已接对，但它还不是全圈。继续追同一团血，看这次回心后怎样接到另一路。'
          : '这些段的方向接对了。继续顺箭头追同一小团血，直到回到原先的起点。';
        return result(localOnly ? 'loop-segment' : 'incomplete', closed, text, 0, { verifiedEdges: count });
      }
      if (verdict.code === 'path_length' && path.length <= 1) {
        return result('need-first-step', true, '先给起点接上一个下一站，再来核对。');
      }
      return feedback(verdict, false);
    }

    function reset() { repeats.clear(); }
    return Object.freeze({ attempt, check, reset });
  }
  return Object.freeze({ create, scope });
});
