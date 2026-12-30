/* The persistent canvas owns gestures; physics state, drafts and the mode
 * switch belong to the page. This module never reads or writes any input. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LeverBalanceInteraction=api;
})(globalThis,(root)=>{
  'use strict';
  const defaults=Object.freeze({azimuth:339,elevation:23,zoom:1,allowCrop:false});
  const minZoom=.71,maxZoom=9,minimumPinch=12,turnPerPx=.45,keyTurn=12,zoomKey=1.17;
  const clamp=(x,low,high)=>Math.max(low,Math.min(high,x));
  const finite=(x,y)=>Number.isFinite(x)?x:y;
  const equal=(a,b)=>a.azimuth===b.azimuth&&a.elevation===b.elevation&&a.zoom===b.zoom&&a.allowCrop===b.allowCrop;
  const isLoad=id=>id==='a'||id==='b'||id==='c';
  const slop=kind=>kind==='touch'?5:3;
  const eventPoint=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  const cancelDefault=e=>{if(e.cancelable!==false)e.preventDefault?.();};

  function mount(canvas,options={}){
    const {stage,getCamera,onCamera,getMode,getSelected,onSelect,getPosition,getExactPosition,onMove,onUnavailable}=options;
    const orbit=options.orbit??root.BuoyancyOrbit;
    if(!canvas?.addEventListener||!orbit?.turn||!stage?.pick||!stage?.horizontalDelta||
        [getCamera,onCamera,getMode,getPosition,onMove].some(f=>typeof f!=='function'))return null;
    const snapped=finite(options.stepCm,.1),step=snapped>=0?snapped:.1;
    // An orthographic pick goes through several floating-point CSS/world
    // operations. Limit the tie tolerance to rounding noise over this rail.
    const halfStep=step*.5,tieCm=Math.min(halfStep*.5,64*Number.EPSILON*30);
    function normalize(value,fallback=defaults){
      const zoom=clamp(finite(value?.zoom,fallback.zoom),minZoom,maxZoom);
      return orbit.turn({
        azimuth:finite(value?.azimuth,fallback.azimuth),
        elevation:finite(value?.elevation,fallback.elevation),
        zoom,allowCrop:zoom>1&&value?.allowCrop===true
      });
    }
    const home=normalize(options.defaultCamera);
    const read=()=>normalize(getCamera(),home);
    const pointers=new Map();
    let gesture=null,dead=false;
    const wheelOptions={passive:false};
    const originalTouchAction=canvas.style?.touchAction;
    if(canvas.style)canvas.style.touchAction='none';
    const oldTabIndex=canvas.tabIndex;
    const ownTabIndex=oldTabIndex<0&&canvas.hasAttribute?.('tabindex')!==true;
    if(ownTabIndex)canvas.tabIndex=0;

    function currentMode(){
      const value=getMode();
      return value==='orbit'||value==='move'?value:null;
    }
    function setCamera(next,old=read()){
      if(equal(next,old))return false;
      onCamera(next);
      return true;
    }
    function zoomed(camera,ratio){
      const zoom=clamp(camera.zoom*ratio,minZoom,maxZoom);
      return {...camera,zoom,allowCrop:zoom>1};
    }
    function zoomBy(ratio){
      if(dead||pointers.size||!Number.isFinite(ratio)||ratio<=0||!currentMode())return false;
      const camera=read();
      return setCamera(zoomed(camera,ratio),camera);
    }
    function turn(yaw=0,pitch=0){
      if(dead||pointers.size||!currentMode()||!Number.isFinite(yaw)||!Number.isFinite(pitch))return false;
      const camera=read();
      return setCamera(orbit.turn(camera,yaw,pitch),camera);
    }
    function reset(){
      if(dead||!currentMode())return false;
      cancel(false);
      const changed=setCamera({...home});
      options.onReset?.();
      return changed;
    }
    function capture(id){
      try{
        if(typeof canvas.setPointerCapture!=='function')return false;
        canvas.setPointerCapture(id);
        return true;
      }catch(_){return false;}
    }
    // A physical carriage has one primary contact. A chord (including a
    // barrel-button release that leaves the tip down) retires that lease;
    // an apparently clean final sample cannot move the original mass.
    const primaryPressedAlone=e=>(!Number.isInteger(e.button)||e.button<=0)&&
      (!Number.isInteger(e.buttons)||e.buttons===1);
    function slideOwned(e,p,ending=false){
      if(canvas.hasPointerCapture?.(p.id)===false||e.isPrimary===false||e.pointerType&&e.pointerType!==p.kind)return false;
      if(p.kind!=='mouse'&&p.kind!=='pen')return true;
      if(ending)return (!Number.isInteger(e.button)||e.button===0)&&(!Number.isInteger(e.buttons)||e.buttons===0);
      if(!primaryPressedAlone(e))return false;
      // Pointer coalescing may hide a chord from the dispatched event.
      // Inspect those actual transported samples before changing the torque.
      const samples=e.getCoalescedEvents?.();
      return !samples?.some(v=>!primaryPressedAlone(v));
    }
    function release(id){
      try{
        if(canvas.hasPointerCapture?.(id)!==false)canvas.releasePointerCapture?.(id);
      }catch(_){/* The UA may already have released it. */}
    }
    function settle(g){
      if(!dead&&g?.kind==='slide'&&g.started&&g.usable)options.onSlideEnd?.(g.load);
    }
    function cancel(reframe=true){
      const ids=[...pointers.keys()],ended=gesture;
      gesture=null;pointers.clear();
      for(const id of ids)release(id);
      if(reframe)settle(ended);
    }
    function pointer(e){
      return {id:e.pointerId,x:e.clientX,y:e.clientY,kind:e.pointerType||'mouse'};
    }
    function distance(){
      const [a,b]=pointers.values();
      return b?Math.hypot(a.x-b.x,a.y-b.y):0;
    }
    function nextSingle(){
      const [p]=pointers.values();
      if(!p){gesture=null;return;}
      // After a pinch, the surviving finger starts at its present screen
      // location and angle, rather than jumping back to its old drag anchor.
      gesture={mode:'orbit',kind:'rotate',id:p.id,x:p.x,y:p.y,camera:read(),started:true};
    }
    // The centimetre tangent was measured against this physical screen
    // rectangle. A drawer/scroll can move it without changing clientWidth.
    function footprint(){
      const r=canvas.getBoundingClientRect?.();return r?[r.left,r.top,r.width,r.height]:null;
    }
    function displaced(g){
      if(g?.kind!=='slide'||!g.footprint)return false;
      const now=footprint();
      return !now||now[2]<=0||now[3]<=0||now.some((v,i)=>!Number.isFinite(v)||Math.abs(v-g.footprint[i])>.5);
    }
    // Observe scrolls of any ancestor, but scrolls elsewhere are irrelevant.
    // Also check on move/release for reflows without a scroll/resize event.
    function layoutChange(){
      if(gesture?.massTap&&!gesture.massTap.lease.valid())gesture.massTap=null;
      if(displaced(gesture))cancel(false);
    }
    function clearMassTap(){if(gesture)gesture.massTap=null;}
    function otherContact(){if(gesture?.massTap)clearMassTap();}
    function tapSample(e,t,ending=false){
      return e.isTrusted===true&&e.isPrimary===true&&e.pointerId===t.id&&e.pointerType===t.type&&
        ['mouse','pen','touch'].includes(t.type)&&
        !e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&Number.isFinite(e.timeStamp)&&
        e.timeStamp>=t.time&&e.timeStamp-t.time<=600&&eventPoint(e)&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<slop(t.type)&&
        (ending?e.button===0&&e.buttons===0:(e.button===-1||e.button===0)&&e.buttons===1);
    }
    function massTapOwned(e,t,ending=false){
      if(!t||canvas.hasPointerCapture?.(t.id)!==true||!t.lease.valid()||!tapSample(e,t,ending))return false;
      try{
        return !(e.getCoalescedEvents?.()??[]).some(s=>!tapSample(s,t,ending&&
          s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY&&s.buttons===0));
      }catch(_){return false;}
    }
    function down(e){
      if(gesture?.massTap)clearMassTap();
      if(dead||!eventPoint(e)||pointers.has(e.pointerId)||pointers.size>1||
        (e.pointerType!=='touch'&&e.button!==0))return;
      const mode=currentMode();
      if(!mode)return;
      if(gesture&&gesture.mode!==mode){cancel();return;}
      const p=pointer(e);
      if(gesture){
        if(mode!=='orbit'||p.kind!=='touch'||[...pointers.values()][0].kind!=='touch'||!capture(p.id))return;
        pointers.set(p.id,p);
        gesture={mode,kind:'pinch',distance:Math.max(minimumPinch,distance()),camera:read()};
        cancelDefault(e);
        return;
      }
      if(mode==='move'){
        if(e.isPrimary===false||(p.kind==='mouse'||p.kind==='pen')&&!primaryPressedAlone(e))return;
        const surface=footprint(),id=stage.pick(p.x,p.y);
        if(!isLoad(id))return; // Blank space never secretly rotates or slides anything in this mode.
        const start=getPosition(id);
        if(!Number.isFinite(start)||!capture(p.id)||canvas.hasPointerCapture?.(p.id)===false)return;
        // Freeze the CSS-pixel -> centimetre screen tangent at the grab.
        // Shader/auto-framing changes from one live value cannot feed back
        // into drag sensitivity; this also keeps diagonal views physical.
        const ix=stage.horizontalDelta(p.x,p.y,p.x+1,p.y),
          iy=stage.horizontalDelta(p.x,p.y,p.x,p.y+1),
          usable=Number.isFinite(ix)&&Number.isFinite(iy)&&Math.hypot(ix,iy)>1e-9;
        pointers.set(p.id,p);
        gesture={mode,kind:'slide',id:p.id,load:id,x:p.x,y:p.y,footprint:surface,start,last:start,startExact:getExactPosition?.(id),atStart:true,ix,iy,usable,started:false};
        if(getSelected?.()!==id)onSelect?.(id);
      }else{
        if(e.isPrimary===false&&p.kind!=='touch'||!capture(p.id))return;
        pointers.set(p.id,p);
        gesture={mode,kind:'rotate',id:p.id,x:p.x,y:p.y,camera:read(),started:false};
        const t={id:p.id,type:p.kind,x:p.x,y:p.y,time:e.timeStamp,lease:null};
        if(typeof options.onMassTap==='function'&&e.button===0&&tapSample(e,t)){
          t.lease=stage.beginMassEdit?.(p.x,p.y);
          if(t.lease&&massTapOwned(e,t))gesture.massTap=t;
        }
      }
      try{canvas.focus?.({preventScroll:true});}catch(_){canvas.focus?.();}
      cancelDefault(e);
    }
    function quantize(x){
      if(!step)return clamp(x,-30,30)||0;
      // Both faces must take the same decimal detent at a true midpoint.
      const distance=Math.abs(x),scaled=distance/step,lower=Math.floor(scaled);
      const tie=Math.abs(distance-(lower+.5)*step)<=tieCm;
      const result=Math.sign(x)*(tie?lower+1:Math.round(scaled))*step;
      return Number(clamp(result,-30,30).toFixed(12))||0;
    }
    function update(e,ending=false){
      const p=pointers.get(e.pointerId),g=gesture;
      if(dead||!p||!g)return;
      if(g.massTap&&!massTapOwned(e,g.massTap,ending))g.massTap=null;
      if(displaced(g)){cancel(false);return;}
      if(currentMode()!==g.mode||g.kind==='slide'&&!slideOwned(e,p,ending)){cancel();return;}
      if(!eventPoint(e))return;
      p.x=e.clientX;p.y=e.clientY;
      if(g.kind==='pinch'){
        const d=Math.max(minimumPinch,distance());
        setCamera(zoomed(g.camera,d/g.distance));
        cancelDefault(e);
        return;
      }
      const dx=p.x-g.x,dy=p.y-g.y;
      if(!g.started&&Math.hypot(dx,dy)<slop(p.kind)){cancelDefault(e);return;}
      const justStarted=!g.started;
      g.started=true;
      if(g.kind==='rotate'){
        setCamera(orbit.turn(g.camera,-dx*turnPerPx,dy*turnPerPx));
      }else if(!g.usable){
        if(justStarted)onUnavailable?.('end-on',g.load);
      }else{
        // Position preservation uses the same half-step tie as snapping
        // when a moving gesture comes back towards the original grab.
        const along=dx*g.ix+dy*g.iy, atStart=Math.abs(along)<(step>0?halfStep-tieCm:1e-10);
        const raw=g.start+along, next=atStart?g.start:raw>=30?30:raw<=-30?-30:quantize(raw),
          hardStop=!atStart&&(raw>=30||raw<=-30), exact=hardStop?getExactPosition?.(g.load):null;
        // At an actual end stop, a typed decimal can round to the same
        // Number as ±30 while the exact moment still differs. Commit the
        // real boundary before changing the gesture's exact baseline.
        const needsStop=hardStop&&typeof exact==='string'&&exact!==String(next);
        let settledStop=!needsStop;
        // Cross-rail motion and less than half an axial step do not snap
        // a typed value. Coming back to the grab can restore its exact text.
        if(next!==g.last||(atStart&&!g.atStart)||needsStop){
          const accepted=atStart?onMove(g.load,next,g.startExact):onMove(g.load,next);
          if(accepted!==false){g.last=next;g.atStart=atStart;settledStop=true;}
        }
        // If we passed a hard stop, releasing pressure/sliding back should
        // move immediately. Keep the position at exactly the real end mark.
        if(hardStop&&settledStop&&g.last===next){
          g.x=p.x;g.y=p.y;g.start=next;g.startExact=String(next);g.atStart=true;
        }
      }
      cancelDefault(e);
    }
    function up(e){
      if(!pointers.has(e.pointerId))return;
      update(e,true); // the release point may be the last genuinely delivered sample
      if(!pointers.has(e.pointerId))return;
      const ended=gesture,tap=ended?.massTap;
      const edit=ended?.kind==='rotate'&&!ended.started&&tap&&massTapOwned(e,tap,true)&&tap.lease.hit(e.clientX,e.clientY);
      pointers.delete(e.pointerId);
      if(gesture?.kind==='pinch')nextSingle();
      else gesture=null;
      release(e.pointerId);
      settle(ended);
      if(edit)options.onMassTap(tap.lease.id,tap.type);
    }
    function lost(e){
      if(pointers.has(e.pointerId))cancel(); // retain the last applied value, never fabricate an endpoint
    }
    function wheel(e){
      // Passing over the model between the parameters and page header is
      // still page scroll. Click, drag or tab onto the canvas to zoom it.
      if((canvas.ownerDocument||root.document)?.activeElement!==canvas)return;
      if(dead||pointers.size||currentMode()!=='orbit'||e.ctrlKey||e.altKey||e.metaKey||!Number.isFinite(e.deltaY)||!e.deltaY)return;
      const factor=e.deltaMode===1?16:e.deltaMode===2?(canvas.clientHeight||400):1,
        delta=clamp(e.deltaY*factor,-240,240);
      if(zoomBy(Math.exp(-delta*.0036)))cancelDefault(e);
    }
    function key(e){
      if(dead||e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.key==='Home'&&currentMode()){reset();cancelDefault(e);return;}
      if(pointers.size||currentMode()!=='orbit')return;
      const speed=e.shiftKey?keyTurn*2:keyTurn;
      if(e.key==='ArrowLeft')turn(-speed,0);
      else if(e.key==='ArrowRight')turn(speed,0);
      else if(e.key==='ArrowUp')turn(0,speed);
      else if(e.key==='ArrowDown')turn(0,-speed);
      else if(e.key==='+'||e.key==='=')zoomBy(zoomKey);
      else if(e.key==='-')zoomBy(1/zoomKey);
      else return;
      cancelDefault(e);
    }
    const events=[['pointerdown',down],['pointermove',update],['pointerup',up],['pointercancel',lost],
      ['lostpointercapture',lost],['wheel',wheel,wheelOptions],['keydown',key],['blur',clearMassTap]];
    for(const [type,listener,opt] of events)canvas.addEventListener(type,listener,opt);
    root.addEventListener?.('pointerdown',otherContact,true);
    root.addEventListener?.('scroll',layoutChange,true);
    root.addEventListener?.('resize',layoutChange);
    function destroy(){
      root.removeEventListener?.('pointerdown',otherContact,true);
      root.removeEventListener?.('scroll',layoutChange,true);
      root.removeEventListener?.('resize',layoutChange);
      if(dead)return;
      dead=true;cancel();
      for(const [type,listener,opt] of events)canvas.removeEventListener(type,listener,opt);
      if(canvas.style)canvas.style.touchAction=originalTouchAction??'';
      if(ownTabIndex){
        if(canvas.removeAttribute)canvas.removeAttribute('tabindex');
        else canvas.tabIndex=oldTabIndex;
      }
    }
    return Object.freeze({cancel,destroy,turn,zoomBy,reset,hasPointers:()=>pointers.size>0});
  }
  return Object.freeze({mount,defaults,zoomRange:Object.freeze([minZoom,maxZoom])});
});
