/* Room-scoped input and frame bridge for a same-canvas teaching inspection.
 * No listeners, renderer, route, session mutation or focus ownership. */
(function(g,f){
 'use strict';
 const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceDayShadowInspectionController=api;
})(globalThis,function(){
 'use strict';
 const keys=new Set(['w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown']);
 const turn=Object.freeze({arrowleft:[-.18,0],arrowright:[.18,0],arrowup:[0,.12],arrowdown:[0,-.12]});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const RAD=Math.PI/360,SLACK=4,MAX_YAW=.26,MAX_PITCH=.18;
 function create({r,inspector,viewport,scope,rodSurface}={}){
  if(!r||typeof viewport?.getBoundingClientRect!=='function'||typeof scope!=='function'||
     !['canInspect','begin','leave','active','interactive','cancel','update','orbit'].every(k=>typeof inspector?.[k]==='function'))return null;
  let panel=null,shown=null,owner=null,held=null,retired=null,returning=false,rodDraw=null;
  const sameBox=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>a[k]===b[k]);
  const sameSurface=(a,b)=>sameBox(a,b)&&a.gl===b.gl&&a.seq===b.seq;
  function rodPresented(view,subject,ok){
   const surface=ok&&inspector.interactive()&&raw()?.rodReady?.()&&rodSurface?.();
   if(!surface||r.session?.getState()!==subject||!sameBox(surface,box())){
    rodDraw=null;if(held?.travel)drop(true);return;
   }
   rodDraw={view,subject,surface};
  }
  function ownsTravel(){
   if(!held?.travel||!raw()?.rodReady?.()||r.session?.getState()!==held.subject)return false;
   const b=box();
   return rodDraw&&sameSurface(rodDraw.surface,rodSurface?.())&&sameBox(rodDraw.surface,b)&&!dimensions(b,raw()).blocked;
  }
  const raw=()=>r.controls;
  function allowed(s,p=raw()){
   return s?.room===r&&s.atBench===true&&!s.busy&&!s.traveling&&!s.inputBusy&&s.visible!==false&&
      viewport.isConnected!==false&&p?.element?.hidden===false&&p.element.isConnected!==false&&
      typeof p.setInspection==='function';
  }
  function publish(p,available,active,blocked=false){
   if(panel&&panel!==p){panel.setInspection({available:false,active:false});shown=null;}
   panel=typeof p?.setInspection==='function'?p:null;
   if(!panel)return;
   if(shown?.available===available&&shown?.active===active&&(shown?.blocked===true)===blocked)return;
   panel.setInspection(shown=blocked?{available,active,blocked:true}:{available,active});
  }
  function drop(remember){
   if(!held)return;
   const {id}=held;held=null;
   if(remember)retired=id;
   try{if(viewport.hasPointerCapture?.(id))viewport.releasePointerCapture?.(id);}catch(_){}
  }
  function resetInspection(){drop(true);rodDraw=null;owner=null;returning=false;inspector.cancel();}
  function cancel(){
   resetInspection();
   // Remove availability first on an exceptional exit, so a stale dock
   // cannot return focus to a prior room, modal or hidden canvas.
   publish(raw(),false,false);return null;
  }
  const consume=(e)=>{if(e?.cancelable!==false)e?.preventDefault?.();return true;};
  const box=()=>viewport.getBoundingClientRect();
  function dimensions(b,p){
   const {width,height,top}=b||{};
   if(![width,height,top].every(Number.isFinite)||width<30||height<30)return {};
   // Use actual view/dock geometry, not a new canvas or projected guess. The
   // original CSS has a higher compact status badge but a bottom dock on all
   // sizes; a bottom status badge does not consume near-view headroom.
   const short=width>=320&&width<=650&&height>=390&&height<=600;
   const parent=viewport.parentElement,
     tools=parent?.querySelector?.('.topbar')?.getBoundingClientRect?.(),
     badge=parent?.querySelector?.('.statusWidget')?.getBoundingClientRect?.(),
     dock=p?.element?.getBoundingClientRect?.();
   const stableTop=short?105:80;
   const topEdge=rect=>Number.isFinite(rect?.bottom)&&rect.bottom-top>0&&rect.bottom-top<=Math.min(155,height*.36)?
      Math.ceil(rect.bottom-top)+6:0;
   const upper=Math.max(stableTop,topEdge(tools),topEdge(badge));
   // The original short dock is bottom 62, with roughly 121 px of controls
   // plus a gap. Give its worst ordinary line wrap a few reserved pixels;
   // longer actual docks take priority. Other CSS follows measured height.
   const guess=height-(short?190:175);
   // A dock that nearly touches the tools is more obstructive, not absent.
   // Only a box outside the viewport (or unavailable measurement) can be ignored.
   const actual=Number.isFinite(dock?.top)&&Number.isFinite(dock?.bottom)&&
      dock.bottom>Math.max(top,dock.top)&&dock.top<top+height?Math.floor(dock.top-top)-6:Infinity;
   const lower=Math.min(guess,actual);
   const safeRegion=width>=290&&lower-upper>=65?
      {left:9,right:width-9,top:upper,bottom:lower}:null;
   // Only a complete, horizontally intersecting measured dock may forbid
   // fallback. Unknown or unavailable layout retains the original behavior.
   const known=Number.isFinite(actual)&&[b.left,dock?.left,dock?.right,dock?.width,dock?.height].every(Number.isFinite)&&
      dock.width>0&&dock.height>0&&Math.abs(dock.right-dock.left-dock.width)<1&&Math.abs(dock.bottom-dock.top-dock.height)<1&&
      dock.right>Math.max(b.left,dock.left)&&dock.left<b.left+width;
   return known&&!safeRegion?{width,height,safeRegion,blocked:true}:{width,height,safeRegion};
  }
  const snapshot=()=>r.session?.getState()?.solution;
  function request(wanted){
   if(wanted!==true&&wanted!==false)return false;
   const s=scope(),p=raw();
   if(wanted){
    if(inspector.active()||!allowed(s,p)||!inspector.canInspect())return false;
    const layout=dimensions(box(),p);
    if(layout.blocked){publish(p,true,false,true);return false;}
    if(!inspector.begin({solution:snapshot(),...layout}))return false;
    owner=p;returning=false;publish(p,true,true);return true;
   }
   if(!inspector.active())return false;
   if(owner!==p||!allowed(s,p)){cancel();return false;}
   if(!inspector.leave())return false;
   returning=true;drop(true);rodDraw=null;return true;
  }
  function frame(dt){
   const s=scope(),p=raw(),active=inspector.active();
   if(active&&(owner!==p||!allowed(s,p)))return cancel();
   const permitted=allowed(s,p),available=permitted&&inspector.canInspect(),layout=permitted?dimensions(box(),p):{};
   if(layout.blocked){
    if(active)resetInspection();
    publish(p,available,false,available);return null;
   }
   if(!active){owner=null;rodDraw=null;returning=false;publish(p,available,false);return null;}
   // Hold the lens while the evidence fits. If a growing shadow would
   // leave the screen or go behind the dock, resume the original safe fit,
   // retaining the centimetre gain and initial touch reference of this pull.
   let rodRefit=false;
   if(held?.travel){
    if(!ownsTravel()||!available){drop(true);rodDraw=null;}
    else if(!held.refit&&inspector.rodFits?.(rodDraw.view,snapshot()))return rodDraw.view;
    else{held.refit=true;rodRefit=true;}
   }
   const camera=inspector.update(dt,{solution:snapshot(),...layout,...(rodRefit?{rodRefit:true}:{})});
   if(!inspector.active()){
    // Normal completion is the only time the existing dock may restore focus.
    // Remove availability on a hard/invalid update before clearing active.
    const stillAvailable=returning&&available&&inspector.canInspect();
    owner=null;returning=false;drop(true);publish(p,stillAvailable,false);return null;
   }
   publish(p,available,true);return camera;
  }
  function keyDown(e){
   if(!inspector.active())return false;
   if(e?.defaultPrevented)return true; // do not send a nested consumed event onward
   if(e?.altKey||e?.metaKey||e?.ctrlKey)return false;
   const k=String(e?.key||'').toLowerCase(),p=raw();
   if(owner!==p||!allowed(scope(),p)){cancel();return k==='escape'?consume(e):false;}
   if(k==='escape'){
    if(!p.backInspection?.())request(false);
    return consume(e);
   }
   if(!keys.has(k))return false;
   // Keep native input and button arrows, but do not forward the same event
   // to the walking controller. Nested Escape has already been consumed.
   if(p?.element?.contains?.(e.target)||e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return true;
   if(inspector.interactive()&&turn[k]){
    if(held?.travel)drop(true);rodDraw=null;inspector.orbit(...turn[k]);
   }
   return consume(e);
  }
  function competingRod(e){
   if(!held?.travel||!Number.isInteger(e?.pointerId)||e.pointerId===held.id)return false;
   drop(true);rodDraw=null;return true;
  }
  function pointerDown(e){
   // A genuinely new press with a reused mouse ID belongs to the new context.
   if(retired===e?.pointerId&&e.isPrimary===true&&e.button===0)retired=null;
   if(!inspector.active())return false;
   if(owner!==raw()||!allowed(scope())){cancel();return consume(e);}
   const b=box();
   if(dimensions(b,raw()).blocked){resetInspection();publish(raw(),true,false,true);return consume(e);}
   if(competingRod(e)||held||!inspector.interactive()||e?.isPrimary!==true||e.button!==0||
      (e.buttons!==undefined&&e.buttons!==1)||!Number.isInteger(e.pointerId)||
      ![e.clientX,e.clientY,b.left,b.top,b.width,b.height].every(Number.isFinite)||
      e.clientX<b.left||e.clientX>=b.left+b.width||e.clientY<b.top||e.clientY>=b.top+b.height||
      typeof viewport.setPointerCapture!=='function')return consume(e);
   try{viewport.setPointerCapture(e.pointerId);}catch(_){return consume(e);}
   if(!viewport.hasPointerCapture?.(e.pointerId))return consume(e);
   // Missing event metadata in older orbit-only hosts never grants access
   // to the physical rod. Real native contact has all three fields.
   const full=e.buttons===1&&typeof e.pointerType==='string'&&e.pointerType.length>0&&Number.isFinite(e.timeStamp);
   held={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,full,type:e.pointerType,
     time:Number.isFinite(e.timeStamp)?e.timeStamp:null};
   const subject=r.session?.getState(),surface=rodDraw&&rodSurface?.();
   const range=r.session?.controls?.rodCm;
   if(full&&rodDraw&&raw()?.rodReady?.()&&typeof raw().adjustRod==='function'&&Number.isFinite(range?.min)&&Number.isFinite(range.max)&&
      subject===rodDraw.subject&&sameSurface(rodDraw.surface,surface)&&sameBox(surface,b)){
    const travel=inspector.rodGrip?.(rodDraw.view,b,e.clientX,e.clientY);
    if(travel){held.travel=travel;held.subject=subject;held.startHeight=subject.params.rodCm;}
   }
   return consume(e);
  }
  // Last measured contact is part of the same physical adjustment. Keep
  // its projection/threshold and exact owner/receipt; a terminal sideways
  // sweep cannot also move the camera.
  function rodSample(dx,dy,ending=false){
   const {dx:ux,dy:uy,norm}=held.travel,along=dx*ux+dy*uy,across=dx*uy-dy*ux;
   if(!held.moved&&Math.abs(across)>Math.max(SLACK*Math.sqrt(norm),1.7*Math.abs(along))){
    if(ending)return true;
    // A sideways sweep on brass still orbits rather than nudging its height.
    delete held.travel;return false;
   }
   if(!held.moved&&Math.abs(along)<2.75*Math.sqrt(norm))return true;
   held.moved=true;
   const range=r.session?.controls?.rodCm,goal=clamp(Math.round(held.startHeight+along/norm),range.min,range.max);
   if(goal!==held.subject.params.rodCm){
    if(!raw().adjustRod(goal)){drop(true);return true;}
    held.subject=r.session.getState();
   }
   return true;
  }
  function pointerMove(e){
   if(!inspector.active())return retired===e?.pointerId?consume(e):false;
   if(owner!==raw()||!allowed(scope())){cancel();return consume(e);}
   if(!held||held.id!==e?.pointerId||!inspector.interactive()||
      ![e.clientX,e.clientY].every(Number.isFinite))return consume(e);
   // A queued older sample cannot disown a newer capture with the same ID.
   if(held.time!==null&&Number.isFinite(e.timeStamp)&&e.timeStamp<held.time)return consume(e);
   const owned=viewport.hasPointerCapture?.(held.id)&&(held.full?
     e.isPrimary===true&&e.buttons===1&&(e.button===-1||e.button===0)&&
       e.pointerType===held.type&&Number.isFinite(e.timeStamp):
     (e.isPrimary===undefined||e.isPrimary===true)&&(e.buttons===undefined||e.buttons===1)&&
       (e.button===undefined||e.button===-1||e.button===0)&&
       (held.type===undefined||e.pointerType===held.type));
   if(!owned){drop(true);rodDraw=null;return consume(e);}
   if(Number.isFinite(e.timeStamp))held.time=e.timeStamp;
   let dx=e.clientX-held.x,dy=e.clientY-held.y;
   if(held.travel){
    if(!ownsTravel()){drop(true);return consume(e);}
    if(rodSample(dx,dy))return consume(e);
   }
   if(!held.moved){
    const len=Math.hypot(dx,dy);
    if(len<=SLACK)return consume(e);
    const keep=(len-SLACK)/len;dx*=keep;dy*=keep;held.moved=true;
   }
   held.x=e.clientX;held.y=e.clientY;
   if(dx||dy)inspector.orbit(clamp(-dx*RAD,-MAX_YAW,MAX_YAW),clamp(dy*RAD,-MAX_PITCH,MAX_PITCH));
   return consume(e);
  }
  function pointerEnd(e){
   if(!Number.isInteger(e?.pointerId))return inspector.active()?consume(e):false;
   if(held?.id===e?.pointerId){
    if(held.time!==null&&Number.isFinite(e.timeStamp)&&e.timeStamp<held.time)return consume(e);
    // Pointerup can carry the last real movement even if no pointermove
    // arrives at that location. The existing captured rod lease (not a new
    // target, record or orbit) is the sole owner of this final sample.
    if(e.type==='pointerup'&&held.full&&held.travel&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
       e.pointerType===held.type&&Number.isFinite(e.timeStamp)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
       viewport.hasPointerCapture?.(held.id)&&inspector.active()&&inspector.interactive()&&owner===raw()&&allowed(scope())&&ownsTravel()){
     rodSample(e.clientX-held.x,e.clientY-held.y,true);
    }
    drop(e.type==='lostpointercapture');return consume(e);
   }
   if(retired===e?.pointerId){if(e.type!=='lostpointercapture')retired=null;return consume(e);}
   return inspector.active()?consume(e):false;
  }
  function resize(){drop(true);rodDraw=null;}
  return Object.freeze({request,frame,rodPresented,competingRod,active:()=>inspector.active(),keyDown,pointerDown,pointerMove,pointerEnd,resize,cancel});
 }
 return Object.freeze({create});
});
