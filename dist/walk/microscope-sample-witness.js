/* Current native prepared-slide pick evidence. Actual submitted stock
 * geometry only; no extra renderer, prototype hook or framebuffer claim. */
(function(g){'use strict';
 const F=Object.freeze,shown=o=>{if(!o)return false;for(;o;o=o.parent)if(!o.visible)return false;return true;};
 const ink=m=>!!(m?.visible&&m.colorWrite&&m.opacity>0&&m.depthTest&&!m.wireframe);
 const solid=m=>ink(m)&&m.depthWrite&&!m.transparent&&!(m.alphaTest>0&&(m.map||m.alphaMap));
 const matOf=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const same=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
 function install(T,{stage,scene,renderer}={}){
  const rack=stage?.stock;if(!rack?.root||!scene?.isScene||!renderer)return null;
  const targets=new Map(rack.targets),original=new Map(),owned=new WeakMap();
  const belongs=(o,p)=>{for(;o;o=o.parent)if(o===p)return true;return false;};
  const transfer=g.ScienceMicroscopeSampleTransfer?.install(T,{stage,scene})??null,
    current=stage.view(),dropTag=current.mountedTag,
    drops=new Set(transfer?stage.pickables.filter(o=>belongs(o,current.carriage)&&o!==current.mountedSpecimen&&ink(o.material)):[]);
  const stamp=o=>{const geo=o.geometry,m=o.material,p=geo?.attributes.position,i=geo?.index;return {
   parent:o.parent,geo,p,pv:p?.version,i,iv:i?.version,uv:geo?.attributes.uv,uvv:geo?.attributes.uv?.version,
   total:i?.count??p?.count,start:geo?.drawRange.start,count:geo?.drawRange.count,m,map:m?.map,mapVersion:m?.map?.version,
   opacity:m?.opacity,side:m?.side,transparent:m?.transparent,write:m?.colorWrite,depth:m?.depthTest,visible:m?.visible,
   matrix:o.matrixWorld.clone(),layers:o.layers.mask
  };};
  function unchanged(a,b,withMatrix=true){return a&&b&&Object.keys(a).every(k=>k==='matrix'?(!withMatrix||a.matrix.equals(b.matrix)):a[k]===b[k]);}
  rack.root.updateWorldMatrix(true,true);stage.root.updateWorldMatrix(true,true);for(const o of [...targets.keys(),...drops])original.set(o,stamp(o));
  let pending=null,receipt=null;
  function safeRestore(w){
   if(!w||renderer.renderBufferDirect!==w.wrapper)return false;
   try{
    if(Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect')?.value!==w.wrapper)return false;
    if(w.desc)Object.defineProperty(renderer,'renderBufferDirect',w.desc);else if(!Reflect.deleteProperty(renderer,'renderBufferDirect'))return false;
    return renderer.renderBufferDirect===w.direct&&same(w.desc,Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect'));
   }catch(_){return false;}
  }
  function dropPending(){const w=pending?.owned;pending=null;if(w){w.active=false;safeRestore(w);}}
  function retire(){transfer?.retire();receipt=null;dropPending();}
  function clean(){const seen=new Set();for(;;){
   const w=owned.get(renderer.renderBufferDirect);if(!w||w.active)return true;
   if(seen.has(w)||!safeRestore(w))return false;seen.add(w);
  }}
  function nativeDraw(gl,p,fn){
   let live=true,ok=true,calls=0,done=0,result,returned=false;const saved=[];
   function check(name,self,args){
    calls++;
    try{
     const bytes=p.i?.array?.BYTES_PER_ELEMENT,kind=({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT})[bytes],
      primitive=p.i?name==='drawElements'&&args[1]===p.total&&args[2]===kind&&args[3]===0:
       name==='drawArrays'&&args[1]===0&&args[2]===p.total;
     const c=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
     if(self!==gl||args[0]!==gl.TRIANGLES||!primitive||renderer.getContext()!==gl||gl.isContextLost()||
       renderer.getRenderTarget()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
       !c||c.length!==4||!Array.from(c).every(x=>x===true)||!v||v[0]!==0||v[1]!==0||v[2]!==w||v[3]!==h)ok=false;
     if(gl.isEnabled(gl.SCISSOR_TEST)){const b=gl.getParameter(gl.SCISSOR_BOX);
       if(!b||b[0]>0||b[1]>0||b[0]+b[2]<w||b[1]+b[3]<h)ok=false;}
    }catch(_){ok=false;}
   }
   try{
    for(const name of ['drawArrays','drawElements']){
     const desc=Object.getOwnPropertyDescriptor(gl,name),direct=gl[name];if(typeof direct!=='function')throw Error('Missing GL primitive');
     const wrapper=function(...args){if(live)check(name,this,args);let success=false;
      try{const value=Reflect.apply(direct,this,args);success=true;return value;}
      finally{if(live){if(success)done++;else ok=false;}}};
     Object.defineProperty(gl,name,desc&&Object.hasOwn(desc,'value')?{...desc,value:wrapper}:{value:wrapper,writable:true,configurable:true,enumerable:desc?.enumerable??false});
     saved.push({name,desc,direct,wrapper});if(gl[name]!==wrapper)throw Error('Cannot verify GL primitive');
    }
   }catch(_){ok=false;}
   try{result=fn();returned=true;return {result,get valid(){return returned&&ok&&calls===1&&done===1;}};}
   finally{live=false;for(const {name,desc,direct,wrapper} of saved.reverse())try{
     if(gl[name]!==wrapper){ok=false;continue;}
     if(desc)Object.defineProperty(gl,name,desc);else if(!Reflect.deleteProperty(gl,name))ok=false;
     if(gl[name]!==direct||!same(desc,Object.getOwnPropertyDescriptor(gl,name)))ok=false;
    }catch(_){ok=false;}}
  }
  function geometryGood(o,p){
   const now=stamp(o),drop=drops.has(o);let source=original.get(o);
   // The occupied carrier's original printed identity legitimately changes
   // with the original prepared specimen. sampleMounted() separately proves
   // that exact active tag. All other original geometry and material remain.
   if(o===dropTag&&source)source={...source,map:now.map,mapVersion:now.mapVersion};
   return belongs(o,drop?stage.root:rack.root)&&shown(o)&&ink(o.material)&&
    unchanged(source,now,false)&&unchanged(p,now)&&Number.isSafeInteger(p.total)&&p.total>0&&p.total%3===0&&p.start===0&&p.count>=p.total;
  }
  function validFrame(t,surface){
   return !!(t&&surface&&t.display===renderer&&t.scene===scene&&surface.gl===t.surface.gl&&surface.layout===t.surface.layout&&
    surface.frame===t.surface.frame&&stage.view().state===t.q&&stage.sampleMounted(t.id)&&rack.visible&&shown(rack.root)&&
    belongs(rack.root,scene)&&t.matrix.equals(rack.root.matrixWorld)&&t.world.equals(t.eye.matrixWorld)&&t.projection.equals(t.eye.projectionMatrix));
  }
  function prepare(eye,surface,q,id){
   const prior=receipt;receipt=null;dropPending();
   if(!surface||!eye?.isPerspectiveCamera||!rack.visible||!shown(stage.root)||stage.view().state!==q||!stage.sampleMounted(id)||
     !belongs(rack.root,scene)||!clean())return null;
   rack.root.updateWorldMatrix(true,true);stage.root.updateWorldMatrix(true,true);eye.updateWorldMatrix(true,false);
   const t={display:renderer,scene,eye,surface,q,id,matrix:rack.root.matrixWorld.clone(),world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone(),parts:new Map(),drawn:new Set(),bad:new Set(),prior};
   for(const [o,k] of targets)if(k!==id&&shown(o)&&o.layers.test(eye.layers)&&ink(o.material)){
    const p=stamp(o);if(geometryGood(o,p))t.parts.set(o,p);
   }
   if(transfer&&q.objective===4)for(const o of drops)if(shown(o)&&o.layers.test(eye.layers)&&ink(o.material)){
    const p=stamp(o);if(geometryGood(o,p))t.parts.set(o,p);
   }
   if(!t.parts.size)return null;
   const direct=renderer.renderBufferDirect,desc=Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect');if(typeof direct!=='function')return null;
   const w={desc,direct,wrapper:null,active:true};
   w.wrapper=function(view,world,geo,m,o,group){
    if(!w.active||pending!==t){if(!w.active&&renderer.renderBufferDirect===w.wrapper)safeRestore(w);return direct.apply(this,arguments);}
    if(!targets.has(o)&&!drops.has(o))return direct.apply(this,arguments);
    const p=t.parts.get(o);
    if(!p)return direct.apply(this,arguments);
    const before=renderer.info?.render?.triangles;
    const correct=this===renderer&&view===eye&&world===scene&&geo===p.geo&&m===p.m&&group===null&&
     renderer.info?.render?.frame===surface.frame+1&&geometryGood(o,p)&&t.world.equals(eye.matrixWorld)&&t.projection.equals(eye.projectionMatrix);
    const draw=nativeDraw(surface.gl,p,()=>direct.apply(this,arguments));
    if(correct&&draw.valid&&renderer.info?.render?.triangles-before===p.total/3&&geometryGood(o,p))t.drawn.add(o);else t.bad.add(o);
    return draw.result;
   };
   try{renderer.renderBufferDirect=w.wrapper;if(renderer.renderBufferDirect!==w.wrapper)return null;t.owned=w;owned.set(w.wrapper,w);return pending=t;}
   catch(_){w.active=false;safeRestore(w);return null;}
  }
  function present(t,surface){
   if(!t||pending!==t){retire();return false;}
   const w=t.owned;pending=null;w.active=false;
   if(!safeRestore(w)||!surface||surface.frame!==t.surface.frame+1)return false;
   t.surface=surface;for(const o of t.bad)t.drawn.delete(o);
   const valid=validFrame(t,surface);
   if(!valid){receipt=null;return false;}
   const prior=t.prior,continuing=prior&&prior.q===t.q&&prior.id===t.id&&prior.eye===t.eye&&
    prior.surface.gl===surface.gl&&prior.surface.layout===surface.layout&&prior.surface.frame+1===surface.frame&&
    prior.matrix.equals(t.matrix)&&prior.world.equals(t.world)&&prior.projection.equals(t.projection);
   t.epochs=new Map();for(const o of t.drawn)if(geometryGood(o,t.parts.get(o)))
    t.epochs.set(o,continuing&&prior.epochs.get(o)||F({}));
   t.prior=null;receipt=t;return true;
  }
  function firstStock(ray,eye){
   if(!ray?.ray||!eye?.isPerspectiveCamera||!rack.visible||!shown(rack.root)||!belongs(rack.root,scene))return null;
   const first=ray.intersectObjects([...targets.keys()],false).find(h=>shown(h.object)&&ink(matOf(h))&&h.object.layers.test(eye.layers));
   if(!first)return null;
   const id=targets.get(first.object);if(id===rack.active)return null;
   const far=ray.far;
   try{
    ray.far=Math.min(far,first.distance+.00001);
    const block=ray.intersectObject(scene,true).find(h=>shown(h.object)&&h.object.layers.test(eye.layers)&&solid(matOf(h)));
    if(block&&targets.get(block.object)!==id)return null;
   }finally{ray.far=far;}
   return {id,mesh:first.object,point:first.point.clone()};
  }
  function pick(ray,eye,surface){
   const t=receipt;if(!validFrame(t,surface)||t.eye!==eye)return null;
   const first=firstStock(ray,eye);
   if(!first||!t.epochs.has(first.mesh)||!geometryGood(first.mesh,t.parts.get(first.mesh)))return null;
   return F({...first,epoch:t.epochs.get(first.mesh),q:t.q,from:t.id,world:t.world,projection:t.projection,layout:t.surface.layout,gl:t.surface.gl});
  }
  function validHold(p,eye,surface){
   const t=receipt;return !!(validFrame(t,surface)&&t.eye===eye&&p.q===t.q&&p.from===t.id&&
    t.epochs.get(p.mesh)===p.epoch&&geometryGood(p.mesh,t.parts.get(p.mesh)));
  }
  function beginCarry(p,eye,surface,rect){
   if(!transfer||p.q?.objective!==4||!validHold(p,eye,surface))return null;
   const h=transfer.start(p,eye,rect);
   if(!h||!validHold(p,eye,surface)){h?.cancel();return null;}return h;
  }
  function validCarry(h,eye,surface,rect,allowed){
   const t=receipt;
   if(!h||transfer?.active!==h||!h.valid()||!validFrame(t,surface)||t.eye!==eye||
      h.q!==t.q||h.from!==t.id||targets.get(h.mesh)!==h.id||!unchanged(original.get(h.mesh),stamp(h.mesh),false))return false;
   if(!rect||![rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||rect.width<=0||rect.height<=0||typeof allowed!=='function')return false;
   const ray=new T.Raycaster(),point=(v)=>{
     const z=v.clone().project(eye);
     if(!z.toArray().every(Number.isFinite)||Math.max(Math.abs(z.x),Math.abs(z.y),Math.abs(z.z))>=1)return false;
     const x=rect.left+(z.x+1)*rect.width/2,y=rect.top+(1-z.y)*rect.height/2;
     if(!allowed(x,y))return false;ray.setFromCamera(new T.Vector2(z.x,z.y),eye);
     const first=firstStock(ray,eye);
     return !!(first&&first.id===h.id&&t.epochs.has(first.mesh)&&geometryGood(first.mesh,t.parts.get(first.mesh)));
   };
   if(point(h.grip()))return true;
   // During a true lift, the original picked corner can briefly pass
   // behind the microscope. Another actual, locally submitted surface
   // of the very same carried slide must still be visible. No phantom
   // grip, whole-scene draw, or target from a different stock ID counts.
   const parts=[...targets].filter(([o,k])=>k===h.id&&t.epochs.has(o)&&geometryGood(o,t.parts.get(o))).map(([o])=>o);
   parts.sort((a,b)=>Number(solid(b.material))-Number(solid(a.material)));
   let probes=0;
   for(const o of parts){
     const g=o.geometry,p=g.attributes.position,I=g.index,n=I?.count??p.count;
     for(let j=0;j+2<n&&probes<20;j+=3*Math.max(1,Math.floor(n/3/5))){
       const v=new T.Vector3();for(let i=0;i<3;i++)v.add(new T.Vector3().fromBufferAttribute(p,I?I.getX(j+i):j+i));
       probes++;if(point(v.multiplyScalar(1/3).applyMatrix4(o.matrixWorld)))return true;
     }
   }return false;
  }
  function dropAt(h,ray,eye,surface,rect,allowed){
   const t=receipt;
   if(!ray?.ray||!validCarry(h,eye,surface,rect,allowed))return null;
   let first=ray.intersectObjects([...drops],false).find(x=>shown(x.object)&&ink(matOf(x))&&x.object.layers.test(eye.layers));
   if(!first)return null;const far=ray.far;
   try{
     ray.far=Math.min(far,first.distance+.00001);
     const block=ray.intersectObject(scene,true).find(x=>shown(x.object)&&x.object.layers.test(eye.layers)&&solid(matOf(x)));
     if(block){if(!drops.has(block.object))return null;first=block;}
   }finally{ray.far=far;}
   // Both the actual moving stock and the actual receiving glass/holder
   // must belong to this current native color submission. Transparent
   // glass may transmit sight, but an opaque held edge or instrument
   // between the pointer and receiver is never ignored.
   return t.epochs.has(first.object)&&geometryGood(first.object,t.parts.get(first.object))?F({object:first.object,point:first.point.clone()}):null;
  }
  function cancelCarry(){retire();}
  return F({prepare,present,pick,nearest:(ray,eye)=>!!firstStock(ray,eye),validHold,beginCarry,validCarry,dropAt,cancelCarry,retire,dispose:retire});
 }
 g.ScienceMicroscopeSampleWitness=F({install});
})(globalThis);
