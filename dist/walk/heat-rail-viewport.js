/* Heat rail near-view lifecycle; the walk host owns all draws and clock ticks. */
(function(g,f){
 'use strict';
 const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceHeatRailViewport=api;
})(globalThis,function(){
 'use strict';
 const keys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','e','home']);
 const turns={arrowleft:[-.18,0],arrowright:[.18,0],arrowup:[0,.12],arrowdown:[0,-.12]};
 const pad=6,slop=4,rad=Math.PI/360,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const valid=r=>r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;
 const box=n=>n?.getBoundingClientRect?.();
 function visible(node){
  if(!node||node.isConnected===false)return false;
  for(let n=node;n;n=n.parentElement)if(n.hidden)return false;
  const s=node.ownerDocument?.defaultView?.getComputedStyle?.(node);
  return !s||(s.display!=='none'&&!['hidden','collapse'].includes(s.visibility)&&s.opacity!=='0');
 }
 function measure(viewport,panel){
  const base=box(viewport);
  if(!valid(base))return {};
  const {left:x,top:y,width,height}=base,dock=visible(panel)?box(panel):null;
  if(!valid(dock))return {width,height,safeRegion:null};
  const host=viewport.parentElement,at=q=>host?.querySelector?.(q);
  const left=9,right=width-9;
  function part(r,rgt=right){
   if(!valid(r)||r.left+r.width<=x+left||r.left>=x+rgt||r.top+r.height<=y||r.top>=y+height)return null;
   return {top:Math.max(0,r.top-y),bottom:Math.min(height,r.top+r.height-y)};
  }
  const actual=part(dock);
  if(!actual)return {width,height,safeRegion:null};
  const take=q=>{const el=at(q);return visible(el)?box(el):null;};
  const [head,badge,...lowers]=['.topbar','.statusWidget','.movement','#enter-hall','#stop-travel','.keys'].map(take);
  // A physically right-parked dock in short landscape reserves its own
  // strip, not the entire height below its top. Find the tallest clear band
  // in the remaining leading strip; HUD entirely to its right is irrelevant.
  const sidePad=8,sideRight=Math.floor(dock.left-x-sidePad),trailing=width-(dock.left+dock.width-x);
  if(width>height&&height<=440&&trailing>=0&&trailing<=2*left&&sideRight-left>=70){
   const spans=[head,badge,...lowers].map(r=>part(r,sideRight)).filter(Boolean).sort((a,b)=>a.top-b.top);
   let top=left,best=null;
   const accept=bottom=>{if(bottom-top>=65&&(!best||bottom-top>best.bottom-best.top))best={left,right:sideRight,top,bottom};};
   for(const span of spans){
    accept(Math.min(height-left,Math.floor(span.top-sidePad)));
    top=Math.max(top,Math.ceil(span.bottom+sidePad));
   }
   accept(height-left);
   if(best)return {width,height,safeRegion:best};
  }
  const bar=part(head),status=part(badge);
  let top=Math.max(9,(bar?.bottom??0)+pad),bottom=Math.min(height-9,actual.top-pad);
  if(status){
   if(status.bottom<=height*.52)top=Math.max(top,status.bottom+pad);
   else bottom=Math.min(bottom,status.top-pad);
  }
  // The full-width positioning container is transparent; reserve only
  // visible navigation and bottom plaques that physically overlap the lane.
  for(const r of lowers){
   const item=part(r);if(item)bottom=Math.min(bottom,item.top-pad);
  }
  // No inferred free area if fonts, newly opened fields, or phone chrome
  // have consumed it. The ordinary walker is the safe fallback.
  top=Math.ceil(top);bottom=Math.floor(bottom);
  const safeRegion=right-left>=70&&bottom-top>=65?{left,right,top,bottom}:null;
  return {width,height,safeRegion};
 }
 function create({station,inspector,viewport,scope,prepareProbe}={}){
  if(!station||typeof scope!=='function'||typeof viewport?.getBoundingClientRect!=='function'||
     !['canInspect','begin','update','camera','dragBasis','orbit','setView','leave','cancel','active','interactive','phase'].every(k=>typeof inspector?.[k]==='function'))return null;
  let panel=null,shown=null,owner=null,held=null,returning=false,focusFrom=null,measuredKey=null;
  const keyOf=size=>[size?.width,size?.height,...Object.values(size?.safeRegion||{})].join('|');
  const retired=new Set();
  const controls=()=>station.controls;
  const allowed=(p,s=scope())=>s?.room===station&&s.atBench===true&&s.visible!==false&&
    !s.busy&&!s.traveling&&!s.inputBusy&&!s.menuOpen&&viewport.isConnected!==false&&
    p?.element?.hidden===false&&visible(p.element)&&typeof p.setInspection==='function';
  function publish(p,available,active,returning=false){
   if(panel&&panel!==p){panel.setInspection({available:false,active:false,returning:false});shown=null;}
   panel=typeof p?.setInspection==='function'?p:null;if(!panel)return;
   const endAvailable=active&&inspector.endAvailable?.()===true,endActive=active&&inspector.endsActive?.()===true;
   if(shown?.available===available&&shown?.active===active&&shown?.returning===returning&&shown?.endAvailable===endAvailable&&shown?.endActive===endActive)return;
   panel.setInspection(shown={available,active,returning,endAvailable,endActive});
  }
  const focus=()=>viewport.ownerDocument?.activeElement;
  function remember(id){
   retired.add(id);if(retired.size>8)retired.delete(retired.values().next().value);
  }
  function drop(late){
   if(!held)return false;
   const {id,probe}=held;held=null;
   if(late)remember(id);
   try{probe?.cancel?.();}catch(_){}finally{
    try{if(viewport.hasPointerCapture?.(id))viewport.releasePointerCapture?.(id);}catch(_){}
   }
   return true;
  }
  function cancel(){
   const changed=drop(true)||inspector.active();
   inspector.cancel();owner=null;returning=false;focusFrom=null;measuredKey=null;
   publish(controls(),false,false);return changed;
  }
  function request(wanted){
   if(wanted!==true&&wanted!==false)return false;
   const p=controls();
   if(wanted){
    if(inspector.active()||!allowed(p)||!inspector.canInspect())return false;
    const size=measure(viewport,p.element);
    if(!size.safeRegion||!inspector.begin(size))return false;
    owner=p;returning=false;focusFrom=null;measuredKey=keyOf(size);publish(p,true,true);return true;
   }
   if(!inspector.active())return false;
   if(p!==owner||!allowed(p)){cancel();return false;}
   // Also applies to an Escape handled first by the closed native dock.
   // End the gesture; do not apply a terminal value or start leaving yet.
   if(drop(true))return true;
   if(returning||!inspector.leave())return false;
   returning=true;focusFrom=focus();publish(p,true,true,true);return true;
  }
  function frame(dt){
   const p=controls(),s=scope(),active=inspector.active();
   if(active&&(p!==owner||!allowed(p,s))){cancel();return null;}
   const scoped=allowed(p,s),size=scoped?measure(viewport,p.element):null;
   const available=!!size?.safeRegion&&inspector.canInspect();
   if(!active){publish(p,available,false);return null;}
   if(!available){cancel();return null;}
   const nextKey=keyOf(size);if(measuredKey!==nextKey){drop(true);measuredKey=nextKey;}
   const view=inspector.update(dt,size);
   if(!view||!inspector.active()){
    const normal=returning&&p===owner&&allowed(p);
    const restore=normal&&focusFrom===focus();
    const opener=restore?p?.element?.querySelector?.('[data-heat-action="inspect"]'):null;
    owner=null;returning=false;focusFrom=null;measuredKey=null;drop(true);publish(p,normal,false);
    if(opener?.isConnected!==false&&opener?.hidden===false)opener.focus({preventScroll:true});
    return null;
   }
   publish(p,true,true,returning);return view;
  }
  const consumed=e=>{if(e?.cancelable!==false)e?.preventDefault?.();return true;};
  function keyDown(e){
   if(!inspector.active())return false;
   if(e?.defaultPrevented)return true;
   if(e?.metaKey||e?.ctrlKey||e?.altKey)return false;
   const k=String(e?.key||'').toLowerCase(),p=controls();
   if(p!==owner||!allowed(p)){cancel();return k==='escape'?consumed(e):false;}
   if(k==='escape'){
    if(!drop(true)&&!returning&&!p.backInspection?.())request(false);
    return consumed(e);
   }
   if(!keys.has(k))return false;
   if(p.element.contains?.(e.target)||e.target?.matches?.('input,select,textarea,button,a,[contenteditable]'))return true;
   if(inspector.interactive()&&!held){
    if(k==='home')inspector.setView('front');
    else if(turns[k])inspector.orbit(...turns[k]);
   }
   return consumed(e);
  }
  const xy=e=>[e?.clientX,e?.clientY].every(Number.isFinite);
  function pointerDown(e){
   if(held?.probe?.exclusive&&e?.pointerId!==held.id){drop(true);return consumed(e);}
   if(e?.isPrimary===true&&e.button===0)retired.delete(e.pointerId);
   if(!inspector.active())return false;
   if(controls()!==owner||!allowed(owner)){cancel();return consumed(e);}
   const rect=box(viewport);
   if(held||!inspector.interactive()||e?.isPrimary!==true||e.button!==0||!Number.isInteger(e.pointerId)||!xy(e)||
      !valid(rect)||e.clientX<rect.left||e.clientX>=rect.left+rect.width||
      e.clientY<rect.top||e.clientY>=rect.top+rect.height||typeof viewport.setPointerCapture!=='function')return consumed(e);
   try{viewport.setPointerCapture(e.pointerId);}catch(_){return consumed(e);}
   const basis=inspector.dragBasis();
   let probe=null;
   if(basis&&typeof prepareProbe==='function')
    try{probe=prepareProbe({event:e,camera:inspector.camera(),rect,basis})||null;}catch(_){}
   held={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,probe,rect};
   if(owner.element.getAttribute?.('data-heat-panel')!=='probe'&&owner.element.getAttribute?.('data-heat-panel')!=='conditions')
    viewport.focus?.({preventScroll:true});
   return consumed(e);
  }
  function pointerMove(e){
   if(!inspector.active())return retired.has(e?.pointerId)?consumed(e):false;
   if(controls()!==owner||!allowed(owner)){cancel();return consumed(e);}
   if(!held||held.id!==e?.pointerId||!xy(e)||!inspector.interactive())return consumed(e);
   if(held.probe){const moved=held.probe.move?.(e);if(!held.probe.endSelect||moved!=='orbit')return consumed(e);held.probe.cancel?.();held.probe=null;}
   let dx=e.clientX-held.x,dy=e.clientY-held.y;
   if(!held.moved){
    const m=Math.hypot(dx,dy);if(m<=slop)return consumed(e);
    const k=(m-slop)/m;dx*=k;dy*=k;held.moved=true;
   }
   held.x=e.clientX;held.y=e.clientY;
   if(dx||dy)inspector.orbit(clamp(-dx*rad,-.26,.26),clamp(dy*rad,-.18,.18));
   return consumed(e);
  }
  function pointerEnd(e){
   const id=e?.pointerId;
   if(retired.has(id)){if(e.type!=='lostpointercapture')retired.delete(id);return consumed(e);}
   if(held&&id===held.id){
    if(held.probe?.exclusive&&((Number.isFinite(e.timeStamp)&&e.timeStamp<held.probe.at?.())||e.type==='lostpointercapture'&&viewport.hasPointerCapture?.(id)))return consumed(e);
    // Only real successful release at the same mounted owner can commit.
    const prior=held.rect,actual=box(viewport);
    const sameBox=valid(actual)&&['left','top','width','height'].every(k=>actual[k]===prior[k]);
    const clean=e.type==='pointerup'&&controls()===owner&&allowed(owner)&&inspector.interactive()&&xy(e)&&
      sameBox&&keyOf(measure(viewport,owner.element))===measuredKey;
    try{
     if(clean){held.probe?.finish?.(e);if(held)held.probe=null;}
    }finally{drop(e.type!=='pointerup');}
    return consumed(e);
   }
   return inspector.active()?consumed(e):false;
  }
  const resize=()=>drop(true);
  function toggleDial(view){return !!(held?.probe?.exclusive&&viewport.hasPointerCapture?.(held.id)&&allowed(owner)&&controls()===owner&&inspector.interactive()&&inspector.camera()===view&&inspector.toggleDial?.(view));}
  function toggleEnds(want){if(!owner||held&&!held.probe?.endSelect||!allowed(owner)||returning||!inspector.interactive()||!inspector.toggleEnds?.(inspector.camera(),want))return false;publish(owner,true,true);return true;}
  return Object.freeze({request,frame,keyDown,pointerDown,pointerMove,pointerEnd,toggleDial,toggleEnds,endAvailable:()=>inspector.endAvailable?.()===true,endsActive:()=>inspector.endsActive?.()===true,endCamera:()=>inspector.camera(),resize,cancel,active:()=>inspector.active()});
 }
 return Object.freeze({create,measure});
});
