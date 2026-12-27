/* Outdoor ideal-water classroom. Original apparatus dials and readouts, one
 * shared draw owner. Time/configuration/observation are separate transactions. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceThermalOpenArea=api;})(globalThis,function(){'use strict';
 function install({THREE:T,scene,camera,renderer,canvas,viewport,campus,motion,core,evidence,teaching,document:doc,controlsHost,stage,table,court:Factory,readView,returnButton,scope,uncovered,makeCanvas,resetKeys,reduced=()=>false}={}){
  if(!Factory?.create||!readView?.create||!core?.solve||!stage?.createApparatus||!scope||!uncovered||!returnButton?.querySelector||!Array.isArray(campus?.colliders))return null;
  const lesson=teaching?.create(core,evidence);
  if(!lesson||!doc?.createElement||!controlsHost?.append)return null;
  let solution=lesson.state().solution,court=null,reader=null,solids=[],press=null,powerPress=null,panel=null,frameAt=null,image=false,dead=false,signCount=0,drawCount=0,lastSide=null,submitted=null,finder=null,conditionDraft=null,conditionRecovery=null;const finderOffers=new WeakSet();
  const host=viewport.parentElement;let message='',timeInput,trialButton,exampleButton,pressureButton,readButton,recordButton,seekButton,timeLabel,statusLabel,seekRow,review,reviewSummary,reviewRows,reviewCount=-1,actionRow,conditionsButton,conditionEditor,conditionForm,conditionApply,conditionCancel;
  const conditionFields=['power','mass','initialTemperature','pressure'],conditionLabels={power:['净输入功率','W'],mass:['初始水量','g'],initialTemperature:['初温','°C'],pressure:['环境气压','kPa']},conditionInputs={a:{},b:{}};
  const span=returnButton.querySelector('span'),word=span?.textContent,hidden=returnButton.hidden,oldLabel=viewport.getAttribute('aria-label');
  const P=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
  function restore(){host?.removeAttribute?.('data-thermal-read');if(span)span.textContent=word;returnButton.hidden=hidden;viewport.setAttribute('aria-label',oldLabel||'三维广场');}
  function release(){const p=press;press=null;if(p&&viewport.hasPointerCapture?.(p.id))viewport.releasePointerCapture(p.id);}
  function close(){if(dead)return true;clearConditions();cancelFinder();release();releasePower();if(reader&&!reader.destroy())return false;dead=true;panel?.remove();panel=null;
   for(const r of solids){const i=campus.colliders.indexOf(r);if(i>=0)campus.colliders.splice(i,1);}
   court?.dispose();restore();return true;}
  try{
   court=Factory.create({THREE:T,mount:scene,stage,table,makeCanvas,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});if(!court)return null;
   if(!court.sync(solution,camera))throw Error('thermal snapshot unavailable');
   reader=readView.create({THREE:T,court,scene,camera,renderer,canvas,motion,obstacles:()=>campus.colliders,bounds:campus.bounds,isUncovered:uncovered,reduced});
   if(!reader?.target||!reader.dialAt||!reader.dialGeometry)throw Error('thermal readout tap unavailable');
   solids=court.solids();campus.colliders.push(...solids);buildPanel();
  }catch(_){close();return null;}
  function abandon(){
   if(dead)return;clearConditions();cancelFinder();release();releasePower();lesson.resetMarks();submitted=null;dead=true;panel?.remove();panel=null;
   for(const r of solids){const i=campus.colliders.indexOf(r);if(i>=0)campus.colliders.splice(i,1);}
   court?.dispose();restore();
  }
  const model=court.experiment.root,faces=['front-a','front-b','back-a','back-b'].map(n=>model.getObjectByName('readout-'+n)),
   dials=['a','b'].map(k=>model.getObjectByName('heater-power-dial-'+k)),rotors=Object.fromEntries(['a','b'].map(k=>[k,model.getObjectByName('heater-power-rotor-'+k)]));
  function dialFocus(){const m=/^heater-power-dial-([ab])$/.exec(reader?.focusId()||'');return m?.[1]??null;}
  function labelFocus(){const m=/^readout-(?:front|back)-([ab])$/.exec(reader?.focusId()||'');return m?.[1]??null;}
  function status(text){message=text;panelPaint();}
  function putText(n,v){if(n.textContent!==v)n.textContent=v;}
  function el(name,label){const n=doc.createElement(name);if(label!==undefined)n.textContent=label;return n;}
  function button(id,txt,action){const b=el('button',txt);b.id='thermal-'+id;b.type='button';b.addEventListener('click',e=>{e.preventDefault();if(!b.disabled)action();});return b;}
  // Use the same exact threshold convention as the original donor cards.
  // Scientific clock identity is rational; label rounding is never the time.
  function timeText(raw){
   const text=String(raw);let n,d;
   if(text.includes('/')){const [a,b]=text.split('/');n=BigInt(a);d=BigInt(b);}
   else{const [a,e='0']=text.toLowerCase().split('e'),scale=(a.split('.')[1]?.length||0)-Number(e);n=BigInt(a.replace('.',''));d=1n;
    if(scale>0)d=10n**BigInt(scale);else if(scale<0)n*=10n**BigInt(-scale);}
   const m=n*1000n/d;
   const fmt=u=>String(Number(u)/1000);
   if(n*1000n%d===0n)return fmt(m);
   return fmt(m)+'<t<'+fmt(m+1n);
  }
  const phases={unpowered:'不加热',heating:'未沸腾','at-boil':'刚到沸点',boiling:'正在沸腾',dry:'无液水'};
  const temperatureFormat=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:2,useGrouping:false});
  function realReading(g){
   if(g.temperature===null)return '—';
   const numeric=temperatureFormat.format(g.temperature),near=g.phase==='heating'&&numeric===temperatureFormat.format(g.boilingPoint);
   const exact=typeof g.boilingPointExact==='object'?g.boilingPointExact.text:g.boilingPointExact;
   return (!near?'':exact===String(Number(numeric))?'<':'≈')+numeric;
  }
  function massText(v){return v>0&&v<.01?'<0.01':(Number(short(v))===v?'':'≈')+short(v);}
  const realPhase=g=>phases[g.phase]||'';
  function buildPanel(){
   panel=el('section');panel.id='thermal-teaching';panel.className='thermal-teaching-panel';panel.hidden=true;panel.setAttribute('aria-label','水的加热与沸腾：理想模型');
   timeLabel=el('strong');timeLabel.className='thermal-time';timeInput=el('input');timeInput.id='thermal-model-time';timeInput.type='text';timeInput.inputMode='decimal';timeInput.setAttribute('aria-label','模型时间，单位秒');timeInput.value=solution.paramsExact.t;
   timeInput.addEventListener('input',()=>{if(finder||conditionDraft){timeInput.value=solution.paramsExact.t;return;}if(!panel.hidden){releasePower();lesson.draft(timeInput.value!==solution.paramsExact.t);status('时间待应用');}});
   seekButton=button('seek','到时刻',()=>change('seek',timeInput.value));
   const form=el('form');form.addEventListener('submit',e=>{e.preventDefault();if(!seekButton.disabled)change('seek',timeInput.value);});form.append(timeInput,seekButton);seekRow=form;
   trialButton=button('new-trial','新一轮',()=>change('trial'));
   exampleButton=button('example','示例',()=>change('example'));
   pressureButton=button('pressure-example','气压对照',()=>change('pressure-example'));pressureButton.setAttribute('aria-label','原虚拟对照：仅两杯环境气压不同');
   readButton=button('observe','核对读数',observe);
   recordButton=button('record','记一次',record);
   actionRow=el('div');actionRow.className='thermal-actions';
   conditionsButton=button('conditions','实验条件',beginConditions);conditionsButton.title='从0秒开始新一轮，保留原模型记录';conditionsButton.setAttribute('aria-expanded','false');conditionsButton.setAttribute('aria-controls','thermal-condition-editor');
   actionRow.append(timeLabel,seekRow,trialButton,exampleButton,pressureButton,conditionsButton,readButton,recordButton);
   conditionEditor=el('section');conditionEditor.id='thermal-condition-editor';conditionEditor.hidden=true;conditionEditor.setAttribute('aria-label','新一轮双杯初始条件');
   conditionForm=el('form');const fields=el('div');fields.className='thermal-condition-grid';
   fields.append(el('span','初始条件'),el('strong','A 杯'),el('strong','B 杯'));
   for(const field of conditionFields){const [name,unit]=conditionLabels[field];fields.append(el('span',name+' · '+unit));
    for(const k of ['a','b']){const input=el('input');input.id='thermal-condition-'+k+'-'+field;input.type='text';input.inputMode='decimal';input.maxLength=85;input.autocomplete='off';input.setAttribute('aria-label',k.toUpperCase()+' 杯'+name+'，'+unit);input.value=solution.paramsExact[k][field];conditionInputs[k][field]=input;
     input.addEventListener('input',()=>conditionInput(k,field));fields.append(input);}}
   const choices=el('div');choices.className='thermal-condition-buttons';
   conditionApply=button('condition-apply','应用 · 从 0 秒开始',applyConditions);conditionApply.type='submit';conditionCancel=button('condition-cancel','取消',()=>dismissConditions(true,'条件未应用'));choices.append(conditionApply,conditionCancel);
   conditionForm.append(fields,choices);conditionForm.addEventListener('submit',e=>{e.preventDefault();applyConditions();});conditionEditor.append(conditionForm);
   conditionEditor.addEventListener('keydown',e=>{if(!conditionDraft||conditionDraft.committing)return;e.stopPropagation();if(e.key==='Escape'&&!e.isComposing&&e.keyCode!==229&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();dismissConditions(true,'条件未应用');}});
   conditionEditor.addEventListener('focusout',e=>{if(conditionDraft&&!conditionDraft.committing&&e.relatedTarget&&!conditionEditor.contains(e.relatedTarget))dismissConditions(false,'条件未应用');});
   statusLabel=el('small');statusLabel.id='thermal-model-status';statusLabel.setAttribute('role','status');
   review=el('details');review.id='thermal-records';reviewSummary=el('summary','模型记录（0/'+lesson.state().recordLimit+'）');const grid=el('table'),head=el('thead'),tr=el('tr');
   for(const label of ['时刻 s','A W','B W','A °C / 相态','B °C / 相态','A g','B g'])tr.append(el('th',label));
   head.append(tr);reviewRows=el('tbody');grid.append(head,reviewRows);review.append(reviewSummary,grid);panel.append(actionRow,conditionEditor,statusLabel,review);controlsHost.append(panel);
  }
  function short(n){return n===null?'—':String(Number(n.toFixed(2)));}
  function panelPaint(){
   if(!panel)return;const local=owns()||scope()&&nearArea();panel.hidden=!local;
   if(!local){if(review)review.open=false;clearConditions();return;}
   const state=lesson.state(),phase=reader.phase(),focus=phase==='ready'?dialFocus():null,read=phase==='ready'?labelFocus():null,
    ok=!finder&&!conditionDraft&&!conditionRecovery&&scope()&&(phase==='idle'||phase==='ready')&&!press&&!powerPress&&!review.open,near=owns(),editing=!!conditionDraft&&!conditionDraft.committing;
   if(actionRow.hidden!==editing)actionRow.hidden=editing;if(conditionEditor.hidden===editing)conditionEditor.hidden=!editing;conditionsButton.hidden=near;conditionsButton.disabled=!ok||near||state.dirty||!seen();const expanded=editing?'true':'false';if(conditionsButton.getAttribute('aria-expanded')!==expanded)conditionsButton.setAttribute('aria-expanded',expanded);
   if(conditionApply.disabled===editing)conditionApply.disabled=!editing;if(conditionCancel.disabled===editing)conditionCancel.disabled=!editing;for(const k of ['a','b'])for(const field of conditionFields){const input=conditionInputs[k][field];if(input.disabled===editing)input.disabled=!editing;}
   review.hidden=!!finder||!!conditionDraft||near||state.records.length===0;if(review.hidden)review.open=false;
   if(reviewCount!==state.records.length){reviewCount=state.records.length;putText(reviewSummary,'模型记录（'+reviewCount+'/'+state.recordLimit+'）');reviewRows.replaceChildren(...state.records.map(row=>{
    const n=el('tr'),v=row.snap;const clock=el('td',timeText(v.time.text));clock.title='精确时刻 '+v.time.text+' s';n.append(clock);
    const pressureDiff=v.changed.includes('pressure'),watts=k=>v.conf.exact[k].power.text+(pressureDiff?' W · '+v.conf.exact[k].pressure.text+' kPa':'');
    for(const val of [watts('a'),watts('b'),realReading(v.a)+' / '+realPhase(v.a),realReading(v.b)+' / '+realPhase(v.b),massText(v.a.remaining),massText(v.b.remaining)])n.append(el('td',val));
    const conf=el('tr');conf.className='thermal-record-conditions';const cell=el('td');cell.setAttribute('colspan','7');
    for(const k of ['a','b']){const p=v.conf.exact[k];cell.append(el('span',k.toUpperCase()+' 初始：'+p.mass.text+' g · '+p.initialTemperature.text+' °C · '+p.pressure.text+' kPa'));}conf.append(cell);return [n,conf];}).flat());}
   putText(timeLabel,'模型 '+timeText(solution.paramsExact.t)+' s');timeLabel.title='精确模型时刻 '+solution.paramsExact.t+' 秒';
   seekRow.hidden=near;trialButton.hidden=!!read;exampleButton.hidden=near;pressureButton.hidden=near;readButton.hidden=!read;recordButton.hidden=near;
   timeInput.disabled=!ok||near;seekButton.disabled=!ok||near;trialButton.disabled=!ok;exampleButton.disabled=!ok||near;pressureButton.disabled=!ok||near;
   readButton.disabled=!ok||!read||state.dirty;recordButton.disabled=!ok||near||!state.canRecord;
   if(read)putText(readButton,'核对 '+read.toUpperCase());
   const pressureText=solution.paramsExact.a.pressure!==solution.paramsExact.b.pressure?'环境气压 '+solution.paramsExact.a.pressure+' / '+solution.paramsExact.b.pressure+' kPa（模型） · ':'';
   const hint=powerPress?.preview!=null?'预调 '+powerPress.preview+' W，松手确认':focus?(focus.toUpperCase()+' 净功率 '+solution.paramsExact[focus].power+' W · '+(state.canSetPower?'转动刻线':'新一轮后可调整')):'同一时刻核对 A / B：'+(state.seenA?'A✓':'A○')+' '+(state.seenB?'B✓':'B○')+' · 已记 '+state.records.length+'/'+state.recordLimit+(state.records.length>=state.recordLimit?'（已满）':'');
   if(editing){putText(statusLabel,conditionDraft.message||'条件未应用 · 仍显示上一轮');return;}
   if(conditionRecovery){putText(statusLabel,'画面待恢复 · 原记录保留');return;}
   putText(statusLabel,(powerPress?.preview!=null?'':message)+(message&&powerPress?.preview==null?' · ':'')+(powerPress?.preview==null?pressureText:'')+hint);
  }
  function nearArea(){const q=court.root.worldToLocal(camera.getWorldPosition(P()));return Math.abs(q.x)<=1.65&&Math.abs(q.z)>=1.045&&Math.abs(q.z)<=2.25&&Math.abs(q.y-1.65)<.035;}
  function r(){return canvas.getBoundingClientRect();}
  const location=e=>[e.clientX,e.clientY].every(Number.isFinite)&&uncovered(e.clientX,e.clientY)&&e.clientX>=r().left&&e.clientX<=r().right&&e.clientY>=r().top&&e.clientY<=r().bottom;
  function sig(){camera.updateMatrixWorld(true);const b=r();return [b.left,b.top,b.width,b.height,canvas.width,canvas.height,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join('|');}
  // Geometry filtering here is a non-authorizing preflight, so no full-scene
  // witness or real redraw when walking, orbiting, or tapping other ground.
  function plausiblyFace(x,y){const b=r();ray.setFromCamera({x:(x-b.left)*2/b.width-1,y:1-(y-b.top)*2/b.height},camera);return ray.intersectObjects(faces,false).length>0||ray.intersectObjects(dials,true).length>0;}
  function refresh(force=false){
   camera.updateMatrixWorld(true);const axis=P(1,0,0).transformDirection(court.root.matrixWorld),side=camera.getWorldDirection(P()).dot(axis)>=0;
   if(force||side!==lastSide){if(!court.sync(solution,camera))return false;lastSide=side;}return true;
  }
  function mark(before){
   let ctx;try{ctx=renderer.getContext();}catch(_){submitted=null;return;}
   if(!ctx||ctx.isContextLost()||renderer.info?.render?.frame!==before+1){submitted=null;return;}
   submitted={frame:renderer.info.render.frame,ctx,view:sig()};
  }
  function stateMatches(a){const t=lesson.state();return !!a&&a.solution===solution&&a.revision===t.revision&&a.dirty===t.dirty&&a.seenA===t.seenA&&a.seenB===t.seenB&&
    a.records.length===t.records.length&&a.records.every((v,i)=>v===t.records[i]);}
  // Catalogue travel may discover this exact installed table without
  // borrowing a local optical/teaching receipt. It only describes a safe
  // standing goal and aim; ordinary draw/read guards remain the owners.
  function routeWitness(){
   const r=court.root,s=Factory.site,currentSolids=court.solids();
   if(dead||!s||r.parent!==scene||r.position.x!==s.x||r.position.y!==0||r.position.z!==s.z||
      solids.length!==currentSolids.length||!solids.every((v,i)=>campus.colliders.includes(v)&&
        ['minX','maxX','minZ','maxZ'].every(k=>v[k]===currentSolids[i][k])))return null;
   const live=o=>{if(!o||scene.getObjectById(o.id)!==o)return false;for(let n=o;n;n=n.parent){if(n.visible===false)return false;if(n===r)return true;}return false;};
   if(!live(r)||!live(model)||!faces.every(o=>live(o)&&o.isMesh&&o.geometry?.attributes?.position?.count>2))return null;
   const aim=faces[0].getWorldPosition(P()).add(faces[1].getWorldPosition(P())).multiplyScalar(.5);
   const goal=Object.freeze({x:s.x,z:s.z+2.15});
   return [aim.x,aim.y,aim.z,goal.x,goal.z].every(Number.isFinite)?Object.freeze({root:r,goal,aim}):null;
  }
  function finderSafe(menu=false){return !dead&&!conditionDraft&&!conditionRecovery&&!reader.active()&&!image&&!press&&!powerPress&&!review.open&&scope(menu)&&nearArea()&&doc?.hasFocus?.()!==false&&
    !lesson.state().dirty&&renderer.info?.render?.triangles>0;}
  function finderOffer(){
   if(finder||!finderSafe(true)||!seen())return null;
   const point=reader.finderPoint(true);if(!point)return null;
   const offer=Object.freeze({submitted,point,state:lesson.state()});finderOffers.add(offer);return offer;
  }
  function validFinderOffer(o){
   return !!o&&finderSafe()&&o.submitted===submitted&&seen()&&stateMatches(o.state)&&!!reader.finderPoint(false,o.point);
  }
  function requestFinder(o){
   if(finder||!finderOffers.has(o)||!validFinderOffer(o))return false;
   finderOffers.delete(o);finder={offer:o,armed:false,token:null};panelPaint();return true;
  }
  function cancelFinder(){const f=finder;finder=null;if(f?.token!==null&&f?.token!==undefined)reader.retireFinderFrame();if(f)panelPaint();return !!f;}
  // Exactly one ordinary simulation opportunity. Earlier skipped paths,
  // missing submissions or changed geometry retire the intent, never retry.
  function finderFrame(){if(conditionDraft&&!conditionKeep(conditionDraft))dismissConditions(false,'条件未应用 · 原状态保留');const f=finder;if(!f)return;if(f.armed||!validFinderOffer(f.offer)){cancelFinder();return;}f.armed=true;}
  function prepareFinder(draw,world,eye){
   if(conditionRecovery){
    const r=conditionRecovery;r.pending=null;if(draw!==renderer||world!==scene||eye!==camera||!scope()||!nearArea()||owns())return;
    const surface=conditionSurface(solution);if(!surface)return;const token=reader.prepare();if(token!==null)r.pending={surface,token};return;
   }
   const f=finder;if(!f)return;
   if(!f.armed||f.token!==null||draw!==renderer||world!==scene||eye!==camera||!validFinderOffer(f.offer)){cancelFinder();return;}
   f.token=reader.prepare();if(f.token===null)cancelFinder();
  }
  function ordinary(before,draw,world,eye){
   if(conditionRecovery){
    const r=conditionRecovery,p=r.pending;r.pending=null;
    if(scope()&&nearArea()&&!owns()&&draw===renderer&&world===scene&&eye===camera&&p){mark(before);
     if(seen()&&reader.present(p.token,{renderer,scene,camera,gl:submitted.ctx})&&sameConditionSurface(p.surface,conditionSurface(solution))){conditionRecovery=null;panelPaint();return;}}
    submitted=null;reader.retireFinderFrame();panelPaint();return;
   }
   const f=finder;finder=null;
   if(!scope()||!nearArea()||owns()){if(f?.token!=null)reader.retireFinderFrame();submitted=null;panelPaint();return;}
   mark(before);panelPaint();
   if(!f)return;
   const o=f.offer;
   const ok=f.armed&&f.token!==null&&draw===renderer&&world===scene&&eye===camera&&
     before===o.submitted.frame&&submitted?.ctx===o.submitted.ctx&&submitted?.view===o.submitted.view&&
     finderSafe()&&seen()&&stateMatches(o.state)&&!!reader.finderPoint(false,o.point)&&
     reader.present(f.token,{renderer,scene,camera,gl:submitted.ctx})&&reader.pointer(o.point.x,o.point.y,o.point.name);
   if(ok)enteredNear();else reader.retireFinderFrame();
  }
  function seen(){
   const a=submitted;if(!a||a.frame!==renderer.info?.render?.frame||a.view!==sig())return false;
   try{return renderer.getContext()===a.ctx&&!a.ctx.isContextLost();}catch(_){return false;}
  }
  // Additional receipt for the original physical display in a differential
  // pressure trial. Reuse its own model-updated needle positions, not a
  // second pressure or boiling-point calculation. Both front/back authored
  // hands and source pressure metadata must survive the same draw.
  function pressureSurface(q){
   if(q.paramsExact.a.pressure===q.paramsExact.b.pressure)return null;
   const out=[];
   for(const k of ['a','b']){
    const vessel=model.getObjectByName('cup-'+k),group=model.getObjectByName('ambient-barometer-'+k),given=q.groups[k].pressure;
    if(!vessel||vessel.userData.pressureKPa!==given||!group?.visible)return false;
    const rows=['front','back'].map(side=>group.getObjectByName('barometer-hand-'+k+'-'+side));
    if(!rows.every(n=>n?.visible&&Number.isFinite(n.rotation.z)))return false;
    if(rows[0].rotation.z!==rows[1].rotation.z)return false;
    out.push({vessel,group,given,hands:rows,angles:rows.map(n=>n.rotation.z)});
   }
   // The authored scale is monotone: increasing kPa turns both hands
   // clockwise on their own face. Keep equality/asymmetry consistent.
   if(Math.sign(out[0].given-out[1].given)!==Math.sign(out[1].angles[0]-out[0].angles[0]))return false;
   return out;
  }
  function samePressureSurface(a,b){
   if(a===null)return b===null;
   return !!a&&!!b&&a.length===b.length&&a.every((x,i)=>x.vessel===b[i].vessel&&x.group===b[i].group&&x.given===b[i].given&&x.hands.every((n,j)=>n===b[i].hands[j]&&x.angles[j]===b[i].angles[j]));
  }
  // The original donor's actual physical surfaces are the coordinate oracle.
  // This receipt is required only for a fresh configuration (equal pressures
  // included), not a new independent simulation or display calculation.
  function conditionSurface(q,initial=false){
   try{if(initial&&q.paramsExact.t!=='0'||!stage.pressureNeedleAngle||!stage.waterline||!stage.temperatureLine)return null;
    scene.updateMatrixWorld(true);const nodes=[];const at=(n,v)=>Number.isFinite(n)&&Math.abs(n-v)<1e-10;
    const get=name=>model.getObjectByName(name),add=(n,shown=true)=>{if(!n)return false;for(let x=n;;x=x.parent){if(!x||shown&&x.visible===false)return false;if(x===scene)break;}nodes.push(n);return true;};
    for(const k of ['a','b']){const g=q.groups[k],Y=stage.waterline(g.remainingMass),h=Y-stage.waterBase,top=g.temperature===null?null:stage.temperatureLine(g.temperature);
     const cup=get('cup-'+k),water=get('water-'+k),wall=get('water-volume-'+k),plane=get('water-plane-'+k),pointer=get('mass-indicator-'+k),column=get('temperature-column-'+k),card=get('thermometer-card-'+k),gauge=get('ambient-barometer-'+k),rotor=get('heater-power-rotor-'+k),probe=get('thermometer-probe-'+k),
      powerIndex=get('heater-power-index-'+k),powerTip=get('heater-power-reading-tip-'+k);
     if(![cup,pointer,card,gauge,rotor,probe,powerIndex,powerTip].every(n=>add(n))||!add(water,h>0)||!add(wall,h>0)||!add(plane,h>0)||!add(column,top!==null)||water.visible!==(h>0)||column.visible!==(top!==null)||initial&&(g.temperature===null||!at(g.temperature,g.initialTemperature)||!at(g.remainingMass,g.mass))||
      cup.userData.waterMassG!==g.remainingMass||cup.userData.temperature!==g.temperature||cup.userData.pressureKPa!==g.pressure||cup.userData.powerW!==g.power||cup.userData.phase!==g.phase||
      water.userData.massG!==g.remainingMass||!at(water.userData.waterline,Y)||!at(wall.scale.y,h)||!at(wall.position.y,stage.waterBase+h/2)||!at(plane.position.y,Y)||!at(pointer.position.y,Y)||column.userData.temperature!==g.temperature||(top===null?column.userData.topY!==null:!at(column.userData.topY,top))||
      card.userData.modelTemperature!==g.temperature||card.userData.phase!==g.phase||card.userData.probeExposed!==stage.probeExposed(g)||
      rotor.userData.committedW!==g.power||rotor.userData.watts!==g.power||rotor.userData.preview!==false||
      !at(rotor.rotation.z,(135-g.power*270/500)*Math.PI/180)||powerIndex.parent!==rotor||powerTip.parent!==rotor)return null;
     // Real fixed sensing sleeve, not only the painted thermometer. Compare
     // the actual copper/brass bounds in the cup datum against its waterline.
     const sense=get('probe-sensing-tip-'+k),metal=[get('probe-tip-copper-'+k),get('probe-tip-brass-'+k)];
     if(!add(sense)||!metal.every(n=>add(n)))return null;const inverse=cup.matrixWorld.clone().invert(),range=new T.Box3();
     for(const n of metal){n.geometry.computeBoundingBox();range.union(n.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(n.matrixWorld)));}
     const nearTip=(x,y)=>Math.abs(x-y)<1e-7,immersion=Math.max(0,Math.min(range.max.y-range.min.y,Y-range.min.y));
     if(!nearTip(range.min.y,probe.userData.tipBottomCm)||!nearTip(range.max.y,probe.userData.tipTopCm)||!nearTip(immersion,probe.userData.immersionCm)||probe.userData.tipImmersed!==(g.temperature!==null&&!stage.probeExposed(g)))return null;
     const tubes=column.children.filter(n=>n.geometry?.type==='CylinderGeometry');if(tubes.length!==2||!tubes.every(n=>{if(!add(n,top!==null))return false;if(top===null)return true;n.geometry.computeBoundingBox();return at(n.position.y+n.scale.y*n.geometry.boundingBox.max.y,top)&&at(n.position.y+n.scale.y*n.geometry.boundingBox.min.y,stage.temperatureLine(0));}))return null;
     if(!['front','rear'].every(side=>add(get('mass-pointer-'+k+'-'+side))))return null;
     for(const side of ['front','back']){const hand=get('barometer-hand-'+k+'-'+side),needle=get('barometer-needle-'+k+'-'+side),face=get('barometer-scale-'+k+'-'+side),plaque=get('readout-'+side+'-'+k);
      if(![hand,needle,face,plaque].every(n=>add(n))||!at(hand.rotation.z,stage.pressureNeedleAngle(g.pressure))||!plaque.material?.map?.image)return null;}
    }
    return {nodes,seal:JSON.stringify(nodes.map(n=>[n.id,n.visible,...n.matrixWorld.elements,n.geometry?.id,n.geometry?.index?.version,n.geometry?.attributes?.position?.version,n.material?.id,n.material?.map?.id,n.material?.map?.version,n.material?.map?.image?.width,n.material?.map?.image?.height]))};
   }catch(_){return null;}
  }
  function sameConditionSurface(a,b){return !!a&&!!b&&a.seal===b.seal&&a.nodes.length===b.nodes.length&&a.nodes.every((n,i)=>n===b.nodes[i]);}
  function conditionPoint(expected){const p=reader.finderPoint(false);return !!p&&p.name===expected.name&&p.x===expected.x&&p.y===expected.y;}
  function certify(next=solution,condition=null){
   if(!court.sync(next,camera))return false;
   const pressure=pressureSurface(next);if(pressure===false){submitted=null;return false;}
   const conditionEvidence=condition?conditionSurface(next,true):null;if(condition&&(!conditionEvidence||!conditionPoint(condition.point))){submitted=null;return false;}
   const token=reader.prepare();if(token===null)return false;
   let ctx;try{ctx=renderer.getContext();}catch(_){return false;}
   const before=renderer.info.render.frame;try{renderer.render(scene,camera);}catch(_){submitted=null;return false;}signCount++;
   if(!reader.present(token,{renderer,scene,camera,gl:ctx})||!samePressureSurface(pressure,pressureSurface(next))||condition&&(!sameConditionSurface(conditionEvidence,conditionSurface(next,true))||!conditionPoint(condition.point)||!scope()||sig()!==condition.view||doc?.hasFocus?.()===false)){submitted=null;return false;}mark(before);return !condition||seen();
  }
  function signed(x,y,expected=null,stamp=null){
   if(!certify())return null;
   if(expected!==null)return sig()===stamp&&reader.pointer(x,y,expected)?expected:null;
   return reader.target(x,y);
  }
  function actionable(){const phase=reader.phase();return !dead&&!conditionDraft&&!conditionRecovery&&!finder&&!panel.hidden&&!review.open&&scope()&&nearArea()&&(phase==='idle'&&!image||phase==='ready')&&!press&&!powerPress&&seen();}
  function restoreConditionSource(){
   // A force reapplication of the existing donor calibration, only on
   // failed new-conditions submission. It also repairs a reverted value
   // whose cache matched despite an independently disturbed mesh.
   try{court.experiment.sync(solution,camera,true,true);}catch(_){}
   submitted=null;reader.retireFinderFrame();conditionRecovery={pending:null};
  }
  function transaction(offer,condition=null){
   if(!offer?.ok||((offer.kind==='conditions')!==!!condition))return false;
   // A new snapshot is a transaction: do not publish state or wipe paired
   // observations until the same real scene actually submits that candidate.
   let signed=false;try{signed=certify(offer.next,condition);}catch(error){if(!condition)throw error;}
   if(!signed){
    if(condition)restoreConditionSource();
    else court.sync(solution,camera);submitted=null;return false;
   }
   const next=lesson.apply(offer);
   if(!next.ok){if(condition)restoreConditionSource();else court.sync(solution,camera);submitted=null;return false;}
   solution=next.solution;timeInput.value=solution.paramsExact.t;status('已应用');return true;
  }
  function clearConditions(){
   if(!conditionDraft)return false;conditionDraft=null;if(conditionEditor)conditionEditor.hidden=true;
   for(const k of ['a','b'])for(const field of conditionFields){const input=conditionInputs[k][field];if(input){input.value=solution.paramsExact[k][field];input.removeAttribute('aria-invalid');}}return true;
  }
  function dismissConditions(focus=false,text=''){if(!clearConditions())return false;if(text)message=text;panelPaint();if(focus&&!panel.hidden){if(!conditionsButton.disabled)conditionsButton.focus({preventScroll:true});else viewport.focus({preventScroll:true});}return true;}
  function conditionKeep(d){
   if(!d||d!==conditionDraft||conditionRecovery||dead||finder||image||reader.active()||press||powerPress||review.open||!scope()||!nearArea()||doc?.hasFocus?.()===false||!stateMatches(d.state)||lesson.state().dirty||d.view!==sig()||!seen())return false;
   try{return renderer.getContext()===d.gl&&!d.gl.isContextLost();}catch(_){return false;}
  }
  function beginConditions(){
   if(!actionable()||owns()||lesson.state().dirty||reader.phase()!=='idle'||doc?.hasFocus?.()===false)return;
   const point=reader.finderPoint(false);if(!point){status('从眼前原热学台操作');return;}
   conditionDraft={state:lesson.state(),view:sig(),gl:submitted.ctx,point,committing:false,message:''};
   for(const k of ['a','b'])for(const field of conditionFields){const input=conditionInputs[k][field];input.value=solution.paramsExact[k][field];input.removeAttribute('aria-invalid');}
   resetKeys();panelPaint();conditionInputs.a.mass.focus({preventScroll:true});
  }
  function conditionInput(k,field){
   const input=conditionInputs[k][field],d=conditionDraft;if(!d||d.committing||conditionEditor.hidden){input.value=solution.paramsExact[k][field];return;}
   if(!conditionKeep(d)){dismissConditions(false,'条件未应用 · 原状态保留');return;}input.removeAttribute('aria-invalid');d.message='';panelPaint();
  }
  function applyConditions(){
   const d=conditionDraft;if(!d||d.committing||conditionEditor.hidden)return;
   if(!conditionKeep(d)){dismissConditions(false,'条件未应用 · 原状态保留');return;}
   const values=Object.fromEntries(['a','b'].map(k=>[k,Object.fromEntries(conditionFields.map(field=>[field,conditionInputs[k][field].value]))]));
   for(const k of ['a','b'])for(const field of conditionFields)conditionInputs[k][field].removeAttribute('aria-invalid');
   const p=lesson.propose('conditions',values);if(!p.ok){const [k,field]=String(p.field||'').split('.'),input=conditionInputs[k]?.[field];d.message=p.message||'请输入有效的初始条件';if(input){input.setAttribute('aria-invalid','true');input.focus({preventScroll:true});}panelPaint();return;}
   // Temporarily retire the editor's own cover; ownership is still held.
   // An actual old visible label, unchanged lease and fresh ordinary frame
   // are required before the one original candidate submission is attempted.
   d.committing=true;panelPaint();
   if(!conditionKeep(d)||!reader.finderPoint(false,d.point)){dismissConditions(false,'实体不可见 · 条件未应用');return;}
   const old=solution,ok=transaction(p,d);dismissConditions(true,ok?(old===solution?'条件未变':'已开始新一轮 · 0秒'):'未同步 · 原状态保留');
  }
  function change(kind,value){if(!actionable())return;
   const p=lesson.propose(kind,value);
   if(!p.ok){status('请输入有效的0–1800秒时刻');return;}
   if(!transaction(p))status('未同步，保持上一状态');}
  function observe(){
   if(!actionable()||!labelFocus()||lesson.state().dirty)return;
   if(!certify()||!reader.readingReady()){status('实体数牌未完整显示');return;}
   if(lesson.observed(labelFocus(),solution))status(labelFocus().toUpperCase()+' 读数已核对');}
  function record(){
   if(!actionable()||owns()||lesson.state().dirty)return;
   if(!certify()){status('画面未同步，未记录');return;}
   const r=lesson.record(solution);
   if(!r.ok){status(r.code==='pair-not-observed'?'先核对同一时刻两杯':r.code==='full'?'记录已满（'+lesson.state().recordLimit+'条）':'未新增样本');return;}
   const q=r.record.snap;status('已记 '+timeText(q.time.text)+'s，A '+realReading(q.a)+(q.a.temperature===null?'':'°C')+' '+realPhase(q.a)+' / B '+realReading(q.b)+(q.b.temperature===null?'':'°C')+' '+realPhase(q.b)+'（模型）');}
  function showPreview(id,w){
   const rotor=rotors[id];if(!rotor)return false;const value=w??solution.groups[id].power;
   rotor.rotation.z=(135-value*270/500)*Math.PI/180;rotor.userData={watts:value,committedW:solution.groups[id].power,preview:value!==solution.groups[id].power};
   rotor.updateMatrixWorld(true);return true;
  }
  function releasePower(){
   const q=powerPress;powerPress=null;if(!q)return;
   showPreview(q.id0,null);if(viewport.hasPointerCapture?.(q.pointerId))viewport.releasePointerCapture(q.pointerId);
  }
  function powerDown(e){
   const id0=dialFocus();
   if(powerPress){if(e.pointerId!==powerPress.pointerId){releasePower();panelPaint();}return true;}
   if(!id0||reader.phase()!=='ready'||!lesson.state().canSetPower||!valid(e,1)||!location(e)||!scope()||!seen())return true;
   if(!certify())return true;const hit=reader.dialAt(e.clientX,e.clientY);if(hit?.id!==id0)return true;
   try{viewport.setPointerCapture(e.pointerId);}catch(_){return true;}
   if(!viewport.hasPointerCapture?.(e.pointerId))return true;
   powerPress={pointerId:e.pointerId,id0,type:e.pointerType,at:e.timeStamp,stamp:sig(),solution,preview:hit.w,retired:false};
   showPreview(id0,hit.w);resetKeys();panelPaint();return true;
  }
  function powerHold(p,e,buttons){
   return scope()&&reader.phase()==='ready'&&dialFocus()===p.id0&&p.solution===solution&&lesson.state().canSetPower&&
    p.stamp===sig()&&viewport.hasPointerCapture?.(p.pointerId)&&e.isPrimary===true&&e.buttons===buttons&&e.pointerType===p.type&&
    Number.isFinite(e.timeStamp)&&e.timeStamp>=p.at&&location(e)&&seen();
  }
  function powerMove(e){
   const p=powerPress;if(!p)return false;
   if(e.pointerId!==p.pointerId)return true;
   if(!powerHold(p,e,1)){releasePower();panelPaint();return true;}
   p.latest={x:e.clientX,y:e.clientY};return true;
  }
  function powerEnd(e,type){
   const p=powerPress;if(!p)return false;if(p.pointerId!==e.pointerId)return true;
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.at)return true;
   if(type==='lostpointercapture'&&viewport.hasPointerCapture?.(p.pointerId))return true;
   const valid=type==='pointerup'&&e.button===0&&powerHold(p,e,0);
   releasePower();panelPaint();
   if(!valid||!certify())return true;
   const hit=reader.dialAt(e.clientX,e.clientY);
   if(hit?.id===p.id0&&Number.isInteger(hit.w)){
    const next=lesson.propose('power',hit.w,p.id0);
    if(!transaction(next))status('未同步，未修改功率');
   }return true;
  }
  function keyboard(e){
   if(conditionDraft){if(e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey)return false;if(e.key==='Escape'||['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home',' '].includes(e.key)&&!conditionEditor.contains(e.target)){dismissConditions(e.key==='Escape','条件未应用');return true;}return false;}
   if(finder){cancelFinder();return true;}
   if(!owns()||reader.phase()!=='ready'||!dialFocus()||!lesson.state().canSetPower||!actionable()||
     !['ArrowLeft','ArrowRight'].includes(e.key)||e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.target!==viewport)return false;
   const id0=dialFocus(),old=solution.groups[id0].power,theta=(-135+old*270/500)*Math.PI/180,n=dials.find(d=>d.userData.powerTarget===id0);
   if(!n||!certify())return true;const p=n.localToWorld(P(.65*Math.sin(theta),.65*Math.cos(theta),0)).project(camera),b=r(),rotor=rotors[id0];
   const hit=reader.dialAt(b.left+(p.x+1)*b.width/2,b.top+(1-p.y)*b.height/2);
   // A genuine ray to the selected dial is still mandatory. Its nearest
   // engraved tick only confirms the hit, never overwrites an exact setting.
   if(hit?.id===id0&&Number.isInteger(hit.w)&&Math.abs(hit.w-old)<=5&&rotor?.userData.committedW===old&&rotor.userData.watts===old&&rotor.userData.preview===false&&Math.abs(rotor.rotation.z+theta)<1e-10)
    transaction(lesson.adjacentPower(id0,e.key==='ArrowRight'?1:-1));
   return true;
  }
  function owns(){return !dead&&(image||reader.active());}
  function held(){return !!(press||powerPress);}
  function claimed(){return !dead&&(press||powerPress||finder||conditionDraft||owns());}
  function safe(){return !dead&&!conditionDraft&&!conditionRecovery&&!reader.active()&&!image&&!review.open&&scope()&&nearArea();}
  function valid(e,buttons){return e.isPrimary===true&&e.button===0&&e.buttons===buttons&&typeof e.pointerType==='string'&&e.pointerType.length>0&&Number.isFinite(e.pointerId)&&Number.isFinite(e.timeStamp);}
  function down(e){
   if(conditionDraft){dismissConditions(false,'条件未应用');return true;}cancelFinder();if(owns())return powerDown(e);
   if(press){if(e.pointerId!==press.id)press.bad=true;return true;}
   if(!safe()||!valid(e,1)||!location(e)||!plausiblyFace(e.clientX,e.clientY))return false;
   if(!seen())return true;
   const face=signed(e.clientX,e.clientY);if(!face)return true;
   const stamp=sig();try{viewport.setPointerCapture(e.pointerId);}catch(_){return true;}
   if(!viewport.hasPointerCapture?.(e.pointerId))return true;
   press={id:e.pointerId,kind:e.pointerType,at:e.timeStamp,x:e.clientX,y:e.clientY,stamp,face,bad:false};resetKeys();return true;
  }
  function move(e){
   if(powerPress)return powerMove(e);
   if(!press)return owns();
   if(e.pointerId!==press.id||!e.isPrimary||e.buttons!==1||e.pointerType!==press.kind||
    !Number.isFinite(e.timeStamp)||e.timeStamp<press.at||Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press.bad=true;
   return true;
  }
  function end(e,type){
   if(powerPress)return powerEnd(e,type);
   const p=press;if(!p)return owns();
   if(e.pointerId!==p.id)return true;
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.at)return true;
   if(type==='lostpointercapture'&&viewport.hasPointerCapture?.(p.id))return true;
   const allowed=type==='pointerup'&&valid(e,0)&&e.pointerType===p.kind&&!p.bad&&viewport.hasPointerCapture?.(p.id)&&safe()&&
    location(e)&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=5&&sig()===p.stamp&&seen();
   release();
   if(!allowed)return true;
   const face=signed(e.clientX,e.clientY,p.face,p.stamp);
   if(face)enteredNear();return true;
  }
  function enteredNear(){
   resetKeys();image=true;frameAt=null;if(span)span.textContent='返回漫游';returnButton.hidden=false;host?.setAttribute?.('data-thermal-read',dialFocus()?'dial':'label');panelPaint();
   viewport.setAttribute('aria-label','热学台实物读数近看，按 Escape 或返回漫游按钮退出');viewport.focus({preventScroll:true});
  }
  function back(){if(conditionDraft){dismissConditions(false,'条件未应用');return true;}cancelFinder();release();releasePower();if(review)review.open=false;panelPaint();if(!reader.active())return image;if(reader.phase()==='enter'||reader.phase()==='ready'||reader.phase()==='blocked'){reader.leave();frameAt=null;resetKeys();}return true;}
  function retire(){clearConditions();cancelFinder();release();releasePower();if(review)review.open=false;lesson.resetMarks();submitted=null;if(reader.active())reader.cancel();frameAt=null;resetKeys();panelPaint();}
  // Only an ordinary same-camera render. No frame signature or scientific
  // authorization during an approach or a return, nor pixel operations at RAF.
  function tick(now){
   if(!owns())return false;
   const dt=frameAt===null?0:Math.min(.12,Math.max(0,(now-frameAt)/1000));frameAt=now;
   if(reader.active())reader.advance(dt);
   if(powerPress&&(!scope()||reader.phase()!=='ready'||powerPress.stamp!==sig()||powerPress.solution!==solution))releasePower();
   refresh();
   if(powerPress){
    const p=powerPress;if(p.latest){const hit=reader.dialGeometry(p.latest.x,p.latest.y);p.latest=null;p.preview=hit?.id===p.id0?hit.w:null;}
    showPreview(p.id0,p.preview);
   }
   let ctx;try{ctx=renderer.getContext();}catch(_){return true;}const before=renderer.info?.render?.frame;
   if(ctx&&!ctx.isContextLost()){
    try{renderer.render(scene,camera);drawCount++;}catch(_){return true;}mark(before);
    if(!reader.active()&&renderer.info?.render?.frame===before+1&&!ctx.isContextLost()){image=false;frameAt=null;submitted=null;restore();}
   }
   panelPaint();return true;
  }
  return Object.freeze({down,move,end,back,retire,dispose:close,abandon,refresh,tick,ordinary,keyboard,owns,held,claimed,routeWitness,finderOffer,requestFinder,cancelFinder,finderFrame,prepareFinder,root:court.root,
    snapshot:()=>({solution,phase:reader.phase(),face:reader.focusId(),image,holding:!!(press||powerPress),preview:powerPress?.preview??null,teaching:lesson.state(),signCount,drawCount})});
 }
 return Object.freeze({install});
});
