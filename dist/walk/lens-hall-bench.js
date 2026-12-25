// Mount the original centimetre-scale optics on the existing metre-scale worktop.
(function(g){
'use strict';
const metresPerCm=.026, originalMinimumY=-7.89;
function mount(T,holder,{standTop,stage,core,rules,makeCanvas,maxAnisotropy=1}={}){
 if(!Number.isFinite(standTop)||typeof stage?.buildApparatus!=='function'||
    typeof rules?.solve!=='function'||!core?.defaults||typeof makeCanvas!=='function')return null;
 const defaults=rules.solve(core.defaults);
 if(!defaults?.ok)return null;
 const frame=new T.Group();frame.name='Original convex lens apparatus (cm)';
 frame.position.set(-2*metresPerCm,standTop-originalMinimumY*metresPerCm,0);
 frame.scale.setScalar(metresPerCm);holder.add(frame);
 const original=stage.buildApparatus(T,frame,{makeCanvas,maxAnisotropy});
 if(!original){frame.removeFromParent();return null;}
 const anchor=new T.Group();anchor.position.set(0,standTop+.21294,0);holder.add(anchor);
 const {film,rays}=original.parts,eye=new T.Vector3(),target=new T.Vector3(),world=new T.Vector3(),
  offset=new T.Vector3(),hitBound=new T.Vector3(),axisUp=new T.Vector3(),orientation=new T.Quaternion(),ray=new T.Raycaster(),
  inkBounds=new T.Box3(),search=new T.Box3(),inverse=new T.Matrix4(),localEye=new T.Vector3(),nearest=new T.Vector3();
 let observation=null,fitted=null,appliedState=null;
 const profile=rules.apparatus?.profile??[];
 function insideOutline(x,y){
  let inside=false;
  for(let i=0,j=profile.length-1;i<profile.length;j=i++){
   const [a,b]=profile[i],[c,d]=profile[j];
   if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  }
  return inside;
 }
 const inkPoints=[];
 for(const x of [-.373,-.28,-.20,-.08,.07,.22,.36])for(const y of [.09,.25,.46,.55,.82,.95])
  if(insideOutline(x,y))inkPoints.push([x,y]);
 // The surviving image at very large magnification may be only the
 // upright or middle stroke. A fixed object-space grid can miss all of it.
 // Clip the original filled F, triangle by triangle, to the real film.
 // Keep exact edges for framing, and interior points for physical sight rays.
 const inkTriangles=profile.length>=3?T.ShapeUtils.triangulateShape(profile.map(([x,y])=>new T.Vector2(x,y)),[]):[];
 function clippedInk(height){
  const {width,height:faceHeight}=film.geometry.parameters,outline=[],sight=[];
  for(const indices of inkTriangles){
   let clipped=indices.map(i=>profile[i].map(d=>d*height));
   for(const [axis,edge,sign] of [[0,-width/2,1],[0,width/2,-1],[1,-faceHeight/2,1],[1,faceHeight/2,-1]]){
    const next=[];
    for(let i=0;i<clipped.length;i++){
     const a=clipped[i],b=clipped[(i+1)%clipped.length],
       inside=sign*(a[axis]-edge)>=0,other=sign*(b[axis]-edge)>=0;
     if(inside)next.push(a);
     if(inside!==other){
      const at=(edge-a[axis])/(b[axis]-a[axis]),p=[a[0]+at*(b[0]-a[0]),a[1]+at*(b[1]-a[1])];
      p[axis]=edge;next.push(p);
     }
    }
    clipped=next;
   }
   if(clipped.length<3)continue;
   const area=clipped.reduce((s,[x,y],i)=>{
    const [x2,y2]=clipped[(i+1)%clipped.length];return s+x*y2-y*x2;
   },0);
   if(Math.abs(area)<1e-9)continue;
   const center=clipped.reduce(([x,y],[a,b])=>[x+a/clipped.length,y+b/clipped.length],[0,0]);
   const inner=([x,y])=>[x*.997+center[0]*.003,y*.997+center[1]*.003];
   outline.push(...clipped);sight.push(center);
   for(let i=0;i<clipped.length;i++){
    const [x,y]=clipped[i],[a,b]=clipped[(i+1)%clipped.length];
    sight.push(inner([x,y]),inner([(x+a)/2,(y+b)/2]));
   }
  }
  return {outline,sight};
 }
 function shown(o){for(;o;o=o.parent)if(!o.visible)return false;return true;}
 function opaque(material){
   return (Array.isArray(material)?material:[material]).some(m=>m?.visible!==false&&
    m?.depthWrite!==false&&m?.transparent!==true&&m?.opacity>0);
 }
 function screenObservation(state,box){
  const {width:w,height:h,top,bottom}=box??{},q=state?.solution,
   imageHeight=film?.userData.focusedImageHeight;
  if(!frame.parent||!state?.light||!state.receiver?.exactPlane||!q||!film?.userData.focused||!shown(film)||
     ![w,h,top,bottom,imageHeight,q.s].every(Number.isFinite)||w<320||h<380||bottom>h||top<0||
     bottom-top<106||q.s<4.9||imageHeight>=0)return null;
  const previous=[w,h,top,bottom].join('|');
  if(fitted?.state===state&&fitted.box===previous)return fitted.camera;
  const no=()=>{fitted={state,box:previous,camera:null};return null;};
  frame.updateWorldMatrix(true,true);
  const clipped=film.userData.cropped?clippedInk(imageHeight):null,
   ink=clipped?.outline??inkPoints.map(([x,y])=>[x*imageHeight,y*imageHeight]).filter(([x,y])=>Math.abs(x)<5.48&&Math.abs(y)<5.48);
  if(clipped?!clipped.sight.length:ink.length<7)return no();
  const inWorld=([x,y])=>film.localToWorld(new T.Vector3(x,y,0)),
   picture=ink.map(inWorld),sight=clipped?.sight.map(inWorld)??picture;
  const cx=(Math.min(...ink.map(p=>p[0]))+Math.max(...ink.map(p=>p[0])))/2,
   cy=(Math.min(...ink.map(p=>p[1]))+Math.max(...ink.map(p=>p[1])))/2;
  film.getWorldQuaternion(orientation);axisUp.set(0,1,0).applyQuaternion(orientation);
  film.localToWorld(target.set(cx,cy,0));
  const solids=[];
  // The luminous ray tubes are an authored teaching illustration. They
  // are not optical blockers in the explicit genuine receiving-face view.
  function visit(o){
    if(!o||o===rays||!o.visible)return;
    if(o.isMesh&&o!==film&&opaque(o.material)){
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     solids.push({o,bounds:o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)});
    }
    for(const child of o.children)visit(child);
  }
  visit(holder.parent??holder);
  inkBounds.setFromPoints(picture);
  const camera=observation??=new T.PerspectiveCamera(64,w/h,.022,120);
  const crowdsEye=({o,bounds})=>{
    if(bounds.distanceToPoint(eye)>=.007)return false;
    // The rack is rotated in the room. Its room-aligned box may touch
    // this eye even when the oriented local box is safely to one side.
    localEye.copy(eye).applyMatrix4(inverse.copy(o.matrixWorld).invert());
    o.geometry.boundingBox.clampPoint(localEye,nearest).applyMatrix4(o.matrixWorld);
    return nearest.distanceToSquared(eye)<.007*.007;
  };
  const clear=(p,localSolids)=>{
    offset.copy(p).sub(eye);const distance=offset.length();
    if(!(distance>.030))return false;
    ray.set(eye,offset.normalize());ray.near=camera.near;ray.far=distance+.000003;
    if(!ray.intersectObject(film,false).some(({point})=>point.distanceToSquared(p)<1e-9))return false;
    ray.near=0;ray.far=distance-.000004;
    for(const {o,bounds} of localSolids){
     const entry=ray.ray.intersectBox(bounds,hitBound);
     if(entry&&entry.distanceToSquared(eye)<distance*distance&&ray.intersectObject(o,false).length)return false;
    }
    return true;
  };
  const free=q.s-1.03;
  for(const z of [Math.min(16,free*.92),Math.min(12,free*.75),Math.min(8,free*.65),3.05]){
   if(z<2.65||z>=free)continue;
   for(const x of [.21,-.21,0]){
    film.localToWorld(eye.set(cx+z*x,cy+z*.16,z));
    // Remain above the actual plinth, between the receiving face and
    // the lens envelope. The camera never rides through the glass.
    if(!(eye.y>standTop+.054)||solids.some(crowdsEye))continue;
    search.copy(inkBounds).expandByPoint(eye).expandByScalar(.001);
    const localSolids=solids.filter(({bounds})=>bounds.intersectsBox(search));
    camera.position.copy(eye);camera.up.copy(axisUp);camera.aspect=w/h;camera.clearViewOffset();
    camera.lookAt(target);camera.updateMatrixWorld(true);
    let lx=Infinity,hx=-Infinity,ly=Infinity,hy=-Infinity,usable=true;
    for(const p of picture){
     world.copy(p).applyMatrix4(camera.matrixWorldInverse);
     if(world.z>-.036){usable=false;break;}
     const sx=-world.x/world.z,sy=-world.y/world.z;
     lx=Math.min(lx,sx);hx=Math.max(hx,sx);ly=Math.min(ly,sy);hy=Math.max(hy,sy);
    }
    if(!usable)continue;
    const focal=Math.min((w-48)/(hx-lx),(bottom-top-26)/(hy-ly),h*1.15),
      fov=Math.atan(h/(2*focal))*360/Math.PI;
    if(!Number.isFinite(fov)||fov<30||fov>98||(hx-lx)*focal<20||(hy-ly)*focal<23||
       !sight.every(p=>clear(p,localSolids)))continue;
    camera.fov=fov;
    camera.setViewOffset(w,h,focal*(lx+hx)*.5,h*.5-focal*(ly+hy)*.5-(top+bottom)*.5,w,h);
    fitted={state,box:previous,camera};return camera;
   }
  }
  return no();
 }
 function drawScreenObservation(draw){
  const previous=rays.visible;
  try{rays.visible=false;return draw();}finally{rays.visible=previous;}
 }
 function update(state){
  const result=original.update({solution:state.solution,screen:state.screen,evidence:state.light===true,guides:state.guides===true});appliedState=result?.solution===state.solution?state:null;return result;
 }
 update({solution:defaults.solution,screen:defaults.screen});
 return {root:frame,anchor,update,
  getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),
  pick:ray=>original.pick(ray),
  parts:original.parts,recordState:()=>appliedState,screenObservation,drawScreenObservation};
}
const api=Object.freeze({mount});
if(typeof module==='object'&&module.exports)module.exports=api;
else g.ScienceLensHallBench=api;
})(globalThis);
