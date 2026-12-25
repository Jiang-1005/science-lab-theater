(function(g){'use strict';
function plan(T,{stage,core,raycaster,opaqueRoots=[]}={}){
 const v=stage?.view?.(),carriage=v?.carriage,q=v?.state,um=core?.mount?.scenePerUm;
 if(!carriage||!q||!(um>0)||!raycaster?.ray)return null;
 const handles=stage.pickables.filter(o=>desc(o,carriage));
 const hit=raycaster.intersectObjects(handles,false).find(h=>shown(h.object));
 if(!hit)return null;
 const solids=new Set();
 for(const r of [stage.root,...opaqueRoots])r.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||handles.includes(o)||!shown(o))return;
   if((Array.isArray(o.material)?o.material:[o.material]).some(m=>m&&m.depthWrite!==false&&m.visible!==false&&m.transparent!==true))solids.add(o);
 });
 if(raycaster.intersectObjects([...solids],false).some(h=>h.distance<hit.distance-.0003))return null;
 stage.root.updateWorldMatrix(true,false);
 const xf=stage.root.matrixWorld.clone(), inverse=xf.clone().invert();
 const up=new T.Vector3(0,1,0).transformDirection(xf), hitPoint=hit.point.clone();
 const horizon=raycaster.ray.direction.clone().addScaledVector(up,-raycaster.ray.direction.dot(up));
 const inclination=Math.abs(raycaster.ray.direction.dot(up));
 const mix=Math.max(0,Math.min(1,(inclination-.18)/(.35-.18))),gain=mix*mix*(3-2*mix);
 const horizontal=new T.Plane().setFromNormalAndCoplanarPoint(up,hitPoint);
 const lateral=horizon.lengthSq()>.0001?up.clone().cross(horizon).normalize():null;
 const vertical=lateral?new T.Plane().setFromNormalAndCoplanarPoint(horizon.normalize(),hitPoint):null;
 const origin=hitPoint.clone().applyMatrix4(inverse);
 const originalStep=(n,m)=>Math.max(-m,Math.min(m,Math.round(n/10)*10))||0;
 return Object.freeze({point:hitPoint,hitObject:hit.object,depthGain:gain,
  sample(ray){
   const a=ray.intersectPlane(horizontal,new T.Vector3());
   const b=vertical&&ray.intersectPlane(vertical,new T.Vector3());
   if(a&&gain===1){
    const d=a.applyMatrix4(inverse).sub(origin);
    return {x:originalStep(q.x+d.x/um,core.limits.x),y:originalStep(q.y-d.z/um,core.limits.y)};
   }
   if(!b)return null;
   const across=b.sub(hitPoint).projectOnVector(lateral);
   if(a&&gain>0)across.lerp(a.sub(hitPoint),gain);
   const d=across.add(hitPoint).applyMatrix4(inverse).sub(origin);
   return {x:originalStep(q.x+d.x/um,core.limits.x),y:originalStep(q.y-d.z/um,core.limits.y)};
  }
 });
}
function desc(o,a){for(;o;o=o.parent)if(o===a)return true;return false;}
function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
g.ScienceMicroscopeSlideGrab=Object.freeze({plan});
})(globalThis);
