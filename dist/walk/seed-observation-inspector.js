/* True optics over the selected original Science Hall sample. The host owns
   scene drawing, CSS layout, pointer ownership and committed lesson data. */
(function(g,make){'use strict';
 const api=make(g,typeof module==='object'&&module.exports?require('./seed-mount.js'):null);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedObservationInspector=api;
})(globalThis,function(g,commonMount){'use strict';
 const F=Object.freeze,TAU=2*Math.PI,ANGLE=24*Math.PI/180,R=.84,PAD=12,STEP_MAX=.05;
 const SEAT=F({x:4.95,y:1.65,z:-21.24}),AIM=F({x:4.95,deckY:.84,z:-22.22}),REACH=.12;
 const NEAR=F({width:302,height:170,midSectionM:.00208,midSectionCssPx:2.5}),
  NONE=F({near:false,whole:false}),groups=['a','b'],sides=['front','back'],modes=['near','whole','spatial'];
 const fin=(...n)=>n.every(Number.isFinite),clamp=(x,l,r)=>Math.max(l,Math.min(r,x)),wrap=x=>((x%TAU)+TAU)%TAU;
 const delta=(a,b)=>{const x=wrap(b-a);return x>Math.PI+1e-9?x-TAU:x;};
 const lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
 const sceneOf=o=>{for(let n=o;n;n=n.parent){if(n.visible===false)return null;if(n.isScene)return n;}return null;};
 const ownPose=o=>o?.matrixWorld?.elements;
 function layout(o){
  const {width,height,rect:r,safeRegion:s}=o??{},x=r?.left??0,y=r?.top??0;
  if(!s||!fin(width,height,x,y,s.left,s.top,s.right,s.bottom)||width<=0||height<=0||
     s.left<0||s.top<0||s.right>width||s.bottom>height||s.right<=s.left||s.bottom<=s.top||
     (r?.width!==undefined&&r.width!==width)||(r?.height!==undefined&&r.height!==height))return null;
  return {width,height,region:F({left:s.left,top:s.top,right:s.right,bottom:s.bottom}),
    rect:F({left:x,top:y,width,height}),sig:[x,y,width,height,s.left,s.top,s.right,s.bottom].join('|')};
 }
 function create(T,{mount,walkerCamera,reduced=()=>false}={}){
  const certified=commonMount??g.ScienceSeedMount,app=mount?.apparatus,root=app?.root,deck=mount?.desk?.deck,desk=mount?.desk?.root;
  if(!T?.Vector3||!T?.Box3||!T?.Matrix4||!T?.Quaternion||!T?.OrthographicCamera||!T?.PerspectiveCamera||
   certified?.isCertified?.(mount)!==true||!root?.isGroup||root!==mount?.stage?.root||root.parent!==desk||
   !deck?.isMesh||!walkerCamera?.isPerspectiveCamera||!app.trays)return null;
  const scene=sceneOf(root);
  if(!scene||sceneOf(deck)!==scene||walkerCamera.parent&&sceneOf(walkerCamera)!==scene)return null;
  const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),B=()=>new T.Box3();
  let proof;
  try{proof=mount.verify();}catch(_){return null;}
  if(!proof||Math.abs(proof.scale-.02)>1e-9||Math.abs(proof.deckY-AIM.deckY)>2e-6||
     !fin(proof.origin?.x,proof.origin?.y,proof.origin?.z)||
     Math.hypot(proof.origin.x-AIM.x,proof.origin.z-AIM.z)>2e-4)return null;
  root.updateWorldMatrix(true,true);deck.updateWorldMatrix(true,false);
  const originals=new Map(),all=B(),body={},closeShape={},q=V();
  for(const n of [root,desk,deck,...groups.flatMap(k=>[app.trays[k]?.root,app.trays[k]?.seeds,app.trays[k]?.cover])]){
   if(!n?.isObject3D||!ownPose(n)?.every(Number.isFinite))return null;
   originals.set(n,n.matrixWorld.clone());
  }
  function modelLive(){
   if(certified.isCertified(mount)!==true||root.parent!==desk||sceneOf(root)!==scene||sceneOf(deck)!==scene||
      walkerCamera.parent&&sceneOf(walkerCamera)!==scene||
      groups.some(k=>app.trays[k].root.parent!==root||app.trays[k].seeds.parent!==app.trays[k].root||app.trays[k].cover.parent!==app.trays[k].root))return false;
   for(const [o,p] of originals){
    o.updateWorldMatrix(true,false);
    if(!p.elements.every((v,i)=>Math.abs(v-o.matrixWorld.elements[i])<1e-7))return false;
   }
   return true;
  }
  const ortho=new T.OrthographicCamera(-1,1,1,-1,.022,35);
  const flight=new T.PerspectiveCamera(62,1,.04,120);
  ortho.name='same seed apparatus optics';flight.name='same hall seed inspection transition';
  const up=V(0,1,0),endPose=new T.OrthographicCamera();
  const cameraPose=(cam,center,yaw)=>{cam.position.set(center.x+R*Math.sin(yaw),center.y+R*Math.tan(ANGLE),center.z+R*Math.cos(yaw));
   cam.up.copy(up);cam.lookAt(center);cam.updateMatrixWorld(true);};
  let maxWidth=0,maxHeight=0;
  // Visit the real closed hull including normally hidden original lid and
  // seed geometry. Both boxes and both sides share one unchanging near scale.
  // A submitted count never changes the available camera or the table.
  for(const k of groups){
   const tray=app.trays[k],box=B(),xyz=[];
   if(tray.root.name!=='tray-'+k||tray.seeds.name!=='seeds-'+k||tray.cover.name!=='vent-cover-'+k||tray.seeds.children.length!==30)return null;
   tray.root.traverse(o=>{
    const p=o.geometry?.getAttribute('position');
    if(!o.isMesh||!p)return;
    for(let i=0;i<p.count;i++){
     q.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
     if(!fin(q.x,q.y,q.z))continue;
     box.expandByPoint(q);xyz.push(q.x,q.y,q.z);
    }
   });
   const extent=box.getSize(V());
   if(xyz.length<1000||box.isEmpty()||Math.abs(extent.x-.2152)>.004||Math.abs(extent.y-.05747)>.004||
      Math.abs(extent.z-.1746)>.004||Math.abs(box.min.y-proof.deckY)>.000015)return null;
   all.union(box);const center=box.getCenter(V());body[k]={center};
   for(const side of sides){
    const bounds=B();cameraPose(endPose,center,side==='front'?0:Math.PI);
    for(let i=0;i<xyz.length;i+=3)bounds.expandByPoint(q.set(xyz[i],xyz[i+1],xyz[i+2]).applyMatrix4(endPose.matrixWorldInverse));
    const sz=bounds.getSize(V());
    maxWidth=Math.max(maxWidth,sz.x);maxHeight=Math.max(maxHeight,sz.y);
    closeShape[k+':'+side]=bounds.getCenter(V());
   }
  }
  const centerWhole=all.getCenter(V()),p0=V();
  const eye=()=>{walkerCamera.updateWorldMatrix(true,false);return p0.setFromMatrixPosition(walkerCamera.matrixWorld);};
  const seated=p=>Math.hypot(p.x-SEAT.x,p.z-SEAT.z)<=REACH+1e-9&&Math.abs(p.y-SEAT.y)<.032;
  const safeEye=p=>fin(p.x,p.y,p.z)&&p.x>=3.78&&p.x<=6.09&&p.y>=proof.deckY+.275&&p.y<=1.725&&p.z>=-23.40&&p.z<=-21.095;
  const reducedNow=()=>{try{return typeof reduced==='function'?reduced()===true:reduced===true;}catch(_){return false;}};
  function budget(f){
   if(!f)return NONE;
   const r=f.region,w=r.right-r.left,h=r.bottom-r.top;
   const nearScale=Math.min((w-2*PAD)/maxWidth,(h-2*PAD)/maxHeight);
   return {near:w>=NEAR.width&&h>=NEAR.height&&nearScale*NEAR.midSectionM>=NEAR.midSectionCssPx,
    whole:w>=100&&h>=88,nearScale};
  }
  let phase='idle',size=null,activeGroup=null,mode=null,side=null,yaw=0,desired=0,last=null,initial=null,bridge=null,clock=0,key=null,
    reading=null,awaiting=null,sequence=0,spatial=null,spatialPreset=null;
  const clearProof=()=>{awaiting=null;sequence++;};
  function cancel(){
   const was=phase!=='idle';clearProof();phase='idle';last=initial=size=activeGroup=mode=side=key=reading=bridge=null;
   yaw=desired=clock=0;spatial=spatialPreset=null;return was;
  }
  function available(opts){
   if(!modelLive()||!seated(eye()))return NONE;
   const b=budget(layout(opts));return F({near:b.near,whole:b.whole});
  }
  function shape(posMode,id){
   return posMode==='near'?body[id].center:centerWhole;
  }
  function fit(m,k,s,a,f){
   const center=shape(m,k);cameraPose(ortho,center,a);
   if(!safeEye(ortho.position))return false;
   const r=f.region,sw=r.right-r.left,sh=r.bottom-r.top;
   let p,b;
   if(m==='near'){p=closeShape[k+':'+s];b=budget(f).nearScale;}
   else{
    const extent=B();
    for(const x of [all.min.x,all.max.x])for(const y of [all.min.y,all.max.y])for(const z of [all.min.z,all.max.z])
     extent.expandByPoint(q.set(x,y,z).applyMatrix4(ortho.matrixWorldInverse));
    const z=extent.getSize(V());p=extent.getCenter(V());
    b=Math.min((sw-2*PAD)/z.x,(sh-2*PAD)/z.y);
   }
   if(!fin(p?.x,p?.y,b)||b<=0)return false;
   const u=p.x+(f.width-r.left-r.right)/(2*b),v=p.y+(r.top+r.bottom-f.height)/(2*b);
   ortho.left=u-f.width/(2*b);ortho.right=u+f.width/(2*b);
   ortho.top=v+f.height/(2*b);ortho.bottom=v-f.height/(2*b);
   ortho.updateProjectionMatrix();
   if(!ortho.projectionMatrix.elements.every(Number.isFinite))return false;
   reading={scale:b};return true;
  }
  function capture(c,target){
   c.updateWorldMatrix(true,false);
   const p=c.getWorldPosition(V()),rot=c.getWorldQuaternion(Q()),m=c.projectionMatrix.clone();
   if(c===walkerCamera)m.multiplyScalar(1/Math.max(.3,p.distanceTo(target)));
   return {p,rot,m};
  }
  const polar=(p,t)=>({r:Math.hypot(p.x-t.x,p.z-t.z),a:Math.atan2(p.x-t.x,p.z-t.z)});
  function movement(from,to,t){
   const a=polar(from.p,t),b=polar(to.p,t),arc=delta(a.a,b.a);
   return {from,target:t.clone(),arc,len:Math.max(.42,Math.abs(arc)/2.7)};
  }
  function flightTo(path,f,t){
   const {target,arc,from}=path,a=polar(from.p,target),b=polar(f.p,target),bearing=a.a+arc*t,r=lerp(a.r,b.r,t);
   flight.position.set(target.x+r*Math.sin(bearing),lerp(from.p.y,f.p.y,t),target.z+r*Math.cos(bearing));
   if(!safeEye(flight.position))return false;
   flight.quaternion.copy(from.rot).slerp(f.rot,t);
   for(let i=0;i<16;i++)flight.projectionMatrix.elements[i]=lerp(from.m.elements[i],f.m.elements[i],t);
   if(!fin(flight.projectionMatrix.determinant())||Math.abs(flight.projectionMatrix.determinant())<1e-10)return false;
   flight.projectionMatrixInverse.copy(flight.projectionMatrix).invert();flight.updateMatrixWorld(true);last=flight;return true;
  }
  function request(spec={},opts){
   const {mode:m='near',group:k,side:s='front'}=spec??{},f=layout(opts),p=eye();
   if(!['idle','ready'].includes(phase)||!modes.includes(m)||!groups.includes(k)||!sides.includes(s)||
      !modelLive()||!seated(p)||!budget(f)[m==='spatial'?'near':m]||
      phase!=='idle'&&(k!==activeGroup||p.distanceToSquared(initial)>.0025||m===mode&&s===side))return false;
   if(m==='spatial'){
    if(phase!=='ready'||spatial)return false;
    const candidate=g.ScienceSeedPhysicalOrbit?.create(T,{mount,scene,group:k,from:last,walker:walkerCamera,layout:f});
    if(!candidate)return false;
    clearProof();spatial=candidate;spatialPreset=null;mode=m;side=null;size=f;last=candidate.camera();return true;
   }
   const t=shape(m,k),a=s==='front'?0:Math.PI,origin=capture(last||walkerCamera,t);
   if(spatial){
    if(!fit(m,k,s,a,f)||!spatial.finish(ortho))return false;
    clearProof();spatialPreset={m,k,s,a};phase='spatial-reframe';return true;
   }
   cameraPose(endPose,t,a);
   if(!safeEye(origin.p)||!safeEye(endPose.position))return false;
   const entering=phase==='idle',fast=reducedNow();
   if(!fit(m,k,s,a,f))return false;
   clearProof();
   if(entering)initial=p.clone();
   activeGroup=k;mode=m;side=s;yaw=desired=a;size=f;key=null;clock=0;
   bridge=fast?null:movement(origin,capture(ortho,t),t);
   phase=fast?'ready':entering?'enter':'reframe';last=fast?ortho:last||walkerCamera;
   return true;
  }
  function leave(){
   if(!['enter','reframe','ready','spatial-reframe'].includes(phase))return false;
   clearProof();
   if(spatial){
    if(!spatial.finish(walkerCamera))return cancel();
    spatialPreset=null;phase='leave';return true;
   }
   if(reducedNow())return cancel();
   const target=shape(mode,activeGroup),t=capture(walkerCamera,target),r=capture(last||walkerCamera,target);
   if(!safeEye(r.p)||!safeEye(t.p)){cancel();return false;}
   bridge=movement(r,t,target);phase='leave';clock=0;return true;
  }
  function orbit(dYaw,dPitch=0){
   if(phase==='ready'&&spatial)return spatial.orbit(dYaw,dPitch);
   if(phase!=='ready'||mode!=='whole'||!Number.isFinite(dYaw)||dYaw===0)return false;
   clearProof();desired=wrap(desired+clamp(dYaw,-Math.PI,Math.PI));return true;
  }
  function currentFrame(k){
   const t=app.trays[k],row=app.frame,a=t?.root?.userData,v=t?.seeds?.children;
   if(!row||!a||!v||row.day!==a.day||!Number.isInteger(a.day)||a.day<0||a.day>10||
      !Number.isInteger(a.total)||a.total<1||a.total>30||row.counts?.[k]!==a.germinated||
      !['manual','sample'].includes(row.source)||a.box!==k.toUpperCase()||a.observationOnly!==true||
      a.observed!==(a.germinated!==null)||a.observed&&(!Number.isInteger(a.germinated)||a.germinated<0||a.germinated>a.total)||
      t.cover.visible!==(a.air==='limited'))return null;
   for(let i=0;i<v.length;i++){
    const cell=v[i],stem=cell.getObjectByName('root-'+k+'-'+(i+1));
    if(cell.name!=='seed-'+k+'-'+(i+1)||!stem||cell.visible!==(a.observed&&i<a.total)||stem.visible!==(a.observed&&i<a.germinated))return null;
   }
   return {row,known:a.observed,day:a.day,total:a.total,germinated:a.germinated,lid:t.cover.visible,source:row.source,selected:t.root};
  }
  function measure(){
   if(phase!=='ready'||!size||!reading)return null;
   const orientation=spatial?.angles();
   return F({mode,group:activeGroup,side:mode==='near'?side:null,yaw:orientation?.yaw??yaw,pitch:orientation?.pitch??ANGLE,
    width:size.width,height:size.height,rect:size.rect,safeRegion:size.region,opticalFit:mode==='near',
    minAuthoredMidSectionPx:mode==='near'?reading.scale*NEAR.midSectionM:null});
  }
  function update(dt,opts){
   clearProof();
   if(phase==='idle')return null;
   const f=layout(opts),p=eye();
   if(!f||!modelLive()||!seated(p)||p.distanceToSquared(initial)>.0025)return cancel(),null;
   const d=Number.isFinite(dt)?clamp(dt,0,STEP_MAX):0,fast=reducedNow();
   if(spatial){
    size=f;const camera=spatial.update(d,f);
    if(camera){last=camera;return last;}
    if(!spatial.parked()||!spatialPreset)return cancel(),null;
    const {m,k,s,a}=spatialPreset;spatial=spatialPreset=null;mode=m;activeGroup=k;side=s;
    yaw=desired=a;key=null;phase='ready';last=ortho;
   }
   if(phase==='leave'){
    if(fast||(clock+=d)>=bridge.len)return cancel(),null;
    if(!flightTo(bridge,capture(walkerCamera,bridge.target),ease(clock/bridge.len)))return cancel(),null;
    return last;
   }
   if(!budget(f)[mode])return cancel(),null;
   size=f;
   if(phase==='ready'&&mode==='whole')yaw=fast?desired:wrap(yaw+clamp(delta(yaw,desired),-2.9*d,2.9*d));
   const k=[mode,activeGroup,side,yaw,f.sig].join('|');
   if(key!==k){if(!fit(mode,activeGroup,side,yaw,size))return cancel(),null;key=k;}
   if((phase==='enter'||phase==='reframe')&&!fast&&(clock+=d)<bridge.len){
    if(!flightTo(bridge,capture(ortho,bridge.target),ease(clock/bridge.len)))return cancel(),null;
    return last;
   }
   phase='ready';bridge=null;last=ortho;
   if(mode==='near'){
    const state=currentFrame(activeGroup);
    if(state)awaiting={ticket:F({}),sequence,view:measure(),state,layout:size.sig,matrix:ortho.matrixWorld.clone(),
      projection:ortho.projectionMatrix.clone(),initial:initial.clone()};
   }
   return last;
  }
  function receiptLive(a,f){
   ortho.updateWorldMatrix(true,false);
   if(!f||phase!=='ready'||mode!=='near'||last!==ortho||!a||a.sequence!==sequence||a.layout!==f.sig||!modelLive()||
      eye().distanceToSquared(a.initial)>.0025||!a.matrix.equals(ortho.matrixWorld)||!a.projection.equals(ortho.projectionMatrix))return false;
   const now=currentFrame(activeGroup),then=a.state;
   return !!now&&now.row===then.row&&now.selected===then.selected&&now.known===then.known&&now.day===then.day&&
    now.total===then.total&&now.germinated===then.germinated&&now.lid===then.lid;
  }
  function confirmDraw(camera,ticket,options){
   const {layout:opts,verify}=options??{},a=awaiting;
   if(!a||a.ticket!==ticket||camera!==ortho||typeof verify!=='function')return null;
   awaiting=null;const f=layout(opts);
   if(!receiptLive(a,f))return null;
   const {selected,row,known,day,total,germinated,lid,source}=a.state,payload=F({...a.view,camera,selected,frame:row,known,day,total,germinated,lid,source});
   let ok=false;try{ok=verify(payload)===true;}catch(_){}
   if(!ok||!receiptLive(a,layout(opts)))return null;
   // Record eligibility means exactly this displayed original observation,
   // not a promise that tiny root ends or lacquer text can be read, and
   // never a new or inferred observation. A known zero is not a missing day.
   return F({...a.view,known,day,total,germinated,lid,source,status:known?'recorded':'not-recorded',recordEligible:known});
  }
  return F({available,request,update,prepare:()=>awaiting?.ticket??null,confirmDraw,measure,orbit,leave,cancel,
    active:()=>phase!=='idle',interactive:()=>phase==='ready',phase:()=>phase,camera:()=>last});
 }
 return F({create,seat:SEAT,seatRadius:REACH,minimumNearRegion:NEAR,nearPitch:ANGLE});
});
