(() => {
'use strict';
const $=id=>document.getElementById('pol-'+id);
const C=globalThis.MoleculePolarityCore,O=globalThis.BuoyancyOrbit,E=globalThis.PolarityEvidence??globalThis.MoleculePolarityEvidence;
const modes=['water','co2','hypothetical'],keys=['angle','aStrength','bStrength'];
const labels={water:'水 H₂O',co2:'二氧化碳 CO₂',hypothetical:'假想两键'};
const hints={water:'氧在中间，两条 O—H 键相同。试着绕到背面，夹角不会变。',co2:'碳在中间，两条 C=O 双键相同。把直线结构和水对照。',hypothetical:'假想构型不代表真实分子。拖 A/B 端原子改夹角，拖空白处环视，侧面可切正视。手填后点应用。两键等长，箭长不代表键长。'};
const defaultHyp=C.hypotheticalDefaults??{mode:'hypothetical',angle:120,aStrength:1,bStrength:1};
const takeHyp=v=>Object.fromEntries(keys.map(k=>[k,String(v[k])]));
const fresh=()=>({azimuth:332,elevation:22,zoom:1});
const view=$('view'), canvas=$('canvas'), radios=[...document.querySelectorAll('input[name="pol-guess"]')];
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:5,useGrouping:false});
const pointers=new Map();let grip=null,fromGrip=false;
function releaseGrip(drop=true,keepCapture=false){
 const p=grip;if(!p)return;grip=null;p.plan.end(drop);
 try{if(!keepCapture&&view.hasPointerCapture(p.id))view.releasePointerCapture(p.id);}catch{}
 // The angle grip used an immutable picking camera. Refit only after
 // releasing it so both endpoints are visible in the committed observation.
 if(continuous)heldProofPending=true;
 queue();
}
let mode='water',hyp=takeHyp(defaultHyp),live=C.solve({mode:'water'}),camera=fresh(),orbit=true,stage=null,dirty=false,checking=false,guess='',raf=0,inFull=false,continuous=false,heldProofPending=false;
const write=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
const set=(id,k,v)=>$(id).setAttribute(k,String(v));
const shown=()=>checking&&!dirty&&!!guess;
const demoHeld=()=>continuous&&mode==='hypothetical'&&!!grip;
const demonstration=()=>continuous&&mode==='hypothetical'&&!dirty&&!guess&&!grip&&$('proof-toggle').checked&&$('theory').checked;
const displayed=()=>!demoHeld()&&(shown()||demonstration());
const angleText=()=>{const a=fmt.format(live.params.angle);return a==='180'&&!live.geometry.straight?'略小于 180':a;};
const fill=()=>{for(const k of keys)$(k).value=hyp[k];};
const bothZero=()=>live.bonds.every(b=>b.polarity.magnitude===0);
function statusFor(){
 if(!shown())return '';
 const r=live.resultant,wasCorrect=(guess==='cancel')===r.isZero;
 return (wasCorrect?'与你的预测一致。':'这次和预测不同。')+(bothZero()?'A、B 均为零，合成为零。':r.isZero?'两条等大反向的箭恰好抵消。':'合成不为零。');
}
function flat(){
 const svg=$('flat'),ns='http://www.w3.org/2000/svg';svg.replaceChildren();
 const add=(tag,attrs={},label)=>{const a=document.createElementNS(ns,tag);for(const[k,v] of Object.entries(attrs))a.setAttribute(k,String(v));if(label!==undefined)a.textContent=label;svg.append(a);return a;};
 const pts=Object.fromEntries(Object.entries(live.atoms).map(([id,a])=>[id,a.position]));
 const span=Math.max(1,...Object.values(pts).flat().map(Math.abs));
 // Match the actual Three front pose: rotate the Core plane by −90°.
 // This remaps positions and rays, not Core's fixed decomposition axes.
 const to=v=>[340+(v[1]??0)*138/span,220+(v[0]??0)*138/span];
 const cssPerUnit=Math.min((view.clientWidth||680)/680,(view.clientHeight||440)/440);
 const styles={H:['#e9f3ef','#346a77'],O:['#db6265','#fff'],C:['#395260','#fff']};
 add('rect',{x:0,y:0,width:680,height:440,fill:'#f0f8fa'});
 add('text',{x:22,y:423,fill:'#526f7a','font-size':20},'分子平面正投影');
 for(const b of live.bonds){
  const [ax,ay]=to(pts[b.from]),[bx,by]=to(pts[b.to]),l=Math.hypot(bx-ax,by-ay);
  const xx=-(by-ay)/l, yy=(bx-ax)/l;
  for(const d of b.order===2?[-5.7,5.7]:[0])add('line',{x1:ax+xx*d,x2:bx+xx*d,y1:ay+yy*d,y2:by+yy*d,stroke:'#87a4af','stroke-width':b.order===2?6:10,'stroke-linecap':'round'});
 }
 const sites=Object.values(live.atoms).map(a=>{
   const [x,y]=to(a.position),[fill,ink]=styles[a.symbol]??['#b9dfd6','#185a67'];
   add('circle',{cx:x,cy:y,r:a.id==='center'?38:29,fill,stroke:'#587683','stroke-width':a.id==='center'?1.4:1});
   // The resultant originates at this disc. Leave its central line
   // clear without changing atom position or jumping when the answer opens.
   const baseline=a.id==='center'?(mode==='water'?24:-11):7;
   return {name:a.symbol,x,y:y+baseline,ink};
 });
 const glyphScale=.23;
 function arrow(origin,vector,color,dash){
   // Keep every allowed vector inside the rotated viewBox using one glyph scale.
   const [ax,ay]=to(origin),[bx,by]=to(origin.map((n,i)=>n+(vector[i]??0)*glyphScale));
   const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy);
   if(l*cssPerUnit<2)return; // Preserve a tiny nonzero in the evidence, not a false drawable arrow.
   const ux=dx/l,uy=dy/l,m=Math.min(15,l*.55);
   // Make a resolved short head wider than its own stem without moving
   // the tip or showing a glyph below the same two-pixel length threshold.
   const w=Math.max(m*.48,Math.min(l*.58,.9/cssPerUnit));
   add('line',{x1:ax,y1:ay,x2:bx,y2:by,stroke:color,'stroke-width':Math.min(4,w*.76),'stroke-dasharray':dash??'none'});
   add('path',{d:'M '+bx+' '+by+' L '+(bx-ux*m+uy*w)+' '+(by-uy*m-ux*w)+' L '+(bx-ux*m-uy*w)+' '+(by-uy*m+ux*w)+' Z',fill:color});
 }
 if($('bonds').checked)for(const b of live.bonds){
  const p=b.polarity;
  if(p.draw){
   // Use the centre of the actual bond, as in the solid model. This is
   // only a translation of the glyph: length and chemical sign stay true.
   const a=pts[b.from],z=pts[b.to],tail=a.map((n,i)=>(n+z[i]-p.vector[i]*glyphScale)*.5);
   arrow(tail,p.vector,'#286e92','7 3');
  }
 }
 if(displayed()&&!live.resultant.isZero)arrow([0,0,0],live.resultant.vector,'#b45130');
 // Keep atom identities above the annotations, not under a direction arrow.
 for(const {x,y,ink,name} of sites)add('text',{x,y,fill:ink,'text-anchor':'middle','font-weight':750,'font-size':26},name);
 set('flat','aria-label',labels[mode]+'的平面正投影，夹角 '+angleText()+' 度'+(displayed()?'，'+(bothZero()?'A、B 均为零，合成为零':live.resultant.isZero?'严格抵消':'没有抵消'):''));
}
function lose(){releaseGrip();try{stage?.destroy();}catch{}stage=null;pointers.clear();}
function openStage(){
 try{
  const next=O&&globalThis.MoleculePolarityStage?.create(canvas);
  stage=typeof next?.render==='function'?next:null;
 }catch{stage=null;}
}
function draw(){
 raf=0;let did=false;
 if(stage){
  try{did=stage.render({solution:live,camera:orbit?camera:{azimuth:0,elevation:0,zoom:1},view:orbit?'orbit':'front',showBonds:$('bonds').checked,showResult:displayed(),showAngle:true})!==false;}
  catch{lose();}
 }
 canvas.hidden=!did;
 // SVGElement.hidden is not the HTML reflected property.
 $('flat').toggleAttribute('hidden',did);
 if(!did)flat();
 view.tabIndex=did&&orbit?0:-1;view.dataset.orbit=String(did&&orbit);
 // A hypothetical terminal can also be dragged in the front view. Reserve
 // horizontal direct manipulation there while allowing native vertical
 // scrolling and pinch zoom. This is only gesture routing; the existing
 // first-ray hit and actual presentation checks still own the operation.
 view.dataset.angleEdit=String(did&&!orbit&&mode==='hypothetical'&&!dirty);
 set('view','aria-label',did&&orbit?'拖动或用方向键环视，按加减键缩放':did?'分子沿平面的正视图':'平面降级，不支持 3D 环视');
 for(const id of ['orbit','front','reset-view'])$(id).disabled=!did;
 set('orbit','aria-pressed',did&&orbit);set('front','aria-pressed',did&&!orbit);
 const a=O?.angles(camera)??camera;
 write('view-state',demoHeld()?'松开原子看合成':!did?'平面显示 · 无 3D':orbit?'横向 '+Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°':'分子平面正视');
 if(heldProofPending){heldProofPending=false;syncProof();}
}
function queue(){if(!raf)raf=requestAnimationFrame(draw);}
function showCurrent(){
 if(raf){cancelAnimationFrame(raf);raf=0;}
 draw();
}
// Use the two end centres, not their projected separation or the arrow lengths.
// Only the fixed reference specimens carry a length in angstroms.
function syncGeometry(){
 const free=mode==='hypothetical',sweep=$('sweep'),L=live.geometry.bondLengthAngstrom;
 const a=live.atoms.a.position,b=live.atoms.b.position;
 const separation=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 $('sweep-wrap').hidden=!free;
 sweep.disabled=!free||dirty;
 if(free){
  // An exact typed angle can lie between quick steps. Reserve the end
  // stops for genuine endpoints so Home/End still commits a boundary.
  const v=live.params.angle;
  sweep.value=String(live.geometry.straight?180:C.isAtMinimumAngle(live.params)?30:Math.max(30.5,Math.min(179.5,v)));
  set('sweep','aria-valuetext',hyp.angle+'°，快调步长 0.5°');
  // Near a straight line a 3-decimal display would otherwise falsely imply 2.
  const d=separation.toFixed(separation>=1.9995?5:3);
  const reading=live.geometry.straight?'2':d==='2.00000'?'略小于 2':'≈ '+d;
  write('distance','AB 间距 '+reading+' 倍键长');
 }else{
  const names=mode==='water'?['O—H','两氢']:['C=O','两氧'];
  write('distance',names[0]+' '+L.toFixed(3)+' Å · '+names[1]+'间距 ≈ '+(separation*L).toFixed(3)+' Å');
 }
}
function syncProof(){
 write('notice',demoHeld()?'松开原子看合成。':shown()?statusFor():dirty?'先应用新的假想参数。':demonstration()?'连续演示，未核对本次预测。':guess?'已选预测，点核对看两条箭的合成。':'先选一个预测。');
 if(E?.render)E.render($('evidence'),{result:live,prediction:guess,checked:shown()&&!demoHeld(),demonstration:demonstration(),showTheory:$('theory').checked,showBonds:$('bonds').checked,frame:'molecule-front'});
}
function refresh(){
 if(!fromGrip)releaseGrip();syncGeometry();
 for(const m of modes)set(m,'aria-pressed',m===mode);
 for(const e of radios){e.checked=e.value===guess;e.disabled=dirty;}
 $('form').hidden=mode!=='hypothetical';$('apply').disabled=!dirty;$('check').disabled=dirty||!guess;$('theory-label').hidden=!shown()&&!continuous;
 write('theory-text',mode==='hypothetical'?'连续演示合成':'看合成方法');
 write('mode-note',hints[mode]);
 write('structure',labels[mode]+' · '+angleText()+'°');
 if(!heldProofPending)syncProof();
 // The written result and the molecule belong to the same presentation.
 // Leave camera-only moves coalesced, but consume a pending draw here
 // rather than showing an old bond or result beside newly committed data.
 showCurrent();
}
function clearTake(keepDemo=false){
 guess='';checking=false;
 if(!keepDemo||!continuous){continuous=false;$('theory').checked=false;}
}
function swap(m){
 if(m===mode)return;
 mode=m;dirty=false;clearTake();write('input-note','');
 live=C.solve(m==='hypothetical'?{mode:m,...hyp}:{mode:m});
 if(m==='hypothetical')fill();
 refresh();
}
fill();
for(const m of modes)$(m).addEventListener('click',()=>swap(m));
for(const k of keys)$(k).addEventListener('input',()=>{
 if(mode!=='hypothetical')return;
 dirty=keys.some(key=>$(key).value!==hyp[key]);clearTake(true);
 write('input-note',dirty?'尚未应用，模型还在显示上一组条件。':'');refresh();
});
// A live change never accepts, rounds or discards a pending typed draft.
function applyAngle(angle,physical=false){
 if(mode!=='hypothetical'||dirty){syncGeometry();return;}
 if(angle===hyp.angle)return;
 const next=C.solve({mode,...hyp,angle});
 if(!next.ok){syncGeometry();return;}
 hyp={...hyp,angle};live=next;$('angle').value=angle;
 clearTake(true);write('input-note','');fromGrip=physical;try{refresh();}finally{fromGrip=false;}
}
$('sweep').addEventListener('input',()=>applyAngle($('sweep').value));
$('form').addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='hypothetical'||!dirty)return;
 const input=Object.fromEntries(keys.map(k=>[k,$(k).value])),sol=C.solve({mode,...input});
 if(!sol.ok){write('input-note',sol.message??'这组参数没有应用。');const id=sol.field;if(keys.includes(id))$(id).focus();return;}
 hyp=input;dirty=false;live=sol;clearTake(true);write('input-note','新条件已应用。');refresh();
});
$('reset-params').addEventListener('click',()=>{
 if(mode!=='hypothetical')return;
 hyp=takeHyp(defaultHyp);fill();live=C.solve({mode,...hyp});dirty=false;clearTake();write('input-note','已恢复假想默认参数。');refresh();
});
for(const e of radios)e.addEventListener('change',()=>{if(!dirty&&e.checked){guess=e.value;checking=false;continuous=false;$('theory').checked=false;refresh();}});
$('check').addEventListener('click',()=>{if(guess&&!dirty){checking=true;refresh();}});
$('bonds').addEventListener('change',refresh);
$('theory').addEventListener('change',()=>{
 if(mode==='hypothetical'){
  continuous=$('theory').checked&&$('proof-toggle').checked&&(shown()||continuous);
  if(!continuous)$('theory').checked=false;
 }
 refresh();
});
$('proof-toggle').addEventListener('change',()=>{
 if(mode==='hypothetical'&&continuous&&!$('proof-toggle').checked){continuous=false;$('theory').checked=false;refresh();}
});
const turn=(dx,dy)=>{camera=O.turn(camera,dx,dy);queue();};
const scale=z=>{camera={...camera,zoom:Math.min(2.1,Math.max(.76,camera.zoom*z))};queue();};
const spread=()=>{const a=[...pointers.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;};
const gripModified=e=>e.ctrlKey||e.altKey||e.metaKey;
const physicalButton=e=>e.pointerType==='mouse'||e.pointerType==='pen';
view.addEventListener('pointerdown',e=>{
 if(!stage||document.hidden||(e.pointerType==='mouse'&&e.button!==0)||pointers.size>=2)return;
 if(grip){const p=grip;if(p.id===e.pointerId)return;releaseGrip(true,orbit);if(!orbit)return;pointers.set(p.id,{x:p.x,y:p.y});}
 if(!raf&&!pointers.size&&e.isPrimary!==false&&!gripModified(e)&&mode==='hypothetical'&&!dirty&&
   (!physicalButton(e)||e.button===0&&(!Number.isInteger(e.buttons)||e.buttons===1))){
  const plan=stage.pickAngle?.(live,e.clientX,e.clientY);if(plan){
   try{view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);}catch{plan.end(true);return;}
   grip={id:e.pointerId,kind:e.pointerType,plan,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,startAngle:hyp.angle};
   if(continuous){heldProofPending=true;showCurrent();}
   e.preventDefault();return;
  }}
 if(!orbit)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);}catch{}e.preventDefault();});
