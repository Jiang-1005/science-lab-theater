/* Dedicated, reversible physical fit trial only. No native route, no world
 * camera/renderer ownership, no user-facing chemical actions or record grants. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceMassTableTrial=a;})(globalThis,function(){'use strict';
const F=Object.freeze;
function install({T,scene,owner,core,donor,renderer,document,scope}={}){
 if(!T?.Box3||!T?.Raycaster||!scene?.isScene||!owner?.table?.isObject3D||!owner.model?.isObject3D||!core?.solve||!donor?.createApparatus||typeof scope!=='function')return null;
 const table=owner.table,deck=table.getObjectByName('Molecule display grounded worktop');
 if(!deck?.isMesh||deck.parent!==table||scene.getObjectById(table.id)!==table||owner.model.parent!==table)return null;
 const plates=table.children.filter(o=>o.name.startsWith('Scale-identical virtual model display platform '));
 const tags=table.children.filter(o=>o.name.startsWith('Schematic model plate '));
 if(plates.length!==2||tags.length!==2)return null;
 const oldPieces=[owner.model,...plates,...tags],oldVisibility=new Map(),carrier=new T.Group();
 carrier.name='Reversible mass donor fit trial';carrier.visible=false; // idle source remains completely outside the world
 const mdl=donor.createApparatus({T,parent:carrier,core,renderer,document});
 if(!mdl){carrier.removeFromParent();return null;}
 const V=(...a)=>new T.Vector3(...a),shown=o=>{for(let x=o;x;x=x.parent)if(x.visible===false)return false;return true;},localInv=new T.Matrix4(),mat=new T.Matrix4(),p=V();
 let lease=null,dead=false,proof=null,approved=null;
 function inside(o,a){for(let n=o;n;n=n.parent)if(n===a)return true;return false;}
 function treeBox(group,relative){
  relative.updateWorldMatrix(true,true);localInv.copy(relative.matrixWorld).invert();
  const out=new T.Box3();
  group.traverseVisible(o=>{
   if(!o.isMesh)return;
   if(o.isInstancedMesh)o.computeBoundingBox();else o.geometry.computeBoundingBox();
   const b=o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox;
   if(!b||b.isEmpty())return;mat.multiplyMatrices(localInv,o.matrixWorld);
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])out.expandByPoint(p.set(x,y,z).applyMatrix4(mat));
  });return out;
 }
 function opaque(o){return o.isMesh&&[].concat(o.material??[]).every(m=>m&&m.transparent!==true&&m.depthWrite!==false&&m.colorWrite!==false);}
 function oldStateIntact(l){table.updateWorldMatrix(true,false);deck.updateWorldMatrix(true,false);return shown(table)&&table.matrixWorld.equals(l.tableWorld)&&deck.matrixWorld.equals(l.deckWorld)&&owner.state()===l.oldState&&owner.records()===l.oldRecords&&owner.station.door===l.door&&owner.station.door.rects===l.rects&&
  oldPieces.every((o,i)=>o.parent===table&&o.matrix.equals(l.oldMatrices[i]));}
 function retiredBoundary(token){const s=scope();return !dead&&!!token&&s?.explicitTrial===token&&s.scene===scene&&s.renderer===renderer&&s.oldRetired===true&&
  s.noTravel===true&&s.noPointer===true&&shown(table)&&owner.holding()===false&&owner.station?.controls?.element?.hidden===true&&scene.getObjectById(table.id)===table;}
 function close(){
  if(!lease)return false;carrier.visible=false;
  for(const [o,v] of oldVisibility)o.visible=v;oldVisibility.clear();carrier.removeFromParent();table.updateWorldMatrix(true,true);
  const stable=oldStateIntact(lease);lease=null;proof=null;approved=null;return stable;
 }
 function dispose(){if(dead)return false;if(lease&&!close())return false;dead=true;mdl.destroy();carrier.removeFromParent();return true;}
 function current(token){
  if(!lease||lease.token!==token)return false;
  if(!retiredBoundary(token)||!oldStateIntact(lease)||!carrier.visible||carrier.parent!==table||scene.getObjectById(mdl.root.id)!==mdl.root||oldPieces.some(o=>o.visible!==false)){close();return false;}
  return true;
 }
 function begin(token){
  if(lease||carrier.parent!==null||mdl.root.parent!==carrier||!retiredBoundary(token)||oldPieces.some(o=>o.parent!==table))return null;
  table.updateWorldMatrix(true,true);deck.updateWorldMatrix(true,false);
  lease={token,oldState:owner.state(),oldRecords:owner.records(),oldMatrices:oldPieces.map(o=>o.matrix.clone()),tableWorld:table.matrixWorld.clone(),deckWorld:deck.matrixWorld.clone(),door:owner.station.door,rects:owner.station.door.rects};
  try{
   // Measurements are made synchronously with no render or route action.
   // The old model remains shown until the new source's feasible fit is proved.
   const envelope=new T.Box3();carrier.position.set(0,0,0);carrier.scale.setScalar(1);carrier.visible=false;table.add(carrier);
   for(const escape of [0,50,100])for(const progress of [0,.25,.5,.75,1]){
    const q=core.solve({...core.defaults,escape},progress);if(!mdl.update(q))throw Error('original virtual model rejected');
    const b=treeBox(mdl.root,carrier);if(b.isEmpty())throw Error('empty source');envelope.union(b);
   }
   const size=envelope.getSize(V()),centre=envelope.getCenter(V());
   const support=treeBox(deck,table),extent=support.getSize(V()),c=support.getCenter(V());
   const scale=Math.min((extent.x-.064)/size.x,(extent.z-.064)/size.z,.068);
   if(!Number.isFinite(scale)||scale<.045)throw Error('real support too small');
   // Find actual original underside rubber pads, not a fake support cube.
   const bench=mdl.root.getObjectByName('mass-bench'),feet=bench?.children.filter(o=>o.isMesh&&o.geometry?.type==='CylinderGeometry'&&Math.abs(Math.abs(o.position.x)-11.58)<1e-5&&Math.abs(Math.abs(o.position.z)-5.18)<1e-5&&Math.abs(o.position.y+.545)<1e-5);
   if(feet?.length!==4)throw Error('original four bench contact soles missing');
   const floor=treeBox(feet[0],carrier).min.y;
   if(feet.some(o=>Math.abs(treeBox(o,carrier).min.y-floor)>1e-7))throw Error('uneven original sole plane');
   carrier.position.set(c.x-centre.x*scale,support.max.y-floor*scale,c.z-centre.z*scale);carrier.scale.setScalar(scale);
   // Now enter explicit mutually exclusive state. All original geometry and
   // old model and record identities stay allocated and unchanged.
   for(const o of oldPieces){oldVisibility.set(o,o.visible);o.visible=false;}
   carrier.visible=true;table.updateWorldMatrix(true,true);
   const fit=new T.Box3();for(const escape of [0,50,100])for(const progress of [0,.25,.5,.75,1]){
    const q=core.solve({...core.defaults,escape},progress);if(!mdl.update(q))throw Error('original model rejected after fit');fit.union(treeBox(mdl.root,table));
   }
   if(fit.min.x<support.min.x+.025||fit.max.x>support.max.x-.025||fit.min.z<support.min.z+.025||fit.max.z>support.max.z-.025)
    throw Error('extreme source overhang');
   const conservative=fit.clone();conservative.max.y+=.04;approved=conservative;
   const up=V(0,1,0).transformDirection(table.matrixWorld),ray=new T.Raycaster(),hits=[],blockers=[];
   scene.traverseVisible(o=>{if(opaque(o)&&!inside(o,carrier))blockers.push(o);});
   // Rays from real underside samples to the existing desk. All hidden old
   // apparatus is excluded by actual visibility, not ignored as a fake floor.
   for(const foot of feet){
    foot.geometry.computeBoundingBox();const a=foot.geometry.boundingBox,ctr=a.getCenter(V()),r=Math.min((a.max.x-a.min.x)/2,(a.max.z-a.min.z)/2);
    const points=[V(ctr.x,a.min.y,ctr.z)];for(let i=0;i<8;i++){const theta=i*Math.PI/4;points.push(V(ctr.x+r*.65*Math.cos(theta),a.min.y,ctr.z+r*.65*Math.sin(theta)));}
    for(const q of points){const sole=foot.localToWorld(q);ray.set(sole.clone().addScaledVector(up,.023),up.clone().negate());ray.far=.06;
      const h=ray.intersectObjects(blockers,false)[0];if(h?.object!==deck||h.point.distanceTo(sole)>2e-6)throw Error('original desk support ray lost');hits.push(F({world:F(sole.toArray()),gap:h.point.distanceTo(sole)}));}
   }
   // Conservative collision gate: test the actual surrounding opaque mesh
   // triangles against the new extreme world envelope above the desk.
   const W=new T.Box3();for(const x of [fit.min.x,fit.max.x])for(const y of [support.max.y+.001,conservative.max.y])for(const z of [fit.min.z,fit.max.z])W.expandByPoint(table.localToWorld(V(x,y,z)));
   const tri=new T.Triangle(),oldBox=new T.Box3(),obstructed=[];let triangles=0,checked=0;
   for(const o of blockers){
    if(o===deck)continue;oldBox.setFromObject(o,true);if(!oldBox.intersectsBox(W))continue;checked++;
    const pos=o.geometry?.attributes?.position,idx=o.geometry?.index,n=idx?.count??pos?.count;if(!pos||o.isInstancedMesh){obstructed.push(o.name||'unsupported blocker');continue;}
    const a=tri.a,b=tri.b,c=tri.c;for(let i=0;i+2<n;i+=3){
     a.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld);
     b.fromBufferAttribute(pos,idx?idx.getX(i+1):i+1).applyMatrix4(o.matrixWorld);
     c.fromBufferAttribute(pos,idx?idx.getX(i+2):i+2).applyMatrix4(o.matrixWorld);triangles++;
     if(W.intersectsTriangle(tri)){obstructed.push(o.name||o.parent?.name);break;}
    }
   }
   if(obstructed.length)throw Error('actual solid interferes: '+obstructed.join(','));
   mdl.update(core.solve(core.defaults,0));
   proof=F({scale,states:15,sourceEnvelope:F([F(envelope.min.toArray()),F(envelope.max.toArray())]),realDeck:F([F(support.min.toArray()),F(support.max.toArray())]),fittedEnvelope:F([F(fit.min.toArray()),F(fit.max.toArray())]),supports:F(hits),conservativeHeadroom:.04,surroundingOpaqueTriangles:triangles,checkedMeshes:checked,collisions:F(obstructed),oldObjects:oldPieces.length});
   if(!current(token))throw Error('trial boundary changed');return proof;
  }catch(e){close();return F({rejected:true,reason:String(e?.message??e)});}
 }
 function update(token,progress,escape){
  if(!current(token)||![progress,escape].every(Number.isFinite)||!approved)return false;
  const previous=mdl.snapshot(),previousRef=mdl.reference(),q=core.solve({...core.defaults,escape},progress);
  const ref=previousRef&&core.scaleChange(previousRef,q).ok?previousRef:null;
  if(!mdl.update(q,ref))return false;
  const b=treeBox(mdl.root,table),a=approved.clone().expandByScalar(1e-7);
  if(!a.containsBox(b)){mdl.update(previous,previousRef);return false;}return true;
 }
 function reference(token,ref){
  return current(token)&&mdl.snapshot()&&mdl.update(mdl.snapshot(),ref);
 }
 function key(token,k){return current(token)&&mdl.setReferenceKey(k);}
 function snapshot(token){return current(token)?mdl.snapshot():null;}
 function currentReference(token){return current(token)?mdl.reference():null;}
 function prepare(token,eye){return current(token)?mdl.prepare(eye):null;}
 // close always restores source visibility even if the explicit trial gate
 // was lost. No model reset or mutation of shared room collision data.
 return F({table,deck,root:mdl.root,carrier,begin,close,dispose,current,prepare,update,reference,key,snapshot,currentReference,get proof(){return proof},get oldObjects(){return F(oldPieces.slice())}});
}
return F({install});
});
