/* One wall-clock transport for both reaction groups. No DOM or chemistry dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory(root);
  else if (typeof define === 'function' && define.amd) define([], () => factory(root));
  else root.ReactionRateClock = factory(root);
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  const MAX = 120;
  const FRAME_MS = 1000 / 30;
  const SPEEDS = new Set([1, 4, 10]);
  const noop = () => {};
  const validNumber = (value) => {
    if (typeof value === 'string') {
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) return null;
      value = Number(value);
    }
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  };
  const clamp = (value) => Math.max(0, Math.min(MAX, value));
  const defaults = {
    now: typeof root.performance?.now === 'function' ? root.performance.now.bind(root.performance) : Date.now,
    request: typeof root.requestAnimationFrame === 'function' && typeof root.cancelAnimationFrame === 'function'
      ? root.requestAnimationFrame.bind(root) : cb => root.setTimeout(cb, 16),
    cancel: typeof root.requestAnimationFrame === 'function' && typeof root.cancelAnimationFrame === 'function'
      ? root.cancelAnimationFrame.bind(root) : handle => root.clearTimeout(handle)
  };

  function create(options = {}) {
    const { onTime = noop, onStatus = noop, request = defaults.request,
      cancel = defaults.cancel, now = defaults.now } = options;
    for (const callback of [onTime, onStatus, request, cancel, now]) {
      if (typeof callback !== 'function') throw new TypeError('Clock hooks must be functions.');
    }
    let latestWall = -Infinity;
    const wallNow = () => {
      const wall = now();
      // A nonmonotonic test hook or a system clock change must not turn the simulation back.
      if (Number.isFinite(wall)) latestWall = Math.max(latestWall, wall);
      else if (!Number.isFinite(latestWall)) latestWall = 0;
      return latestWall;
    };
    let anchorWall = wallNow();
    let anchorTime = 0;
    let running = false;
    let speed = 4;
    let dead = false;
    let scheduled = null;
    let sentTime = 0;
    let sentAt = anchorWall;

    const timeAt = (wall) => running ? clamp(anchorTime + (wall - anchorWall) * speed / 1000) : anchorTime;
    const state = (time) => Object.freeze({ time, running, speed });

    function publish(time, wall, force) {
      if (dead || time === sentTime || (!force && wall - sentAt + 0.1 < FRAME_MS)) return;
      sentTime = time;
      sentAt = wall;
      onTime(time, state(time));
    }
    function status(time) {
      if (!dead) onStatus(state(time));
    }
    function stopFrame() {
      const ticket = scheduled;
      scheduled = null;
      if (ticket) cancel(ticket.id);
    }
    function park(time, wall) {
      running = false;
      anchorTime = time;
      anchorWall = wall;
      stopFrame();
    }
    function advance(wall) {
      const time = timeAt(wall);
      if (running && time === MAX) {
        park(MAX, wall);
        publish(MAX, wall, true);
        status(MAX);
      }
      return time;
    }
    function frame() {
      if (dead || !running || scheduled) return;
      const ticket = {};
      scheduled = ticket;
      ticket.id = request(() => {
        if (dead || scheduled !== ticket) return;
        scheduled = null;
        const wall = wallNow();
        const time = timeAt(wall);
        if (time === MAX) advance(wall);
        else publish(time, wall, false);
        frame();
      });
    }

    function getState() {
      const wall = wallNow();
      advance(wall);
      return state(timeAt(wall));
    }
    function go(value, wall) {
      const wasRunning = running;
      anchorTime = clamp(value);
      anchorWall = wall;
      if (anchorTime === MAX) park(MAX, wall);
      publish(anchorTime, wall, true);
      if (wasRunning !== running) status(anchorTime);
      else frame();
      return true;
    }
    function seek(value) {
      const n = validNumber(value);
      return !dead && n !== null ? go(n, wallNow()) : false;
    }
    function start() {
      if (dead || running || anchorTime === MAX) return false;
      anchorWall = wallNow();
      sentAt = anchorWall;
      running = true;
      status(anchorTime);
      frame();
      return true;
    }
    function pause() {
      if (dead || !running) return false;
      const wall = wallNow();
      const current = timeAt(wall);
      park(current, wall);
      publish(current, wall, true);
      status(current);
      return true;
    }
    // Hidden pages, lost views, and focus changes can arrive after RAF
    // has stalled. Park at the last published sample, not unseen wall time.
    function suspend() {
      if (dead || !running) return false;
      park(sentTime, wallNow());
      status(anchorTime);
      return true;
    }
    function setSpeed(value) {
      const n = validNumber(value);
      if (dead || !SPEEDS.has(n) || n === speed) return false;
      const wall = wallNow();
      const time = timeAt(wall);
      anchorTime = time;
      anchorWall = wall;
      speed = n;
      if (time === MAX) park(MAX, wall);
      publish(time, wall, true);
      status(time);
      return true;
    }
    function step(delta = 1) {
      const n = validNumber(delta);
      if (dead || n === null) return false;
      const wall = wallNow();
      return go(timeAt(wall) + n, wall);
    }
    function reset() {
      if (dead) return false;
      const wasRunning = running;
      const wall = wallNow();
      park(0, wall);
      publish(0, wall, true);
      if (wasRunning) status(0);
      return true;
    }
    function destroy() {
      if (dead) return false;
      const wall = wallNow();
      dead = true;
      park(timeAt(wall), wall);
      return true;
    }
    return Object.freeze({ getState, seek, start, pause, suspend, setSpeed, step, reset, destroy });
  }

  return Object.freeze({ create });
});
