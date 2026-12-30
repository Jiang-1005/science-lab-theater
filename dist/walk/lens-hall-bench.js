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
 let observation=null,fitted=null,appliedState=null,appliedFilm=null;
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
   focused=state?.receiver?.exactPlane===true&&film?.userData.focused===true,
   soft=state?.light===true&&appliedState===state&&filmCurrent()&&!state.error&&q?.kind==='real'&&
    ['near-image-plane','out-of-focus'].includes(state.receiver?.status)&&film?.userData.focused===false,
   chief=state?.receiver?.samples?.find(x=>x.id==='chief'),
   imageHeight=focused?film?.userData.focusedImageHeight:chief?.y;
  if(!frame.parent||!state?.light||!(focused||soft)||!q||!shown(film)||
     ![w,h,top,bottom,imageHeight,q.s].every(Number.isFinite)||w<320||h<380||bottom>h||top<0||
     bottom-top<106||q.s<4.9||imageHeight>=0)return null;
  const previous=[w,h,top,bottom].join('|');
  if(fitted?.state===state&&fitted.box===previous)return fitted.camera;
  const no=()=>{fitted={state,box:previous,camera:null};return null;};
  frame.updateWorldMatrix(true,true);
  // Frame the original defocus pattern from the original chief sample and
  // separation. The same pupil radius is aperture*spread/objectHeight.
  // This is a camera envelope, never a new image measurement or texture.
  let softInk=null;
  if(soft){
   const {width,height}=film.geometry.parameters,map=film.material?.map,halfX=width/2-.02,halfY=height/2-.02,
     radius=rules.apparatus.aperture*q.spread/q.h+3*width/256;
   if(!map?.isCanvasTexture||![halfX,halfY,radius].every(Number.isFinite)||!(radius>=0)||!profile.length)return no();
   const xs=profile.map(p=>p[0]*imageHeight),ys=profile.map(p=>p[1]*imageHeight),
     l=Math.max(-halfX,Math.min(...xs)-radius),r=Math.min(halfX,Math.max(...xs)+radius),
     b=Math.max(-halfY,Math.min(...ys)-radius),t=Math.min(halfY,Math.max(...ys)+radius);
   if(!(r>l&&t>b))return no();
   const outline=[[l,b],[l,t],[r,b],[r,t]],sight=[];
   for(const x of [l,(l+r)/2,r])for(const y of [b,(b+t)/2,t])sight.push([x,y]);
   softInk={outline,sight};
  }
  const clipped=softInk||(film.userData.cropped?clippedInk(imageHeight):null),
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
  const blockers=soft?(holder.parent?.parent??holder.parent??holder):(holder.parent??holder);
  if(soft)blockers.updateWorldMatrix(true,true);
  visit(blockers);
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
    fitted={state,box:previous,camera,soft,...(soft?{sight:sight.map(p=>p.clone())}:{})};return camera;
   }
  }
  return no();
 }
 function filmCurrent(){
  const f=appliedFilm,g=film.geometry,m=film.material;
  return !!(f&&appliedState===f.state&&g===f.geometry&&m===f.material&&m?.map===f.map&&f.map?.version===f.version&&f.map.image===f.image&&
   g.attributes.position===f.position&&f.position.version===f.pv&&g.index===f.index&&f.index.version===f.iv&&shown(film));
 }
 // The wider near-view offer is read-only. For a newly eligible blurred
 // film, the original scene must submit that very film's two triangles
 // with its actual current texture and camera. Hall-only draws do not count.
 function drawSoftFilm(draw,host){
  const f=fitted,{renderer,scene,camera,surface}=host??{},start=surface?.(),gl=start?.gl,g=film.geometry,m=film.material,
   index=g?.index,position=g?.attributes?.position,actual=renderer?.renderBufferDirect;
  if(!f?.soft||f.state!==appliedState||!filmCurrent()||f.camera!==camera||!scene?.isScene||typeof actual!=='function'||
     !gl||!Number.isSafeInteger(start.frame)||index?.count!==6||position?.count!==4||g.groups.length||g.drawRange.start!==0||g.drawRange.count<6||
     !m.visible||m.colorWrite===false||m.depthWrite===false||m.transparent||m.opacity!==1||!camera.layers.test(film.layers))return false;
  const world=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone(),pose=film.matrixWorld.clone(),expected=start.frame+1,
    indexType=({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT})[index.array.BYTES_PER_ELEMENT];
  let owner=film;while(owner.parent)owner=owner.parent;if(owner!==scene||indexType===undefined)return false;
  function current(frame,drawState=false){
   const s=surface?.();
   if(!s||s.gl!==gl||s.frame!==frame||s.layout!==start.layout||fitted!==f||!filmCurrent()||!shown(film)||
      !pose.equals(film.matrixWorld)||!world.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix)||g.drawRange.start!==0||g.drawRange.count<6||g.groups.length||index.count!==6||position.count!==4||
      !camera.layers.test(film.layers)||m.visible===false||m.colorWrite===false||m.depthWrite===false||m.depthTest===false||m.opacity!==1||m.transparent)return false;
   if(!drawState)return true;
   return gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.SCISSOR_TEST)&&
     Array.from(gl.getParameter(gl.VIEWPORT)||[]).join(',')==='0,0,'+gl.drawingBufferWidth+','+gl.drawingBufferHeight&&
     Array.from(gl.getParameter(gl.COLOR_WRITEMASK)||[]).join(',')==='true,true,true,true';
  }
  if(!current(start.frame))return false;
  // A held view can outlive a different draw or a newly arrived solid.
  // Reuse local bounds only while their geometry is unchanged.
  const eye=camera.getWorldPosition(new T.Vector3()),volume=new T.Box3().setFromPoints(f.sight).expandByPoint(eye),
   local=new WeakMap(),bounds=new T.Box3(),pieces=[],
   solid=m=>m?.visible!==false&&m?.colorWrite!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.opacity>0&&(!m.transparent||m.opacity>=.8);
  function clearSight(){
   scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);pieces.length=0;
   const canvas=renderer.domElement,rect=canvas.getBoundingClientRect(),doc=canvas.ownerDocument;
   scene.traverseVisible(o=>{
    if(!o.isMesh||!camera.layers.test(o.layers)||!(Array.isArray(o.material)?o.material.some(solid):solid(o.material)))return;
    if(!o.isSkinnedMesh){
     const stock=o.isInstancedMesh?o:o.geometry,pos=o.geometry?.attributes?.position,entry=local.get(stock);
     if(!entry||entry.pos!==pos||entry.version!==pos?.version||o.isInstancedMesh){
      stock.computeBoundingBox?.();local.set(stock,{pos,version:pos?.version});
     }
     if(stock.boundingBox&&!stock.boundingBox.isEmpty()&&!bounds.copy(stock.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(volume))return;
    }
    for(let a=o;a;a=a.parent)if(a===rays)return;
    pieces.push(o);
   });
   return f.sight.every(p=>{
    const ndc=p.clone().project(camera);
    if(Math.abs(ndc.z)>=1||doc.elementFromPoint(rect.left+(1+ndc.x)*rect.width/2,rect.top+(1-ndc.y)*rect.height/2)!==canvas)return false;
    const d=p.clone().sub(eye),distance=d.length();if(!(distance>camera.near))return false;
    ray.set(eye,d.normalize());ray.near=0;ray.far=Math.min(camera.far,distance+.000003);
    const first=ray.intersectObjects(pieces,false).find(h=>solid(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material));
    return first?.object===film&&first.point.distanceToSquared(p)<1e-9;
   });
  }
  f.valid=null;
  if(!clearSight()||!current(start.frame))return false;
  let seen=0,good=false,bad=false;
  const outer=Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect');
  const wrapped=function(eye,origin,geo,mat,part,group){
   if(part!==film)return actual.apply(this,arguments);
   if(++seen!==1||this!==renderer||eye!==camera||origin!==scene||geo!==g||mat!==m||group!=null||!current(expected)){
    bad=true;return actual.apply(this,arguments);
   }
   const glNative=gl.drawElements,own=Object.getOwnPropertyDescriptor(gl,'drawElements'),stats=renderer.info.render,
     calls0=stats.calls,faces0=stats.triangles;
   let calls=0,passed=0,installed=false;
   const hook=function(...a){
    if(++calls===1&&this===gl&&current(expected,true)&&a.length===4&&a[0]===gl.TRIANGLES&&a[1]===6&&a[2]===indexType&&a[3]===0)passed++;
    return glNative.apply(this,a);
   };
   try{if(typeof glNative!=='function'||own&&!Object.hasOwn(own,'value'))throw Error('native draw unavailable');
    Object.defineProperty(gl,'drawElements',own?{...own,value:hook}:{value:hook,configurable:true,writable:true});
    installed=gl.drawElements===hook;}catch(_){}
   try{return actual.apply(this,arguments);}
   finally{
    try{if(gl.drawElements===hook){if(own)Object.defineProperty(gl,'drawElements',own);else Reflect.deleteProperty(gl,'drawElements');}}catch(_){}
    good=installed&&gl.drawElements===glNative&&calls===1&&passed===1&&current(expected)&&stats.calls===calls0+1&&stats.triangles===faces0+2;
   }
  };
  try{if(outer&&!Object.hasOwn(outer,'value'))return false;
   Object.defineProperty(renderer,'renderBufferDirect',outer?{...outer,value:wrapped}:{value:wrapped,configurable:true,writable:true});
   if(renderer.renderBufferDirect!==wrapped)return false;}catch(_){return false;}
  try{draw();}finally{
   try{if(renderer.renderBufferDirect!==wrapped)bad=true;
    else if(outer)Object.defineProperty(renderer,'renderBufferDirect',outer);else Reflect.deleteProperty(renderer,'renderBufferDirect');}catch(_){bad=true;}
   if(renderer.renderBufferDirect!==actual)bad=true;
  }
  if(bad||seen!==1||!good||!clearSight()||!current(expected))return false;
  f.valid=(display,origin,view)=>display===renderer&&origin===scene&&view===camera&&clearSight()&&current(expected);
  return true;
 }
 function validSoftScreen(state,display,origin,view){
  try{return !!(fitted?.soft&&fitted.state===state&&appliedState===state&&fitted.valid?.(display,origin,view));}
  catch(_){return false;}
 }
 function drawScreenObservation(draw,host){
  const previous=rays.visible;
  try{rays.visible=false;return fitted?.soft===true?drawSoftFilm(draw,host):draw();}finally{rays.visible=previous;}
 }
 function update(state){
  const result=original.update({solution:state.solution,screen:state.screen,evidence:state.light===true,guides:state.guides===true});appliedState=result?.solution===state.solution?state:null;
  const geometry=film.geometry,material=film.material,map=material?.map,position=geometry?.attributes?.position,index=geometry?.index;
  appliedFilm=appliedState&&map?.image&&position&&index?{state:appliedState,geometry,material,map,version:map.version,image:map.image,position,pv:position.version,index,iv:index.version}:null;
  return result;
 }
 update({solution:defaults.solution,screen:defaults.screen});
 return {root:frame,anchor,update,
  getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),
  pick:ray=>original.pick(ray),
  parts:original.parts,recordState:()=>appliedState,screenObservation,drawScreenObservation,validSoftScreen};
}
const api=Object.freeze({mount});
if(typeof module==='object'&&module.exports)module.exports=api;
else g.ScienceLensHallBench=api;
})(globalThis);
