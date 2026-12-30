(() => {
  'use strict';
  const Core=globalThis.BuoyancyCustom,Plan=globalThis.BuoyancyCustomEvidence,Orbit=globalThis.BuoyancyOrbit,Zoom=globalThis.OpticsOrbit;
  const id=k=>document.getElementById('bc-'+k),t=(k,v)=>{const e=id(k);if(e.textContent!==v)e.textContent=v;};
  const surface=id('viewport'),canvas=id('canvas'),svg=id('side-diagram'),lab=id('experiment');
  if(!Core||!Plan||!Orbit||!Zoom){t('setting-state','自由实验未加载完整，请重开。');return;}
  const START={...Zoom.DEFAULT,azimuth:331,elevation:25},finite=Number.isFinite;
  const fmt=(n,d=2)=>Number(n).toFixed(d),cm=n=>fmt(n)+' cm';
  const reading=(n,d,unit)=>n>0&&n<Math.pow(10,-d)?'＜'+fmt(Math.pow(10,-d),d)+' '+unit:fmt(n,d)+' '+unit;
  const volume=n=>reading(n,2,'cm³'),force=n=>reading(n,3,'N');
  function forceNote(s){
    const values=[s.weight,s.tension,s.buoyancy],[air,now,buoy]=values.map(force);
    const scale=Plan.arrowScale(s),ruler=' · 箭尺 '+scale.divisionLabel+(previousArrowScale?'（已由 '+previousArrowScale+' 换尺）':'（同刻度才比箭长）');
    if([air,now,buoy].some(text=>text.startsWith('＜')))
      return '空气读数 '+air+' · 当前 '+now+'；浮力 '+buoy+'（按未舍入差值）'+ruler;
    // Compare the exact decimal labels as integer millinewtons. Never
    // replace a solver force with the subtraction of two rounded displays.
    const [a,b,c]=values.map(n=>Number(fmt(n,3).replace('.',''))),approx=a-b!==c;
    return '同一物块的空气读数 '+air+' − 当前 '+now+(approx?' ≈ 浮力 ':' ＝ 浮力 ')+buoy+(approx?'（显示值有舍入）':'')+ruler;
  }
  const eq=(a,b)=>Math.abs(a-b)<1e-8,short=n=>String(Number(fmt(n,4))),positionText=n=>String(n); // This editable number must round-trip the committed position on Enter.
  // Round physical pointer positions identically from either projection.
  const snap=n=>Math.round((n+1e-10)*100)/100;
  const fields=['width','depth','height','blockWidth','blockDepth','blockHeight','initialWaterline','mass','density','g'];
  const factor=k=>k==='density'?1000:1;
  function densitySI(text){
    const parts=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:e([+-]?\d+))?$/i.exec(text);
    return parts?parts[1]+'e'+(Number(parts[2]??0)+3):null;
  }
  let data={...Core.defaults},q=Core.solve(data),bounds=Core.presets(data),camera={...START},stage,view='orbit';
  let rows=[],vectors=false,drawID=0,holding=null,dirty=false,waterMode=false,waterDirty=false,previousArrowScale='';
  let parked=null,contextEpoch=0,restorePending=false,sideWitness=null,pageActive=true,meterOverview=null;const turns=new Map();
  const recallSnapshots=new WeakMap(),recallControls=new Map();
  try{stage=globalThis.BuoyancyCustomStage?.create(canvas)??null;}catch(_){}
  if(!stage)view='side';
  function hideError(){id('error').hidden=true;for(const k of fields)id(k).removeAttribute('aria-invalid');}
  function assign(){
    for(const k of fields){
      const input=id(k),lim=Core.limits?.[k];
      input.value=short(data[k]/factor(k));
      if(Array.isArray(lim)){input.min=String(lim[0]/factor(k));input.max=String(lim[1]/factor(k));}
    }
    hideError();
  }
  function recordSurface(){return stage&&view==='orbit'?canvas:svg;}
  function recordRect(node=recordSurface()){
    if(document.hidden)return null;
    const sizes=[];
    for(const el of [surface,node]){
      if(el.hidden||el.hasAttribute?.('hidden')||el.style?.visibility==='hidden')return null;
      const style=globalThis.getComputedStyle?.(el),r=el.getBoundingClientRect?.();
      if(style?.display==='none'||style?.visibility==='hidden'||style?.visibility==='collapse')return null;
      const size=[r?.width,r?.height,el.clientWidth,el.clientHeight];
      if(!size.every(n=>Number.isFinite(n)&&n>=30))return null;
      sizes.push(...size);
    }
    return sizes;
  }
  function controls(){
    id('record').disabled=!!meterOverview||dirty||waterDirty||!id('bottom-error').hidden||!recordRect();
    id('draft-flag').hidden=!dirty;
    id('tune-water').disabled=dirty;
    id('water-number').disabled=dirty;
    id('water-apply').disabled=dirty||!waterDirty;
    id('immersion').disabled=id('immersion-apply').disabled=dirty||waterDirty;syncRecallButtons();
  }
  function notice(result){
    hideError();const field=result?.field;if(fields.includes(field))id(field).setAttribute('aria-invalid','true');
    const message=field==='density'&&result?.code==='outside-control'?'液体密度的可调范围是 '+Core.limits.density.map(x=>x/1000).join('–')+' g/cm³。':(result?.message||'这些参数不能组成当前悬挂实验。');
    dirty=true;controls();t('error',message+' 未应用，实验仍用上一次有效参数。');id('error').hidden=false;t('setting-state','改动未应用');
    id('parameters').open=true;
    if(fields.includes(field))id(field).focus();
  }
  function clearWater(){
    waterDirty=false;
    id('water-number').value=String(data.initialWaterline);
    id('water-number').removeAttribute('aria-invalid');
    id('water-error').hidden=true;controls();
  }
  function tuneWater(on){
    if(on&&dirty)return;
    if(holding&&on!==waterMode)drop();
    waterMode=on;
    id('lift').hidden=on;id('water-edit').hidden=!on;
    id('tune-lift').setAttribute('aria-pressed',String(!on));
    id('tune-water').setAttribute('aria-pressed',String(on));
    clearWater();
    if(on)id('water-number').focus({preventScroll:true});
  }
  function waterNotice(result){
    waterDirty=true;
    id('water-number').setAttribute('aria-invalid','true');
    t('water-error',(result?.message||'请输入有效的初始液位。')+' 保留原液位。');
    id('water-error').hidden=false;controls();
    id('water-number').focus({preventScroll:true});
  }
  function returnToBench(){
    if(id('parameters').open){
      id('parameters').open=false;
      id('tune-lift').focus({preventScroll:true});
      id('station').scrollIntoView?.({block:'start'});
    }
  }
  // Prefer a clearly submerged preset over placing the top at exact contact.
  const fullPose=()=>bounds.full-Math.min(.35,(bounds.full-bounds.lowest)*.5);
  const immersedPercent=()=>q.mode==='air'?0:q.mode==='submerged'?100:q.immersed/q.blockHeight*100;
  const percentInput=()=>{const p=immersedPercent(),n=Number(p.toPrecision(12));return String(q.mode==='partial'&&(n===0||n===100)?p:n);};
  function clearImmersion(){
    id('immersion').removeAttribute('aria-invalid');id('immersion-error').hidden=true;t('immersion-error','');
  }
  function stamp(){
    const r=id('bottom');
    r.min=String(bounds.lowest);r.max=String(bounds.highest);r.step='any';r.value=String(q.bottom);
    r.setAttribute('aria-valuetext',cm(q.bottom));t('height-read',cm(q.bottom));
    const exact=id('bottom-number');exact.min=r.min;exact.max=r.max;
    if(document.activeElement!==exact)exact.value=positionText(q.bottom);
    for(const key of ['air','half','submerged']){
      const value=key==='submerged'?fullPose():bounds[key];
      id(key).setAttribute('aria-pressed',String(eq(q.bottom,value)));
    }
    t('tension',force(q.tension));t('waterline',cm(q.waterline));t('volume',volume(q.volume));
    const percent=immersedPercent(),input=id('immersion');
    if(document.activeElement!==input){
      input.value=percentInput();clearImmersion();
    }
    const label=q.mode==='air'?'0':q.mode==='submerged'?'100':percent<.01?'＜0.01':percent>99.99?'＞99.99':String(Number(fmt(percent)));
    t('immersion-live','当前 '+label+'% · 浸入 '+reading(q.immersed,2,'cm'));
    id('balance').hidden=!vectors;
    if(vectors)t('balance',forceNote(q));
    const a=Orbit.angles(camera),three=!!stage&&view==='orbit';
    canvas.hidden=!three;svg.toggleAttribute('hidden',three);controls();
    id('orbit').disabled=id('view-reset').disabled=!stage;
    id('orbit').setAttribute('aria-pressed',String(three));id('side').setAttribute('aria-pressed',String(!three));
    t('angle',three?Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°':stage?'固定正侧':'2D 正侧');
    t('view-reset',meterOverview?'返回全景':'复位视角');
    t('hint',three?(meterOverview?'近看测力计 · Esc 返回全景记录 · 滑块升降':Math.abs(a.elevation)>82?'拖画面环视 · 用滑块升降 · 双击表面近看':'拖画面环视 · 拖橙色拉柄升降 · 双击表面近看'):stage?'正侧固定 · 点自由 3D 环视':'3D 未启用 · 正侧可操作');
    const al=three?(meterOverview?'同一测力计近看，用滑块改变高度；Escape 返回原全景后记录。':'自定义浮力实验台，用方向键从上下左右环视；拖橙色拉柄或用滑块升降物块；双击实际测力计表面近看。'):'浮力正侧测量图，用滑块或者拖升降柄改变高度。';
    if(surface.getAttribute('aria-label')!==al)surface.setAttribute('aria-label',al);
  }
  function tryRestore(){
    if(!parked||!restorePending||document.hidden||holding)return false;
    const owner=parked,epoch=contextEpoch,sample=q,eye=camera,oldVisibility=canvas.style.visibility;
    // Give the original canvas its normal layout, leaving the live SVG and
    // its controls in place until the same apparatus actually draws once.
    let drawn=false;canvas.style.visibility='hidden';canvas.hidden=false;
    try{drawn=owner.drawRestored?.({solution:sample,camera:eye,view:'orbit',vectors})===true;}
    catch(_){}
    finally{canvas.style.visibility=oldVisibility??'';}
    if(!drawn||parked!==owner||contextEpoch!==epoch||sample!==q||eye!==camera||document.hidden){
      canvas.hidden=true;return false;
    }
    restorePending=false;parked=null;stage=owner;stamp();return true;
  }
  function gestureLayout(node){
    const sizes=recordRect(node),a=surface.getBoundingClientRect?.(),b=node.getBoundingClientRect?.();
    if(!sizes||!a||!b||![a.left,a.top,b.left,b.top].every(finite))return null;
    return [...sizes,a.left,a.top,b.left,b.top];
  }
  const sameLayout=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  function drawSide(sample=q,show=vectors){
    Plan.render(svg,sample,{showForces:show});
    const layout=gestureLayout(svg),axis=['data-y-floor','data-cm-scale','data-bottom-min','data-bottom-max'].map(k=>svg.getAttribute(k));
    sideWitness=layout&&svg.getAttribute('data-state')===sample.mode?{sample,layout,axis,show}:null;
    return !!sideWitness;
  }
  function paint(){
    drawID=0;
    const restored=!stage&&tryRestore();
    if(!stage||view==='side'){drawSide();return;}
    sideWitness=null;
    if(restored)return;
    try{stage.render({solution:q,camera,view,vectors});}
    catch(_){leaveMeter(false);try{stage.destroy();}catch(__){}stage=null;view='side';drop();stamp();drawSide();}
  }
  function queue(){if(!drawID)drawID=requestAnimationFrame(paint);}
  function apply(next,{draft=false,water=false}={}){
    const result=Core.solve(next);
    if(!result.ok){if(draft)notice(result);else if(water)waterNotice(result);return false;}
    if((draft||water)&&holding)drop();
    if(draft){const before=Plan.arrowScale(q),after=Plan.arrowScale(result);previousArrowScale=before.reference===after.reference?'':before.divisionLabel;}
    data=next;q=result;bounds=Core.presets(data);
    if(draft){dirty=false;hideError();clearBottom();clearImmersion();id('immersion').value=percentInput();tuneWater(false);t('setting-state','参数已应用');}
    if(water){clearWater();id('initialWaterline').value=String(next.initialWaterline);t('observation-status','已应用初始液位 '+String(next.initialWaterline)+' cm');}
    stamp();queue();return true;
  }
  function edit(){
    const next={...data};
    for(const k of fields){
      // Retain exact input for spill and neutral suspension. The density
      // unit conversion shifts its decimal exponent without rounding first.
      const s=id(k).value.trim(),raw=k==='density'?densitySI(s):s;
      if(!raw||!finite(Number(raw))){notice({field:k,message:'请填完整且有效的数字。'});return;}
      next[k]=raw;
    }
    if(apply(next,{draft:true}))returnToBench();
  }
  function clearBottom(){id('bottom-error').hidden=true;id('bottom-number').removeAttribute('aria-invalid');controls();}
  function lower(v,fromGrip=false){
    if(!finite(v))return;
    // The old grab owns just one starting height and projected rail.
    if(holding&&!fromGrip)drop();
    if(apply({...data,bottom:Math.max(bounds.lowest,Math.min(bounds.highest,v))}))clearBottom();
  }
  function setBottom(e){
    if(holding)drop();
    const el=e.target,v=el.value.trim()?Number(el.value):NaN;
    if(!finite(v)||!apply({...data,bottom:v})){
      el.setAttribute('aria-invalid','true');
      t('bottom-error','底高可填 '+cm(bounds.lowest)+' 至 '+cm(bounds.highest)+'。未改变当前物块位置。');
      id('bottom-error').hidden=false;controls();return;
    }
    clearBottom();el.value=positionText(q.bottom);
  }
  function observeForRecord(){
    const node=recordSurface(),before=recordRect(node),owner=stage,sample=q,eye=camera,show=vectors,mode=view;
    if(!before)return false;
    // The separate record click can arrive before the queued RAF. Deliver
    // this same sample first; the native stage already has a checked render
    // receipt for the actual measuring block and drawing buffer.
    let painted=false;
    try{
      if(node===svg){painted=drawSide(sample,show);}
      else painted=owner?.drawRestored?.({solution:sample,camera:eye,view:mode,vectors:show})===true;
    }catch(_){queue();}
    const after=recordRect(node);
    return painted&&owner===stage&&sample===q&&eye===camera&&show===vectors&&mode===view&&
      recordSurface()===node&&!!after&&before.every((n,i)=>n===after[i]);
  }
  function recordedCondition(k){
    // Core uses the committed decimal inputs for exact overflow and full
    // immersion reserve checks. Numeric q can collapse two legal conditions.
    // Normalize equivalent spellings without rounding their decimal digits.
    // Bottom and g, by contrast, are actually numeric Core inputs.
    if(k==='bottom'||k==='g')return String(q[k]);
    const raw=String(data[k]),m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(raw.trim());
    if(!m)return String(k==='density'?q[k]/1000:q[k]);
    const fraction=m[3]??m[4]??'';
    let digits=((m[2]??'0')+fraction).replace(/^0+/,''),
      exp=Number(m[5]??0)-fraction.length-(k==='density'?3:0);
    if(!digits)return '0';
    const trim=digits.match(/0+$/)?.[0].length??0;
    if(trim){digits=digits.slice(0,-trim);exp+=trim;}
    const point=digits.length+exp;
    const decimal=point<=0?'0.'+'0'.repeat(-point)+digits:
      point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point);
    return (m[1]==='-'?'-':'')+decimal;
  }

  function recallBasic(){
    return pageActive&&!document.hidden&&document.hasFocus?.()!==false&&!meterOverview&&!holding&&!turns.size&&!dirty&&!waterDirty&&
      !restorePending&&id('bottom-error').hidden&&id('immersion-error').hidden&&
      id('bottom-number').value.trim()!==''&&Number(id('bottom-number').value)===q.bottom&&
      id('immersion').value.trim()!==''&&Number(id('immersion').value)===Number(percentInput());
  }
  function syncRecallButtons(){
    if(!recallControls.size)return;
    const enabled=recallBasic()&&!id('record').disabled;
    for(const button of recallControls.values())button.disabled=!enabled;
  }
  // Preserve the original accepted decimal spelling, including density's
  // exact exponent conversion. Do not reconstruct from formatted readouts.
  function recallFields(raw){
    const shown={};
    for(const k of fields){
      if(k!=='density'){shown[k]=String(raw[k]);continue;}
      const typed=id(k).value.trim(),actual=String(raw[k]),converted=densitySI(typed);
      if(converted===actual||typeof raw[k]==='number'&&Number(converted)===raw[k])shown[k]=typed;
      else{
        const m=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:e([+-]?\d+))?$/i.exec(actual);
        if(!m)return null;
        const exp=Number(m[2]??0)-3;
        shown[k]=exp===0?m[1]:m[1]+'e'+exp;
      }
    }
    return Object.freeze(shown);
  }
  // New recall verifies the actual authored SVG primitives and current
  // one-centimetre transform. The original side observation gate is unchanged.
  function sideForReuse(sample,show){
    if(!drawSide(sample,show))return false;
    const floor=Number(svg.getAttribute('data-y-floor')),scale=Number(svg.getAttribute('data-cm-scale'));
    if(!(Number.isFinite(floor)&&Number.isFinite(scale)&&scale>0)||
      Number(svg.getAttribute('data-bottom-min'))!==sample.lowest||Number(svg.getAttribute('data-bottom-max'))!==sample.highest)return false;
    const one=role=>{
      const hits=svg.querySelectorAll('[data-role="'+role+'"]');
      if(hits.length!==1)return null;
      const e=hits[0];for(let p=e;p&&p!==svg;p=p.parentElement){
        const style=globalThis.getComputedStyle?.(p);
        if(p.hidden||p.hasAttribute?.('hidden')||p.getAttribute?.('visibility')==='hidden'||p.getAttribute?.('opacity')==='0'||
          style?.visibility==='hidden'||style?.display==='none'||style?.opacity==='0')return null;
      }
      return e;
    };
    const tank=one('tank'),liquid=one('liquid'),body=one('block'),line=one('waterline'),meter=one('tension'),
      at=(e,k,v)=>e?.hasAttribute(k)&&Number.isFinite(Number(e.getAttribute(k)))&&Math.abs(Number(e.getAttribute(k))-v)<1e-6,
      shows=e=>e?.getAttribute('fill')&&e.getAttribute('fill')!=='none',
      viewbox=svg.getAttribute('viewBox')?.split(/\s+/).map(Number);
    if(!viewbox||viewbox.length!==4||!viewbox.every(Number.isFinite)||viewbox[2]<=0||viewbox[3]<=0)return false;
    const x=Number(body?.getAttribute('x')),y=Number(body?.getAttribute('y')),w=Number(body?.getAttribute('width')),h=Number(body?.getAttribute('height'));
    return !!(shows(tank)&&shows(liquid)&&shows(body)&&tank.tagName?.toLowerCase()==='rect'&&liquid.tagName?.toLowerCase()==='rect'&&body.tagName?.toLowerCase()==='rect'&&
      at(tank,'width',sample.width*scale)&&at(tank,'height',sample.height*scale)&&at(tank,'y',floor-sample.height*scale)&&
      at(liquid,'width',sample.width*scale)&&at(liquid,'height',sample.waterline*scale)&&at(liquid,'y',floor-sample.waterline*scale)&&
      at(body,'width',sample.blockWidth*scale)&&at(body,'height',sample.blockHeight*scale)&&at(body,'y',floor-(sample.bottom+sample.blockHeight)*scale)&&
      [x,y,w,h].every(Number.isFinite)&&w>0&&h>0&&x>=viewbox[0]&&y>=viewbox[1]&&x+w<=viewbox[0]+viewbox[2]+1e-6&&y+h<=viewbox[1]+viewbox[3]+1e-6&&
      line?.tagName?.toLowerCase()==='line'&&line.getAttribute('stroke')&&line.getAttribute('stroke')!=='none'&&at(line,'y1',floor-sample.waterline*scale)&&at(line,'y2',floor-sample.waterline*scale)&&
      meter?.textContent===force(sample.tension));
  }
  function recallRow(entry,button){
    if(recallControls.get(entry)!==button||!rows.includes(entry)||button.disabled||button.isConnected===false)return;
    const stored=recallSnapshots.get(entry);
    if(!stored||!recallBasic()||!recordRect())return;
    const owner=stage,sample=q,inputs=data,eye=camera,show=vectors,mode=view,node=recordSurface(),layout=recordRect(node);
    const unchanged=()=>recallBasic()&&rows.includes(entry)&&recallControls.get(entry)===button&&
      owner===stage&&sample===q&&inputs===data&&eye===camera&&show===vectors&&mode===view&&recordSurface()===node&&
      sameLayout(layout,recordRect(node));
    const refuse=message=>{
      button.textContent='复用未成功';button.title=message;t('observation-status',message);
    };
    const candidate=Core.solve(stored.raw);
    if(!candidate.ok||JSON.stringify(candidate)!==stored.solution){refuse('原记录的精确参数已不能复用。');return;}
    // Only current observed surfaces can perform an explicit reuse. First
    // draw the currently committed sample, then the exact recorded inputs.
    // A failed trial restores the old physical apparatus before returning.
    const paintSample=s=>{
      try{return node===svg?sideForReuse(s,show):owner?.drawForReuse?.({solution:s,camera:eye,view:mode,vectors:show})===true;}
      catch(_){return false;}
    };
    if(!layout||!paintSample(sample)||!unchanged()){
      queue();refuse('请返回可见的实验全景后复用。');return;
    }
    if(!paintSample(candidate)||!unchanged()){
      if(owner===stage&&sample===q&&inputs===data&&eye===camera&&show===vectors&&mode===view&&recordSurface()===node){
        try{if(node===svg)drawSide(sample,show);else owner?.drawRestored?.({solution:sample,camera:eye,view:mode,vectors:show});}
        catch(_){}
        queue();
      }
      refuse('本组器材未能完整呈现，已保留当前参数。');return;
    }
    const beforeScale=Plan.arrowScale(q),afterScale=Plan.arrowScale(candidate);
    previousArrowScale=beforeScale.reference===afterScale.reference?'':beforeScale.divisionLabel;
    // The existing commit path still obtains its solution from Core; the
    // stored sample and the two successful presentations authorize no log.
    if(!apply({...stored.raw}))return;
    for(const k of fields)id(k).value=stored.shown[k];
    id('bottom-number').value=positionText(q.bottom);id('immersion').value=percentInput();
    clearBottom();clearImmersion();clearWater();hideError();
    t('setting-state','已复用记录参数');t('observation-status','已复用本组参数。当前结果尚未重新记录。');
    button.textContent='复用本组';button.removeAttribute('title');syncRecallButtons();
    id('station').scrollIntoView?.({block:'start'});
    surface.focus({preventScroll:true});
  }
  function record(){
    if(meterOverview){t('observation-status','返回全景后再记录。');return;}
    if(dirty||waterDirty||!id('bottom-error').hidden)return;
    if(!observeForRecord()){controls();t('observation-status','当前测量画面未呈现，本次未记录。');return;}
    const conditions=Object.fromEntries(Object.keys(Core.defaults).map(k=>[k,recordedCondition(k)]));
    const key=JSON.stringify(conditions);
    // A rounded position can put a half-immersed block back in air. Keep two decimals only when lossless.
    const bottom=Number(fmt(q.bottom))===q.bottom?cm(q.bottom):positionText(q.bottom)+' cm';
    const col=[bottom,[conditions.width,conditions.depth,conditions.height].join('×')+' / '+[conditions.blockWidth,conditions.blockDepth,conditions.blockHeight].join('×'),
      conditions.initialWaterline+' cm · '+conditions.mass+' g',conditions.density+' g/cm³ · '+conditions.g+' m/s²',cm(q.waterline)+' / '+volume(q.volume),force(q.tension)];
    const entry={key,col},raw=Object.freeze({...data,bottom:q.bottom}),shown=recallFields(raw);
    if(shown)recallSnapshots.set(entry,Object.freeze({raw,shown,solution:JSON.stringify(q)}));
    rows=rows.filter(r=>r.key!==key);rows.push(entry);if(rows.length>10)rows.shift();
    const target=id('log');target.replaceChildren();recallControls.clear();
    for(const [i,r] of rows.entries()){
      const tr=document.createElement('tr');
      for(const [j,a] of r.col.entries()){
        const c=document.createElement('td');c.textContent=a;
        if(j===0&&recallSnapshots.has(r)){
          const button=document.createElement('button');button.type='button';
          button.textContent='复用本组';button.setAttribute('data-bc-reuse','');
          button.setAttribute('aria-label','复用第 '+(i+1)+' 条真实记录的参数，不自动记录');
          button.style.display='block';button.style.minHeight='44px';button.style.marginTop='.18rem';
          button.addEventListener('click',()=>recallRow(r,button));
          recallControls.set(r,button);c.append(button);
        }
        tr.append(c);
      }
      target.append(tr);
    }
    id('journal').hidden=false;syncRecallButtons();t('observation-status','已记录当前参数和读数');
  }
  function leaveMeter(redraw=true){
    if(!meterOverview)return false;
    const pointers=[...turns.keys(),...(holding?[holding.id]:[])];drop();
    for(const pointer of pointers)try{if(surface.hasPointerCapture(pointer))surface.releasePointerCapture(pointer);}catch(_){}
    camera=meterOverview;meterOverview=null;stage?.revokeGrip?.();
    if(redraw){stamp();queue();}
    return true;
  }
  function meterDoubleClick(e){
    if(!pageActive||document.hidden||document.hasFocus?.()===false||!stage||view!=='orbit'||holding||turns.size||dirty||waterDirty||
      e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const face=stage.pickInstrument?.(e.clientX,e.clientY,{solution:q,camera,view,vectors});
    if(!face)return;
    e.preventDefault();if(leaveMeter())return;
    meterOverview=camera;camera={...camera,azimuth:face==='rear'?180:0,elevation:0,zoom:1,focusMeter:true};
    surface.focus({preventScroll:true});stamp();queue();
  }
  function mode(next){drop();leaveMeter(false);view=stage||parked?next:'side';stamp();queue();}
  function rotate(x,y){if(holding)drop();camera=Orbit.turn(camera,x,y);stamp();queue();}
  function currentLift(side){
    if(!pageActive||document.hidden||document.hasFocus?.()===false)return null;
    if(side){
      const w=sideWitness,l=gestureLayout(svg);
      return w?.sample===q&&w.show===vectors&&sameLayout(w.layout,l)?w:null;
    }
    return stage?.takeGrip?.({solution:q,camera,view,vectors})||null;
  }
  function holdOwner(e,h){
    return e.pointerId===h.id&&e.pointerType===h.kind&&finite(e.timeStamp)&&e.timeStamp>=h.time;
  }
  function holdPoint(e,h,released=false){
    return holdOwner(e,h)&&e.isPrimary!==false&&finite(e.clientX)&&finite(e.clientY)&&
      (released?e.button===0&&e.buttons===0:(e.button===0||e.button===-1)&&e.buttons===1);
  }
  function holdCurrent(h){
    if(!pageActive||document.hidden||document.hasFocus?.()===false||document.activeElement!==surface||
      !surface.hasPointerCapture?.(h.id)||h.owner!==stage||h.mode!==view||h.eye!==camera||h.show!==vectors)return false;
    if(!sameLayout(h.layout,gestureLayout(h.side?svg:canvas)))return false;
    if(h.side){
      const w=sideWitness;
      return !!w&&w.show===vectors&&sameLayout(w.layout,h.witness.layout)&&sameLayout(w.axis,h.witness.axis);
    }
    return stage?.validGrip?.(h.witness)===true;
  }
  function start(e){
    if(holding){
      if((e.pointerId===holding.id&&e.pointerType===holding.kind&&(e.button!==0||e.buttons!==1))||
        (holding.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==holding.id))drop();
      return;
    }
    if(e.button!==0||turns.size>=2)return;
    const p=[e.clientX,e.clientY],side=!stage||view==='side';
    const hit=side?e.target.closest?.('[data-lift]'):!turns.size&&stage?.pick?.(...p);
    if(!hit&&(side||!stage))return;
    const witness=hit?currentLift(side):null;
    if(hit&&(!witness||!['mouse','touch','pen'].includes(e.pointerType)||e.isPrimary===false||e.buttons!==1||
      ![e.pointerId,e.timeStamp,...p].every(finite))){queue();return;}
    // Moving focus can synchronously commit a newly typed bottom.
    try{surface.focus({preventScroll:true});}catch(_){}
    if(hit){
      if(currentLift(side)!==witness){queue();return;}
      holding={id:e.pointerId,p,bottom:q.bottom,side,kind:e.pointerType,time:e.timeStamp,owner:stage,mode:view,eye:camera,
        show:vectors,layout:gestureLayout(side?svg:canvas),witness};
      if(!side)stage?.beginDrag?.();
    }else turns.set(e.pointerId,p);
    try{surface.setPointerCapture(e.pointerId);}catch(_){}
    if(holding&&!surface.hasPointerCapture?.(e.pointerId)){drop();return;}
    surface.classList.add('active');syncRecallButtons();e.preventDefault();
  }
  function applyLift(e,h){
    const p=[e.clientX,e.clientY];let d;
    if(h.side){const a=Plan.liftAt(svg,h.p[1]),b=Plan.liftAt(svg,p[1]);if(finite(a)&&finite(b))d=b-a;}
    else d=stage?.verticalDelta?.(...h.p,...p);
    if(!finite(d)){drop();return;}
    const wanted=Math.max(bounds.lowest,Math.min(bounds.highest,Math.abs(d)<.005?h.bottom:snap(h.bottom+d)));
    h.time=e.timeStamp;
    if(wanted!==q.bottom)lower(wanted,true);
    e.preventDefault();
  }
  function move(e){
    const p=[e.clientX,e.clientY];
    if(holding?.id===e.pointerId){
      const h=holding;if(!holdOwner(e,h))return;
      let packets=[];
      try{packets=e.getCoalescedEvents?.()||[];}catch(_){drop();return;}
      if(!holdCurrent(h)||![...packets.filter(v=>!finite(v.timeStamp)||v.timeStamp>=h.time),e].every(v=>holdPoint(v,h))){drop();return;}
      applyLift(e,h);return;
    }
    if(!turns.has(e.pointerId))return;
    const prior=turns.get(e.pointerId),other=[...turns].find(([i])=>i!==e.pointerId)?.[1];
    if(other){const dst=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);if(dst(prior,other)>2){camera=Zoom.magnify(camera,dst(p,other)/dst(prior,other));queue();}}
    else rotate((p[0]-prior[0])*.5,(prior[1]-p[1])*.35);
    turns.set(e.pointerId,p);e.preventDefault();
  }
  function drop(e){
    if(holding&&(!e||e.pointerId===holding.id)){
      const pointer=holding.id;
      if(!holding.side)stage?.endDrag?.();
      holding=null;
      if(!e)try{if(surface.hasPointerCapture(pointer))surface.releasePointerCapture(pointer);}catch(_){}
      if(restorePending)queue();
    }
    if(e)turns.delete(e.pointerId);else turns.clear();
    if(!holding&&!turns.size)surface.classList.remove('active');syncRecallButtons();
  }
  id('immersion').addEventListener('input',()=>{clearImmersion();syncRecallButtons();});
  id('bottom-number').addEventListener('input',syncRecallButtons);
  id('immersion-form').addEventListener('submit',e=>{
    e.preventDefault();
    if(dirty||waterDirty)return;
    const el=id('immersion'),text=el.value.trim(),percent=text?Number(text):NaN;
    if(!finite(percent)||percent<0||percent>100){
      el.setAttribute('aria-invalid','true');t('immersion-error','请填 0–100%。物块位置未变。');id('immersion-error').hidden=false;return;
    }
    // For the rectangular sample, h = (original waterline - bottom) / free area fraction.
    // Keep the model as the sole source of both displacement and the new reading.
    const h=percent/100*q.blockHeight,free=1-q.blockArea/q.tankArea;
    const bottom=percent===0?bounds.air:percent===100?fullPose():q.initialWaterline-h*free;
    // Refuse an input too close to the endpoint for this geometry to represent.
    const candidate=Core.solve({...data,bottom});
    if(!candidate.ok||((percent>0&&percent<100)&&candidate.mode!=='partial')){
      el.setAttribute('aria-invalid','true');t('immersion-error','这个比例太接近边界。请略微调整，物块位置未变。');id('immersion-error').hidden=false;return;
    }
    lower(bottom);clearImmersion();el.value=percentInput();syncRecallButtons();
  });
  id('settings').addEventListener('submit',e=>{e.preventDefault();edit();});
  for(const k of fields)id(k).addEventListener('input',()=>{
    if(waterMode)tuneWater(false);
    dirty=true;controls();id(k).removeAttribute('aria-invalid');t('setting-state','更改未应用');
  });
  id('tune-lift').addEventListener('click',()=>tuneWater(false));
  id('tune-water').addEventListener('click',()=>tuneWater(true));
  id('water-number').addEventListener('input',()=>{
    if(!waterMode||dirty)return;
    waterDirty=true;
    id('water-number').removeAttribute('aria-invalid');id('water-error').hidden=true;controls();
  });
  id('water-edit').addEventListener('submit',e=>{
    e.preventDefault();
    if(!waterMode||!waterDirty||dirty)return;
    const next=id('water-number').value.trim();
    apply({...data,initialWaterline:next},{water:true});
  });
  id('reset').addEventListener('click',()=>{apply({...Core.defaults},{draft:true});assign();t('setting-state','已恢复默认参数');returnToBench();});
  id('bottom').addEventListener('input',e=>lower(e.target.valueAsNumber));
  id('bottom-number').addEventListener('change',setBottom);
  id('bottom-number').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setBottom(e);}});
  id('bottom').addEventListener('keydown',e=>{
    const k={ArrowLeft:-.05,ArrowDown:-.05,ArrowRight:.05,ArrowUp:.05,PageDown:-.5,PageUp:.5,Home:-Infinity,End:Infinity}[e.key];
    if(k===undefined)return;
    lower(k===-Infinity?bounds.lowest:k===Infinity?bounds.highest:snap(q.bottom+k));e.preventDefault();
  });
  id('air').addEventListener('click',()=>lower(bounds.air));id('half').addEventListener('click',()=>lower(bounds.half));id('submerged').addEventListener('click',()=>lower(fullPose()));
  id('vectors').addEventListener('change',e=>{vectors=e.target.checked;stamp();queue();});
  id('record').addEventListener('click',record);
  id('clear').addEventListener('click',()=>{rows=[];recallControls.clear();id('log').replaceChildren();id('journal').hidden=true;id('record').focus();});
  function end(e){
    const h=holding;
    if(!h||h.id!==e.pointerId){drop(e);return;}
    // A delayed/foreign packet is not the release of the actual held
    // contact. Native cancellation/lost capture never invents travel.
    if(e.pointerType&&e.pointerType!==h.kind||finite(e.timeStamp)&&e.timeStamp<h.time)return;
    if(e.type==='lostpointercapture'&&surface.hasPointerCapture?.(h.id))return;
    if(e.type==='pointerup'&&holdCurrent(h)&&holdPoint(e,h,true))applyLift(e,h);
    drop(e);
  }
  id('orbit').addEventListener('click',()=>mode('orbit'));id('side').addEventListener('click',()=>mode('side'));
  id('view-reset').addEventListener('click',()=>{if(leaveMeter())return;camera={...START};mode('orbit');});
  id('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){t('setting-state','当前浏览器不允许全屏。');}});
  id('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{if(holding)drop();id('exit').hidden=!document.fullscreenElement;queue();});
  surface.addEventListener('dblclick',meterDoubleClick);
  surface.addEventListener('pointerdown',start);surface.addEventListener('pointermove',move);
  for(const k of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(k,end);
  window.addEventListener('blur',()=>{drop();stage?.revokeGrip?.();sideWitness=null;});
  window.addEventListener('focus',()=>{stage?.revokeGrip?.();sideWitness=null;syncRecallButtons();queue();});
  surface.addEventListener('blur',()=>{if(holding)drop();});
  window.addEventListener('pagehide',()=>{pageActive=false;drop();stage?.revokeGrip?.();sideWitness=null;});
  window.addEventListener('pageshow',()=>{pageActive=true;drop();stage?.revokeGrip?.();sideWitness=null;queue();});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextEpoch++;restorePending=false;
    leaveMeter(false);
    if(stage){
      const focus=document.activeElement,spins=[...turns.keys()];
      drop();for(const pointer of spins)try{
        if(surface.hasPointerCapture(pointer))surface.releasePointerCapture(pointer);
      }catch(_){}
      parked=stage;stage=null;
      stamp();
      if(focus===canvas||focus===id('orbit')||focus===id('view-reset'))surface.focus({preventScroll:true});
    }
    queue();
  });
  canvas.addEventListener('webglcontextrestored',e=>{
    if(e.isTrusted!==true||!parked)return;
    restorePending=true;syncRecallButtons();queue();
  });
  document.addEventListener('visibilitychange',()=>{stage?.revokeGrip?.();sideWitness=null;if(document.hidden)drop();else queue();controls();});
  surface.addEventListener('keydown',e=>{if(!stage||view!=='orbit'||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='Escape'&&leaveMeter()){e.preventDefault();return;}const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];if(d){rotate(...d);e.preventDefault();}});
  surface.addEventListener('wheel',e=>{if(!stage||view!=='orbit'||document.activeElement!==surface||e.ctrlKey)return;if(holding)drop();camera=Zoom.magnify(camera,Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.0017));e.preventDefault();queue();},{passive:false});
  new ResizeObserver(()=>{if(holding&&!sameLayout(holding.layout,gestureLayout(holding.side?svg:canvas)))drop();controls();queue();}).observe(surface);
  assign();clearWater();stamp();queue();
})();
