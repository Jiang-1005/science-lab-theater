/* Same-scene close lens for the mounted Science Hall thermal workbench.
 * Caller owns the renderer, canvas, walker, room, controls and simulation. */
(function(g,f){
 'use strict';
 const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceHeatRailInspector=api;
})(globalThis,function(){
 'use strict';
 const freeze=Object.freeze,PI=Math.PI,TAU=2*PI;
 const S=.02,D=.98,NEAR=.004,FAR=120,PITCH_MIN=.28,PITCH_MAX=PI/2,PAD=6;
 const SEAT=freeze({x:3.60,y:1.65,z:-23.05}),REACH=.12;
 const ORIGIN=freeze({x:3.50991,y:.86378,z:-24.35});
 const FRONT=freeze({yaw:-.25,pitch:.49}),BACK=freeze({yaw:PI-.25,pitch:.49}),TOP=freeze({yaw:0,pitch:PITCH_MAX});
 const views=freeze({front:FRONT,top:TOP,back:BACK}),TARGET=freeze([4.49,1.49,.03]);
 // Measured in original donor units at both ends of each physical probe.
 // Probe translation stays inside this full-travel hull. No labels, textures,
 // heat profile or geometry shrink or grow with the camera.
 const limits=freeze([freeze([-2.6210001,-.1890001,-2.8650004]),freeze([11.6300001,2.8859300,2.8650004])]);
 const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
 const smooth=x=>x*x*(3-2*x);
 const wrap=x=>((x%TAU)+TAU)%TAU;
 const direction=(x,y)=>{const a=wrap(x-y);return a>PI+1e-9?a-TAU:a;};
 const validView=k=>Object.hasOwn(views,k);
 const stepToward=(a,b,step)=>Math.abs(b-a)<=step?b:a+clamp(b-a,-step,step);
 function layout(change,old=null){
  const width=change?.width??old?.width,height=change?.height??old?.height;
  if(![width,height].every(Number.isFinite)||width<70||height<65)return null;
  const same=width===old?.width&&height===old?.height;
  const q=Object.hasOwn(change||{},'safeRegion')?change.safeRegion:same?old.safeRegion:null;
  const {left,right,top,bottom}=q||{};
  if(![left,right,top,bottom].every(Number.isFinite)||left<0||right>width||top<0||bottom>height||
     right-left<70||bottom-top<65)return null;
  return {width,height,safeRegion:{left,right,top,bottom}};
 }
 function sceneOf(node){
  for(let p=node;p;p=p.parent){if(p.visible===false)return null;if(p.isScene)return p;}
  return null;
 }
 function create(T,{modelRoot,tabletop,walkerCamera,reduced=()=>false}={}){
  if(!T?.Box3||!T?.OrthographicCamera||!T?.PerspectiveCamera||!T?.Matrix4||
     !modelRoot?.isGroup||modelRoot.name!=='heat-rail-rig'||!tabletop?.isMesh||
     tabletop.name!=='heat-table solid bevelled laminated birch worktop'||!walkerCamera?.isPerspectiveCamera)return null;
  const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),q0=Q(),work=V(),target=V(...TARGET);
  const metal=[modelRoot.getObjectByName('heat-rail-metal-A'),modelRoot.getObjectByName('heat-rail-metal-B')],
    hot=modelRoot.getObjectByName('heat-rail-isothermal-contact-face'),rule=modelRoot.getObjectByName('heat-rail-ruler-print');
  const feet=[];
  modelRoot.traverse(o=>{if(o.name==='heat-rail-bench-rubber-foot'&&o.isMesh)feet.push(o);});
  if(!metal.every(o=>o?.isMesh)||!hot?.isMesh||!rule?.isMesh||feet.length!==8)return null;
  const worldHull=new T.Box3(V(...limits[0]),V(...limits[1]));
  const corners=[];
  for(const x of limits.map(v=>v[0]))for(const y of limits.map(v=>v[1]))for(const z of limits.map(v=>v[2]))corners.push(V(x,y,z));
  // Retain the original calibrated hull for every old mesh. Only the fitted
  // dial on its own real manifold face has this separate, measured envelope.
  const dial=modelRoot.getObjectByName('heat-rail | native thermal setpoint control'),bathLimits=[[-2.2571,.8269,2.8529],[-.3949,2.6891,3.4651]];
  const dialPlate=dial?.getObjectByName('heat-rail | calibrated setpoint bezel print');
  if(dial)for(const x of bathLimits.map(s=>s[0]))for(const y of bathLimits.map(s=>s[1]))for(const z of bathLimits.map(s=>s[2]))corners.push(V(x,y,z));
  function withinOriginalAndDial(h){
   if(!dial)return h.containsBox(new T.Box3().setFromObject(modelRoot,true));
   if(dial.parent!==modelRoot.getObjectByName('heat-rail-common-manifold')||dial.position.distanceTo(V(-1.326,1.758,2.865))>1e-6||
      Math.abs(dial.quaternion.w-1)>1e-7||dial.scale.distanceTo(V(1,1,1))>1e-7)return false;
   const pocket=new T.Box3(V(...bathLimits[0]),V(...bathLimits[1])).applyMatrix4(modelRoot.matrixWorld).expandByScalar(eps),point=V();
   let good=true;modelRoot.traverse(o=>{
    if(!good||!o.geometry)return;
    const a=o.geometry.getAttribute?.('position');if(!a?.count||o.isInstancedMesh){good=false;return;}
    let at=o;while(at&&at!==dial)at=at.parent;
    const bound=at===dial?pocket:h;
    for(let i=0;i<a.count;i++){if(o.isMesh&&o.getVertexPosition)o.getVertexPosition(i,point);else point.fromBufferAttribute(a,i);
      if(!bound.containsPoint(point.applyMatrix4(o.matrixWorld))){good=false;return;}}
   });return good;
  }
  const near=new T.OrthographicCamera(-1,1,1,-1,NEAR,FAR);
  const transition=new T.PerspectiveCamera(61,1,NEAR,FAR);
  near.name='heat-rail original physical near view';transition.name='heat-rail same-canvas optical glide';
  const entryLens=new T.Matrix4(),walkerLens=new T.Matrix4(),tmp=V(),p=V(),axis0=V(),axis1=V();
  const eps=2e-5;
  let current='idle',size=null,start=null,returnFrom=null,last=null,elapsed=0,key='',
      yaw=wrap(FRONT.yaw),pitch=FRONT.pitch,goalYaw=yaw,goalPitch=pitch,protect=null,dialZoom=false,endZoom=false,dialInk=null,dialFitPoints=null;
  const fast=()=>typeof reduced==='function'?reduced()===true:reduced===true;
  const foot=()=>{walkerCamera.updateWorldMatrix(true,false);return work.setFromMatrixPosition(walkerCamera.matrixWorld);};
  function placement(expensive=false){
   const scene=sceneOf(tabletop);
   if(!scene||sceneOf(modelRoot)!==scene||!modelRoot.parent||!tabletop.parent||
      ![...metal,hot,rule,...feet].every(n=>modelRoot.getObjectById(n.id)===n))return false;
   modelRoot.updateWorldMatrix(true,false);tabletop.updateWorldMatrix(true,false);
   const a=modelRoot.matrixWorld.elements,b=tabletop.matrixWorld.elements;
   const vals=(m,d,x,y,z)=>m.every(Number.isFinite)&&
      [0,5,10].every(i=>Math.abs(m[i]-d)<=eps)&&[1,2,3,4,6,7,8,9,11].every(i=>Math.abs(m[i])<1e-7)&&
      Math.abs(m[12]-x)<=eps&&Math.abs(m[13]-y)<=eps&&Math.abs(m[14]-z)<=eps&&Math.abs(m[15]-1)<1e-8;
   if(!vals(a,S,ORIGIN.x,ORIGIN.y,ORIGIN.z)||!vals(b,1,3.60,.86,ORIGIN.z))return false;
   if(!expensive)return true;
   const deck=new T.Box3().setFromObject(tabletop,true);
   if(Math.abs(deck.max.y-.86)>eps||Math.abs(deck.min.x-2.60)>eps||Math.abs(deck.max.x-4.60)>eps||
      Math.abs(deck.min.z+25)>eps||Math.abs(deck.max.z+23.70)>eps)return false;
   const actual=new T.Box3().setFromObject(modelRoot,true),h=worldHull.clone().applyMatrix4(modelRoot.matrixWorld);
   h.expandByScalar(eps);
   if(!(dial?withinOriginalAndDial(h):h.containsBox(actual))||Math.abs(actual.min.y-deck.max.y)>eps||actual.max.y>.922||
      actual.min.x<=deck.min.x||actual.max.x>=deck.max.x||actual.min.z<=deck.min.z||actual.max.z>=deck.max.z)return false;
   // Verify eight actual soles against the real deck mesh; an invented
   // apparent plane or a detached decorative support is not a datum.
   return feet.every(o=>{
    const b=new T.Box3().setFromObject(o,true),c=b.getCenter(V());
    if(Math.abs(b.min.y-deck.max.y)>eps)return false;
    const r=new T.Raycaster(V(c.x,b.min.y+.003,c.z),V(0,-1,0),0,.004);
    const p=r.intersectObject(tabletop,false)[0]?.point;
    return p&&Math.abs(p.y-b.min.y)<=eps;
   });
  }
  function seat(eye){
   return Math.hypot(eye.x-SEAT.x,eye.z-SEAT.z)<=REACH&&Math.abs(eye.y-SEAT.y)<=.02;
  }
  function canInspect(){
   return placement()&&seat(foot())&&walkerCamera.projectionMatrix.elements.every(Number.isFinite);
  }
  function copy(camera){
   camera.updateWorldMatrix(true,false);
   return {eye:camera.getWorldPosition(V()),rot:camera.getWorldQuaternion(Q()),projection:camera.projectionMatrix.clone()};
  }
  // Only the original three engraved groups; use their actual static ink,
  // not a replacement overlay or an assumed font. Read lazily on a tap.
  const dialMounted=()=>dial?.isGroup&&dialPlate?.isMesh&&modelRoot.getObjectById(dial.id)===dial&&modelRoot.getObjectById(dialPlate.id)===dialPlate&&sceneOf(dialPlate)===sceneOf(modelRoot)&&!!sceneOf(dialPlate);
  function inkGroups(){
   if(dialInk)return dialInk;
   const img=dialPlate?.material?.map?.image,r=dialPlate?.geometry?.parameters?.outerRadius;
   const w=img?.width,h=img?.height;if(!w||!h||!Number.isFinite(r))return null;
   try{
    const data=img.getContext('2d').getImageData(0,0,w,h).data,sets=[[],[],[]],angles=[-2*PI/3,0,2*PI/3];
    for(let i=0;i<w*h;i++)if(data[4*i+3]>120&&data[4*i]<120&&data[4*i+1]<120){
     const x=(i%w+.5-w/2)*2*r/w,y=(h/2-Math.floor(i/w)-.5)*2*r/h;
     const radial=Math.hypot(x,y);if(radial<.728)continue;if(radial>r-.001)return null;
     const a=Math.atan2(x,y),k=angles.findIndex(t=>Math.abs(direction(a,t))<.23);
     if(k>=0)sets[k].push(V(x,y,0));
    }
    return sets.every(q=>q.length>20)?dialInk=sets:null;
   }catch(_){return null;}
  }
  function dialInkFits(scale){
   const ink=inkGroups();if(!ink||!Number.isFinite(scale))return false;
   dialPlate.updateWorldMatrix(true,false);
   for(const group of ink){
    let lo=Infinity,hi=-Infinity;
    for(const q of group){const y=p.copy(q).applyMatrix4(dialPlate.matrixWorld).applyMatrix4(near.matrixWorldInverse).y;lo=Math.min(lo,y);hi=Math.max(hi,y);}
    if((hi-lo)*scale<10.5)return false;
   }
   return true;
  }
  // Conservatively circumscribe each actual circular geometry layer.
  // A turning wheel preserves its axial coordinates and radial extents.
  function dialHull(){
   if(dialFitPoints)return dialFitPoints;
   if(!dial)return null;
   dial.updateWorldMatrix(true,true);modelRoot.updateWorldMatrix(true,false);
   const inv=dial.matrixWorld.clone().invert(),local=modelRoot.matrixWorld.clone().invert().multiply(dial.matrixWorld),layers=new Map(),x=V();
   let valid=true;
   dial.traverse(o=>{if(!o.geometry)return;
    const pos=o.geometry.attributes.position;if(!pos||o.isInstancedMesh){valid=false;return;}
    for(let i=0;i<pos.count;i++){
     x.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
     if(![x.x,x.y,x.z].every(Number.isFinite)){valid=false;return;}
     const k=Math.round(x.z*1e6),old=layers.get(k)||[x.z,x.z,0];
     old[0]=Math.min(old[0],x.z);old[1]=Math.max(old[1],x.z);old[2]=Math.max(old[2],Math.hypot(x.x,x.y));layers.set(k,old);
    }
   });
   if(!valid||!layers.size)return null;
   const out=[],n=72;
   for(const [lo,hi,r] of layers.values())for(const z of new Set([lo,hi]))for(let i=0;i<n;i++){
    const a=i*TAU/n,rr=(r+1e-7)/Math.cos(PI/n);out.push(V(rr*Math.cos(a),rr*Math.sin(a),z).applyMatrix4(local));
   }
   return dialFitPoints=out;
  }
  // Only a local optical crop of the two actual cold-end stocks and their
  // original identity plates. Same original safe world eye and orbit.
  function endHull(){
   const out=[],inv=modelRoot.matrixWorld.clone().invert();
   for(const [i,id] of ['A','B'].entries()){
    const m=metal[i],tag=modelRoot.getObjectByName('heat-rail-identification-plate-'+id);
    if(!m?.isMesh||!tag?.isGroup||!m.geometry?.attributes?.position)return null;
    tag.updateWorldMatrix(true,true);m.updateWorldMatrix(true,false);
    const box=new T.Box3().setFromObject(tag,true);if(box.isEmpty())return null;
    for(const x of[box.min.x,box.max.x])for(const y of[box.min.y,box.max.y])for(const z of[box.min.z,box.max.z])out.push(V(x,y,z).applyMatrix4(inv));
    m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;if(!b||b.max.x-b.min.x<1.5)return null;
    for(const x of[b.max.x-1.5,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z])out.push(V(x,y,z).applyMatrix4(m.matrixWorld).applyMatrix4(inv));
   }
   return out;
  }
  function endAvailable(){return current==='ready'&&!!size&&!dialZoom&&Math.abs(direction(yaw,wrap(FRONT.yaw)))<=.015&&Math.abs(pitch-FRONT.pitch)<=.015&&Math.abs(direction(goalYaw,yaw))<=1e-8&&Math.abs(goalPitch-pitch)<=1e-8;}
  function toggleEnds(view,want){
   if(current!=='ready'||view!==near||!size)return false;
   if(!want){if(!endZoom)return false;endZoom=false;key='';fit();return true;}
   if(endZoom||!endAvailable()||!placement()||!endHull())return false;
   endZoom=true;key='';fit();return endZoom;
  }
  function fit(){
   if(dialZoom&&!dialMounted()){dialZoom=false;key='';}
   const {width:w,height:h,safeRegion:{left,right,top,bottom}}=size;
   const id=[w,h,left,right,top,bottom,yaw,pitch,dialZoom,endZoom].join('|');
   if(id===key)return;
   key=id;
   const t=tmp.copy(target).applyMatrix4(modelRoot.matrixWorld);
   const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
   near.position.copy(t).addScaledVector(p.set(sy*cp,sp,cy*cp),D);
   near.up.set(-sy*sp,cp,-cy*sp);near.lookAt(t);near.updateMatrixWorld(true);
   let L=Infinity,R=-Infinity,B=Infinity,U=-Infinity;
   const fitPoints=dialZoom?dialHull():endZoom?endHull():corners;
   if(!fitPoints){dialZoom=endZoom=false;key='';return fit();}
   for(const q of fitPoints){
    p.copy(q).applyMatrix4(modelRoot.matrixWorld).applyMatrix4(near.matrixWorldInverse);
    L=Math.min(L,p.x);R=Math.max(R,p.x);B=Math.min(B,p.y);U=Math.max(U,p.y);
   }
   const pad=endZoom?12:PAD,scale=Math.min((right-left-2*pad)/(R-L),(bottom-top-2*pad)/(U-B));
   if(dialZoom&&!dialInkFits(scale)){dialZoom=false;key='';return fit();}
   const cx=(L+R)/2+(w-left-right)/(2*scale),centerY=(B+U)/2+(top+bottom-h)/(2*scale);
   near.left=cx-w/(2*scale);near.right=cx+w/(2*scale);
   near.bottom=centerY-h/(2*scale);near.top=centerY+h/(2*scale);near.updateProjectionMatrix();
   entryLens.makePerspective(near.left*NEAR/D,near.right*NEAR/D,near.top*NEAR/D,near.bottom*NEAR/D,NEAR,FAR,T.WebGLCoordinateSystem);
   entryLens.multiplyScalar(1/D);
  }
  function begin(opts={}){
   const view=opts.view??'front',measured=layout(opts);
   if(current!=='idle'||!measured||!validView(view)||!canInspect()||!placement(true))return false;
   const q=views[view];
   start=copy(walkerCamera);protect=start.eye.clone();size=measured;key='';
   goalYaw=yaw=wrap(q.yaw);goalPitch=pitch=q.pitch;
   elapsed=0;dialZoom=endZoom=false;fit();
   current=fast()?'ready':'enter';last=fast()?near:walkerCamera;return true;
  }
  function toggleDial(view){
   if(current!=='ready'||view!==near||endZoom||!dialMounted()||!placement()||!size)return false;
   if(dialZoom){dialZoom=false;key='';fit();return true;}
   // Front view is the calibrated, unobstructed working orientation.
   // Do not surprise an oblique/back view with a camera swing.
   if(Math.abs(direction(yaw,wrap(FRONT.yaw)))>.015||Math.abs(pitch-FRONT.pitch)>.015||Math.abs(direction(goalYaw,yaw))>1e-8||Math.abs(goalPitch-pitch)>1e-8)return false;
   dialZoom=true;key='';fit();return dialZoom;
  }
  function orbit(dYaw,dPitch=0){
   if(current!=='ready'||![dYaw,dPitch].every(Number.isFinite)||(!dYaw&&!dPitch))return false;
   dialZoom=endZoom=false;goalYaw=wrap(goalYaw+dYaw);goalPitch=clamp(goalPitch+dPitch,PITCH_MIN,PITCH_MAX);return true;
  }
  function setView(view){
   if(current!=='ready'||!validView(view))return false;
   const v=views[view];dialZoom=endZoom=false;goalYaw=wrap(v.yaw);goalPitch=v.pitch;return true;
  }
  function cancel(){
   current='idle';elapsed=0;dialZoom=endZoom=false;size=start=returnFrom=last=protect=null;key='';return null;
  }
  function leave(){
   if(current!=='ready'&&current!=='enter')return false;
   returnFrom=copy(last||walkerCamera);elapsed=0;current='leave';return true;
  }
  function flight(point,rot,a,b,k){
   transition.position.copy(point);transition.quaternion.copy(rot);
   for(let i=0;i<16;i++)transition.projectionMatrix.elements[i]=a.elements[i]+(b.elements[i]-a.elements[i])*k;
   transition.projectionMatrixInverse.copy(transition.projectionMatrix).invert();
   transition.updateMatrixWorld(true);return last=transition;
  }
  function update(dt,opts={}){
   if(current==='idle')return null;
   const measured=layout(opts,size),eye=foot();
   if(!measured||!placement()||!seat(eye)||eye.distanceToSquared(protect)>.0025)return cancel();
   size=measured;
   const reducedNow=fast(),step=Number.isFinite(dt)?clamp(dt,0,.045):0;
   if(current==='leave'){
    if(reducedNow||(elapsed+=step)>=.66)return cancel();
    const k=smooth(elapsed/.66),f=returnFrom,live=copy(walkerCamera);
    walkerLens.copy(live.projection).multiplyScalar(1/Math.max(.27,live.eye.distanceTo(near.position)));
    return flight(p.copy(f.eye).lerp(live.eye,k),q0.copy(f.rot).slerp(live.rot,k),f.projection,walkerLens,k);
   }
   if(current==='ready'||reducedNow){
    yaw=reducedNow?goalYaw:wrap(stepToward(yaw,yaw+direction(goalYaw,yaw),2.4*step));
    pitch=reducedNow?goalPitch:stepToward(pitch,goalPitch,1.55*step);
   }
   fit();
   if(reducedNow||current==='ready'||(elapsed+=step)>=.92){current='ready';return last=near;}
   // Interior +Z approach stays above the real worktop and inside the
   // measured bay. No collision or position change for the walk owner.
   if(elapsed>=.67){const k=smooth((elapsed-.67)/.25);
    return flight(near.position,near.quaternion,entryLens,near.projectionMatrix,k);}
   const k=smooth(elapsed/.67);
   walkerLens.copy(walkerCamera.projectionMatrix).multiplyScalar(1/Math.max(.27,start.eye.distanceTo(near.position)));
   return flight(p.copy(start.eye).lerp(near.position,k),q0.copy(start.rot).slerp(near.quaternion,k),walkerLens,entryLens,k);
  }
  function dragBasis(){
   if(current!=='ready'||!size)return null;
   axis0.setFromMatrixPosition(modelRoot.matrixWorld);
   axis1.copy(axis0);axis1.x+=1; // 50 original donor units × .02 m = 1 m.
   axis0.project(near);axis1.project(near);
   const dx=(axis1.x-axis0.x)*size.width*.5,dy=(axis0.y-axis1.y)*size.height*.5,L2=dx*dx+dy*dy;
   if(!Number.isFinite(L2)||L2<200**2)return null; // Preserves original end-on semantic.
   return freeze({dx,dy,pixelsPerMetre:Math.sqrt(L2),delta:(u,v)=>(u*dx+v*dy)/L2});
  }
  function measure(){
   if(current!=='ready'||!size)return null;
   return freeze({width:size.width,height:size.height,safeRegion:freeze({...size.safeRegion}),yaw,pitch,
    dragPixelsPerMetre:dragBasis()?.pixelsPerMetre??null});
  }
  return freeze({canInspect,begin,update,orbit,setView,toggleDial,toggleEnds,endAvailable,endsActive:()=>endZoom,leave,cancel,measure,dragBasis,canDrag:()=>dragBasis()!==null,
   active:()=>current!=='idle',interactive:()=>current==='ready',phase:()=>current,camera:()=>last});
 }
 return freeze({create,seat:SEAT,seatRadius:REACH,minimumPitch:PITCH_MIN,maximumPitch:PITCH_MAX});
});
