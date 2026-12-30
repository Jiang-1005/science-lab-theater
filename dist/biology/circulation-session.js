(function expose(factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./circulation-core.js'));
  else globalThis.CirculationSession = factory(globalThis.CirculationCore);
})(function buildSession(Core) {
  'use strict';
  if (!Core || typeof Core.solve !== 'function') throw new TypeError('CirculationSession requires CirculationCore first');

  // Dispatch play/pause/visibility/reset, then schedule tick with the returned epoch.
  // "at" is an injected monotonic millisecond timestamp (e.g. requestAnimationFrame).
  // Long frame gaps are deliberately discarded: a teaching animation never catches up after hiding.
  // The clock moves only the viewer's marker, not cardiac timing or physiology.
  const MAX_FRAME_GAP_MS = 250;
  const route = Core.route;
  const knownStates = new WeakSet();
  const settingKeys = Object.freeze(['speed', 'zoom', 'view', 'showValves']);
  const actionKeys = Object.freeze({
    startAt: ['node'], inspectValve: ['id'], next: [], back: [], settings: ['patch'], reset: [],
    play: ['at'], pause: [], tick: ['at', 'epoch'], visibility: ['visible'],
    draftAdd: ['node'], draftBack: [], draftReset: [], draftCheck: ['closed']
  });
  const own = (object, key) => Object.hasOwn(object, key);
  const plain = x => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
    const proto = Object.getPrototypeOf(x);
    return proto === null || Object.getPrototypeOf(proto) === null;
  };
  const unknownKey = (input, keys) => Object.keys(input).find(k => !keys.includes(k));
  const validTime = time =>
    typeof time === 'number' && Number.isFinite(time) && time >= 0 && time <= Number.MAX_SAFE_INTEGER;
  const token = x => typeof x === 'string' && route.includes(x);
  const ok = (state, extra = {}) => ({ ok: true, state, ...extra });
  const error = (state, code, field, message) => ({ ok: false, state, code, field, message });
  const stateWith = (old, fields) => {
    const state = Object.freeze({ ...old, ...fields });
    knownStates.add(state);
    return state;
  };
  const controlPlay = (old, change, q) => {
    const f = { ...old, ...change };
    const progress = f.elapsedMs / q.stepDurationMs;
    return Object.freeze({ ...f, progress });
  };
  const draft = (path, lastCheck = null) => Object.freeze({
    path: Object.freeze([...path]), lastCheck: lastCheck && Object.freeze(lastCheck)
  });
  function initial(input = {}) {
    if (!plain(input)) return error(null, 'input', null, '请提交一组观察设置。');
    const extra = unknownKey(input, ['start', 'visible', ...settingKeys]);
    if (extra !== undefined) return error(null, 'unknown_option', extra, '该项不是观察设置。');
    const { start: rawStart, visible: rawVisible, ...settings } = input;
    const start = own(input, 'start') ? rawStart : route[0];
    const visible = own(input, 'visible') ? rawVisible : true;
    if (!token(start)) return error(null, 'unknown_node', 'start', '请选择图上的追踪起点。');
    if (typeof visible !== 'boolean') return error(null, 'visibility', 'visible', '可见性必须是真或假。');
    const q = Core.solve({ ...settings, step: route.indexOf(start) });
    if (!q.ok) return { ...q, state: null };
    return stateWith(null, {
      ok: true, start, q, play: controlPlay(null, { running: false, visible, epoch: 0, anchorMs: null, elapsedMs: 0 }, q),
      draft: draft([start])
    });
  }

  function reduce(state, action) {
    if (!knownStates.has(state)) return error(state, 'state', null, '没有有效的课堂状态。');
    if (!plain(action) || typeof action.type !== 'string' || !own(actionKeys, action.type)) {
      return error(state, 'action', 'type', '未认可的课堂动作。');
    }
    const type = action.type;
    const extra = unknownKey(action, ['type', ...actionKeys[type]]);
    if (extra !== undefined) return error(state, 'unknown_field', extra, '该项不是此动作的有效参数。');
    const { q, play, start } = state;

    switch (type) {
      case 'startAt':
      case 'reset': {
        const node = type === 'reset' ? start : action.node;
        if (!token(node)) return error(state, 'unknown_node', 'node', '请选择图上的追踪起点。');
        const ref = Core.solve({ ...q.paramsExact, step: route.indexOf(node) });
        const p = controlPlay(play, { running: false, anchorMs: null, elapsedMs: 0, epoch: play.epoch + 1 }, ref);
        return ok(stateWith(state, { start: node, q: ref, play: p, draft: draft([node]) }));
      }
      case 'inspectValve': {
        const valve=Core.valves.find(v=>v.id===action.id);
        if(!valve||!q.visibleValveIds.includes(valve.id)||!play.visible||play.running)return error(state,'unavailable_valve','id','当前剖面不能选取这处瓣膜。');
        if(q.edge.id===valve.edgeId)return ok(state);
        const ref=Core.solve({...q.paramsExact,step:route.indexOf(valve.from)});
        const p=controlPlay(play,{running:false,anchorMs:null,elapsedMs:0,epoch:play.epoch+1},ref);
        // Inspect this canonical edge without replacing the learner's start, sketch or feedback.
        return ok(stateWith(state,{q:ref,play:p}));
      }
      case 'next':
      case 'back': {
        const ref = Core.advance(q, type === 'next' ? 1 : -1);
        const p = controlPlay(play, { running: false, anchorMs: null, elapsedMs: 0, epoch: play.epoch + 1 }, ref);
        return ok(stateWith(state, { q: ref, play: p }));
      }
      case 'settings': {
        if (!plain(action.patch)) return error(state, 'input', 'patch', '请提交需要修改的观察设置。');
        const alien = unknownKey(action.patch, settingKeys);
        if (alien !== undefined) return error(state, 'unknown_option', alien, '只能更改追踪倍率、观察倍率、观察窗口或瓣膜标签。');
        const changed = Core.commit(q, action.patch);
        if (!changed.ok) return error(state, changed.code, changed.field, changed.message);
        const ref = changed.state;
        if (settingKeys.every(k => ref.paramsExact[k] === q.paramsExact[k])) return ok(state);
        const p = ref.paramsExact.speed === q.paramsExact.speed ? play : controlPlay(play, {
          // Do not count the time between the last frame and a speed change at the new speed.
          epoch: play.epoch + 1, anchorMs: null, elapsedMs: play.progress * ref.stepDurationMs
        }, ref);
        return ok(stateWith(state, { q: ref, play: p }));
      }
      case 'play': {
        if (!validTime(action.at)) return error(state, 'timestamp', 'at', '播放需要有效的单调时钟。');
        if (!play.visible) return error(state, 'hidden', 'visible', '视图隐藏时不播放。');
        if (play.running) return ok(state);
        const p = controlPlay(play, { running: true, anchorMs: action.at, epoch: play.epoch + 1 }, q);
        return ok(stateWith(state, { play: p }));
      }
      case 'pause': {
        if (!play.running) return ok(state);
        const p = controlPlay(play, { running: false, anchorMs: null, epoch: play.epoch + 1 }, q);
        return ok(stateWith(state, { play: p }));
      }
      case 'visibility': {
        if (typeof action.visible !== 'boolean') return error(state, 'visibility', 'visible', '可见性必须是真或假。');
        if (action.visible === play.visible) return ok(state);
        const p = controlPlay(play, { running: false, visible: action.visible, anchorMs: null, epoch: play.epoch + 1 }, q);
        return ok(stateWith(state, { play: p }));
      }
      case 'tick': {
        if (!validTime(action.at)) return error(state, 'timestamp', 'at', '动画帧需要有效的单调时钟。');
        if (!Number.isSafeInteger(action.epoch) || action.epoch < 0) {
          return error(state, 'epoch', 'epoch', '动画帧需要同一轮播放编号。');
        }
        if (action.epoch !== play.epoch || !play.running || !play.visible) return ok(state, { ignored: 'inactive-frame' });
        if (play.anchorMs === null || action.at - play.anchorMs > MAX_FRAME_GAP_MS) {
          const p = controlPlay(play, { anchorMs: action.at }, q);
          return ok(stateWith(state, { play: p }), { ignored: 'reanchor' });
        }
        const dt = action.at - play.anchorMs;
        if (dt <= 0) return ok(state, { ignored: 'non-monotonic' });

        const amassed = play.elapsedMs + dt;
        const crossed = amassed >= q.stepDurationMs;
        const ref = crossed ? Core.advance(q, 1) : q;
        // At speed ≤2, one allowed frame advances by ≤1/2 of an edge duration.
        const p = controlPlay(play, { anchorMs: action.at, elapsedMs: crossed ? amassed - q.stepDurationMs : amassed }, ref);
        return ok(stateWith(state, { q: ref, play: p }), { advanced: crossed });
      }
      case 'draftAdd': {
        if (!token(action.node)) return error(state, 'unknown_node', 'node', '请选择图上真实存在的位置。');
        if (state.draft.path.length >= route.length + 1) return error(state, 'path_length', 'node', '最多画一圈；请先撤回一步。');
        // Wrong guesses are permitted in the draft; they are not physiological links.
        return ok(stateWith(state, { draft: draft([...state.draft.path, action.node]) }));
      }
      case 'draftBack': {
        if (state.draft.path.length <= 1) return ok(state);
        return ok(stateWith(state, { draft: draft(state.draft.path.slice(0, -1)) }));
      }
      case 'draftReset': {
        return ok(stateWith(state, { draft: draft([start]) }));
      }
      case 'draftCheck': {
        const closed = own(action, 'closed') ? action.closed : true;
        if (typeof closed !== 'boolean') return error(state, 'closed', 'closed', '请选择只核当前段或核完整一圈。');
        const last = Core.checkRoute(state.draft.path, { closed });
        return ok(stateWith(state, { draft: draft(state.draft.path, last) }));
      }
      default:
        throw new TypeError('Unreachable classroom action');
    }
  }

  // Opt-in independent teaching view only. Both states must come from this
  // session factory. A return restores the exact existing immutable draft,
  // never a supplied path, old scientific trace, camera or playback phase.
  function startWithDraft(state,node,parked){
    if(!knownStates.has(state))return error(state,'state',null,'没有有效的课堂状态。');
    if(!knownStates.has(parked)||parked.start!==node||parked.draft.path[0]!==node)
      return error(state,'draft_origin','node','只可恢复该起点的原课堂草稿。');
    const next=reduce(state,{type:'startAt',node});
    return next.ok?ok(stateWith(next.state,{draft:parked.draft})):next;
  }

  return Object.freeze({ initial, reduce, startWithDraft, MAX_FRAME_GAP_MS });
});
