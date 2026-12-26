/* Gestures for the experiment's single shared camera. Never reads experiment data. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory(root);
  else if (typeof define === 'function' && define.amd) define([], () => factory(root));
  else root.ReactionRateOrbit = factory(root);
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  const freeze = Object.freeze;
  const defaults = freeze({ azimuth: 344, elevation: 23, zoom: 1, allowCrop: false });
  const zoomRange = freeze([.71, 2.55]);
  const [minZoom, maxZoom] = zoomRange;
  const minPinchDistance = 12;
  const turnPerPixel = .45;
  const keyAngle = 12;
  const keyZoom = 1.17;
  const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const equal = (a, b) => a.azimuth === b.azimuth && a.elevation === b.elevation &&
    a.zoom === b.zoom && a.allowCrop === b.allowCrop;
  const prevent = (event) => { if (event.cancelable !== false) event.preventDefault?.(); };
  const hasPoint = (e) => Number.isFinite(e.clientX) && Number.isFinite(e.clientY);

  function mount(canvas, options = {}) {
    const { getCamera, onCamera, enabled = true, anchorZoom = false } = options;
    const orbit = options.orbit || root.BuoyancyOrbit;
    if (!canvas?.addEventListener || !canvas?.removeEventListener || !orbit?.turn ||
        typeof getCamera !== 'function' || typeof onCamera !== 'function') return null;
    const usable = () => typeof enabled === 'function' ? enabled() === true : enabled === true;
    const points = new Map();
    let gesture = null;
    let dead = false;
    const previousTouchAction = canvas.style?.touchAction;
    const previousTabIndex = canvas.tabIndex;
    const addedTabIndex = previousTabIndex < 0 && canvas.hasAttribute?.('tabindex') !== true;
    if (canvas.style) canvas.style.touchAction = 'none';
    if (addedTabIndex) canvas.tabIndex = 0;

    function read(state = getCamera()) {
      const zoom = clamp(finite(state?.zoom, defaults.zoom), minZoom, maxZoom);
      // 'elevation' is the orbit phase [-180,180), NOT the display elevation.
      return orbit.turn({
        azimuth: finite(state?.azimuth, defaults.azimuth),
        elevation: finite(state?.elevation, defaults.elevation),
        zoom, allowCrop: zoom > 1 && state?.allowCrop === true
      });
    }

    // A mounted instrument may open on a different pose than the chemistry bench.
    const homePose = options.homePose == null ? defaults : freeze(read(options.homePose));

    function emit(next, before = read(), pivot) {
      if (equal(next, before)) return false;
      if (anchorZoom) onCamera(freeze(next), pivot);
      else onCamera(freeze(next));
      return true;
    }

    function zoomAt(view, target) {
      const zoom = clamp(target, minZoom, maxZoom);
      return zoom === view.zoom ? view : { ...view, zoom, allowCrop: zoom > 1 };
    }

    function turn(yaw = 0, pitch = 0) {
      if (dead || !usable() || points.size || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return false;
      const state = read();
      return emit(orbit.turn(state, yaw, pitch), state);
    }

    function zoomBy(factor, pivot) {
      if (dead || !usable() || points.size || !Number.isFinite(factor) || factor <= 0) return false;
      const state = read();
      return emit(zoomAt(state, state.zoom * factor), state, pivot);
    }

    function tryCapture(id) {
      if (typeof canvas.setPointerCapture !== 'function') return false;
      try {
        canvas.setPointerCapture(id);
        return canvas.hasPointerCapture?.(id) !== false;
      } catch (_) {
        return false;
      }
    }

    function release(id) {
      try {
        if (canvas.hasPointerCapture?.(id) !== false) canvas.releasePointerCapture?.(id);
      } catch (_) { /* The user agent may already have released this pointer. */ }
    }

    function cancel() {
      const active = [...points.keys()];
      points.clear();
      gesture = null;
      for (const id of active) release(id);
    }

    function reset() {
      if (dead || !usable()) return false;
      cancel();
      return emit(homePose);
    }

    function span() {
      const [first, second] = points.values();
      return second ? Math.max(minPinchDistance, Math.hypot(first.x - second.x, first.y - second.y)) : minPinchDistance;
    }

    function single(point, fromPinch) {
      return { kind: 'rotate', id: point.id, x: point.x, y: point.y, camera: read(), started: fromPinch };
    }

    function down(e) {
      if (dead || !Number.isFinite(e.pointerId) || !hasPoint(e) ||
          points.has(e.pointerId) || points.size >= 2) return;
      if (!usable()) { cancel(); return; }
      const type = e.pointerType || 'mouse';
      const touch = type === 'touch';
      if (!touch && (e.button !== 0 || e.isPrimary === false || e.ctrlKey)) return;
      if (points.size && (!touch || [...points.values()][0].type !== 'touch')) return;
      if (!tryCapture(e.pointerId)) return;
      const p = { id: e.pointerId, type, x: e.clientX, y: e.clientY };
      points.set(p.id, p);
      if (points.size === 2) {
        const [first, second] = points.values();
        const pivot = anchorZoom ? { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 } : undefined;
        gesture = { kind: 'pinch', startSpan: span(), camera: read(), pivot };
      } else {
        gesture = single(p, false);
        try { canvas.focus?.({ preventScroll: true }); }
        catch (_) { try { canvas.focus?.(); } catch (_) { /* Optional enhancement. */ } }
      }
      prevent(e);
    }

    function move(e) {
      const p = points.get(e.pointerId);
      if (dead || !p || !gesture) return;
      if (!usable()) { cancel(); return; }
      if (!hasPoint(e)) return;
      p.x = e.clientX;
      p.y = e.clientY;
      // An optional same-scene instrument may consume one contact's drag.
      // Keep its coordinates for a real second-finger pinch; no synthetic
      // event, capture change or new starting camera is necessary.
      if (gesture.kind!=='pinch'&&options.consumeSingleDrag?.(e)) return;
      if (gesture.kind === 'pinch') {
        const distance = span();
        const requested = gesture.camera.zoom * (distance / gesture.startSpan);
        const next = zoomAt(gesture.camera, requested);
        emit(next, undefined, gesture.pivot);
        // At a limit a small reversing motion responds immediately, rather
        // than requiring the fingers to cross the old pinch overshoot.
        if (gesture?.kind === 'pinch' && (requested < minZoom || requested > maxZoom)) {
          gesture.startSpan = distance;
          gesture.camera = next;
        }
      } else {
        const dx = p.x - gesture.x;
        const dy = p.y - gesture.y;
        const slop = p.type === 'touch' ? 5 : 3;
        if (gesture.started || Math.hypot(dx, dy) >= slop) {
          gesture.started = true;
          emit(orbit.turn(gesture.camera, -dx * turnPerPixel, dy * turnPerPixel));
        }
      }
      prevent(e);
    }

    function up(e) {
      if (!points.has(e.pointerId)) return;
      move(e); // Some devices deliver the last position only with pointerup.
      if (!points.has(e.pointerId)) return;
      points.delete(e.pointerId);
      const [remaining] = points.values();
      gesture = remaining ? single(remaining, true) : null;
      release(e.pointerId);
    }

    function lost(e) {
      if (points.has(e.pointerId)) cancel(); // No invented motion on cancel/capture loss.
    }

    const modified = (event) => event.ctrlKey || event.metaKey || event.altKey;
    function wheel(e) {
      if (dead || !usable() || points.size || modified(e) || !Number.isFinite(e.deltaY) || e.deltaY === 0) return;
      const pageHeight = finite(canvas.clientHeight, 400) || 400;
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pageHeight : 1;
      const dy = clamp(e.deltaY * scale, -240, 240);
      const pivot = anchorZoom && hasPoint(e) ? { x: e.clientX, y: e.clientY } : undefined;
      if (zoomBy(Math.exp(-dy * .0036), pivot)) prevent(e);
    }

    function key(e) {
      if (dead || !usable() || points.size || modified(e)) return;
      const degrees = keyAngle * (e.shiftKey ? 2 : 1);
      switch (e.key) {
        case 'ArrowLeft': turn(-degrees, 0); break;
        case 'ArrowRight': turn(degrees, 0); break;
        case 'ArrowUp': turn(0, degrees); break;
        case 'ArrowDown': turn(0, -degrees); break;
        case '+':
        case '=': zoomBy(keyZoom); break;
        case '-':
        case '−': zoomBy(1 / keyZoom); break;
        case 'Home': reset(); break;
        default: return;
      }
      prevent(e);
    }

    const nonPassive = { passive: false };
    const events = [
      ['pointerdown', down], ['pointermove', move], ['pointerup', up],
      ['pointercancel', lost], ['lostpointercapture', lost],
      ['wheel', wheel, nonPassive], ['keydown', key]
    ];
    for (const [name, handler, listenerOptions] of events) canvas.addEventListener(name, handler, listenerOptions);

    function destroy() {
      if (dead) return;
      dead = true;
      cancel();
      for (const [name, handler, listenerOptions] of events) canvas.removeEventListener(name, handler, listenerOptions);
      if (canvas.style) canvas.style.touchAction = previousTouchAction ?? '';
      if (addedTabIndex) {
        if (canvas.removeAttribute) canvas.removeAttribute('tabindex');
        else canvas.tabIndex = previousTabIndex;
      }
    }

    return freeze({ turn, zoomBy, reset, cancel, destroy, hasActiveContacts:()=>points.size>0 });
  }

  return freeze({ mount, defaults, zoomRange });
});
