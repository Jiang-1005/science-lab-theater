/* Private shared-scene visit controller for the original abstract two-group
 * reaction model. No registration, new renderer, real operation, DOM facade,
 * or simulated measurement. Host owns actual station/router/near camera. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReactionRateHallVisit=api;})(globalThis,function(){
'use strict';const F=Object.freeze,ids=['alpha','beta'],species=['a','b','p'];
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const shown=o=>{for(let n=o;n;n=n.parent)if(n.visible===false)return false;return !!o;};
const opaque=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&m.depthTest!==false&&m.depthWrite!==false&&m.transparent!==true;
const reject=code=>F({ok:false,code});
function create({T,scene,renderer,canvas,model,core,clockAPI,evidence,scope,pointVisible,clockOptions={}}={}){
 if(!T?.Raycaster||!scene?.isScene||renderer?.domElement!==canvas||!model?.root?.isObject3D||!within(model.root,scene)||!core?.solve||!core?.series||!clockAPI?.create||!evidence?.create||typeof scope!=='function'||typeof pointVisible!=='function')return null;
 let active=false,dead=false,dirty=false,view='compare',fine=false,show=true,solution=core.solve(),basis=core.series(),revision=0,prepared=null,lease=null,setting=false,clockState=F({time:0,running:false,speed:4});
 if(!solution?.ok||!basis?.ok||!model.apply({solution}))return null;
 const notebook=evidence.create(),hooks=new Map(),root=model.root;
 const config=()=>({alpha:{...solution.paramsExact.alpha},beta:{...solution.paramsExact.beta}});
 function allowed(){const s=scope();return !dead&&active&&s===true&&within(root,scene)&&shown(root)&&model.getState()?.solution===solution&&renderer.domElement===canvas&&renderer.getRenderTarget?.()==null&&renderer.getScissorTest?.()!==true&&renderer.getContext?.()?.isContextLost?.()===false&&[canvas.width,canvas.height].every(n=>Number.isFinite(n)&&n>0);}
 function revoke(){prepared=lease=null;}
 function apply(next){if(!next?.ok||!model.apply({solution:next,showParticles:show,fineSymbols:fine}))return false;if(next!==solution)revision++;solution=next;revoke();return true;}
 function onTime(t,s){if(s)clockState=s;if(setting||!allowed()||dirty)return;const next=core.solve({...config(),t:String(t)});if(next.ok)apply(next);}
 const originalRequest=clockOptions.request??(fn=>requestAnimationFrame(fn));
 const clock=clockAPI.create({...clockOptions,onTime,onStatus:s=>{clockState=s;},request:fn=>originalRequest(stamp=>{if(allowed()&&!dirty)fn(stamp);else{clock.suspend();revoke();}})});
 function suspend(){if(dead)return false;clock.suspend();active=false;revoke();return true;}
 function activate(){if(dead||scope()!==true||!within(root,scene)||!shown(root))return false;active=true;revoke();if(!allowed()){active=false;return false;}return true;}
 function setTime(raw){const q=core.solve({...config(),t:raw});if(!q.ok)return reject('invalid-time');setting=true;try{clock.pause();clock.seek(q.t);clockState=F({time:q.t,running:false,speed:clockState.speed});if(!apply(q))return reject('model');}finally{setting=false;}return F({ok:true,solution});}
 function replaceConditions(raw){const q=core.solve({...raw,t:'0'});if(!q.ok)return reject('invalid-conditions');const s=core.series({...raw,t:'0'});if(!s.ok)return reject('series');setting=true;try{clock.suspend();clock.reset();clockState=F({time:0,running:false,speed:clockState.speed});basis=s;dirty=false;if(!apply(q))return reject('model');}finally{setting=false;}return F({ok:true,solution});}
 function dispatch(kind,value){if(!allowed()){suspend();return reject('unavailable');}
  if(kind==='draft'){clock.suspend();const p=core.canonicalParams({...value,t:solution.paramsExact.t});dirty=!p||JSON.stringify(p.alpha)!==JSON.stringify(solution.paramsExact.alpha)||JSON.stringify(p.beta)!==JSON.stringify(solution.paramsExact.beta);revoke();return F({ok:true,dirty});}
  if(kind==='cancel-draft'){dirty=false;revoke();return F({ok:true});}
  if(kind==='conditions')return replaceConditions(value);
  if(kind==='defaults')return replaceConditions(core.defaults);
  if(kind==='view'){if(!['compare','alpha','beta'].includes(value))return reject('view');view=value;if(view!=='compare')clock.suspend();revoke();return F({ok:true,view});}
  if(dirty)return reject('draft');
  if(kind==='seek')return setTime(value);
  if(kind==='reset-time')return setTime('0');
  if(kind==='step'){const [whole,frac='']=solution.paramsExact.t.split('.'),next=Number(whole)+1;return setTime(next>=120?'120':String(next)+(frac?'.'+frac:''));}
  if(kind==='run'){if(view!=='compare')return reject('selected-view');if(clock.pause()){revoke();return F({ok:true,running:false});}if(solution.paramsExact.t==='120'){const r=setTime('0');if(!r.ok)return r;}if(solution.t===120){return setTime('120');}const ok=clock.start();revoke();return ok?F({ok:true,running:true}):reject('clock');}
  if(kind==='pause'){clock.pause();revoke();return F({ok:true,running:false});}
  if(kind==='speed'){if(!clock.setSpeed(value))return reject('speed');revoke();return F({ok:true});}
  if(kind==='particles'||kind==='fine'){if(typeof value!=='boolean')return reject('display');if(kind==='particles')show=value;else fine=value;if(!apply(solution))return reject('model');return F({ok:true});}
  if(kind==='record'){const r=fresh();if(!r)return reject('unsubmitted');const row=notebook.record(solution);if(!row.ok)return row;return F({ok:true,entry:row.entry,entries:row.entries,frame:F({seq:r.seq,revision:r.revision,layout:F(r.layout.slice())}),calculated:true,measurement:false});}
  if(kind==='clear'){const r=fresh();if(!r)return reject('unsubmitted');return F({ok:true,count:notebook.clear(solution)});}
  return reject('action');
 }
 const V=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
 function surface(){const gl=renderer.getContext?.(),rect=canvas.getBoundingClientRect?.(),seq=renderer.info?.render?.frame;
  if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||!rect||![rect.left,rect.top,rect.width,rect.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(Number.isFinite)||Math.min(rect.width,rect.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight)<=0)return null;
  return {gl,seq,layout:[rect.left,rect.top,rect.width,rect.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight]};}
 function select(camera,s){
  if(!allowed()||dirty||view!=='compare'||!show||!camera?.isPerspectiveCamera)return null;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const boxes=[];scene.traverseVisible(o=>{if(!o.isMesh||!o.layers.test(camera.layers)||![].concat(o.material??[]).some(opaque)||o.material?.isShaderMaterial&&o.material.side===T.BackSide)return;
   const g=o.geometry;if(!g?.boundingBox)g?.computeBoundingBox?.();let b=g?.boundingBox;if(o.isInstancedMesh){if(within(o,root)||!o.boundingBox)o.computeBoundingBox?.();b=o.boundingBox;}if(b)boxes.push({o,b:b.clone().applyMatrix4(o.matrixWorld)});});
  const screen=(pt)=>{const q=pt.clone().project(camera);if(![q.x,q.y,q.z].every(Number.isFinite)||Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.975)return null;const x=s.layout[0]+(q.x+1)*s.layout[2]/2,y=s.layout[1]+(1-q.y)*s.layout[3]/2;return pointVisible(x,y)===true?[x,y]:null;};
  function witness(o,pt,instance=null){if(!shown(o)||!screen(pt))return null;const d=pt.clone().sub(camera.position),distance=d.length(),nearBox=new T.Box3().setFromPoints([camera.position,pt]).expandByScalar(.008);ray.set(camera.position,d.normalize());ray.far=distance+.008;
   const hit=ray.intersectObjects(boxes.filter(x=>x.b.intersectsBox(nearBox)).map(x=>x.o),false)[0];if(hit?.object!==o||instance!==null&&hit.instanceId!==instance)return null;
   return {o,geometry:o.geometry,material:o.material,pt:pt.toArray(),instance,pose:o.matrixWorld.elements.slice(),version:o.geometry.attributes.position.version,count:o.isInstancedMesh?o.count:null,instanceVersion:o.isInstancedMesh?o.instanceMatrix.version:null};}
  const required=[];
  for(const id of ids){const chamber=root.getObjectByName('chamber-'+id),particles=root.getObjectByName('particles-'+id);if(!chamber||!particles||!shown(particles))return null;
   // A group's complete chamber envelope must be in the submitted viewport;
   // only the original actual world labels can establish its identity.
   const env=new T.Box3();chamber.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material??[]).some(m=>m?.colorWrite!==false))env.union(new T.Box3().setFromObject(o,true));});
   for(const x of [env.min.x,env.max.x])for(const y of [env.min.y,env.max.y])for(const z of [env.min.z,env.max.z]){const p=V(x,y,z).project(camera);if(![p.x,p.y,p.z].every(Number.isFinite)||Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=.99)return null;}
   let mark=null,scale=null;chamber.traverseVisible(o=>{if(!o.isMesh||![].concat(o.material??[]).some(opaque))return;const n=o.name,isMark=n==='chamber-identification-'+id||n==='chamber-side-enamel-'+id,isScale=n==='temperature-engraved-scale-'+id;if(!(isMark&&!mark||isScale&&!scale))return;
     const b=o.geometry.boundingBox,at=b.getCenter(V());at.z=b.max.z;at.applyMatrix4(o.matrixWorld);if(V(0,0,1).transformDirection(o.matrixWorld).dot(camera.position.clone().sub(at))<=0)return;
     const w=witness(o,at);if(w){if(isMark)mark=w;else scale=w;}});
   if(!mark||!scale)return null;required.push(mark,scale);
   for(const k of species){const g=root.getObjectByName('species-'+k+'-'+id);if(!g||!Number.isInteger(g.userData.count)||g.userData.concentration!==solution.groups[id][k])return null;
    if(g.userData.count===0)continue;let sample=null;
    for(const o of g.children){if(!o.isInstancedMesh||o.count!==g.userData.count)continue;for(let i=0;i<o.count;i++){const matrix=new T.Matrix4();o.getMatrixAt(i,matrix);const pt=V().setFromMatrixPosition(matrix).applyMatrix4(o.matrixWorld),w=witness(o,pt,i);if(w){sample=w;break;}}if(sample)break;}
    if(!sample)return null;required.push(sample);
   }
  }
  return required;
 }
 function sameRequired(a,b){return a?.length===b?.length&&a.every((x,i)=>{const y=b[i];return x.o===y.o&&x.geometry===y.geometry&&x.material===y.material&&x.instance===y.instance&&same(x.pt,y.pt)&&same(x.pose,y.pose)&&x.version===y.version&&x.count===y.count&&x.instanceVersion===y.instanceVersion;});}
 function hook(o){if(hooks.has(o))return;const previous=o.onAfterRender,wrapped=function(r,s,c,g,m,...rest){if(typeof previous==='function')previous.call(this,r,s,c,g,m,...rest);const p=prepared;if(p&&p.display===r&&p.scene===s&&p.camera===c&&p.seq===renderer.info?.render?.frame-1&&p.required.some(w=>w.o===o&&w.geometry===g&&w.material===m))p.seen.add(o);};o.onAfterRender=wrapped;hooks.set(o,{previous,wrapped});}
 function prepare(camera,display=renderer,world=scene){revoke();if(display!==renderer||world!==scene)return null;const s=surface(),required=s&&select(camera,s);if(!required)return null;
  for(const w of required)hook(w.o);const p={seq:s.seq,gl:s.gl,layout:s.layout,camera,display,scene:world,pose:[...camera.matrixWorld.elements,...camera.projectionMatrix.elements],rootPose:root.matrixWorld.elements.slice(),required,seen:new Set(),revision,solution};p.ticket=F({});prepared=p;return p.ticket;}
 function check(p,s){if(p){scene.updateMatrixWorld(true);p.camera.updateMatrixWorld(true);}if(!p||!s||p.gl!==s.gl||!same(p.layout,s.layout)||p.revision!==revision||p.solution!==solution||!same(p.pose,[...p.camera.matrixWorld.elements,...p.camera.projectionMatrix.elements])||!same(p.rootPose,root.matrixWorld.elements)||!allowed()||dirty||view!=='compare')return false;
  const now=select(p.camera,s);return !!now&&sameRequired(p.required,now);}
 function present(ticket,display=renderer,world=scene){const p=prepared,s=surface();if(!p||p.ticket!==ticket||display!==renderer||world!==scene||!s||s.seq!==p.seq+1||renderer.info?.render?.triangles<=0||!p.required.every(w=>p.seen.has(w.o))||!check(p,s)){revoke();return false;}prepared=null;lease={...p,seq:s.seq};return true;}
 function fresh(){const s=surface(),p=lease;if(!p||!s||s.seq!==p.seq||renderer.info?.render?.triangles<=0||!check(p,s)){revoke();return null;}return p;}
 function getState(){return F({active,dirty,view,fine,show,solution,basis,revision,clock:clockState,records:notebook.getRecords(solution),recordReady:!!fresh()});}
 function interval(from,to,mode='product'){return evidence.model({solution,series:basis,mode,records:notebook.getRecords(solution),interval:[from,to]});}
 function dispose(){if(dead)return false;suspend();dead=true;clock.destroy();for(const [o,h] of hooks)if(o.onAfterRender===h.wrapped)o.onAfterRender=h.previous;hooks.clear();return true;}
 return F({activate,suspend,revoke,dispatch,prepare,present,getState,interval,dispose});
}
return F({create});
});
