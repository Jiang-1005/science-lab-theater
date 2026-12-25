(function(g){
 'use strict';
 function build({parent,onAction,onExitFocus}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A slide-control parent and action callback are required');
  const d=parent.ownerDocument,b=d.createElement('button');
  b.type='button';b.className='micro-slide-control';b.textContent='移片';b.setAttribute('aria-label','移片');
  const instructions='方向键每次移动10微米；按住Shift加方向键每次50微米；也可在此按钮上拖动。按Escape返回漫游。';
  parent.append(b);
  b.addEventListener('click',()=>b.focus({preventScroll:true}));
  const arrows={ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',1],ArrowDown:['y',-1]},max={x:2400,y:1700};
  let state={x:0,y:0},drag=null,objective=null;
  const position=(axis,n)=>Math.min(max[axis],Math.max(-max[axis],n));
  const signed=n=>(n>=0?'+':'')+n+' μm';
  let described='';
  function update(s){
   if(Number.isFinite(s?.objective)){
    if(objective!==null&&objective!==s.objective)cancelDrag();
    objective=s.objective;
   }
   for(const k of ['x','y'])if(Number.isFinite(s?.[k]))state[k]=position(k,s[k]);
   const reading='X '+signed(state.x)+'；Y '+signed(state.y);
   if(reading===described)return;
   described=reading;
   b.setAttribute('aria-description',reading+'。'+instructions);
   b.title='方向键或按住拖动移片 · '+reading;
  }
  update();
  function send(next){const x=position('x',next.x),y=position('y',next.y);if(x===state.x&&y===state.y)return;state={x,y};onAction('slide',{x,y});}
  b.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   const arrow=arrows[e.key];
   if(arrow){e.preventDefault();e.stopPropagation();const [axis,sign]=arrow;send({...state,[axis]:state[axis]+(e.shiftKey?50:10)*sign});}
   else if(e.key==='Escape'&&typeof onExitFocus==='function'){e.preventDefault();e.stopPropagation();onExitFocus();}
  });
  function cancelDrag(){
   if(!drag)return false;
   const id=drag.id;drag=null;
   // Clear local ownership before releasing; a synchronous lost-capture
   // notification must not mutate state or consume any new drag.
   try{if(b.hasPointerCapture?.(id))b.releasePointerCapture(id);}catch(_){}
   return true;
  }
  const mm=12;
  function quantize(px){return Math.sign(px)*Math.floor(Math.abs(px)/mm)*10;}
  function moveHeld(g,e){
   if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
   send({x:g.x+quantize(e.clientX-g.sx),y:g.y+quantize(g.sy-e.clientY)});
  }
  b.addEventListener('pointerdown',e=>{
   if(e.button!==0||e.isPrimary===false||drag||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
   e.stopPropagation();
   drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:state.x,y:state.y};
   try{b.setPointerCapture(e.pointerId);}catch(_){drag=null;}
  });
  b.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   e.stopPropagation();
   moveHeld(drag,e);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{
   if(!drag||drag.id!==e.pointerId)return;
   e.stopPropagation();
   const g=drag,finish=type==='pointerup'&&e.isPrimary===true&&e.button===0&&e.buttons===0&&b.hasPointerCapture?.(g.id);
   cancelDrag();
   // Some primary releases arrive beyond the final delivered move. Reuse
   // the original drag origin and detents, but never finish a canceled grab.
   if(finish)moveHeld(g,e);
  });
  return {element:b,update,cancelDrag};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMicroscopeSlideControl=api;
})(globalThis);
