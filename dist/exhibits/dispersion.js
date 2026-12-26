(() => {
'use strict';
const C=globalThis.DispersionCore,E=globalThis.DispersionEvidence,S=globalThis.DispersionStage,B=globalThis.BuoyancyOrbit;
const $=id=>document.getElementById(id),lab=$('lab'),viewport=$('stage'),canvas=$('world'),plan=$('plan'),ruler=$('screen-plot');
const keys=['i','a','b','d'],base={i:57,a:1.75,b:.012,d:0},start={azimuth:341,elevation:22,zoom:1},motion=matchMedia('(prefers-reduced-motion: reduce)');
const states={hit:'落在屏上','screen-edge':'接近屏边 · 未判落屏','off-screen':'已出射 · 落在屏外','screen-parallel':'已出射 · 平行于屏','screen-behind':'已出射 · 未向屏方向','tir':'第二面全反射',grazing:'第二面临界 · 沿界面','boundary-unresolved':'第二面临界附近 · 阈值内未分型'};
const destination=r=>r.apparatusStop?'未落屏 · 光止于屏框':states[r.status];
const coarse=['baseline','changed','zero-dispersion','angle','screen-shift'];
const num=(n,d=2)=>Number.isFinite(n)?(Math.abs(n)>0&&Math.abs(n)<.5*10**(-d)?(n<0?'−':'')+'<'+(10**(-d)).toFixed(d):n.toFixed(d)):'—';
const unit=(n,s,d=2)=>Number.isFinite(n)?num(n,d)+s:'—';
const gapUnit=n=>E?.formatSmallGap?.(n)??unit(n,' mm');
const text=(id,s)=>{let n=$(id);if(n.textContent!==s)n.textContent=s;};
const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
const clip=(n,lo,hi)=>Math.min(hi,Math.max(n,lo)),deg=x=>((Math.round(x)%360)+360)%360;
if(!C||!B){text('optical-evidence','实验没有完整加载，请刷新后重试。');return;}
let q=C.solve(base),scene=null,view='orbit',camera={...start},compare=false,mode='white',normals=false,dirty=false,angleFree=false,frame=0,ref=null;
let pointer=null,pulseOn=false,anim=0,pulseStamp=null,pulseCursor=0,optical=null,zeroScreen=null,pageAway=false;
try{scene=S?.create(canvas)??null;}catch(_){}
if(!scene)view='front';
function raw(k){return q.paramsExact?.[k]??String(q.params[k]);}
function setFields(){for(const k of keys)$('param-'+k).value=raw(k);}
function resetError(){for(const k of keys)$('param-'+k).removeAttribute('aria-invalid');$('form-status').dataset.error='false';}
function cell(tag,value){const o=document.createElement(tag);o.textContent=value;return o;}
function row(title,read,idR,idV){
  const tr=cell('tr',''),heading=cell('th',title);heading.scope='row';
  const red=cell('td',read(q.red)),violet=cell('td',read(q.violet));
  if(idR)red.id=idR;if(idV)violet.id=idV;
  tr.append(heading,red,violet);return tr;
}
function refSolve(){return compare?C.solve({i:'57',a:raw('a'),b:raw('b'),d:raw('d')}):null;}
function syncScreenComparison(){
 const id='screen-shift-compare',show=raw('d')!=='0';
 $(id).hidden=!show;
 if(!show){text(id,'');return;}
 if(!Number.isFinite(q.gap)){text(id,'仅移屏 · 当前红紫未同时落屏，不比间距');return;}
 // Same committed angle and material, exactly at zero displacement. Solve
 // this screen station only once while the teacher moves the real detector.
 const i=raw('i'),a=raw('a'),b=raw('b'),key=[i,a,b].join('|');
 if(zeroScreen?.key!==key){
  const origin=C.solve({i,a,b,d:'0'});
  zeroScreen={key,gap:origin.gap,gapResolution:origin.gapResolution};
 }
 const origin=zeroScreen;
 if(!Number.isFinite(origin?.gap)){text(id,'仅移屏 · 0 mm 屏位红紫未同时落屏');return;}
 if(q.gapResolution==='below-resolution'||origin.gapResolution==='below-resolution'){
  text(id,'仅移屏 · 红紫间距低于分辨率，不报差值');return;
 }
 if(q.gapResolution==='coincident'&&origin.gapResolution==='coincident'){
  text(id,'仅移屏 · 两个屏位的红紫光斑都重合');return;
 }
 const at=Math.abs(origin.gap),delta=Math.abs(q.gap)-at;
 const isMicro=at<.01||Math.abs(q.gap)<.01;
 const change=Math.abs(delta)<(isMicro ? .0001 : .01)?'间距变化 '+(isMicro?'<0.1 µm':'<0.01 mm'):
   '间距 '+(delta<0?'−':'+')+gapUnit(Math.abs(delta));
 text(id,'仅移屏 · 0 mm 屏位间距 '+gapUnit(at)+' · '+change);
}
function sync(){
 const phase=Number(q.params.i),input=$('angle'),classroom=!angleFree;
 input.min=classroom?'56':'30';input.max=classroom?'72':'78';input.step=classroom?'1':'0.1';input.value=String(phase);
 input.setAttribute('aria-valuetext',raw('i')+'°');
 text('angleval',(raw('i').length<=13?raw('i'):raw('i').slice(0,11)+'…')+'°');$('angleval').title=raw('i')+'°';text('angle-note',classroom?'课堂滑杆 56–72°，以第一面法线为准。':'滑杆供粗调，完整值见自由参数，以第一面法线为准。');
 const d=q.params.d,move=$('screen-shift'),distance=(d>0?'+':'')+raw('d')+' mm';
 move.value=String(d);move.setAttribute('aria-valuetext',distance);
 text('shiftval',raw('d').length<=9?distance:unit(d,' mm',2));$('shiftval').title=distance;
 syncScreenComparison();
 const a=q.gap??q.screenGapMM??null,b=q.angularGap??q.angularGapDeg??null;
 text('gapmm',q.gapResolution==='below-resolution'?'<0.01 mm':gapUnit(a));text('gapdeg',unit(b,'°'));
 const status=q.gapResolution==='unavailable'?'红：'+destination(q.red)+'；紫：'+destination(q.violet):
   q.gapResolution==='coincident'?'红、紫重合':q.gapResolution==='below-resolution'?'红、紫间距低于读数精度':'';
 $('screen-state').hidden=!status;text('screen-state',status);
 pressed('compare',compare);pressed('white',mode==='white');pressed('pair',mode==='pair');pressed('normals',normals);
 for(const id of coarse)$(id).disabled=dirty;
 ref=refSolve();
 const rd=fn=>r=>unit(fn(r),'°');
 $('ray-table').replaceChildren(row('材料折射率',r=>num(r.n,4)),row('第一面入射',()=>unit(phase,'°')),
  row('第一面折射',rd(r=>r.r1)),row('第二面入射',rd(r=>r.r2)),row('第二面出射',r=>r.e===90&&r.emergenceCos>0?'略小于 90°':unit(r.e,'°')),
  row('相对入射方向偏向',rd(r=>r.deviation),'dr','dv'),
  row('落点距屏零线',r=>unit(r.screenMM??r.mm,' mm')),row('去向',r=>destination(r)??'—'));
 E?.renderRuler?.(ruler,{solution:q,reference:ref});
 if(E?.render)E.render($('optical-evidence'),{solution:q,reference:ref,showTheory:$('theory-panel').open});
 else text('optical-evidence',a===null?'没有两种光均已落屏的证据。':q.gapResolution==='below-resolution'?'两点太近，当前精度下无法区分。':q.gapResolution==='coincident'?'两色落点重合。':'两种光均落在观测屏。');
}
function syncView(){
 viewport.dataset.view=view;
 for(const id of ['yaw','pitch','reset-view'])$(id).disabled=!scene||view!=='orbit';
 for(const id of ['orbit','front'])$(id).disabled=!scene;
 pressed('orbit',view==='orbit');pressed('front',view==='front');canvas.hidden=!scene;plan.toggleAttribute('hidden',!!scene);
 $('webgl-fallback').hidden=!!scene;
 text('grip-hint',scene?'拖灯调角 · 拖屏移位':'滑杆移屏');
 text('gesture',!scene?'使用移屏滑杆调整屏位置。':view==='front'?'抓灯筒绕棱镜入射点调角，或拖观测屏沿导轨移动。':'抓灯筒绕棱镜入射点调角，拖观测屏移位，拖空白处转视角。也可用下方滑杆。');
 text('camera-angle',!scene?'二维光路':view==='front'?'正视光路':deg(camera.azimuth)+'° · 竖转 '+deg(camera.elevation)+'°');
}
function go(patch,exact=false,inFrame=false){
 if(!inFrame&&pointer?.axis?.kind==='lamp')endPointer();
 const next=C.commit(q,patch);
 resetError();
 if(!next?.ok){
  $('form-status').dataset.error='true';text('form-status',next?.message??'数值超出可用范围；上一组仍有效。');
  if(keys.includes(next?.field)){const bad=$('param-'+next.field);bad.setAttribute('aria-invalid','true');bad.focus();}
  return false;
 }
 q=next.solution;dirty=false;
 const phase=Number(q.params.i);if(phase<56||phase>72||raw('i')!==String(Math.trunc(phase)))angleFree=true;
 setFields();text('form-status',exact?'已应用当前参数。':'');
 pause();pulseCursor=0;pulseOn=false;calcTimes(!inFrame);sync();if(!inFrame)queue();return true;
}
function leaveTravelFocus(){
 if(camera.travelFocus){const {travelFocus,...base}=camera;camera=base;}
}
function setView(value){endPointer();leaveTravelFocus();view=scene?value:'front';syncView();queue();}
function rotate(dx,dy){if(pointer?.axis)endPointer();if(dx||dy)leaveTravelFocus();camera=B.turn(camera,dx,dy);syncView();queue();}
function zoom(k){
 const f=camera.travelFocus;
 if(f){
  if(!Number.isFinite(k)||k<=0)return;
  const next=clip(f.scale/k,f.minScale,f.startScale);
  if(next>=f.startScale-1e-10)leaveTravelFocus();
  else camera={...camera,travelFocus:{...f,scale:next}};
 }else camera={...camera,zoom:clip(camera.zoom*k,.8,2.4)};
 queue();
}
function failStage(){try{scene?.destroy?.();}catch(_){}scene=null;setView('front');}
function queue(){if(!pageAway&&!document.hidden&&!frame)frame=requestAnimationFrame(paint);}
function paint(){
 frame=0;if(pageAway||document.hidden)return;
 if(pointer?.axis&&pointer.next!==undefined){
  const field=pointer.axis.kind==='lamp'?'i':'d',next=pointer.next;delete pointer.next;
  if(field==='i'?!validLamp(pointer):!validScreen(pointer))endPointer();
  else if(!dirty&&next!==raw(field))go({[field]:next},false,true);
 }
 const pulse=pulseOn?{red:phasePoint(optical?.red),violet:phasePoint(optical?.violet)}:null;
 if(scene)try{scene.render({solution:q,camera,view,mode,showNormals:normals,showReference:compare,reference:ref,pulse,holdFrame:!!pointer?.axis});return;}catch(_){failStage();}
 E?.renderDiagram?.(plan,{solution:q,reference:ref,showPaths:true,pairOnly:mode==='pair',showNormals:normals,pulse});
}
function traceTime(ray){
 let total=0,list=[];
 for(const s of C.physicalSegments(ray)){
  const x=s.to[0]-s.from[0],y=s.to[1]-s.from[1],n=(s.kind==='internal'||s.kind==='reflected')?ray.n:1;
  const dt=Math.hypot(x,y)*25*n/.299792458;
  if(dt>0){list.push({from:s.from,to:s.to,t0:total,dt});total+=dt;}
 }
 return {list,total,hit:!!ray?.screenHit,blocked:!!ray?.apparatusStop};
}
function calcTimes(repaint=true){const red=traceTime(q.red),violet=traceTime(q.violet);optical={red,violet,max:Math.max(red.total,violet.total)};drawTimer(repaint);}
function phasePoint(p){
 if(!p?.list.length)return null;
 const time=Math.min(p.total,pulseCursor*(optical.max||0));
 const s=p.list.find(s=>time<=s.t0+s.dt)??p.list.at(-1);
 const t=clip((time-s.t0)/s.dt,0,1);
 return [s.from[0]+t*(s.to[0]-s.from[0]),s.from[1]+t*(s.to[1]-s.from[1])];
}
function drawTimer(repaint=true){
 $('pulse-scrub').value=String(Math.round(pulseCursor*1000));
 text('pulse-now',unit((optical?.max??0)*pulseCursor,' ps',1));
 for(const name of ['red','violet'])text('pulse-'+name,optical?.[name].hit?unit(optical[name].total,' ps',1):optical?.[name].blocked?'未落屏（止于屏框）':'未落屏');
 if(repaint)queue();
}
function pause(){if(anim)cancelAnimationFrame(anim);anim=0;pulseStamp=null;text('pulse-play','开始慢放');pressed('pulse-play',false);}
function tick(now){
 if(pageAway||document.hidden){pause();return;}
 pulseStamp??=now-pulseCursor*2800;pulseCursor=clip((now-pulseStamp)/2800,0,1);
 // The displayed optical clock and its real ray markers are one rendered state.
 if(frame){cancelAnimationFrame(frame);frame=0;}
 drawTimer(false);paint();
 if(anim&&pulseCursor<1)anim=requestAnimationFrame(tick);else pause();
}
function runPulse(){
 if(pageAway||document.hidden)return;
 if(anim){pause();return;}pulseOn=true;
 if(motion.matches){pulseCursor=(pulseCursor>=1?0:Math.min(1,pulseCursor+.2));drawTimer();return;}
 if(pulseCursor>=1)pulseCursor=0;
 text('pulse-play','暂停慢放');pressed('pulse-play',true);anim=requestAnimationFrame(tick);
}
for(const k of keys)$('param-'+k).addEventListener('input',()=>{
 if(pointer?.axis?.kind==='lamp'){const typed=$('param-'+k).value;endPointer();$('param-'+k).value=typed;}
 dirty=true;endPointer();resetError();text('form-status','参数未应用，当前演示仍使用上一组。');for(const id of coarse)$(id).disabled=true;});
$('custom').addEventListener('submit',e=>{e.preventDefault();go(Object.fromEntries(keys.map(k=>[k,$('param-'+k).value])),true);});
$('zero-dispersion').onclick=()=>go({b:'0'},true);
$('angle').oninput=e=>go({i:e.target.value});
$('angle').addEventListener('keydown',e=>{
 // Free parameters can be more precise than the native 0.1° thumb.
 // The first Arrow must reach the adjacent grid mark from the applied
 // exact incidence, not skip it after the browser rounded the thumb.
 if(dirty||!angleFree||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
 const up=e.key==='ArrowRight'||e.key==='ArrowUp';
 if(!up&&e.key!=='ArrowLeft'&&e.key!=='ArrowDown')return;
 const [whole,fraction='']=raw('i').split('.');
 if(fraction.length<=1)return; // canonical decimal; already on the grid
 const lower=Number(whole)*10+Number(fraction[0]);
 e.preventDefault();go({i:String((lower+(up?1:0))/10)});
});
$('screen-shift').oninput=e=>{if(!dirty){const d=e.target.value;endPointer();go({d});}};
$('baseline').onclick=()=>go({i:'57'});$('changed').onclick=()=>go({i:'65'});
$('compare').onclick=()=>{compare=!compare;sync();queue();};
$('white').onclick=()=>{mode='white';sync();queue();};$('pair').onclick=()=>{mode='pair';sync();queue();};
$('normals').onclick=()=>{normals=!normals;sync();queue();};
$('orbit').onclick=()=>setView('orbit');$('front').onclick=()=>setView('front');
$('reset-view').onclick=()=>{camera={...start};setView('orbit');};
$('yaw').onclick=()=>rotate(15,0);$('pitch').onclick=()=>rotate(0,15);
$('reset').onclick=()=>{endPointer();mode='white';compare=false;normals=false;angleFree=false;camera={...start};
 text('feedback','');text('worked','');go(base);setView('orbit');};
$('theory-panel').addEventListener('toggle',()=>{if(E?.render)E.render($('optical-evidence'),{solution:q,reference:ref,showTheory:$('theory-panel').open});});
$('red').onclick=()=>text('feedback','再核对偏向角：以同一条入射方向为基准。');
$('violet').onclick=()=>text('feedback','原教学玻璃的紫光偏向角更大。可切回原课堂起点，用逐面读数判断。');
for(const id of ['spread-wider','spread-narrower'])$(id).onclick=()=>{
 const p=C.solve(base),r=C.solve({...base,i:65});
 text('worked',(id==='spread-narrower'?'对。':'再比较同一把尺。')+'原教学条件：'+unit(p.gap,' mm')+' → '+unit(r.gap,' mm')+'。用课堂起点和叠加参考核对。');
};
$('pulse-play').onclick=runPulse;$('pulse-stop').onclick=()=>{pause();pulseOn=false;pulseCursor=0;drawTimer();};
$('pulse-scrub').oninput=e=>{pause();pulseOn=true;pulseCursor=Number(e.target.value)/1000;drawTimer();};
// History retention may suspend the visible frame callbacks before there is
// a visibility notification. Keep the last depicted optical clock and end
// the old apparatus grip exactly as when hiding; never spend page-away time.
function parkObservation(){
 if(pointer)endPointer();
 pause();if(frame){cancelAnimationFrame(frame);frame=0;}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)parkObservation();else queue();});
window.addEventListener('pagehide',()=>{pageAway=true;parkObservation();});
window.addEventListener('pageshow',()=>{pageAway=false;queue();});
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){text('gesture','此浏览器不支持页内全屏，实验可继续使用。');}};
$('exit-full').onclick=()=>document.exitFullscreen?.();
document.addEventListener('fullscreenchange',()=>{if(pointer?.axis?.kind==='screen')endPointer();const entering=!!document.fullscreenElement;$('exit-full').hidden=!entering;if(!entering)$('full').focus();queue();});
viewport.addEventListener('pointerdown',e=>{
 if(pointer?.axis&&pointer.id!==e.pointerId&&e.pointerType==='touch'){endPointer();return;}
 if(pageAway||document.hidden||!scene||pointer||e.button!==0)return;
 let axis=null;
 if(!frame&&!document.hidden&&e.isPrimary!==false){
  const hit=scene.pickScreen?.(e.clientX,e.clientY);
  if(hit?.kind==='screen'&&hit.sample===q)axis=hit;
 }
 if(!axis&&!frame&&!document.hidden&&e.isPrimary!==false){
  const hit=scene.pickLamp?.(e.clientX,e.clientY);
  if(hit?.kind==='lamp'&&hit.sample===q)axis=hit;
 }
 if((axis&&dirty)||(!axis&&view!=='orbit'))return;
 const lamp=axis?.kind==='lamp',screen=axis?.kind==='screen';
 if(screen&&(!Number.isFinite(e.pointerId)||!cleanPrimaryContact(e)))return;
 if(lamp&&(!Number.isFinite(e.pointerId)||![e.clientX,e.clientY].every(Number.isFinite)||!cleanPrimaryContact(e)))return;
 pointer={id:e.pointerId,x:e.clientX,y:e.clientY,axis,origin:raw(lamp?'i':'d'),free:angleFree,
   ...(axis?{type:e.pointerType,at:e.timeStamp}:{})};
 if(axis)viewport.dataset.grip=lamp?'lamp':'screen';
 viewport.focus({preventScroll:true});try{viewport.setPointerCapture(e.pointerId);}catch(_){if(axis){endPointer();return;}}
 if((lamp&&viewport.hasPointerCapture||screen)&&!viewport.hasPointerCapture?.(e.pointerId)){endPointer();return;}
 viewport.classList.add('dragging');e.preventDefault();
});
// The solver returns a canonical signed decimal (up to 60 places). Keep
// that fractional calibration even when a position cannot fit in Float64.
function shiftScreenMM(origin,steps){return offsetSetting(origin,steps,C.limits.d);}
function offsetSetting(origin,steps,[lo,hi]){
 const [whole,fraction='']=origin.split('.'),places=fraction.length,unit=10n**BigInt(places);
 const value=BigInt(whole+fraction)+BigInt(steps)*unit;
 if(value<=BigInt(lo)*unit)return String(lo);
 if(value>=BigInt(hi)*unit)return String(hi);
 if(!places)return String(value);
 const mag=(value<0n?-value:value).toString().padStart(places+1,'0');
 return (value<0n?'-':'')+mag.slice(0,-places)+'.'+mag.slice(-places);
}
function validLamp(p){
 const a=p.axis,b=canvas.getBoundingClientRect();
 return !!scene&&!dirty&&!pageAway&&!document.hidden&&!canvas.hidden&&scene.screenGripReady?.()!==false&&
   (!viewport.hasPointerCapture||viewport.hasPointerCapture(p.id))&&
   canvas.clientWidth===a.layoutW&&canvas.clientHeight===a.layoutH&&
   Math.abs(b.left-a.left)<1&&Math.abs(b.top-a.top)<1&&Math.abs(b.width-a.width)<1&&Math.abs(b.height-a.height)<1;
}
// A screen grip is valid only while its captured, last-painted coordinate
// system still belongs to the current visible classroom. Keep already
// presented rail settings when release or layout invalidates the gesture.
function validScreen(p){
 const a=p.axis,b=canvas.getBoundingClientRect();
 return !!scene&&!dirty&&!pageAway&&!document.hidden&&!canvas.hidden&&scene.screenGripReady?.()!==false&&
   (!viewport.hasPointerCapture||viewport.hasPointerCapture(p.id))&&
   canvas.clientWidth===a.layoutW&&canvas.clientHeight===a.layoutH&&
   Math.abs(b.left-a.left)<1&&Math.abs(b.top-a.top)<1&&Math.abs(b.width-a.width)<1&&Math.abs(b.height-a.height)<1;
}
// A stale or foreign notification cannot replace a still-current
// captured screen hand. The real loss of capture is handled separately.
function staleScreen(p,e){
 return e.isPrimary===false||p.type&&e.pointerType&&p.type!==e.pointerType||
   Number.isFinite(p.at)&&Number.isFinite(e.timeStamp)&&e.timeStamp<p.at;
}
// Both instrument grips are direct primary-contact actions. A secondary mouse
// button or pen barrel can be pressed and released inside a single packet.
function cleanPrimaryContact(e,screen=false){
 // A delivered secondary-release transition can already have buttons===1.
 return (!Number.isFinite(e.buttons)||e.buttons===1)&&(!screen||!Number.isFinite(e.button)||e.button<=0);
}
function packetChords(p,e,keepWithinDelivery=false){
 const steps=e.getCoalescedEvents?.()??[];
 return steps.some(s=>s.pointerId===p.id&&!staleScreen(p,s)&&
   (!keepWithinDelivery||!Number.isFinite(s.timeStamp)||!Number.isFinite(e.timeStamp)||s.timeStamp<=e.timeStamp)&&
   !cleanPrimaryContact(s,keepWithinDelivery));
}
function displacement(e,p){
 if(p.axis.kind==='lamp'){
  if(!validLamp(p))return undefined;
  const a=p.axis,dx=e.clientX-p.x,dy=e.clientY-p.y,rx=a.rx+a.xx*dx+a.xy*dy,ry=a.ry+a.yx*dx+a.yy*dy;
  // At the entry itself a pointer has no aiming direction. The two-argument
  // angle preserves sign in rear views and for unequal CSS x/y scale.
  if(!Number.isFinite(rx+ry)||Math.hypot(rx,ry)<.24*Math.hypot(a.rx,a.ry))return undefined;
  const arc=Math.atan2(a.rx*ry-a.ry*rx,a.rx*rx+a.ry*ry)*180/Math.PI;
  return offsetSetting(p.origin,Math.sign(arc)*Math.round(Math.abs(arc)),C.limits.i);
 }
 if(!validScreen(p))return undefined;
 const dx=(e.clientX-p.x)*p.axis.x+(e.clientY-p.y)*p.axis.y;
 if(!Number.isFinite(dx))return undefined;
 // Count coarse ticks from this gesture's exact starting setting, in both
 // directions; never round the detector's absolute position onto a new grid.
 const steps=Math.sign(dx)*Math.round(Math.min(Math.abs(dx),C.limits.d[1]-C.limits.d[0]));
 return shiftScreenMM(p.origin,steps);
}
viewport.addEventListener('pointermove',e=>{
 if(pointer?.id!==e.pointerId)return;
 if(pointer.axis){
  const screen=pointer.axis.kind==='screen';
  if(staleScreen(pointer,e))return;
  if(!cleanPrimaryContact(e,screen)||packetChords(pointer,e,screen)){endPointer();return;}
  if(!(screen?validScreen(pointer):validLamp(pointer))){endPointer();return;}
  if(![e.clientX,e.clientY].every(Number.isFinite))return;
  if(Number.isFinite(e.timeStamp))pointer.at=e.timeStamp;
  pointer.next=displacement(e,pointer);queue();
 }
 else{rotate((e.clientX-pointer.x)*.55,(pointer.y-e.clientY)*.42);pointer.x=e.clientX;pointer.y=e.clientY;}
 e.preventDefault();
});
function endPointer(e){
 if(e&&pointer?.id!==e.pointerId)return;
 const prev=pointer;
 // A delayed loss notification must not cancel a still-captured new
 // instrument grab. Sample an actual pointerup before releasing its lease.
 if(prev?.axis&&e?.type==='lostpointercapture'&&viewport.hasPointerCapture?.(prev.id))return;
 if(prev?.axis&&e&&e.type!=='lostpointercapture'){
  if(staleScreen(prev,e))return;
  // A second button release while the primary is still held is not the
  // terminal event of the screen's own gesture.
  if(prev.axis.kind==='screen'&&e.type==='pointerup'&&e.button!==0&&e.button!=null)return;
 }
 const terminal=e?.type==='pointerup'&&(e.button===0||e.button==null),
  cleanTerminal=prev?.axis&&terminal&&(!Number.isFinite(e.buttons)||e.buttons===0)&&!packetChords(prev,e,prev.axis.kind==='screen'),
  lampTerminal=prev?.axis?.kind==='lamp'&&cleanTerminal,
  screenCommit=prev?.axis?.kind==='screen'&&cleanTerminal?displacement(e,prev):undefined,
  lampCommit=lampTerminal?displacement(e,prev):undefined;
 pointer=null;delete viewport.dataset.grip;viewport.classList.remove('dragging');
 if(prev?.id!==undefined&&viewport.hasPointerCapture?.(prev.id)){try{viewport.releasePointerCapture(prev.id);}catch(_){}}
 if(prev?.axis){
  if(prev.axis.kind==='lamp'){
   if(lampCommit===undefined&&!dirty)angleFree=prev.free;
   const next=lampCommit??prev.origin;if(!dirty&&next!==raw('i'))go({i:next});
  }else if(screenCommit!==undefined&&!dirty&&screenCommit!==raw('d')){
   go({d:screenCommit});
  }
  queue(); // release the frozen framing; do not reuse old geometry after cancel
 }
}
for(const evt of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(evt,endPointer);
window.addEventListener('blur',()=>endPointer());
viewport.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&pointer?.axis){endPointer();e.preventDefault();return;}
 if(!scene||view!=='orbit'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Escape'&&camera.travelFocus){endPointer();leaveTravelFocus();queue();e.preventDefault();return;}
 if(pointer?.axis)endPointer();
 const step={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]}[e.key];
 if(step)rotate(...step);else if(e.key==='+'||e.key==='=')zoom(1.17);else if(e.key==='-')zoom(1/1.17);else if(e.key==='Home'){camera={...start};syncView();queue();}else return;
 e.preventDefault();
});
viewport.addEventListener('wheel',e=>{
 if(!scene||view!=='orbit'||document.activeElement!==viewport||e.ctrlKey||pointer?.axis)return;
 const k=Math.exp(-clip(e.deltaY,-180,180)*.002);
 if(k>1&&!camera.travelFocus&&!pageAway&&!document.hidden&&!frame&&!pointer&&!dirty){
  const focus=scene.travelRulerFocusAt?.(q,e.clientX,e.clientY);
  if(focus)camera={...camera,travelFocus:focus};
 }
 zoom(k);e.preventDefault();
},{passive:false});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failStage();});
new ResizeObserver(()=>{if(pointer?.axis)endPointer();leaveTravelFocus();queue();}).observe(viewport);
setFields();calcTimes();sync();syncView();queue();
})();