function moveGrip(e,finish=false){if(!grip||grip.id!==e.pointerId)return false;
 if(grip.kind!==e.pointerType||e.isPrimary===false||!view.hasPointerCapture(grip.id)||gripModified(e)||
   (physicalButton(e)&&((Number.isInteger(e.buttons)&&e.buttons!==(finish?0:1))||(finish?e.button!==0:e.button>0)))){
   releaseGrip();return true;
 }
 grip.x=e.clientX;grip.y=e.clientY;
 const v=grip.plan.move(grip.x,grip.y);
 // The same actual pickup point restores the exact accepted decimal, not
 // the nearest half-degree stop. A different point keeps the coarse step.
 if(v!==null)applyAngle(grip.x===grip.startX&&grip.y===grip.startY?grip.startAngle:String(v),true);return true;}
view.addEventListener('pointermove',e=>{if(moveGrip(e)){e.preventDefault();return;}const p=pointers.get(e.pointerId);if(!p)return;const d=spread();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){if(d>5)scale(spread()/d);}else turn((p.x-e.clientX)*.52,(p.y-e.clientY)*.45);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,e=>{
 if(grip?.id===e.pointerId){if(event==='pointerup')moveGrip(e,true);releaseGrip(event!=='pointerup');}pointers.delete(e.pointerId);
});
const stopPointers=()=>{releaseGrip();pointers.clear();};
view.addEventListener('blur',stopPointers);window.addEventListener?.('blur',stopPointers);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPointers();});
view.addEventListener('wheel',e=>{if(orbit&&stage&&document.activeElement===view&&!e.ctrlKey&&!e.metaKey&&!pointers.size&&!grip){e.preventDefault();scale(Math.exp(-Math.max(-140,Math.min(140,e.deltaY))*.0018));}},{passive:false});
view.addEventListener('keydown',e=>{
 if(grip){if(e.key==='Escape'){releaseGrip();e.preventDefault();}return;}
 if(!stage||!orbit||e.altKey||e.ctrlKey||e.metaKey)return;const n=e.shiftKey?30:15;
 if(e.key==='ArrowLeft')turn(n,0);else if(e.key==='ArrowRight')turn(-n,0);else if(e.key==='ArrowUp')turn(0,n);else if(e.key==='ArrowDown')turn(0,-n);
 else if(e.key==='+'||e.key==='=')scale(1.12);else if(e.key==='-')scale(1/1.12);else if(e.key==='Home'){camera=fresh();queue();}else return;e.preventDefault();
});
$('orbit').addEventListener('click',()=>{releaseGrip();orbit=true;queue();});$('front').addEventListener('click',()=>{releaseGrip();orbit=false;pointers.clear();queue();});$('reset-view').addEventListener('click',()=>{releaseGrip();orbit=true;camera=fresh();queue();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lose();showCurrent();});
canvas.addEventListener('webglcontextrestored',()=>{
 if(stage)return;
 openStage();showCurrent();
});
$('full').addEventListener('click',async()=>{write('full-note','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch{write('full-note','浏览器不允许全屏，仍可直接投屏或放大。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{const now=document.fullscreenElement===$('lab');$('exit-full').hidden=!now;if(now){inFull=true;$('exit-full').focus();}else if(inFull){inFull=false;$('full').focus();}queue();});
openStage();
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{stopPointers();queue();}).observe(view);else window.addEventListener('resize',()=>{stopPointers();queue();});
refresh();
})();
