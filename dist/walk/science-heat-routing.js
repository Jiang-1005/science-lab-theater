/* Transactional fourth-seat registration. No renderer, mount, or input owner. */
(function(g,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHeatRouting=api;
})(globalThis,function(){
 'use strict';
 const freeze=Object.freeze,seat=freeze({x:3.60,z:-.05}),aisleZ=2.55,radius=.38;
 const xy=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const distance=(a,b)=>xy(a)&&xy(b)?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
 const samePoint=(a,b)=>distance(a,b)<1e-8;
 const rect=q=>q&&[q.minX,q.maxX,q.minZ,q.maxZ].every(Number.isFinite)&&q.minX<q.maxX&&q.minZ<q.maxZ;
 function under(node,owner){
  if(!owner)return false;
  for(let n=node;n;n=n.parent)if(n===owner)return true;
  return false;
 }
 function matchesDesk(mesh,box){
  const pos=mesh?.geometry?.getAttribute?.('position');
  if(!mesh?.isMesh||mesh.isInstancedMesh||!pos?.count)return false;
  mesh.updateWorldMatrix(true,false);
  const m=mesh.matrixWorld.elements;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),
    u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[2]*x+m[6]*y+m[10]*z+m[14];
   minX=Math.min(minX,u);maxX=Math.max(maxX,u);minZ=Math.min(minZ,v);maxZ=Math.max(maxZ,v);
  }
  return [minX,maxX,minZ,maxZ].every((n,i)=>Math.abs(n-box[['minX','maxX','minZ','maxZ'][i]])<=2e-6);
 }
 function supports(a,b,feet){
  return a?.feet===feet&&b?.feet===feet&&Number.isInteger(a.samples)&&a.samples===b.samples&&a.samples>=4*feet&&
   [a.maxGapM,b.maxGapM].every(v=>Number.isFinite(v)&&v>=0&&v<=5e-6);
 }
 function mounted(heat,scene){
  const root=heat?.stationObject,stand=heat?.desk,rig=heat?.stage?.root,foot=heat?.physicalFootprint,c=heat?.certificate;
  if(!scene?.isScene||!root?.isGroup||root!==heat.root||root.parent?.name!=='science pavilion'||!under(root,scene)||
     !rect(foot)||!Object.isFrozen(foot)||stand?.footprint!==foot||stand.root!==root||stand.floor!==heat.floor||
     !under(heat.floor,scene)||!under(stand.deck,root)||!matchesDesk(stand.deck,foot)||rig!==heat.apparatus?.root||rig?.parent!==root||
     heat.stage.anchor!==heat.anchor||!under(heat.anchor,rig)||
     !c||!Object.isFrozen(c)||typeof heat.verify!=='function')return false;
  const live=heat.verify();
  return supports(c.floor,live?.floor,4)&&supports(c.deck,live?.deck,8)&&
   ['deckY','donorMinY','modelOriginX','modelOriginY','modelOriginZ','scale'].every(k=>
    Number.isFinite(c[k])&&Number.isFinite(live[k])&&Math.abs(c[k]-live[k])<=2e-6);
 }
 function checkedLink({doorAPI,scene,cup,dig,day,digFootprint,heat,heatStation,enable=false}={}){
  const station=heatStation,legacy=[cup,dig,day],all=[...legacy,station],oldDoor=cup?.door,previous=cup?.scienceRouting;
  if(enable!==true||typeof doorAPI?.benchRouting!=='function'||typeof oldDoor?.toWorld!=='function'||
     typeof oldDoor?.classify!=='function'||!Array.isArray(oldDoor.rects)||!Object.isFrozen(oldDoor.rects)||
     !['has','plan','next','others','ownsHit'].every(k=>typeof previous?.[k]==='function')||
     new Set(all).size!==4||all.some(s=>s?.name!=='科学总馆'||s.transactionalTransfer!==true||s.earthTrip)||
     cup.labName!=='倒扣杯'||cup.otherStation!==dig||dig.otherStation!==cup||
     dig.stationId!=='science-digestive'||day.stationId!=='science-day-shadow'||station.stationId!=='science-heat-rail'||
     legacy.some(s=>s.door!==oldDoor||s.scienceRouting!==previous||!previous.has(s))||
     !oldDoor.rects.includes(oldDoor.bench)||!oldDoor.rects.includes(digFootprint)||digFootprint===oldDoor.bench||
     station.stationObject!==heat?.stationObject||station.anchor!==heat?.anchor||
     !samePoint(station.view,oldDoor.toWorld(seat.x,seat.z))||oldDoor.classify(station.view)!=='inside')return null;
  try{if(!mounted(heat,scene)||oldDoor.rects.includes(heat.physicalFootprint))return null;}catch(_){return null;}
  const cupStage=cup.stage||cup.createStage?.(),roots=new Map([
   [cup,cupStage?.root],[dig,dig.stationObject],[day,day.stationObject],[station,heat.stationObject]
  ]);
  if(new Set(roots.values()).size!==4||all.some(s=>!under(roots.get(s),scene)||!under(s.anchor,roots.get(s)))||
     !under(roots.get(day),roots.get(dig))||legacy.some(s=>!previous.ownsHit(s,roots.get(s))))return null;

  const reach=(s,p)=>oldDoor.classify(p)==='inside'&&(typeof s.benchReach==='function'?s.benchReach(p):distance(p,s.view)<1.16);
  // Reuse every registered legacy via exactly; endpoints are live getters,
  // not a duplicated narrow/desktop seat. Do not add new automatic edges.
  const edges=[],exit=new Map();
  for(const from of legacy){
   const others=previous.others(from);
   if(others.length!==2||others.some(s=>!legacy.includes(s)||s===from))return null;
   for(const to of others){
    const route=previous.plan(from,to,from.view,reach);
    if(!route?.length||!samePoint(route.at(-1),to.view))return null;
    const via=route.slice(0,-1);
    edges.push({from,to,via,primary:(from===cup&&to===dig)||(from===dig&&to===cup)});
    if(to===cup)exit.set(from,via);
   }
  }
  exit.set(cup,[oldDoor.toWorld(0,aisleZ)]);
  const aisle=oldDoor.toWorld(seat.x,aisleZ);
  const defaults=legacy.map(s=>previous.next(s,s.view,reach));
  if(defaults[0]!==dig||defaults[1]!==cup||defaults[2]!==dig)return null;
  for(const from of legacy){
   const via=[...exit.get(from),aisle];
   edges.push({from,to:station,via},{from:station,to:from,via:via.slice().reverse()});
  }
  const door=freeze({...oldDoor,rects:freeze([...oldDoor.rects,heat.physicalFootprint])});
  const mounts=[
   {station:cup,root:roots.get(cup),footprint:oldDoor.bench},
   {station:dig,root:roots.get(dig),footprint:digFootprint},
   {station:day,root:roots.get(day),footprint:digFootprint,shareOf:dig},
   {station,root:roots.get(station),footprint:heat.physicalFootprint}
  ];
  const slots=all.flatMap(s=>['door','scienceRouting'].map(k=>({s,k,before:Object.getOwnPropertyDescriptor(s,k)})));
  if(slots.some(({s,before})=>before?(!('value' in before)||!before.writable):!Object.isExtensible(s)))return null;
  function assign(k,value){
   for(const s of slots)if(s.k===k)Object.defineProperty(s.s,k,s.before?{...s.before,value}:
    {value,writable:true,enumerable:true,configurable:true});
  }
  function undo(){
   for(const {s,k,before} of slots)if(before)Object.defineProperty(s,k,before);else delete s[k];
  }
  let committed=false;
  try{
   assign('door',door);
   const base=doorAPI.benchRouting({door,mounts,edges,radius});
   if(!base||!edges.every(({from,to})=>base.plan(from,to,from.view,reach)?.length)||!mounted(heat,scene))return null;
   const hall=heat.stationObject.parent;
   const live=s=>s?.door===door&&under(roots.get(s),scene)&&under(s.anchor,roots.get(s))&&
    (s!==station||(heat.stationObject.parent===hall&&heat.stage.root.parent===heat.stationObject));
   const only=(r,manual)=>(s,p)=>live(s)&&(manual||s!==station)&&typeof r==='function'&&r(s,p);
   const roster=freeze({
    has:s=>live(s)&&base.has(s),
    connected:(a,b)=>live(a)&&live(b)&&base.connected(a,b),
    others:s=>live(s)?base.others(s).filter(live):[],
    isNear:(a,b,p,r)=>live(a)&&live(b)&&base.isNear(a,b,p,only(r,true)),
    // Heat is discoverable by real hardware/explicit intent, never by the
    // old automatic nearest-station check or an old bench's generic E.
    near:(s,p,r)=>live(s)?base.near(s,p,only(r,false)):null,
    next:(s,p,r)=>live(s)?base.next(s,p,only(r,s===station)):null,
    plan:(a,b,p,r)=>live(a)&&live(b)?base.plan(a,b,p,only(r,true)):null,
    ownsHit:(s,o)=>live(s)&&base.ownsHit(s,o)
   });
   if(legacy.some((s,i)=>roster.next(s,s.view,reach)!==defaults[i]))return null;
   assign('scienceRouting',roster);
   function restore(){
    if(!all.every(s=>s.door===door&&s.scienceRouting===roster&&!s.earthTrip))return false;
    undo();return true;
   }
   committed=true;
   return freeze({station,door,roster,previous,restore});
  }catch(_){return null;}
  finally{if(!committed)undo();}
 }
 function link(args){try{return checkedLink(args);}catch(_){return null;}}
 return freeze({link,seat});
});
