/* Shared orbit and sizing only. Each bench owns its real model and numerical source. */
((root)=>{
  'use strict';
  const bound=(n,a,b)=>Math.max(a,Math.min(b,n));
  function fitRadius(aspect,fov,radius){
    const t=Math.tan(fov*Math.PI/360);
    return radius/(Math.max(.01,Math.min(aspect,1))*t);
  }
  function create({canvas,object,target=[0,1,0],radius=4.6,initial={azimuth:338,elevation:28,zoom:1},onNeeded,onLost,onRestored,T=root.THREE,O=root.BuoyancyOrbit}){
    if(!canvas||!T||!O||!object)return null;
    let r;try{r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'default'});}catch{return null;}
    r.setPixelRatio(Math.min(root.devicePixelRatio||1,1.65));r.outputColorSpace=T.SRGBColorSpace;
    r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.09;
    const scene=new T.Scene();scene.background=new T.Color(0xe9f1ec);
    scene.add(new T.HemisphereLight(0xf5fcff,0xb4b2a5,2.07));
    const daylight=new T.DirectionalLight(0xfff1db,2.22);daylight.position.set(-5,8,6);scene.add(daylight);
    const reflected=new T.DirectionalLight(0xe5f8ff,.76);reflected.position.set(7,3,-8);scene.add(reflected);
    scene.add(object);
    let state={...initial},id=0,active=true,dead=false,w0=0,h0=0;
    const cam=new T.PerspectiveCamera(38,1,.06,140),ptr=new Map();
    const burst=new AbortController(),signal=burst.signal;
    function schedule(){if(active&&!dead&&!id)id=requestAnimationFrame(draw);}
    function draw(stamp){
      id=0;if(!active||dead)return;
      const w=canvas.clientWidth,h=canvas.clientHeight;if(w<2||h<2)return;
      if(w!==w0||h!==h0){r.setSize(w,h,false);w0=w;h0=h;}
      cam.aspect=w/h;const q=O.pose(state,target,fitRadius(cam.aspect,cam.fov,radius)/state.zoom);
      cam.position.fromArray(q.position);cam.up.fromArray(q.up);cam.lookAt(...target);cam.updateProjectionMatrix();cam.updateMatrixWorld();
      const result=onNeeded?.(stamp);
      // Optional receipt for a visual observation clock. Existing benches
      // returning a boolean keep their original viewport contract.
      if(result&&typeof result.afterFrame==='function'){
        const fullFrame=()=>{
          const gl=r.getContext?.();
          return !!gl&&!gl.isContextLost?.()&&!r.getRenderTarget?.()&&!r.getScissorTest?.()&&
            !root.document?.hidden&&root.document?.visibilityState!=='hidden'&&!canvas.hidden&&
            canvas.clientWidth===w&&canvas.clientHeight===h&&
            (gl.drawingBufferWidth===undefined||gl.drawingBufferWidth>0)&&
            (gl.drawingBufferHeight===undefined||gl.drawingBufferHeight>0);
        };
        const before=r.info?.render?.frame;let shown=false;
        try{if(fullFrame()){r.render(scene,cam);const next=r.info?.render?.frame,calls=r.info?.render?.calls,triangles=r.info?.render?.triangles;
          shown=fullFrame()&&Number.isFinite(before)&&Number.isFinite(next)&&next>before&&(!Number.isFinite(calls)||calls>0)&&(!Number.isFinite(triangles)||triangles>0);}}
        catch{result.afterFrame(false);setActive(false);onLost?.();return;}
        if(shown){const b=O.angles(state);canvas.dataset.azimuth=String(Math.round(b.azimuth));canvas.dataset.elevation=String(Math.round(b.elevation));
          canvas.dataset.zoom=state.zoom.toFixed(2);}
        canvas.dataset.rendered=String(shown);
        if(result.afterFrame(shown)===true)schedule();
        return;
      }
      const bearing=O.angles(state);canvas.dataset.azimuth=String(Math.round(bearing.azimuth));canvas.dataset.elevation=String(Math.round(bearing.elevation));
      canvas.dataset.zoom=state.zoom.toFixed(2);canvas.dataset.rendered='true';
      try{r.render(scene,cam);}catch{setActive(false);onLost?.();return;}
      if(result===true)schedule();
    }
    const enough=()=>[...ptr.values()].length===2;
    function span(){const [a,b]=ptr.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
    function zoom(z){state.zoom=bound(state.zoom*z,.62,2.4);schedule();}
    function setZoom(value){
      if(!Number.isFinite(value))return false;
      const next=bound(value,.62,2.4);
      if(next!==state.zoom){state.zoom=next;schedule();}
      return true;
    }
    function turn(az,el){state=O.turn(state,az,el);schedule();}
    canvas.addEventListener('pointerdown',e=>{
      if(!active||e.button!==0||ptr.size>=2)return;
      ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId);}catch{}
      canvas.focus({preventScroll:true});e.preventDefault();
    },{signal});
    canvas.addEventListener('pointermove',e=>{
      const t=ptr.get(e.pointerId);if(!t)return;
      const before=span(),dx=e.clientX-t.x,dy=e.clientY-t.y;t.x=e.clientX;t.y=e.clientY;
      if(enough()){const after=span();if(before>5)zoom(after/before);}
      else turn(-dx*.54,dy*.47);
    },{signal});
    for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>ptr.delete(e.pointerId),{signal});
    canvas.addEventListener('blur',()=>ptr.clear(),{signal});
    canvas.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const delta=e.shiftKey?30:15,m={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,delta],ArrowDown:[0,-delta]};
      if(m[e.key])turn(...m[e.key]);
      else if(e.key==='+'||e.key==='=')zoom(1.13);
      else if(e.key==='-')zoom(1/1.13);
      else if(e.key==='Home'){state={...initial};schedule();}
      else return;
      e.preventDefault();
    },{signal});
    canvas.addEventListener('wheel',e=>{
      if(canvas.ownerDocument.activeElement!==canvas||e.ctrlKey||e.metaKey)return;
      e.preventDefault();zoom(Math.exp(-bound(e.deltaY,-130,130)*.0017));
    },{signal,passive:false});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setActive(false);onLost?.();},{signal});
    canvas.addEventListener('webglcontextrestored',()=>{w0=0;setActive(true);onRestored?.();},{signal});
    const ro=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;ro?.observe(canvas);
    function setActive(on){active=!!on;ptr.clear();if(active)schedule();else if(id){cancelAnimationFrame(id);id=0;}}
    function destroy(){dead=true;setActive(false);burst.abort();ro?.disconnect();scene.remove(object);r.dispose();}
    schedule();
    return {schedule,turn,setActive,destroy,getZoom:()=>state.zoom,setZoom};
  }
  const api=Object.freeze({create,fitRadius});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.ApparatusViewport=api;
})(globalThis);
