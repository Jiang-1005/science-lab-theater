(function(g){'use strict';
function plan(T,{stage,raycaster,opaqueRoots=[],limits=[-30,90],initial}={}){
 const epoch=stage?.grabEpoch?.(),v=stage?.view?.(),detector=v?.detector,s=v?.solution?.geometry?.screen;
 if(!detector||!s||!raycaster?.ray||!Number.isInteger(initial)||initial<limits[0]||initial>limits[1])return null;
 const selected=receiverHit({stage,raycaster,opaqueRoots});if(!selected)return null;
 const hit=selected.hit,target=hit.point.clone();
 const n=new T.Vector3(s.normal[0],s.normal[1],0);
 const modelUnitsPerMM=(s.hi-s.lo)/s.widthMM;
 if(!(modelUnitsPerMM>0&&v.scale>0))return null;
 stage.root.updateWorldMatrix(true,false);
 const center=stage.root.localToWorld(new T.Vector3());
 const oneMM=stage.root.localToWorld(n.multiplyScalar(modelUnitsPerMM*v.scale)).sub(center);
 const mm=oneMM.length(); if(!(mm>0))return null;
 const axis=oneMM.multiplyScalar(1/mm);
 // Closest fairly face-on interaction plane that includes the shaft.
 // At axial views the screen can be clicked but a grab is ambiguous.
 const view=raycaster.ray.direction;
 const normal=view.clone().addScaledVector(axis,-view.dot(axis));
 if(normal.lengthSq()<.12)return null;
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal.normalize(),target);
 return Object.freeze({axis,worldPerMM:mm,point:target.clone(),screenAtOrigin:initial,mesh:hit.object,material:materialAt(hit),sample(ray){
   if(stage?.grabEpoch?.()!==epoch||!shown(detector)||!shown(hit.object))return null;
   const p=ray.intersectPlane(plane,new T.Vector3());if(!p)return null;
   const n=initial+Math.round(p.sub(target).dot(axis)/mm);
   return Math.min(limits[1],Math.max(limits[0],n));
 }});
}
function materialAt(h){return Array.isArray(h?.object.material)?h.object.material[h.face?.materialIndex]:h?.object.material;}
function solidMaterial(m){return !!(m&&m.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent&&m.opacity>=.98&&!(m.alphaTest>0&&(m.map||m.alphaMap)));}
function receiverHit({stage,raycaster,opaqueRoots=[]}={}){
 const v=stage?.view?.(),detector=v?.detector;if(!detector||!raycaster?.ray)return null;
 const realMeshes=stage.pickables.filter(o=>o===detector||descendant(o,detector));
 const nearMeshes=raycaster.intersectObjects(realMeshes,false);
 if(!nearMeshes.length)return null;
 const hit=nearMeshes.find(h=>shown(h.object)&&solidMaterial(materialAt(h)));
 if(!hit)return null;
 const hitDist=hit.distance;
 const roots=[stage.root,...opaqueRoots].filter(Boolean);
 // Generated beam/spot decoration and transparent panes are not pick or
 // taking precedence. Opaque parts of apparatus and room remain blockers.
 const solid=[];
 for(const r of roots)r.traverse(o=>{
   if(o.isMesh&&!o.isInstancedMesh&&shown(o)&&!descendant(o,detector)&&
       (Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.visible!==false&&m?.transparent!==true&&m?.depthWrite!==false))solid.push(o);
 });
 if(raycaster.intersectObjects(solid,false).some(h=>h.distance<hitDist-.0005))return null;
 return {hit,detector};
}
function descendant(o,ancestor){for(;o;o=o.parent)if(o===ancestor)return true;return false;}
function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
g.SciencePrismScreenGrab=Object.freeze({plan,receiverHit});
})(globalThis);
