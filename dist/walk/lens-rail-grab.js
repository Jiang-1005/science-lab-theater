/* Perspective, finite-rail grasp for the original native convex-lens model.
 * No camera, pointer capture, solver, or instrument update owns this module. */
(function(g){'use strict';
const axialViewLimit=.12, parallelLimit=.15;
const finiteVec=v=>Number.isFinite(v?.x)&&Number.isFinite(v?.y)&&Number.isFinite(v?.z);
const validRay=r=>finiteVec(r?.origin)&&finiteVec(r?.direction)&&
  r.direction.x*r.direction.x+r.direction.y*r.direction.y+r.direction.z*r.direction.z>1e-12;
function within(o,ancestor){for(;o;o=o.parent)if(o===ancestor)return true;return false;}
function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
const opaque=m=>m&&m.visible!==false&&m.depthWrite!==false&&m.transparent!==true;
const someOpaque=m=>(Array.isArray(m)?m:[m]).some(opaque);
const faceMaterial=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;
function physicalBounds(T,group,inverse){
  const bounds=new T.Box3(),body=new T.Matrix4(),p=new T.Vector3();
  group.traverseVisible(o=>{
    if(!o.isMesh||!someOpaque(o.material)||!o.geometry)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    const local=o.geometry.boundingBox;if(!local||local.isEmpty())return;
    body.multiplyMatrices(inverse,o.matrixWorld);
    for(const x of [local.min.x,local.max.x])
      for(const y of [local.min.y,local.max.y])
        for(const z of [local.min.z,local.max.z])bounds.expandByPoint(p.set(x,y,z).applyMatrix4(body));
  });
  return bounds;
}
function externalSolids(roots,apparatus){
  const solids=new Set();
  function visit(o){
    // Internal occluders already win the initial real apparatus pick. A
    // captured carriage need not be hit again at each point along the rail.
    if(!o||o===apparatus)return;
    if(o.isMesh&&someOpaque(o.material))solids.add(o);
    for(const child of o.children||[])visit(child);
  }
  for(const root of roots)if(root&&!within(root,apparatus))visit(root);
  return [...solids];
}
function plan(T,{stage,raycaster,rules,params,opaqueRoots=[]}={}){
  const parts=stage?.parts, frame=parts?.lamp?.parent;
  if(!T||!stage?.root||typeof stage.pick!=='function'||!frame||
    !within(frame,stage.root)||parts.screen?.parent!==frame||parts.rail?.parent!==frame||
    typeof rules?.validate!=='function'||!validRay(raycaster?.ray)||!Array.isArray(opaqueRoots))return null;
  const hit=stage.pick(raycaster);
  const field=hit?.part==='object'?'u':hit?.part==='screen'?'s':null;
  if(!field||!Number.isFinite(hit.distance)||hit.distance<0||!finiteVec(hit.point))return null;
  const carriage=field==='u'?parts.lamp:parts.screen;
  if(!within(hit.object,carriage)||!shown(hit.object))return null;
  const checked=rules.validate(params),spec=rules.limits?.[field];
  if(!checked?.ok||![spec?.min,spec?.max,spec?.step].every(Number.isFinite)||spec.min>=spec.max||spec.step<=0)return null;
  const origin=checked.params[field],sign=field==='u'?-1:1,precision=1/spec.step;
  if(!Number.isFinite(origin)||origin<spec.min||origin>spec.max||Math.abs(carriage.position.x-sign*origin)>1e-7)return null;
  const mount=frame.parent,stationParent=stage.root.parent;
  frame.updateWorldMatrix(true,true);
  const world=frame.matrixWorld.clone(),det=world.determinant();
  if(!(det>1e-12&&Number.isFinite(det)))return null;
  const inverse=world.clone().invert(), ray=new T.Ray(), unitWorld=new T.Vector3(), point=new T.Vector3();
  const at=hit.point.clone().applyMatrix4(inverse);
  const initialDirection=new T.Vector3().copy(raycaster.ray.direction).transformDirection(inverse);
  const normal=new T.Vector3(0,initialDirection.y,initialDirection.z);
  if(!finiteVec(at)||normal.lengthSq()<axialViewLimit)return null;
  normal.normalize();
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,at);
  const rail=physicalBounds(T,parts.rail,inverse),body=physicalBounds(T,parts.screen,inverse);
  if(rail.isEmpty()||body.isEmpty())return null;
  const edges=new T.Box3(
    new T.Vector3(rail.min.x,rail.min.y,Math.min(rail.min.z,body.min.z)),
    new T.Vector3(rail.max.x,body.max.y,Math.max(rail.max.z,body.max.z))
  ).expandByScalar(spec.step/2);
  if(!edges.containsPoint(at))return null;
  // These are the real wooden/metal or wall objects outside this fixture,
  // not an area of screen coordinates. Bound the cast to in front of the press/plane.
  const ownerRoots=opaqueRoots.slice(),solids=externalSolids(ownerRoots,frame),occlusionRay=new T.Raycaster();
  const tolerance=Math.cbrt(det)*.01;
  function occluded(input,distance,near=0){
    if(!solids.length||distance<=near+tolerance)return false;
    occlusionRay.set(input.origin,unitWorld.copy(input.direction).normalize());
    occlusionRay.near=near;occlusionRay.far=distance-tolerance;
    return occlusionRay.intersectObjects(solids,false).some(h=>shown(h.object)&&opaque(faceMaterial(h))&&
      ownerRoots.some(root=>within(h.object,root)));
  }
  if(occluded(raycaster.ray,hit.distance,raycaster.near||0))return null;
  function sample(input){
    if(!validRay(input)||!shown(hit.object)||frame.parent!==mount||stage.root.parent!==stationParent||
       !within(hit.object,carriage))return null;
    frame.updateWorldMatrix(true,false);
    // Fixed rail ownership: a teleported/moved host requires a fresh grasp.
    if(!frame.matrixWorld.equals(world))return null;
    ray.copy(input).applyMatrix4(inverse);
    if(plane.normal.dot(ray.direction)<parallelLimit)return null;
    const p=ray.intersectPlane(plane,point);
    if(!p||!edges.containsPoint(p))return null;
    const worldDistance=p.clone().applyMatrix4(world).distanceTo(input.origin);
    if(occluded(input,worldDistance))return null;
    const travel=p.x-at.x;
    // Match the original 0.1cm ruler drag without snapping an exactly typed
    // position just because the pointer travelled sideways or was tapped.
    // Snap numerical ties the same on both perspectives.
    const requested=Math.abs(travel)<spec.step/2-1e-9?origin:
      Math.round((origin+sign*travel)*precision+1e-10)/precision;
    const value=Math.min(spec.max,Math.max(spec.min,requested));
    const candidate=rules.validate({...checked.params,[field]:value});
    return candidate?.ok?candidate.params[field]:null;
  }
  return Object.freeze({kind:'lensRail',field,origin,sample});
}
const api=Object.freeze({plan});
if(typeof module==='object'&&module.exports)module.exports=api;
else g.ScienceLensRailGrab=api;
})(globalThis);
