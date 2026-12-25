/* One same-canvas pointer owner for the explicit Stir comparison views.
 * Selection, optics, rendering, gear controls and navigation remain external. */
(function(g,make){'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirObservationPointer=api;
})(globalThis,function(g){'use strict';
 const F=Object.freeze,SLOP=F({mouse:5,pen:5,touch:8}),VIEWS=new Set(['front','rear','whole']);
 const finite=(...x)=>x.every(Number.isFinite),id=e=>Number.isSafeInteger(e?.pointerId)&&e.pointerId>=0,
       coordinates=e=>finite(e?.clientX,e?.clientY),kind=e=>Object.hasOwn(SLOP,e?.pointerType),
       type=(e,k)=>e?.type===k,after=(a,b)=>!finite(a,b)||b>=a;
 const token=x=>!!x&&(typeof x==='object'||typeof x==='symbol');
 const opts=F({capture:true,passive:false});
 const use=e=>{if(e?.cancelable!==false)e?.preventDefault?.();e?.stopImmediatePropagation?.();};
 function create(T,{viewport,canvas,mount,mountAPI,scene,scope,currentOwner,onPick,onOrbit,pickAPI=g.ScienceStirCupPick}={}){
  const doc=canvas?.ownerDocument,win=doc?.defaultView;
  if(canvas?.tagName!=='CANVAS'||viewport?.ownerDocument!==doc||!viewport?.contains?.(canvas)||
   !win?.addEventListener||!win?.removeEventListener||typeof doc.elementFromPoint!=='function'||
   !['hasPointerCapture','setPointerCapture','releasePointerCapture','getBoundingClientRect'].every(k=>typeof canvas[k]==='function')||
   typeof scope?.currentFrame!=='function'||![currentOwner,onPick,onOrbit,pickAPI?.create].every(f=>typeof f==='function'))return null;
  let dead=false,bound=false,held=null;
  const observed=new Map(),MAX_PENDING=12,CLICK_MS=800;
  const visible=()=>!dead&&canvas.isConnected===true&&viewport.isConnected===true&&!doc.hidden&&
   (!doc.visibilityState||doc.visibilityState==='visible');
  function owner(){
   if(!visible())return null;
   try{
    const o=currentOwner();
    return o&&token(o.epoch)&&VIEWS.has(o.mode)?{epoch:o.epoch,mode:o.mode,settled:o.settled===true}:null;
   }catch(_){return null;}
  }
  const same=(a,b)=>a&&b&&a.epoch===b.epoch&&a.mode===b.mode;
  function rect(){
   const b=canvas.getBoundingClientRect(),{left,top,width,height}=b??{};
   return finite(left,top,width,height)&&width>0&&height>0?[left,top,width,height]:null;
  }
  const sameRect=(a,b)=>a&&b&&a.every((v,i)=>v===b[i]);
  function onGlassCanvas(e){
   if(!coordinates(e)||!visible())return false;
   const r=rect();if(!r)return false;
   const [l,t,w,h]=r,x=e.clientX,y=e.clientY;
   if(x<l||y<t||x>=l+w||y>=t+h)return false;
   try{return doc.elementFromPoint(x,y)===canvas;}catch(_){return false;}
  }
  function currentFrame(){
   const o=owner();
   if(!o?.settled)return null;
   const f=scope.currentFrame();
   return f?.camera?.isOrthographicCamera===true&&f.scope?.mode===o.mode&&same(o,owner())?f:null;
  }
  const picker=pickAPI.create(T,{mount,mountAPI,scene,currentFrame,allowPointer:onGlassCanvas});
  if(!picker)return null;
  function note(e,phase,existing=observed.get(e.pointerId)){
   if(!id(e)||!kind(e))return;
   if(observed.size>=MAX_PENDING&&!existing)observed.delete(observed.keys().next().value);
   observed.set(e.pointerId,{kind:e.pointerType,phase,at:finite(e.timeStamp)?e.timeStamp:existing?.at});
  }
  function release(h){
   if(!h)return;
   try{if(canvas.hasPointerCapture(h.id))canvas.releasePointerCapture(h.id);}catch(_){}
  }
  function retire(h){
   if(held!==h)return false;
   held=null;
   if(h.pick)try{picker.cancel(h.pick);}catch(_){}
   release(h);
   return true;
  }
  function cancel(){return !!held&&retire(held);}
  function pointerDown(e){
   if(dead||!type(e,'pointerdown')||!id(e))return false;
   const o=owner(),previous=held;
   // A real new down owns a reused pointer ID. An old synthetic click may
   // not block a later intentional native click with the reused mouse ID.
   observed.delete(e.pointerId);
   if(previous&&!same(previous.owner,o))retire(previous);
   else if(previous){
    if(previous.id!==e.pointerId){retire(previous);note(e,'held');}
    else note(e,'held');
    return true; // competing input cannot acquire a second gesture
   }
   // Do not consume original Walk or native HUD controls by default.
   if(!o||e.defaultPrevented||e.target!==canvas||!onGlassCanvas(e))return false;
   if(e.button!==0||e.isPrimary!==true||!kind(e))return false;
   note(e,'held');
   // A moving lens owns the canvas but a new touch cannot push a pending
   // spin or select a not-yet-drawn glass. Do not acquire capture for it.
   if(!o.settled)return true;
   const r=rect();if(!r)return true;
   const limit=SLOP[e.pointerType],h={id:e.pointerId,kind:e.pointerType,owner:o,rect:r,limit,
    x:e.clientX,y:e.clientY,last:e.timeStamp,focus:doc.activeElement,tap:true,pick:null,orbit:false,actedX:0,actedY:0,
    // At most 81 degrees of net target per screen-width in one new
    // gesture. The real inspector uses shortest arc; never wrap a fast swipe.
    yawGain:Math.min(Math.PI/360,.45*Math.PI/r[2]),
    pitchGain:Math.min(Math.PI/480,.6*Math.PI/r[3])};
   try{
    canvas.setPointerCapture(h.id);
    if(!canvas.hasPointerCapture(h.id))throw Error('capture refused');
   }catch(_){release(h);return true;}
   held=h;
   try{h.pick=picker.begin(e);}catch(_){retire(h);}
   if(!same(h.owner,owner()))retire(h);
   return true;
  }
  function eligible(h,e){
   // Ownership is current capture, not merely the last delivered loss event.
   // A delayed move/up after capture has gone cannot turn or select a cup.
   try{if(!canvas.hasPointerCapture(h.id))return false;}catch(_){return false;}
   return e.pointerType===h.kind&&e.pointerId===h.id&&e.isPrimary===true&&after(h.last,e.timeStamp)&&
    same(h.owner,owner())&&sameRect(h.rect,rect())&&onGlassCanvas(e);
  }
  function glide(h,dx,dy){
   // The initial circular slop is subtracted ONCE along the actual drag.
   // Integrate subsequent physical deltas; backing off a pitch stop takes
   // effect immediately instead of paying down an accumulated overshoot.
   const yaw=-(dx-h.actedX)*h.yawGain,pitch=(dy-h.actedY)*h.pitchGain;
   if(!yaw&&!pitch)return true;
   h.actedX=dx;h.actedY=dy;
   try{if(onOrbit(yaw,pitch)===true&&held===h&&same(h.owner,owner()))return true;}
   catch(_){}
   return false;
  }
  function sample(h,e,atEnd,raw=e){
   if(!eligible(h,e))return false;
   h.last=e.timeStamp;
   const dx=e.clientX-h.x,dy=e.clientY-h.y,distance=Math.hypot(dx,dy);
   if(h.tap&&distance>h.limit){
    h.tap=false;
    if(h.pick){picker.cancel(h.pick);h.pick=null;}
   }else if(h.pick&&!atEnd&&e===raw&&!picker.move(h.pick,e)){
    // A genuine tap needs a consistent camera and GPU-authorized frame.
    // A still-owned whole-view drag may later start independently.
    h.tap=false;h.pick=null;
   }
   if(h.owner.mode==='whole'&&(h.orbit||!atEnd&&distance>h.limit)){
    if(!h.orbit){h.orbit=true;h.actedX=dx*h.limit/distance;h.actedY=dy*h.limit/distance;}
    return glide(h,dx,dy);
   }
   return true;
  }
  function pointerMove(e){
   if(dead||!type(e,'pointermove')||!id(e))return false;
   const h=held;
   if(!h||h.id!==e.pointerId){
    const row=observed.get(e.pointerId);
    return row?.phase==='held'&&row.kind===e.pointerType&&e.buttons!==0;
   }
   if(e.pointerType!==h.kind||!after(h.last,e.timeStamp))return true;
   if((e.pointerType==='mouse'||e.pointerType==='pen')&&Number.isInteger(e.buttons)&&e.buttons!==1){retire(h);return true;}
   try{
    const path=e.getCoalescedEvents?.()??[];
    // A fast sampling interval cannot hide a passage over a covered HUD.
    if(path.length>128||path.some(x=>!sample(h,x,false,e))||!sample(h,e,false))retire(h);
   }catch(_){retire(h);}
   return true;
  }
  function pointerEnd(e){
   if(dead||!id(e)||!['pointerup','pointercancel','lostpointercapture'].includes(e.type))return false;
   const h=held,claim=observed.get(e.pointerId);
   if(h?.id!==e.pointerId&&!claim)return false;
   if(e.type==='lostpointercapture'){
    if(h?.id===e.pointerId){
     // A queued lost capture from an earlier use of the mouse pointer ID
     // must not pluck the same ID from a new, currently captured gesture.
     let captured=false;try{captured=canvas.hasPointerCapture(h.id);}catch(_){}
     if(!captured)retire(h);
    }
    return true; // keep the late-up guard when our own release notifies
   }
   if(h?.id===e.pointerId&&(e.pointerType!==h.kind||!after(h.last,e.timeStamp)))return true;
   note(e,'up',claim);
   if(h?.id!==e.pointerId)return true;
   let result=null;
   try{
    if(e.type==='pointerup'&&e.button===0&&sample(h,e,true)&&h.tap&&h.pick&&held===h){
     result=picker.finish(h.pick,e);h.pick=null;
    }
   }catch(_){}
   const didRetire=retire(h);
   if(didRetire&&(result==='a'||result==='b')&&doc.activeElement===h.focus&&same(h.owner,owner())&&onGlassCanvas(e)){
    // A pick does not dispatch gear/time/state; callback can focus the
    // already visible existing control for the certified named vessel.
    // A later Tab/click changing native focus wins over this release.
    try{onPick(result);}catch(_){}
   }
   return true;
  }
  function click(e){
   // Pointer Events defines click as distinct from compatibility mouse
   // events. Prevent only a real known pointer's click (not keyboard/AT).
   if(!id(e)||!kind(e)||!(e.detail>0))return false;
   const row=observed.get(e.pointerId);
   if(!row||row.kind!==e.pointerType||row.phase!=='up'||!after(row.at,e.timeStamp)||
      finite(row.at,e.timeStamp)&&e.timeStamp-row.at>CLICK_MS)return false;
   observed.delete(e.pointerId);
   return true;
  }
  const listeners=[
   [win,'pointerdown',e=>{if(pointerDown(e))use(e);}],
   [win,'pointermove',e=>{if(pointerMove(e))use(e);}],
   ...['pointerup','pointercancel','lostpointercapture'].map(k=>[win,k,e=>{if(pointerEnd(e))use(e);}]),
   [win,'click',e=>{if(click(e))use(e);}],
   [win,'blur',cancel],
   [doc,'visibilitychange',()=>{if(!visible())cancel();}],
   [canvas,'webglcontextlost',cancel]
  ];
  function bind(){
   if(dead||bound)return false;
   bound=true;
   for(const [target,event,fn] of listeners)target.addEventListener(event,fn,opts);
   return true;
  }
  function dispose(){
   if(dead)return false;
   cancel();dead=true;
   if(bound)for(const [target,event,fn] of listeners)target.removeEventListener(event,fn,opts);
   bound=false;observed.clear();picker.dispose();
   return true;
  }
  return F({bind,cancel,dispose});
 }
 return F({create});
});
