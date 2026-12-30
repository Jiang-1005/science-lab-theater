(() => {
  'use strict';
  const C = globalThis.BoilingWaterCore, Clock = globalThis.ReactionRateClock;
  const Orbit = globalThis.ReactionRateOrbit;
  const Stage = globalThis.BoilingWaterStage, E = globalThis.BoilingWaterEvidence;
  const g = id => document.getElementById('bw-' + id);
  const canvas = g('canvas'), viewport = g('viewport'), lab = g('lab'), fallback = g('fallback');
  const fallbackMessage = g('fallback-message') || fallback;
  const fieldNames = ['power','mass','temp','pressure'];
  const keyOf = name => name === 'temp' ? 'initialTemperature' : name;
  const fieldKey = name => name === 'initialTemperature' ? 'temp' : name;
  const fields = ['a','b'].flatMap(group => fieldNames.map(field => g(group + '-' + field)));
  const scenes = ['orbit','front','top','barometers'], turnButtons = ['yaw','pitch','view-reset'].map(g);
  const homeCamera = Object.freeze({azimuth:352,elevation:20,zoom:1,allowCrop:false});
  const statusText = {'unpowered':'没有输入热量',heating:'尚未到沸点','at-boil':'刚到沸点',boiling:'正在沸腾',dry:'无液水 · 停止加热'};
  const fmt = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2,useGrouping:false});
  const temperature = new Intl.NumberFormat('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:2,useGrouping:false});
  let q = C?.solve(), params = q && {a:q.paramsExact.a,b:q.paramsExact.b}, series = C?.series(params);
  let view = 'orbit', stage = null, parkedStage = null, controls = null, camera = {...homeCamera}, frame = 0, fullFrom = null;
  const dialOriginalLabel=canvas.getAttribute('aria-label'),benchTitle=canvas.getAttribute('title');
  let dialFocus='',dialPress=null,dialClockDraft=false,previousBenchView='orbit',temperatureFocus=null;
  // The two new shortcuts share a contact lifetime and presented-view epoch.
  let airTap=null,airMulti=false,boilPress=null,boilSpace=null,boilKeyHeld=false,boilSceneEpoch=0;
  const airContacts=new Set(),blockedBoilSpace=Object.freeze({blocked:true});
  let contextEpoch = 0, aligningClock = false, sectionEvidence = null, pageAway = false, comparisonEpoch = 0;
  let dirty = false, checked = false, running = false, prediction = {};
  const journal = E?.create?.();

  function sceneUI(message) {
    const usable = Boolean(stage), focus = document.activeElement;
    const sceneInputs = [...scenes.map(g),...turnButtons];
    if (!usable && (focus === canvas || sceneInputs.includes(focus))) {
      const next = ['time','run','time-exact','exit','full'].map(g).find(el =>
        el && !el.disabled && !el.hidden && (!el.closest?.('details') || el.closest('details').open));
      next?.focus?.({preventScroll:true});
    }
    canvas.hidden = !usable; fallback.hidden = usable;
    viewport.dataset.renderMode = usable ? '3d' : '2d';
    scenes.forEach(name => { const b = g(name); b.disabled = !usable; b.setAttribute('aria-pressed',String(!temperatureFocus&&view === name)); });
    turnButtons.forEach(b => { b.disabled = !usable || !!temperatureFocus || view !== 'orbit'; });
    if(usable&&temperatureFocus)g('view-reset').disabled=false;
    // The same observation toggle controls bubbles in the real SVG fallback.
    g('bubbles').disabled = false;
    if (!usable) {
      if (message) fallbackMessage.textContent = message;
      g('angle').textContent = '';
    }
  }
  function loseStage(message = '当前设备未能开启 3D。温度、液位、秒表和图表仍可使用。', recoverable = false) {
    endTemperature(false);endDial(true);controls?.cancel?.();
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    const old = stage; stage = null;
    if (recoverable) { if (old) parkedStage = old; }
    else {
      old?.destroy?.(); parkedStage?.destroy?.(); parkedStage = null;
      controls?.destroy?.(); controls = null;
    }
    sceneUI(message);section();
  }
  if (!q?.ok||!Clock) {
    loseStage('未能载入沸腾模型。请重新加载页面。');
    for (const field of lab.querySelectorAll('input,button,select')) field.disabled = true;
    return;
  }
  try { stage = Stage?.create?.(canvas) || null; } catch (err) { console.warn('Boiling-water stage initialization failed.', err); }
  if (!stage) loseStage(); else sceneUI();

  const cards = ['a','b'].map(k => {
    const el = document.createElement('article'), heading = document.createElement('strong');
    const value = document.createElement('span'), liquid = document.createElement('span');
    const state = document.createElement('small'), heats = document.createElement('small'), flow = document.createElement('small');
    const flowMain=document.createElement('span'), flowRate=document.createElement('span');
    flowRate.className='heat-rate'; flow.append(flowMain,flowRate);
    heading.textContent = k === 'a' ? '甲 A' : '乙 B'; heats.hidden = true;
    value.className = 'local-time'; liquid.className = 'water-left'; heats.className = 'heats';
    state.className = 'heat-state'; flow.className = 'heat-flow';
    flow.title = '所选模拟时刻的净输入功率，不是累计热量；失水速率是汽化模型值。暂停时保留该时刻的读数。';
    el.append(heading,value,liquid,state,flow,heats); g('readings').append(el);
    return {el,value,liquid,state,heats,flow,flowMain,flowRate};
  });

  function ambientReading(id) {
    const shown=String(Number(q.groups[id].pressure.toFixed(3)));
    return (shown===q.paramsExact[id].pressure?'':'≈')+shown+' kPa';
  }
  function section() {
    sectionEvidence=null;
    if (fallback.hidden || !q?.ok) return;
    const floor=126, fullGlyphDepth=9;
    let complete=true;
    for (const id of ['a','b']) {
      const water=g('section-water-'+id), bubbles=g('section-bubbles-'+id), group=g('section-'+id);
      if (!water || !bubbles || !group) { complete=false;continue; }
      const data=q.groups[id], h=Math.max(0, Math.min(85, 85*data.remainingMass/250));
      const air=g('section-air-'+id),label='环境 '+ambientReading(id);
      if(air&&air.textContent!==label)air.textContent=label;
      group.setAttribute('data-heating',String(data.heaterOn));
      water.setAttribute('y',String(floor-h)); water.setAttribute('height',String(h));
      const shows=data.phase==='boiling' && data.vaporMass>0 && data.vaporRate>0 && h>0 && g('bubbles').checked;
      bubbles.setAttribute('visibility',shows?'visible':'hidden');
      if(!shows) continue;
      // Preserve the symbol and its stroke inside the current liquid.
      // Scale about each bubble's horizontal center and the true cup floor.
      // Thin water is not a phase boundary.
      const s=Math.min(1,h/fullGlyphDepth);
      for(const bubble of bubbles.querySelectorAll('circle')){
        if(s===1){bubble.removeAttribute('transform');continue;}
        const x=Number(bubble.getAttribute('cx'));
        bubble.setAttribute('transform','translate('+(1-s)*x+' '+(1-s)*floor+') scale('+s+')');
      }
    }
    if(complete)sectionEvidence=q;
  }
  function observationReady(){
    if(document.hidden||pageAway)return false;
    if(stage)return !canvas.hidden&&stage.observationReady?.(q)===true;
    const r=fallback.getBoundingClientRect?.();
    return canvas.hidden&&!fallback.hidden&&sectionEvidence===q&&!!r&&r.width>1&&r.height>1;
  }
  function drawScene() {
    boilSceneEpoch++;
    section();
    if (!stage) return;
    try {
      if(dialFocus&&(running||dirty||q.paramsExact.t!=='0'))endDial(true);
      const opts={solution:q,camera,view,powerFocus:dialFocus,powerPreview:dialPress?.preview,showBubbles:g('bubbles').checked};
      if (stage.render({...opts,temperatureFocus})===false) { loseStage(); return; }
      if(temperatureFocus&&stage.temperatureReady?.(q,temperatureFocus)!==true){
        endTemperature(false);
        if(stage.render(opts)===false){loseStage();return;}
      }
      g('view-reset').disabled=!dialFocus&&!temperatureFocus&&view!=='orbit';
      const mass=temperatureFocus?.kind==='mass'?temperatureFocus:null,massLabel=mass?
        (mass.id==='a'?'甲':'乙')+'杯'+(mass.sign===1?'正面':'背面')+'水量尺 · 局部 '+(mass.center-50)+'–'+(mass.center+50)+' g'+
        (Math.abs(q.groups[mass.id].remainingMass-mass.center)>50?'（指针已离窗）':'')+' · 双击 / Esc 返回':'';
      canvas.setAttribute('aria-label',mass?massLabel:temperatureFocus?(temperatureFocus.id==='a'?'甲':'乙')+'杯温度计实际刻度，'+(temperatureFocus.sign===1?'正面':'背面')+'。双击或 Esc 返回原机位。':dialFocus?(dialFocus==='a'?'甲':'乙')+'加热台净功率旋盘，左右方向键调到相邻5瓦刻线，Esc返回。':view==='barometers'?'环境气压：甲 '+ambientReading('a')+'，乙 '+ambientReading('b')+'。已应用的0秒条件下，点对应气压表进入设置。按 Esc 返回原机位。':dialOriginalLabel);
      canvas.setAttribute('title',view==='barometers'?'已应用的 0 秒条件下，点表调气压；Esc 返回':benchTitle);
      const deg=n=>Math.round((n+360)%360)%360;
      g('angle').hidden=!mass&&view!=='barometers';
      g('angle').textContent = mass?massLabel:view==='barometers'?'0 秒初始条件：轻点甲 / 乙气压表 · Esc 返回':temperatureFocus?'温度计 · Esc / 复位返回':dialFocus?(dialFocus==='a'?'甲':'乙')+((dialPress?.preview!=null)?'预调 '+dialPress.preview+' W · 松手设定':'净功率 · 点刻线或转动 · Esc / 复位返回'):view === 'orbit' ? '机位 · 横 ' + deg(camera.azimuth) + '° · 竖 ' + deg(camera.elevation) + '°' : '';
    } catch (err) { console.warn('Boiling-water stage render failed.', err); loseStage(); }
  }
  function sceneSoon() {
    if (!frame) frame=requestAnimationFrame(() => { frame=0; drawScene(); });
  }
  function evidence() {
    E?.render?.(g('evidence'),{solution:q,series,mode:'both',prediction,checked,records:journal?.getRecords?.()||[],showMethod:false,showFull:checked,revisitBoil:true});
    syncBoilJumps();
  }
  // Only canonical, nonnegative core times and monotonic clock readings.
  function ratio(text) {
    const [x,den]=String(text).split('/');
    if(den) return [BigInt(x),BigInt(den)];
    const [digits,exponent=0]=x.split('e'),scale=(digits.split('.')[1]?.length||0)-Number(exponent);
    const n=BigInt(digits.replace('.',''));
    return scale<0 ? [n*10n**BigInt(-scale),1n] : [n,10n**BigInt(scale)];
  }
  function textTime() {
    const [n,d]=ratio(q.paramsExact.t),ms=n*1000n/d;
    if(!ms&&n) return '<0.001 s';
    if(ms===1799999n&&n*1000n%d) return '略低于 1800 s';
    // Match the plot's millisecond truncation; don't round wet into dry.
    return (n*1000n%d?'≈':'')+String(Number(ms)/1000)+' s';
  }
  const energy = joules => joules > 0 && joules < 10 ? '<0.01' : fmt.format(joules/1000);
  const vaporRateFormat=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
  function heatFlow(data) {
    const watts=data.effectivePower;
    const shown=watts>0&&watts<.01?'<0.01':fmt.format(watts);
    // At the exact boiling transition there is no single two-sided energy split.
    const use=data.phase==='heating'?' · 升温':data.phase==='boiling'?' · 汽化':'';
    const rate=data.vaporRate;
    const evaporation=data.phase==='boiling'&&rate>0
      ? ' · 失水速率 '+(rate<.001?'<0.001':vaporRateFormat.format(rate))+' g/s' : '';
    return {base:'净输入 '+shown+' W'+use,rate:evaporation};
  }
  function transportLabel() {
    // Use the same actual heating signal as the apparatus, not the water phase.
    // A cup set to zero power can still contain water when both heaters are off.
    const heating = q.groups.a.heaterOn || q.groups.b.heaterOn;
    const t = q.paramsExact.t;
    // At the time window's exact endpoint the existing action always
    // starts from zero, even if a cup still has water and was heating.
    const label = t==='1800'?'从头播放':heating ? (running?'暂停加热':'开始加热')
      : (running?'暂停计时':t==='0'?'开始计时':'继续计时');
    const button = g('run');
    if(button.textContent!==label) button.textContent=label;
    syncBoilJumps();
  }
  function draw() {
    const out=g('now'), slider=g('time'), label=textTime();
    out.value=label;out.textContent=label;out.dataset.exactTime=q.paramsExact.t;
    // The browser normalizes this range to whole seconds. Reserve its
    // endpoints for actual endpoint observations, including exact fractions
    // that happen to round to 1800 in binary64.
    const at=q.paramsExact.t,thumb=at==='0'?0:at==='1800'?1800:Math.max(1,Math.min(1799,Math.round(q.t)));
    slider.value=String(thumb);slider.setAttribute('aria-valuetext',label);
    for (const [i,k] of ['a','b'].entries()) {
      const data=q.groups[k], card=cards[i];
      card.el.dataset.phase=data.phase;
      const plateau=temperature.format(data.boilingPoint);
      const temp=data.temperature===null?'':temperature.format(data.temperature);
      card.value.textContent = data.temperature===null ? '无液水' :
        data.phase==='heating'&&temp===plateau
          ? (data.boilingPointExact==='100'?'略低于 '+plateau:'约 '+temp)+' °C' : temp+' °C';
      card.liquid.textContent = '剩水 '+(data.remainingMass>0&&data.remainingMass<.01?'<0.01':fmt.format(data.remainingMass))+' g';
      const stateText=statusText[data.phase]+(Stage?.probeExposed?.(data)?' · 探头露出':'');
      if(card.state.textContent!==stateText)card.state.textContent=stateText;
      card.heats.textContent='升温 '+energy(data.sensibleEnergy)+' kJ · 汽化 '+energy(data.latentEnergy)+' kJ';
      const flowText=heatFlow(data);
      if(card.flowMain.textContent!==flowText.base)card.flowMain.textContent=flowText.base;
      if(card.flowRate.textContent!==flowText.rate)card.flowRate.textContent=flowText.rate;
    }
    transportLabel();evidence();
    // Publish the chart, readings and cup geometry in the same painted frame.
    // A second rAF would leave the previous liquid and bubbles on screen.
    if (frame) { cancelAnimationFrame(frame); frame=0; }
    drawScene();
  }
  // Keep the shared clock's frame, speed and suspension decisions. At each
  // published frame convert its *same* wall sample once, without the binary
  // seconds → 1/15 transport → seconds round-trip at an exact dry event.
  let wall=0, anchor;
  function readWall() {
    const sample=globalThis.performance?.now?.()??Date.now();
    if(Number.isFinite(sample)) wall=Math.max(wall,sample);
    return wall;
  }
  function observedTime(t) {
    if(t===120) return '1800';
    const {time:[n,d],start:[a,b],rate}=anchor,[x,y]=ratio(wall);
    const scale=1000n*b*y,elapsed=(x*b-a*y)*rate;
    return String(n*scale+d*elapsed)+'/'+String(d*scale);
  }
  const transport=Clock.create({
    now:readWall,
    onTime(t) {
      if (aligningClock) return;
      let res=C.solve({...params,t:observedTime(t)});
      // A maximal manual fraction can exceed the core's input digit budget
      // after adding a wall interval. Retain the original transport fallback.
      if(!res.ok) res=C.solve({...params,t:String(t*15)});
      if(res.ok) { q=res; draw(); }
    },
    onStatus(st) {
      running=st.running;
      if(running) anchor={time:ratio(q.paramsExact.t),start:ratio(wall),rate:BigInt(st.speed*15)};
      transportLabel();
    }
  });

  // Freezing an observation holds the last presented simulation instant.
  // Do not cross a phase boundary on an undisplayed wall-clock interval.
  function holdObservation() { transport.suspend(); }

  function clear(err, els=[]) {
    err.textContent=''; err.hidden=true;
    els.forEach(el=>el.removeAttribute('aria-invalid'));
  }
  function invalid(err,el,message) {
    el?.setAttribute('aria-invalid','true');
    err.textContent=message; err.hidden=false;
  }
  function alignClock(next) {
    // The shared transport is [0,120] at 1/15 model-time scale. A valid
    // decimal just below 1800 can round to its numerical endpoint; keep the
    // transport startable without publishing a rounded substitute snapshot.
    const clockTime=next.t/15, justBeforeEnd=120-2**-46;
    aligningClock=true;
    try { transport.seek(clockTime===120&&next.paramsExact.t!=='1800'?justBeforeEnd:clockTime); }
    finally { aligningClock=false; }
  }
  function seek(raw) {
    cancelPendingShortcuts();endDial(true);if (dirty) return false;
    const next=C.solve({...params,t:raw});
    if(!next.ok) { invalid(g('clock-error'),g('time-exact'),next.message);return false; }
    dialClockDraft=false;comparisonLocks();clear(g('clock-error'),[g('time-exact')]); holdObservation(); alignClock(next);
    q=next;draw();return true;
  }
  function comparisonLocks(){
    for(const k of ['power','pressure','mass'])g(k).disabled=dirty||!!dialPress||dialClockDraft;
    syncBoilJumps();
  }
  function locks() {
    comparisonLocks();
    for(const k of ['run','step','reset-time','time','seek']) g(k).disabled=dirty;
    g('store').disabled=dirty||!journal||!!dialPress;
    g('check').disabled=dirty||!prediction.earlier||!prediction.hotter;
    g('clear').disabled=!journal?.getRecords?.().length;
  }
  function readFields() {
    return Object.fromEntries(['a','b'].map(k => [k,Object.fromEntries(fieldNames.map(field=>[keyOf(field),g(k+'-'+field).value]))]));
  }
  function setFields() {
    for (const k of ['a','b']) for(const l of fieldNames) g(k+'-'+l).value=q.paramsExact[k][keyOf(l)];
  }
  function configure(nextFields) {
    cancelPendingShortcuts();endDial(false);holdObservation();
    const next=C.solve({...nextFields,t:'0'});
    if(!next.ok) {
      const [a,b]=String(next.field).split('.');
      const el=b?g(a+'-'+fieldKey(b)):null;
      invalid(g('error'),el,next.message);
      const details=el?.closest?.('details');if(details&&!details.open)details.open=true;
      el?.focus();return false;
    }
    dialClockDraft=false;params={a:next.paramsExact.a,b:next.paramsExact.b};series=C.series(params);
    alignClock(next); q=next;dirty=false;checked=false;
    clear(g('error'),fields);clear(g('clock-error'),[g('time-exact')]);
    setFields();locks();draw();
    g('evidence-status').textContent='';
    g('param-status').textContent='已应用，从 0 秒开始。';
    return true;
  }
  const def=C.defaults;
  const defaults=()=>({a:{...def.a},b:{...def.b}});
  fields.forEach(el=>el.addEventListener('input',()=>{
    cancelPendingShortcuts();endDial(true);holdObservation();
    // The already presented experiment is still the committed one when
    // every edited field is literally back at its committed spelling.
    // Alternate spellings or any remaining draft still need explicit apply.
    const draft=readFields();
    dirty=['a','b'].some(k=>fieldNames.some(f=>draft[k][keyOf(f)]!==params[k][keyOf(f)]));
    clear(g('error'),fields);g('param-status').textContent=dirty?'条件还没应用；显示上一轮。':'已恢复原条件；保留当前时刻。';locks();
  }));
  g('form').addEventListener('submit',e=>{e.preventDefault();configure(readFields());});
  g('preset').addEventListener('click',()=>configure(defaults()));
  const comparisonPresets={power:[def.a.power,def.b.power],pressure:[70,def.a.pressure],mass:[def.a.mass,175]};
  const comparisonNames={power:'功率',pressure:'气压',mass:'水量'};
  const comparisonAllowed=()=>g('extra').open&&!dirty&&!dialClockDraft&&!dialPress&&!controls?.hasActiveContacts?.()&&!pageAway&&!document.hidden;
  const comparisonLease=()=>comparisonAllowed()?[params,comparisonEpoch]:null;
  const ownsComparison=lease=>comparisonAllowed()&&lease?.[0]===params&&lease[1]===comparisonEpoch;
  for(const id of ['power','pressure','mass']){
    const button=g(id);let pressed=null,space=null;
    button.addEventListener('pointerdown',()=>{pressed=comparisonLease();});
    button.addEventListener('pointercancel',()=>{pressed=null;});
    button.addEventListener('blur',()=>{pressed=null;space=null;});
    button.addEventListener('keydown',e=>{if(e.key===' '&&!e.repeat)space=comparisonLease();});
    button.addEventListener('keyup',e=>{if(e.key===' '&&!ownsComparison(space))e.preventDefault();});
    button.addEventListener('click',e=>{
      const validPress=e.detail>0?ownsComparison(pressed):true;pressed=null;
      if(!comparisonAllowed()||!validPress)return;
      let target=params.b[id];
      if(target===params.a[id]){
        const [x,y]=comparisonPresets[id],n=Number(params.a[id]);
        target=String(Math.abs(n-x)>=Math.abs(n-y)?x:y);
      }
      const next={a:{...params.a},b:{...params.a,[id]:target}};
      if(configure(next))g('param-status').textContent='以甲为基准，仅乙'+comparisonNames[id]+'不同；从 0 秒开始。';
    });
  }
  g('time').addEventListener('input',e=>seek(e.target.value));
  g('time').addEventListener('keydown',e=>{
    if(dirty||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const [n,d]=ratio(q.paramsExact.t),lower=n/d;
    let target;
    // Step around the exact presented sample, not the already rounded
    // native thumb. A nearby transition or endpoint must not be skipped.
    if(e.key==='Home')target=0n;
    else if(e.key==='End')target=1800n;
    else if(e.key==='ArrowRight'||e.key==='ArrowUp')target=lower+1n;
    else if(e.key==='ArrowLeft'||e.key==='ArrowDown')target=lower-(n%d===0n?1n:0n);
    else return;
    target=target<0n?0n:target>1800n?1800n:target;
    e.preventDefault();
    if(n!==target*d)seek(String(target));
  });
  g('time-exact').addEventListener('input',()=>{cancelPendingShortcuts();endDial(true);dialClockDraft=!!g('time-exact').value.trim();comparisonLocks();sceneSoon();holdObservation();clear(g('clock-error'),[g('time-exact')]);});
  g('clock-form').addEventListener('submit',e=>{e.preventDefault();if(!dirty)seek(g('time-exact').value);});
  g('step').addEventListener('click',()=>{
    const [num,den]=ratio(q.paramsExact.t);
    const next=num+30n*den;
    seek(next>=1800n*den?'1800':String(next)+'/'+String(den));
  });
  g('reset-time').addEventListener('click',()=>seek('0'));
  g('speed').addEventListener('change',e=>transport.setSpeed(e.target.value));
  g('run').addEventListener('click',()=>{
    cancelPendingShortcuts();
    if(running) { holdObservation();return; }
    if(dirty||document.hidden) return;
    endDial(true);
    if(q.paramsExact.t==='1800') seek('0');
    transport.start();
  });
  function background() { endTemperature(false);endDial(true);controls?.cancel?.(); holdObservation(); }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){comparisonEpoch++;sectionEvidence=null;background();}else if(!pageAway)drawScene();});
  window.addEventListener('pagehide',()=>{comparisonEpoch++;pageAway=true;sectionEvidence=null;background();});
  window.addEventListener('pageshow',()=>{pageAway=false;if(!document.hidden)drawScene();syncBoilJumps();});
  window.addEventListener('blur',()=>{endTemperature(false);endDial(true);controls?.cancel?.();sceneSoon();});

  function endTemperature(redraw=true){
    if(!temperatureFocus)return false;
    temperatureFocus=null;delete viewport.dataset.thermometerRead;delete viewport.dataset.massRead;g('angle').hidden=true;sceneUI();if(redraw)sceneSoon();return true;
  }
  function endDial(close=false){
    const p=dialPress,was=dialFocus;dialPress=null;if(close)dialFocus='';if(close&&was)sceneSoon();
    if(p)locks();if(p&&canvas.hasPointerCapture?.(p.key))try{canvas.releasePointerCapture(p.key);}catch(_){}
  }
  const pick=e=>!temperatureFocus&&view!=='barometers'&&!frame&&!dialClockDraft&&stage&&!running&&!dirty&&q.paramsExact.t==='0'&&!document.hidden&&!canvas.hidden?
    stage.powerPick?.(e.clientX,e.clientY,q,dialFocus,e.pointerType==='touch'):null;
  // An exposed heater rotor belongs to one actual presented camera and
  // one captured pointer. Redrawing after a scroll cannot give an old
  // gesture authority to set a different wattage in a new projection.
  const dialBox=()=>{const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height,canvas.clientWidth,canvas.clientHeight];};
  const oldDialEvent=(p,e)=>e.pointerType&&p.type!==e.pointerType||
    Number.isFinite(p.stamp)&&Number.isFinite(e.timeStamp)&&e.timeStamp<p.stamp;
  // A held physical dial consumes the primary eligible trajectory, not
  // just the last sample left after mouse events are coalesced together.
  function dialTravel(p,e,up=false){
    const modified=s=>s.altKey||s.ctrlKey||s.metaKey||s.shiftKey;
    const valid=(s,terminal=false)=>s&&s.isPrimary!==false&&!modified(s)&&
      (s.pointerId===undefined||s.pointerId===p.key)&&(!s.pointerType||s.pointerType===p.type)&&
      (!Number.isFinite(s.buttons)||s.buttons===(terminal?0:1))&&
      (!Number.isFinite(s.button)||(terminal?s.button===0:s.button===0||s.button===-1))&&
      Number.isFinite(s.clientX)&&Number.isFinite(s.clientY);
    if(!valid(e,up))return null;
    let previous=p.stamp,travel=p.travel;
    for(const s of e.getCoalescedEvents?.()??[]){
      const terminal=up&&s?.buttons===0&&s.button===0&&s.timeStamp===e.timeStamp;
      if(!valid(s,terminal)||Number.isFinite(s.timeStamp)&&
         (Number.isFinite(previous)&&s.timeStamp<previous||Number.isFinite(e.timeStamp)&&s.timeStamp>e.timeStamp))return null;
      if(Number.isFinite(s.timeStamp))previous=s.timeStamp;
      travel=Math.max(travel,Math.hypot(s.clientX-p.start[0],s.clientY-p.start[1]));
    }
    return Math.max(travel,Math.hypot(e.clientX-p.start[0],e.clientY-p.start[1]));
  }
  function validDial(p,e){
    const b=dialBox();
    return !document.hidden&&!canvas.hidden&&stage===p.stage&&view===p.view&&dialFocus===p.focus&&camera===p.camera&&q===p.q&&
      stage?.powerGripReady?.(q,dialFocus)===true&&canvas.hasPointerCapture?.(p.key)&&e.isPrimary!==false&&b[2]>=32&&b[3]>=32&&
      b.every((v,i)=>Math.abs(v-p.box[i])<=(i<4?.25:0));
  }
  function cancelDialPress(e){endDial(false);drawScene();e.preventDefault();}
  canvas.addEventListener('pointerdown',e=>{
    if(dialPress){if(e.pointerId!==dialPress.key){endDial(false);drawScene();}return;}
    if(e.button!==0||e.isPrimary===false||Number.isFinite(e.buttons)&&e.buttons!==1||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    // Scrolling moves an otherwise idle canvas. Submit once at its new
    // origin before a fresh press, never during a captured dial gesture.
    if(!frame&&!pageAway&&!document.hidden&&!canvas.hidden&&stage?.originMoved?.(q))drawScene();
    const hit=pick(e);if(!hit)return;
    controls?.cancel?.();canvas.focus?.({preventScroll:true});
    dialPress={key:e.pointerId,id:hit.id,prep:!dialFocus,start:[e.clientX,e.clientY],q,travel:0,preview:dialFocus?hit.w:null,
      type:e.pointerType,stamp:e.timeStamp,stage,view,focus:dialFocus,camera,box:dialBox()};
    locks();try{canvas.setPointerCapture?.(e.pointerId);}catch(_){}
    if(!canvas.hasPointerCapture?.(e.pointerId)){cancelDialPress(e);return;}
    e.preventDefault();if(dialFocus)drawScene();
  });
  canvas.addEventListener('pointermove',e=>{
    const p=dialPress;if(!p||e.pointerId!==p.key||oldDialEvent(p,e))return;
    const travel=validDial(p,e)?dialTravel(p,e):null;
    if(travel===null){cancelDialPress(e);return;}
    p.travel=travel;if(Number.isFinite(e.timeStamp))p.stamp=e.timeStamp;const hit=pick(e);
    if(!p.prep){p.preview=hit?.id===p.id?hit.w:null;drawScene();}e.preventDefault();
  });
  canvas.addEventListener('pointerup',e=>{
    const p=dialPress;if(!p||e.pointerId!==p.key||oldDialEvent(p,e))return;
    const travel=validDial(p,e)&&e.button===0?dialTravel(p,e,true):null;
    if(travel===null){cancelDialPress(e);return;}
    p.travel=travel;const hit=pick(e);
    endDial(false);e.preventDefault();
    if(p.q===q&&hit?.id===p.id){
      if(p.prep){if(Math.max(p.travel,Math.hypot(e.clientX-p.start[0],e.clientY-p.start[1]))<=6)dialFocus=p.id;}
      else if(hit.w!==null&&q.paramsExact[p.id].power!==String(hit.w))configure({...params,[p.id]:{...params[p.id],power:String(hit.w)}});
    }drawScene();
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    const p=dialPress;
    if(p?.key===e.pointerId&&!oldDialEvent(p,e)&&(name!=='lostpointercapture'||!canvas.hasPointerCapture?.(p.key))){endDial(false);drawScene();}
  });
  // In the existing gauge close-up a short press only reveals the original
  // A/B field. No new edit surface or implicit application is introduced.
  const airEditable=()=>view==='barometers'&&stage&&!frame&&!running&&!dirty&&!dialClockDraft&&!airMulti&&!boilPress&&!boilKeyHeld&&
    !dialPress&&!dialFocus&&!temperatureFocus&&!pageAway&&!document.hidden&&!canvas.hidden&&
    document.hasFocus()&&q.paramsExact.t==='0';
  function endAirTap(){
    const p=airTap;airTap=null;
    if(p&&canvas.hasPointerCapture?.(p.key))try{canvas.releasePointerCapture(p.key);}catch(_){}
    if(p)syncBoilJumps();
  }
  function cancelPendingShortcuts(){
    endAirTap();boilPress=null;
    if(boilKeyHeld||boilSpace)boilSpace=blockedBoilSpace;
  }
  function blockBenchOverlap(){
    airMulti=true;cancelPendingShortcuts();syncBoilJumps();
  }
  function clearAirContacts(){endAirTap();airContacts.clear();airMulti=false;syncBoilJumps();}
  window.addEventListener('pointerdown',e=>{
    if(e.isTrusted!==true)return;
    const alreadyHeld=airContacts.size>0||!!airTap||!!boilPress||boilKeyHeld;
    airContacts.add(e.pointerId);
    // A second contact retires both pending shortcuts until all pointers
    // are lifted, even when touch and pen each claim primary status.
    if(alreadyHeld||airContacts.size!==1)blockBenchOverlap();
  },true);
  window.addEventListener('pointermove',e=>{
    const p=boilPress;if(!p||e.pointerId!==p.key)return;
    // Leaving the button and returning to its old pixel is not a click.
    const samples=[...(e.getCoalescedEvents?.()??[]),e];
    if(samples.some(s=>s.isTrusted!==true||s.pointerId!==p.key||s.pointerType!==p.type||s.isPrimary===false||
      !noMods(s)||s.buttons!==1||![s.clientX,s.clientY].every(Number.isFinite)||
      Math.hypot(s.clientX-p.x,s.clientY-p.y)>6))boilPress=null;
  },true);
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
    if(e.isTrusted!==true)return;
    airContacts.delete(e.pointerId);
    if(boilPress?.key===e.pointerId&&(type==='pointercancel'||!g('evidence').contains(e.target)))boilPress=null;
    if(airTap?.key===e.pointerId&&(type==='pointercancel'||e.target!==canvas))endAirTap();
    if(!airContacts.size&&airMulti){airMulti=false;syncBoilJumps();}
  },true);
  window.addEventListener('focus',syncBoilJumps);
  window.addEventListener('blur',clearAirContacts);
  window.addEventListener('pagehide',clearAirContacts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearAirContacts();});
  const airPoint=(e,type,key,terminal=false)=>e?.isTrusted===true&&e.isPrimary===true&&e.pointerType===type&&e.pointerId===key&&
    !e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.buttons===(terminal?0:1)&&
    (terminal?e.button===0:e.button===0||e.button===-1)&&[e.clientX,e.clientY,e.timeStamp].every(Number.isFinite);
  const onAirCanvas=e=>document.elementFromPoint?.(e.clientX,e.clientY)===canvas;
  function heldAirTap(p,e,up=false){
    if(!airEditable()||stage!==p.stage||q!==p.q||camera!==p.camera||
      !canvas.hasPointerCapture?.(p.key)||!p.lease.valid()||airContacts.size!==(up?0:1))return false;
    let stamp=p.last;
    for(const s of [...(e.getCoalescedEvents?.()??[]),e]){
      const terminal=up&&s.buttons===0&&s.button===0&&s.timeStamp===e.timeStamp;
      if(!airPoint(s,p.type,p.key,terminal)||s.timeStamp<stamp||s.timeStamp>e.timeStamp||
        s.timeStamp-p.start>600||Math.hypot(s.clientX-p.x,s.clientY-p.y)>4)return false;
      stamp=s.timeStamp;
    }
    p.last=stamp;return true;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!airEditable()||airTap||airContacts.size!==1||!airContacts.has(e.pointerId)||
      !['mouse','pen','touch'].includes(e.pointerType)||e.button!==0||!airPoint(e,e.pointerType,e.pointerId)||!onAirCanvas(e))return;
    const lease=stage.beginAirEdit?.(e.clientX,e.clientY,q);
    if(!lease)return;
    const field=g(lease.id+'-pressure');
    if(!field||field.disabled||field.readOnly||field.hidden||field.closest?.('[inert]'))return;
    airTap={lease,field,key:e.pointerId,type:e.pointerType,start:e.timeStamp,last:e.timeStamp,x:e.clientX,y:e.clientY,stage,q,camera};
    try{canvas.setPointerCapture?.(e.pointerId);}catch(_){}
    if(!canvas.hasPointerCapture?.(e.pointerId)){endAirTap();return;}
    syncBoilJumps();e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{
    const p=airTap;if(!p||e.pointerId!==p.key)return;
    if(!heldAirTap(p,e))endAirTap();
  });
  canvas.addEventListener('pointerup',e=>{
    const p=airTap;if(!p||e.pointerId!==p.key)return;
    const apply=heldAirTap(p,e,true)&&onAirCanvas(e)&&p.lease.hit(e.clientX,e.clientY)===p.lease.id&&
      p.field===g(p.lease.id+'-pressure')&&!p.field.disabled&&!p.field.readOnly&&!p.field.hidden&&!p.field.closest?.('[inert]');
    endAirTap();
    if(!apply)return;
    e.preventDefault();
    const details=p.field.closest?.('details');if(details&&!details.open)details.open=true;
    if(p.type!=='touch')p.field.focus?.({preventScroll:true});
    p.field.scrollIntoView?.({block:'nearest',inline:'nearest'});
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(airTap?.key===e.pointerId)endAirTap();
  });
  canvas.addEventListener('keydown',e=>{
    if(airTap)endAirTap();
    if(temperatureFocus&&(e.key==='Escape'||e.key==='Home')){endTemperature(false);drawScene();canvas.focus?.({preventScroll:true});e.preventDefault();return;}
    if(view==='barometers'&&!dialFocus&&(e.key==='Escape'||e.key==='Home')){
      view=previousBenchView;sceneUI();drawScene();g('barometers').focus?.({preventScroll:true});e.preventDefault();return;
    }
    if(!dialFocus&&!dialPress)return;
    if(e.key==='Escape'||e.key==='Home'){endDial(true);drawScene();e.preventDefault();return;}
    if(dialFocus&&!dialPress&&!running&&!dirty&&!dialClockDraft&&!document.hidden&&q.paramsExact.t==='0'&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&stage?.powerGripReady?.(q,dialFocus)===true){
      const id=dialFocus,[n,d]=ratio(q.paramsExact[id].power),unit=5n*d;
      // Move to the strictly adjacent physical 5 W mark, even if the
      // legal exact decimal projects onto a different Float64 tick.
      let tick=n/unit+(e.key==='ArrowRight'?1n:n%unit===0n?-1n:0n);
      tick=tick<0n?0n:tick>100n?100n:tick;
      const value=String(tick*5n);
      if(q.paramsExact[id].power!==value)configure({...params,[id]:{...params[id],power:value}});e.preventDefault();
    }
  });
  canvas.addEventListener('blur',()=>{endAirTap();if(dialPress){endDial(false);drawScene();}});
  controls=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,
    onCamera(c){camera=c;sceneSoon();},enabled:()=>Boolean(stage)&&view==='orbit'&&!dialPress&&!dialFocus&&!temperatureFocus&&!document.hidden});
  // Read the actually visible gauge through the same first-opaque hit test as
  // the heater controls. A single drag must remain an ordinary orbit gesture.
  canvas.addEventListener('dblclick',e=>{
    if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||frame||dialPress||dialFocus||view==='barometers')return;
    if(temperatureFocus){endTemperature(false);drawScene();canvas.focus?.({preventScroll:true});e.preventDefault();return;}
    if(stage?.airPick?.(e.clientX,e.clientY,q)){
      controls?.cancel();previousBenchView=view;view='barometers';sceneUI();drawScene();
      canvas.focus?.({preventScroll:true});e.preventDefault();return;
    }
    if(pageAway||document.hidden||canvas.hidden)return;
    const target=stage?.temperaturePick?.(e.clientX,e.clientY,q)||stage?.massPick?.(e.clientX,e.clientY,q);if(!target)return;
    controls?.cancel();temperatureFocus=target;
    if(target.kind==='mass')viewport.dataset.massRead='true';else viewport.dataset.thermometerRead='true';
    sceneUI();drawScene();
    canvas.focus?.({preventScroll:true});e.preventDefault();
  });
  for(const name of scenes) g(name).addEventListener('click',()=>{
    if (!stage) return;
    endTemperature(false);endDial(true);controls?.cancel();
    if(name==='barometers'){
      if(view==='barometers')view=previousBenchView;
      else{previousBenchView=view;view='barometers';canvas.focus?.({preventScroll:true});}
    }else view=name;
    sceneUI();sceneSoon();
  });
  g('yaw').addEventListener('click',()=>{endDial(true);controls?.turn(30,0);});
  g('pitch').addEventListener('click',()=>{endDial(true);controls?.turn(0,30);});
  g('view-reset').addEventListener('click',()=>{if(endTemperature(false)){drawScene();return;}endDial(true);controls?.cancel();camera={...homeCamera};sceneSoon();});
  g('bubbles').addEventListener('change',sceneSoon);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault(); contextEpoch++;
    loseStage('3D 暂不可用。温度、液位、秒表和图表仍可使用。',true);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    const ticket=contextEpoch;
    if (!parkedStage) return;
    requestAnimationFrame(()=>{
      if (ticket!==contextEpoch||!parkedStage) return;
      // Three has handled the same native event. Reveal and paint the latest
      // committed snapshot synchronously within this frame, not an old cup.
      stage=parkedStage; parkedStage=null;
      sceneUI(); drawScene();
    });
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{endDial(false);sceneSoon();}).observe(viewport);
  else window.addEventListener('resize',sceneSoon);

  for(const name of ['earlier','hotter']) for(const el of document.querySelectorAll('[name=bw-'+name+']'))
    el.addEventListener('change',()=>{prediction={...prediction,[name]:el.value};checked=false;locks();evidence();g('evidence-status').textContent='';});
  g('check').addEventListener('click',()=>{checked=true;evidence();g('evidence-status').textContent='已核对。图表区同时显示模型全程。';});
  g('store').addEventListener('click',()=>{
    if(dirty||dialPress||!journal)return;
    // A new parameter/clock snapshot alone cannot certify an unseen cup.
    // The visible SVG remains a legitimate independent observation path.
    if(!observationReady()){
      g('evidence-status').textContent='实验画面尚未同步，待画面恢复或二维图显示后再记录。';
      return;
    }
    const probeExposure=typeof Stage?.probeExposed==='function'?{
      a:Stage.probeExposed(q.groups.a),b:Stage.probeExposed(q.groups.b)}:undefined;
    const result=journal.record(q,probeExposure);
    g('evidence-status').textContent=result?.ok?'已保存这两杯在同一时刻的读数。':'这次没有新增记录，可能已存过或已满。';
    evidence();locks();
  });
  g('clear').addEventListener('click',()=>{journal?.clear?.();evidence();locks();g('evidence-status').textContent='已清空课堂记录。';});

  // Only the existing, already checked event readouts become a replay action.
  // Keep exact model time; the printed millisecond value can still be pre-boil.
  function boilLogical(){return checked&&!dirty&&!running&&!dialClockDraft&&!dialPress&&!airTap&&!airMulti&&
    !controls?.hasActiveContacts?.()&&!pageAway&&!document.hidden&&document.hasFocus()&&g('evidence').closest('details')?.open===true;}
  function syncBoilJumps(){for(const b of g('evidence').querySelectorAll('[data-bw-boil-jump]'))b.disabled=!boilLogical();}
  const boilHost=g('evidence');
  function boilLease(node){
    const id=node?.getAttribute('data-bw-boil-jump');
    if(!boilLogical()||frame||!['a','b'].includes(id)||node.disabled||
      boilHost.querySelector('[data-bw-boil-jump="'+id+'"]')!==node||!observationReady())return null;
    const event=q.groups[id].events.boil;
    return event?.inWindow===true&&node.getAttribute('data-bw-boil-time')===event.exact?
      {node,id,time:event.exact,q,params,epoch:comparisonEpoch,sceneEpoch:boilSceneEpoch}:null;
  }
  const sameBoil=(a,b)=>!!(a&&b&&a.node===b.node&&a.time===b.time&&a.q===b.q&&a.params===b.params&&a.epoch===b.epoch&&a.sceneEpoch===b.sceneEpoch);
  const boilNode=e=>e.target?.closest?.('[data-bw-boil-jump]');
  const noMods=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
  boilHost.addEventListener('pointerdown',e=>{
    const lease=boilLease(boilNode(e));boilPress=null;
    if(lease&&airContacts.size===1&&airContacts.has(e.pointerId)&&!boilKeyHeld&&e.button===0&&e.isPrimary!==false&&noMods(e)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY))
      boilPress={lease,key:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,up:false};
  });
  boilHost.addEventListener('pointermove',e=>{if(boilPress&&e.pointerId===boilPress.key&&Math.hypot(e.clientX-boilPress.x,e.clientY-boilPress.y)>6)boilPress=null;});
  boilHost.addEventListener('pointerup',e=>{
    const p=boilPress;
    if(p&&!airContacts.size&&p.key===e.pointerId&&p.type===e.pointerType&&e.button===0&&e.isPrimary!==false&&noMods(e)&&
      Math.hypot(e.clientX-p.x,e.clientY-p.y)<=6&&sameBoil(p.lease,boilLease(boilNode(e))))p.up=true;
    else boilPress=null;
  });
  function clearBoilPress(){boilPress=null;boilSpace=null;boilKeyHeld=false;}
  boilHost.addEventListener('pointercancel',clearBoilPress);
  boilHost.addEventListener('focusout',e=>{
    if(e.target===boilPress?.lease.node)boilPress=null;
    if(boilNode(e)&&(boilKeyHeld||e.target===boilSpace?.node)){boilKeyHeld=false;boilSpace=blockedBoilSpace;}
  });
  window.addEventListener('blur',clearBoilPress);window.addEventListener('pagehide',clearBoilPress);
  document.addEventListener('visibilitychange',()=>{clearBoilPress();syncBoilJumps();});
  boilHost.closest('details')?.addEventListener('toggle',()=>{clearBoilPress();syncBoilJumps();});
  boilHost.addEventListener('keydown',e=>{
    if(!boilNode(e)||![' ','Enter'].includes(e.key)||e.repeat||!noMods(e))return;
    if(airContacts.size){blockBenchOverlap();boilSpace=blockedBoilSpace;e.preventDefault();}
    if(e.key===' '){
      boilKeyHeld=true;
      boilSpace=!airContacts.size&&boilLease(boilNode(e))||blockedBoilSpace;
    }else if(!boilKeyHeld&&!airContacts.size)boilSpace=null;
  });
  boilHost.addEventListener('keyup',e=>{
    if(e.key!==' ')return;
    boilKeyHeld=false;
    if(!sameBoil(boilSpace,boilLease(boilNode(e)))){boilSpace=blockedBoilSpace;e.preventDefault();}
  });
  boilHost.addEventListener('click',e=>{
    if(e.detail===0&&airContacts.size)blockBenchOverlap();
    const lease=boilLease(boilNode(e)),p=boilPress,space=boilSpace,keyHeld=boilKeyHeld;clearBoilPress();
    if(!lease||!noMods(e)||(e.detail>0?!(p?.up&&sameBoil(p.lease,lease)):keyHeld||airContacts.size||space&&!sameBoil(space,lease)))return;
    e.preventDefault();
    if(q.paramsExact.t===lease.time)return;
    // A replay is not a hand record and does not reset the existing view.
    seek(lease.time);
  });

  g('full').addEventListener('click',async()=>{try{ fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){fullFrom=null;g('full-status').textContent='当前窗口未能全屏，仍可直接投屏使用。';}});
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const active=document.fullscreenElement===lab;g('exit').hidden=!active;
    if(active)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}sceneSoon();
  });
  draw();locks();
})();
