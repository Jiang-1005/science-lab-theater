/* Private physical prerequisite only. Original virtual classroom cups share the
 * already authored science pavilion desk; the route and renderer remain the
 * walk owner's. No independent canvas, camera, teacher controls or record. */
(function(root,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceCondensationCupHallMount=api;})(globalThis,function(){
'use strict';
const name='condensation cup original apparatus | mutually exclusive science desk mount',scale=.2,eps=2e-6;
const occupants=['separate sealed equilibrium instrument','separate vented equilibrium instrument'];
const close=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<eps;
const under=(o,root)=>{for(let p=o;p;p=p.parent)if(p===root)return true;return false;};
const shown=o=>{if(!o)return false;for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
const materialAt=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;
const opaque=m=>m&&m.visible!==false&&m.colorWrite!==false&&m.depthTest!==false&&m.depthWrite!==false&&!m.transparent&&(m.opacity??1)>=.999&&!(m.alphaTest>0&&(m.map||m.alphaMap));
const unique=(p,n)=>{const xs=p.children.filter(o=>o.name===n);return xs.length===1?xs[0]:null;};
function bounds(T,object,reference){
 reference.updateWorldMatrix(true,false);object.updateWorldMatrix(true,true);
 const inv=reference.matrixWorld.clone().invert(),box=new T.Box3(),m=new T.Matrix4(),p=new T.Vector3(),point=new T.Vector3(),iM=new T.Matrix4(),matrix=new T.Matrix4();
 object.traverseVisible(o=>{const a=o.geometry?.getAttribute('position');if(!a?.count)return;m.multiplyMatrices(inv,o.matrixWorld);
  const instances=o.isInstancedMesh?o.count:1;
  for(let j=0;j<instances;j++){if(o.isInstancedMesh){o.getMatrixAt(j,iM);matrix.multiplyMatrices(m,iM);}else matrix.copy(m);
   for(let i=0;i<a.count;i++)box.expandByPoint(point.copy(p.fromBufferAttribute(a,i)).applyMatrix4(matrix));}
 });return box;
}
function install({T,scene,stage,hall,core,donor,document:doc}={}){
 if(!T?.Group||!scene?.isScene||hall?.name!=='science pavilion'||!under(hall,scene)||stage?.root?.name!=='independent paired inverted-cup teaching rig'||!under(stage.root,hall)||!shown(stage.root)||!core?.solve||!donor?.buildApparatus||stage.root.getObjectByName(name))return null;
 const host=stage.root,old=occupants.map(n=>unique(host,n)),support=unique(host,'genuine grounded comparison pedestal'),deck=support&&unique(support,'solid matte work surface under both tanks');
 if(old.some(o=>!o?.isGroup||!shown(o))||!deck?.isMesh||!shown(deck)||!opaque(deck.material))return null;
 const board=bounds(T,deck,host),worldBoard=bounds(T,deck,scene),dims=board.getSize(new T.Vector3());
 if(![1.995,.05,.582].every((v,i)=>close(dims.getComponent(i),v))||!close(board.max.y,.4)||!close(worldBoard.max.y,.4))return null;
 const carrier=new T.Group();carrier.name=name;carrier.scale.setScalar(scale);carrier.visible=true;
 let apparatus=null,dead=false,active=false,solution=null,previous=null,anchor=null,certificate=null,section=null;
 const v=new T.Vector3(),ray=new T.Raycaster();
 function cleanup(){apparatus?.dispose();carrier.removeFromParent();dead=true;}
 try{
  // Initial original solution and all authored closed-cup meshes are used;
  // no physical donor part is rebuilt, rescaled individually, or replaced.
  apparatus=donor.buildApparatus(T,{parent:carrier,document:doc,sectionSeat:true});solution=core.solve(core.DEFAULTS);
  if(!apparatus?.root||!solution?.ok||!apparatus.applySolution(solution)||!apparatus.setSelection(null,null)){cleanup();return null;}
  const modelBox=bounds(T,apparatus.root,apparatus.root),mid=board.getCenter(new T.Vector3());
  if(modelBox.isEmpty()||!close(modelBox.min.y,-.165)||!close(modelBox.max.y,3.277)){cleanup();return null;}
  carrier.position.set(mid.x-(modelBox.min.x+modelBox.max.x)*scale*.5,board.max.y-modelBox.min.y*scale,mid.z-(modelBox.min.z+modelBox.max.z)*scale*.5);
  anchor=new T.Object3D();anchor.name='condensation cup original paired model centre';anchor.position.set(0,(modelBox.min.y+modelBox.max.y)*.5,0);carrier.add(anchor);
  host.add(carrier);host.updateWorldMatrix(true,true);
  const placed=bounds(T,apparatus.root,host),margins=[placed.min.x-board.min.x,board.max.x-placed.max.x,placed.min.z-board.min.z,board.max.z-placed.max.z];
  if(margins.some(x=>x<.018)||!close(placed.min.y,board.max.y)){cleanup();return null;}
  // The real open annular seats touch the real table plane, not a bounding-box proxy.
  const samples=[];
  for(const id of ['A','B']){
   const vessel=apparatus.cupRoot(id),foot=vessel?.getObjectByName('condensation-cup-open-seat-'+id.toLowerCase());
   if(!foot?.isMesh||!opaque(foot.material)){cleanup();return null;}
   for(const r of [1.0,1.10,1.16])for(let i=0;i<12;i++){
    const a=i*Math.PI/6,origin=foot.localToWorld(v.set(r*Math.sin(a),-.165,r*Math.cos(a))).clone();
    ray.set(origin.clone().add(new T.Vector3(0,-.012,0)),new T.Vector3(0,1,0));ray.near=0;ray.far=.04;
    const sole=ray.intersectObject(foot,false).find(h=>opaque(materialAt(h)));
    ray.set(origin.clone().add(new T.Vector3(0,.02,0)),new T.Vector3(0,-1,0));ray.far=.04;
    const top=ray.intersectObject(deck,false).find(h=>opaque(materialAt(h)));
    if(!sole||!top||!close(sole.point.y,top.point.y)){cleanup();return null;}samples.push(Math.abs(sole.point.y-top.point.y));
   }
  }
  certificate=Object.freeze({scale,deckHeight:worldBoard.max.y,margins:Object.freeze(margins),seatSamples:samples.length,maxSeatGapM:Math.max(...samples),extent:Object.freeze(placed.getSize(new T.Vector3()).toArray())});
  carrier.visible=false;
 }catch(e){cleanup();throw e;}
 const lease=[host,support,deck,carrier,apparatus.root].map(o=>{o.updateWorldMatrix(true,false);return [o,o.parent,o.geometry,Array.from(o.matrixWorld.elements)];});
 const verify=()=>!dead&&under(hall,scene)&&shown(host)&&shown(deck)&&old.every(o=>o.parent===host)&&lease.every(([o,p,geo,m])=>{o.updateWorldMatrix(true,false);return o.parent===p&&o.geometry===geo&&m.every((v,i)=>close(o.matrixWorld.elements[i],v));});
 function occupied(){
  if(dead||!active)return false;
  if(!verify()||!carrier.visible||!old.every(o=>o.visible===false)||!shown(apparatus.root)){hide();return false;}
  return true;
 }
 function update(params=core.DEFAULTS,{revealed=true}={}){if(!occupied())return false;const q=core.solve(params);if(!q.ok||!apparatus.applySolution(q,{revealed}))return false;solution=q;return true;}
 function show(params=core.DEFAULTS,options={}){
  if(active)return occupied()&&update(params,options);
  if(!verify()||old.some(o=>!shown(o))||carrier.visible)return false;
  const q=core.solve(params);if(!q.ok||!apparatus.applySolution(q,{revealed:options.revealed!==false})||!apparatus.setSelection(null,null))return false;
  previous=old.map(o=>o.visible);old.forEach(o=>{o.visible=false});carrier.visible=true;active=true;solution=q;return true;
 }

 function selectSection(id=null){
  if(!occupied()||id!==null&&!['A','B'].includes(id))return false;
  if(id===null){if(!apparatus.setSelection(null,null))return false;section=null;return true;}
  const made=apparatus.prepareSection(id);if(!made?.part||!made.beads||!apparatus.setSelection(id,id))return false;
  section=id;return true;
 }
 function hide(){if(dead||!active)return false;apparatus.setSelection(null,null);section=null;carrier.visible=false;old.forEach((o,i)=>{if(o.parent===host&&o.visible===false)o.visible=previous[i];});previous=null;active=false;return true;}
 function orderForCamera(camera){
  if(!occupied()||!camera?.isCamera||!under(camera,scene)&&camera.parent!==null)return false;
  camera.updateWorldMatrix(true,false);return apparatus.orderForView(apparatus.root.worldToLocal(camera.getWorldPosition(new T.Vector3())));
 }
 // Many real observation rays in one current scene: update transforms
 // once and share only the list of current opaque outside meshes. Every
 // ray still chooses the donor and actual first blockers independently.
 function pickMany(sources){
  if(!Array.isArray(sources)||!sources.length||sources.length>16||!occupied())return null;
  scene.updateWorldMatrix(true,true);const blockersByLayer=new Map();
  const blockersFor=cast=>{const key=cast.layers.mask;if(!blockersByLayer.has(key)){const out=[];scene.traverseVisible(o=>{if(o.isMesh&&!under(o,apparatus.root)&&o.layers.test(cast.layers)&&[].concat(o.material??[]).some(opaque))out.push(o);});blockersByLayer.set(key,out);}return blockersByLayer.get(key);};
  return sources.map(source=>{
  if(!source?.ray||!Number.isFinite(source.ray.direction.lengthSq())||Math.abs(source.ray.direction.lengthSq()-1)>1e-6)return null;
  const cast=new T.Raycaster(source.ray.origin.clone(),source.ray.direction.clone(),source.near,source.far);cast.layers.mask=source.layers.mask;cast.params=source.params;
  const hit=apparatus.pickSurface(cast);if(!hit||!shown(hit.object)||!under(hit.object,apparatus.root))return null;
  // Only actual preceding opaque outside meshes in the same existing scene
  // can block it. Transparent donor-layer choices stay with source picker.
  cast.far=hit.distance-1e-7;
  if(cast.far<=cast.near)return null;
  if(cast.intersectObjects(blockersFor(cast),false).some(h=>opaque(materialAt(h))))return null;
  return hit;});
 }
 function pick(source){return pickMany([source])?.[0]??null;}
 function dispose(){if(dead)return;hide();cleanup();}
 return Object.freeze({root:carrier,apparatus,anchor,certificate,show,hide,update,orderForCamera,pick,pickMany,verify,dispose,selectSection,get section(){return section;},get active(){return occupied();},get solution(){return solution;}});
}
return Object.freeze({install});
});
