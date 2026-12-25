/* Original virtual weak-acid classroom comparison on the existing empty
 * left porcelain worktop. No new physical procedure, obstacle, route, camera
 * or renderer. The pH and relative volume are original model calculations. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceWeakAcidHallMount=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,D=freeze({x:-.635435,y:.907795,z:-2.3111125,scale:.085,deck:.88,sole:-.327,viewX:-.625,viewZ:.15,closeZ:-1.50});
const within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const opaque=m=>!!m&&m.visible!==false&&m.transparent!==true&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;
const close=(a,b,eps=1e-7)=>Number.isFinite(a)&&Math.abs(a-b)<eps;
function install({T,scene,wet,filter,titration,galvanic,core,source,renderer,canvas,document,scope}={}){
 const original=filter?.door,rear=wet?.getObjectByName('Wet Lab rear sink and storage');
 if(!T?.Triangle||!scene?.isScene||!wet||!within(wet,scene)||!rear||rear.parent!==wet||!shown(rear)||!original?.rearBench||!original.rects?.includes(original.rearBench)||
    titration?.door!==original||galvanic?.door!==original||!filter.scienceRouting?.has?.(filter)||!filter.scienceRouting.has(titration)||!filter.scienceRouting.has(galvanic)||
    !source?.build||!core?.solve||renderer?.domElement!==canvas||typeof scope!=='function'||wet.getObjectByName('Original weak-acid virtual comparison on rear porcelain'))return null;
 const V=(...a)=>new T.Vector3(...a),holder=new T.Group(),anchor=new T.Object3D();
 holder.name='Original weak-acid virtual comparison on rear porcelain';holder.position.set(D.x,D.y,D.z);holder.scale.setScalar(D.scale);
 // The existing left counter aperture is already one old collision region.
 // Do not write any room's door, collision array, router or old workbench.
 holder.visible=false;wet.add(holder);anchor.name='weak-acid actual comparison centre';anchor.position.set(.111,5.01,-.4575);holder.add(anchor);
 let model=null,dead=false,pending=null,submission=null,proof=null,admitted=null,readGate=null;
 function dispose(){if(dead)return false;dead=true;pending=submission=null;model?.dispose();holder.removeFromParent();return true;}
 let solution=core.solve({...core.defaults}),revision=0,awaiting=false,committed=null,data=null;
 const compact=()=>canvas.clientWidth<540||canvas.clientHeight<400;
 // Exact original virtual calculations. The pending result is internal to
 // the original render model: read() never exposes it before a real draw.
 const sample=(q,k,relativeVolume)=>freeze({relativeVolume,volumeUnit:'V₀',pH:q[k].pH,pHUnit:'dimensionless',
   concentrationUnit:'mol/L',formal:q[k].formal,alpha:q[k].alpha,h:q[k].h,anion:q[k].anion});
 const makeData=q=>freeze({virtualModel:true,measurement:false,interaction:false,observation:false,
   params:q.params,stock:sample(q,'stock',1),diluted:sample(q,'diluted',q.params.factor),pHSource:'calculated-equilibrium',temperatureC:core.constants.temperatureC});
 data=makeData(solution);committed=freeze({solution,data});
 function paintSource(q){if(!model.apply({result:q,showParticles:true,boardMode:'aliquot',view:'orbit'},compact(),false))return false;
   for(const c of Object.values(model.cups))c.shadow.visible=false;return true;}
 
 try{
   model=source.build(T,holder,{document,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
   if(!model||!solution?.ok||!model.apply({result:solution,showParticles:true,boardMode:'aliquot',view:'orbit'},compact(),false)){dispose();return null;}
   // Original contact texture is not a solid support; use the genuine existing
   // porcelain surface itself and keep the camera-only overlays unpositioned.
   for(const c of Object.values(model.cups))c.shadow.visible=false;
   wet.updateWorldMatrix(true,true);
   const env=new T.Box3(),feet=[];
   model.apparatus.traverseVisible(o=>{if(!o.isMesh||o.renderOrder===-20)return;const b=new T.Box3().setFromObject(o,true);env.union(b);
     if(close(b.min.y,D.deck,1e-6)&&b.max.y<D.deck+.020)feet.push({o,b});});
   const old=original.rearBench;
   if(!close(env.min.y,D.deck,1e-6)||feet.length!==11||env.min.x<old.minX+.02||env.max.x>old.maxX-.02||env.min.z<old.minZ+.02||env.max.z>old.maxZ-.02){dispose();return null;}
   // Every low original physical foot and the comparator's wide sole must
   // actually touch the old left porcelain, including its outer corners.
   const ray=new T.Raycaster(),supports=[],rearMeshes=[];
   rear.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material??[]).every(opaque))rearMeshes.push(o);});
   for(const {o,b}of feet){
     const attr=o.geometry?.attributes?.position;if(!attr){dispose();return null;}
     const points=[],centre=b.getCenter(V());centre.y=b.min.y;
     for(let j=0;j<attr.count;j++){const v=V().fromBufferAttribute(attr,j).applyMatrix4(o.matrixWorld);if(close(v.y,b.min.y,1e-6)&&!points.some(p=>p.distanceTo(v)<1e-7))points.push(v);}
     if(points.length<3){dispose();return null;}
     for(const v of [centre,...points.map(p=>p.clone().lerp(centre,.08))]){
       ray.set(V(v.x,D.deck+.01,v.z),V(0,-1,0));ray.far=.04;const hit=ray.intersectObjects(rearMeshes,false)[0];
       if(!hit||!close(hit.point.y,D.deck,1e-6)){dispose();return null;}
       supports.push(freeze({part:o.name||o.parent.name,point:freeze(v.toArray()),hitY:hit.point.y,surface:hit.object.name}));
     }
   }
   // Actual old-scene triangles above the contact plane must not intersect
   // the conservative entire solid source envelope. Huge static batches
   // are narrowed by actual vertex triangles, not treated as solid AABBs.
   const prism=env.clone();prism.min.y=D.deck+.0005;const tri=new T.Triangle(),b=new T.Box3();let oldTriangles=0,oldMeshes=0,interference=false;
   scene.traverseVisible(o=>{
     if(interference||!o.isMesh||within(o,holder)||o.material?.isShaderMaterial&&o.material.side===T.BackSide||![].concat(o.material??[]).some(opaque))return;
     if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox?.();if(!o.boundingBox)return;b.copy(o.boundingBox).applyMatrix4(o.matrixWorld);if(b.intersectsBox(prism))interference=true;return;}
     const g=o.geometry;if(!g?.boundingBox)g?.computeBoundingBox?.();if(!g?.boundingBox)return;b.copy(g.boundingBox).applyMatrix4(o.matrixWorld);if(!b.intersectsBox(prism))return;
     const p=g.attributes.position,index=g.index;if(!p){interference=true;return;}oldMeshes++;
     for(let j=0,n=index?.count??p.count;j+2<n;j+=3){oldTriangles++;tri.a.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(o.matrixWorld);tri.b.fromBufferAttribute(p,index?index.getX(j+1):j+1).applyMatrix4(o.matrixWorld);tri.c.fromBufferAttribute(p,index?index.getX(j+2):j+2).applyMatrix4(o.matrixWorld);
       if(Math.max(tri.a.x,tri.b.x,tri.c.x)<prism.min.x||Math.min(tri.a.x,tri.b.x,tri.c.x)>prism.max.x||Math.max(tri.a.y,tri.b.y,tri.c.y)<prism.min.y||Math.min(tri.a.y,tri.b.y,tri.c.y)>prism.max.y||Math.max(tri.a.z,tri.b.z,tri.c.z)<prism.min.z||Math.min(tri.a.z,tri.b.z,tri.c.z)>prism.max.z)continue;
       if(prism.intersectsTriangle(tri)){interference=true;break;}
     }
   });
   if(interference){dispose();return null;}
   ray.far=Infinity;holder.visible=true;wet.updateWorldMatrix(true,true);
   const rearPose=rear.matrix.elements.slice(),holderPose=holder.matrix.elements.slice();
   const view=freeze(original.toWorld(D.viewX,D.viewZ)),closeView=freeze(original.toWorld(D.viewX,D.closeZ));
   proof=freeze({feet:feet.length,supports:freeze(supports),oldTriangles,oldMeshes,intersections:0,
     footprint:freeze({min:freeze(env.min.toArray()),max:freeze(env.max.toArray())}),existingBlocker:old,view,closeView});
   const stock=model.apparatus.getObjectByName('stock-contents'),diluted=model.apparatus.getObjectByName('diluted-contents');
   function sourceValid(){return model&&within(model.apparatus,holder)&&model.root.parent===holder&&model.panel.parent===holder&&model.samples.parent===holder&&!model.panel.visible&&!model.samples.visible&&
     stock?.userData?.volume===1&&diluted?.userData?.volume===solution.params.factor&&model.data?.relativeVolumes?.stock===1&&model.data?.relativeVolumes?.diluted===solution.params.factor&&
     ['stock','diluted'].every(k=>{const p=model.apparatus.getObjectByName(k+'-model-ph-index'),surface=model.apparatus.getObjectByName(k+'-liquid-surface'),cursor=model.apparatus.getObjectByName(k+'-volume-cursor'),v=k==='stock'?1:solution.params.factor;
       const ph=solution[k].pH,mark=ph===7?'=7':ph<7&&Math.round(ph*100)===700?'<7':ph.toFixed(2);
       return shown(p)&&shown(surface)&&shown(cursor)&&p.userData?.source==='calculated-equilibrium'&&p.userData.pH===ph&&p.userData.display===mark&&
         close(p.position.y,1.15+(ph-2)*1.24)&&surface.userData?.relativeVolume===v&&close(surface.position.y,.63+.088*v)&&close(cursor.position.y,surface.position.y);});}
   function healthy(){const d=filter.door,r=filter.scienceRouting;return !dead&&shown(holder)&&holder.parent===wet&&rear.parent===wet&&within(wet,scene)&&shown(rear)&&same(rear.matrix.elements,rearPose)&&same(holder.matrix.elements,holderPose)&&
      d?.toWorld===original.toWorld&&d?.toLocal===original.toLocal&&d?.rects?.includes(original.rearBench)&&titration.door===d&&galvanic.door===d&&[filter,titration,galvanic].every(x=>r?.has?.(x))&&sourceValid();}
   function revoke(){pending=submission=null;}
   function admit(r,gate){if(admitted||typeof gate!=='function'||!healthy()||r?.door!==filter.door||r?.stationObject!==holder||r?.anchor!==anchor||r?.stage?.root!==holder||r?.view!==view)return false;admitted=r;readGate=gate;revoke();return true;}
   function release(r){if(admitted!==r)return false;admitted=null;readGate=null;revoke();return true;}
   function context(display,world){const s=scope(),gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;
     if(![filter,titration,galvanic,admitted].filter(Boolean).includes(s?.room)||!s.inRoom||s.hidden||s.busy||s.traveling||s.moving||s.drag||s.screenDrag||s.inspection||!healthy()||
        s.renderer!==renderer||s.scene!==scene||display!==renderer||world!==scene||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
        !gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||
        ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return null;
     const b=canvas.getBoundingClientRect?.(),layout=b&&[b.left,b.top,b.width,b.height];if(!layout||!layout.every(Number.isFinite)||layout[2]<32||layout[3]<32)return null;
     return {gl,seq,layout,room:s.room,seated:s.atBench===true&&s.position&&Math.hypot(s.position.x-view.x,s.position.z-view.z)<.065,extent:[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight]};}
   const pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
   function inFrame(camera){for(const x of [env.min.x,env.max.x])for(const y of [env.min.y,env.max.y])for(const z of [env.min.z,env.max.z]){
     const v=V(x,y,z).project(camera);if(![v.x,v.y,v.z].every(Number.isFinite)||Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=.99)return false;}return true;}
   function prepare(camera,display,world){revoke();const c=context(display,world);if(!c||!camera?.isCamera)return null;
     if(!paintSource(solution))return null;
     camera.updateWorldMatrix(true,false);if(!inFrame(camera))return null;pending=freeze({camera,c,pose:freeze(pose(camera)),data,solution,revision});return pending;}
   function present(ticket,display,world){const c=context(display,world);if(!ticket||ticket!==pending||!c||ticket.solution!==solution||ticket.data!==data||ticket.revision!==revision||awaiting&&(c.room!==admitted||!c.seated)||c.room!==ticket.c.room||c.gl!==ticket.c.gl||c.seq!==ticket.c.seq+1||!same(c.layout,ticket.c.layout)||!same(c.extent,ticket.c.extent)||
      !same(pose(ticket.camera),ticket.pose)||!(renderer.info?.render?.triangles>0)||!inFrame(ticket.camera)){revoke();return false;}
     const frame=freeze({camera:ticket.camera,pose:ticket.pose,gl:c.gl,seq:c.seq,layout:freeze(c.layout.slice()),extent:freeze(c.extent.slice()),model:holder,data,solution,revision,room:c.room,wholeFrustum:true,observation:false,interaction:false,measurement:false});if(c.room===admitted&&awaiting&&(!readGate||!readGate(frame,true))){revoke();return false;}if(c.room===admitted){committed=freeze({solution,data});awaiting=false;}submission=frame;pending=null;return true;}
   function receipt(){const c=context(renderer,scene),r=submission;return c&&r&&!awaiting&&r.revision===revision&&r.solution===solution&&r.room===c.room&&r.gl===c.gl&&r.seq===c.seq&&same(r.layout,c.layout)&&same(r.extent,c.extent)&&same(r.pose,pose(r.camera))?r:null;}
   function read(fresh=false){const r=receipt(),s=scope();return r&&admitted&&r.room===admitted&&s.atBench&&s.room===admitted&&s.position&&Math.hypot(s.position.x-view.x,s.position.z-view.z)<.065&&r.solution===committed.solution&&r.data===committed.data&&readGate&&readGate(r,fresh)?r:null;}
   const bad=(code,message,field=null)=>freeze({ok:false,code,message,field});
   function request(witness,input){if(awaiting||!witness||witness!==read(true))return bad('frame','等待同一教具当前画面。');
     const q=core.solve(input);if(!q.ok)return q;
     if(q.params.initial===solution.params.initial&&q.params.factor===solution.params.factor)return freeze({ok:true,unchanged:true});
     const previous=solution,previousData=data;solution=q;data=makeData(q);revision++;revoke();
     try{if(!paintSource(solution)||!sourceValid())throw Error('original model state');awaiting=true;return freeze({ok:true,pending:true});}
     catch(_){solution=previous;data=previousData;revision++;paintSource(solution);awaiting=false;return bad('model','原虚拟模型未接纳草稿。');}
   }
   function cancelPending(){if(!awaiting)return false;solution=committed.solution;data=committed.data;revision++;awaiting=false;paintSource(solution);revoke();return true;}

   if(!healthy()){dispose();return null;}
   return freeze({holder,model,anchor,proof,view,closeView,healthy,admit,release,prepare,present,revoke,read,request,cancelPending,dispose,get awaiting(){return awaiting;},get solution(){return solution;},get data(){return awaiting?null:committed.data;},get submission(){return receipt();}});
 }catch(error){dispose();throw error;}
}
return freeze({install,dims:D});
});
