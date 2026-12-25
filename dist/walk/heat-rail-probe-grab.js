/* In-world perspective and calibrated close-view grasp of the original clamp.
 * Owns no canvas, pointer capture, stage pose, physics state or renderer. */
(function(g,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else g.ScienceHeatRailProbeGrab=api;
})(globalThis,function(){
  'use strict';
  const STEP=.005,MIN_PX_PER_M=200,MIN_TRANSVERSE_SQ=.12;
  // Millimetre attachment surfaces are not enlarged by a circle, AABB,
  // ray tolerance or backdrop catch plane. Only these original solids grab.
  const GRIPS=new Set(['heat-rail-probe-bridge','heat-rail-probe-jaw','heat-rail-probe-grip',
    'heat-rail-probe-meter-body','heat-rail-probe-meter-side-trim']);
  const PAINT=new Set(['heat-rail-ruler-print','heat-rail-manifold-readout','heat-rail-letter-A','heat-rail-letter-B',
    'heat-rail-probe-readout-A','heat-rail-probe-readout-B']);
  const isPaint=o=>PAINT.has(o.name)||o.name.startsWith('heat-rail-thermal-');
  const finite=v=>[v?.x,v?.y,v?.z].every(Number.isFinite);
  function within(o,root){for(;o;o=o.parent)if(o===root)return true;return false;}
  function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
  // Respect actual face material, not one translucent face in a material
  // array. Glazing, photo overlays, invisible depth-only helpers and masked
  // pictograms do not become opaque owners. Solid metal/wood still occlude
  // through any such display layer. No screen-space opacity guessing.
  const solid=m=>!!m&&m.visible!==false&&m.transparent!==true&&m.depthWrite!==false&&m.colorWrite!==false&&
    (m.opacity??1)>=.999&&!(m.alphaTest>0&&(m.map||m.alphaMap));
  const modelMesh=o=>o.isMesh&&o.geometry;
  const possible=(o,root)=>modelMesh(o)&&!(within(o,root)&&isPaint(o));
  const solidSurface=o=>(Array.isArray(o.material)?o.material:[o.material]).some(solid);
  const solidNode=(o,root)=>possible(o,root)&&solidSurface(o);
  const solidHit=h=>solid(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material);
  function plan(T,{stage,raycaster,camera,rect,core,params,opaqueRoots=[],modelUnitsPerMetre=50}={}){
    const root=stage?.root,a=stage?.probeRoots?.A,b=stage?.probeRoots?.B,raw=raycaster?.ray;
    const w=rect?.width,h=rect?.height,perspective=camera?.isPerspectiveCamera===true;
    if(!T?.Vector4||!T?.Raycaster||!root?.isObject3D||!a||!b||a===b||
       !within(a,root)||!within(b,root)||!shown(root)||(!perspective&&!camera?.isOrthographicCamera)||
       !Number.isFinite(w)||!Number.isFinite(h)||w<30||h<30||
       !Number.isFinite(modelUnitsPerMetre)||modelUnitsPerMetre<=0||
       !Array.isArray(opaqueRoots)||!finite(raw?.origin)||!finite(raw?.direction))return null;
    camera.updateWorldMatrix(true,false);
    root.updateWorldMatrix(true,true);
    const lens=camera.projectionMatrix.clone(),cameraWorld=camera.matrixWorld.clone(),
      vp=new T.Matrix4().multiplyMatrices(lens,camera.matrixWorldInverse);
    const eye=new T.Vector3().setFromMatrixPosition(cameraWorld),direction=raw.direction.clone(),
      forward=new T.Vector3(0,0,-1).transformDirection(cameraWorld);
    const rayUsable=r=>{
      if(!finite(r?.origin)||!finite(r?.direction)||r.direction.lengthSq()<1e-12)return false;
      if(perspective)return eye.distanceToSquared(r.origin)<=1e-12&&r.direction.dot(forward)>0;
      // Orthographic Three rays have varying origins on the calibrated view
      // plane; they share the real optics' direction, not the walker eye.
      return Math.abs(r.origin.clone().sub(eye).dot(forward))<1e-6&&
        forward.dot(r.direction)/r.direction.length()>.999999999;
    };
    if(!rayUsable(raw))return null;
    direction.normalize();
    const clip=(p,weight=1)=>new T.Vector4(p.x,p.y,p.z,weight).applyMatrix4(vp);
    const depth=c=>c.w>0&&Math.abs(c.z)<=c.w+1e-9;
    const inFrame=c=>depth(c)&&Math.max(Math.abs(c.x),Math.abs(c.y))<=c.w+1e-9;
    const cast=new T.Raycaster(raw.origin,direction);
    cast.near=Math.max(0,raycaster.near||0);cast.far=raycaster.far??Infinity;
    cast.layers.mask=(raycaster.layers?.mask??camera.layers.mask)&camera.layers.mask;
    const initialNear=cast.near,initialFar=cast.far;
    const targets=[],owner=new Map();
    for(const [which,probe] of [['A',a],['B',b]]){
      if(!shown(probe))continue;
      probe.traverseVisible(o=>{
        if(solidNode(o,root)&&GRIPS.has(o.name)){targets.push(o);owner.set(o,{probe,field:'dist'+which});}
      });
    }
    const hit=cast.intersectObjects(targets,false).find(h=>solidHit(h)&&inFrame(clip(h.point)));
    if(!hit)return null;
    const {probe,field}=owner.get(hit.object),lane=probe.parent,host=root.parent,laneHost=lane?.parent;
    const range=core?.LIMITS?.[field],origin=params?.[field],lo=range?.[0],hi=range?.[1];
    // The last drawn model must really agree with the live control. No grab
    // at a stale scene pose, projected HUD, or imagined rail centre.
    if(!lane||![origin,lo,hi,probe.userData.xM].every(Number.isFinite)||lo>=hi||origin<lo||origin>hi||
      Math.abs(probe.userData.xM-origin)>1e-10||
      Math.abs(probe.position.x-origin*modelUnitsPerMetre)>1e-7)return null;
    const laneWorld=lane.matrixWorld.clone(),perMetre=new T.Vector3().setFromMatrixColumn(laneWorld,0).multiplyScalar(modelUnitsPerMetre);
    if(!finite(perMetre)||!(perMetre.lengthSq()>1e-12))return null;
    const unit=perMetre.clone().normalize(),viewCos=direction.dot(unit);
    // Perspective foreshortening can move an off-axis silhouette by
    // changing its size even when a rail is axial. The actual calibrated
    // orthographic close view has no such scale cue; its CSS guard suffices.
    if(perspective&&1-viewCos*viewCos<MIN_TRANSVERSE_SQ)return null;

    // For H(s) = hit + s * metres-axis, let the clip-space vectors be
    // P and Q. Motion is along one straight CSS line but NOT at a constant
    // px/m: its signed distance is s*gain/(P.w+s*Q.w). Invert it exactly;
    // the real close-view orthographic camera has Q.w=0 as a special case.
    const start=hit.point.clone(),P=clip(start),Q=clip(perMetre,0);
    const nx=P.x/P.w,ny=P.y/P.w,ux=(Q.x-nx*Q.w)*w*.5,uy=-(Q.y-ny*Q.w)*h*.5;
    const gain=Math.hypot(ux,uy);
    if(!Number.isFinite(gain)||!(P.w>Math.abs(Q.w)*STEP)||gain===0)return null;
    const cssPxPerMetre=Math.min(gain/(P.w+STEP*Q.w),gain/(P.w-STEP*Q.w));
    if(!Number.isFinite(cssPxPerMetre)||cssPxPerMetre<MIN_PX_PER_M)return null;

    const dedup=[...new Set([root,...opaqueRoots].filter(x=>x?.isObject3D))];
    const roots=dedup.filter(p=>!dedup.some(q=>p!==q&&within(p,q)));
    const solids=new Set();
    for(const r of roots){
      r.updateWorldMatrix(true,true);
      // Candidate solids can be shown or made opaque during a held drag;
      // take their real current visibility and face material on each cast.
      r.traverse(o=>{if(possible(o,root))solids.add(o);});
    }
    const pressBlockers=[...solids].filter(o=>o!==hit.object),
      heldBlockers=pressBlockers.filter(o=>!within(o,probe));
    const tol=1e-7;
    function blocked(from,vec,far,objects){
      cast.set(from,vec);
      cast.near=initialNear;cast.far=Math.min(initialFar,far-tol);
      if(cast.far<=cast.near)return false;
      const visible=objects.filter(o=>shown(o)&&solidSurface(o)&&o.layers.test(cast.layers));
      return cast.intersectObjects(visible,false).some(h=>solidHit(h)&&roots.some(r=>within(h.object,r))&&depth(clip(h.point)));
    }
    if(blocked(raw.origin,direction,hit.distance,pressBlockers))return null;
    const current=new T.Vector3(),touch=new T.Vector3(),castDir=new T.Vector3(),from=new T.Vector3();
    function sample(ray){
      if(!rayUsable(ray)||!shown(probe)||!shown(hit.object)||
         lane.parent!==laneHost||root.parent!==host||probe.parent!==lane||!within(hit.object,probe))return null;
      camera.updateWorldMatrix(true,false);lane.updateWorldMatrix(true,false);
      if(!camera.matrixWorld.equals(cameraWorld)||!camera.projectionMatrix.equals(lens)||!lane.matrixWorld.equals(laneWorld))
        return null;
      const C=clip(perspective?current.copy(eye).add(ray.direction):ray.origin);
      if(!(C.w>0))return null;
      const dx=(C.x/C.w-nx)*w*.5,dy=-(C.y/C.w-ny)*h*.5,along=(dx*ux+dy*uy)/gain;
      const k=gain-along*Q.w;
      if(!(k>0))return null; // A perspective vanishing-point crossing has no reachable part.
      const metres=along*P.w/k;
      if(!Number.isFinite(metres))return null;
      // Match the original half-centimetre absolute grid. A pure cross-rail
      // swipe or zero move cannot round an exact non-grid Core position.
      const next=Math.abs(metres)<1e-9?origin:
        Math.min(hi,Math.max(lo,Math.round((origin+metres)/STEP+1e-10)*5/1000));
      touch.copy(start).addScaledVector(perMetre,next-origin);
      const nextClip=clip(touch);
      if(!depth(nextClip))return null;
      castDir.copy(touch).sub(eye);
      const distance=perspective?castDir.length():castDir.dot(forward);
      if(!(distance>0))return null;
      if(perspective){
        if(blocked(eye,castDir.multiplyScalar(1/distance),distance,heldBlockers))return null;
      }else if(blocked(from.copy(touch).addScaledVector(forward,-distance),forward,distance,heldBlockers))return null;
      return next;
    }
    return Object.freeze({kind:'heatRailProbe',field,origin,point:start.clone(),hitObject:hit.object,
      axis:unit.clone(),worldPerMetre:perMetre.length(),cssPxPerMetre,step:STEP,sample});
  }
  // Physical knob only: a press in the bezel/bore or from the back is not a turn.
  function planBathDial(T,{stage,raycaster,scene}={}){
    const dial=stage?.bathDial,n=dial?.node,w=dial?.wheel;
    if(!n||!w||!scene?.isScene||!within(w,n)||!within(n,scene)||!shown(w)||!raycaster?.ray)return null;
    n.updateWorldMatrix(true,true);
    if(!raycaster.intersectObject(w,true).some(h=>shown(h.object)&&solidHit(h)))return null;
    const first=(ray,far)=>{
      const c=new T.Raycaster(ray.origin,ray.direction,0,far);c.layers.mask=raycaster.layers.mask;
      c.camera=raycaster.camera;
      // An annotation with no opaque face cannot own this physical dial.
      // Cull only surfaces the original material test could never accept;
      // keep every eligible object in the scene and the original face test.
      const blockers=[];scene.traverseVisible(o=>{if(solidSurface(o))blockers.push(o);});
      return c.intersectObjects(blockers,false).find(h=>shown(h.object)&&solidHit(h));
    };
    const self=raycaster.intersectObject(w,true).find(h=>shown(h.object)&&solidHit(h));
    const wall=first(raycaster.ray,self.distance+1e-6);
    if(!wall||!within(wall.object,w))return null;
    const mw=n.matrixWorld.clone(),inv=mw.clone().invert(),v=new T.Vector3(),end=new T.Vector3();
    function angular(ray,guard){
      if(!shown(n)||!shown(w)||!within(n,scene)||!within(w,n)||(!finite(ray?.origin)||!finite(ray?.direction)))return null;
      n.updateWorldMatrix(true,false);if(!n.matrixWorld.equals(mw))return null;
      const local=ray.clone().applyMatrix4(inv);if(local.direction.z>=-.27)return null;
      const t=(.578-local.origin.z)/local.direction.z;if(!Number.isFinite(t)||t<0)return null;
      local.at(t,v);const radius=Math.hypot(v.x,v.y);if(radius<.18||radius>.82)return null;
      if(guard){
        end.copy(v).applyMatrix4(mw);
        const cover=first(ray,end.distanceTo(ray.origin)-1e-6);
        if(cover&&!within(cover.object,w))return null;
      }
      return Math.atan2(v.x,v.y);
    }
    const initial=angular(raycaster.ray,true);
    return {dial,angle:initial,sample:angular};
  }
  return Object.freeze({plan,planBathDial});
});
