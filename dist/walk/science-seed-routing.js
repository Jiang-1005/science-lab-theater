/* Optional sixth Science Hall station. Adds the physical east-front table
 * only for the live certified original seed rig. No mount, input, UI or
 * renderer; the caller must still use an actual explicit navigation action. */
(function(g,make){'use strict';const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedRouting=api;
})(globalThis,function(g){
 'use strict';
 const freeze=Object.freeze,stationId='science-seed-record',title='种子萌发对照',
  seat=freeze({x:4.95,z:1.76}),layout=freeze({x:4.95,z:.78,y:.84,width:1,depth:.70,scale:.02}),
  outline=freeze({minX:4.45,maxX:5.45,minZ:-22.57,maxZ:-21.87}),
  radius=.38,proofRadius=.56,seatRadius=.12,aisleZ=2.55,tolerance=2e-6;
 const axes=['minX','maxX','minZ','maxZ'],point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),
  distance=(a,b)=>point(a)&&point(b)?Math.hypot(a.x-b.x,a.z-b.z):Infinity,
  near=(a,b,e=tolerance)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=e;
 const samePoint=(a,b)=>point(a)&&point(b)&&a.x===b.x&&a.z===b.z;
 const samePlan=(a,b)=>!!a&&!!b&&axes.every(k=>near(a[k],b[k]));
 const sameEdge=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((p,i)=>samePoint(p,b[i]));
 const method=(o,key)=>typeof o?.[key]==='function';
 function under(node,owner){if(!owner)return false;for(let p=node;p;p=p.parent)if(p===owner)return true;return false;}
 function shown(o){for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;}
 function mesh(o,opaque=false){
  return o?.isMesh&&!o.isInstancedMesh&&shown(o)&&
    [].concat(o.material||[]).some(m=>!!m&&m.visible!==false&&(!opaque||m.transparent!==true))&&
    o.geometry?.getAttribute?.('position')?.count>0;
 }
 function box(o){
  const a=o.geometry.getAttribute('position');
  o.updateWorldMatrix(true,false);const m=o.matrixWorld.elements,
   b={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i),
    u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[2]*x+m[6]*y+m[10]*z+m[14];
   b.minX=Math.min(b.minX,u);b.maxX=Math.max(b.maxX,u);
   b.minY=Math.min(b.minY,v);b.maxY=Math.max(b.maxY,v);
   b.minZ=Math.min(b.minZ,w);b.maxZ=Math.max(b.maxZ,w);
  }
  return b;
 }
 // The original courtyard surface shares a material bucket with other
 // stone. Its whole bounding box is not the height of the physical floor.
 function courtSlab(o){
  const p=o.geometry.getAttribute('position'),seen=new Set();
  o.updateWorldMatrix(true,false);const m=o.matrixWorld.elements;
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),c=p.getZ(i),
    x=m[0]*a+m[4]*b+m[8]*c+m[12],y=m[1]*a+m[5]*b+m[9]*c+m[13],z=m[2]*a+m[6]*b+m[10]*c+m[14];
   if(!near(Math.abs(x),30.5)||!near(Math.abs(z),30.5))continue;
   const up=near(y,0)?0:near(y,-.16)?1:null;
   if(up!==null)seen.add(Math.sign(x)+':'+Math.sign(z)+':'+up);
   if(seen.size===8)return true;
  }
  return false;
 }
 function locate(door,slab){
  const a=mesh(slab,true)?box(slab):null,found=door.rects.filter(b=>Object.isFrozen(b)&&samePlan(b,a));
  return found.length===1?found[0]:null;
 }
 function proofWitness(a,b,n){
  return !!a&&!!b&&a.feet===n&&b.feet===n&&a.samples===b.samples&&Number.isInteger(a.samples)&&a.samples>=4*n&&
    [a,b].every(p=>Number.isFinite(p.maxGapM)&&p.maxGapM>=0&&p.maxGapM<=5e-6);
 }
 function snapshot(node){
  node.updateWorldMatrix(true,false);
  const geometry=node.geometry,p=geometry?.getAttribute?.('position');
  const attribute=()=>node.geometry?.getAttribute?.('position');
  const matrix=Array.from(node.matrixWorld.elements),parent=node.parent,version=p?.version;
  return ()=>{
   if(node.parent!==parent||!shown(node)||node.geometry!==geometry||attribute()!==p||p?.version!==version)return false;
   node.updateWorldMatrix(true,false);
   return matrix.every((v,i)=>near(v,node.matrixWorld.elements[i],1e-8));
  };
 }
 function mounting(seed,api,scene,hall){
  if(!method(api,'isCertified')||api.isCertified(seed)!==true||!method(seed,'verify'))return null;
  const {root,desk,stage,floor,anchor,physicalFootprint:foot,certificate:cert}=seed||{},rig=stage?.root,
    trays=seed?.apparatus?.trays??stage?.trays??seed?.trays;
  if(!root?.isGroup||root!==seed.stationObject||root!==desk?.root||root.parent!==hall||!under(root,scene)||
     !rig?.isGroup||rig.name!=='seed-instrument'||rig.parent!==root||!method(stage,'update')||
     !mesh(desk.deck,true)||!under(desk.deck,root)||!mesh(floor,true)||floor!==desk.floor||floor.parent!==hall.parent||
     !anchor?.isObject3D||desk.anchor!==anchor||stage.anchor!==anchor||!under(anchor,root)||
     !Object.isFrozen(foot)||desk.footprint!==foot||!samePlan(foot,outline)||
     !Array.isArray(desk.feet)||desk.feet.length!==4||new Set(desk.feet).size!==4||
     !desk.feet.every(n=>mesh(n,true)&&under(n,root)&&!under(n,rig))||!cert||!Object.isFrozen(cert))return null;
  if(seed.apparatus?.root&&seed.apparatus.root!==rig)return null;
  const deck=box(desk.deck);
  if(!samePlan(deck,outline)||!near(deck.maxY,layout.y)||!courtSlab(floor))
    return null;
  rig.updateWorldMatrix(true,false);
  const mat=rig.matrixWorld.elements;
  if(![0,5,10].every(i=>near(mat[i],layout.scale,1e-8))||![1,2,3,4,6,7,8,9,11].every(i=>near(mat[i],0,1e-8))||
     !near(mat[12],layout.x)||!near(mat[13],.84346,4e-6)||!near(mat[14],-22.22))return null;
  const tracked=[],feet=[];
  for(const k of ['a','b']){
   const tray=trays?.[k],shell=tray?.root?.getObjectByName?.('glass-wall-'+k);
   if(!tray?.root?.isGroup||!under(tray.root,rig)||tray.root.name!=='tray-'+k||!mesh(shell)||shell.geometry.type!=='ExtrudeGeometry'||
      !mesh(tray.floor)||!under(tray.floor,tray.root)||!under(tray.cover,tray.root)||!under(tray.seeds,tray.root)||
      !Array.isArray(tray.feet)||tray.feet.length!==4)return null;
   tracked.push(tray.root,shell,tray.floor);
   for(const n of tray.feet){
    if(!mesh(n)||!under(n,tray.root)||n.name!=='optical-foot-'+k||n.geometry.type!=='LatheGeometry')return null;
    const b=box(n);
    if(!near(b.minY,deck.maxY,5e-6)||b.minX<deck.minX||b.maxX>deck.maxX||b.minZ<deck.minZ||b.maxZ>deck.maxZ)return null;
    tracked.push(n);feet.push(n);
   }
  }
  if(new Set(feet).size!==8||trays.a.root===trays.b.root)return null;
  const verify=()=>{
   const now=seed.verify();
   return !!now&&Object.isFrozen(now)&&proofWitness(cert.floor,now.floor,4)&&proofWitness(cert.deck,now.deck,8)&&
    near(cert.scale,layout.scale)&&near(now.scale,layout.scale)&&near(cert.deckY,layout.y)&&near(now.deckY,layout.y);
  };
  if(!verify())return null;
  const guards=[root,rig,anchor,desk.deck,floor,...desk.feet,...tracked].map(snapshot);
  // No face casts on each movement tick. Mount has proved ground/foot
  // contact and kept its exact brand. These static supports cannot move,
  // hide, or be replaced while the route uses that frozen collision hull.
  const live=()=>api.isCertified(seed)===true&&root.parent===hall&&under(hall,scene)&&
    seed.root===root&&seed.stage===stage&&stage.root===rig&&desk.deck.parent&&guards.every(test=>test());
  return {root,rig,desk,floor,anchor,foot,trays,verify,live};
 }
 function checkedLink({doorAPI,scene,cup,dig=cup?.otherStation,day,heat,force,seed,
   seedStation:station,seedMountAPI=g.ScienceSeedMount,enable=false}={}){
  const oldDoor=cup?.door,previous=cup?.scienceRouting,stock=oldDoor?.rects;
  if(enable!==true||!scene?.isScene||!method(doorAPI,'benchRouting')||
     !method(oldDoor,'toWorld')||!method(oldDoor,'classify')||!Array.isArray(stock)||!Object.isFrozen(stock)||
     !['has','others','plan','near','isNear','next','ownsHit'].every(k=>method(previous,k)))return null;
  const registered=previous.others(cup);
  if(!Array.isArray(registered)||registered.length!==4)return null;
  day=day??registered.find(x=>x.stationId==='science-day-shadow');
  heat=heat??registered.find(x=>x.stationId==='science-heat-rail');
  force=force??registered.find(x=>x.stationId==='science-force-meter');
  const legacy=[cup,dig,day,heat,force],all=[...legacy,station],expectedView=oldDoor.toWorld(seat.x,seat.z);
  if(new Set(all).size!==6||all.some(s=>s?.name!=='科学总馆'||s.transactionalTransfer!==true||s.earthTrip)||
     !legacy.slice(1).every(s=>registered.includes(s))||cup.labName!=='倒扣杯'||dig.otherStation!==cup||
     day.stationId!=='science-day-shadow'||dig.stationId!=='science-digestive'||
     heat.stationId!=='science-heat-rail'||force.stationId!=='science-force-meter'||
     station.stationId!==stationId||station.labName!==title||station.door!==oldDoor||station.scienceRouting!=null||
     distance(station.view,expectedView)>tolerance||oldDoor.classify(station.view)!=='inside'||
     !method(station,'benchReach')||!station.benchReach(station.view)||
     !stock.includes(oldDoor.bench)||legacy.some(s=>s.door!==oldDoor||s.scienceRouting!==previous||!previous.has(s)))return null;
  const hall=heat.stationObject?.parent;
  if(hall?.name!=='science pavilion'||!under(hall,scene)||force.stationObject?.parent!==hall)return null;
  const mounted=mounting(seed,seedMountAPI,scene,hall);
  if(!mounted||station.stationObject!==mounted.root||station.anchor!==mounted.anchor||
     stock.some(b=>samePlan(b,mounted.foot)))return null;
  const roots=new Map([[cup,cup.stage?.root??cup.createStage?.()?.root],
    [dig,dig.stationObject],[day,day.stationObject],[heat,heat.stationObject],[force,force.stationObject],[station,mounted.root]]);
  if(new Set(roots.values()).size!==6||all.some(r=>!under(roots.get(r),scene)||!under(r.anchor,roots.get(r)))||
     !under(roots.get(day),roots.get(dig))||legacy.some(r=>!previous.ownsHit(r,roots.get(r))))return null;
  const digFoot=locate(oldDoor,dig.stationObject.getObjectByName('digestive-table-top-solid-bored-worktop')),
    heatFoot=locate(oldDoor,heat.stationObject.getObjectByName('heat-table solid bevelled laminated birch worktop')),
    forceSlab=force.stationObject.getObjectByName('force-meter table solid upper bearing plane'),
    forceRoot=force.stage?.root??force.createStage?.()?.root,
    forceFoot=locate(oldDoor,forceSlab);
  if(!digFoot||!heatFoot||!forceFoot||!under(forceRoot,roots.get(force))||
     new Set([digFoot,heatFoot,forceFoot,oldDoor.bench,mounted.foot]).size!==5)return null;
  const guardForce=[roots.get(force),force.anchor,forceRoot,forceSlab].map(snapshot);
  const reach=(s,p)=>oldDoor.classify(p)==='inside'&&(method(s,'benchReach')?s.benchReach(p):distance(s.view,p)<1.16);
  const stockRoutes=[],edges=[],east=oldDoor.toWorld(seat.x,aisleZ),hub=oldDoor.toWorld(0,aisleZ),exits=new Map([[cup,[hub]]]);
  const oldTargets=legacy.map(r=>previous.next(r,r.view,reach));
  if(oldTargets[0]!==dig||oldTargets[1]!==cup||oldTargets[2]!==dig||oldTargets[3]!==cup||oldTargets[4]!==cup)return null;
  for(const from of legacy){
   const candidates=previous.others(from);
   if(!Array.isArray(candidates)||candidates.length!==4||new Set(candidates).size!==4||
     candidates.some(r=>r===from||!legacy.includes(r)))return null;
   for(const to of candidates){
    const route=previous.plan(from,to,from.view,reach);
    if(!route?.length||!route.every(point)||!samePoint(route.at(-1),to.view))return null;
    stockRoutes.push({from,to,route});
    edges.push({from,to,via:route.slice(0,-1),primary:from===cup&&to===dig||from===dig&&to===cup});
    if(to===cup)exits.set(from,route);
   }
  }
  if(stockRoutes.length!==20||exits.size!==5)return null;
  for(const from of legacy){
   const via=[...exits.get(from),east];
   edges.push({from,to:station,via},{from:station,to:from,via:via.slice().reverse(),primary:from===cup});
  }
  const door=freeze({...oldDoor,rects:freeze([...stock,mounted.foot])}),mounts=[
    {station:cup,root:roots.get(cup),footprint:oldDoor.bench},{station:dig,root:roots.get(dig),footprint:digFoot},
    {station:day,root:roots.get(day),footprint:digFoot,shareOf:dig},{station:heat,root:roots.get(heat),footprint:heatFoot},
    {station:force,root:roots.get(force),footprint:forceFoot},{station,root:mounted.root,footprint:mounted.foot}];
  const changes=all.flatMap(s=>['door','scienceRouting'].map(key=>({s,key,was:Object.getOwnPropertyDescriptor(s,key)})));
  if(changes.some(({s,was})=>was?(!('value' in was)||!was.writable):!Object.isExtensible(s)))return null;
  function write(k,v){
   for(const {s,key,was} of changes)if(key===k)Object.defineProperty(s,key,was?{...was,value:v}:
    {value:v,writable:true,enumerable:true,configurable:true});
  }
  function undo(){
   for(const {s,key,was} of changes)if(was)Object.defineProperty(s,key,was);else delete s[key];
  }
  let committed=false;
  try{
   write('door',door);
   const base=doorAPI.benchRouting({door,mounts,edges,radius}),margin=doorAPI.benchRouting({door,mounts,edges,radius:proofRadius});
   if(!base||!margin||!mounted.live()||!mounted.verify()||
     stockRoutes.some(({from,to,route})=>!sameEdge(route,base.plan(from,to,from.view,reach))||
      !sameEdge(route,margin.plan(from,to,from.view,reach)))||
     edges.slice(20).some(({from,to})=>{
      const path=base.plan(from,to,from.view,reach);
      return !path?.length||!sameEdge(path,margin.plan(from,to,from.view,reach));
     }))return null;
   const live=s=>{
    const r=roots.get(s);
    if(s?.door!==door||!under(r,scene)||!under(s.anchor,r)||!shown(r))return false;
    if(s===day&&!under(r,roots.get(dig)))return false;
    if(s===heat&&r.parent!==hall)return false;
    if(s===force&&(r.parent!==hall||!guardForce.every(check=>check())||force.createStage?.()?.root!==forceRoot))return false;
    return s!==station||mounted.live();
   };
   const gate=(r,allow=()=>true)=>(s,p)=>live(s)&&allow(s)&&typeof r==='function'&&r(s,p);
   const roster=freeze({
    has:s=>live(s)&&base.has(s),
    connected:(a,b)=>live(a)&&live(b)&&base.connected(a,b),
    others:s=>live(s)?base.others(s).filter(live):[],
    isNear:(a,b,p,r)=>live(a)&&live(b)&&base.isNear(a,b,p,gate(r)),
    near:(s,p,r)=>live(s)&&s!==force&&s!==station?base.near(s,p,gate(r,d=>d!==station&&d!==force&&d!==heat)):null,
    next:(s,p,r)=>live(s)?s===station?
      (base.plan(s,cup,p,gate(r))?.length?cup:null):
      base.next(s,p,gate(r,d=>d!==station&&d!==force&&((s===heat||s===force)||d!==heat))):null,
    plan:(a,b,p,r)=>live(a)&&live(b)?base.plan(a,b,p,gate(r)):null,
    ownsHit:(s,o)=>live(s)&&base.ownsHit(s,o)
   });
   if(!roster.has(station)||!roster.ownsHit(station,mounted.trays.a.floor)||!roster.ownsHit(station,mounted.trays.b.floor)||
     roster.next(station,station.view,reach)!==cup||
     legacy.some((r,i)=>roster.next(r,r.view,reach)!==oldTargets[i]))return null;
   write('scienceRouting',roster);
   function restore(){
    if(station.controls?.element?.hidden===false||!all.every(s=>s.door===door&&s.scienceRouting===roster&&!s.earthTrip))return false;
    undo();return true;
   }
   committed=true;return freeze({station,door,roster,previous,restore});
  }finally{if(!committed)undo();}
 }
 function link(args){try{return checkedLink(args);}catch(_){return null;}}
 return freeze({link,stationId,title,seat,seatRadius,layout});
});

