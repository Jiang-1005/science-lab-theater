/* Optical pose only. A host may lend one orthographic camera for the real
 * Science Hall renderer; nothing here owns a renderer, controls, a route or
 * teaching data. The walker stays seated during the whole optical visit. */
(function(g,make){'use strict';
 const common=typeof module==='object'&&module.exports;
 const api=make(g,common);
 if(common)module.exports=api;else g.ScienceStirDissolveInspector=api;
})(globalThis,function(g,common){'use strict';
 const F=Object.freeze,TAU=2*Math.PI,R=.84,TILT=.36,PAD=12,NEAR=.022,FAR=35;
 const SEAT=F({x:-3.83,y:1.65,z:-25.65}),CENTER=F({x:-4.95,y:1.0110749997213484,z:-25.65});
 const FRONT=-.15,REAR=Math.PI-.15,HOME=0,HEIGHT=CENTER.y+R*Math.tan(TILT);
 const GATE=F({width:302,height:170,shaftCssPx:2.5,shellM:.14}),FULL=F({width:100,height:88});
 const WHOLE_PITCH=F({min:8*Math.PI/180,max:40*Math.PI/180,default:TILT}),PITCH_SPEED=1.25;
 const MODES=['front','rear','whole'];
 // Exact west-rear seat plus only its measured east arrival corridor.
 // Walk may finish the last waypoint within its existing .06m tolerance.
 // This optical gate never moves the player or inherits the .12m bench reach.
 const ARRIVAL=F({left:-3.835,right:-3.769,near:-25.660,far:-25.640,low:1.648,high:1.652});
 const ORIGIN_EPS=.001,EPS=1e-8,MAX_DT=.05;
 const fin=(...x)=>x.every(Number.isFinite),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const shortLandscape=(w,h)=>w>650&&h<=440&&w>h;
 const delta=(a,b)=>wrap(b-a),ease=t=>t*t*(3-2*t);
 const sceneOf=n=>{for(;n;n=n.parent){if(n.visible===false)return null;if(n.isScene)return n;}return null;};
 const close=(a,b,t=EPS)=>Number.isFinite(a)&&Math.abs(a-b)<=t;
 const EMPTY=F({front:false,rear:false,whole:false,reason:'invalid-layout'});
 function normalLayout(s){
  const {width,height,safeRegion:r}=s??{};
  if(!r||!fin(width,height,r.left,r.top,r.right,r.bottom)||width<=0||height<=0||
     r.left<0||r.top<0||r.right>width||r.bottom>height||r.right<=r.left||r.bottom<=r.top)return null;
  return {width,height,region:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},
    w:r.right-r.left,h:r.bottom-r.top,signature:[width,height,r.left,r.top,r.right,r.bottom].join('|')};
 }
 function creationAPI(m){
  if(m)return m;
  if(common){try{return require('./stir-dissolve-mount.js');}catch(_){return null;}}
  return g.ScienceStirDissolveMount;
 }
 function create(T,{mount,mountAPI,apparatus=mount?.apparatus,walkerCamera,camera,reduced=false}={}){
  const certified=creationAPI(mountAPI),root=apparatus?.root,desk=mount?.desk?.root,deck=mount?.desk?.deck;
  if(!T?.Vector3||!T?.Matrix4||!T?.Quaternion||!T?.Box3||!certified?.isCertified?.(mount)||
     apparatus!==mount.apparatus||root!==mount.stage?.root||root?.parent!==desk||!deck?.isMesh||
     !walkerCamera?.isPerspectiveCamera||!camera?.isOrthographicCamera||camera===walkerCamera||camera.parent)return null;
  const scene=sceneOf(root);
  if(!scene||sceneOf(deck)!==scene||walkerCamera.parent&&sceneOf(walkerCamera)!==scene)return null;
  let certificate;
  try{certificate=mount.verify();}catch(_){return null;}
  if(!certificate||!close(certificate.scale,.05)||!close(certificate.deckY,.84)||
     !close(certificate.origin?.x,-4.943555564316925,2e-6)||!close(certificate.origin?.y,.8526499998360872,2e-6)||
     !close(certificate.origin?.z,CENTER.z,2e-6))return null;
  const V=(...x)=>new T.Vector3(...x),center=V(CENTER.x,CENTER.y,CENTER.z),up=V(0,1,0),one=V(1,1,1);
  const home=V(center.x+R,HEIGHT,center.z),sample=V(),pose=V();
  const look=new T.Matrix4(),toWorld=new T.Matrix4(),inverse=new T.Matrix4(),heading=new T.Quaternion();
  const xform=o=>{o.updateWorldMatrix(true,false);return o.matrixWorld.elements;};
  const pinned=[root,desk,deck,apparatus.stations.a.root,apparatus.stations.b.root];
  const originals=pinned.map(o=>[o,o.parent,xform(o).slice()]);
  function live(){
   return !!certified.isCertified(mount)&&sceneOf(root)===scene&&sceneOf(deck)===scene&&!camera.parent&&
    (!walkerCamera.parent||sceneOf(walkerCamera)===scene)&&
    originals.every(([o,p,m])=>o.parent===p&&xform(o).every((v,i)=>close(v,m[i])));
  }
  const eye=()=>walkerCamera.getWorldPosition(sample);
  const within=(p,target,t)=>fin(p.x,p.y,p.z)&&p.distanceToSquared(target)<=t*t;
  const seated=p=>fin(p.x,p.y,p.z)&&p.x>=ARRIVAL.left&&p.x<=ARRIVAL.right&&
   p.z>=ARRIVAL.near&&p.z<=ARRIVAL.far&&p.y>=ARRIVAL.low&&p.y<=ARRIVAL.high;
  const reducedNow=()=>{try{return typeof reduced==='function'?reduced()===true:reduced===true;}catch(_){return false;}};
  root.updateWorldMatrix(true,true);
  const vertices=[],raw=new T.Box3(),source=V();
  let nMeshes=0,badGeometry=false;
  root.traverse(o=>{
   if(!o.isMesh)return;
   const p=o.geometry?.getAttribute?.('position');
   if(!p||o.isInstancedMesh||o.isSkinnedMesh||o.morphTargetInfluences?.some(k=>k!==0)){badGeometry=true;return;}
   nMeshes++;
   for(let i=0;i<p.count;i++){
    source.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    if(!fin(source.x,source.y,source.z)){badGeometry=true;return;}
    vertices.push(source.x,source.y,source.z);raw.expandByPoint(source);
   }
  });
  const full=raw.getSize(V()),actualCenter=raw.getCenter(V());
  // The connected-glass native donor has one real vessel mesh per cup
  // instead of a vessel plus two intersecting transparent rings. Retain
  // the exact original mesh-count contract for the independent old donor.
  const joinedGlass=['a','b'].every(k=>{
   const s=apparatus.stations[k],b=s.beaker,g=b.geometry,m=b.material;
   return g.type==='LatheGeometry'&&g.parameters?.segments===112&&g.parameters.points.length===25&&
    g.getAttribute('color')?.itemSize===4&&g.getAttribute('color').count===g.getAttribute('position').count&&
    m.vertexColors===true&&m.transparent===true&&m.opacity===.635&&
    !s.root.getObjectByName('stir-dissolve-rolled-glass-rim-'+k)&&
    !s.root.getObjectByName('stir-dissolve-bottom-glass-ring-'+k);
  });
  if(badGeometry||nMeshes!==(joinedGlass?91:95)||vertices.length<3000||!close(raw.min.y,.84,5e-6)||
     !close(full.x,.3765514297405055,5e-6)||!close(full.y,.34214999944269664,5e-6)||
     !close(full.z,.7110000004172363,5e-6)||actualCenter.distanceToSquared(center)>1e-10)return null;
  const points=new Float64Array(vertices);
  let cropMemo;
  function walkCrop(view,s){
   const f=normalLayout(s);
   if(!f||!shortLandscape(f.width,f.height)||view!==walkerCamera||!seated(eye()))return null;
   const a=view.projectionMatrix.elements,b=view.matrixWorldInverse.elements,offset=view.view?.enabled?view.view:null,
     {width:w,height:h,region:r}=f,pad=6;
   if(offset&&(offset.fullWidth!==w||offset.fullHeight!==h||offset.width!==w||offset.height!==h||
     !fin(offset.offsetX,offset.offsetY)))return null;
   const ox=offset?.offsetX??0,oy=offset?.offsetY??0;
   // A full-size film shift translates the image without scaling any object.
   // Cache the untouched hull in screen space before our own translated lens.
   const key=[f.signature,...b,view.filmOffset,...a.filter((_,i)=>i!==8&&i!==9)].join('|');
   if(cropMemo?.key===key)return cropMemo.fit;
   function fit(){
    inverse.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    const e=inverse.elements;
    let l=Infinity,right=-Infinity,t=Infinity,bottom=-Infinity;
    for(let i=0;i<points.length;i+=3){
     const x=points[i],y=points[i+1],z=points[i+2],d=e[3]*x+e[7]*y+e[11]*z+e[15];
     const px=(1+(e[0]*x+e[4]*y+e[8]*z+e[12])/d)*w/2+ox,
       py=(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/d)*h/2+oy,
       depth=(e[2]*x+e[6]*y+e[10]*z+e[14])/d;
     if(d<=EPS||!fin(px,py,depth)||depth<=-1||depth>=1)return null;
     l=Math.min(l,px);right=Math.max(right,px);t=Math.min(t,py);bottom=Math.max(bottom,py);
    }
    const x0=right-r.right+pad,x1=l-r.left-pad,y0=bottom-r.bottom+pad,y1=t-r.top-pad;
    if(x0>x1||y0>y1)return null;
    return F({x:clamp(0,x0,x1),y:clamp(0,y0,y1)});
   }
   const q=fit();cropMemo={key,fit:q};return q;
  }
  const shaft=Math.min(...['a','b'].map(id=>{
   const p=apparatus.stations[id].shaft.geometry.parameters??{};
   return p.radialSegments===24&&close(p.radiusTop,.079)&&close(p.radiusBottom,.079)
     ?2*p.radiusTop*certificate.scale*Math.cos(Math.PI/p.radialSegments):NaN;
  }));
  if(!Number.isFinite(shaft)||shaft<=0)return null;
  function orientation(p){
   heading.setFromRotationMatrix(look.lookAt(p,center,up));
   inverse.copy(toWorld.compose(p,heading,one)).invert();
  }
  // The two rotating paddles and shrinking sediment remain inside the
  // unchanged real glass/enclosure. Cache the original hull rather than
  // recomputing scale from simulated time, which would break comparison.
  function projected(){
   const e=inverse.elements;
   let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,n=Infinity,f=-Infinity;
   for(let i=0;i<points.length;i+=3){
    const x=points[i],y=points[i+1],z=points[i+2],
     u=e[0]*x+e[4]*y+e[8]*z+e[12],v=e[1]*x+e[5]*y+e[9]*z+e[13],d=-(e[2]*x+e[6]*y+e[10]*z+e[14]);
    l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v);n=Math.min(n,d);f=Math.max(f,d);
   }
   return {x:(l+r)/2,y:(b+t)/2,w:r-l,h:t-b,near:n,far:f};
  }
  function ring(a,p,b=TILT){return p.set(center.x+R*Math.cos(a),center.y+R*Math.tan(b),center.z-R*Math.sin(a));}
  orientation(ring(FRONT,pose));const front=projected();orientation(ring(REAR,pose));const rear=projected();
  const compareW=Math.max(front.w,rear.w),compareH=Math.max(front.h,rear.h);
  const scaleFor=(s,w,h)=>Math.min((s.w-2*PAD)/w,(s.h-2*PAD)/h);
  function budget(s){
   if(!s)return EMPTY;
   const factor=scaleFor(s,compareW,compareH),
     whole=s.w>=FULL.width&&s.h>=FULL.height,
     match=s.w>=GATE.width&&s.h>=GATE.height&&factor*shaft>=GATE.shaftCssPx;
   return {front:match,rear:match,whole,factor,reason:match?'ok':'small-layout'};
  }
  let phase='idle',mode=null,az=HOME,wholeTarget=HOME,radial=0,moving=null,start=null,bridge=null;
  let pitch=TILT,pitchTarget=TILT,layout=null,lastKey=null,lastFrame=null,failure='idle';
  const avail=s=>{
   if(!live())return F({...EMPTY,reason:'invalid-mount'});
   if(!seated(eye()))return F({...EMPTY,reason:'off-seat'});
   const b=budget(normalLayout(s));
   return F({front:b.front,rear:b.rear,whole:b.whole,reason:b.reason});
  };
  const fromWalk=(reason)=>F({camera:null,phase:'idle',mode:null,settled:false,geometryReady:false,reason,
    localYaw:null,pitch:null,radialProgress:0,pixelsPerMetre:null,minShaftCssPx:null});
  const stop=why=>{
   const was=phase!=='idle';
   phase='idle';mode=null;az=wholeTarget=HOME;radial=0;moving=start=layout=lastKey=lastFrame=null;
   pitch=pitchTarget=TILT;failure=why;bridge=null;
   return was;
  };
  function cancel(){return stop('cancelled');}
  const plannedEye=()=>radial===1?ring(az,pose,pitch):pose.copy(start).lerp(home,radial);
  const targetFor=m=>m==='front'?FRONT:m==='rear'?REAR:az;
  function radialPhase(p,end){
   // Radius changes only on this seat↔east line. This is intentionally
   // NOT a radius interpolation coupled to an azimuth animation.
   az=HOME;phase=p;moving={from:radial,to:end,t:0,len:Math.max(.08,(bridge?.duration??.28)*Math.abs(end-radial))};
  }
  function arcPhase(p,dst){
   const a=delta(az,dst);
   if(Math.abs(a)<1e-10){az=dst;advance(p);return;}
   phase=p;moving={from:az,to:az+a,t:0,len:Math.max(.17,Math.abs(a)/3.05)};
  }
  function normalizePitch(p){
   // Return to the certified original exit/precision height before
   // changing bearings or restoring the radial walking eye.
   pitchTarget=TILT;
   const h=Math.abs(pitch-TILT);
   if(h<1e-10){pitch=TILT;advance(p);return;}
   phase=p;moving={from:pitch,to:TILT,t:0,len:Math.max(.16,h/PITCH_SPEED)};
  }
  const leaving=()=>['level-for-leave','leave-turn','leave-radial'].includes(phase);
  function advance(p){
   if(p==='enter-radial'){radial=1;arcPhase('turn',targetFor(mode));}
   else if(p==='level-for-view'){pitch=pitchTarget=TILT;arcPhase('turn',targetFor(mode));}
   else if(p==='level-for-leave'){pitch=pitchTarget=TILT;arcPhase('leave-turn',HOME);}
   else if(p==='leave-turn'){az=HOME;radialPhase('leave-radial',0);}
   else if(p==='leave-radial')stop('idle');
   else{az=wrap(az);wholeTarget=az;phase='ready';moving=null;}
  }
  function enter(m,s){
   if(phase!=='idle'||!MODES.includes(m)||!live())return false;
   const f=normalLayout(s),p=eye();
   if(!seated(p)||!budget(f)[m])return false;
   layout=f;start=p.clone();radial=0;az=wholeTarget=HOME;mode=m;failure='idle';
   const reduced=reducedNow();
   if(!reduced&&shortLandscape(f.width,f.height)){
    // At the join, match the actual last Walker projection and eye exactly.
    // Normalize the perspective divide at the instrument before interpolating
    // it. The hybrid matrix serves motion frames only, never teaching evidence.
    const d=-center.clone().applyMatrix4(walkerCamera.matrixWorldInverse).z;
    if(fin(d)&&d>.1&&d<4)bridge={eye:walkerCamera.quaternion.clone(),p:walkerCamera.projectionMatrix.clone().multiplyScalar(1/d),duration:.52};
   }
   if(reduced){radial=1;az=targetFor(mode);wholeTarget=az;phase='ready';}
   else radialPhase('enter-radial',1);
   return true;
  }
  const sameArrival=p=>seated(p)&&within(p,start,ORIGIN_EPS);
  function request(m,s){
   if(phase==='idle')return enter(m,s);
   if(leaving()||!MODES.includes(m)||m===mode||
     !live()||!sameArrival(eye()))return false;
   const f=normalLayout(s);
   if(!budget(f)[m])return false;
   layout=f;mode=m;pitchTarget=m==='whole'?pitch:TILT;
   if(reducedNow()){radial=1;az=targetFor(mode);wholeTarget=az;pitch=pitchTarget;phase='ready';moving=null;}
   else if(radial===1){
    if(m==='whole')arcPhase('turn',targetFor(mode));
    else normalizePitch('level-for-view');
   }
   return true;
  }
  function orbit(radians){
   if(phase!=='ready'||mode!=='whole'||!Number.isFinite(radians)||radians===0)return false;
   wholeTarget=wrap(wholeTarget+clamp(radians,-Math.PI/2,Math.PI/2));return true;
  }
  function tilt(radians){
   if(phase!=='ready'||mode!=='whole'||!Number.isFinite(radians)||radians===0)return false;
   const next=clamp(pitchTarget+radians,WHOLE_PITCH.min,WHOLE_PITCH.max);
   if(next===pitchTarget)return false;
   pitchTarget=next;return true;
  }
  function leave(){
   if(phase==='idle'||leaving())return false;
   if(reducedNow())return stop('idle');
   if(radial===1)normalizePitch('level-for-leave');
   else radialPhase('leave-radial',0);
   return true;
  }
  function move(dt){
   if(phase==='ready'){
    if(mode==='whole'){
     const fast=reducedNow(),max=PITCH_SPEED*dt,change=pitchTarget-pitch;
     az=wrap(az+(fast?delta(az,wholeTarget):clamp(delta(az,wholeTarget),-2.7*dt,2.7*dt)));
     pitch=fast||Math.abs(change)<=max?pitchTarget:pitch+clamp(change,-max,max);
    }
    return;
   }
   const p=phase,a=moving,fast=reducedNow();
   const u=fast?1:clamp((a.t+=dt)/a.len,0,1),v=a.from+(a.to-a.from)*ease(u);
   if(p==='enter-radial'||p==='leave-radial')radial=v;
   else if(p==='level-for-view'||p==='level-for-leave')pitch=v;
   else az=wrap(v);
   // Do not consume the remaining dt in a different phase. Even adjacent
   // samples at the join cannot change both bearing and radius.
   if(u===1)advance(p);
  }
  function draw(f,b){
   const mark=[az,pitch,radial,mode,f.signature].join('|');
   if(mark===lastKey&&lastFrame&&camera.position.equals(lastFrame.position)&&camera.quaternion.equals(lastFrame.heading)&&
     camera.projectionMatrix.equals(lastFrame.projection)&&camera.matrixWorld.equals(lastFrame.world)&&
     camera.projectionMatrixInverse.equals(lastFrame.projectionInverse)&&camera.matrixWorldInverse.equals(lastFrame.worldInverse)&&
     [camera.left,camera.right,camera.top,camera.bottom,camera.near,camera.far,camera.zoom].every((v,i)=>v===lastFrame.lens[i])&&
     !camera.view?.enabled)return lastFrame;
   const p=plannedEye();orientation(p);
   const atPrecisionHeight=radial===1&&pitch===TILT;
   const x=atPrecisionHeight&&az===FRONT?front:atPrecisionHeight&&az===REAR?rear:projected();
   if(!fin(x.w,x.h,x.near,x.far)||x.near<NEAR||x.far>FAR)return null;
   // A free orbit can fit the current shape. Precise front/rear share one
   // scale; a turning hull may temporarily need a wider fit to stay clear.
   const factor=Math.min(mode==='whole'?Infinity:b.factor,scaleFor(f,x.w,x.h));
   if(!Number.isFinite(factor)||factor<=0)return null;
   const r=f.region,u=x.x+(f.width-r.left-r.right)/(2*factor),v=x.y+(r.top+r.bottom-f.height)/(2*factor);
   camera.position.copy(p);camera.up.copy(up);camera.quaternion.copy(heading);
   if(camera.view?.enabled)camera.view.enabled=false;
   camera.zoom=1;camera.near=NEAR;camera.far=FAR;
   camera.left=u-f.width/(2*factor);camera.right=u+f.width/(2*factor);
   camera.bottom=v-f.height/(2*factor);camera.top=v+f.height/(2*factor);
   camera.updateProjectionMatrix();
   if(bridge&&radial<1){
    const q=radial,m=camera.projectionMatrix.elements,src=bridge.p.elements;
    camera.quaternion.copy(bridge.eye).slerp(heading,q);
    for(let i=0;i<m.length;i++)m[i]=src[i]*(1-q)+m[i]*q;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   }
   camera.updateMatrix();camera.updateMatrixWorld(true);
   lastKey=mark;lastFrame={factor,position:camera.position.clone(),heading:camera.quaternion.clone(),
    projection:camera.projectionMatrix.clone(),world:camera.matrixWorld.clone(),
    projectionInverse:camera.projectionMatrixInverse.clone(),worldInverse:camera.matrixWorldInverse.clone(),
    lens:[camera.left,camera.right,camera.top,camera.bottom,camera.near,camera.far,camera.zoom]};
   return lastFrame;
  }
  function frame(dt,s){
   if(phase==='idle')return fromWalk(failure);
   if(!live())return stop('invalid-mount'),fromWalk(failure);
   const p=eye();
   if(!sameArrival(p))return stop('off-seat'),fromWalk(failure);
   const f=normalLayout(s===undefined?layout&&{width:layout.width,height:layout.height,safeRegion:layout.region}:s);
   if(!f)return stop('invalid-layout'),fromWalk(failure);
   const b=budget(f);
   // A valid smaller rectangle can still draw a withdrawal physically.
   // It may never yield a precise front/rear certificate.
   if(!leaving()&&!b[mode])return stop('small-layout'),fromWalk(failure);
   if(!b.whole)return stop('small-layout'),fromWalk(failure);
   layout=f;
   move(Number.isFinite(dt)?clamp(dt,0,MAX_DT):0);
   if(phase==='idle')return fromWalk(failure);
   const drawing=draw(f,b);
   if(!drawing)return stop('invalid-fit'),fromWalk(failure);
   const settled=phase==='ready'&&(mode!=='whole'||
     Math.abs(delta(az,wholeTarget))<EPS&&pitch===pitchTarget),
     geometryReady=settled&&mode!=='whole'&&pitch===TILT&&b[mode]&&drawing.factor*shaft>=GATE.shaftCssPx;
   return F({camera,phase,mode,settled,geometryReady,
    reason:geometryReady?'fit-only':settled?'whole-view':'transition',
    localYaw:az,pitch,radialProgress:radial,pixelsPerMetre:drawing.factor,minShaftCssPx:drawing.factor*shaft});
  }
  return F({enter,request,orbit,tilt,leave,cancel,frame,walkCrop,available:avail,active:()=>phase!=='idle'});
 }
 return F({create,layout:F({seat:SEAT,center:CENTER,frontYaw:FRONT,rearYaw:REAR,radius:R,tilt:TILT,wholePitch:WHOLE_PITCH,eyeHeight:HEIGHT,gate:GATE})});
});
