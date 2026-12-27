/* Native collision table classroom controls. Owns input/clock, not a new
 * renderer or numerical model. The walk host supplies the actual draw. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCollisionHallRuntime=api;})(globalThis,function(){
 'use strict';
 const F=Object.freeze,fields=F(['massA','massB','vA','vB','gap','e']),
 labels=F({massA:'A车质量 kg',massB:'B车质量 kg',vA:'A车初速度 m/s',vB:'B车初速度 m/s',gap:'初始车头空隙 m',e:'恢复系数 e'});
 const finite=Number.isFinite,mods=e=>!!(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey);
 const rational=s=>{const t=String(s),a=t.split('/');if(a.length===2)return [BigInt(a[0]),BigInt(a[1])];const i=t.indexOf('.');return i<0?[BigInt(t),1n]:[BigInt(t.replace('.','')),10n**BigInt(t.length-i-1)];};
 function tenth(s){const [n,d]=rational(s),p=10n*n+d,q=10n*d;return p>=8n*q?'8':p+'/'+q;}
 function install({mount,Core,Clock,Evidence,scene,renderer,canvas,root,controlsHost,scope,freeArea,inspection=null,returnView,ownMount=false}={}){
  const d=root?.ownerDocument,w=d?.defaultView??globalThis;
  if(!mount?.healthy?.()||!Core?.solve||!Core?.series||!Clock?.create||!Evidence?.render||!Evidence?.canRecord||!Evidence?.canCheck||
     !scene?.isScene||renderer?.domElement!==canvas||!d||!controlsHost?.appendChild||typeof scope!=='function'||
     typeof freeArea!=='function'||typeof returnView!=='function'||!mount.frame?.ok)return null;
  const clock=Clock.create(),fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}),cleanup=[];
  const el=(tag,opts={},text='')=>{const n=d.createElement(tag);for(const [k,v] of Object.entries(opts)){if(k==='id')n.id=v;else if(k==='className')n.className=v;else if(k==='type')n.type=v;else n.setAttribute(k,String(v));}if(text)n.textContent=text;return n;};
  const panel=el('section',{id:'collision-hall-controls',className:'collision-hall-controls','aria-label':'小车碰撞原生实验控制','data-view-mode':'rail'});panel.hidden=true;
  const top=el('div',{className:'collision-hall-top'}),status=el('output',{'aria-live':'polite','data-collision-status':''});
  const btn=(id,title,parent=top)=>{const n=el('button',{id:'collision-hall-'+id,type:'button'},title);parent.appendChild(n);return n;};
  const close=btn('close','返回馆内'),form=el('form',{id:'collision-hall-conditions'}),inputs={};
  const control=el('div',{className:'collision-hall-transport'}),play=btn('play','开始',control),step=btn('step','步进 0.1s',control),contact=btn('contact','看接触',control),reset=btn('reset','回到起点',control),
    vector=btn('vector','速度箭',control);
  const qbox=el('form',{id:'collision-hall-time-form'}),timeInput=el('input',{id:'collision-hall-exact-time',type:'text','aria-label':'精确模型时刻 秒',inputmode:'decimal'}),seek=el('button',{id:'collision-hall-seek',type:'submit'},'查看时刻');
  qbox.append(timeInput,seek);
  const readout=el('div',{className:'collision-hall-readout','aria-label':'模型读数'}),phase=el('output',{'data-collision-phase':''}),meters={};
  const meterDefs=[['time','时刻 s'],['xA','A中心 m'],['xB','B中心 m'],['vA','A速度 m/s'],['vB','B速度 m/s'],['p','总动量 kg·m/s'],['K','总动能 J']];
  for(const [k,desc] of meterDefs){const row=el('span',{className:'collision-hall-meter'}),name=el('span',{},desc),value=el('output',{'data-collision-meter':k},'—');row.append(name,value);readout.appendChild(row);meters[k]=value;}
  readout.appendChild(phase);
  for(const key of fields){const l=el('label',{},labels[key]),n=el('input',{id:'collision-hall-'+key,type:'text',inputmode:'decimal',autocomplete:'off','aria-label':labels[key]});l.appendChild(n);form.appendChild(l);inputs[key]=n;}
  const apply=el('button',{id:'collision-hall-apply',type:'submit'},'应用条件'),defaults=btn('defaults','示例',form),e0=btn('e0','e = 0',form),e1=btn('e1','e = 1',form);form.appendChild(apply);
  const settings=btn('settings','隐藏参数',top),orbitButton=inspection?btn('orbit','自由观察',top):null,
   contactView=typeof inspection?.focusAvailable==='function'?btn('contact-view','看接触端',top):null;
  if(contactView){contactView.hidden=true;contactView.setAttribute('aria-pressed','false');contactView.setAttribute('aria-label','仅放大当前真实接触的两个端垫，不用于读数');}
  const logBox=el('details',{id:'collision-hall-journal'}),summary=el('summary',{},'碰撞证据与手记'),tools=el('div',{className:'collision-hall-journal-tools'}),store=btn('store','保存本次碰后',tools),clear=btn('clear','清空手记',tools),prediction=el('select',{id:'collision-hall-prediction','aria-label':'预测'}),check=btn('check','核对预测',tools),evidenceHost=el('div',{className:'collision-hall-evidence'});
  for(const [v,title] of [['','先预测'],['p','只有总动量都守恒'],['k','只有总动能都守恒'],['both','总动量和总动能都守恒'],['neither','两者都不守恒']]){const o=el('option',{value:v},title);o.value=v;prediction.appendChild(o);}
  tools.appendChild(prediction);logBox.append(summary,tools,evidenceHost);panel.append(top,form,control,qbox,readout,status,logBox);controlsHost.appendChild(panel);
  const retiredDown=new WeakSet();
  let dead=false,active=false,armed=null,command=null,recordIntent=null,published=null,lastReceipt=null,dirty=false,
   playing=false,started=false,gapStreak=0,vectorKind='velocity',vectors=false,hold=null,records=[],guess=null,checked=false,lastEvidence=-Infinity,settingsOpen=true,viewMode='rail',logOpen=false,orbitAngle=null,orbitHold=null,orbitLimited=false,orbitFocus=false,orbitPresented=false;
  const on=(o,k,fn,options)=>{o?.addEventListener(k,fn,options);cleanup.push(()=>o?.removeEventListener(k,fn,options));};
  const text=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
  const setStatus=t=>text(status,t||'');
  function state(){try{const s=scope();return active&&!dead&&mount.healthy()&&s?.active===true&&s.scene===scene&&s.renderer===renderer&&s.canvas===canvas&&!s.hidden&&!s.busy&&!d.hidden?s:null;}catch(_){return null;}}
  function pause(){playing=false;started=false;gapStreak=0;clock.pause();}
  function stopCredit(){started=false;gapStreak=0;clock.pause();}
  function retireHold(){const h=hold;hold=null;if(!h)return;try{if(canvas.hasPointerCapture?.(h.id))canvas.releasePointerCapture(h.id);}catch(_){}}
  function retireOrbitHold(){const h=orbitHold;orbitHold=null;if(h)try{if(canvas.hasPointerCapture?.(h.id))canvas.releasePointerCapture(h.id);}catch(_){}}
  function revoke(){orbitPresented=false;retireHold();retireOrbitHold();inspection?.revoke();mount.revoke();armed=null;command=null;recordIntent=null;lastReceipt=null;}
  function suspend(reason='画面暂不可用，等待真实画面。'){if(dead)return;pause();revoke();setStatus(reason);locks();}
  function priorIdentity(){return state()&&published&&mount.frame===published&&!command&&!armed&&lastReceipt?.q===published?lastReceipt:null;}
  function liveLease(){const prior=priorIdentity();if(!prior)return null;const r=mount.receipt();return r===prior?r:null;}
  function showNumber(n,x,exact){const v=exact==='0'?'0':x===0?(exact?.startsWith('-')?'负近0':'正近0'):Math.abs(x)<.001?x.toExponential(2):fmt.format(x);text(n,v);n.setAttribute('data-exact',String(exact));n.title=String(exact);}
  function phaseText(q){if(q.ended)return q.terminal.noCollisionReason==='terminal-touch'?'终点刚接触 · 无碰后':q.observedCollision?'碰后 · 观测结束':q.terminal.reason==='track-end'?'先到轨端 · 未碰':'8秒内未碰';return q.phase==='contact'?'刚接触':q.phase==='post'?(q.touching?'碰后 · 同速':'碰后 · 分离'):q.timeExact==='0'?'起点':'未接触';}
  function fill(q){for(const k of fields){inputs[k].value=q.paramsExact[k];inputs[k].removeAttribute('aria-invalid');}}
  function paint(q,now,force=false){
   showNumber(meters.time,q.time,q.timeExact);showNumber(meters.xA,q.carts.a.x,q.carts.a.xExact);showNumber(meters.xB,q.carts.b.x,q.carts.b.xExact);
   showNumber(meters.vA,q.carts.a.v,q.carts.a.vExact);showNumber(meters.vB,q.carts.b.v,q.carts.b.vExact);
   showNumber(meters.p,q.total.momentum,q.total.momentumExact);showNumber(meters.K,q.total.kinetic,q.total.kineticExact);
   text(phase,phaseText(q));phase.setAttribute('data-time-exact',q.timeExact);
   if(d.activeElement!==timeInput||force)timeInput.value=q.timeExact;
   if(logOpen){if(!force&&finite(now)&&now-lastEvidence<280&&Evidence.advancePresented?.(evidenceHost,q)===true)return;
    const series=Core.series(q.paramsExact,{until:q.timeExact,count:65});Evidence.render(evidenceHost,{solution:q,series,records,prediction:guess,checked,showMethod:false});lastEvidence=finite(now)?now:0;}
  }
  function contactAvailable(){return !!(orbitAngle&&published?.touching===true&&!playing&&mount.frame===published&&inspection?.focusAvailable?.(published));}
  function locks(){
   const visual=!!orbitAngle,waiting=!!(command||armed||recordIntent),ok=active&&!dead&&!!lastReceipt&&!!published&&!waiting&&!hold&&!visual;
   for(const n of [step,contact,reset,seek,timeInput,play,vector])n.disabled=!ok;
   play.disabled=!active||dead||(!playing&&!ok)||dirty;
   step.disabled=!ok||dirty||!!published?.ended;contact.disabled=!ok||dirty;reset.disabled=!ok||dirty;seek.disabled=!ok||dirty;timeInput.disabled=!ok||dirty;
   for(const n of [...Object.values(inputs),apply,defaults,e0,e1])n.disabled=visual||!active||dead||waiting||!!hold;
   apply.disabled=visual||!active||dead||!dirty||waiting||!!hold||!lastReceipt;defaults.disabled=!ok;e0.disabled=e1.disabled=!ok||dirty;
   store.disabled=!ok||dirty||!published||!Evidence.canRecord(published);clear.disabled=visual||!active||dead||waiting||!records.length;
   check.disabled=!ok||dirty||!guess||!Evidence.canCheck(published,records);
   prediction.disabled=visual||!active||dead||waiting;settings.disabled=visual||!active||dead||waiting||!!hold;close.disabled=!active||dead;
   if(orbitButton){orbitButton.disabled=!active||dead||(!visual&&(waiting||!!hold||dirty||!lastReceipt));orbitButton.setAttribute('aria-pressed',String(visual));text(orbitButton,visual?'正视读数':'自由观察');}
   if(contactView){const available=contactAvailable();contactView.hidden=!visual||(!available&&!orbitFocus);contactView.disabled=!active||dead||!visual||waiting||!!orbitHold||(!orbitFocus&&(!available||!orbitPresented||!inspection.visualCurrent?.(published,orbitAngle,false)));contactView.setAttribute('aria-pressed',String(orbitFocus));contactView.setAttribute('aria-label',orbitFocus?'回到同一场景的双车自由观察':'近看当前真实接触端垫，仅观察不记录');text(contactView,orbitFocus?'看双车':'看接触端');}
   text(play,playing?'暂停':published?.ended?'重播':published?.timeExact==='0'?'开始':'继续');
   text(vector,vectorKind==='velocity'?'速度箭 m/s':'动量箭 kg·m/s');vector.setAttribute('aria-pressed',String(vectorKind==='momentum'));
   e0.setAttribute('aria-pressed',String(published?.paramsExact.e==='0'));e1.setAttribute('aria-pressed',String(published?.paramsExact.e==='1'));
   panel.setAttribute('data-waiting',String(waiting||(!lastReceipt&&active)));
  }
  function queue(params,raw,kind,{newTrial=false,newVector=vectorKind,visibleVectors=true,keepPlaying=false}={}){
   if(orbitAngle||!state()||command||armed||hold||recordIntent)return false;
   if(!keepPlaying)pause();
   // requestFrame itself performs the same complete current receipt check.
   // Pass the last actual identity, not a redundant pre-validation scan.
   const prior=priorIdentity(),q=Core.solve(params,raw);
   if(!q.ok){setStatus(q.message||'请检查模型条件。');inputs[q.field]?.setAttribute('aria-invalid','true');locks();return false;}
   if(!prior){setStatus('等待当前画面，未改变模型。');stopCredit();locks();return false;}
   const pending=mount.requestFrame(q.paramsExact,raw,{showVectors:visibleVectors,vectorKind:newVector},prior);
   if(!pending){lastReceipt=null;stopCredit();setStatus('等待当前画面，未改变模型。');locks();return false;}
   command={kind,q:pending,newTrial,newVector,visibleVectors};lastReceipt=null;if(kind!=='clock')setStatus('等待真实画面确认。');locks();return true;
  }
  function fail(reason){orbitPresented=false;pause();inspection?.revoke();retireOrbitHold();mount.revoke();armed=null;command=null;recordIntent=null;lastReceipt=null;retireHold();setStatus(reason);locks();}
  function prepare(now){
   if(!state()){if(active)suspend();return null;}
   if(armed){fail('上一帧未确认，已回退。');}
   if(orbitAngle){let area=null;try{area=freeArea(panel,viewMode);}catch(_){}const p=area&&inspection.prepare(area,orbitAngle,orbitFocus);
    if(!p){orbitPresented=false;setStatus(orbitFocus?'接触端画面暂不可用；可看双车或回正视。':'此角度画面暂不可用；可继续转动或回正视。');locks();return null;}
    armed=F({token:p,cam:p.camera,scene,renderer,now,visual:true,focus:orbitFocus});return armed;
   }
   // A real captured body press owns its previously displayed static
   // image; the walk host must not issue another camera draw while held.
   if(hold){if(!liveLeaseForHold())retireHold();else return null;}
   if(playing&&!command&&!recordIntent&&published){
    if(!lastReceipt){stopCredit();}
    else if(!started){const s=clock.start(now,published.timeExact);started=!!s?.ok&&s.running;if(!s?.ok)pause();}
    else{const s=clock.step(now);if(!s?.ok){pause();setStatus('时钟不可用。');}
     else if(s.reason==='resume-gap'){gapStreak++;if(gapStreak>=2){pause();setStatus('画面连续过慢，已暂停；可用步进观察。');}else setStatus('画面间隔过长，没有补进度。');}
     else if(s.advanced>0){gapStreak=0;if(!queue(published.paramsExact,s.timeExact,'clock',{keepPlaying:true}))stopCredit();}}
   }
   // First ordinary donor image is valid with vectors parked. Only after
   // that image can we request the original annotation mode on a new draw.
   if(!vectors&&published&&lastReceipt&&!command&&!recordIntent&&!dirty&&!playing)queue(published.paramsExact,published.requestedTimeExact??published.timeExact,'vector',{newVector:vectorKind,visibleVectors:true});
   let area=null;try{area=freeArea(panel,viewMode);}catch(_){}
   const camera=area&&mount.cameraFor(area),p=camera&&mount.prepare(camera);
   if(!p){fail('无法确认当前实验画面。');return null;}
   armed=F({token:p,cam:camera,scene,renderer,now});locks();return armed;
  }
  function addRecord(q){
   if(!Evidence.canRecord(q))return false;const key=JSON.stringify(q.paramsExact);
   if(records.some(x=>JSON.stringify(x.paramsExact)===key)){setStatus('相同发车条件和 e 已保存。');return false;}
   records=[...records.slice(-19),q];checked=false;setStatus('已存这次真实呈现的碰前与碰后。');return true;
  }
  function present(packet){
   if(dead||!active)return false;if(!packet||packet!==armed||!state()){fail('画面已失效。');return false;}
   armed=null;if(packet.visual){
    const ok=!!orbitAngle&&packet.focus===orbitFocus&&inspection.present(packet.token);orbitPresented=ok;
    if(!ok){inspection.revoke();setStatus(orbitFocus?'接触端未完整呈现；可等待下一帧或看双车。':'该自由视角未完整呈现；请等待下一帧或回正视。');locks();return false;}
    setStatus(orbitLimited?'已到真实器材边界；沿其他方向继续观察。':orbitFocus?'真实接触端；实物自然遮挡，正视后操作和记录。':'拖动环视（方向键亦可）；实物自然遮挡，正视后操作和记录。');locks();return true;}
   const issued=command,save=recordIntent,ok=mount.present(packet.token);
   if(!ok){fail('该帧未完整呈现，保留上次读数。');return false;}
   command=null;recordIntent=null;const q=mount.frame,receipt=mount.receipt();
   if(!receipt||receipt.q!==q||issued&&issued.q!==q){fail('当前画面不可用于读数。');return false;}
   const changed=published!==q;published=q;lastReceipt=receipt;
   if(issued){vectors=issued.visibleVectors;vectorKind=issued.newVector;if(issued.newTrial){dirty=false;checked=false;fill(q);}
    setStatus('');}else if(!save&&status.textContent.startsWith('等待'))setStatus('');
   if(save&&save.q===q&&!dirty&&!playing)addRecord(q);
   if(playing&&!started&&!q.ended){const s=clock.start(packet.now,q.timeExact);started=!!s?.ok&&s.running;if(!s?.ok)pause();}
   if(q.ended&&playing){pause();setStatus('观测结束。');}
   if(changed||issued||save||logOpen&&!finite(lastEvidence))paint(q,packet.now,!!save||!!issued&&issued.kind!=='clock');
   locks();return true;
  }
  function liveLeaseForHold(){const s=state();if(!s||!hold||armed||command||mount.frame!==published)return false;const hit=s.pointVisible??hold.prior.s.pointVisible;return mount.receipt()===hold.prior&&canvas.hasPointerCapture?.(hold.id)&&hit(hold.plan.x,hold.plan.y);}
  function validEvent(e,h,up=false){return e&&finite(e.pointerId)&&e.pointerId===h.id&&e.pointerType===h.type&&e.isPrimary===true&&!mods(e)&&finite(e.clientX)&&finite(e.clientY)&&finite(e.timeStamp)&&
   (up?e.button===0&&e.buttons===0:e.buttons===1&&[-1,0].includes(e.button));}
  function samples(e,h,up){
   if(!validEvent(e,h,up)||e.timeStamp<h.last)return false;let all;try{all=e.getCoalescedEvents?.()??[];}catch(_){return false;}if(!Array.isArray(all)||all.length>128)return false;
   let t=h.last;for(let i=0;i<all.length;i++){const x=all[i],terminal=up&&i===all.length-1&&validEvent(x,h,true)&&x.timeStamp===e.timeStamp&&x.clientX===e.clientX&&x.clientY===e.clientY;
    if(!terminal&&!validEvent(x,h,false)||x.timeStamp<t||x.timeStamp>e.timeStamp)return false;t=x.timeStamp;}
   // Retire a transverse gesture at its first real sample, even if its
   // final coordinate later happens to land on the allowed rail.
   const p=h.plan;for(const x of [...all,e]){
    const dx=x.clientX-p.x,dy=x.clientY-p.y,travel=Math.hypot(dx,dy),axial=(p.dx*dx+p.dy*dy)/p.norm,cross=(p.dy*dx-p.dx*dy)/p.norm;
    if(travel>=h.slop){if(Math.abs(cross)>Math.max(14,Math.abs(axial)*.55)||!h.moved&&Math.abs(axial)<Math.abs(cross)*1.2)return false;h.moved=true;}
   }
   h.last=e.timeStamp;return true;
  }
  function rotateOrbit(da,de){if(!orbitAngle||!state())return false;const next=inspection.move(orbitAngle,da,de);if(!next)return false;orbitAngle=next.angle;orbitLimited=next.limited;orbitPresented=false;locks();return true;}
  function orbitDown(e){if(orbitHold){retireOrbitHold();return;}const s=state();if(!s||armed||e.button!==0||e.buttons!==1||!['mouse','touch','pen'].includes(e.pointerType)||e.isPrimary!==true||mods(e)||![e.pointerId,e.clientX,e.clientY,e.timeStamp].every(finite)||!s.pointVisible(e.clientX,e.clientY))return;
   try{canvas.setPointerCapture(e.pointerId);}catch(_){return;}if(!canvas.hasPointerCapture?.(e.pointerId))return;
   orbitHold={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,last:e.timeStamp};e.preventDefault?.();e.stopPropagation?.();}
  function orbitMove(e,up){const h=orbitHold;if(!h)return false;if(e.pointerId!==h.id){if(e.pointerType==='touch'||e.buttons>0)retireOrbitHold();return false;}
   if(!state()||!canvas.hasPointerCapture?.(h.id)||!validEvent(e,h,up)||e.timeStamp<h.last){retireOrbitHold();return false;}let all;try{all=e.getCoalescedEvents?.()??[];}catch(_){retireOrbitHold();return false;}
   if(!Array.isArray(all)||all.length>128){retireOrbitHold();return false;}let t=h.last;
   for(let i=0;i<all.length;i++){const x=all[i],terminal=up&&i===all.length-1&&validEvent(x,h,true)&&x.timeStamp===e.timeStamp&&x.clientX===e.clientX&&x.clientY===e.clientY;
    if(!terminal&&!validEvent(x,h,false)||x.timeStamp<t||x.timeStamp>e.timeStamp){retireOrbitHold();return false;}t=x.timeStamp;}
   for(const x of [...all,e]){const da=(x.clientX-h.x)*.55,de=(h.y-x.clientY)*.55;if((da||de)&&!rotateOrbit(da,de)){retireOrbitHold();return false;}h.x=x.clientX;h.y=x.clientY;}
   h.last=e.timeStamp;if(up)retireOrbitHold();e.preventDefault?.();e.stopPropagation?.();return true;
  }
  function pointerDown(e){
   if(!active||dead||retiredDown.has(e))return;if(orbitAngle){orbitDown(e);return;}
   if(hold){retireHold();locks();return;}
   if(!state()||dirty||playing||command||armed||recordIntent||!published||published.timeExact!=='0'||e.button!==0||e.buttons!==1||
     !['mouse','touch','pen'].includes(e.pointerType)||e.isPrimary!==true||mods(e)||![e.pointerId,e.clientX,e.clientY,e.timeStamp].every(finite))return;
   // gapPlan performs its own current real receipt and first-ray check.
   const prior=priorIdentity(),p=prior&&mount.gapPlan(e.clientX,e.clientY,prior);if(!p)return;
   pause();try{canvas.setPointerCapture(e.pointerId);}catch(_){return;}
   if(!canvas.hasPointerCapture?.(e.pointerId))return;
   hold={id:e.pointerId,type:e.pointerType,prior,plan:p,last:e.timeStamp,slop:e.pointerType==='touch'?5:3,moved:false};e.preventDefault?.();e.stopPropagation?.();setStatus('沿轨拖动，松开后确认真实画面。');locks();
  }
  function pointerMove(e){if(orbitAngle){orbitMove(e,false);return;}if(!hold)return;if(e.pointerId!==hold.id){if(e.pointerType==='touch'||e.buttons>0){retireHold();setStatus('已取消多点拖动。');locks();}return;}if(!liveLeaseForHold()||!samples(e,hold,false)){retireHold();setStatus('已取消拖动。');locks();return;}e.preventDefault?.();e.stopPropagation?.();}
  function pointerUp(e){
   if(orbitAngle){orbitMove(e,true);return;}const h=hold;if(!h||e.pointerId!==h.id)return;
   const valid=liveLeaseForHold()&&samples(e,h,true)&&h.moved;retireHold();
   const next=valid&&mount.requestGap(h.plan,e.clientX,e.clientY);
   if(next){command={kind:'gap',q:next,newTrial:true,newVector:vectorKind,visibleVectors:vectors};lastReceipt=null;setStatus('等待真实画面确认。');e.preventDefault?.();e.stopPropagation?.();}
   else setStatus('未改变初始空隙。');locks();
  }
  function cancelPointer(e){if(orbitHold&&(!finite(e?.pointerId)||e.pointerId===orbitHold.id))retireOrbitHold();if(hold&&(!finite(e?.pointerId)||e.pointerId===hold.id)){retireHold();setStatus('已取消拖动。');locks();}}
  function activate(){
   if(dead||active||!mount.healthy())return false;orbitAngle=null;orbitLimited=false;orbitFocus=false;orbitPresented=false;active=true;panel.hidden=false;canvas.classList?.add('collision-hall-rail-active');retireHold();revoke();pause();vectors=false;
   if(!published)fill(mount.frame);setStatus('等待真实全轨画面。');locks();if(!state()){active=false;panel.hidden=true;canvas.classList?.remove('collision-hall-rail-active');locks();return false;}return true;
  }
  function leave(){
   if(!active||dead)return false;pause();revoke();orbitAngle=null;orbitLimited=false;orbitFocus=false;orbitPresented=false;viewMode=settingsOpen?'rail':'rail-expanded';panel.setAttribute('data-view-mode',viewMode);mount.park();active=false;vectors=false;panel.hidden=true;canvas.classList?.remove('collision-hall-rail-active');setStatus('');locks();returnView();return true;
  }
  function dispose(){
   if(dead)return false;if(active)leave();else{pause();revoke();}
   dead=true;for(const fn of cleanup.splice(0))fn();panel.remove?.();if(ownMount)mount.dispose();return true;
  }
  for(const [k,n] of Object.entries(inputs))on(n,'input',()=>{if(!active||dead||orbitAngle||armed||command||recordIntent||hold)return;pause();dirty=true;n.removeAttribute('aria-invalid');setStatus('条件尚未应用，保留上次真实读数。');locks();});
  on(form,'submit',e=>{e.preventDefault?.();if(!dirty||apply.disabled)return;queue(Object.fromEntries(fields.map(k=>[k,inputs[k].value])),'0','params',{newTrial:true});});
  on(defaults,'click',()=>{if(!defaults.disabled)queue(Core.defaults,'0','params',{newTrial:true});});
  for(const [b,k] of [[e0,'0'],[e1,'1']])on(b,'click',()=>{if(!b.disabled&&published)queue({...published.paramsExact,e:k},'0','params',{newTrial:true});});
  on(play,'click',()=>{if(playing){pause();if(command?.kind==='clock')revoke();setStatus('已暂停。');locks();return;}if(play.disabled||dirty||!liveLease())return;
   if(published.ended&&!queue(published.paramsExact,'0','replay'))return;playing=true;started=false;setStatus('');locks();});
  on(step,'click',()=>{if(!step.disabled&&published)queue(published.paramsExact,tenth(published.timeExact),'step');});
  on(contact,'click',()=>{if(contact.disabled||!published)return;const q=Core.solve(published.paramsExact,String(Core.constants.maxTime));if(q.ok)queue(published.paramsExact,q.collision?.timeExact??q.timeExact,'contact');});
  on(reset,'click',()=>{if(!reset.disabled&&published)queue(published.paramsExact,'0','reset');});
  on(qbox,'submit',e=>{e.preventDefault?.();if(!seek.disabled&&published)queue(published.paramsExact,timeInput.value.trim(),'seek');});
  on(vector,'click',()=>{if(!vector.disabled&&published&&!dirty)queue(published.paramsExact,published.requestedTimeExact??published.timeExact,'vector',{newVector:vectorKind==='velocity'?'momentum':'velocity'});});
  on(settings,'click',()=>{if(settings.disabled||dirty)return;settingsOpen=!settingsOpen;form.hidden=!settingsOpen;text(settings,settingsOpen?'隐藏参数':'显示参数');viewMode=settingsOpen?'rail':'rail-expanded';panel.setAttribute('data-view-mode',viewMode);retireHold();mount.revoke();lastReceipt=null;stopCredit();setStatus('等待新机位真实画面。');locks();});
  if(orbitButton){on(orbitButton,'click',()=>{if(orbitButton.disabled||!state())return;
   if(orbitAngle){revoke();orbitAngle=null;orbitLimited=false;orbitFocus=false;orbitPresented=false;viewMode=settingsOpen?'rail':'rail-expanded';setStatus('等待正视真实画面。');}
   else{if(!liveLease())return;pause();revoke();orbitAngle=inspection.initial();orbitLimited=false;orbitFocus=false;orbitPresented=false;viewMode='orbit';setStatus('等待自由观察真实画面。');}
   panel.setAttribute('data-view-mode',viewMode);locks();});
   on(orbitButton,'keydown',e=>{if(!orbitAngle||e.target!==orbitButton||mods(e)||e.repeat)return;const turn={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,12],ArrowDown:[0,-12]}[e.key];if(turn){rotateOrbit(...turn);e.preventDefault?.();e.stopPropagation?.();}});}
  if(contactView)on(contactView,'click',()=>{
   if(!state()||contactView.hidden||contactView.disabled||!orbitAngle||armed||orbitHold)return;
   if(!orbitFocus&&(!contactAvailable()||!orbitPresented||!inspection.visualCurrent?.(published,orbitAngle,false)))return;
   inspection.revoke();orbitFocus=!orbitFocus;orbitPresented=false;setStatus(orbitFocus?'等待真实接触端画面。':'等待真实双车画面。');locks();
  });
  if(contactView)on(contactView,'keydown',e=>{if(!orbitAngle||contactView.hidden||e.target!==contactView||mods(e)||e.repeat)return;const turn={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,12],ArrowDown:[0,-12]}[e.key];if(turn){rotateOrbit(...turn);e.preventDefault?.();e.stopPropagation?.();}});
  on(close,'click',()=>{if(!close.disabled)leave();});
  on(logBox,'toggle',()=>{if(dead||!active||orbitAngle)return;logOpen=!!logBox.open;retireHold();mount.revoke();armed=null;command=null;recordIntent=null;lastReceipt=null;stopCredit();lastEvidence=-Infinity;locks();});
  on(store,'click',()=>{if(store.disabled||!published||dirty||!liveLease()||!Evidence.canRecord(published))return;pause();recordIntent={q:published};setStatus('等待本次真实画面确认后保存。');locks();});
  on(clear,'click',()=>{if(clear.disabled)return;records=[];checked=false;if(published&&lastReceipt)paint(published,null,true);setStatus('已清空手记。');locks();});
  on(prediction,'change',()=>{if(prediction.disabled)return;guess=prediction.value||null;checked=false;locks();if(published&&lastReceipt)paint(published,null,true);});
  on(check,'click',()=>{if(check.disabled||!liveLease())return;checked=!!guess&&!!Evidence.canCheck(published,records);paint(published,null,true);setStatus(checked?'已核对两种恢复系数。':'保持发车条件相同，分别保存 e=0 和 e=1。');});
  on(canvas,'pointerdown',pointerDown);on(canvas,'pointermove',pointerMove);on(canvas,'pointerup',pointerUp);on(canvas,'pointercancel',cancelPointer);on(canvas,'lostpointercapture',cancelPointer);
  on(d,'pointerdown',e=>{if(orbitHold&&e.pointerId!==orbitHold.id){retiredDown.add(e);retireOrbitHold();}if(hold&&e.pointerId!==hold.id){retiredDown.add(e);retireHold();setStatus('已取消多点拖动。');locks();}},true);
  on(d,'visibilitychange',()=>{if(active&&d.hidden)suspend('页面已隐藏，播放暂停。');});
  on(w,'pagehide',()=>{if(active)suspend('页面已离开，播放暂停。');});
  on(w,'blur',()=>{if(active)suspend('窗口失焦，播放暂停。');});
  on(canvas,'webglcontextlost',()=>{if(active)suspend('三维画面已失效。');});
  on(w,'resize',()=>{if(active)suspend('画布尺寸变更，等待新画面。');});
  locks();return F({panel,activate,leave,park:leave,suspend,prepare,present,dispose,get active(){return active&&!dead;},get playing(){return playing;},get frame(){return published;},get pending(){return command?.q??null;},get records(){return F(records.slice());},get held(){return !!hold||!!orbitHold;},get view(){return viewMode;},get orbit(){return orbitAngle;},get contactFocus(){return orbitFocus;},get controls(){return F({inputs:F({...inputs}),form,apply,play,step,contact,reset,vector,settings,orbit:orbitButton,contactView,close,logBox,store,clear,prediction,check,timeInput,qbox,phase,evidenceHost,meters:F({...meters})});}});
 }
 return F({install});
});
