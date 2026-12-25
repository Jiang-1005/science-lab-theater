/* Native convex-lens bench. Geometry and the dock share this snapshot, with
 * lengths in the original classroom cm. This module has no scene or DOM. */
(function (g, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else g.ScienceLiveLensSession = api;
})(globalThis, function () {
  'use strict';

  const controls = Object.freeze(['f', 'u', 's', 'h']);
  const scaleLabels = Object.freeze({ enlarged: '放大', equal: '等大', reduced: '缩小' });
  function immutable(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const part of Object.values(value)) immutable(part);
      Object.freeze(value);
    }
    return value;
  }

  function magnificationText(n) {
    if (!Number.isFinite(n)) return '—';
    let reading = n.toFixed(2);
    // The 1.00× display is equality, not a third class spanning either side
    // of 2F. Add digits or use an inequality; never falsify that distinction.
    if (n !== 1 && Number(reading) === 1) {
      reading = n.toFixed(4);
      if (Number(reading) === 1) {
        reading = n.toFixed(6);
        if (Number(reading) === 1) return n < 1 ? '＜1×' : '＞1×';
      }
    }
    return (n === Number(reading) ? '' : '约 ') + reading + '×';
  }

  function positionText(q, railMax) {
    if (q.kind === 'parallel') return '无有限位置';
    const d = Math.abs(q.v), side = q.v < 0 ? '左' : '右';
    if (d > 1000) return side + ' ＞1000 cm';
    if (q.reach === 'beyond' && d > railMax && d < railMax + .05)
      return '右侧略超 ' + railMax + ' cm';
    const shown = String(Number(d.toFixed(2)));
    return side + (Number(shown) === d ? ' ' : ' 约 ') + shown + ' cm';
  }

  function receiverLabel(screen) {
    switch (screen.status) {
      case 'no-finite-image': return '没有有限像';
      case 'virtual-unprojectable': return '接不到虚像';
      case 'real-outside-rail': return '像在导轨外';
      case 'near-image-plane':
        return screen.placement === 'after' ? '略过像面，未完全合焦' : '接近像面，未完全合焦';
      case 'out-of-focus': return '未对焦';
      case 'focused-cropped': return '已对焦，像部分超屏';
      case 'focused-whole': return '已对焦';
      default: return '—';
    }
  }

  function create(core, rules) {
    if (typeof core?.solve !== 'function' || typeof rules?.solve !== 'function' ||
        !core.defaults || !controls.every(key => rules.limits?.[key]) || !rules.apparatus)
      throw new TypeError('Lens session requires the original ImagingCore and ImagingParameters.');

    // ImagingParameters calls ImagingCore, then decides placement and the
    // finite screen hits. Never fall back to the defensive input clamping
    // in ImagingCore or recompute the underlying thin-lens solution here.
    const original = rules.solve(core.defaults);
    if (!original?.ok) throw new Error('Original convex-lens defaults could not be solved.');
    let run = original, light = false, guides = false, state;
    function publish(error = null) {
      const {params, solution, screen, foci} = run;
      immutable(solution); // Original core intentionally returns mutable trace arrays.
      const n = Number.isFinite(solution.m) ? Math.abs(solution.m) : null;
      const scale = n === null ? null : n === 1 ? 'equal' : n > 1 ? 'enlarged' : 'reduced';
      const theory = Object.freeze({
        kind: solution.kind, reach: solution.reach, side: n === null ? null : solution.v < 0 ? 'left' : 'right',
        positionCm: solution.v, distanceCm: n === null ? null : Math.abs(solution.v),
        imageHeightCm: solution.height, magnification: solution.m,
        scale, scaleLabel: scale === null ? null : scaleLabels[scale],
        positionText: positionText(solution, rules.limits.s.max), magnificationText: magnificationText(n)
      });
      // screen.frame is the ideal contour at v, even when the screen is
      // not there. Expose a receiver contour only at the actual image plane.
      const frame = screen.exactPlane ? screen.frame : null;
      const receiver = Object.freeze({
        status: screen.status, label: receiverLabel(screen), placement: screen.placement,
        positionCm: params.s, offsetCm: screen.offsetCm, exactPlane: screen.exactPlane,
        canAlign: screen.canAlign, alignPositionCm: screen.alignPosition,
        halfSizeCm: rules.apparatus.screenHalf, rimCm: rules.apparatus.screenRim,
        samples: screen.samples, frame, cropped: frame?.cropped ?? null
      });
      state = Object.freeze({params, solution, screen, foci, light, guides, theory, receiver, error});
      return state;
    }
    const clear = () => state.error ? publish() : state;
    const reject = (field, code, message) => publish(Object.freeze({field, code, message}));

    function commit(changes, firstField) {
      const next = rules.solve({...run.params, ...changes});
      if (!next.ok) return reject(next.field ?? firstField, next.code, next.message);
      if (controls.every(key => next.params[key] === run.params[key])) return clear();
      run = next;
      return publish();
    }

    function dispatch(action, value) {
      if (controls.includes(action)) return commit({[action]: value}, action);
      switch (action) {
        case 'parameters': {
          // The original apply button commits its two fields together:
          // missing is invalid, not an instruction to keep the old value.
          const field = key => value && typeof value === 'object' && !Array.isArray(value) &&
            Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined;
          return commit({f: field('f'), h: field('h')}, 'f');
        }
        case 'align':
          if (!light) return reject('s', 'light-off', '请先点亮光路。');
          if (!run.screen.canAlign) return reject('s', 'no-image-plane-on-rail', '导轨上没有可对准的实像面。');
          return commit({s: run.screen.alignPosition}, 's');
        case 'light':
        case 'guides': {
          const was = action === 'light' ? light : guides;
          const next = value === undefined ? !was : value;
          if (typeof next !== 'boolean') return reject(action, 'invalid-toggle', '请选择开启或关闭。');
          if (next === was) return clear();
          if (action === 'light') light = next;
          else guides = next;
          return publish();
        }
        case 'reset':
          // Same as the original classroom reset: restore apparatus
          // settings without changing whether the teacher lit the bench.
          if (run === original) return clear();
          run = original;
          return publish();
        default:
          return state;
      }
    }

    publish();
    return Object.freeze({getState: () => state, dispatch});
  }

  return Object.freeze({create});
});
