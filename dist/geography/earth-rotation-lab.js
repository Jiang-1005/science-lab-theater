(() => {
  'use strict';
  const C = globalThis.EarthRotationCore, T = globalThis.ReactionRateClock;
  const Orbit = globalThis.ReactionRateOrbit;
  const Stage = globalThis.EarthRotationStage, Evidence = globalThis.EarthRotationEvidence;
  // A copied link from this stage-only geography picker keeps only its explicit filters.
  const search = globalThis.location?.search;
  const entrance = search && typeof URLSearchParams === 'function' ? new URLSearchParams(search) : null;
  const sequence = [['grade', ['7','8','9']], ['stage', ['middle']], ['subject', ['geography']]];
  if (entrance && !entrance.has('embed') && entrance.getAll('k12').join(',') === 'earth' &&
      sequence.some(([key]) => entrance.has(key)) && sequence.every(([key, allowed]) => {
    const supplied = entrance.getAll(key);
    return supplied.length === 0 || supplied.length === 1 && allowed.includes(supplied[0]);
  })) {
    const back = new URLSearchParams({route:'middle-geography', node:'earth-rotation'});
    for (const [key] of sequence) if (entrance.has(key)) back.set(key, entrance.get(key));
    for (const a of document.querySelectorAll('a[data-er-finder-return]')) {
      a.href = '../learning/routes.html?' + back + '#route-filter';
    }
  }
  const get = id => document.getElementById('er-' + id);
  const canvas = get('canvas'), lab = get('lab'), viewport = get('viewport'), fallback = get('fallback');
  const fault = get('error'), clockFault = get('clock-error');
  const viewButtons = [get('orbit'), get('sun'), get('top')];
  const placeInput = ['a-lon', 'a-lat', 'b-lon', 'b-lat'];
  const gestureButtons = [get('yaw'), get('pitch'), get('view-reset')];
  const phase = { dawn: '晨昏线 · 正进入白昼', dusk: '晨昏线 · 正进入黑夜', noon: '太阳正午', midnight: '太阳午夜', day: '白昼', night: '黑夜' };
  const starter = Object.freeze({ azimuth: 52, elevation: 27, zoom: 1, allowCrop: false });
  let camera = {...starter}, view = 'orbit', stage = null, optics = null;
  let contextLost = false, withheld = false, returnCanvasFocus = false;
  let current = C?.solve(), coords = current && { a: current.paramsExact.a, b: current.paramsExact.b };
  let comparison = C?.series(coords), predicted = null, checked = false, running = false;
  let polarHand = null, movingSite = null, placeTap = null;
  const orbitLabel = canvas.getAttribute('aria-label');
  let draft = false, lastStageFrame = 0, settingTime = false, fullTrigger = null, presentedPose = null, pageAway = false;
  const journal = Evidence?.create?.();
  let saveReceipt = null;
  const observationKey = () => JSON.stringify(current.paramsExact);
  const fields = placeInput.map(get);
  const guesses = [...document.querySelectorAll('[name=er-guess]')];
  const readouts = [0,1].map((_, i) => {
    const card = document.createElement('article');
    const heading = document.createElement('strong');
    heading.textContent = i === 0 ? '甲 · 地方太阳时' : '乙 · 地方太阳时';
    const time = document.createElement('span');
    time.className = 'local-time';
    const place = document.createElement('small'), lon = document.createElement('span'), lat = document.createElement('span');
    place.className='site-location';place.setAttribute('role','group');place.append(lon,lat);place.hidden=true;
    const desc = document.createElement('small');
    card.append(heading, time, place, desc);
    get('readings').append(card);
    return { card, time, desc, place, lon, lat, placeKey:null };
  });

  function showUnavailable(message) {
    canvas.hidden = true; fallback.hidden = false;
    fallback.textContent = message;
    get('stage-note').hidden = true;
    get('gesture').hidden = true;
    [...viewButtons,...gestureButtons,get('grid'),get('rays')].forEach(el => { el.disabled = true; });
    get('camera-angle').textContent = '';
    syncSwap();
  }
  function noStage() {
    releasePolar(); cancelPlace();optics?.cancel();
    stage?.destroy?.(); stage = null; contextLost = false; withheld = false; returnCanvasFocus = false; presentedPose = null;
    showUnavailable('当前设备未能开启 3D。仍可调节两个地点和参考时刻，用下方时间轴观察昼夜。');
  }
  if (!current?.ok || !T) {
    noStage();
    fallback.textContent = '未能载入地球自转模型。请重新加载页面。';
    for (const el of lab.querySelectorAll('input,button,select')) el.disabled = true;
    return;
  }

  try { stage = Stage?.create?.(canvas) || null; } catch (_) { stage = null; }
  if (!stage) noStage();

  function visibleAngle() {
    if (!stage || contextLost || withheld || view !== 'orbit') return '';
    const deg = n => Math.round((n + 360) % 360) % 360;
    return '独立机位 · 水平 ' + deg(camera.azimuth) + '° · 竖转 ' + deg(camera.elevation) + '°';
  }
  function observationVisible() {
    // A collapsed lesson or pagehide can precede the browser's later
    // resize/visibility notification. The visible non-3D fallback still
    // permits a teacher to observe the same two clocks and time axis.
    const surface = stage && !contextLost && !withheld ? canvas : fallback;
    const a = viewport.getBoundingClientRect(), b = surface.getBoundingClientRect();
    return !pageAway && !document.hidden && !viewport.hidden && !surface.hidden &&
      a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0;
  }
  function parkLesson() {
    releasePolar();cancelPlace();clock.suspend();
  }
  // Keep the same authored globe and camera when an actual frame was
  // refused. The existing time axis stays an independent visible lesson.
  function parkStage(lost=false) {
    if (!stage) return;
    const first=!withheld;
    if (first) returnCanvasFocus=document.activeElement===canvas;
    withheld=true; contextLost ||= lost;
    stage.invalidatePresentation?.(); presentedPose=null;
    releasePolar();cancelPlace();optics?.cancel();
    if (lastStageFrame) {cancelAnimationFrame(lastStageFrame);lastStageFrame=0;}
    if (first) clock.suspend();
    showUnavailable('三维地球已暂停。可继续用时间轴观察，图形恢复后会回到当前时刻。');
  }
  function restoreStage() {
    if (!withheld) return;
    withheld=false;fallback.hidden=true;get('stage-note').hidden=false;
    showGesture();
    [...viewButtons,get('grid'),get('rays')].forEach(el=>{el.disabled=false;});
    gestureButtons.forEach(el=>{el.disabled=view!=='orbit';});
    if (returnCanvasFocus&&(!document.activeElement||document.activeElement===document.body||document.activeElement===canvas))
      canvas.focus({preventScroll:true});
    returnCanvasFocus=false;
  }
  function deviceReady() {
    if (!stage||contextLost||withheld||canvas.hidden||document.hidden) return false;
    if (stage.hasPresented?.()===false) stagePresent();
    return !!stage&&!contextLost&&!withheld&&!canvas.hidden&&stage.hasPresented?.()!==false;
  }
  function observationReady() {
    if (observationVisible()) {
      // If the old visible device lost its receipt before the queued
      // transport, retire that frame before it samples unseen wall time.
      if (stage&&!contextLost&&!withheld&&!deviceReady()) return false;
      return true;
    }
    parkLesson();return false;
  }
  function stageDraw() {
    if (!stage || contextLost || !current || !observationVisible()) return;
    try {
      // A previously withheld canvas is laid out only for this immediate
      // attempt, and hidden again if the renderer cannot submit it.
      if (withheld) canvas.hidden=false;
      if (stage.render({ solution: current, camera, view, movingSite, showGrid:get('grid').checked, showRays:get('rays').checked }) === false) {
        if (stage.hasPresented) parkStage(stage.hasLostContext?.()===true);else noStage();
        return;
      }
      presentedPose = drawnPose();restoreStage();
      get('camera-angle').textContent = visibleAngle();
    } catch (_) { if(stage?.hasLostContext?.()===true)parkStage(true);else noStage(); }
  }
  function stageSoon() {
    if (lastStageFrame) return;
    const scheduled = requestAnimationFrame(() => {
      if (lastStageFrame !== scheduled) return;
      lastStageFrame = 0;
      stageDraw();
    });
    lastStageFrame = scheduled;
  }

  function stagePresent() {
    if (lastStageFrame) { cancelAnimationFrame(lastStageFrame); lastStageFrame = 0; }
    stageDraw();
  }

  function referenceLabel(snap) {
    // Derive the display from exact accepted hours, even when IEEE rounds up.
    if (snap.paramsExact.referenceHour === '24') return '24:00';
    const p = snap.paramsExact.referenceHour.split('/');
    const minutes = p.length === 2 ? Number(BigInt(p[0]) * 60n / BigInt(p[1]))
      : (() => {
        const [whole,fraction=''] = p[0].split('.');
        return Number(BigInt(whole || 0) * 60n + BigInt(fraction || 0) * 60n / (10n ** BigInt(fraction.length)));
      })();
    return String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0');
  }
  function evidenceDraw() {
    if (!Evidence?.render) return;
    Evidence.render(get('evidence'),{ solution:current, series:comparison, prediction:predicted, checked, records:journal?.getRecords?.() || [], showMethod:false });
  }
  function draw({submitted=false}={}) {
    // A save/duplicate confirmation belongs to one exact observed time and
    // site pair; the notebook survives transport, but its confirmation does not.
    if (saveReceipt !== null && saveReceipt !== observationKey()) {
      saveReceipt = null;
      get('evidence-status').textContent = '';
    }
    // The precision beside the main scrubber belongs to the same
    // reference instant as the detailed evidence. Whole minutes remain
    // compact; an omitted sub-millisecond part is explicitly approximate.
    const exactHours = current.paramsExact.referenceHour;
    const precise = Evidence?.referenceClock?.(exactHours);
    const ref = precise ? (precise.exact ? precise.text : '≈ '+precise.text) : referenceLabel(current);
    const spokenRef = precise?.label ?? ref;
    const output = get('time-now');
    output.value = ref;
    output.textContent = ref;
    output.dataset.exactHours = exactHours;
    output.setAttribute('title',spokenRef+'（精确参考小时 '+exactHours+'）');
    output.setAttribute('aria-label','参考太阳时 '+spokenRef);
    const bar = get('time');
    bar.value = String(current.referenceHour);
    // The native range snaps to its coarse detents, but a manually entered
    // instant just inside the reference day is not its start/end. Keep a
    // reachable adjacent thumb when native rounding would swallow Home/End.
    const thumb = Number(bar.value), detent = Number(bar.getAttribute('step'));
    if (detent > 0 && thumb === 0 && current.paramsExact.referenceHour !== '0') bar.value = String(detent);
    else if (detent > 0 && thumb === 24 && current.paramsExact.referenceHour !== '24') bar.value = String(24 - detent);
    bar.setAttribute('aria-valuetext',spokenRef);
    for (const [i, name] of ['a','b'].entries()) {
      const g = current.groups[name], r = readouts[i], angle = g.solarAltitude;
      const angleText = Math.abs(angle) > 0 && Math.abs(angle) < .05 ? (angle > 0 ? '略高于 0°' : '略低于 0°') : angle.toFixed(1) + '°';
      r.card.dataset.phase = g.status;
      const local = Evidence?.localDisplay?.(g);
      const visibleClock = local?.text ?? g.localClock;
      r.time.textContent = visibleClock;
      if(visibleClock !== g.localClock)r.time.setAttribute('data-subsecond','');
      else r.time.removeAttribute('data-subsecond');
      const localLabel=local?.label ?? g.localClock;
      r.time.setAttribute('title',localLabel+'（精确地方小时 '+g.localHourExact+'）');
      r.time.setAttribute('aria-label','地方太阳时 '+localLabel);
      // Keep the two applied locations visible next to their clocks. A
      // time-only change must not repaint the fixed coordinates.
      const site=current.paramsExact[name],placeKey=site.longitude+'|'+site.latitude;
      if(r.placeKey!==placeKey){
        r.placeKey=placeKey;
        const place=Evidence?.locationDisplay?.(site);r.place.hidden=!place;
        if(place){
          r.lon.textContent=place.longitude;r.lat.textContent=place.latitude;
          r.place.setAttribute('title',place.label);r.place.setAttribute('aria-label',place.label);
        }
      }
      r.desc.textContent = phase[g.status] + ' · 太阳高度 ' + angleText;
    }
    evidenceDraw();
    // A published clock value and its lit/hidden sites belong to one paint.
    if (!submitted) stagePresent();
  }
  const clock = T.create({
    // Guard the actual queued callback, not only later lifecycle events.
    // Suspend before the transport samples wall time or reaches an unseen
    // 24:00, retaining precisely the last published observation.
    request: fn => requestAnimationFrame(stamp => { if (observationReady()) fn(stamp); }),
    onTime(t) {
      if (settingTime) return;
      const out = C.solve({ ...coords, referenceHour:String(t / 5) });
      if (out.ok) { current = out; draw(); }
    },
    onStatus(state) {
      running = state.running;
      get('run').textContent = running ? '暂停自转' : '开始自转';
      if (!running && !settingTime) evidenceDraw();
      syncSwap();
    }
  });

  function error(el,input,message) {
    if (input) input.setAttribute('aria-invalid','true');
    el.textContent = message; el.hidden = false;
  }
  function clearError(el,inputs) {
    el.hidden = true; el.textContent = '';
    for (const input of inputs) input.removeAttribute('aria-invalid');
  }
  function seekHours(raw, hand=false) {
    if (!hand) {releasePolar();cancelPlace();}
    const next = C.solve({...coords,referenceHour:raw});
    if (!next.ok) { error(clockFault,get('time-input'),next.message); return false; }
    clearError(clockFault,[get('time-input')]);
    // The exact manual value is authoritative; do not present temporary
    // pause/seek samples from the transport's floating-point seconds.
    settingTime = true;
    try { clock.pause(); clock.seek(next.referenceHour * 5); }
    finally { settingTime = false; }
    current = next;
    draw();
    return true;
  }
  function pullPlaces() {
    return {a:{longitude:get('a-lon').value,latitude:get('a-lat').value},b:{longitude:get('b-lon').value,latitude:get('b-lat').value}};
  }
  function writePlaces() {
    for (let i=0;i<fields.length;i++) {
      const [key, field] = placeInput[i].split('-');
      fields[i].value = current.paramsExact[key][field === 'lat' ? 'latitude' : 'longitude'];
    }
  }
  const meridian = longitude => longitude === '-180' ? '180' : longitude;
  function originalNoonQuestion(before, after) {
    return ['a','b'].every(k => meridian(before.paramsExact[k].longitude) === meridian(after.paramsExact[k].longitude));
  }
  function canSwap() {
    const a=current?.paramsExact?.a,b=current?.paramsExact?.b;
    const commonMeridian=a&&b&&(a.longitude===b.longitude||[a.longitude,b.longitude].every(x=>x==='180'||x==='-180'));
    return !!(get('settings').open&&observationVisible()&&document.hasFocus?.()!==false&&!draft&&!running&&!movingSite&&!placeTap&&!polarHand&&
      !optics?.hasActiveContacts?.()&&a&&b&&(!commonMeridian||a.latitude!==b.latitude));
  }
  function syncSwap() { get('swap').disabled=!canSwap(); }
  // Only the new explicit exchange uses a fresh actual frame before
  // publication. The original form, globe tap and lawful 2D stay unchanged.
  function presentSwap(next) {
    if (!canSwap()) return null;
    if (!stage||contextLost||withheld) return {submitted:false};
    if (!deviceReady()||!canSwap()) return null;
    const model=stage,base=current,eye=camera,mode=view,grid=get('grid').checked,rays=get('rays').checked;
    const scope=()=>canSwap()&&model===stage&&base===current&&eye===camera&&mode===view&&
      !contextLost&&!withheld&&get('grid').checked===grid&&get('rays').checked===rays;
    if (lastStageFrame) {cancelAnimationFrame(lastStageFrame);lastStageFrame=0;}
    let shown=false;
    try {shown=model.render({solution:next,camera:eye,view:mode,movingSite:null,showGrid:grid,showRays:rays})===true;}
    catch (_) {}
    if (!scope()) {if(observationVisible())stagePresent();return null;}
    if (!shown||model.hasPresented?.()!==true) {
      parkStage(model.hasLostContext?.()===true);return null;
    }
    presentedPose=drawnPose();return {submitted:true};
  }
  function applyPlaces(sim, resetQuestion = false, exchange = false) {
    releasePolar();cancelPlace(); clock.pause();
    const next = C.solve({...sim, referenceHour:current.paramsExact.referenceHour});
    if (!next.ok) {
      const names = next.field.split('.');
      const bad = names.length === 2 ? get(names[0] + (names[1] === 'latitude' ? '-lat':'-lon')) : null;
      error(fault,bad,next.message); bad?.focus(); return false;
    }
    const publication=exchange?presentSwap(next):{submitted:false};
    if(!publication)return false;
    // A noon-order prediction belongs to the two applied meridians, not to
    // different sites that reuse the A/B names. Latitude and the view time
    // don't move either local noon on this ideal equinoctial clock.
    if (resetQuestion || !originalNoonQuestion(current,next)) {
      predicted = null;
      for (const choice of guesses) choice.checked = false;
    }
    current = next;
    coords = {a:next.paramsExact.a,b:next.paramsExact.b};
    comparison = C.series(coords);
    writePlaces(); draft = false;
    get('params-status').textContent = '地点已更新。';
    checkLocks();
    clearError(fault,fields);
    checked = false;
    if (saveReceipt === null || saveReceipt !== observationKey()) {
      saveReceipt = null;
      get('evidence-status').textContent = '';
    }
    draw(publication);
    return true;
  }
  function checkLocks() {
    showGesture();
    get('store').disabled = !journal || draft;
    get('check').disabled = !predicted || draft;
    for (const choice of guesses) choice.disabled = draft;
    get('clear').disabled = !journal?.getRecords?.().length;
    for (const el of [get('run'),get('step'),get('home-time')]) el.disabled = draft;
    get('time').disabled = draft;
    get('seek').disabled = draft;
    syncSwap();
  }
  // Drafting pauses at the shown frame, not an unpainted transport sample.
  fields.forEach(el => el.addEventListener('input', () => {
    releasePolar();cancelPlace(); clock.suspend();
    draft = true;
    clearError(fault, fields);
    get('params-status').textContent = '地点还没应用，画面仍是上一组。';
    checkLocks();
  }));
  get('form').addEventListener('submit', e => { e.preventDefault(); applyPlaces(pullPlaces()); });
  get('reset').addEventListener('click', () => { if (applyPlaces({a:C.defaults.a,b:C.defaults.b},true)) seekHours('6'); });
  get('settings').addEventListener('toggle', syncSwap);
  get('swap').addEventListener('click', () => {
    if (get('swap').disabled||!canSwap()) return;
    const a=current.paramsExact.a,b=current.paramsExact.b;
    if (applyPlaces({a:b,b:a},false,true)) get('params-status').textContent='甲乙已交换；参考时刻和原记录不变。';
  });
  get('time').addEventListener('input', e => seekHours(e.target.value));
  get('time').addEventListener('keydown', e => {
    if (draft || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const up=e.key==='ArrowRight'||e.key==='ArrowUp', down=e.key==='ArrowLeft'||e.key==='ArrowDown';
    if (!up&&!down&&e.key!=='Home'&&e.key!=='End') return;
    // This slider's authored step is 0.05 h. Its native thumb rounds a
    // manually typed fraction before a key press: 5.99 h appears at 6.00.
    // Step from the actual published reference, so an arrow cannot skip
    // dawn, solar noon, dusk or the first/last reachable 3-minute mark.
    if (Number(e.currentTarget.step)!==.05) return;
    const [head,den]=current.paramsExact.referenceHour.split('/'),[whole,frac='']=head.split('.');
    const d=den?BigInt(den):10n**BigInt(frac.length),n=den?BigInt(head):BigInt(whole+frac);
    const perHour=20n,max=24n*perHour,at=n*perHour;
    let tick=e.key==='Home'?0n:e.key==='End'?max:up?at/d+1n:(at+d-1n)/d-1n;
    tick=tick<0n?0n:tick>max?max:tick;
    e.preventDefault();
    // At an already published endpoint, the old native key changed no
    // value. Do not unexpectedly cancel playback or a pending interaction.
    if (tick*d!==at) seekHours(String(tick)+'/'+String(perHour));
  });
  get('clock-form').addEventListener('submit', e => { e.preventDefault(); if (!draft) seekHours(get('time-input').value); });
  get('time-input').addEventListener('input', () => { releasePolar();cancelPlace(); clock.suspend(); clearError(clockFault,[get('time-input')]); });
  get('speed').addEventListener('change', e => {
    observationReady(); // Changing speed cannot sample an unseen clock.
    clock.setSpeed(e.target.value);
  });
  get('home-time').addEventListener('click', () => seekHours('6'));
  get('step').addEventListener('click', () => {
    const p = current.paramsExact.referenceHour.split('/');
    const d = p.length === 2 ? BigInt(p[1]) : 10n ** BigInt(p[0].split('.')[1]?.length || 0);
    const n = p.length === 2 ? BigInt(p[0]) : BigInt(p[0].replace('.',''));
    seekHours(n + d >= 24n * d ? '24' : String(n + d) + '/' + String(d));
  });
  get('run').addEventListener('click', () => {
    if (!observationReady()) return;
    releasePolar();cancelPlace();
    // A Pause click can reach the endpoint; it must not then start a new day.
    if (clock.pause()) return;
    if (current.paramsExact.referenceHour === '24') seekHours('0');
    else if (current.referenceHour === 24) { seekHours('24'); return; }
    clock.start();
  });
  // Leaving the lesson is not the teacher pressing Pause: keep the last
  // displayed orientation and clocks instead of consuming unseen wall time.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) parkLesson();
    else if (observationVisible()) stageSoon();
    syncSwap();
  });
  // The same-origin Finder can also hide a frame without changing document visibility.
  document.addEventListener('science-walk-earth-hide', parkLesson);
  // A cached page may leave and return without a useful visibilitychange
  // callback between its two animation frames. Do not carry its old run.
  window.addEventListener('pagehide', () => { pageAway = true; parkLesson(); syncSwap(); });
  window.addEventListener('pageshow', () => { pageAway = false; if (observationVisible()) stageSoon(); syncSwap(); });

  function switchView(next) {
    releasePolar();cancelPlace(); optics?.cancel();
    view = next;
    showGesture();
    ['orbit','sun','top'].forEach((key,i) => viewButtons[i].setAttribute('aria-pressed',String(key === next)));
    gestureButtons.forEach(el => { el.disabled = !stage || contextLost || withheld || view !== 'orbit'; });
    stageSoon();
  }
  function releasePolar(event){
    if(!polarHand||(event?.pointerId!=null&&event.pointerId!==polarHand.id))return;
    const {id}=polarHand; polarHand=null;
    try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
    syncSwap();
  }
  // A hand-driven reading has minute detents; typed exact times remain the
  // authority on a tap or on reversing all the way to the starting detent.
  function polarTime(exact,delta){
    if(!delta)return exact;
    // Add minute increments to the *exact* start, not its clock caption.
    // Thus a fractional second, a meridian crossing and a whole turn agree.
    const [head,den]=exact.split('/'),[whole,frac='']=head.split('.');
    let d=den?BigInt(den):10n**BigInt(frac.length);
    let n=(den?BigInt(head):BigInt(whole+frac))*60n+d*BigInt(delta);
    d*=60n;const period=24n*d;n=((n%period)+period)%period;
    if(n===0n)return delta>0?'24':'0';
    if(delta%1440===0)return exact;
    let u=n,v=d;while(v){const r=u%v;u=v;v=r;}n/=u;d/=u;
    if(n.toString().length<=61&&d.toString().length<=61)return n+'/'+d;
    // The core's existing public input contract caps fractions at 61 digits.
    // Only if a generated fraction exceeds that budget, keep 60 decimal
    // places. Never trade away an ordinary classroom second to a float.
    const scale=10n**60n,tail=(n%d*scale/d).toString().padStart(60,'0').replace(/0+$/,'');
    return (n/d).toString()+(tail?'.'+tail:'');
  }
  const onTop=()=>view==='top'&&!draft&&deviceReady();
  // Hand-driven time must belong to one primary contact and its sole
  // primary button. A secondary-button chord is not a new polar angle.
  const polarButtonPointer=e=>e.pointerType==='mouse'||e.pointerType==='pen';
  const polarPressedAlone=e=>!Number.isInteger(e.buttons)||e.buttons===1;
  const olderPolar=(e,hand)=>Number.isFinite(e.timeStamp)&&Number.isFinite(hand.stamp)&&e.timeStamp<hand.stamp;
  canvas.addEventListener('pointerdown',e=>{
    if(polarHand){
      if(e.pointerId!==polarHand.id||e.isPrimary===false||e.pointerType!==polarHand.kind||
         (polarHand.buttonOnly&&(e.button>0||!polarPressedAlone(e))))releasePolar();
      return;
    }
    if(!onTop()||!Number.isFinite(e.pointerId)||e.isPrimary===false||e.ctrlKey||e.altKey||
      (e.pointerType!=='touch'&&e.button!==0)||polarButtonPointer(e)&&!polarPressedAlone(e))return;
    const last=stage.polarGrip?.(e.clientX,e.clientY,true);
    if(!last)return;
    try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture(e.pointerId))return;}catch(_){return;}
    clock.suspend();
    const r=canvas.getBoundingClientRect();
    polarHand={id:e.pointerId,kind:e.pointerType,buttonOnly:polarButtonPointer(e),last,exact:current.paramsExact.referenceHour,
      sum:0,delta:0,stamp:Number.isFinite(e.timeStamp)?e.timeStamp:null,
      sx:e.clientX,sy:e.clientY,width:r.width,height:r.height,left:r.left,top:r.top,active:false};
    try{canvas.focus({preventScroll:true});}catch(_){}
    e.preventDefault();
  });
  // The polar clock accepts one physical contact, even if a second touch
  // begins beside the canvas. Keep the last valid detent and let the
  // outside control handle its own event.
  document.addEventListener('pointerdown',e=>{
    const hand=polarHand;
    if(hand?.kind==='touch'&&e.pointerType==='touch'&&e.isPrimary===false&&
       Number.isInteger(e.pointerId)&&e.pointerId>=0&&e.pointerId!==hand.id&&
       Number.isFinite(e.timeStamp)&&(!Number.isFinite(hand.stamp)||e.timeStamp>=hand.stamp)&&
       e.target&&!canvas.contains(e.target)&&canvas.hasPointerCapture?.(hand.id))releasePolar();
  },true);
  function handMove(e){
    const hand=polarHand;
    if(!hand||e.pointerId!==hand.id||olderPolar(e,hand))return;
    // The physical polar grip must still own capture before consuming an angle.
    // A later move/up can precede the notification that ends the gesture.
    if(canvas.hasPointerCapture?.(hand.id)!==true){releasePolar();return;}
    const release=e.type==='pointerup';
    if(e.isPrimary===false||e.pointerType!==hand.kind||
      (release?Number.isInteger(e.button)&&e.button!==0||hand.buttonOnly&&Number.isInteger(e.buttons)&&e.buttons!==0:
        hand.buttonOnly&&(!polarPressedAlone(e)||e.button>0))){
      releasePolar();return;
    }
    const r=canvas.getBoundingClientRect();
    if(!onTop()||Math.abs(r.width-hand.width)>1||Math.abs(r.height-hand.height)>1||Math.abs(r.left-hand.left)>1||Math.abs(r.top-hand.top)>1){releasePolar();return;}
    // Only the current contact's ordered native samples have angular
    // authority. A browser may batch a continuous arc or a trip through
    // the pole. Evaluate each point against the same submitted polar
    // camera; don't turn an invalid intermediate crossing into a chord.
    const path=[];
    if(!release&&Number.isFinite(hand.stamp)&&Number.isFinite(e.timeStamp)){
      let stamp=hand.stamp;
      for(const p of e.getCoalescedEvents?.()??[]){
        if(p.pointerId!==hand.id||p.pointerType!==hand.kind||p.isPrimary!==true||
           !Number.isFinite(p.timeStamp)||p.timeStamp<stamp||p.timeStamp>e.timeStamp)continue;
        if(hand.buttonOnly&&(p.button>0||!polarPressedAlone(p))){releasePolar();return;}
        stamp=p.timeStamp;path.push(p);
      }
    }
    path.push(e);
    if(Number.isFinite(e.timeStamp))hand.stamp=e.timeStamp;
    let consumed=false;
    for(const p of path){
      const next=stage.polarGrip?.(p.clientX,p.clientY);
      if(!next){hand.last=null;continue;} // no fictitious angle across/outside the pole
      if(!hand.active&&Math.hypot(p.clientX-hand.sx,p.clientY-hand.sy)<3)continue;
      hand.active=true;
      const last=hand.last;hand.last=next;
      if(!last)continue;
      const angle=Math.atan2(last.z*next.x-last.x*next.z,last.x*next.x+last.z*next.z);
      if(Math.abs(angle)>Math.PI*.85)continue; // isolated near-diameter jump has no known direction
      hand.sum+=angle;consumed=true;
    }
    // The exact detent advances once after the path has been sampled.
    // Seeking while iterating would retire the frame used by later rays.
    const delta=Math.round(hand.sum*720/Math.PI);
    if(delta!==hand.delta){
      hand.delta=delta;seekHours(polarTime(hand.exact,delta),true);
    }
    if(consumed)e.preventDefault();
  }
  canvas.addEventListener('pointermove',handMove);
  canvas.addEventListener('pointerup',e=>{
    if(polarHand&&e.pointerId===polarHand.id&&olderPolar(e,polarHand))return;
    handMove(e);releasePolar(e);
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(polarHand&&e.pointerId===polarHand.id&&olderPolar(e,polarHand))return;
    releasePolar(e);
  });
  canvas.addEventListener('blur',()=>releasePolar());
  for(const name of ['blur','pagehide'])window.addEventListener(name,()=>releasePolar());
  canvas.addEventListener('keydown',e=>{
    if(!onTop()||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='Escape'&&polarHand){releasePolar();e.preventDefault();return;}
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    clock.suspend();seekHours(polarTime(current.paramsExact.referenceHour,
      e.key==='ArrowRight'?60:-60));e.preventDefault();
  });
  function showGesture(message) {
    syncSwap();
    const guide = get('gesture'), top = view === 'top';
    // Keep the site's saved result in the panel, out of sight during a new pick.
    get('params-status').hidden = !!movingSite;
    guide.hidden = !stage || contextLost || withheld || draft || !(top ? stage.polarGrip : stage.siteContact);
    let label = orbitLabel;
    if (draft) label = '地点待应用，暂不能换地点或拨钟。';
    else if (top) label = '从北极俯视，绕地轴拖动球面。逆时针向东，每15°前进1小时；左右方向键可逐小时倒拨或前拨。';
    else if (view === 'sun') label = '向阳面，点标钉或钟牌（或按 A、B），再点球面移动地点。';
    if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label',label);
    if (guide.hidden) return;
    let text = '点 A 或 B 钟牌，再点球面换地点';
    if (top) text = '绕北极拖动，向东 15° 前进 1 小时';
    else if (movingSite) {
      const site = movingSite === 'a' ? '甲 A' : '乙 B';
      text = message || '已选'+site+' · 点球面放置，点 '+movingSite.toUpperCase()+' 取消';
    }
    guide.dataset.site = movingSite || '';
    if (guide.textContent !== text) guide.textContent = text;
  }
  // Tap a real stud (or its attached letter), then a visible patch of
  // Earth. A drag, a pinch, a rear-side projection or an interrupted tap
  // never writes either site's coordinates. No synthetic camera events.
  function cancelPlace(){
    const t=placeTap;placeTap=null;
    if(t?.owns){try{if(canvas.hasPointerCapture?.(t.id))canvas.releasePointerCapture(t.id);}catch(_){}}
    if(!movingSite){if(t)syncSwap();return;}
    movingSite=null;showGesture();if(stage&&!contextLost&&!withheld)stageSoon();
  }
  const canPlace=()=>stage?.siteContact&&!draft&&(view==='orbit'||view==='sun')&&deviceReady();
  const drawnPose=()=>view==='sun'?'sun':[view,camera.azimuth,camera.elevation,camera.zoom,camera.allowCrop].join('|');
  const fingerBox=()=>{const b=canvas.getBoundingClientRect();return [b.left,b.top,b.width,b.height];};
  const pickSite=id=>{
    if(!canPlace())return;
    if(movingSite===id){cancelPlace();return;}
    // A new A/B choice must not inherit a still-held physical contact.
    clearTap();
    clock.suspend();movingSite=id;
    showGesture();
    stagePresent();
  };
  const clearTap=()=>{
    const t=placeTap;placeTap=null;
    if(t?.owns){try{if(canvas.hasPointerCapture?.(t.id))canvas.releasePointerCapture(t.id);}catch(_){}}
    if(t)syncSwap();
  };
  const siteButtonPointer=e=>e.pointerType==='mouse'||e.pointerType==='pen';
  const sitePressedAlone=e=>!Number.isInteger(e.buttons)||e.buttons===1;
  canvas.addEventListener('pointerdown',e=>{
    if(placeTap){if(e.pointerId!==placeTap.id)clearTap();return;}
    if(!canPlace()||!Number.isFinite(e.pointerId)||e.isPrimary===false||e.altKey||e.ctrlKey||e.metaKey||
       (e.pointerType!=='touch'&&e.button!==0)||siteButtonPointer(e)&&!sitePressedAlone(e))return;
    // The camera target can already have changed while the actual frame
    // still shows its former geography. Do not acquire a placement tap on
    // that departing frame and commit it to the later one on pointerup.
    const pose=drawnPose();
    if(presentedPose!==pose)return;
    const first=stage.siteContact(e.clientX,e.clientY,view,movingSite);if(!first||(!movingSite&&first.kind!=='pin'&&first.kind!=='card'))return;
    const owns=view==='sun';
    if(owns){try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture(e.pointerId))return;}catch(_){return;}}
    placeTap={id:e.pointerId,kind:e.pointerType,site:movingSite,buttonOnly:siteButtonPointer(e),bc:fingerBox(),pose,x:e.clientX,y:e.clientY,first,owns,slop:e.pointerType==='touch'?5:3,
      stamp:Number.isFinite(e.timeStamp)?e.timeStamp:null};
    if(owns)try{canvas.focus({preventScroll:true});}catch(_){}
  });
  // The placed geography is changed only by one uninterrupted primary
  // contact. Retire a chorded tap without abandoning the chosen A/B site.
  const validTap=(e,t,release=false)=>!!t&&canPlace()&&t.site===movingSite&&e.pointerId===t.id&&e.pointerType===t.kind&&
    (release?(!Number.isInteger(e.button)||e.button===0)&&(!t.buttonOnly||!Number.isInteger(e.buttons)||e.buttons===0):
      (!t.buttonOnly||sitePressedAlone(e)&&!(e.button>0)&&
        !e.getCoalescedEvents?.().some(x=>x.button>0||!sitePressedAlone(x))))&&
    canvas.hasPointerCapture?.(t.id)===true&&t.pose===drawnPose()&&t.pose===presentedPose&&
    Math.hypot(e.clientX-t.x,e.clientY-t.y)<t.slop&&
    // A coalesced motion can return within the tap tolerance after a real
    // excursion. The complete path, not just its last point, owns the tap.
    !(e.getCoalescedEvents?.()??[]).some(p=>!Number.isFinite(p.clientX)||!Number.isFinite(p.clientY)||
      Math.hypot(p.clientX-t.x,p.clientY-t.y)>=t.slop)&&
    fingerBox().every((v,i)=>Math.abs(v-t.bc[i])<1);
  // Placement is a single contact. A genuine second touch outside this
  // canvas retires only the pending tap, not the selected A/B or orbit owner.
  document.addEventListener('pointerdown',e=>{
    const tap=placeTap;
    if(tap?.kind==='touch'&&e.pointerType==='touch'&&e.isPrimary===false&&
       Number.isInteger(e.pointerId)&&e.pointerId>=0&&e.pointerId!==tap.id&&
       Number.isFinite(e.timeStamp)&&(!Number.isFinite(tap.stamp)||e.timeStamp>=tap.stamp)&&
       e.target&&!canvas.contains(e.target)&&canvas.hasPointerCapture?.(tap.id)===true)clearTap();
  },true);
  canvas.addEventListener('pointermove',e=>{
    const tap=placeTap;
    if(tap?.id!==e.pointerId)return;
    if(!validTap(e,tap))clearTap();
    else if(Number.isFinite(e.timeStamp)&&(!Number.isFinite(tap.stamp)||e.timeStamp>=tap.stamp))tap.stamp=e.timeStamp;
  });
  canvas.addEventListener('pointerup',e=>{
    const t=placeTap;if(!t||e.pointerId!==t.id)return;
    const valid=validTap(e,t,true);clearTap();if(!valid)return;
    const last=stage.siteContact(e.clientX,e.clientY,view,movingSite);
    if(!last||t.first.kind!==last.kind||t.first.id!==last.id)return;
    if(last.kind==='card'||(last.kind==='pin'&&(!movingSite||last.id===movingSite))){pickSite(last.id);return;}
    if(last.kind==='pin'){
      // Co-locate at the other measured site exactly, not the ray's nearby
      // rounded coordinates. Its two clock plates subsequently distinguish
      // which marker the teacher wants to move away.
      const id=movingSite,target=last.id;
      if(applyPlaces({...coords,[id]:coords[target]}))get('params-status').textContent='甲乙已在同一地点。';
      return;
    }
    if(!movingSite)return;
    if(last.kind==='outside'){
      showGesture('请点南纬 60° 至北纬 60° 之间');return;
    }
    const id=movingSite;
    if(applyPlaces({...coords,[id]:{longitude:last.longitude,latitude:last.latitude}}))
      get('params-status').textContent=(id==='a'?'甲 A':'乙 B')+' 已移到经度 '+last.longitude+'°、纬度 '+last.latitude+'°。';
  });
  for(const evt of ['pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{
    if(placeTap?.id===e.pointerId)cancelPlace();
  });
  for(const evt of ['blur','pagehide'])window.addEventListener(evt,cancelPlace);
  canvas.addEventListener('blur',cancelPlace);
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&(placeTap||movingSite)){cancelPlace();e.preventDefault();return;}
    if(!canPlace()||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    const k=String(e.key||'').toLowerCase();if(k==='a'||k==='b'){pickSite(k);e.preventDefault();}
  });
  optics = stage && Orbit?.mount(canvas,{
    homePose:starter,
    getCamera:() => camera,
    onCamera(next) { camera = next; stageSoon(); },
    enabled:() => Boolean(stage) && view === 'orbit' && deviceReady()
  });
  for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,syncSwap);
  for(const type of ['focus','blur'])window.addEventListener(type,syncSwap);
  ['orbit','sun','top'].forEach((v,i) => viewButtons[i].addEventListener('click', () => switchView(v)));
  get('yaw').addEventListener('click', () => optics?.turn(30,0));
  get('pitch').addEventListener('click', () => optics?.turn(0,30));
  get('view-reset').addEventListener('click', () => { optics?.cancel(); camera = {...starter}; stageSoon(); });
  for (const knob of [get('grid'),get('rays')]) knob.addEventListener('change',stageSoon);
  // A driver reset is different from startup failure. Keep the authored
  // Earth, latitude/longitude pins and teacher's camera. Three's own
  // renderer restores its GPU resources on this same canvas.
  canvas.addEventListener('webglcontextlost', e => {
    if (!stage) return;
    e.preventDefault();
    if (contextLost) return;
    parkStage(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!contextLost || !stage) return;
    contextLost = false;
    stagePresent(); // Keep the fallback until a current Earth frame is really submitted.
  });
  const reflowLesson = () => { if (observationReady()) stageSoon(); };
  if (typeof ResizeObserver === 'function') new ResizeObserver(reflowLesson).observe(viewport);
  else window.addEventListener('resize',reflowLesson);

  guesses.forEach(el => el.addEventListener('change', () => {
    if (draft || !el.checked) return;
    predicted = el.value; checked = false; checkLocks();
    saveReceipt = null;
    get('evidence-status').textContent = '';
    evidenceDraw();
  }));
  get('check').addEventListener('click', () => {
    if (draft || !predicted) return;
    checked = true;
    saveReceipt = null;
    evidenceDraw();
    const result = current.solarNoonReferenceOrder;
    const key = result < 0 ? 'a' : result > 0 ? 'b' : 'same';
    get('evidence-status').textContent = key ? (key === predicted ? '预测与模型一致。' : '预测不同；对照时间轴上的两个正午。') : '请对照时间轴上的两个正午。';
  });
  get('store').addEventListener('click', () => {
    if (!draft && journal) {
      const old = journal.getRecords().length;
      journal.record(current);
      saveReceipt = observationKey();
      evidenceDraw(); checkLocks();
      get('evidence-status').textContent = journal.getRecords().length > old ? '已存这个参考时刻和两地读数。' : '记录未增加：可能已经存过或达到上限。';
    }
  });
  get('clear').addEventListener('click', () => {
    journal?.clear?.(); saveReceipt = null; evidenceDraw(); checkLocks();
    get('evidence-status').textContent = '已清空课堂记录。';
  });
  get('full').addEventListener('click', async () => {
    try { fullTrigger = get('full'); await lab.requestFullscreen(); }
    catch (_) { get('full-status').textContent = '当前窗口未能全屏，仍可直接投屏使用。'; }
  });
  get('exit').addEventListener('click', () => {
    if (document.fullscreenElement === lab) document.exitFullscreen?.().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    releasePolar();cancelPlace();
    const here = document.fullscreenElement === lab;
    get('exit').hidden = !here;
    if (here) (stage && !contextLost && !canvas.hidden && observationVisible() ? canvas : get('exit')).focus();
    else { fullTrigger?.focus(); fullTrigger = null; }
    stageSoon();
  });
  seekHours('6'); checkLocks();
})();
