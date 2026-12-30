(() => {
'use strict';
const $=id=>document.getElementById('cube-'+id);
const C=globalThis.CubeNetCore,O=globalThis.BuoyancyOrbit,E=globalThis.CubeNetEvidence;
const view=$('view'), canvas=$('canvas'), grid=$('grid');
const ids='ABCDEF'.split(''), colors=['#f1eadc','#dceddd','#f6e2ce','#dcebed','#ebdfeb','#e4e9f7'];
const example=(positions)=>positions.map(([x,y],i)=>({id:ids[i],x,y}));
const presets={cross:example([[0,0],[0,-1],[-1,0],[1,0],[0,1],[0,2]]),rectangle:example([[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]]),strip:example([[-3,0],[-2,0],[-1,0],[0,0],[1,0],[2,0]]),empty:[]};
const copy=xs=>xs.map(f=>({...f}));
const layoutSignature=xs=>copy(xs).sort((a,b)=>a.id.localeCompare(b.id)).map(f=>f.id+':'+f.x+','+f.y).join(';');
const home=()=>({azimuth:331,elevation:23,zoom:1});
let faces=copy(presets.cross),angle=0,edgeLength=4,camera=home(),mode='orbit',edit='make',move=null,selected=[],history=[],undos=[],prediction=null,revealed=false,invalidLayoutCheck=false,screenFrame=0,animation=0,stage=null;
let analysis,finalPose,paintedGeometry=null,retryUsed=false,currentEvidence=null,dragTile=null,suppressTileClick=false,enteredFullscreen=false;
const cells=new Map(),pointers=new Map(),savedLayoutNumbers=new Map();
let restoreBindings=new Map();
const write=(id,t)=>{const n=$(id);if(n.textContent!==t)n.textContent=t;};
const setAttr=(id,k,x)=>$(id).setAttribute(k,String(x));
const check=()=>{analysis=C.analyze(faces);finalPose=C.pose(faces,90);};
const worthFolding=()=>finalPose?.foldable===true;
const note=t=>write('status',t);
const foldedModel='已经折到 90°。拖动舞台看各面，再检查结果。';
const foldedLayout='已到 90°计算位置。此设备没有 3D，可用证据区核对。';
const foldedWaiting='已到 90°计算位置。3D 暂未呈现，可用证据区核对。';
const editor=t=>write('edit-hint',t);
const sizeLabel=v=>Number.isInteger(v)?String(v):v.toFixed(1);
const icon=(a,b)=>a+','+b;
const clearReveal=()=>{revealed=false;invalidLayoutCheck=false;};
const clearRelationReveal=()=>{
 const hadEvidence=revealed;
 clearReveal();
 // Changing the marks or guess retires the prior result, not the saved
 // history. Restore the current observation instead of its old receipt.
 if(hadEvidence)note(angle===90?(stage?foldedModel:foldedLayout):'先预测，再把同一个展开图折到 90°。');
};
const readout=()=>{
 setAttr('make','aria-pressed',edit==='make');setAttr('mark','aria-pressed',edit==='mark');
 $('undo').disabled=undos.length===0;$('remove').disabled=!move||edit!=='make';
 $('prediction').value=prediction??'';$('prediction').disabled=selected.length!==2;
 write('pair',selected.length?'已标记 '+selected.join('、')+(selected.length===1?'，再点一片。':'。'):'先在拼摆台标记两个面。');
 const displayAngle=angle===90?90:Math.floor(angle);
 write('counter',faces.length+' / 6');$('angle').value=String(displayAngle);write('angle-read',displayAngle+'°');
 $('angle').setAttribute('aria-valuetext',displayAngle+' 度');$('edge').value=String(edgeLength);
 write('edge-read',sizeLabel(edgeLength)+' cm');$('edge').setAttribute('aria-valuetext',sizeLabel(edgeLength)+' 厘米');
 for(const [key,b] of cells){
   const f=faces.find(obj=>key===icon(obj.x,obj.y));
   b.textContent=f?.id??'';b.classList.toggle('filled',!!f);
   b.classList.toggle('chosen',!!f&&f.id===move&&edit==='make');
   b.classList.toggle('marked',!!f&&selected.includes(f.id));
   if(f)b.style.setProperty('--face',colors[ids.indexOf(f.id)]);else b.style.removeProperty('--face');
   b.setAttribute('aria-label',b.dataset.coordinate+(f?'，方片 '+f.id+(selected.includes(f.id)?'，已标记':''):'，空格'));
   if(f)b.setAttribute('aria-pressed',String(edit==='mark'?selected.includes(f.id):f.id===move));else b.removeAttribute('aria-pressed');
 }
};
const evidence=()=>{
 restoreBindings=new Map();
 const signature=layoutSignature(faces),host=$('evidence');
 const state={analysis:{...analysis,faces:finalPose?.faces??[]},selected,prediction,revealed,invalidLayoutCheck,foldAngle:angle,foldReached:angle===90&&worthFolding(),history,
  restoreLayoutNumbers:history.filter(h=>h.verified===true&&h.layout&&layoutSignature(h.layout)!==signature).map(h=>h.layoutNumber)};
 if(E?.render){
  currentEvidence=E.render(host,state);
  // Bind the actual currently displayed miniature to its explicit saved
  // layout, never to a new guess or to coordinates supplied by the DOM.
  for(const b of host.querySelectorAll('button[data-net-restore-layout]')){
   const number=Number(b.getAttribute('data-net-restore-layout'));
   const shown=currentEvidence?.history?.find(h=>h.layoutNumber===number&&h.layout);
   const entry=history.find(h=>h.verified===true&&h.layoutNumber===number&&h.layout);
   if(shown&&entry&&layoutSignature(shown.layout)===layoutSignature(entry.layout)&&layoutSignature(entry.layout)!==signature)
    restoreBindings.set(b,{entry,faces,history,number});
  }
 }
 else if(revealed&&invalidLayoutCheck)write('evidence','纸片必须先拼成一整片，并且不能有互相卡住的闭环。');
 else if(revealed&&state.foldReached)write('evidence',analysis.valid?'六个方片各占一面。':((analysis.overlaps??[]).flatMap(group=>group.faceIds??[]).join('、')||'方片')+' 折后没有各占一面。');
 else $('evidence').textContent='';
 $('save').disabled=!(currentEvidence?.selected?.length===2&&currentEvidence.prediction&&['adjacent','opposite','conflict'].includes(currentEvidence.verdict));
};
function drawFlat(){
 const svg=$('flat'),n='http://www.w3.org/2000/svg';svg.replaceChildren();
 const add=(tag,attrs,text)=>{const x=document.createElementNS(n,tag);for(const[k,v]of Object.entries(attrs))x.setAttribute(k,String(v));if(text)x.textContent=text;svg.append(x);};
 for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
   const f=faces.find(p=>p.x===x&&p.y===y),a=12+(x+3)*57,b=12+(y+3)*57;
   add('rect',{x:a,y:b,width:54,height:54,rx:5,fill:f?colors[ids.indexOf(f.id)]:'#edf5f8',stroke:f&&selected.includes(f.id)?'#9f4226':'#b3ccd6','stroke-width':f&&selected.includes(f.id)?3:1});
   if(f)add('text',{x:a+27,y:b+29,'text-anchor':'middle','dominant-baseline':'middle',fill:'#183946','font-size':24,'font-weight':750},f.id);
 }
}
function cancelViewPointers(){
 const held=[...pointers.keys()];pointers.clear();
 for(const id of held)try{if(view.hasPointerCapture?.(id))view.releasePointerCapture(id);}catch{}
}
function lose(){
 const old=stage;stage=null;retryUsed=false;
 cancelViewPointers();
 try{old?.destroy();}catch{}
}
function openStage(){
 try{
  const next=O&&globalThis.CubeNetStage?.create(canvas);
  stage=typeof next?.render==='function'?next:null;
 }catch{stage=null;}
 return !!stage;
}
function draw(){
 const hadPaint=!!paintedGeometry;
 screenFrame=0;let didDraw=false;paintedGeometry=null;
 if(stage){
  try{
   const frame={stage,faces,angle,edgeLength,camera,mode};
   const p=C.pose(faces,angle);
   const c=mode==='orbit'?camera:{azimuth:0,elevation:0,zoom:1};
   // A transient failure shows the existing flat layout. Restore the
   // real canvas size before attempting a fresh, synchronous submission.
   if(!document.hidden){
    canvas.hidden=false;$('flat').setAttribute('hidden','');
   }
   didDraw=frame.stage.render({pose:p,analysis,camera:c,edgeLength,showEvidence:revealed&&angle===90,selected})===true&&
    frame.stage===stage&&frame.faces===faces&&frame.angle===angle&&frame.edgeLength===edgeLength&&frame.camera===camera&&frame.mode===mode;
   if(didDraw){paintedGeometry=frame;retryUsed=false;}
  }catch{lose();}
 }
 if(!didDraw){
  if(hadPaint)clearTilePreview(dragTile);
  cancelViewPointers();drawFlat();
  // One bounded retry for a transient missed submission; do not create
  // an unbounded RAF loop on an unavailable/hidden canvas.
  if(stage&&!document.hidden&&!retryUsed){retryUsed=true;queue();}
 }
 canvas.hidden=!didDraw;
 // SVG has no reflected HTML .hidden property. The real attribute is
 // what keeps the two presentations mutually exclusive.
 if(didDraw)$('flat').setAttribute('hidden','');else $('flat').removeAttribute('hidden');
 view.dataset.flat=String(!didDraw||mode!=='orbit');
 const hint=$('status').textContent;
 if(angle===90&&(hint===foldedModel||hint===foldedLayout||hint===foldedWaiting))note(didDraw?foldedModel:stage?foldedWaiting:foldedLayout);
 view.tabIndex=didDraw&&mode==='orbit'?0:-1;
 setAttr('view','aria-label',didDraw&&mode==='orbit'?'拖动或用方向键旋转。加减键缩放。':didDraw?'正视折叠图':stage?'平面布局，3D 暂未呈现。':'平面布局，当前设备不支持 3D 环视。');
 const ruler=$('ruler'), px=didDraw?stage?.getPixelsPerCm?.():null;
 const width=canvas.clientWidth, preferred=px<24?2:px>160?.5:1;
 // Use a smaller real tick where necessary, not a squeezed 1 cm sample.
 let cm=Number.isFinite(px)&&px>0&&width>1?
   [2,1,.5,.2,.1].find(unit=>unit<=preferred&&px*unit<=width*.55):null;
 // Keep the actual projection scale; give very short ticks a readable standard span.
 if(cm&&px*cm<24)cm=[5,10].find(unit=>px*unit>=24&&px*unit<=width*.55)??cm;
 ruler.hidden=!cm;
 if(cm){
   ruler.querySelector('i').style.width=(px*cm)+'px';
   write('ruler-label',cm+' cm');
 }
 $('orbit').disabled=!didDraw;$('face').disabled=!didDraw;$('reset-view').disabled=!didDraw;
 setAttr('orbit','aria-pressed',didDraw&&mode==='orbit');setAttr('face','aria-pressed',didDraw&&mode==='flat');
 const sight=O?.angles(camera)??camera;
 write('view-state',!didDraw?(stage?'平面布局 · 3D 暂未呈现':'平面布局 · 不支持 3D'):mode==='flat'?'正视 · 折叠角 '+Math.floor(angle)+'°':'横向 '+Math.round(sight.azimuth)%360+'° · 俯仰 '+Math.round(sight.elevation)+'°');
}
function queue(){if(!screenFrame)screenFrame=requestAnimationFrame(draw);}
function showCurrent(){
 if(screenFrame)cancelAnimationFrame(screenFrame);
 draw();
}
function refresh(){readout();evidence();queue();}
const undoSnapshot=()=>{undos.push(copy(faces));if(undos.length>30)undos.shift();};
const movedTile=(d,e)=>Math.hypot(e.clientX-d.x,e.clientY-d.y)>=8;
const tileFrame=cell=>[grid.getBoundingClientRect(),cell.getBoundingClientRect()]
  .flatMap(r=>[r.left,r.top,r.width,r.height]);
const sameTileFrame=d=>grid.contains(d.cell)&&tileFrame(d.cell).every((v,i)=>Number.isFinite(v)&&v===d.frame[i]);
const ownsTile=d=>!!d&&grid.hasPointerCapture?.(d.pointer)===true;
function clearTileTarget(d){
 const b=d?.previewCell;
 if(!b)return;
 b.classList.remove('dropping');b.classList.remove('drop-blocked');
 b.removeAttribute('data-drag-preview');d.previewCell=null;
}
function clearTilePreview(d){
 if(!d)return;
 clearTileTarget(d);d.cell.classList.remove('drag-source');
}
function cancelTile(){
 if(!dragTile)return;
 dragTile.cancelled=true;clearTilePreview(dragTile);
}
function cancelEditorGestures(){
 // A held gesture belongs to its layout, edit mode, and viewport.
 cancelTile();pointers.clear();
}
function setEdit(next){
 if(edit===next)return;
 cancelEditorGestures();edit=next;
}
function setView(next){
 if(mode===next)return;
 cancelEditorGestures();mode=next;
}
function update(next,store=true){
 if(store)undoSnapshot();
 cancelEditorGestures();
 cancelAnimationFrame(animation);animation=0;faces=copy(next);angle=0;prediction=null;move=null;selected=[];clearReveal();
 check();note('先预测，再把同一个展开图折到 90°。');refresh();
}
function pick(mark){
 if(selected.includes(mark))selected=selected.filter(x=>x!==mark);
 else if(selected.length<2)selected=[...selected,mark];
 else selected=[selected[1],mark];
 prediction=null;clearRelationReveal();refresh();
}
function activate(x,y){
 const f=faces.find(p=>p.x===x&&p.y===y);
 if(edit==='mark'){if(f){pick(f.id);return;}editor('请点选已有的方片。');return;}
 if(f){move=move===f.id?null:f.id;editor(move?'已选 '+move+'，点空格移动，或移除选中方片。':'空格添一片；已有方片先点选，再点空格移动。');refresh();return;}
 if(move){const id=move;update(faces.map(p=>p.id===id?{id,x,y}:p));editor('方片 '+id+' 已移动。');return;}
 const id=ids.find(l=>!faces.some(p=>p.id===l));
 if(!id){editor('已经有六片。可以先选一片，再移到这里。');return;}
 update([...faces,{id,x,y}]);editor('已放上方片 '+id+'。');
}
function layoutButton(x,y){
 const b=document.createElement('button');b.type='button';b.dataset.coordinate='第 '+(y+4)+' 行第 '+(x+4)+' 列';b.dataset.cell=icon(x,y);
 b.tabIndex=x===0&&y===0?0:-1;
 b.addEventListener('click',e=>{
  const keyboard=e.detail===0&&!e.pointerType;
  if((suppressTileClick||dragTile?.active||dragTile?.cancelled)&&!keyboard||e.pointerType&&e.isPrimary===false)return;
  if(keyboard&&dragTile)cancelTile();
  activate(x,y);
 });
 b.addEventListener('focus',()=>{for(const n of cells.values())n.tabIndex=n===b?0:-1;});
 b.addEventListener('keydown',e=>{
 const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(dir&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();cells.get(icon(x+dir[0],y+dir[1]))?.focus();return;}
 if((e.key==='Delete'||e.key==='Backspace')&&edit==='make'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){const f=faces.find(p=>p.x===x&&p.y===y);if(f){e.preventDefault();update(faces.filter(p=>p!==f));editor('已移除方片 '+f.id+'。');}}
 if(e.key==='Escape'&&move){cancelTile();move=null;editor('已取消选中。');refresh();}
 });
 cells.set(icon(x,y),b);grid.append(b);
}
for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)layoutButton(x,y);
grid.addEventListener('pointerdown',e=>{
 // A rejected grip which left the board may never receive a terminal
 // event. A new primary contact must not revive that abandoned drag.
 if(dragTile?.cancelled&&!ownsTile(dragTile)&&e.isPrimary!==false)dragTile=null;
 if(dragTile){
  const d=dragTile;
  if(d.pointer===e.pointerId&&(d.kind!==e.pointerType||e.isPrimary===false||e.button!==0||(e.buttons!==undefined&&e.buttons!==1))||
     d.kind==='touch'&&e.pointerType==='touch'&&d.pointer!==e.pointerId)cancelTile();
  return;
 }
 if(e.isPrimary===false||(e.button!==undefined&&e.button!==0)||(e.buttons!==undefined&&e.buttons!==1)||
    ![e.clientX,e.clientY].every(Number.isFinite)||(e.timeStamp!==undefined&&!Number.isFinite(e.timeStamp)))return;
 const b=e.target.closest?.('button[data-cell]');if(!b||edit!=='make')return;
 const f=faces.find(p=>icon(p.x,p.y)===b.dataset.cell);
 if(f)dragTile={id:f.id,pointer:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,active:false,moved:false,stamp:Number.isFinite(e.timeStamp)?e.timeStamp:null,cell:b,frame:tileFrame(b)};
});
// A tile's whole, ordered single-contact path owns an edit. The last
// point alone cannot revive a chorded or abandoned grip.
function rememberTile(d,e,up=false){
 const end=Number.isFinite(e.timeStamp)?e.timeStamp:null;
 if(e.pointerId!==d.pointer||e.pointerType!==d.kind||e.isPrimary===false||
    (e.buttons!==undefined&&e.buttons!==(up?0:1))||
    (e.button!==undefined&&(up?e.button!==0:e.button!==-1&&e.button!==0))||
    ![e.clientX,e.clientY].every(Number.isFinite)||(e.timeStamp!==undefined&&end===null)){cancelTile();return false;}
 if(end!==null&&d.stamp!==null&&end<d.stamp){if(up)cancelTile();return false;}
 let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){cancelTile();return false;}
 if(!Array.isArray(samples)||samples.length&&end===null){cancelTile();return false;}
 let stamp=-Infinity,moved=d.moved;
 for(const s of samples){
  if(!s||s.pointerId!==d.pointer||s.pointerType!==d.kind||s.isPrimary!==true||s.buttons!==1||
     (s.button!==-1&&s.button!==0)||![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||s.timeStamp>end){cancelTile();return false;}
  stamp=s.timeStamp;
  if(d.stamp===null||stamp>=d.stamp)moved=moved||movedTile(d,s);
 }
 d.moved=moved||movedTile(d,e);if(end!==null)d.stamp=end;return true;
}
grid.addEventListener('pointermove',e=>{
 const d=dragTile;if(!d||d.pointer!==e.pointerId||d.cancelled)return;
 if(!sameTileFrame(d)||d.active&&!ownsTile(d)){cancelTile();return;}
 if(!rememberTile(d,e))return;
 if(!d.active&&d.moved){
   try{grid.setPointerCapture(e.pointerId);}catch{}
   // setPointerCapture() returning is not proof of ownership. A failed
   // or superseded acquisition must never authorize a new face position.
   if(dragTile!==d)return;
   if(d.cancelled||!sameTileFrame(d)||!ownsTile(d)){cancelTile();return;}
   d.active=true;
 }
 if(!d.active)return;
 d.cell.classList.add('drag-source');clearTileTarget(d);
 const b=document.elementFromPoint?.(e.clientX,e.clientY)?.closest?.('button[data-cell]');
 if(b&&grid.contains(b)&&b!==d.cell){
   d.previewCell=b;
   if(b.classList.contains('filled'))b.classList.add('drop-blocked');
   else{b.setAttribute('data-drag-preview',d.id);b.classList.add('dropping');}
 }
});
function endTile(e,commit){
 const d=dragTile;if(!d||d.pointer!==e.pointerId)return;
 const packet=commit&&!d.cancelled?rememberTile(d,e,true):false;
 dragTile=null;clearTilePreview(d);
 if(!commit)return;
 // The final sample can arrive without another move or observer callback.
 const stale=!packet||d.cancelled||!sameTileFrame(d)||d.active&&!ownsTile(d);
 // A fast drag may deliver its first qualifying coordinates on pointerup.
 if(!d.active&&!d.moved&&!stale)return;
 suppressTileClick=true;setTimeout(()=>{suppressTileClick=false;},0);
 if(stale)return;
 const b=document.elementFromPoint?.(e.clientX,e.clientY)?.closest?.('button[data-cell]');
 if(!b||!grid.contains(b)||b.classList.contains('filled')){editor('没有移走方片。请拖到空格。');return;}
 const [x,y]=b.dataset.cell.split(',').map(Number);
 update(faces.map(f=>f.id===d.id?{id:d.id,x,y}:f));
 b.focus();editor('方片 '+d.id+' 已移动。');
}
grid.addEventListener('pointerup',e=>endTile(e,true));
for(const event of ['pointercancel','lostpointercapture','pointerleave'])grid.addEventListener(event,e=>{
 const d=dragTile;if(!d||d.pointer!==e.pointerId)return;
 // A delayed loss notice from the old contact cannot revoke a fresh
 // capture; a real leave without capture ends even a previously active drag.
 if(event==='lostpointercapture'&&ownsTile(d))return;
 if(event==='pointerleave'&&d.active&&ownsTile(d))return;
 endTile(e,false);
});
function angleAt(value,clear=true){
 const a=Math.max(0,Math.min(90,Number(value)||0));
 if(a!==0&&!worthFolding()){angle=0;note('已保持平面。点「检查折叠结果」看原因，或先改摆法。');refresh();return;}
 angle=a;if(clear){clearReveal();if(a!==90)note('先预测，再把同一个展开图折到 90°。');}if(a===90)note(stage?foldedModel:foldedLayout);refresh();
}
function foldTo(target){
 if(target>0&&!worthFolding()){angleAt(90);return;}
 cancelAnimationFrame(animation);animation=0;clearReveal();
 if(target===0)note('先预测，再把同一个展开图折到 90°。');
 if(angle===target||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){angleAt(target,false);return;}
 const a0=angle;let start=null;
 const frame=t=>{if(start===null)start=t;const p=Math.min(1,(t-start)/500);angleAt(a0+(target-a0)*(p*p*(3-2*p)),false);animation=p<1?requestAnimationFrame(frame):0;};
 animation=requestAnimationFrame(frame);
}
$('angle').addEventListener('input',e=>{cancelAnimationFrame(animation);animation=0;angleAt(e.target.value);});
$('edge').addEventListener('input',e=>{const n=Number(e.target.value);if(Number.isFinite(n)&&n>=2&&n<=10){edgeLength=n;refresh();}});
$('start').addEventListener('click',()=>foldTo(90));$('unfold').addEventListener('click',()=>foldTo(0));
$('make').addEventListener('click',()=>{setEdit('make');editor('空格添一片；已有方片先点选，再点空格移动。');refresh();});
$('mark').addEventListener('click',()=>{setEdit('mark');move=null;editor('在方片上点两下，标出你要比较的两个不同面。');refresh();});
$('remove').addEventListener('click',()=>{if(move){const f=faces.find(p=>p.id===move);if(!f)return;update(faces.filter(p=>p!==f));cells.get(icon(f.x,f.y))?.focus();editor('已移除方片 '+f.id+'。');}});
$('clear').addEventListener('click',()=>{if(faces.length)update([]);editor('空格添一片，可以从任意位置开始。');});
$('load').addEventListener('click',()=>{const n=$('preset').value;if(Object.hasOwn(presets,n)){update(presets[n]);editor('已摆上这组方片。仍可以自由修改。');}});
$('undo').addEventListener('click',()=>{if(undos.length){update(undos.pop(),false);editor('已还原上一次拼摆。');if($('undo').disabled)[...cells.values()].find(b=>b.tabIndex===0)?.focus();}});
$('prediction').addEventListener('change',e=>{prediction=['adjacent','opposite'].includes(e.target.value)?e.target.value:null;clearRelationReveal();refresh();});
$('reveal').addEventListener('click',()=>{
 if(faces.length!==6){note('请先摆满六片，再检查这是不是正方体展开图。');return;}
 if(worthFolding()&&angle!==90){note('先把模型折到 90°，才能检查哪些面各自就位。');return;}
 invalidLayoutCheck=!worthFolding();revealed=true;
 note(invalidLayoutCheck?'这块布局不能按共边同时折起来。看下面的诊断。':'结果已显示。可只移动一片再对照。');
 refresh();
});
$('save').addEventListener('click',()=>{
 if($('save').disabled||!currentEvidence)return;
 const {selected:pair,prediction:guess,verdict}=currentEvidence;
 const signature=layoutSignature(faces);
 if(!savedLayoutNumbers.has(signature))savedLayoutNumbers.set(signature,savedLayoutNumbers.size+1);
 const layoutNumber=savedLayoutNumbers.get(signature), entry={pair:[...pair],prediction:guess,verdict,verified:true,layoutNumber,
   layout:Object.freeze(copy(faces).map(f=>Object.freeze(f)))};
 const comparable=xs=>[...xs].sort().join('');
 if(!history.some(h=>h.layoutNumber===layoutNumber&&comparable(h.pair)===comparable(entry.pair)&&h.prediction===guess&&h.verdict===verdict))history=[entry,...history].slice(0,6);
 note('这组预测与结果已留作对照。');refresh();
});
$('evidence').addEventListener('click',e=>{
 const host=$('evidence'),button=e.target?.closest?.('button[data-net-restore-layout]'),bound=restoreBindings.get(button);
 if(!button||!host.contains(button)||!bound||button.disabled||e.defaultPrevented||
  document.hidden||document.visibilityState==='hidden'||document.visibilityState==='prerender'||
  animation||dragTile||pointers.size||angle!==90||!revealed||bound.faces!==faces||bound.history!==history||
  !history.includes(bound.entry)||button.getAttribute('data-net-restore-layout')!==String(bound.number)||
  layoutSignature(bound.entry.layout)===layoutSignature(faces))return;
 const follow=e.detail===0&&document.activeElement===button;
 // Use the same edit path as loading a preset: preserve undo, camera,
 // size and history, but retire any former prediction/result/mark.
 update(bound.entry.layout);
 note('已恢复布局 '+bound.number+'；重新标记、折叠和检查，旧记录保留。');
 editor('已恢复这组方片的原位置。');
 if(follow)$('start').focus({preventScroll:true});
});
const turn=(x,y)=>{camera=O.turn(camera,x,y);queue();};
const scale=z=>{camera={...camera,zoom:Math.min(2.1,Math.max(.75,camera.zoom*z))};queue();};
function resetView(){
 // A reset changes the projected target before a held pointer can finish.
 pointers.clear();camera=home();setView('orbit');queue();
}
const spread=()=>{const a=[...pointers.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;};
const markRect=()=>{
 const r=canvas.getBoundingClientRect();
 return [r.left,r.top,r.width,r.height];
};
// Mark the paper that belongs to the current fold, not the stale ray target
// from the previous animation frame. A change of ink alone may still be in
// the queue: it does not move the sheet or invalidate another stationary tap.
function pickCurrent(x,y){
 const f=paintedGeometry;
 return f&&stage&&f.stage===stage&&f.faces===faces&&f.angle===angle&&f.edgeLength===edgeLength&&
  f.camera===camera&&f.mode===mode&&!canvas.hidden&&!document.hidden?(stage.pick?.(x,y)??null):null;
}
const tapSlop=5;
// The whole same-hand sample packet must qualify a possible 3D mark.
const markSample=(p,e,up=false)=>e?.pointerId===p.id&&e.pointerType===p.kind&&e.isPrimary===true&&
 [e.clientX,e.clientY].every(Number.isFinite)&&
 (up?e.button===0&&e.buttons===0:e.buttons===1&&(e.button===-1||e.button===0));
function markPacket(p,e,up=false){
 if(view.hasPointerCapture?.(p.id)!==true||e.timeStamp!==undefined&&!Number.isFinite(e.timeStamp))return null;
 const end=Number.isFinite(e.timeStamp)?e.timeStamp:null;
 if(end!==null&&p.stamp!==null&&end<p.stamp)return false;
 if(!markSample(p,e,up))return null;
 let history;try{history=e.getCoalescedEvents?.()??[];}catch(_){return null;}
 if(!Array.isArray(history)||history.length&&end===null)return null;
 const far=q=>Math.hypot(q.clientX-p.startX,q.clientY-p.startY)>=tapSlop;
 let last=-Infinity,left=far(e);
 for(const [i,s] of history.entries()){
  const terminal=up&&i===history.length-1&&s?.button===0&&s.buttons===0&&s.timeStamp===end&&s.clientX===e.clientX&&s.clientY===e.clientY;
  if(!markSample(p,s,terminal)||!Number.isFinite(s.timeStamp)||s.timeStamp<last||s.timeStamp>end)return null;
  last=s.timeStamp;
  if(p.stamp===null||last>=p.stamp)left=left||far(s);
 }
 if(end!==null)p.stamp=end;
 return {left};
}
function revokeMark(id){
 pointers.delete(id);
 try{if(view.hasPointerCapture?.(id))view.releasePointerCapture(id);}catch{}
}
view.addEventListener('pointerdown',e=>{
 if(mode!=='orbit'||!stage||canvas.hidden||pointers.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
 const face=edit==='mark'&&!pointers.size&&e.isPrimary!==false?pickCurrent(e.clientX,e.clientY):null;
 if(face&&(!['mouse','pen','touch'].includes(e.pointerType)||e.isPrimary!==true||e.button!==0||e.buttons!==1||
    ![e.clientX,e.clientY].every(Number.isFinite)||e.timeStamp!==undefined&&!Number.isFinite(e.timeStamp)))return;
 pointers.set(e.pointerId,{id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,two:pointers.size>0,face,
  orbited:false,kind:e.pointerType,rect:face?markRect():null,stamp:Number.isFinite(e.timeStamp)?e.timeStamp:null});
 if(pointers.size===2)for(const p of pointers.values())p.two=true;
 try{view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);}catch{}
 if(face&&view.hasPointerCapture?.(e.pointerId)!==true)pointers.delete(e.pointerId);
 e.preventDefault();
});
view.addEventListener('pointermove',e=>{
 const p=pointers.get(e.pointerId);if(!p)return;
 let packet=null;
 if(p.face&&!p.two){
  packet=markPacket(p,e);
  if(packet===false)return;
  if(!packet){revokeMark(e.pointerId);return;}
 }else if(p.face&&(view.hasPointerCapture?.(e.pointerId)!==true||e.pointerType!==p.kind||e.isPrimary===false||
    (e.pointerType==='mouse'&&Number.isFinite(e.buttons)&&e.buttons!==1))){
  pointers.delete(e.pointerId);return;
 }
 const d=spread(),dx=p.x-e.clientX,dy=p.y-e.clientY;p.x=e.clientX;p.y=e.clientY;
 if(pointers.size===2){if(d>5)scale(spread()/d);}
 else if(p.face&&!p.two&&!p.orbited){
  // A possible mark owns a small stationary tap region. Once a real
  // orbit leaves it, the gesture can never turn into a mark by returning.
  if(!packet.left)return;
  p.orbited=true;turn((p.startX-e.clientX)*.55,(p.startY-e.clientY)*.46);
 }else turn(dx*.55,dy*.46);
});
view.addEventListener('pointerup',e=>{
 const p=pointers.get(e.pointerId),packet=p?.face&&!p.two?markPacket(p,e,true):null;
 if(packet===false)return;
 if(p?.face&&!p.two&&!packet){revokeMark(e.pointerId);return;}
 pointers.delete(e.pointerId);
 // Folding can carry an entirely different real panel under a still pointer.
 // Keep a mark for the same physical panel only, not for the release pixel.
 if(p?.face&&!p.two&&!p.orbited&&edit==='mark'&&e.button===0&&(!Number.isFinite(e.buttons)||e.buttons===0)&&e.isPrimary!==false&&e.pointerType===p.kind&&
    view.hasPointerCapture?.(e.pointerId)===true&&markRect().every((x,i)=>Number.isFinite(x)&&x===p.rect[i])&&
    !packet.left){
  const id=pickCurrent(e.clientX,e.clientY);if(id===p.face&&faces.some(f=>f.id===id))pick(id);
 }
});
for(const event of ['pointercancel','lostpointercapture'])view.addEventListener(event,e=>{
 if(event!=='lostpointercapture'||!view.hasPointerCapture?.(e.pointerId))pointers.delete(e.pointerId);
});
view.addEventListener('blur',()=>pointers.clear());
view.addEventListener('wheel',e=>{if(mode==='orbit'&&stage&&!canvas.hidden&&document.activeElement===view&&!e.ctrlKey&&!e.metaKey&&!pointers.size){e.preventDefault();scale(Math.exp(-Math.max(-140,Math.min(140,e.deltaY))*.0018));}},{passive:false});
view.addEventListener('keydown',e=>{
 if(!stage||canvas.hidden||mode!=='orbit'||e.altKey||e.metaKey||e.ctrlKey)return;
 const n=e.shiftKey?30:15;
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))
  for(const p of pointers.values())if(p.face)p.orbited=true;
 if(e.key==='ArrowLeft')turn(n,0);else if(e.key==='ArrowRight')turn(-n,0);
 else if(e.key==='ArrowUp')turn(0,n);else if(e.key==='ArrowDown')turn(0,-n);
 else if(e.key==='+'||e.key==='=')scale(1.12);else if(e.key==='-')scale(1/1.12);
 else if(e.key==='Home')resetView();else return;
 e.preventDefault();
});
$('orbit').addEventListener('click',()=>{if(stage){setView('orbit');queue();}});$('face').addEventListener('click',()=>{if(stage){setView('flat');queue();}});
$('reset-view').addEventListener('click',resetView);
canvas.addEventListener('webglcontextlost',e=>{
 if(e.isTrusted===false)return;
 e.preventDefault();lose();showCurrent();
});
canvas.addEventListener('webglcontextrestored',e=>{
 if(e.isTrusted===false||stage)return;
 // Repaint the current fold and camera before making 3D controls available.
 // No part of the teacher's work belongs to the retired render context.
 if(openStage())showCurrent();
});
$('full').addEventListener('click',async()=>{write('full-notice','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('workbench').requestFullscreen();}catch{write('full-notice','当前浏览器不允许全屏，仍可直接投屏或放大页面。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{
 const isOurs=document.fullscreenElement===$('workbench');
 if(isOurs!==enteredFullscreen)cancelEditorGestures();
 $('exit-full').hidden=!isOurs;
 if(isOurs){enteredFullscreen=true;$('exit-full').focus();}
 else if(enteredFullscreen){enteredFullscreen=false;$('full').focus();}
 queue();
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearTilePreview(dragTile);showCurrent();}else queue();
});
openStage();
const onResize=()=>{
 if(dragTile&&!dragTile.cancelled&&!sameTileFrame(dragTile))cancelTile();
 queue();
};
if(typeof ResizeObserver==='function')new ResizeObserver(onResize).observe(view);else window.addEventListener('resize',onResize);
check();refresh();
})();
