(function install(factory) {
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.OpticalInteractionGuard=api;
})(function makeGuard() {
  'use strict';
  // The beam coordinate table is x,−z in Three. Physical top normal is world +y.
  const normal=Object.freeze([0,1,0]);
  const HORIZON_EPS=1e-7;
  const MIN_DRAG_INCIDENCE=Math.sin(Math.PI/24); // 7.5° above a parallel sightline.
  const DEPTH_EPS=1e-5; // scene distance in cm; ties go to the solid table
  const modes=new Set(['orbit','side','top']);
  const policy=(kind,incidence,canSelect=false,canDrag=false,canEditFields=false)=>
    ({kind,incidence,canSelect,canDrag,canEditFields});
  const invalid=()=>policy('invalid',null);
  const partsOf=d=>Array.isArray(d)?d:d?[d.x,d.y,d.z]:[];
  const finite=Number.isFinite;
  function classify(direction,{mode='orbit'}={}) {
    if(!modes.has(mode))return invalid();
    const a=partsOf(direction);
    if(a.length!==3||!a.every(finite))return invalid();
    const l=Math.hypot(...a);
    if(!(l>0)||!finite(l))return invalid();
    const incidence=-a[1]/l;
    if(incidence < -HORIZON_EPS)return policy('underside',incidence);
    // Keep the explicit teaching poses honest during an asynchronous viewport update.
    if(mode==='side')return Math.abs(incidence)<=HORIZON_EPS?policy('side',incidence,true,false,true):invalid();
    if(mode==='top'&&incidence<1-HORIZON_EPS)return invalid();
    if(incidence<=HORIZON_EPS)return policy('grazing',incidence);
    if(incidence<MIN_DRAG_INCIDENCE)return policy('grazing',incidence,true,false,true);
    return policy('above',incidence,true,true,true);
  }
  function access(T,camera,options={}) {
    if(!T?.Vector3||!camera?.isOrthographicCamera||typeof camera.getWorldDirection!=='function')return invalid();
    return classify(camera.getWorldDirection(new T.Vector3()),options);
  }
  function inspect(T,camera,p,{width,height,board,mode='orbit'}={}) {
    if(!T?.Raycaster||!T?.Vector2||!camera?.isOrthographicCamera||!board?.isObject3D||
      !finite(width)||!finite(height)||width<1||height<1||!Array.isArray(p)||p.length!==2||!p.every(finite)||
      p[0]<0||p[1]<0||p[0]>width||p[1]>height)return null;
    if(!finite(camera.near)||!finite(camera.far)||camera.far<=Math.max(0,camera.near))return null;
    const direction=access(T,camera,{mode});
    if(!direction.canSelect)return {access:direction,raycaster:null,tableDistance:null};
    const raycaster=new T.Raycaster(undefined,undefined,Math.max(0,camera.near),camera.far);
    raycaster.setFromCamera(new T.Vector2(p[0]/width*2-1,1-p[1]/height*2),camera);
    board.updateWorldMatrix(true,true);
    const hit=raycaster.intersectObject(board,true).find(v=>finite(v.distance)&&v.distance>=0);
    return {access:direction,raycaster,tableDistance:hit?hit.distance:null};
  }
  function inFront(ctx,distance) {
    if(!finite(distance)||!ctx?.raycaster||distance<ctx.raycaster.near||distance>ctx.raycaster.far)return false;
    return ctx.tableDistance===null||distance<ctx.tableDistance-DEPTH_EPS;
  }
  function worldAt(ctx,beamY) {
    if(!ctx?.access?.canDrag||!finite(beamY)||!ctx.raycaster)return null;
    const {origin,direction}=ctx.raycaster.ray;
    const t=(beamY-origin.y)/direction.y;
    if(!inFront(ctx,t))return null;
    const x=origin.x+t*direction.x,z=origin.z+t*direction.z;
    return finite(x)&&finite(z)?[x,-z]:null;
  }
  function frontPart(ctx,{parts=[],resolve,fallback,beamY}={}) {
    if(!ctx?.access?.canSelect||!ctx.raycaster||typeof resolve!=='function'||!Array.isArray(parts))return null;
    for(const hit of ctx.raycaster.intersectObjects(parts,true)){
      const part=resolve(hit);
      if(part==null)continue;
      if(!inFront(ctx,hit.distance))return null; // nearest supported mesh is behind the table; never re-pick its shadow
      return part;
    }
    return typeof fallback==='function'&&worldAt(ctx,beamY)?(fallback()??null):null;
  }
  return Object.freeze({normal,HORIZON_EPS,MIN_DRAG_INCIDENCE,DEPTH_EPS,classify,access,inspect,worldAt,frontPart});
});
