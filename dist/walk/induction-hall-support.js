/* Same-table reversible geometry adapter; no route, UI, renderer construction
 * or independent scene. The caller owns real room/gesture/frame authority. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInductionHallSupport=api;})(globalThis,function(){
'use strict';
const F=Object.freeze, names=['reference-rail','coil-holder','signed-meter'],eps=2e-7, visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
function install({T,world,circuit,transformer,donor,core,orbit,document:doc,renderer,scope,retireCircuit}={}){
 if(!T?.Group||!T?.Raycaster||!world?.isScene||!circuit?.root||!donor?.buildApparatus||!core?.solve||
    !renderer||typeof scope!=='function'||typeof retireCircuit!=='function'||!doc?.createElement)return null;
 const table=circuit.root,board=table.getObjectByName('Original series board coordinate scale'),inlay=table.getObjectByName('Inset nonconductive board');
 if(board?.parent!==table||inlay?.parent!==table||!inlay.isMesh||world.getObjectById(table.id)!==table)return null;
 const V=(...x)=>new T.Vector3(...x),mount=new T.Group(),datum=new T.Group(),padRoot=new T.Group();
 mount.name='induction | removable support cradle';datum.name='induction | original centimetre datum';padRoot.name='induction | actual sole shims';datum.scale.setScalar(.028);mount.add(datum,padRoot);
 const model=donor.buildApparatus(T,{parent:datum,document:doc,orbit,maxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1});
 if(!model||model.root.parent!==datum)return null;
 const material=new T.MeshStandardMaterial({color:0x536c63,roughness:.86,metalness:.08}),pads=new Map();
 let active=false,dead=false,boardWas=null,q=null,plan=null,layout=null;
 const rectBox=o=>{o.updateWorldMatrix(true,true);const inv=table.matrixWorld.clone().invert(),b=o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox);return b.clone().applyMatrix4(inv.multiply(o.matrixWorld));};
 function actualTable(){
   if(dead||!table.parent||board.parent!==table||inlay.parent!==table||world.getObjectById(table.id)!==table||!visible(table)||!visible(inlay))return null;
   table.updateWorldMatrix(true,true);const b=rectBox(inlay);
   if(!(b.max.x>b.min.x&&b.max.z>b.min.z&&Number.isFinite(b.max.y)))return null;
   return b;
 }
 // When detached, mount's own frame is exactly the table local frame.
 function update(){mount.updateWorldMatrix(true,true);}
 function relative(o,inv=mount.matrixWorld.clone().invert()){return inv.clone().multiply(o.matrixWorld);}
 function bounds(obj){
   update();const inv=mount.matrixWorld.clone().invert(),b=new T.Box3();obj.traverseVisible(o=>{
     if(!o.isMesh||!o.geometry?.attributes?.position)return;
     const mats=[].concat(o.material||[]);if(!mats.some(m=>m.visible!==false))return;
     // The standalone decorative contact glow is hidden by the donor.
     if(o.renderOrder===-10&&mats.every(m=>m.transparent))return;
     o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(relative(o,inv)));
   });return b;
 }
 // Actual lowest coplanar triangle faces, not an arbitrary floating box.
 // Central pad rectangles are wholly inside the original planar sole; every
 // pad is later ray-tested against its actual sole and real inlay.
 function soleFaces(mesh,inv){
   const g=mesh.geometry,a=g.attributes?.position,I=g.index;if(!a||a.count<3)return null;
   const M=relative(mesh,inv),verts=[];let low=Infinity;
   for(let i=0;i<a.count;i++){const p=V().fromBufferAttribute(a,i).applyMatrix4(M);if(![p.x,p.y,p.z].every(Number.isFinite))return null;verts.push(p);low=Math.min(low,p.y);}
   const flat=[];for(let i=0;i+2<(I?.count??a.count);i+=3){
     const ps=[0,1,2].map(k=>verts[I?I.getX(i+k):i+k]);
     if(ps.some(p=>Math.abs(p.y-low)>eps))continue;
     const area=Math.abs((ps[1].x-ps[0].x)*(ps[2].z-ps[0].z)-(ps[1].z-ps[0].z)*(ps[2].x-ps[0].x));
     if(area>1e-12)flat.push(...ps);
   }
   if(!flat.length)return null;
   const box=new T.Box3().setFromPoints(flat),x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2,
     w=(box.max.x-box.min.x)*.78,d=(box.max.z-box.min.z)*.78;
   return w>0&&d>0?{mesh,low,x,z,w,d}:null;
 }
 function soles(){
   const set=[];
   for(const name of names){
     const obj=model.root.getObjectByName(name);if(!obj)return null;
     const b=bounds(obj),hits=[],inv=mount.matrixWorld.clone().invert();
     obj.traverseVisible(o=>{if(!o.isMesh)return;const s=soleFaces(o,inv);if(s&&Math.abs(s.low-b.min.y)<eps)hits.push({...s,name});});
     if(!hits.length)return null;set.push(...hits);
   }
   return set;
 }
 const rightBox=(b,tableBox)=>b.min.x>=tableBox.min.x+eps&&b.max.x<=tableBox.max.x-eps&&b.min.z>=tableBox.min.z+eps&&b.max.z<=tableBox.max.z-eps&&b.min.y>=tableBox.max.y-eps;
 function fit(){
   const box=actualTable();if(!box)return null;
   const previous=datum.position.clone();datum.position.set(0,0,0);update();
   const extent=new T.Box3();for(const distance of [1,25])for(const radius of [1,6])for(const turns of [1,120])for(const polarity of [-1,1]){
     const q0=core.solve({distance,radius,turns,polarity,speed:0});
     if(!model.prepare({result:q0,showField:false,view:'orbit'},{width:640,height:440})){datum.position.copy(previous);return null;}
     extent.union(bounds(model.root));
   }
   const centre=extent.getCenter(V()),tc=box.getCenter(V());
   datum.position.set(tc.x-centre.x,box.max.y-extent.min.y,tc.z-centre.z);
   const shifted=extent.clone().translate(datum.position);
   if(!rightBox(shifted,box)){datum.position.copy(previous);return null;}
   return {box,extent:shifted,position:datum.position.clone()};
 }
 layout=fit();if(!layout){model.destroy();material.dispose();return null;}
 function updatePads(list,box){
   if(!list?.length)return false;
   const live=new Set();for(const s of list){
     const gap=s.low-box.max.y;if(gap < -eps||gap>.004||
       s.x-s.w/2<box.min.x||s.x+s.w/2>box.max.x||s.z-s.d/2<box.min.z||s.z+s.d/2>box.max.z)return false;
     if(gap<=eps)continue;
     live.add(s.mesh);let pad=pads.get(s.mesh);
     if(!pad){const geometry=new T.BoxGeometry(1,1,1);pad=new T.Mesh(geometry,material);pad.name='induction fitted support · '+s.name;pad.userData.soleId=s.mesh.id;padRoot.add(pad);pads.set(s.mesh,pad);}
     pad.scale.set(s.w,gap,s.d);pad.position.set(s.x,box.max.y+gap/2,s.z);pad.visible=true;
     pad.userData.contact={low:box.max.y,high:s.low,group:s.name};
   }
   for(const [key,m] of pads)if(!live.has(key))m.visible=false;
   update();return true;
 }
 function apply(next,o={}){
   if(dead||!next?.ok)return false;const box=actualTable();if(!box)return false;
   const old=q;
   if(!model.prepare({result:next,showField:!!o.showField,view:o.view||'orbit',camera:o.camera},{width:o.width||640,height:o.height||440}))return false;
   const b=bounds(model.root),feet=soles();
   if(!rightBox(b,box)||!updatePads(feet,box)){
     if(old){model.prepare({result:old,showField:false,view:'orbit'},{width:640,height:440});updatePads(soles(),box);}
     return false;
   }
   q=next;plan={bounds:b,feet,box,view:o.view||'orbit'};model.presentView(plan.view);return true;
 }
 // Renderer and current scene are supplied by the real host, not simulated by
 // this module. No active swap if scope/old controller is unavailable.
 function eligible(){const s=scope();return !!actualTable()&&s?.ready===true&&s.scene===world&&s.renderer===renderer&&s.focused!==false&&!s.moving&&!s.drag&&!s.inspection&&!transformer?.blocks;}
 function enter(next=core.solve({...core.defaults,speed:0})){
   if(active||!eligible()||board.visible!==true||!apply(next))return false;
   if(!eligible()||retireCircuit()!==true)return false;
   boardWas=board.visible;table.add(mount);board.visible=false;active=true;update();
   return true;
 }
 function exit(){if(!active)return false;mount.removeFromParent();if(board.parent===table)board.visible=boardWas;boardWas=null;active=false;return true;}
 function prepare(next,o){return !!active&&eligible()&&apply(next,o);}
 function eye(){
   if(!active||!q)return null;
   update();const cam=model.camera.clone(),scale=datum.getWorldScale(V()).x;
   cam.position.copy(datum.localToWorld(model.camera.position.clone()));cam.quaternion.premultiply(datum.getWorldQuaternion(new T.Quaternion()));
   cam.top*=scale;cam.bottom*=scale;cam.left*=scale;cam.right*=scale;cam.near*=scale;cam.far*=scale;
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   // Same orthographic projection, shorter real observation distance so the
   // front eye is not placed behind a pavilion wall. Keep ≥6.5cm in front
   // of every conservative original visible geometry corner.
   const forward=cam.getWorldDirection(V());let nearDepth=Infinity,farDepth=-Infinity;
   model.root.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;
     if(o.renderOrder===-10)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;
     for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
       const d=o.localToWorld(V(x,y,z)).sub(cam.position).dot(forward);
       nearDepth=Math.min(nearDepth,d);farDepth=Math.max(farDepth,d);
     }
   });
   if(!Number.isFinite(nearDepth)||!Number.isFinite(farDepth))return null;
   const advance=Math.max(0,nearDepth-.065);cam.position.addScaledVector(forward,advance);cam.near=.003;cam.far=Math.max(.25,farDepth-advance+.30);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();return cam;
 }
 function rayAt(eye,screen,rect){
   const ray=new T.Raycaster(),x=(screen[0]-rect.left)*2/rect.width-1,y=1-(screen[1]-rect.top)*2/rect.height;
   ray.setFromCamera({x,y},eye);ray.near=eye.near;ray.far=eye.far;return ray;
 }
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return visible(o)&&o.isMesh&&m?.visible!==false&&!m?.transparent&&m?.depthWrite!==false&&m?.colorWrite!==false;};
 function hit(x,y,cam,rect){
   if(!active||!eligible()||!cam?.isCamera||!rect||rect.width<=0||rect.height<=0||!Number.isFinite(x)||!Number.isFinite(y)||x<rect.left||x>rect.left+rect.width||y<rect.top||y>rect.top+rect.height)return null;
   const ray=rayAt(cam,[x,y],rect);return ray.intersectObject(world,true).find(solid)??null;
 }
 function grip(x,y,cam,rect){
   const h=hit(x,y,cam,rect);if(!h||!model.isGripTarget(h.object,plan.view))return null;
   const v=model.axis.map(p=>model.root.localToWorld(V(...p))),a=v[0].clone().project(cam),b=v[1].clone().project(cam);
   const ax=(b.x-a.x)*rect.width/2,ay=(a.y-b.y)*rect.height/2,scale=v[0].distanceTo(v[1]);
   if(Math.hypot(ax,ay)<rect.height/(cam.top-cam.bottom)*scale*.23)return null;
   return {ax,ay,object:h.object,axis:v};
 }
 function current(){return active?{q,plan,mount,datum,pads:[...pads.values()].filter(x=>x.visible)}:null;}
 function dispose(){if(dead)return;exit();dead=true;for(const p of pads.values())p.geometry.dispose();pads.clear();material.dispose();model.destroy();mount.clear();}
 return F({enter,exit,prepare,eye,hit,grip,current,dispose,model,get active(){return active;},get mount(){return mount;}});
}
return F({install});
});
