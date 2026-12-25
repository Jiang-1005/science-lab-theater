(() => {
  'use strict';
  const C=globalThis.TrappedAirCore,S=globalThis.TrappedAirStage,E=globalThis.TrappedAirEvidence,Orbit=globalThis.ReactionRateOrbit;
  const g=id=>document.getElementById('ta-'+id),lab=g('lab'),canvas=g('canvas'), viewport=g('viewport');
  const fields={height:'height',diameter:'diameter',pressure:'pressure','exact-depth':'depth'};
  const views=['orbit','front','top'],turns=['yaw','pitch','view-reset'].map(g);
  const canvasNames={orbit:canvas.getAttribute('aria-label'),
    front:'倒扣杯和水箱，固定平视。选择「自由 3D」后可环视。',
    top:'倒扣杯和水箱，固定俯视。选择「自由 3D」后可环视。'};
  const starter=Object.freeze({azimuth:346,elevation:23,zoom:1,allowCrop:false});
  const nf=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}), format=x=>x>0&&x<.001?'<0.001':nf.format(x);
  let q=C?.solve({...C.defaults,depth:0}), stage=null,camera={...starter},view='orbit',mode='sealed',raf=0,fullFrom=null;
  let parkedStage=null,lossEpoch=0,restoredEpoch=-1,orbit=null;
  let dirty=false,checked=false,prediction=null,records=[];
  const seen=new Set();

  function showCurrentSection(){
    if(stage||!q?.ok)return;
    const source=g('evidence').querySelector('[data-tae-slot="diagram"]'), front=g('fallback-diagram');
    // Reuse the identical section that the evidence view just rendered.
    if(source&&front.innerHTML!==source.innerHTML)front.innerHTML=source.innerHTML;
  }
  function fallback(reason='平面剖面；仍可改变杯口深度。',keep=false){
    const focus=document.activeElement;
    if(raf){cancelAnimationFrame(raf);raf=0;}
    orbit?.cancel();
    if(keep){if(stage)parkedStage=stage;}
    else{stage?.destroy?.();if(parkedStage!==stage)parkedStage?.destroy?.();parkedStage=null;restoredEpoch=-1;}
    stage=null;canvas.hidden=true;g('fallback').hidden=false;
    viewport.dataset.renderMode='2d';g('fallback-message').textContent=reason;
    [...views.map(g),...turns,g('mode')].forEach(b=>{b.disabled=true;});g('angle').textContent='';
    if(focus===canvas||focus?.closest?.('.view-tools'))g('depth').focus?.({preventScroll:true});
    showCurrentSection();
  }
  if(!q?.ok){fallback('未能载入倒扣杯模型，请重新加载页面。');for(const el of lab.querySelectorAll('input,button,select'))el.disabled=true;return;}
  try{stage=S?.create?.(canvas)||null;}catch(err){console.warn('Trapped-air stage initialization failed.',err);}
  if(!stage)fallback();else viewport.dataset.renderMode='3d';

  const cards=[['sealed','空气出不去'],['open','空气能出去']].map(([key,title])=>{
    const card=document.createElement('article'),label=document.createElement('strong'),read=document.createElement('span'),
      air=document.createElement('small'),pressure=document.createElement('small'),paper=document.createElement('small');
    label.textContent=title;read.className='local-time';air.className='air-value';pressure.className='air-pressure';paper.className='paper-state';
    card.append(label,read,air,pressure,paper);g('overview').append(card);return{key,card,read,air,pressure,paper};
  });
  function noteStatus(text){if(g('evidence-status').textContent!==text)g('evidence-status').textContent=text;}
  function error(str,field){
    const out=g('error');out.hidden=!str;out.textContent=str||'';
    if(field){g(field).setAttribute('aria-invalid','true');g(field).focus();}
  }
  function clear(){
    error('');
    for(const f of Object.keys(fields))g(f).removeAttribute('aria-invalid');
  }
  function fill(){
    for(const f of Object.keys(fields))g(f).value=q.paramsExact[fields[f]];
  }
  function restoredContext(){
    for(const kind of ['webgl2','webgl','experimental-webgl'])try{
      const gl=canvas.getContext?.(kind);if(typeof gl?.isContextLost==='function')return gl;
    }catch(_){}return null;
  }
  function resumeStage(){
    if(!parkedStage||restoredEpoch!==lossEpoch||document.hidden)return;
    const gl=restoredContext(),epoch=lossEpoch,held=parkedStage;
    if(!gl||gl.isContextLost())return;
    // The fallback remains authoritative until a fresh, visible physical
    // frame has painted the latest conditions and the original view.
    canvas.hidden=false;
    const rect=canvas.getBoundingClientRect();
    if(!(rect.width>1&&rect.height>1&&canvas.clientWidth>1&&canvas.clientHeight>1)){canvas.hidden=true;return;}
    let valid=false;
    try{valid=held.render({solution:q,camera,view,mode,showRelease:false})!==false;}catch(_){}
    if(epoch!==lossEpoch||gl.isContextLost()){canvas.hidden=true;return;}
    if(!valid){fallback();return;}
    if([canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].some(x=>Number.isFinite(x)&&x<=1)){canvas.hidden=true;return;}
    stage=held;parkedStage=null;restoredEpoch=-1;g('fallback').hidden=true;viewport.dataset.renderMode='3d';
    [...views.map(g),g('mode')].forEach(n=>{n.disabled=false;});turns.forEach(n=>{n.disabled=view!=='orbit';});
    const deg=n=>Math.round((n+360)%360)%360;
    g('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
  }
  function paintStage(){
    if(document.hidden)return;
    if(!stage){resumeStage();return;}
    try{
      if(stage.render({solution:q,camera,view,mode,showRelease:false})===false){fallback();return;}
      const deg=n=>Math.round((n+360)%360)%360;
      g('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
    }catch(err){console.warn('Trapped-air stage render failed.',err);fallback();}
  }
  function sceneSoon(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;paintStage();});}
  function canJudge(){return E?.canCheck?.(q)??(q.open.topContact&&!q.sealed.topContact);}
  function evidence(){E?.render?.(g('evidence'),{solution:q,records,prediction,checked,showMethod:false});showCurrentSection();}
  function locks(){
    for(const id of ['depth','outside','shallow','deep'])g(id).disabled=dirty;
    g('check').disabled=dirty||!prediction;
    g('store').disabled=dirty||records.length>=24;g('clear').disabled=!records.length;
  }
  function render(){
    for(const x of cards){
      const a=q[x.key],h=format(a.waterHeight);
      x.card.dataset.wet=String(a.topContact);
      x.read.textContent=a.topContact?'水达到杯顶':h===format(q.params.height)?'水线还不到杯顶':'杯内水高 '+h+' cm';
      x.air.textContent='剩余空气 '+format(a.airVolume)+' mL';
      // A filled vented cup has no gas to read, not a zero absolute pressure.
      x.pressure.textContent='杯内气压 '+(a.airPressure===null?'—（无空气）':format(a.airPressure)+' kPa');
      x.paper.textContent=a.topContact?'纸片正触水':'纸片未触水';
    }
    const now=g('now'),input=g('depth');
    const raw=format(q.params.depth);
    const value=q.paramsExact.depth!==q.paramsExact.height&&raw===format(q.params.height)?'接近杯顶深度':raw+' cm';
    now.value=value;now.textContent=value;now.dataset.exactDepth=q.paramsExact.depth;
    input.value=String(q.params.depth);input.setAttribute('aria-valuetext',value);
    evidence();sceneSoon();
  }
  const key=s=>Object.values(s.paramsExact).join('|');
  function apply(next,entry){
    const candidate=C.solve(next);
    if(!candidate.ok){
      const id=Object.keys(fields).find(k=>fields[k]===candidate.field);
      if(id){g('error').closest('details')?.setAttribute('open','');}
      error(candidate.message,id);render();return false;
    }
    const changed=key(q)!==key(candidate);
    q=candidate;dirty=false;clear();fill();
    if(changed){checked=false;noteStatus('');}
    g('params-status').textContent=entry?'已应用；两组使用相同尺寸和深度。':'';
    locks();render();return true;
  }
  for(const id of Object.keys(fields))g(id).addEventListener('input',()=>{
    dirty=true;clear();g('params-status').textContent='条件还没应用，画面保留上一组。';locks();
  });
  g('form').addEventListener('submit',e=>{
    e.preventDefault();apply(Object.fromEntries(Object.entries(fields).map(([id,n])=>[n,g(id).value])),true);
  });
  g('depth').addEventListener('input',e=>{if(!dirty)apply({...q.paramsExact,depth:e.target.value},false);});
  g('depth').addEventListener('keydown',e=>{
    if(dirty||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const direction=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0;
    if(!direction)return;
    // The range itself is on a tenth-centimetre grid; exact input is not.
    // Do not take a whole native step from a rounded thumb and skip the
    // adjacent grid point, especially the exact cup-roof contact depth.
    // Inspect the canonical decimal text so sub-double differences survive.
    const parts=/^(\d+)(?:\.(\d+))?$/.exec(q.paramsExact.depth);
    const fraction=parts?.[2]||'';
    if(!parts||!/[1-9]/.test(fraction.slice(1)))return;
    const below=Number(parts[1])*10+Number(fraction[0]||0);
    const nearest=below+(direction>0?1:0);
    e.preventDefault();apply({...q.paramsExact,depth:String(nearest/10)},false);
  });
  g('outside').addEventListener('click',()=>apply({...q.paramsExact,depth:'0'},false));
  g('shallow').addEventListener('click',()=>apply({...q.paramsExact,depth:String(q.params.height/2)},false));
  g('deep').addEventListener('click',()=>{
    // Preserve the exact cup height's decimal fraction: the roof is 4 cm
    // below the surface, not a floating-point neighbor of that condition.
    const [whole,fraction]=q.paramsExact.height.split('.');
    apply({...q.paramsExact,depth:String(Number(whole)+4)+(fraction?'.'+fraction:'')},false);
  });
  g('home').addEventListener('click',()=>apply({...C.defaults,depth:0},true));
  g('mode').addEventListener('change',e=>{mode=e.target.value;sceneSoon();});
  for(const el of document.querySelectorAll('[name=ta-prediction]'))el.addEventListener('change',()=>{
    prediction=el.value;checked=false;noteStatus('');locks();evidence();
  });
  g('check').addEventListener('click',()=>{
    if(!prediction||dirty)return;
    checked=canJudge();
    noteStatus(checked?'已核对。看两组杯顶的纸片和杯内还剩的空气。':'杯口再下压，直到杯顶至少到外水面，再核对这个题。');
    evidence();
  });
  g('store').addEventListener('click',()=>{
    const k=key(q);
    if(seen.has(k)||records.length>=24){noteStatus('这组条件已经存过，或手记已满。');return;}
    seen.add(k);records=[...records,q];noteStatus('已存同一杯尺寸和深度下的两组读数。');locks();evidence();
  });
  g('clear').addEventListener('click',()=>{seen.clear();records=[];noteStatus('已清空手记。');locks();evidence();});

  orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>camera,onCamera(n){camera=n;sceneSoon();},enabled:()=>!!stage&&view==='orbit'});
  for(const name of views)g(name).addEventListener('click',()=>{
    orbit?.cancel();view=name;
    if(canvas.getAttribute('aria-label')!==canvasNames[view])canvas.setAttribute('aria-label',canvasNames[view]);
    views.forEach(v=>g(v).setAttribute('aria-pressed',String(view===v)));turns.forEach(b=>{b.disabled=view!=='orbit';});sceneSoon();
  });
  g('yaw').addEventListener('click',()=>orbit?.turn(30,0));g('pitch').addEventListener('click',()=>orbit?.turn(0,30));
  g('view-reset').addEventListener('click',()=>{orbit?.cancel();camera={...starter};sceneSoon();});
  canvas.addEventListener('webglcontextlost',e=>{
    if(!stage&&!parkedStage)return;
    e.preventDefault();lossEpoch++;restoredEpoch=-1;fallback('3D 暂时中断；平面剖面仍可观察。',true);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!parkedStage)return;restoredEpoch=lossEpoch;sceneSoon();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sceneSoon();});
  if(typeof ResizeObserver==='function')new ResizeObserver(sceneSoon).observe(viewport);else window.addEventListener('resize',sceneSoon);
  g('full').addEventListener('click',async()=>{try{fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){g('full-status').textContent='当前窗口不能全屏，仍可直接投屏。';}});
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const here=document.fullscreenElement===lab;g('exit').hidden=!here;
    if(here)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}sceneSoon();
  });
  fill();locks();render();
})();
