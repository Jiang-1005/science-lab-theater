/* Same-scene optics for the original spring scale, not another model or draw loop. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterInspector=api;})(globalThis,function(){
 'use strict';
 const freeze=Object.freeze,PI=Math.PI,TAU=2*PI,M=.02,R=.84,PAD=6,EPS=.0009;
 const views=freeze(['whole','scale','local-zero','local-mid','local-end']),sides=new Set(['front','back']);
 const seat=freeze({x:-5.05,y:1.65,z:-21.62}),desk=freeze({x:-5.05,y:.84,z:-22.60});
 // Keep both printed 1–1.5 N (2 N plate) and 1–3 N (5 N plate)
 // intervals within the same physical center window. Leave room for
 // the real glyph around the 1.5 N stroke at 18.0 model units.
 const ranges=freeze({scale:freeze([12.441,29.534]),'local-zero':freeze([23.45,29.95]),'local-mid':freeze([17.45,24.98]),'local-end':freeze([11.85,18.35])});
 // 88 original raster ink pixels in a 2048px-high, 18.69u plate;
 // .2 N ticks (the finer spatial interval on the 5 N ruler) span .464u.
 const inkM=M*18.69*88/2048,twoTick=M*.58,fiveTick=M*.464;
 const loPitch=-.245,hiPitch=.68,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const wrap=x=>((x%TAU)+TAU)%TAU;
 const delta=(from,to)=>{const a=wrap(to-from);return a>PI+1e-9?a-TAU:a;};
 const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
 function layout(x,prior=null){
  const width=x?.width??prior?.width,height=x?.height??prior?.height,same=width===prior?.width&&height===prior?.height;
  const region=Object.hasOwn(x||{},'safeRegion')?x.safeRegion:same?prior?.safeRegion:null;
  const {left,right,top,bottom}=region||{};
  if(![width,height,left,right,top,bottom].every(Number.isFinite)||left<0||top<0||right>width||bottom>height||right-left<70||bottom-top<65)return null;
  return {width,height,safeRegion:{left,right,top,bottom}};
 }
 function sceneOf(o){for(let p=o;p;p=p.parent){if(!p.visible)return null;if(p.isScene)return p;}return null;}
 const shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
  return shown(o)&&m?.visible!==false&&m?.transparent===false&&m.depthWrite!==false&&m.colorWrite!==false;};
 function create(T,options={}){
  const {modelRoot,tabletop,walkerCamera,reduced=()=>false}=options||{};
  if(!T?.Box3||!T?.Vector3||!T?.Matrix4||!T?.Quaternion||!T?.OrthographicCamera||!T?.PerspectiveCamera||!T?.Raycaster||
     !modelRoot?.isGroup||modelRoot.name!=='apparatus'||!tabletop?.isMesh||!walkerCamera?.isPerspectiveCamera||
     typeof walkerCamera.updateWorldMatrix!=='function'||!walkerCamera.projectionMatrix?.elements)return null;
  const V=(...x)=>new T.Vector3(...x),Q=()=>new T.Quaternion(),B=()=>new T.Box3();
  const meter=modelRoot.getObjectByName('force-meter'),base=modelRoot.getObjectByName('deck'),needle=modelRoot.getObjectByName('needle');
  const panels=[1,-1].map(sign=>modelRoot.getObjectByName('scale-panel-'+sign)?.children.find(n=>n.isMesh&&n.material?.map));
  const tips=['front','rear'].map(k=>modelRoot.getObjectByName(k+'-needle-tip'));
  const coil=modelRoot.getObjectByName('coil'),witnesses=[meter,base,needle,coil,...panels,...tips];
  if(!meter?.isGroup||!base?.isGroup||!needle?.isGroup||!coil?.isMesh||[...panels,...tips].some(n=>!n?.geometry?.attributes?.position))return null;
  const close=new T.OrthographicCamera(-1,1,1,-1,.035,45),flight=new T.PerspectiveCamera(61,1,.05,100);
  close.name='original spring scale optical view';flight.name='same scene spring scale approach';
  const eye=V(),direction=V(),up=V(0,1,0),scratch=V();
  const box=B();
  let phase='idle',size=null,owner=null,mode='whole',side='front',yaw=0,pitch=0,desiredYaw=0,desiredPitch=0,view=null;
  let path=null,elapsed=0,last=null,reading=null,initial=null,key='',stamp=null;
  const wantsReduced=()=>{try{return typeof reduced==='function'?reduced()===true:reduced===true;}catch(_){return false;}};
  function scenePlacement(){
   try{
    const scene=sceneOf(tabletop);
    if(!scene||scene!==sceneOf(modelRoot)||witnesses.some(n=>modelRoot.getObjectById(n.id)!==n||!shown(n)))return false;
    modelRoot.updateWorldMatrix(true,false);tabletop.updateWorldMatrix(true,false);
    const m=modelRoot.matrixWorld.elements;
    return m.every(Number.isFinite)&&[0,5,10].every(i=>Math.abs(m[i]-M)<=1e-7)&&
      [1,2,3,4,6,7,8,9,11].every(i=>Math.abs(m[i])<=1e-7)&&Math.abs(m[15]-1)<1e-8&&
      Math.abs(m[12]-desk.x)<.12&&Math.abs(m[14]-desk.z)<.10;
   }catch(_){return false;}
  }
  function seatEye(){walkerCamera.updateWorldMatrix(true,false);return eye.setFromMatrixPosition(walkerCamera.matrixWorld);}
  function seated(o){return Math.hypot(o.x-seat.x,o.z-seat.z)<=.12&&Math.abs(o.y-seat.y)<.03;}
  function seatAndScene(){return scenePlacement()&&seated(seatEye())&&walkerCamera.projectionMatrix.elements.every(Number.isFinite);}
  function certify(){
   try{
    if(!seatAndScene())return null;
    modelRoot.updateWorldMatrix(true,true);tabletop.updateWorldMatrix(true,true);
    const d=B().setFromObject(tabletop,true),center=d.getCenter(V()),m=modelRoot.matrixWorld;
    if(!Number.isFinite(d.max.y)||Math.abs(d.max.y-desk.y)>.003||Math.abs(center.x-desk.x)>.12||Math.abs(center.z-desk.z)>.10)return null;
    // Ignore only transparent shadow artwork. A true solid sole must be flush.
    const foot=B();base.traverse(o=>{if(o.isMesh&&solid({object:o}))foot.union(B().setFromObject(o,true));});
    if(foot.isEmpty()||Math.abs(foot.min.y-d.max.y)>EPS)return null;
    const down=V(0,-1,0),U=V(0,1,0);
    for(const x of [-10.98,11.89])for(const z of [-6.97,6.97]){
     const p=V(x+.637,0,z).applyMatrix4(m),f=V(p.x,d.max.y-.003,p.z),t=V(p.x,d.max.y+.003,p.z);
     const a=new T.Raycaster(f,U,0,.007).intersectObject(base,true).find(solid);
     const b=new T.Raycaster(t,down,0,.007).intersectObject(tabletop,false).find(solid);
     if(!a||!b||Math.abs(a.point.y-b.point.y)>EPS)return null;
    }
    // Require the two original textured frontal planes, opposite normals,
    // original 3.22 × 18.69u spans, and two genuinely separate needles.
    for(let i=0;i<2;i++){
     const p=panels[i],sign=i===0?1:-1,tex=p.material.map.image,span=B().setFromObject(p,true).getSize(V()),
      normal=V(0,0,1).transformDirection(p.matrixWorld),z0=p.getWorldPosition(V()).z-m.elements[14];
     if(!tex||tex.width!==352||tex.height!==2048||Math.abs(span.x-3.22*M)>1e-6||Math.abs(span.y-18.69*M)>1e-6||
        Math.abs(normal.z-sign)>1e-7||Math.abs(z0-(i===0?.325:-.158)*M)>1e-6||
        Math.sign(tips[i].getWorldPosition(V()).z-m.elements[14])!==sign)return null;
    }
    const origin=V().setFromMatrixPosition(m),carried=B();
    modelRoot.traverse(o=>{if(o.isMesh&&solid({object:o}))carried.union(B().setFromObject(o,true));});
    // This is the physical original baseline hull plus small camera margin,
    // not a mesh replacement or much larger touch proxy. Load/trim stay inside.
    const full=B().setFromPoints([V(-12.0,(foot.min.y-origin.y)/M,-8.12).applyMatrix4(m),V(13.1,37.25,8.12).applyMatrix4(m)]);
    const envelope=full.clone().expandByScalar(EPS);
    if(!envelope.containsBox(carried))return null;
    const bounds=new Map([['whole',full]]);
    for(const k of Object.keys(ranges)){
     const [lo,hi]=ranges[k];bounds.set(k,B().setFromPoints([V(-2.55,lo,-2.70).applyMatrix4(m),V(5.55,hi,2.70).applyMatrix4(m)]));
    }
    return {origin,deckY:d.max.y,bounds};
   }catch(_){return null;}
  }
  function certification(){
   if(!seatAndScene())return null;
   if(stamp?.model.equals(modelRoot.matrixWorld)&&stamp?.desk.equals(tabletop.matrixWorld)&&stamp.geometry===tabletop.geometry)return stamp.proof;
   const proof=certify();
   stamp={model:modelRoot.matrixWorld.clone(),desk:tabletop.matrixWorld.clone(),geometry:tabletop.geometry,proof};return proof;
  }
  function resolution(m,f,cert){
   // Retain the existing direct compact choice. Once optics own an
   // actual measured viewport, also offer the centre crop if the whole
   // scale cannot fit legibly, independent of a device-height cutoff.
   // Do not drop an already selected crop just because the whole scale
   // became available after the dock reflowed. All ink/tick limits apply.
   if(m==='local-mid'&&!(f.width>=320&&f.width<f.height&&f.height>=380&&f.height<400)&&
      !(phase!=='idle'&&(mode==='local-mid'||!resolution('scale',f,cert))))return null;
   const shape=cert.bounds.get(m)?.getSize(V()),r=f.safeRegion;if(!shape)return null;
   const k=Math.min((r.right-r.left-2*PAD)/shape.x,(r.bottom-r.top-2*PAD)/shape.y);
   if(m!=='whole'&&(k*inkM<10||k*fiveTick<5))return null;
   return {ink:k*inkM,tick2:k*twoTick,tick5:k*fiveTick};
  }
  function available(opts){
   const f=layout(opts,size),cert=certification();return f&&cert?freeze(views.filter(m=>resolution(m,f,cert))):freeze([]);
  }
  function polar(target,point){return {a:wrap(Math.atan2(point.x-target.x,point.z-target.z)),r:Math.hypot(point.x-target.x,point.z-target.z),y:point.y};}
  function plan(m,a,p,c){
   const region=c.bounds.get(m),center=region.getCenter(V());
   return {region,center,a,p,position:V(center.x+R*Math.sin(a),center.y+R*Math.tan(p),center.z+R*Math.cos(a))};
  }
  function fit(spec){
   const {position,center,region}=spec,{width:w,height:h,safeRegion:r}=size;
   close.position.copy(position);close.up.copy(up);close.lookAt(center);close.updateMatrixWorld(true);
   box.makeEmpty();
   for(const x of [region.min.x,region.max.x])for(const y of [region.min.y,region.max.y])for(const z of [region.min.z,region.max.z])
    box.expandByPoint(scratch.set(x,y,z).applyMatrix4(close.matrixWorldInverse));
   const s=Math.min((r.right-r.left-2*PAD)/(box.max.x-box.min.x),(r.bottom-r.top-2*PAD)/(box.max.y-box.min.y));
   const u=(box.min.x+box.max.x)*.5+(w-r.right-r.left)/(2*s),v=(box.min.y+box.max.y)*.5+(r.top+r.bottom-h)/(2*s);
   close.left=u-w/(2*s);close.right=u+w/(2*s);close.bottom=v-h/(2*s);close.top=v+h/(2*s);close.updateProjectionMatrix();
   reading=s;return close;
  }
  function capture(c,target){
   c.updateWorldMatrix(true,false);
   const p=c.getWorldPosition(V()),rot=c.getWorldQuaternion(Q()),matrix=c.projectionMatrix.clone();
   // Perspective and orthographic homogeneous matrices may be normalized
   // independently; this keeps a blend from squashing the approaching scale.
   if(c.isPerspectiveCamera&&c!==flight)matrix.multiplyScalar(1/Math.max(.20,p.distanceTo(target)));
   return {p,rot,matrix};
  }
  function arc(origin,to,target,t){
   const a=polar(target,origin),b=polar(target,to),az=a.a+delta(a.a,b.a)*t,r=mix(a.r,b.r,t);
   return V(target.x+r*Math.sin(az),mix(a.y,b.y,t),target.z+r*Math.cos(az));
  }
  function safe(p,c){return p.y>c.deckY+.14&&Math.hypot(p.x-c.origin.x,p.z-c.origin.z)>.62;}
  function blend(from,to,center,t,cert){
   const p=arc(from.p,to.p,center,t);
   if(!safe(p,cert))return cancel();
   flight.position.copy(p);flight.quaternion.copy(from.rot).slerp(to.rot,t);
   for(let i=0;i<16;i++)flight.projectionMatrix.elements[i]=mix(from.matrix.elements[i],to.matrix.elements[i],t);
   flight.projectionMatrixInverse.copy(flight.projectionMatrix).invert();flight.updateMatrixWorld(true);
   return last=flight;
  }
  function choose(s,prior){return sides.has(s)?s:Math.abs(Math.cos(prior))<1e-7?side:Math.cos(prior)>=0?'front':'back';}
  function assign(m,s){
   mode=m;side=choose(s,desiredYaw);
   if(m!=='whole'||sides.has(s)){desiredYaw=side==='front'?0:PI;desiredPitch=0;}
  }
  function start(c,dest,from){
   const origin=capture(last||walkerCamera,dest.center),a=polar(dest.center,origin.p),b=polar(dest.center,dest.position);
   if(!safe(origin.p,c)||!safe(dest.position,c))return false;
   path={origin,center:dest.center.clone(),length:Math.max(from==='enter'?.42:.30,Math.abs(delta(a.a,b.a))/1.5),from};
   phase=from;elapsed=0;return true;
  }
  function begin(opts={}){
   if(phase!=='idle')return false;
   const f=layout(opts),cert=certification(),m=opts?.view??'whole',s=opts?.side??'front';
   if(!f||!cert||!views.includes(m)||!sides.has(s)||!resolution(m,f,cert))return false;
   owner=cert;size=f;initial=seatEye().clone();assign(m,s);yaw=desiredYaw;pitch=desiredPitch;
   const dest=plan(m,yaw,pitch,cert);if(!safe(dest.position,cert)){cancel();return false;}
   key='';view=dest;fit(dest);
   if(wantsReduced()){phase='ready';last=close;return true;}
   last=walkerCamera;
   if(!start(cert,dest,'enter')){cancel();return false;}
   return true;
  }
  function setView(m,s){
   if(phase!=='ready'||!views.includes(m)||(s!==undefined&&!sides.has(s))||!resolution(m,size,owner))return false;
   const old={mode,side,yaw,pitch,desiredYaw,desiredPitch,view,key};
   assign(m,s);const next=plan(m,desiredYaw,desiredPitch,owner);
   if(!safe(next.position,owner)||(!wantsReduced()&&!start(owner,next,'reframe'))){
    ({mode,side,yaw,pitch,desiredYaw,desiredPitch,view,key}=old);return false;
   }
   yaw=desiredYaw;pitch=desiredPitch;view=next;key='';
   if(wantsReduced()){fit(next);phase='ready';last=close;}
   return true;
  }
  function orbit(da,dp=0){
   if(phase!=='ready'||mode!=='whole'||![da,dp].every(Number.isFinite)||(!da&&!dp))return false;
   desiredYaw=wrap(desiredYaw+da);desiredPitch=clamp(desiredPitch+dp,loPitch,hiPitch);return true;
  }
  function leave(){
   if(!['enter','ready','reframe'].includes(phase)||!owner||!view)return false;
   const back={center:view.center,position:seatEye().clone()};return start(owner,back,'leave');
  }
  function cancel(){phase='idle';size=owner=view=path=last=reading=initial=null;elapsed=0;key='';return null;}
  function update(dt,opts={}){
   if(phase==='idle')return null;
   const cfg=layout(opts,size),cert=certification(),s=seatEye(),t=Number.isFinite(dt)?clamp(dt,0,.045):0;
   if(!cfg||owner!==cert||!initial||s.distanceToSquared(initial)>.0025||!resolution(mode,cfg,owner))return cancel();
   size=cfg;
   if(phase==='leave'){
    if(wantsReduced()||(elapsed+=t)>=path.length)return cancel();
    return blend(path.origin,capture(walkerCamera,path.center),path.center,smooth(elapsed/path.length),owner);
   }
   const approach=phase==='enter'||phase==='reframe';
   const move=wantsReduced()?Infinity:2.6*t,dist=delta(yaw,desiredYaw),pl=desiredPitch-pitch;
   if(phase==='ready'&&mode==='whole'){
    yaw=wrap(yaw+clamp(dist,-move,move));pitch+=clamp(pl,-move,move);
   }
   const z=size.safeRegion,id=[mode,yaw,pitch,size.width,size.height,z.left,z.right,z.top,z.bottom].join('|');
   if(id!==key){view=plan(mode,yaw,pitch,owner);if(!safe(view.position,owner))return cancel();fit(view);key=id;}
   if(!approach||wantsReduced()||(elapsed+=t)>=path.length){path=null;phase='ready';return last=close;}
   return blend(path.origin,capture(close,path.center),path.center,smooth(elapsed/path.length),owner);
  }
  function measure(){
   if(phase!=='ready'||!size||!view)return null;
   direction.set(0,0,-1).transformDirection(close.matrixWorld);
   return freeze({view:mode,side:mode==='whole'?null:side,yaw,pitch,width:size.width,height:size.height,
    safeRegion:freeze({...size.safeRegion}),inkPx:reading*inkM*Math.abs(Math.cos(pitch)),
    tick2Px:reading*twoTick*Math.abs(Math.cos(pitch)),tick5Px:reading*fiveTick*Math.abs(Math.cos(pitch)),
    readingPermitted:mode!=='whole'&&Math.abs(direction.y)<1e-8&&Math.abs(direction.z)>1-1e-8});
  }
  return freeze({canInspect:()=>!!certification(),available,begin,setView,orbit,update,measure,leave,cancel,phase:()=>phase,active:()=>phase!=='idle',interactive:()=>phase==='ready',camera:()=>last});
 }
 return freeze({create,views,seat,minimumPitch:loPitch,maximumPitch:hiPitch,scaleMetresPerUnit:M});
});
