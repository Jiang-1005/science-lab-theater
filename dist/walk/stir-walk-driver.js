/* Binds the exact Stir scope and atomic draw to Walk's one authored scene.
 * Does not own a clock, RAF, renderer, canvas, route, controls or pointer. */
(function(g,make){
 'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirWalkDriver=api;
})(globalThis,function(g){
 'use strict';
 const F=Object.freeze,methods=(o,...ks)=>ks.every(k=>typeof o?.[k]==='function');
 const result=(reason,extra={})=>F({called:false,attempted:false,drawn:false,presented:false,reason,...extra});
 function create(T,{canvas,viewport,current,scopeAPI=g.ScienceStirScope,drawAPI=g.ScienceStirSharedDraw,
    frameHost=g.ScienceStirFrameHost,core=g.StirDissolveCore}={}){
  const doc=canvas?.ownerDocument;
  if(!T?.Mesh||!T?.Raycaster||canvas?.tagName!=='CANVAS'||!doc||viewport?.ownerDocument!==doc||
     viewport.contains?.(canvas)!==true||typeof current!=='function'||!methods(scopeAPI,'create')||
     !methods(drawAPI,'create')||!methods(frameHost,'create')||!methods(core,'solve','sample')||!core.DEFAULTS)return null;
  let owner=null,constructing=false;
  const read=()=>{try{return current()??null;}catch(_){return null;}};
  function context(r){
   try{
    const gl=r.getContext();
    return r.domElement===canvas&&gl?.canvas===canvas&&gl.isContextLost()===false&&
     (!methods(r,'getRenderTarget')||r.getRenderTarget()===null)&&r.getScissorTest?.()!==true?gl:null;
   }catch(_){return null;}
  }
  function bind({station,session,mount,mountAPI,scene,onPresent,onWithdraw}={}){
   if(owner||constructing||!station||!session||!scene?.isScene||
      !methods(mountAPI,'isCertified')||typeof onPresent!=='function'||typeof onWithdraw!=='function')return null;
   const h=read(),renderer=h?.renderer;
   if(h?.scene!==scene||!methods(renderer,'render','getContext')||!context(renderer))return null;
   constructing=true;
   let witness,shared,port,closed=false,generation=0,frame=null,last=null;
   function matches(h,f){
    return h&&h.scene===scene&&h.renderer===renderer&&renderer.domElement===canvas&&h.camera===f.camera&&
     (h.timeMs===undefined||h.timeMs===f.timeMs);
   }
   function scoped(){
    const f=frame??last,h=read();
    return !closed&&f&&f.generation===generation&&matches(h,f)?{...h,timeMs:f.timeMs}:null;
   }
   function getPresented(){
    const f=frame??last;
    if(closed||!f?.confirmed||f.generation!==generation)return null;
    const q=shared.getPresented();
    return q?.timeMs===f.timeMs?q:null;
   }
   function currentFrame(){return closed?null:witness.currentFrame();}
   function clear(){generation++;last=null;witness.invalidate();}
   function suspend(reason='suspend'){
    if(closed)return false;
    clear();return shared.suspend(reason);
   }
   function rebase(){
    if(closed)return false;
    clear();return shared.rebase();
   }
   function draw(timeMs,camera,performDraw){
    if(closed)return result('disposed');
    if(frame)return result('in-progress');
    if(!camera?.isCamera||!Number.isFinite(timeMs)||timeMs<0||typeof performDraw!=='function')
     return result('invalid-frame');
    const f={timeMs,camera,generation,confirmed:false};
    if(!matches(read(),f)){suspend('not-current-shared-draw');return result('not-current-shared-draw');}
    frame=f;
    let called=false,attempted=false,completed=false,error=null;
    try{
     const reply=shared.draw(timeMs,camera,(actual,origin)=>{
      if(actual!==camera||origin!==scene)return false;
      called=true;
      let live=true,asked=false,twice=false,hostOK=false;
      // No returned truthiness substitutes for borrowing precisely this
      // renderer/camera/scene, once and synchronously. Three returns void.
      function drawOnce(){
       if(!live||closed||frame!==f||f.generation!==generation)return false;
       if(asked){twice=true;return false;}
       asked=true;
       // A previous before-draw rejection already parks the apparatus.
       // Valid ordinary shared draws may still proceed without Stir scope.
       if(!matches(read(),f))return false;
       const gl=context(renderer);
       if(!gl)return false;
       const before=renderer.info?.render?.frame;
       if(!Number.isSafeInteger(before)||before<0)return false;
       attempted=true;
       try{renderer.render(scene,camera);}
       catch(e){error=e;return false;}
       // Three's void return and a surviving GL context do not prove that a
       // submitted frame advanced. The shared clock may commit only one
       // new, nonempty render from the very same renderer and context.
       completed=context(renderer)===gl&&renderer.info?.render?.frame===before+1&&
        Number.isFinite(renderer.info?.render?.triangles)&&renderer.info.render.triangles>0;
       return completed;
      }
      try{hostOK=performDraw(camera,scene,drawOnce)===true;}
      finally{live=false;}
      f.confirmed=hostOK&&completed&&!twice&&f.generation===generation&&matches(read(),f);
      return f.confirmed;
     });
     const presented=reply?.presented===true&&f.confirmed&&f.generation===generation&&!closed;
     if(presented)last=f;
     else if(called){last=null;witness.invalidate();}
     return result(reply?.reason??'not-drawn',{
      called,attempted,drawn:completed,presented,...((error||reply?.error)?{error:error||reply.error}:{})
     });
    }finally{frame=null;}
   }
   function dispose(){
    if(closed)return false;
    clear();closed=true;
    try{shared.dispose();}catch(_){}
    finally{try{witness.dispose();}catch(_){}if(owner?.port===port)owner=null;}
    return true;
   }
   try{
    if(mountAPI.isCertified(mount)!==true)return null;
    witness=scopeAPI.create(T,{mount,mountAPI,scene,viewport,canvas,station,current:scoped,getPresented});
    if(!methods(witness,'scope','currentFrame','invalidate','dispose'))return null;
    shared=drawAPI.create({session,mount,mountAPI,scene,core,frameHost,scope:witness.scope,
      onPresent(q){
       const f=frame;
       if(closed||!f?.confirmed||f.generation!==generation||!Object.isFrozen(q)||
          q.timeMs!==f.timeMs||q.state!==session.getState()||q.render!==session.getRenderState())
        throw new Error('The current Stir draw is not the original shared frame.');
       onPresent(q);
      },
      onWithdraw(reason){last=null;witness.invalidate();if(!closed)onWithdraw(reason);}});
    if(!methods(shared,'draw','getPresented','rebase','suspend','dispose'))return null;
    port=F({draw,getPresented,currentFrame,rebase,suspend,dispose});
    owner={station,port};return port;
   }catch(_){return null;}
   finally{
    constructing=false;
    if(!port){try{shared?.dispose?.();}catch(_){}try{witness?.dispose?.();}catch(_){}}
   }
  }
  return F({bind,getPort:station=>owner&&owner.station===station?owner.port:null});
 }
 return F({create});
});
