/* Local visit and actual shared camera for the mounted ORIGINAL dual pendulum.
 * The already validated core and donor remain unchanged. This stage introduces
 * no parameter edits, timer start, measurement or history.
 */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePendulumHallVisit=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,within=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const shown=o=>!!o&&(()=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;})();
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function install({T,scene,mount,prism,lens,circuit,buoy,acceleration,renderer,canvas,root,controlsHost,motion,bounds,radius=.38,orbit,evidence,scope,requestRoute,returnFocus}={}){
 const d=root?.ownerDocument,station=mount?.station,b=mount?.bench,hall=b?.table?.root?.parent,
  peers=[prism,lens,circuit?.station,buoy?.station,...(acceleration?.station?[acceleration.station]:[])];
 if(!d||!station||!mount.common()||!hall||!motion?.step||!orbit?.pose||!orbit?.turn||!evidence?.reading||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function'||
   peers.some(r=>!r||r.door!==station.door))return null;
 let active=false,dead=false,parked=false,near=false,image=false,home=null,hold=null,look={azimuth:350,elevation:15},ticket=null,requested=null,draft=false,message="",angleMemoryA=5,angleMemory=15,journalOpen=false,detailMode="overview",detailReceipt=null;
 const rows=[],rowLimit=12;
 const V=(...a)=>new T.Vector3(...a),eye=new T.OrthographicCamera(-1,1,1,-1,.01,12);
 const refs=new Map([station,...peers].map(r=>[r,{root:r.stage.root,parent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}]));
 const bobs=[b.model.anchors.A,b.model.anchors.B],localPerM=b.model.anchors.B.position.length()/b.frame.b.length;
 const handleNames=['pendulum-gauge-index-front','pendulum-gauge-index-rear','pendulum-gauge-index-saddle','pendulum-gauge-index-arm'];
 const angleDetail=k=>k==='angleA'||k==='angleB',angleId=k=>k==='angleA'?'A':'B',releaseAngle=(q,k)=>q[angleId(k).toLowerCase()].angleDeg;
 const details={};for(const k of ['A','B']){
   const gate=b.model.anchors['gate-'+k],scale=b.model.root.getObjectByName('pendulum-length-reference-'+k);
   const targets=gate.children.filter(o=>o.isMesh&&handleNames.includes(o.name)),ref=scale?.getObjectByName('pendulum-length-scale-front'),ticks=scale?.getObjectByName('pendulum-length-graduations-front');
   details['length'+k]={id:k,targets,ref,ticks,center:targets.find(o=>o.name==='pendulum-gauge-index-front')};
 }
 const angleTargets=['pendulum-angle-pull-stud','pendulum-angle-pointer','pendulum-angle-stud-inlay'].map(k=>b.model.root.getObjectByName(k));
 details.angleB={id:'B',targets:angleTargets,ref:b.model.root.getObjectByName('pendulum-angle-graduations'),center:angleTargets[0]};
 if(Object.values(details).some(x=>!x.ref||!x.center||x.targets.some(o=>!o)))return null;
 const watched=[...new Set([...bobs,...Object.values(details).flatMap(x=>[...x.targets,x.ref,...(x.ticks?[x.ticks]:[])])])],hooks=[];
 function watch(o,angleA=false){
   const old=o.onAfterRender,hook=function(draw,origin,cam,...rest){old?.call(this,draw,origin,cam,...rest);
     if(ticket&&draw===renderer&&origin===scene&&cam===ticket.cam&&shown(o)&&within(o,b.model.root)&&(!angleA||ticket.direct?.has(o)))ticket.seen.add(o);};
   o.onAfterRender=hook;hooks.push({o,old,hook});
 }
 watched.forEach(o=>watch(o));
 // The original donor creates its A protractor only in finite mode.
 // Bind those actual meshes once, after that setup was visibly accepted.
 function bindAngleA(){
   const owner=b.model.anchors['pivot-A'],dial=b.model.root.getObjectByName('pendulum-angle-carriage-A'),eyeA=b.model.root.getObjectByName('pendulum-swing-eye-A'),
     ref=b.model.root.getObjectByName('pendulum-angle-graduations-A'),
     targets=['pendulum-angle-pull-stud-A','pendulum-angle-pointer-A','pendulum-angle-stud-inlay-A'].map(k=>b.model.root.getObjectByName(k));
   if(!owner||!dial||dial.parent!==owner||!eyeA||eyeA.parent!==owner||!ref?.isMesh||ref.parent!==dial||targets.some(o=>!o?.isMesh||o.parent!==eyeA)||![ref,...targets].every(shown))return false;
   if(details.angleA)return details.angleA.ref===ref&&details.angleA.targets.every((o,i)=>o===targets[i]);
   details.angleA={id:'A',targets,ref,center:targets[0]};
   for(const o of [ref,...targets]){watch(o,true);sampleMesh(o);}
   return true;
 }
 // Only the new A-detail frame needs the extra direct primitive witness.
 // Restore the actual shared renderer immediately after that frame.
 function beginAngleDraw(x){
   const original=renderer.renderBufferDirect,d0=details.angleA;if(typeof original!=='function'||!d0)return false;
   const assets=new Map([d0.ref,...d0.targets].map(o=>[o,{geometry:o.geometry,material:o.material,position:o.geometry?.attributes?.position,index:o.geometry?.index,map:o.material?.map}]));
   x.direct=new Set();
   const hook=function(cam,origin,g,m,o,group){
     const asset=assets.get(o),before=renderer.info?.render?.triangles;
     const result=original.call(this,cam,origin,g,m,o,group);
     if(ticket===x&&this===renderer&&cam===x.cam&&origin===scene&&asset&&o.geometry===g&&g===asset.geometry&&o.material===m&&m===asset.material&&g.attributes.position===asset.position&&g.index===asset.index&&m.map===asset.map&&shown(o)&&within(o,b.model.root)&&m.visible!==false&&m.colorWrite!==false&&!m.transparent&&m.depthWrite!==false&&(m.opacity??1)>.999&&Number.isFinite(before)&&renderer.info?.render?.triangles>before)x.direct.add(o);
     return result;
   };
   x.draw={original,hook};renderer.renderBufferDirect=hook;return renderer.renderBufferDirect===hook;
 }
 function finishAngleDraw(x){
   if(!x?.draw)return true;const {original,hook}=x.draw;x.draw=null;
   if(renderer.renderBufferDirect!==hook)return false;
   renderer.renderBufferDirect=original;return renderer.renderBufferDirect===original;
 }
 const el=(t,id,txt)=>{const n=d.createElement(t);if(id)n.id=id;if(txt!=null)n.textContent=txt;return n;};
 const btn=(id,s,fn)=>{const n=el('button',id,s);n.type='button';n.addEventListener('click',fn);return n;};
 const panel=el('section','pendulum-hall-controls');panel.hidden=true;panel.setAttribute('aria-label','单摆周期实验台');
 const top=el('div');top.className='pendulum-hall-actions';
 const heading=el('strong',null,'单摆周期');top.append(heading);
 const zoom=btn('pendulum-hall-near','自由观察',()=>setNear(!near));zoom.setAttribute('aria-pressed','false');top.append(zoom);
 const front=btn('pendulum-hall-front','正面',()=>orient(0,8)),above=btn('pendulum-hall-top','俯视',()=>orient(0,90));top.append(front,above);
 const detail=el('select','pendulum-hall-detail');detail.setAttribute('aria-label','真实器材近看');
 detail.style.cssText='font:inherit;max-width:112px;min-height:32px;border:1px solid #b4cbd0;border-radius:6px;background:white;color:#23434a';
 const detailOptions={};for(const [k,txt] of [['overview','双摆全景'],['lengthA','A 长度尺'],['lengthB','B 长度尺'],['angleA','A 角度盘'],['angleB','B 角度盘']]){const o=el('option',null,txt);o.value=k;detail.append(o);detailOptions[k]=o;}
 detail.value='overview';detail.addEventListener('change',()=>setDetail(detail.value));top.append(detail);
 const back=btn('pendulum-hall-return','返回上一个实验台',()=>go(home));top.append(back);panel.append(top);
 // Only the exact original solved and physically submitted samples are
 // shown. Preserve original small/finite release choice, exact limits,
 // two independent ten-pass meters, and the source 0.01 s readout.
 const metrics=el('div','pendulum-hall-metrics'),readouts={};
 for(const k of ['A','B']){
   const box=el('div'),title=el('strong',null,'摆 '+k),angle=el('output','pendulum-hall-angle-'+k,'θ —'),
     titleLine=el('div'),clockLine=el('div'),setup=el('span','pendulum-hall-setup-'+k),lengthMass=el('span'),releaseAngle=el('span'),
     clock=el('output','pendulum-hall-time-'+k,'—'),count=el('output','pendulum-hall-count-'+k,'—'),mean=el('output','pendulum-hall-period-'+k,'');
   angle.className='pendulum-hall-angle';angle.setAttribute('aria-label',k+' 此刻有符号模型摆角');angle.setAttribute('aria-live','off');angle.title='此刻摆角；杆竖直为零，向释放侧偏为正。';
   setup.className='pendulum-hall-setup-data';setup.append(lengthMass,releaseAngle);clock.className='pendulum-hall-clock';
   titleLine.className=clockLine.className='pendulum-hall-metric-pair';titleLine.append(title,angle);clockLine.append(clock,count);
   box.append(titleLine,setup,clockLine,mean);metrics.append(box);readouts[k]={angle,lengthMass,releaseAngle,clock,count,mean};
 }
 const actions=el('div','pendulum-hall-science-actions'),run=btn('pendulum-hall-run','开始计时',()=>toggleRun()),speed=btn('pendulum-hall-speed','1×',()=>changeSpeed()),reset=btn('pendulum-hall-reset','重做',()=>request(core.solve(core.DEFAULTS),true));const remember=btn('pendulum-hall-record','记结果',()=>rememberFrame()),toggle=btn('pendulum-hall-journal-toggle','对照',()=>setJournal(!journalOpen));
 remember.setAttribute('aria-label','记录当前双摆虚拟模型计时结果');remember.title='暂停且两摆完成10次的已提交画面';toggle.setAttribute('aria-expanded','false');actions.append(run,speed,reset,remember,toggle);
 const form=el('form','pendulum-hall-settings'),field=el('select','pendulum-hall-field'),value=el('input','pendulum-hall-value'),mode=el('select','pendulum-hall-model'),apply=btn('pendulum-hall-apply','应用',()=>applyEdit());
 field.setAttribute('aria-label','调节参数');value.type='number';value.setAttribute('inputmode','decimal');value.setAttribute('aria-label','参数值');mode.setAttribute('aria-label','释放角方案');mode.title='小角度双5°；有限角度可分别选择 A、B 的5至15°整数释放角。';
 const core=b.core,fields={lengthA:['A 摆长 · m',.2,1.2,.01],lengthB:['B 摆长 · m',.2,1.2,.01],massA:['A 摆球 · kg',.05,.5,.01],massB:['B 摆球 · kg',.05,.5,.01],angleA:['A 释放角 · °',5,15,1],angleB:['B 释放角 · °',5,15,1],comparison:['释放角方案']};
 const options={};for(const [k,[title]] of Object.entries(fields)){const o=el('option',null,title);o.value=k;field.append(o);options[k]=o;}field.value='lengthA';
 for(const [k,title] of [['small','双摆 5°（小角度）'],['finite','A/B 有限角']]){const o=el('option',null,title);o.value=k;mode.append(o);}
 form.noValidate=true;form.append(field,value,mode,apply);form.addEventListener('submit',e=>{e.preventDefault();applyEdit();});
 field.addEventListener('change',()=>{draft=false;message='';syncInput();sync();});
 value.addEventListener('input',()=>{draft=true;message='';sync();});mode.addEventListener('change',()=>{draft=true;message='';sync();});
 panel.append(metrics,actions,form);
 const status=el('div','pendulum-hall-status','');status.setAttribute('role','status');panel.append(status);
 const journal=el('section','pendulum-hall-journal');journal.hidden=true;journal.setAttribute('aria-label','双摆模型计时对照');
 const journalHead=el('div'),journalHeading=el('strong',null,'最近 12 组模型计时'),closeJournal=btn('pendulum-hall-journal-close','关闭',()=>setJournal(false)),
  clearJournal=btn('pendulum-hall-journal-clear','清空',()=>{if(journalOpen&&validSeat()){rows.length=0;renderRows();message='已清空对照';}});
 journalHead.className='pendulum-hall-journal-head';journalHead.append(journalHeading,clearJournal,closeJournal);
 const journalNote=el('small',null,'模型计算；非实物计时。每组参数与10次同向计时读数一并保留。'),list=el('ol','pendulum-hall-journal-list');
 journal.append(journalHead,journalNote,list);panel.append(journal);
 controlsHost.append(panel);
 const entry=btn('physics-pendulum-entry','单摆周期实验台',()=>go(station));entry.className='pendulum-hall-entry';entry.hidden=true;root.parentElement.append(entry);
 function healthy(){return !dead&&mount.common()&&within(hall,scene)&&peers.every(r=>r.door===station.door&&within(r.stage?.root,hall)&&within(r.anchor,hall));}
 function mounted(r){const f=refs.get(r);return !dead&&!!f&&within(hall,scene)&&r.stage?.root===f.root&&r.anchor===f.anchor&&f.root.parent===f.parent&&f.anchor.parent===f.anchorParent&&
    within(f.root,hall)&&within(f.anchor,hall)&&shown(f.root)&&shown(f.anchor)&&(r!==station||b.mounted());}
 function connected(a,b){return a===station&&peers.includes(b)||b===station&&peers.includes(a);}
 function linkOK(a,c){return healthy()&&connected(a,c)&&mounted(a)&&mounted(c)&&a.door===c.door;}
 function free(p,hull,margin=radius+.04){return point(p)&&hull?.classify(p)==='inside'&&!hull.rects.some(a=>p.x>a.minX-margin+1e-8&&p.x<a.maxX+margin-1e-8&&p.z>a.minZ-margin+1e-8&&p.z<a.maxZ+margin-1e-8);}
 function scopeOK(s,allowMenu=false){return !dead&&!parked&&s?.inRoom&&!s.hidden&&(!s.busy||allowMenu===true&&s.menu===true)&&s.focused!==false&&!s.traveling&&!s.inspection&&!s.optical&&!s.drag&&!s.screenDrag&&!s.moving&&s.renderer===renderer&&s.scene===scene&&mounted(s.room);}
 function canRoute(allowMenu=false){const s=scope();
  // Only the directory route can opt into its modal; scientific authority,
  // direct controls and ordinary routes keep the original no-busy scope.
  if(allowMenu===true){
   let gl;try{gl=renderer.getContext?.();}catch(_){return false;}
   if(!healthy()||!s?.atBench||near||image||hold||draft||requested||journalOpen||b.pendingEdit||b.running||
     renderer.domElement!==canvas||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
     renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||!(canvas.width>0&&canvas.height>0))return false;
  }
  return scopeOK(s,allowMenu)&&free(s.position,s.room.door);
 }
 function validSeat(){const s=scope();return active&&s.room===station&&scopeOK(s)&&s.atBench&&station.benchReach(s.position)&&!panel.hidden;}
 function inhibit(){finishAngleDraw(ticket);b.revoke();ticket=null;detailReceipt=null;}
 function put(el,text){if(el.textContent!==text)el.textContent=text;}
 // Display the accepted decimal settings, not a rounded binary model value.
 // Keep hundredths in the common case; up to four decimal places fit the
 // original row. Longer legal settings are explicitly approximate and
 // retain their full exact pair on the same existing reading.
 function setupNumber(exact){
   const [whole,frac='']=exact.split('.');
   if(frac.length<=4)return whole+'.'+frac.padEnd(2,'0');
   const milli=Number(whole)*1000+Number(frac.slice(0,3))+(frac[3]>='5'?1:0);
   return '≈'+Math.floor(milli/1000)+'.'+String(milli%1000).padStart(3,'0');
 }
 function authority(){const r=b.receipt;return validSeat()&&near&&detailMode==="overview"&&!journalOpen&&!hold&&!b.pendingEdit&&r?.seen&&r.q===b.q&&r.frame===b.frame&&instantaneousAngles(r)?r:null;}
 // Same submitted pair, same source positions. An old/partial/mismatched
 // visual frame cannot supply either instantaneous angle, even when the
 // last accepted setup and elapsed times are still retained.
 function instantaneousAngles(r){
   if(!r||b.model.layoutMatches?.(r.q)!==true||!Number.isFinite(localPerM)||localPerM<=0)return null;
   const out={};
   for(const k of ['A','B']){
     const bob=b.model.anchors[k],pivot=b.model.anchors['pivot-'+k],f=r.frame[k.toLowerCase()],p=bob?.position;
     if(!p||bob.parent!==pivot||!shown(bob)||!within(bob,b.model.root)||!f||
        ![p.x,p.y,p.z,f.xM,f.downM,f.thetaRad].every(Number.isFinite)||p.y>=0||
        Math.abs(p.x-f.xM*localPerM)>1e-9||Math.abs(p.y+f.downM*localPerM)>1e-9||Math.abs(p.z)>1e-9)return null;
     const theta=Math.atan2(p.x,-p.y);
     if(Math.abs(theta-f.thetaRad)>1e-10)return null;
     const ticks=theta*1800/Math.PI,degrees=Math.round(ticks)/10;
     const nearZero=ticks!==0&&Math.abs(ticks)<.5;
     out[k]=nearZero?(ticks>0?'+':'−')+'＜0.05°':ticks===-.5?'−0.05°':(degrees>0?'+':degrees<0?'−':'')+Math.abs(degrees).toFixed(1)+'°';
   }
   return out;
 }
 function currentFinite(q=b.q){return q.model.kind==='ideal-finite-angle';}
 function syncInput(){
   options.angleA.disabled=options.angleB.disabled=!currentFinite();
   if(['angleA','angleB'].includes(field.value)&&!currentFinite())field.value='comparison';
   const f=fields[field.value];if(!f)return;
   const compare=field.value==='comparison';value.hidden=compare;mode.hidden=!compare;
   if(compare)mode.value=currentFinite()?'finite':'small';
   else{value.min=String(f[1]);value.max=String(f[2]);value.step=String(f[3]);value.value=field.value==='angleA'?String(b.q.a.angleDeg??angleMemoryA):field.value==='angleB'?String(b.q.b.angleDeg??angleMemory):String(b.q.paramsExact[field.value]);}
 }
 function requestedFinished(){
   if(!requested||b.pendingEdit)return;
   if(b.q===requested.q){if(requested.resetSpeed){angleMemoryA=5;angleMemory=15;field.value='lengthA';}else if(currentFinite()){angleMemoryA=b.q.a.angleDeg;angleMemory=b.q.b.angleDeg;}message='参数已更新';draft=false;syncInput();}
   else{message='未显示新状态，保留上一组';draft=false;syncInput();}
   requested=null;
 }
 function request(q,resetSpeed=false){
   if(!authority()||!q?.ok)return false;
   if(!resetSpeed&&q.model.kind===b.q.model.kind&&q.a.angleDeg===b.q.a.angleDeg&&q.b.angleDeg===b.q.b.angleDeg&&Object.keys(q.paramsExact).every(k=>q.paramsExact[k]===b.q.paramsExact[k])){
     draft=false;message='参数未变';syncInput();sync();return true;}
   if(!b.queueEdit(q,resetSpeed))return false;
   requested={q,resetSpeed};message='等待当前模型画面';sync();return true;
 }
 function applyEdit(){
   if(!draft||!authority()||!Object.hasOwn(fields,field.value))return false;
   const q=b.q,k=field.value,params={...q.paramsExact},finite=currentFinite(),a=q.a.angleDeg??angleMemoryA,z=q.b.angleDeg??angleMemory;
   if(['angleA','angleB'].includes(k)&&!finite){message='先选有限角度方案';sync();return false;}
   const next=k==='comparison'?mode.value==='finite'?core.solveIndependent(params,a,z):core.solve(params):
     k==='angleA'?core.solveIndependent(params,Number(value.value),z):k==='angleB'?core.solveIndependent(params,a,Number(value.value)):
       finite?core.solveIndependent({...params,[k]:value.value},a,z):core.solve({...params,[k]:value.value});
   if(!next.ok){message=next.message;value.setAttribute('aria-invalid','true');sync();return false;}
   value.removeAttribute('aria-invalid');return request(next);
 }
 function stamp(){return d.defaultView?.performance?.now?.();}
 function toggleRun(){
   if(b.running){b.pause();message='';sync();return true;}
   if(!authority()||draft||!b.start(stamp()))return false;
   message='';sync();return true;
 }
 function changeSpeed(){if(!authority()||!b.setSpeed(b.speed===1?4:1,stamp()))return false;sync();return true;}
 function setupKey(q){return JSON.stringify([q.model.kind,q.paramsExact,q.a.angleDeg??5,q.b.angleDeg??5]);}
 function canRemember(r=authority()){const f=b.frame;return !!r&&!b.running&&!draft&&f.a.done&&f.b.done&&f.a.count===10&&f.b.count===10&&!rows.some(z=>z.key===setupKey(b.q));}
 function rememberFrame(){const r=authority();if(!canRemember(r))return false;
   const q=b.q,f=b.frame,display=evidence.reading(q,f);
   if(display.a==='—'||display.b==='—')return false;
   const row=F({key:setupKey(q),paramsExact:q.paramsExact,model:q.model.kind,angleA:q.a.angleDeg??5,angleB:q.b.angleDeg??5,
     source:q,sample:f,modelTimeSec:f.t,countA:f.a.count,countB:f.b.count,elapsedA:f.a.elapsedSec,elapsedB:f.b.elapsedSec,
     periodA:f.a.elapsedSec/f.a.count,periodB:f.b.elapsedSec/f.b.count,displayA:display.a,displayB:display.b,
     submittedFrame:r.s.seq,observation:'model-computed',measurement:false,units:F({length:'m',mass:'kg',angle:'deg',time:'s',period:'s'})});
   const replaced=rows.length>=rowLimit;if(replaced)rows.shift();rows.push(row);renderRows();
   message=replaced?'已记；替换最早一组':'已记当前两摆10次计时';sync();return true;
 }
 function renderRows(){list.replaceChildren(...rows.map((r,i)=>{const li=el('li'),title=el('strong',null,(i+1)+'. '+(r.model==='ideal-finite-angle'?'有限角度':'小角度')),
     a=el('div',null,'A · '+r.paramsExact.lengthA+' m / '+r.paramsExact.massA+' kg / '+r.angleA+'° · '+r.displayA+' s · 周期 '+r.periodA.toFixed(3)+' s'),
     z=el('div',null,'B · '+r.paramsExact.lengthB+' m / '+r.paramsExact.massB+' kg / '+r.angleB+'° · '+r.displayB+' s · 周期 '+r.periodB.toFixed(3)+' s');
     li.append(title,a,z);return li;}));clearJournal.disabled=!rows.length;toggle.textContent='对照 '+rows.length;}
 function setJournal(on){
   if(on&&(!near||detailMode!=='overview'||!validSeat()||!rows.length||hold||b.pendingEdit||b.running))return false;
   if(!on&&!journalOpen)return false;journalOpen=!!on;journal.hidden=!journalOpen;toggle.setAttribute('aria-expanded',String(journalOpen));inhibit();
   if(journalOpen)closeJournal.focus({preventScroll:true});else returnFocus();sync();return true;
 }
 function sync(){
   const z=near?'退出自由观察':'自由观察';if(zoom.textContent!==z)zoom.textContent=z;zoom.setAttribute('aria-pressed',String(near));zoom.disabled=!validSeat();
   front.hidden=above.hidden=!near||detailMode!=='overview';front.disabled=above.disabled=!validSeat();detail.hidden=!near;detail.disabled=!near||!validSeat()||journalOpen||!!requested;detailOptions.angleA.hidden=detailOptions.angleA.disabled=!currentFinite();detailOptions.angleB.disabled=!currentFinite();if(detail.value!==detailMode)detail.value=detailMode;
   back.hidden=near;back.disabled=!canRoute()||near||image||!home||!linkOK(station,home);
   requestedFinished();
   metrics.hidden=actions.hidden=form.hidden=!near||detailMode!=='overview';
   const r=authority(),q=b.q,values=r?evidence.reading(q,b.frame):null,angles=instantaneousAngles(r);
   for(const k of ['A','B']){const keys=readouts[k],f=b.frame[k.toLowerCase()],p=q[k.toLowerCase()];
     const length=q.paramsExact['length'+k],mass=q.paramsExact['mass'+k],l=setupNumber(length),m=setupNumber(mass);
     put(keys.lengthMass,l+' m · '+m+' kg');
     const exactText=l.startsWith('≈')||m.startsWith('≈')?'精确设定：'+length+' m · '+mass+' kg':null;
     for(const attr of ['title','aria-label'])if(exactText!==null){if(keys.lengthMass.getAttribute(attr)!==exactText)keys.lengthMass.setAttribute(attr,exactText);}
       else if(keys.lengthMass.hasAttribute(attr))keys.lengthMass.removeAttribute(attr);
     put(keys.releaseAngle,'释放 '+(p.angleDeg??5)+'°');
     put(keys.angle,'θ '+(angles?angles[k]:'—'));
     put(keys.clock,values&&values[k.toLowerCase()]!=='—'?values[k.toLowerCase()]+' s':'—');put(keys.count,values?f.count+'/10':'—');
     put(keys.mean,values&&f.done?'周期 '+(f.elapsedSec/f.count).toFixed(3)+' s':'');}
   run.disabled=!b.running&&(!r||draft);put(run,b.running?'暂停':b.frame.t?'继续':'开始计时');
   speed.disabled=!r;put(speed,b.speed+'×');reset.disabled=!r;
   field.disabled=!near||!!requested||journalOpen;value.disabled=mode.disabled=!near||!!requested||journalOpen;apply.disabled=!r||!draft;remember.disabled=!canRemember(r);toggle.disabled=!near||!rows.length||!!requested||b.running;
   const text=near?(detailMode!=='overview'?(message||(b.frame.t!==0?'已计时；仅观察，回全景重做后可设定':detailReceipt?.ready?'直接拖真实指针；松手设定。此视图不计时记录。':'正在确认真实刻度与指针；不计时记录。')):(message||(!r?'视野受挡或未提交；转回正面':'虚拟模型计时；10次通过同向计时门。'))):'';put(status,text);
 }
 function setVisible(yes){panel.hidden=!yes;active=!!yes;if(!yes)suspend();sync();}
 station.controls=F({element:panel,setVisible});station.cancelBenchAction=suspend;
 function activate(){if(!healthy()){setVisible(false);return false;}parked=false;setVisible(true);return true;}
 function updateNav(){const s=scope(),show=scopeOK(s)&&free(s.position,s.room.door)&&peers.includes(s.room)&&!near&&!image;
   if(!show&&d.activeElement===entry)returnFocus();entry.hidden=!show;entry.disabled=!show;
   if(s.room===station&&!validSeat()){if(near||hold)suspend();else inhibit();}sync();}
 function go(to){const s=scope();if(!canRoute()||near||image||!linkOK(s.room,to))return false;
   if(!requestRoute(to)){status.textContent='路径受阻，请回开阔处重试';return false;}returnFocus();return true;}
 function onTransfer(from,to){if(to===station&&peers.includes(from))home=from;}
 function nearPeer(r,p){if(!mounted(r)||!free(p,r.door))return null;
   if(peers.includes(r)&&station.benchReach(p))return station;
   return r===station&&home&&linkOK(r,home)&&dist(p,home.view)<.40?home:null;}
 function plan(from,to,p){if(!linkOK(from,to))return null;const hull=from.door,goal=to.view;if(!free(p,hull,radius)||!free(goal,hull))return null;
   const segment=(a,z)=>{let prev=a,n=Math.max(1,Math.ceil(dist(a,z)/.07));for(let i=1;i<=n;i++){const q={x:a.x+(z.x-a.x)*i/n,z:a.z+(z.z-a.z)*i/n};
       const got=motion.step(prev,{dx:q.x-prev.x,dz:q.z-prev.z},hull.rects,bounds,radius+.04);if(dist(got,q)>1e-6||!free(got,hull))return false;prev=got;}return true;};
   const coords=[[0,2.64],[0,1.34],[0,1.05],[0,.75],[0,.35],[0,-.14],[-1.55,-.14],[-1.55,.75],[-2.05,.48],[-3.9,.48],[-2.85,-.39],[-2.85,.30],[-2.1,-.39],
     [1.24,2.40],[1.24,1.34],[1.24,1.05],[1.24,.75],[1.24,-.39],[0,2.55]];
   const nodes=[p,...coords.map(a=>hull.toWorld(...a)).filter(p=>free(p,hull)),goal],n=nodes.length,last=n-1,w=Array(n).fill(Infinity),prev=Array(n).fill(-1),done=new Set();w[0]=0;
   while(done.size<n){let i=-1,best=Infinity;for(let k=0;k<n;k++)if(!done.has(k)&&w[k]<best){i=k;best=w[k];}if(i<0)return null;
     if(i===last){const out=[];while(i>0){out.unshift(F({...nodes[i]}));i=prev[i];}return out;}done.add(i);
     for(let j=1;j<n;j++)if(!done.has(j)&&w[i]+dist(nodes[i],nodes[j])<w[j]&&segment(nodes[i],nodes[j])){w[j]=w[i]+dist(nodes[i],nodes[j]);prev[j]=i;}}
   return null;}
 function rect(n){const r=n?.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?{left:r.left,top:r.top,right:r.left+r.width,bottom:r.top+r.height,width:r.width,height:r.height}:null;}
 function area(){if(!validSeat()||root.hidden||canvas.hidden||panel.hidden||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
   const r=rect(root),cr=rect(canvas),p=rect(panel),bar=rect(root.parentElement.querySelector('.topbar')),gl=renderer.getContext?.();
   if(!r||!cr||!p||!bar||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||r.left!==cr.left||r.top!==cr.top||r.width!==cr.width||r.height!==cr.height||r.width<280||r.height<260)return null;
   const win=d.defaultView,vv=win?.visualViewport;if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
   for(const n of [root,canvas,panel]){const s=win?.getComputedStyle?.(n);if(s&&(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0))return null;}
   const px=gl.drawingBufferWidth/r.width,py=gl.drawingBufferHeight/r.height;if(![px,py].every(Number.isFinite)||Math.min(px,py)<.5||Math.abs(px/py-1)>.035)return null;
   let left=r.left+12,right=r.right-12,top=Math.max(r.top+12,bar.bottom+8),bottom=r.bottom-12;
   if(p.left>r.left+r.width*.48&&p.width<r.width*.48)right=Math.min(right,p.left-10);
   else if(p.bottom<r.top+r.height*.65)top=Math.max(top,p.bottom+9);else bottom=Math.min(bottom,p.top-9);
   if(right-left<145||bottom-top<125)return null;
   return {r,cr,p,bar,gl,seq:renderer.info?.render?.frame,slot:{left,right,top,bottom,width:right-left,height:bottom-top},key:[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,gl.drawingBufferWidth,gl.drawingBufferHeight].join('|')};}
 const ray=new T.Raycaster(),camPose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements],equal=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
 function solid(h){const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&shown(o)&&m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false&&(m.opacity??1)>.999;}
 function screen(v,cam,s){const p=v.clone().project(cam),r=s.r,slot=s.slot,x=r.left+(p.x+1)*r.width/2,y=r.top+(1-p.y)*r.height/2;
   return [x,y,p.z].every(Number.isFinite)&&Math.abs(p.z)<.999&&x>=slot.left&&x<=slot.right&&y>=slot.top&&y<=slot.bottom?{x,y}:null;}
 function project(v,cam,s){const p=v.clone().project(cam),r=s.r;return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};}
 function cast(x,y,cam,s){const {r,slot}=s;if(![x,y].every(Number.isFinite)||x<slot.left||x>slot.right||y<slot.top||y>slot.bottom)return null;
   if(typeof d.elementFromPoint==='function'){const at=d.elementFromPoint(x,y);if(at!==root&&at!==canvas)return null;}
   ray.setFromCamera({x:(x-r.left)/r.width*2-1,y:1-(y-r.top)/r.height*2},cam);ray.near=cam.near;ray.far=cam.far;
   return ray.intersectObject(hall,true).find(solid)??null;}
 const samples=new Map();
 function sampleMesh(o){
   const a=o.geometry?.attributes?.position,i=o.geometry?.index,n=i?.count??a?.count??0,pts=[];
   if(n)for(let k=0;k<n;k+=3*Math.max(1,Math.floor(n/108))){const v=V();for(let j=0;j<3;j++)v.add(V().fromBufferAttribute(a,i?i.getX(k+j):k+j));pts.push(v.multiplyScalar(1/3));}samples.set(o,pts);}
 for(const o of watched.filter(x=>!bobs.includes(x)))sampleMesh(o);
 function actualPoint(o,cam,s){for(const local of samples.get(o)??[]){const v=o.localToWorld(local.clone()),p=screen(v,cam,s);if(p&&cast(p.x,p.y,cam,s)?.object===o)return {o,v,p};}return null;}
 function detailPlan(s){
   if(hold?.kind==='setting')return s.key===hold.key?{cam:hold.camera}:null;
   const k=detailMode,d0=details[k],carrier=b.carrier;carrier.updateWorldMatrix(true,true);
   const p=angleDetail(k)?carrier.worldToLocal(b.model.anchors['pivot-'+angleId(k)].getWorldPosition(V())).add(V(1.055,0,-.07)):carrier.worldToLocal(d0.center.getWorldPosition(V()));
   const aim=carrier.localToWorld(p.clone()),q=carrier.getWorldQuaternion(new T.Quaternion()),axis=V(0,0,1).applyQuaternion(q),up=V(0,1,0).applyQuaternion(q);
   // True original geometry, fixed front close observation; no model scale,
   // proxy handle, see-through layer or extra camera scene.
   const px=angleDetail(k)?.76:.88,py=angleDetail(k)?.61:1.17;
   const x=[-px,px],y=[-py,py],z=[-.1,.1],points=x.flatMap(a=>y.flatMap(z0=>z.map(c=>carrier.localToWorld(p.clone().add(V(a,z0,c))))));
   eye.position.copy(aim).addScaledVector(axis,.34);eye.up.copy(up);eye.lookAt(aim);eye.near=.012;eye.updateMatrixWorld(true);
   const coords=points.map(v=>v.clone().applyMatrix4(eye.matrixWorldInverse)),minX=Math.min(...coords.map(v=>v.x)),maxX=Math.max(...coords.map(v=>v.x)),minY=Math.min(...coords.map(v=>v.y)),maxY=Math.max(...coords.map(v=>v.y));
   const {r,slot}=s,scale=Math.max((maxX-minX)/slot.width,(maxY-minY)/slot.height)*1.08,dx=(slot.left+slot.right-r.left-r.right)/2,dy=(slot.top+slot.bottom-r.top-r.bottom)/2;
   eye.left=(minX+maxX)/2+(-r.width/2-dx)*scale;eye.right=(minX+maxX)/2+(r.width/2-dx)*scale;eye.top=(minY+maxY)/2+(r.height/2+dy)*scale;eye.bottom=(minY+maxY)/2+(-r.height/2+dy)*scale;
   eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return {cam:eye};
 }
 function detailVisible(x,s){
   const k=x.detail,d0=details[k],cam=x.cam,z=x.dp?.q??b.q;
   if(!x.seen.has(d0.ref)&&!(d0.ticks&&x.seen.has(d0.ticks)))return null;
   const handle=d0.targets.filter(o=>x.seen.has(o)).map(o=>actualPoint(o,cam,s)).find(Boolean);if(!handle)return null;
   const refs=[];if(angleDetail(k)){
     for(const a of [-5,-1,1,5]){const th=((releaseAngle(z,k)??5)+a)*Math.PI/180,v=d0.ref.localToWorld(V(1.39*Math.cos(th),1.39*Math.sin(th),0)),p=screen(v,cam,s);if(p&&cast(p.x,p.y,cam,s)?.object===d0.ref)refs.push(p);}
   }else for(const o of [d0.ref,d0.ticks]){
     if(!o||!x.seen.has(o))continue;const c=o.worldToLocal(d0.center.getWorldPosition(V())),w=o.geometry.parameters.width;
     for(const dy of [-.08,.08]){const v=o.localToWorld(V(w*.12,c.y+dy,0)),p=screen(v,cam,s);if(p&&cast(p.x,p.y,cam,s)?.object===o)refs.push(p);}
   }
   if(!refs.length)return null;
   const local=b.carrier.worldToLocal(handle.v.clone()),other=angleDetail(k)?(()=>{const h=b.carrier.worldToLocal(b.model.anchors['pivot-'+angleId(k)].getWorldPosition(V())),u=local.clone().sub(h),a=Math.PI/180;return h.add(V(u.x*Math.cos(a)-u.y*Math.sin(a),u.x*Math.sin(a)+u.y*Math.cos(a),u.z));})():local.clone().add(V(0,-localPerM*.01,0));
   const p=project(b.carrier.localToWorld(other),cam,s),step=Math.hypot(p.x-handle.p.x,p.y-handle.p.y),gl=s.gl;
   const ready=Number.isFinite(step)&&step>=2&&step*Math.min(gl.drawingBufferWidth/s.r.width,gl.drawingBufferHeight/s.r.height)>=2;
   return {ready,step,handle:handle.o.name,refs:refs.length};
 }
 function setDetail(k){if(!near||!validSeat()||journalOpen||requested||!['overview','lengthA','lengthB','angleA','angleB'].includes(k)||angleDetail(k)&&!currentFinite()||k==='angleA'&&!bindAngleA()){detail.value=detailMode;return false;}
   release();inhibit();draft=false;syncInput();detailMode=k;detail.value=k;message='';sync();returnFocus();return true;}
 function cameraPlan(s){if(detailMode!=='overview')return detailPlan(s);const obj=b.model.root;obj.updateWorldMatrix(true,true);
   const box=new T.Box3().setFromObject(obj,true),aim=box.getCenter(V()),points=[box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y].flatMap(y=>[box.min.z,box.max.z].map(z=>V(x,y,z))));
   const p=orbit.pose(look,[0,0,0],1),rot=b.carrier.getWorldQuaternion(new T.Quaternion()),axis=V(...p.position).applyQuaternion(rot),up=V(...p.up).applyQuaternion(rot);
   let radius=Math.max(.42,...points.map(x=>x.clone().sub(aim).dot(axis)+.08)),lower=false;
   // Keep the actual wood deck, other experiments and wall as occluders.
   // A low virtual eye can enter the real space just above (not through)
   // the tabletop. It cannot claim to show the hidden underside.
   if(axis.y<0){const deckY=new T.Box3().setFromObject(b.table.deck,true).max.y,cap=(aim.y-deckY-.002)/(-axis.y);if(cap<radius){radius=cap;lower=true;}}
   if(!(radius>(lower?.006:.05)))return null;
   eye.position.copy(aim).addScaledVector(axis,radius);eye.up.copy(up);eye.lookAt(aim);eye.near=lower?.0008:.012;eye.updateMatrixWorld(true);
   const pointsCam=points.map(x=>x.clone().applyMatrix4(eye.matrixWorldInverse)),minX=Math.min(...pointsCam.map(v=>v.x)),maxX=Math.max(...pointsCam.map(v=>v.x)),minY=Math.min(...pointsCam.map(v=>v.y)),maxY=Math.max(...pointsCam.map(v=>v.y));
   const {r,slot}=s,scale=Math.max((maxX-minX)/slot.width,(maxY-minY)/slot.height)*1.07,
     dx=(slot.left+slot.right-r.left-r.right)/2,dy=(slot.top+slot.bottom-r.top-r.bottom)/2;
   eye.left=(minX+maxX)/2+(-r.width/2-dx)*scale;eye.right=(minX+maxX)/2+(r.width/2-dx)*scale;
   eye.top=(minY+maxY)/2+(r.height/2+dy)*scale;eye.bottom=(minY+maxY)/2+(-r.height/2+dy)*scale;
   eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return {cam:eye,lower,box,points};}
 function orient(az,elev){if(!near||!validSeat()||journalOpen||detailMode!=='overview')return false;inhibit();look={azimuth:az,elevation:elev};sync();return true;}
 function setNear(on){if(!validSeat()||!on&&!near)return false;if(journalOpen)setJournal(false);release();inhibit();near=!!on;detailMode='overview';look={azimuth:350,elevation:15};
   if(near)root.classList.add('pendulum-hall-near');else{root.classList.remove('pendulum-hall-near');image=true;}
   sync();returnFocus();return true;}
 function prepare(cam,t){if(ticket?.draw){finishAngleDraw(ticket);release();inhibit();}if(journalOpen){inhibit();sync();return null;}if(!validSeat()){if(hold?.kind==='setting')release();inhibit();sync();return null;}const s=area();if(!s){if(hold?.kind==='setting')release();inhibit();sync();return null;}
   const planned=near?cameraPlan(s):{cam};if(!planned?.cam){if(hold?.kind==='setting')release();inhibit();sync();return null;}
   // The only simulation clock is the original source-driven bench; a new sample enters the teaching UI after both actual bob submissions.
   if(detailMode!=='overview'){
     const h=hold?.kind==='setting'?hold:null;
     if(h&&(b.q!==h.start||h.key!==s.key||h.gl!==s.gl||!h.ending&&!root.hasPointerCapture?.(h.id))){release();inhibit();sync();return null;}
     const dp=b.prepareDetail(planned.cam,h?.next??null,!!h?.ending);if(!dp){release();inhibit();sync();return null;}
     ticket={cam:planned.cam,s,dp,detail:detailMode,planned,near,seen:new Set()};if(detailMode==='angleA'&&!beginAngleDraw(ticket)){release();inhibit();sync();return null;}return ticket;
   }
   const p=b.prepare(planned.cam,t);ticket={cam:planned.cam,s,p,planned,near,seen:new Set()};return ticket;}
 function present(x){const s=area(),drawOK=finishAngleDraw(ticket);if(!drawOK||!x||x!==ticket||!s||s.gl!==x.s.gl||s.key!==x.s.key||s.seq!==x.s.seq+1){release();inhibit();sync();return false;}
   ticket=null;if(near)image=true;else image=false;
   if(x.detail){
     const v=x.detail===detailMode?detailVisible(x,s):null,h=hold?.kind==='setting'?hold:null;
     if(!v||h&&!v.ready||!b.presentDetail(x.dp,!!v)){release();inhibit();message='实际器材未提交，保留上一设定';sync();return false;}
     detailReceipt={...v,gl:s.gl,key:s.key,seq:s.seq,cam:x.cam.clone(),pose:camPose(x.cam),q:x.dp.q,source:b.q};detailReceipt.cam.updateMatrixWorld(true);
     if(h?.ending){hold=null;root.classList.remove('pendulum-hall-rotating');if(currentFinite()){angleMemoryA=b.q.a.angleDeg;angleMemory=b.q.b.angleDeg;}syncInput();detailReceipt=null;message='真实指针设定已确认';}
     else if(h){message='预演 '+(angleDetail(detailMode)?releaseAngle(h.next,detailMode)+'°':h.next.params[detailMode].toFixed(2)+' m')+'；松手确认';}
     sync();return true;
   }
   if(x.p&&(x.p.seen&&!bobs.every(o=>x.seen.has(o))||!b.present(x.p))){inhibit();sync();return false;}sync();return true;}
 function ordinaryDraw(ok){if(ok&&!near)image=false;sync();}
 function release(){if(hold){const old=hold;hold=null;if(old.kind==='setting'){b.revoke();detailReceipt=null;message='已取消；保留原设定';}try{if(root.hasPointerCapture?.(old.id))root.releasePointerCapture(old.id);}catch(_){}root.classList.remove('pendulum-hall-rotating');}}
 function suspend(){release();if(journalOpen){journalOpen=false;journal.hidden=true;toggle.setAttribute('aria-expanded','false');}draft=false;message='';syncInput();if(near){near=false;detailMode='overview';image=true;root.classList.remove('pendulum-hall-near');}inhibit();sync();}
 function park(){parked=true;suspend();}function resume(){parked=false;inhibit();sync();}function adjustLayout(){release();inhibit();sync();}
 function settingDown(e,s){
   const g=detailReceipt,k=detailMode;
   if(!g?.ready||g.source!==b.q||g.q!==b.q||g.seq!==s.seq||g.gl!==s.gl||g.key!==s.key||b.running||b.frame.t!==0||draft||requested||
     !['mouse','touch','pen'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||angleDetail(k)&&!currentFinite())return true;
   const hit=cast(e.clientX,e.clientY,g.cam,s);if(!hit||!details[k].targets.includes(hit.object))return true;
   const local=b.carrier.worldToLocal(hit.point.clone()),from=b.q;
   let guide=null;
   if(angleDetail(k)){
     const hinge=b.carrier.worldToLocal(b.model.anchors['pivot-'+angleId(k)].getWorldPosition(V())),u=local.clone().sub(hinge),rr=Math.hypot(u.x,u.y),first=Math.atan2(u.y,u.x)*180/Math.PI;
     // Gate the actual picked point, not the largest nearby stud.
     // A smaller part of the very same moving pointer may subtend less
     // than a usable 1-degree detent in a narrow viewport.
     const a=Math.PI/180,l=hinge.clone().add(V(u.x*Math.cos(a)-u.y*Math.sin(a),u.x*Math.sin(a)+u.y*Math.cos(a),u.z)),
       q=project(b.carrier.localToWorld(l),g.cam,s),step=Math.hypot(q.x-e.clientX,q.y-e.clientY),
       ratio=Math.min(s.gl.drawingBufferWidth/s.r.width,s.gl.drawingBufferHeight/s.r.height);
     if(rr<.48||step<2||step*ratio<2){message='此处刻度分辨不足；请抓外侧指针或回全景输入';sync();return true;}guide={hinge,rr,first,z:local.z};
   }else{
     const a=project(hit.point,g.cam,s),z=project(b.carrier.localToWorld(local.clone().add(V(0,-localPerM,0))),g.cam,s),dx=z.x-a.x,dy=z.y-a.y,m=Math.hypot(dx,dy);
     if(m*.01<2||m*.01*Math.min(s.gl.drawingBufferWidth/s.r.width,s.gl.drawingBufferHeight/s.r.height)<2){message='此处刻度分辨不足；可回全景精确输入';sync();return true;}guide={dx,dy,m};
   }
   try{root.setPointerCapture(e.pointerId);}catch(_){return true;}if(root.hasPointerCapture?.(e.pointerId)!==true)return true;
   hold={kind:'setting',id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,key:s.key,gl:s.gl,camera:g.cam,sourcePose:g.pose,start:from,next:from,guide,mode:k,moved:false,ending:false};
   root.classList.add('pendulum-hall-rotating');detailReceipt=null;message='拖动真实指针；松开确认';sync();return true;
 }
 function settingMove(e,final=false){
   const h=hold;
   // The added A instrument accepts the complete chronological pointer
   // packet; a bad intermediate sample cancels the uncommitted preview.
   if(h?.mode!=='angleA'||e.pointerId!==h.id)return settingSample(e,final);
   if(h.ending||Number.isFinite(e.timeStamp)&&e.timeStamp<h.time)return true;
   const cancel=()=>{release();inhibit();sync();return true;};
   let samples;try{samples=typeof e.getCoalescedEvents==='function'?Array.from(e.getCoalescedEvents()):[];}catch(_){return cancel();}
   let previous=h.time;const motion=[];
   for(const p of samples){
     if(p.pointerId!==h.id||p.pointerType!==h.type||p.isPrimary!==true||!Number.isFinite(p.timeStamp)||p.timeStamp<previous||p.timeStamp>e.timeStamp||p.ctrlKey||p.altKey||p.metaKey||![p.clientX,p.clientY].every(Number.isFinite))return cancel();
     previous=p.timeStamp;
     if(final&&p.timeStamp===e.timeStamp&&p.clientX===e.clientX&&p.clientY===e.clientY&&p.button===0&&p.buttons===0)continue;
     if(p.buttons!==1||![-1,0].includes(p.button))return cancel();motion.push(p);
   }
   for(const p of motion){settingSample(p,false);if(hold!==h)return true;}
   return settingSample(e,final);
 }
 function settingSample(e,final=false){
   const h=hold,s=area();if(!h||h.kind!=='setting')return false;
   if(e.pointerId!==h.id)return true;if(h.ending||Number.isFinite(e.timeStamp)&&e.timeStamp<h.time)return true;
   if(!s||h.key!==s.key||h.gl!==s.gl||h.mode!==detailMode||b.q!==h.start||!root.hasPointerCapture?.(h.id)||!equal(camPose(h.camera),h.sourcePose)||
     e.isPrimary!==true||e.pointerType!==h.type||!Number.isFinite(e.timeStamp)||e.timeStamp<h.time||e.ctrlKey||e.altKey||e.metaKey||
     (final?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))){release();inhibit();sync();return true;}
   const {x,y}=h,px=e.clientX,py=e.clientY,dx=px-x,dy=py-y,g=h.guide;
   if(![px,py].every(Number.isFinite)||px<s.slot.left||px>s.slot.right||py<s.slot.top||py>s.slot.bottom){release();inhibit();sync();return true;}
   let value;
   if(angleDetail(h.mode)){
     const r=s.r;ray.setFromCamera({x:2*(px-r.left)/r.width-1,y:1-2*(py-r.top)/r.height},h.camera);
     const o=b.carrier.worldToLocal(ray.ray.origin.clone()),v=b.carrier.worldToLocal(ray.ray.origin.clone().add(ray.ray.direction)).sub(o);
     const t=(g.z-o.z)/v.z;if(!Number.isFinite(t)||t<=0){release();inhibit();sync();return true;}
     const p=o.addScaledVector(v,t).sub(g.hinge),len=Math.hypot(p.x,p.y),theta=Math.atan2(p.y,p.x)*180/Math.PI;
     if(len<g.rr*.64||len>g.rr*1.46||theta< -26||theta>46){release();inhibit();sync();return true;}
     value=Math.max(5,Math.min(15,Math.round(releaseAngle(h.start,h.mode)+theta-g.first)));
   }else{
     const cross=Math.abs(g.dy*dx-g.dx*dy)/g.m,moved=(g.dx*dx+g.dy*dy)/(g.m*g.m),raw=h.start.params[h.mode]+moved,
       previous=h.next.params[h.mode],lo=previous===.2&&h.moved ? .16 : .175,hi=previous===1.2&&h.moved?1.24:1.225;
     if(cross>Math.max(18,g.m*.05)||raw<lo||raw>hi){release();inhibit();sync();return true;}value=Math.max(.2,Math.min(1.2,Math.round(raw*100)/100));
   }
   h.time=e.timeStamp;const before=angleDetail(h.mode)?releaseAngle(h.start,h.mode):h.start.params[h.mode];
   if(h.moved||value!==before&&Math.hypot(dx,dy)>=(h.type==='touch'?1:.6)){
     h.moved=true;
     const next=angleDetail(h.mode)?core.solveIndependent(h.start.paramsExact,h.mode==='angleA'?value:h.start.a.angleDeg,h.mode==='angleB'?value:h.start.b.angleDeg):
       currentFinite(h.start)?core.solveIndependent({...h.start.paramsExact,[h.mode]:value},h.start.a.angleDeg,h.start.b.angleDeg):core.solve({...h.start.paramsExact,[h.mode]:value});
     if(!next.ok){release();inhibit();sync();return true;}h.next=next;
   }
   if(final){if(!h.moved){release();inhibit();sync();return true;}h.ending=true;try{if(root.hasPointerCapture?.(h.id))root.releasePointerCapture(h.id);}catch(_){release();inhibit();}}
   detailReceipt=null;sync();return true;
 }
 function down(e){if(!near)return false;if(journalOpen)return true;if(hold){release();inhibit();sync();return true;}if(!validSeat()||e.isPrimary!==true||e.button!==0||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey)return true;
   const s=area();if(!s||e.clientX<s.slot.left||e.clientX>s.slot.right||e.clientY<s.slot.top||e.clientY>s.slot.bottom)return true;
   if(detailMode!=='overview')return settingDown(e,s);
   try{root.setPointerCapture(e.pointerId);}catch(_){return true;}if(!root.hasPointerCapture?.(e.pointerId))return true;
   hold={id:e.pointerId,x:e.clientX,y:e.clientY,key:s.key,gl:s.gl};root.classList.add('pendulum-hall-rotating');inhibit();sync();return true;}
 function move(e){if(!near)return false;if(!hold)return true;if(e.pointerId!==hold.id)return true;if(hold.kind==='setting')return settingMove(e);const s=area();
   if(!s||s.key!==hold.key||s.gl!==hold.gl||!root.hasPointerCapture?.(hold.id)||e.buttons!==1){release();inhibit();sync();return true;}
   look=orbit.turn(look,(e.clientX-hold.x)*.6,-(e.clientY-hold.y)*.6);hold.x=e.clientX;hold.y=e.clientY;inhibit();sync();return true;}
 function end(e,type){if(!near)return false;if(hold&&e.pointerId===hold.id){if(hold.kind==='setting'){if(Number.isFinite(e.timeStamp)&&e.timeStamp<hold.time)return true;if(type==='pointerup')return settingMove(e,true);if(type==='lostpointercapture'&&(hold.ending||root.hasPointerCapture?.(hold.id)))return true;release();inhibit();sync();return true;}if(type==='lostpointercapture'&&root.hasPointerCapture?.(hold.id))return true;release();inhibit();sync();}return true;}
 function competing(e){if(!hold||e.pointerId===hold.id)return false;release();inhibit();sync();return true;}
 function key(e,k){if(!near||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return false;
   if(k==='escape'){e.preventDefault();if(journalOpen)setJournal(false);else if(hold?.kind==='setting'){release();inhibit();sync();}else if(detailMode!=='overview')setDetail('overview');else setNear(false);return true;}
   if(journalOpen){if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','e'].includes(k)&&!panel.contains(e.target)){e.preventDefault();return true;}return false;}
   if(panel.contains(e.target))return false;
   if(detailMode!=='overview'){if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','e',' '].includes(k)){e.preventDefault();return true;}return false;}
   if(!['arrowleft','arrowright','arrowup','arrowdown'].includes(k)){if(['w','a','s','d','e',' '].includes(k)){e.preventDefault();return true;}return false;}e.preventDefault();
   look=orbit.turn(look,k==='arrowright'?12:k==='arrowleft'?-12:0,k==='arrowup'?12:k==='arrowdown'?-12:0);inhibit();sync();return true;}
 function dispose(){if(dead)return false;suspend();dead=true;for(const {o,old,hook} of hooks)if(o.onAfterRender===hook)o.onAfterRender=old;panel.remove();entry.remove();root.removeEventListener('blur',rootBlur);return true;}
 function rootBlur(e){if(panel.contains(e.relatedTarget)||panel.contains(d.activeElement))return;if(hold)release();inhibit();}
 root.addEventListener('blur',rootBlur);syncInput();renderRows();updateNav();
 return F({station,connected,mounted,healthy:linkOK,canRoute,plan,nearPeer,onTransfer,activate,updateNav,adjustLayout,suspend,park,resume,dispose,prepare,present,ordinaryDraw,
  key,pointerDown:down,pointerMove:move,pointerEnd:end,competing,blocksCanvas:()=>near||image,get near(){return near;},get image(){return image;},get receipt(){return detailMode==='overview'?b.receipt:null;},get detail(){return detailMode;},get detailReady(){return detailReceipt?.ready===true;},get setting(){return hold?.kind==='setting';},get rows(){return F(rows.slice());},get journalOpen(){return journalOpen;},get look(){return F({...look});}});
}
return F({install});
});
