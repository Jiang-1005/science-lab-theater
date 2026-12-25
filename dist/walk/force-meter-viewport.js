/* Host-owned frame handshake for the original force-meter lens. No renderer, clock or model actions. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterViewport=api;})(globalThis,function(){
 'use strict';
 const F=Object.freeze, MODES=F(['whole','scale','local-zero','local-mid','local-end']),EMPTY=F([]), SIDES=new Set(['front','back']);
 const arrows={arrowleft:[-.18,0],arrowright:[.18,0],arrowup:[0,.12],arrowdown:[0,-.12]};
 const walkKeys=new Set(['w','a','s','d','e','shift','home','f','b',...Object.keys(arrows)]);
 const box=n=>n?.getBoundingClientRect?.(), valid=r=>r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;
 function visible(n){
  if(!n||n.isConnected===false)return false;
  for(let k=n;k;k=k.parentElement)if(k.hidden)return false;
  const s=n.ownerDocument?.defaultView?.getComputedStyle?.(n);
  return !s||s.display!=='none'&&s.visibility!=='hidden'&&s.visibility!=='collapse'&&s.opacity!=='0';
 }
 function measure(viewport,panel){
  const viewportRect=box(viewport);if(!valid(viewportRect))return null;
  const {left:x,top:y,width,height}=viewportRect,rect=F({left:x,top:y,width,height});
  const fail=()=>({width,height,rect,safeRegion:null}),dock=visible(panel)?box(panel):null;
  if(!valid(dock))return fail();
  const left=9,right=width-9,pad=6,host=viewport.parentElement,at=q=>host?.querySelector?.(q);
  function span(r,to=right){
   if(!valid(r)||r.left+r.width<=x+left||r.left>=x+to||r.top+r.height<=y||r.top>=y+height)return null;
   return {top:Math.max(0,r.top-y),bottom:Math.min(height,r.top+r.height-y)};
  }
  const d=span(dock);if(!d)return fail();
  const hud=['.topbar','.statusWidget','.movement','#enter-hall','#stop-travel','.keys'].map(q=>{const n=at(q);return visible(n)?box(n):null;});
  const side=8,edge=Math.floor(dock.left-x-side),trailing=width-(dock.left+dock.width-x);
  if(width>height&&height<=440&&trailing>=0&&trailing<=18&&edge-left>=70){
   const bands=hud.map(r=>span(r,edge)).filter(Boolean).sort((a,b)=>a.top-b.top);
   let y0=9,best=null;
   function mark(y1){if(y1-y0>=65&&(!best||y1-y0>best.bottom-best.top))best={left,right:edge,top:y0,bottom:y1};}
   for(const b of bands){mark(Math.min(height-9,Math.floor(b.top-side)));y0=Math.max(y0,Math.ceil(b.bottom+side));}
   mark(height-9);if(best)return {width,height,rect,safeRegion:best};
  }
  const [bar,badge,...lower]=hud.map(r=>span(r));
  let top=Math.max(9,(bar?.bottom??0)+pad),bottom=Math.min(height-9,d.top-pad);
  if(badge){if(badge.bottom<=height*.52)top=Math.max(top,badge.bottom+pad);else bottom=Math.min(bottom,badge.top-pad);}
  for(const b of lower)if(b)bottom=Math.min(bottom,b.top-pad);
  top=Math.ceil(top);bottom=Math.floor(bottom);
  return {width,height,rect,safeRegion:right-left>=70&&bottom-top>=65?{left,right,top,bottom}:null};
 }
 function geometryKey(f){
  const r=f?.rect,s=f?.safeRegion;return r&&s?[r.left,r.top,r.width,r.height,s.left,s.right,s.top,s.bottom].join('|'):null;
 }
 function create(options={}){
  const {station,inspector,viewport,scope,cancelGrab}=options||{};
  if(!station||typeof scope!=='function'||typeof viewport?.getBoundingClientRect!=='function'||
     !['available','begin','setView','orbit','update','measure','camera','phase','leave','cancel','active','interactive'].every(k=>typeof inspector?.[k]==='function'))return null;
  let shown=null,panel=null,owner=null,mode='whole',side='front',leaving=false,opener=null,backFocus=null,key=null;
  let awaiting=null,confirmed=null,last=null;
  const controls=()=>station.controls,doc=()=>viewport.ownerDocument,focus=()=>doc()?.activeElement;
  const canFocus=n=>!!n?.focus&&!n.disabled&&visible(n);
  function scopeNow(){try{return scope();}catch(_){return null;}}
  function allowed(p,s=scopeNow()){
   return s?.room===station&&s.atBench===true&&s.visible!==false&&!s.busy&&!s.traveling&&!s.inputBusy&&!s.menuOpen&&
    doc()?.hidden!==true&&visible(viewport)&&p?.element?.hidden===false&&visible(p.element)&&typeof p.setLens==='function';
  }
  function opticMarker(p,on){
   const el=p?.element;if(!el)return;
   if(on){if(el.getAttribute('data-force-optics')!=='true')el.setAttribute('data-force-optics','true');}
   else if(el.getAttribute('data-force-optics')!==null)el.removeAttribute('data-force-optics');
  }
  function publish(p,available=EMPTY,waiting=false){
   const n=typeof p?.setLens==='function'?p:null;
   if(panel!==n){if(panel){opticMarker(panel,false);if(visible(panel.element))panel.setLens({mode:'whole',side:'front',active:false,available:EMPTY,busy:false});}panel=n;shown=null;}
   if(!panel)return;
   const active=inspector.active()&&p===owner;opticMarker(panel,active);
   const sig=[mode,side,active,waiting,...available].join('|');
   if(shown===sig)return;shown=sig;
   panel.setLens({mode,side,active,available,busy:waiting});
  }
  function availability(f){
   if(!f?.safeRegion)return EMPTY;
   const ok=inspector.available(f);
   return Array.isArray(ok)&&ok.includes('whole')?MODES.filter(m=>ok.includes(m)):EMPTY;
  }
  const invalidate=()=>{awaiting=confirmed=null;};
  function reset(){
   invalidate();inspector.cancel();owner=opener=backFocus=key=last=null;
   mode='whole';side='front';leaving=false;
  }
  function cancel(){const active=inspector.active();reset();publish(controls());return active;}
  function settle(p){
   const restore=leaving&&p===owner&&backFocus===focus()&&canFocus(opener),target=restore?opener:null;
   reset();opticMarker(p,false);publish(p,availability(measure(viewport,p.element)));
   if(canFocus(target))target.focus({preventScroll:true});
  }
  function resize(){invalidate();key=null;}
  function returnToWalk(){
   const p=controls(),s=scopeNow();
   if(!inspector.active()||p!==owner||leaving||!allowed(p,s)||s.grabbing||!inspector.leave())return false;
   invalidate();backFocus=focus();leaving=true;publish(p,availability(measure(viewport,p.element)),true);return true;
  }
  function request(which,wantSide){
   if(!MODES.includes(which)||(wantSide!==undefined&&!SIDES.has(wantSide)))return false;
   const p=controls(),s=scopeNow(),was=inspector.active();
   if(!allowed(p,s)||s.grabbing||leaving||(was&&p!==owner))return false;
   const f=measure(viewport,p.element),options=availability(f);
   if(!options.includes(which))return false;
   // Sync only the geometry of the existing lens (zero elapsed); reject a
   // newly unsafe current viewport rather than perform a hidden alternative.
   if(was&&(!inspector.interactive()||!options.includes(mode)))return false;
   if(was&&geometryKey(f)!==key&&(!inspector.update(0,f)||!inspector.interactive()))return false;
   if(was&&which===mode&&(wantSide===undefined||(mode!=='whole'&&wantSide===side)))return false;
   const nextSide=wantSide??(was&&mode==='whole'&&Number.isFinite(inspector.measure()?.yaw)?
    (Math.cos(inspector.measure().yaw)<0?'back':'front'):side);
   const accepted=was?inspector.setView(which,which==='whole'&&wantSide===undefined?undefined:nextSide):inspector.begin({...f,view:which,side:nextSide});
   if(!accepted)return false;
   invalidate();if(!was)opener=focus();owner=p;mode=which;side=nextSide;key=geometryKey(f);
   publish(p,options,!inspector.interactive());return true;
  }
  function frame(dt){
   invalidate();const p=controls(),s=scopeNow(),active=inspector.active();
   if(!allowed(p,s)||(active&&p!==owner)){cancel();return null;}
   // A previously accepted scope change has published its actual DOM state.
   // Fit the real current rectangles rather than a guess of a collapsed dock.
   const f=measure(viewport,p.element),k=geometryKey(f),options=availability(f);
   if(!active){last=null;publish(p,options,false);return null;}
   if(!k||!options.includes(mode)){settle(p);return null;}
   const drawn=inspector.update(dt,f);key=k;
   if(!drawn||!inspector.active()){settle(p);return null;}
   last=drawn;publish(p,options,!inspector.interactive()||s.grabbing===true);
   const native=inspector.measure();
   if(!s.grabbing&&!leaving&&inspector.interactive()&&native?.readingPermitted===true&&
      native.view===mode&&native.side===side&&drawn.isOrthographicCamera&&p===owner){
    const ticket=F({});awaiting={ticket,camera:drawn,p,key:k,view:mode,side,rect:f.rect,safeRegion:F({...f.safeRegion})};
   }
   return drawn;
  }
  function live(receipt){
   const p=controls(),s=scopeNow();
   return receipt&&p===receipt.p&&p===owner&&!s?.grabbing&&allowed(p,s)&&inspector.interactive()&&!leaving&&
     inspector.camera()===receipt.camera&&mode===receipt.view&&side===receipt.side&&geometryKey(measure(viewport,p.element))===receipt.key;
  }
  function confirmDraw(camera,ticket,visibleReading){
   const receipt=awaiting;
   if(!receipt||camera!==receipt.camera||ticket!==receipt.ticket)return null;
   awaiting=null;if(!live(receipt))return null;
   // The host knows the actual rendered needle and neighboring original
   // divisions. Our optics permit never stands in for that scene evidence.
   const payload=F({camera,mode:receipt.view,side:receipt.side,rect:receipt.rect,safeRegion:receipt.safeRegion});
   let shown=false;try{shown=typeof visibleReading==='function'?visibleReading(payload)===true:visibleReading===true;}catch(_){}
   const permitted=shown&&live(receipt);confirmed=permitted?receipt:null;
   return F({...payload,readingPermitted:permitted});
  }
  function readingPermitted(){if(live(confirmed))return true;confirmed=null;return false;}
  const consumed=e=>{if(e?.cancelable!==false)e?.preventDefault?.();return true;};
  function orbit(a,b=0){
   const p=controls(),s=scopeNow();
   if(mode!=='whole'||!inspector.interactive()||!allowed(p,s)||p!==owner||s.grabbing||!inspector.orbit(a,b))return false;
   invalidate();return true;
  }
  function keyDown(e){
   if(!inspector.active())return false;
   if(e?.defaultPrevented)return true;
   if(e?.metaKey||e?.ctrlKey||e?.altKey)return false;
   const p=controls(),s=scopeNow(),k=String(e?.key||'').toLowerCase();
   if(!allowed(p,s)||p!==owner){cancel();return k==='escape'?consumed(e):false;}
   if(k==='escape'){
    if(s.grabbing){invalidate();cancelGrab?.();return consumed(e);}
    if(!leaving){if(mode==='whole'||!inspector.interactive())returnToWalk();else request('whole');}return consumed(e);
   }
   if(!walkKeys.has(k))return false;
   if(p.element.contains?.(e.target)||e.target?.matches?.('input,select,textarea,button,a,[contenteditable]'))return true;
   if(!s.grabbing&&inspector.interactive()){
    if(k==='home'||k==='f')request(mode,'front');
    else if(k==='b')request(mode,'back');
    else if(arrows[k])orbit(...arrows[k]);
   }
   return consumed(e);
  }
  function grabFrame(){
   const p=controls(),f=measure(viewport,p?.element);
   return mode==='whole'&&p===owner&&last&&inspector.camera()===last&&inspector.interactive()&&!leaving&&
     allowed(p)&&key&&key===geometryKey(f)?{camera:last,rect:f.rect,safeRegion:f.safeRegion,view:mode,steady:true}:null;
  }
  return F({camera:()=>last,frame,request,returnToWalk,cancel,keyDown,resize,active:()=>inspector.active(),orbit,grabFrame,
   ticket:()=>awaiting?.ticket??null,confirmDraw,readingPermitted});
 }
 return F({create,measure});
});
