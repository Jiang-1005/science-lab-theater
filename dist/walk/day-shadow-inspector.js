/* Independent near-inspection optics for the existing Science Hall day-shadow desk.
 * The caller retains the sole renderer, canvas, walker, input ownership and scene.
 * Only views in the measured tabletop envelope are admitted. */
(function(g,f){
 'use strict';
 const api=f(g);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceDayShadowInspector=api;
})(globalThis,function(g){
 'use strict';
 const freeze=Object.freeze,PI=Math.PI,TAU=2*PI,FRONT=1.21,TOP=PI/2,RAISE=.15,
   LENS_CM=134,SCALE=.0022,NEAR=.001,FAR=120,
   X=-2.774664,Y=.845253,Z=-24.2609;
 const views=freeze({front:0,top:0,back:PI});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const smooth=x=>x*x*(3-2*x);
 const wrap=x=>((x%TAU)+TAU)%TAU;
 const delta=(a,b)=>{
  const x=wrap(a-b);
  return x>PI+1e-9?x-TAU:x;
 };
 const minPitch=yaw=>FRONT+RAISE*Math.max(0,-Math.sin(yaw));
 const bounded=(a,b,d)=>a+clamp(b-a,-d,d);
 const viewOK=v=>Object.hasOwn(views,v);
 const sizeOK=(w,h)=>Number.isFinite(w)&&Number.isFinite(h)&&w>=30&&h>=30;
 function solutionOK(q){
  const p=q?.params, s=q?.shadow;
  return q?.ok===true&&Number.isInteger(p?.rodCm)&&p.rodCm>=6&&p.rodCm<=20&&
   Number.isInteger(p.latitudeDeg)&&p.latitudeDeg>=20&&p.latitudeDeg<=50&&
   Number.isInteger(p.minutes)&&p.minutes>=480&&p.minutes<=960&&
   Number.isFinite(s?.eastCm)&&Math.abs(s.eastCm)<=53.892&&
   Number.isFinite(s.northCm)&&s.northCm>0&&s.northCm<=23.836;
 }
 function create(T,{modelRoot,walkerCamera,core=g.DayShadowCore}={}){
  if(!T?.OrthographicCamera||!T?.PerspectiveCamera||!T?.Matrix4||!modelRoot?.isObject3D||
     !walkerCamera?.isPerspectiveCamera)return null;
  const V=(...xs)=>new T.Vector3(...xs), q0=()=>new T.Quaternion();
  const local=new T.OrthographicCamera(-1,1,1,-1,NEAR,FAR);
  const ortho=new T.OrthographicCamera(-1,1,1,-1,NEAR,FAR);
  const live=new T.OrthographicCamera(-1,1,1,-1,NEAR,FAR);
  live.name='day-shadow inspection | original compass lens';
  const flightCam=new T.PerspectiveCamera(61,1,NEAR,FAR);
  flightCam.name='day-shadow inspection | continuous approach';
  const shadowTip=modelRoot.getObjectByName('day-shadow-tip'),rod=modelRoot.getObjectByName('day-shadow-gnomon');
  const datum=modelRoot.parent,carrier=datum?.parent,table=carrier?.parent;
  const trayTop=carrier?.getObjectByName('day-shadow tray raised rim around the actual board slot');
  const deck=table?.getObjectByName('digestive-table-top-solid-bored-worktop');
  if(!shadowTip?.isObject3D||!rod?.isObject3D)return null;
  const ringSize=shadowTip.getObjectByName('day-shadow-tip-open-ink')?.geometry?.parameters?.outerRadius;
  const rodRadius=Math.max(0,...rod.children.flatMap(mesh=>{
   const p=mesh.geometry?.parameters??{};
   return [p.radius,p.radiusTop,p.radiusBottom].filter(Number.isFinite);
  }));
  const frame=new T.Matrix4(),tmp=V(),look=V(),cameraPoint=V(),viewRotation=q0();
  const orthoPersp=new T.Matrix4(),originMatrix=new T.Matrix4();
  let state='idle',goalYaw=0,goalPitch=FRONT,yaw=0,pitch=FRONT,elapsed=0,size=null,solution=null,safe=null,span=null,comparison='day',
      key='',snapshot=null,last=null,anchor=null,wing=null,route=null;
  const scale=()=>frame.elements[0],foot=()=>{walkerCamera.updateWorldMatrix(true,false);return tmp.setFromMatrixPosition(walkerCamera.matrixWorld);};
  function validMount(){
   if(datum?.name!=='day-shadow model centimetre datum'||modelRoot.parent!==datum||
      datum.parent!==carrier||carrier.parent!==table||!deck?.isMesh||deck.parent!==table||
      !trayTop?.isMesh||trayTop.parent!==carrier||modelRoot.getObjectById(shadowTip.id)!==shadowTip||!modelRoot.visible)return false;
   modelRoot.updateWorldMatrix(true,false);
   const e=modelRoot.matrixWorld.elements, a=e[0];
   // A scaled, unrotated instance at the specific certified east corner. If
   // campus layout or the +5.2 mm tray face moves, re-establish clearance, not
   // inferred from a generic tabletop or a similar looking model.
   if(!e.every(Number.isFinite)||Math.abs(a-SCALE)>2e-6||Math.abs(e[5]-a)>1e-9||Math.abs(e[10]-a)>1e-9||
      [1,2,3,4,6,7,8,9,11].some(i=>Math.abs(e[i])>1e-9)||Math.abs(e[15]-1)>1e-9||
      Math.abs(e[12]-X)>.001||Math.abs(e[13]-Y)>.00002||Math.abs(e[14]-Z)>.001)return false;
   frame.copy(modelRoot.matrixWorld);return true;
  }
  function withinSeat(p){
   return p.x>=-2.20&&p.x<=-1.91&&Math.abs(p.y-1.65)<=.02&&p.z>=-24.44&&p.z<=-24.09;
  }
  function canInspect(){
   return validMount()&&withinSeat(foot())&&walkerCamera.projectionMatrix.elements.every(Number.isFinite);
  }
  function copyFrom(cam){
   cam.updateWorldMatrix(true,false);
   return {point:cam.getWorldPosition(V()),rotation:cam.getWorldQuaternion(q0()),lens:cam.projectionMatrix.clone()};
  }
  function area(next,w,h){
   if(!next)return null;
   const {top,bottom}=next,left=next.left??9,right=next.right??w-9;
   if(![top,bottom,left,right].every(Number.isFinite)||left<0||right>w||top<0||bottom>h||
      right-left<70||bottom-top<65)return null;
   return {left,right,top,bottom};
  }
  const anchorInModel=name=>{
   const n=modelRoot.getObjectByName(name);
   return n?modelRoot.worldToLocal(n.getWorldPosition(V())):null;
  };
  function dayEnvelope(params){
   const key=params.latitudeDeg+'|'+params.rodCm+'|'+comparison;
   if(span?.key===key)return span;
   if(typeof core?.solve!=='function')return null;
   const early=core.solve({...params,minutes:comparison==='day'?480:540}),
    late=core.solve({...params,minutes:comparison==='day'?960:900});
   if(!solutionOK(early)||!solutionOK(late))return null;
   const zero=anchorInModel('day-shadow-zero-foot');
   const north=anchorInModel('day-shadow-north');
   const points=[];
   if(!zero||!north)return null;
   function box(x,y,z,rx,rz,height=0){
    for(const u of [x-rx,x+rx])for(const v of [y,y+height])for(const w of [z-rz,z+rz])points.push(V(u,v,w));
   }
   // Build from the authored installed gnomon origin, its calibrated height,
   // compass medallions and the two original legal equinox time limits.
   // In this equinox model north is constant and east monotonic at fixed
   // conditions. Any real shadow between endpoints lies within this envelope.
   box(zero.x,zero.y-.29,zero.z,1.31,1.31,params.rodCm+.60);
   for(const name of ['north','east','south','west']){
    const p=anchorInModel('day-shadow-'+name);
    if(p)box(p.x,p.y,p.z,1.255,1.255);
   }
   const tipRadius= .635;
   for(const endpoint of [early,late]){
    box(zero.x+endpoint.shadow.eastCm,zero.y+.009,zero.z-endpoint.shadow.northCm,tipRadius,tipRadius);
   }
   if(modelRoot.userData.nativeRulerEngraving===true){
    // Keep the original interval beside each extreme shadow in the same
    // fixed comparison fit. At 53.9 cm, for example, a true 50/55 pair
    // cannot be read if the camera fits only the shadow tip itself.
    const grid=modelRoot.getObjectByName('day-shadow-cm-grid');
    const outer=(d,maximum)=>{
     const n=Math.min(maximum,Math.max(5,5*Math.ceil((Math.abs(d)-1e-9)/5)));
     return n===10?15:n; // the original 10 cm labels yield to cardinal disks
    };
    const east=outer(Math.max(Math.abs(early.shadow.eastCm),Math.abs(late.shadow.eastCm)),55),
      north=outer(early.shadow.northCm,25);
    for(const m of grid?.children??[]){
     const {width:mx,height:mz}=m.geometry?.parameters??{};
     if(![mx,mz].every(Number.isFinite))continue;
     const p=modelRoot.worldToLocal(m.getWorldPosition(V()));
     if(m.name==='day-shadow-grid-number-east'&&Math.abs(Math.abs(p.x)-east)<1e-5||
        m.name==='day-shadow-grid-number-north'&&Math.abs(p.z+north)<1e-5)
      box(p.x,p.y,p.z,mx*.5+.24,mz*.5+.24);
    }
   }
   return span={key,early,late,points};
  }
  function readingPitch(heading){
   const low=minPitch(heading);
   if(!safe||!(ringSize>0)||!(rodRadius>0))return low;
   // From the south the brass rod can hide the whole shortest actual shadow
   // even though the correct endpoint lies inside the frustum. On the same
   // measuring plane, a vertical rod projects north by h*cos(yaw)*cot(pitch).
   // Preserve its true occlusion at the foot; free the existing tip ring and
   // distal span, not an overlaid replacement shadow. North distance is the
   // same all day in this model, so clock edits keep one teaching view.
   const n=solution.shadow.northCm,span=Math.max(ringSize+.026,.28*n);
   const room=n-span-rodRadius-.030;
   return room>0?Math.max(low,Math.atan2(solution.params.rodCm*Math.max(0,Math.cos(heading)),room)):low;
  }
  function orthoFrame(){
   const {width,height}=size,{params,shadow}=solution;
   const across=safe?dayEnvelope(params):null;
   // Match the original above-board camera's 100% fit. Original comparison
   // view deliberately keeps scale for a time-only change; this API exposes
   // whether that later tip fits, and resetting the view explicitly reframes.
   const id=[width,height,params.latitudeDeg,params.rodCm,yaw,pitch,safe?.left,safe?.right,safe?.top,safe?.bottom,comparison].join('|');
   if(id===key)return;
   key=id;
   const x0=Math.min(-11.40,(across?.early??solution).shadow.eastCm-.82),
     x1=Math.max(11.40,(across?.late??solution).shadow.eastCm+.82);
   const z0=Math.min(-11.40,-shadow.northCm-.82),z1=11.40,h=params.rodCm;
   const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
   look.set((x0+x1)/2,Math.max(2,h*.465),(z0+z1)/2);
   local.position.copy(look).addScaledVector(tmp.set(sy*cp,sp,cy*cp),LENS_CM);
   local.up.set(-sy*sp,cp,-cy*sp);
   local.lookAt(look);local.updateMatrixWorld(true);
   let x=0,y=0;
   for(const a of [x0,x1])for(const b of [-.30,h+.43])for(const c of [z0,z1]){
    tmp.set(a,b,c).applyMatrix4(local.matrixWorldInverse);
    x=Math.max(x,Math.abs(tmp.x));y=Math.max(y,Math.abs(tmp.y));
   }
   const aspect=width/height,s=scale();
   let half=Math.max((x+.33)/aspect,y+.28)*1.019*s,centerX=0,centerY=0;
   if(across){
    let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
    for(const p of across.points){
     tmp.copy(p).applyMatrix4(local.matrixWorldInverse);
     loX=Math.min(loX,tmp.x);hiX=Math.max(hiX,tmp.x);loY=Math.min(loY,tmp.y);hiY=Math.max(hiY,tmp.y);
    }
    const per=Math.min((safe.right-safe.left)/(hiX-loX),(safe.bottom-safe.top)/(hiY-loY));
    if(Number.isFinite(per)&&per>0){
     half=height*s/(2*per);
     centerX=(loX+hiX)*s*.5+(width-safe.left-safe.right)*s/(2*per);
     centerY=(loY+hiY)*s*.5+(safe.top+safe.bottom-height)*s/(2*per);
    }
   }
   ortho.position.copy(local.position).applyMatrix4(frame);ortho.quaternion.copy(local.quaternion);
   ortho.left=centerX-half*aspect;ortho.right=centerX+half*aspect;ortho.top=centerY+half;ortho.bottom=centerY-half;
   ortho.updateProjectionMatrix();ortho.updateMatrixWorld(true);
   const d=LENS_CM*s;
   orthoPersp.makePerspective(ortho.left*NEAR/d,ortho.right*NEAR/d,ortho.top*NEAR/d,ortho.bottom*NEAR/d,NEAR,FAR,T.WebGLCoordinateSystem);
   orthoPersp.multiplyScalar(1/d);
  }
  function begin({solution:q,width,height,safeRegion,view='front'}={}){
   if(state!=='idle'||!solutionOK(q)||!sizeOK(width,height)||!viewOK(view)||!canInspect())return false;
   solution=q;size={width,height};safe=area(safeRegion,width,height);comparison='day';goalYaw=yaw=views[view];
   goalPitch=view==='top'?TOP:minPitch(yaw);pitch=view==='top'?TOP:readingPitch(yaw);
   snapshot=copyFrom(walkerCamera);anchor=snapshot.point.clone();wing=V(-2.54,1.58,anchor.z+.082);
   key='';orthoFrame();
   last=walkerCamera;state='enter';elapsed=0;return true;
  }
  function setView(view){
   if(state==='idle'||state==='leave'||!viewOK(view))return false;
   goalYaw=views[view];goalPitch=view==='top'?TOP:FRONT;key='';return true;
  }
  function orbit(dYaw,dPitch=0){
   if((state!=='ready'&&state!=='enter')||!Number.isFinite(dYaw)||!Number.isFinite(dPitch)||(dYaw===0&&dPitch===0))return false;
   const nextYaw=wrap(goalYaw+dYaw);
   const from=dPitch>0&&safe&&readingPitch(yaw)>goalPitch?Math.max(pitch,goalPitch):goalPitch;
   goalYaw=nextYaw;goalPitch=clamp(from+dPitch,FRONT,TOP);return true;
  }
  function flight(point,rotation,a,b,k){
   flightCam.position.copy(point);flightCam.quaternion.copy(rotation);
   for(let i=0;i<16;i++)flightCam.projectionMatrix.elements[i]=a.elements[i]+(b.elements[i]-a.elements[i])*k;
   flightCam.projectionMatrixInverse.copy(flightCam.projectionMatrix).invert();
   flightCam.updateMatrixWorld(true);return last=flightCam;
  }
  function cancel(){
   state='idle';elapsed=0;last=snapshot=anchor=wing=route=null;
   solution=size=safe=null;key='';return null;
  }
  function leave(){
   if(state==='idle'||state==='leave')return false;
   const from=copyFrom(last||walkerCamera);
   // A release before passing the shoulder returns directly; after it, the
   // verified shoulder avoids the other two stations. Position is never
   // written back into the walk controller.
   const shoulder=from.point.x<wing.x-.035?wing.clone():null;
   route={from,shoulder};elapsed=0;state='leave';return true;
  }
  function readyView(step){
   const dy=delta(goalYaw,yaw);
   yaw=wrap(Math.abs(dy)<=step*2.4?goalYaw:yaw+clamp(dy,-step*2.4,step*2.4));
   const lower=minPitch(yaw),wanted=Math.max(goalPitch,readingPitch(yaw));
   pitch=clamp(bounded(pitch,wanted,step*1.53),lower,TOP);
  }
  function follow(step,snap=false){
   const max=.82*step,d=live.position.distanceTo(ortho.position);
   if(snap||d<=max)live.position.copy(ortho.position);
   else if(max>0)live.position.lerp(ortho.position,max/d);
   if(snap)live.quaternion.copy(ortho.quaternion);
   else live.quaternion.rotateTowards(ortho.quaternion,4.3*step);
   const choose=(a,b)=>snap?b:bounded(a,b,.38*step);
   const half=choose((live.top-live.bottom)*.5,(ortho.top-ortho.bottom)*.5),
    cx=choose((live.left+live.right)*.5,(ortho.left+ortho.right)*.5),
    cy=choose((live.top+live.bottom)*.5,(ortho.top+ortho.bottom)*.5);
   const x=half*size.width/size.height;
   live.left=cx-x;live.right=cx+x;live.top=cy+half;live.bottom=cy-half;
   live.updateProjectionMatrix();live.updateMatrixWorld(true);
   return last=live;
  }
  function update(dt,change={}){
   if(state==='idle')return null;
   const eye=foot();
   if(!validMount()||!withinSeat(eye)||eye.distanceToSquared(anchor)>.0025)return cancel();
   const step=Number.isFinite(dt)?clamp(dt,0,.045):0;
   // The mounted apparatus and dock already use this committed solution,
   // even while approaching. The near lens must fit the same model then.
   if(change.solution&&solutionOK(change.solution))solution=change.solution;
   if(sizeOK(change.width,change.height)){
    const changed=change.width!==size.width||change.height!==size.height;
    size={width:change.width,height:change.height};
    if(changed||Object.hasOwn(change,'safeRegion'))safe=area(change.safeRegion,size.width,size.height);
   }
   if(state==='leave'){
    // Resize uses the live walk projection on the return leg, not a stale
    // portrait/desktop lens. A broken detector resets to the same walker.
    const walk=copyFrom(walkerCamera),from=route.from;
    const has=!!route.shoulder,travel=has?1.16:.66;
    if((elapsed+=step)>=travel)return cancel();
    const p=elapsed/travel,k=smooth(p);
    if(has&&p<.58)cameraPoint.copy(from.point).lerp(route.shoulder,smooth(p/.58));
    else cameraPoint.copy(has?route.shoulder:from.point).lerp(walk.point,smooth(has?(p-.58)/.42:p));
    viewRotation.copy(from.rotation).slerp(walk.rotation,k);
    originMatrix.copy(walk.lens).multiplyScalar(1/Math.max(.23,walk.point.distanceTo(ortho.position)));
    // The source is already a globally scaled projective matrix; only the
    // nonzero scalar of the target is chosen for continuity in the blend.
    return flight(cameraPoint,viewRotation,from.lens,originMatrix,k);
   }
   readyView(step);orthoFrame();
   // readyView already limits angular velocity. For a safe comparison,
   // use that exact pose and its fit together instead of chasing different
   // pose and frustum targets, which can transiently send an end into the dock.
   if(state==='ready')return follow(step,change.rodRefit===true||!!(safe&&dayEnvelope(solution.params)));
   const moving=.98,lens=.34,total=moving+lens;
   if((elapsed+=step)>=total){state='ready';return follow(step,true);}
   if(elapsed>=moving){
    const k=smooth((elapsed-moving)/lens);
    return flight(ortho.position,ortho.quaternion,orthoPersp,ortho.projectionMatrix,k);
   }
   const p=elapsed/moving,k=smooth(p);
   if(p<.42)cameraPoint.copy(snapshot.point).lerp(wing,smooth(p/.42));
   else cameraPoint.copy(wing).lerp(ortho.position,smooth((p-.42)/.58));
   viewRotation.copy(snapshot.rotation).slerp(ortho.quaternion,k);
   // Account for a live canvas resize without reconfiguring the walker
   // camera. At t=0 the returned projection is exactly the walker's image.
   originMatrix.copy(walkerCamera.projectionMatrix).multiplyScalar(1/Math.max(.23,snapshot.point.distanceTo(ortho.position)));
   return flight(cameraPoint,viewRotation,originMatrix,orthoPersp,k);
  }
  function reframe(){if(state!=='ready')return false;key='';return true;}
  function setComparison(mode){
   if(state!=='ready'||!safe||!['day','presets'].includes(mode)||mode===comparison)return false;
   // Optional explicit classroom close-up; clock inputs never change this.
   comparison=mode;key='';return true;
  }
  // Pick the brass the teacher actually saw, never a DOM proxy or the shadow.
  // A captured centimetre is the image of a real model centimetre on the
  // last drawn lens. In a pole-on view that axis is genuinely indeterminate.
  function rodFits(view,q){
   if(state!=='ready'||view!==live||last!==view||!solutionOK(q))return false;
   const {width:w,height:h}=size,box=safe||{top:0,left:0,bottom:h,right:w},pixel=2;
   // The shadow ring is part of the measurement. Never freeze the eye when
   // a pupil would lose the foot, the rod's apex, or the genuine shadow tip.
   for(const [x,y,z,radius] of [[0,0,0,1.30],[0,q.params.rodCm,0,rodRadius],
      [q.shadow.eastCm,.009,-q.shadow.northCm,ringSize]]){
    for(const x0 of [-radius,radius])for(const z0 of [-radius,radius]){
     const n=tmp.set(x+x0,y,z+z0).applyMatrix4(frame).project(view),
      u=(1+n.x)*w*.5,v=(1-n.y)*h*.5;
     if(n.z<=-1||n.z>=1||u<box.left+pixel||u>box.right-pixel||v<box.top+pixel||v>box.bottom-pixel)return false;
    }
   }
   return true;
  }
  function rodGrip(view,b,x,y){
   if(state!=='ready'||view!==live||last!==view||!sizeOK(b?.width,b?.height)||
      b.width!==size.width||b.height!==size.height||!Number.isFinite(x)||!Number.isFinite(y))return null;
   const px=x-b.left,py=y-b.top;
   if(px<0||py<0||px>=b.width||py>=b.height||safe&&
      (px<safe.left||px>safe.right||py<safe.top||py>safe.bottom))return null;
   const metal=rod.getObjectByName('day-shadow-gnomon-brass-rod'),cap=rod.getObjectByName('day-shadow-gnomon-point');
   if(!metal?.isMesh||!cap?.isMesh)return null;
   const up=V(0,1,0).transformDirection(modelRoot.matrixWorld),eye=view.getWorldDirection(V());
   if(Math.abs(up.dot(eye))>.9962)return null;
   const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*px/b.width-1,1-2*py/b.height),view);
   const shown=n=>{for(;n;n=n.parent)if(!n.visible)return false;return true;};
   const solid=h=>{
    const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
    return o.isMesh&&shown(o)&&m&&m.visible!==false&&m.colorWrite!==false&&
      !(m.transparent&&m.opacity<.96);
   };
   const hit=ray.intersectObjects([cap,metal],false).find(solid);
   if(!hit||modelRoot.worldToLocal(hit.point.clone()).y<1.1)return null;
   // No picking through another exhibit, the fixed foot, the desk or the
   // back of another solid. Cast into the hall only AFTER the real metal hit.
   let hall=modelRoot;while(hall.parent)hall=hall.parent;
   ray.far=hit.distance-.000001;
   if(ray.intersectObject(hall,true).some(solid))return null;
   const a=hit.point.clone().project(view),
    z=hit.point.clone().addScaledVector(up,scale()).project(view),
    dx=(z.x-a.x)*b.width*.5,dy=(a.y-z.y)*b.height*.5;
   const norm=dx*dx+dy*dy;
   if(!Number.isFinite(norm)||norm<1.44)return null;
   return freeze({dx,dy,norm});
  }
  function tipInFrame(){
   if(state==='idle'||!last)return null;
   const n=shadowTip.getWorldPosition(tmp).project(last);
   if(![n.x,n.y,n.z].every(a=>Number.isFinite(a)&&Math.abs(a)<=1))return false;
   if(!safe)return true;
   const x=(1+n.x)*size.width*.5,y=(1-n.y)*size.height*.5;
   return x>=safe.left&&x<=safe.right&&y>=safe.top&&y<=safe.bottom;
  }
  return freeze({canInspect,begin,setView,orbit,rodGrip,rodFits,active:()=>state!=='idle',phase:()=>state,interactive:()=>state==='ready',leave,cancel,update,reframe,setComparison,tipInFrame});
 }
 return freeze({create});
});
