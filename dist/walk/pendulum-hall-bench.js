/* Native pendulum mount + single presented-sample clock.
 * No scene, renderer, RAF, controls or routes are created here.
 */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePendulumHallBench=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const belongs=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
const sameQ=(a,b)=>a.model.kind===b.model.kind&&a.a.angleDeg===b.a.angleDeg&&a.b.angleDeg===b.b.angleDeg&&Object.keys(a.paramsExact).every(k=>a.paramsExact[k]===b.paramsExact[k]);
const pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
function build({T,hall,scene,door,core,donor,tableFactory,renderer,canvas,document,surface,eligible,observe}={}){
 if(hall?.name!=='physics pavilion'||!belongs(hall,scene)||!Array.isArray(door?.rects)||!core?.solve||!donor?.buildApparatus||!tableFactory?.build||
 renderer?.domElement!==canvas||typeof surface!=='function'||typeof eligible!=='function'||typeof observe!=='function')return null;
 const table=tableFactory.build(T,hall,{x:-2.85,z:-1.55,floorY:0,yaw:0});if(!table)return null;
 let model;const reject=()=>{model?.dispose();table.dispose();return null;};
 try{
 const footprint=table.collisionBounds(),seat=freeze(door.toWorld(-2.85,-.39));if(!footprint||door.classify(seat)!=='inside'||door.rects.some(r=>footprint.minX<r.maxX&&footprint.maxX>r.minX&&footprint.minZ<r.maxZ&&footprint.maxZ>r.minZ))return reject();
 const carrier=new T.Group();carrier.name='original dual pendulum | shared local datum';carrier.position.y=.8470699998623132;carrier.scale.setScalar(.07);table.root.add(carrier);
 const anchor=new T.Object3D();anchor.name='dual pendulum observation centre';anchor.position.set(0,6.46,-.39);carrier.add(anchor);
 model=donor.buildApparatus(T,carrier,{document,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,stableFiniteLayout:true});if(!model)return reject();
 let q=core.solve(core.DEFAULTS),frame=core.sample(q,0),time=0,speed=1,running=false,last=null,rateStamp=null,rateOffset=0,receipt=null,pending=null,editLease=null,command=null,detailPending=null,dead=false;
 if(!model.applyFrame(q,frame))return reject();
 const mounted=()=>!dead&&table.root.parent===hall&&carrier.parent===table.root&&anchor.parent===carrier&&model.root.parent===carrier&&belongs(hall,scene)&&shown(hall)&&shown(model.root);
 function read(){
   if(!mounted()||!eligible()||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
   const s=surface(),gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;
   if(!s||typeof s.key!=='string'||!s.key||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||
     ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return null;
   return {key:s.key,gl,seq};
 }
 function clockReset(){last=null;rateStamp=null;rateOffset=0;}
 function pause(){running=false;clockReset();}
 function invalidate(){receipt=null;pending=null;editLease=null;command=null;detailPending=null;clockReset();}
 function revoke(){pause();invalidate();model.applyFrame(q,frame);}
 function current(t,seen=false){const s=read();return !!s&&!!t&&t.q===q&&s.key===t.s.key&&s.gl===t.s.gl&&s.seq===t.s.seq&&same(pose(t.cam),t.pose)&&(!seen||t.seen);}
 function edit(next){if(command||!(current(receipt,true)||current(editLease,true)))return false;const f=core.sample(next,0);if(!f.ok)return false;if(sameQ(q,next))return true;const authority=current(receipt,true)?receipt:editLease;
   pause();q=next;frame=f;time=0;model.applyFrame(q,frame);receipt=null;pending=null;editLease={...authority,q};return true;}
 function start(t){if(command||!current(receipt,true)||!Number.isFinite(t))return false;running=true;clockReset();last=t;return true;}
 function setSpeed(v,t){if(command||!current(receipt,true)||![1,4].includes(v)||!Number.isFinite(t))return false;const from=rateStamp??last;if(running&&from!==null){if(t<from)return false;rateOffset+=(t-from)*speed/1000;rateStamp=t;}speed=v;return true;}
 function reset(){if(command||!current(receipt,false))return false;revoke();q=core.solve(core.DEFAULTS);frame=core.sample(q,0);time=0;speed=1;model.applyFrame(q,frame);return true;}
 // The live teacher UI does not use the old isolated edit helper. A
 // new exact setup remains provisional until its own visible render.
 function queueEdit(next,resetSpeed=false){
   if(command||!next?.ok||!current(receipt,true))return false;
   const f=core.sample(next,0);if(!f.ok)return false;
   pause();command=freeze({next,frame:f,resetSpeed:resetSpeed===true});receipt=null;pending=null;editLease=null;return true;
 }
 function prepare(cam,t){
   const s=read();if(!s||!cam?.isCamera||!Number.isFinite(t)){revoke();return null;}
   const candidate=command?.next??q,stamp=rateStamp??last,advance=!command&&running&&stamp!==null&&t>=stamp,
     value=advance?time+rateOffset+(t-stamp)*speed/1000:time,f=command?.frame??core.sample(q,value);
   if(!f.ok||!model.applyFrame(candidate,f)){revoke();return null;}scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);const ps=pose(cam),seen=observe(cam,model)===true;
   if(command&&!seen){revoke();return null;}
   if(running&&!seen){pause();model.applyFrame(q,frame);scene.updateMatrixWorld(true);pending=freeze({q,frame,cam,pose:ps,s,t,seen:false,advance:false});}
   else pending=freeze({q:candidate,frame:f,cam,pose:ps,s,t,seen,advance,command});
   receipt=null;return pending;
 }
 function modelMatches(f,next){return model.layoutMatches?.(next)===true&&['A','B'].every(k=>{const o=model.anchors[k],v=f[k.toLowerCase()],d=o?.userData;
   return !!o&&!!d&&d.lengthM===v.length&&d.massKg===v.mass&&d.count===v.count&&d.done===v.done&&d.xM===v.xM&&d.downM===v.downM&&
     Math.abs(o.position.x-v.xM*donor.WORLD_PER_M)<1e-9&&Math.abs(o.position.y+v.downM*donor.WORLD_PER_M)<1e-9;});}
 function present(p){const s=read();if(!p||p!==pending||p.q!==(command?.next??q)||(!p.command)!==(!command)||p.command&&p.command!==command||!s||p.s.gl!==s.gl||p.s.key!==s.key||s.seq<=p.s.seq||
    !(renderer.info?.render?.triangles>0)||!same(pose(p.cam),p.pose)||!modelMatches(p.frame,p.q)){model.applyFrame(q,frame);invalidate();return false;}
   if(command&&(!p.seen||p.command!==command)){revoke();return false;}
   if(command){q=command.next;if(command.resetSpeed)speed=1;command=null;}
   if(p.seen){frame=p.frame;time=p.frame.t;if(!running)clockReset();else if(p.advance||last===null){last=p.t;rateStamp=null;rateOffset=0;}}else clockReset();
   receipt=freeze({...p,s});pending=null;editLease=null;return true;
 }
 // A microscope-like view of the actual ruler or angle pointer is a
 // separate setting transaction, never a dual-bob measurement ticket.
 // Preview does not change the accepted solution/clock. Commit needs
 // the same submitted visible apparatus, verified by the caller's
 // physical surface ray and actual per-mesh render callback.
 function prepareDetail(cam,next=null,commit=false){
   const s=read();if(!s||!cam?.isCamera||command||running||(next&&time!==0)||commit&&!next){revoke();return null;}
   const candidate=next??q,f=next?core.sample(next,0):frame;
   if(!f.ok||!model.applyFrame(candidate,f)){revoke();return null;}scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
   receipt=null;pending=null;editLease=null;detailPending=freeze({before:q,q:candidate,frame:f,cam,pose:pose(cam),s,commit:!!commit});return detailPending;
 }
 function presentDetail(p,visible){
   const s=read();if(!p||p!==detailPending||p.before!==q||!s||p.s.gl!==s.gl||s.key!==p.s.key||s.seq!==p.s.seq+1||
     !(renderer.info?.render?.triangles>0)||!same(pose(p.cam),p.pose)||!modelMatches(p.frame,p.q)||visible!==true){revoke();return false;}
   detailPending=null;receipt=null;pending=null;editLease=null;clockReset();
   if(p.commit){q=p.q;frame=p.frame;time=frame.t;}return true;
 }
 function dispose(){if(dead)return false;revoke();dead=true;model.dispose();table.dispose();return true;}
 return freeze({table,carrier,model,anchor,footprint,seat,core,mounted,prepare,present,start,pause,setSpeed,edit,reset,queueEdit,prepareDetail,presentDetail,revoke,dispose,
   get pendingEdit(){return !!command;},get q(){return q;},get frame(){return frame;},get running(){return running;},get speed(){return speed;},get receipt(){return current(receipt,false)?receipt:null;}});
 }catch(e){reject();throw e;}
}
return freeze({build});
});
