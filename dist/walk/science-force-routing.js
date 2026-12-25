/* Fifth, opt-in station on the exact four-bench Science Hall circuit.
 * Reuses its physical solver; no actors, DOM, publication, or motion owner. */
(function(g,make){
 'use strict';
 const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceRouting=api;
})(globalThis,function(g){
 'use strict';
 const freeze=Object.freeze,seat=freeze({x:-5.05,z:1.38}),seatRadius=.12,aisleZ=2.55,radius=.38;
 const expected=freeze({minX:-5.55,maxX:-4.55,minZ:-22.95,maxZ:-22.25});
 const keys=['minX','maxX','minZ','maxZ'],insideTone=2e-6;
 const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const samePoint=(a,b)=>point(a)&&point(b)&&a.x===b.x&&a.z===b.z;
 const sameRoute=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((p,i)=>samePoint(p,b[i]));
 const distance=(a,b)=>point(a)&&point(b)?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
 const near=(a,b,e=insideTone)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=e;
 const sameOutline=(a,b)=>!!a&&!!b&&keys.every(k=>near(a[k],b[k]));
 const solid=n=>n?.isMesh&&!n.isInstancedMesh&&shown(n)&&[].concat(n.material||[]).some(m=>!!m&&m.visible!==false&&!m.transparent);
 function under(node,owner){
  if(!owner)return false;
  for(let x=node;x;x=x.parent)if(x===owner)return true;
  return false;
 }
 function shown(n){
  for(let p=n;p;p=p.parent)if(p.visible===false)return false;
  return true;
 }
 function footprint(top){
  const p=top?.geometry?.getAttribute?.('position');
  if(!solid(top)||!p?.count)return null;
  top.updateWorldMatrix(true,false);
  const m=top.matrixWorld.elements,out={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
   const x=m[0]*a+m[4]*b+m[8]*c+m[12],z=m[2]*a+m[6]*b+m[10]*c+m[14];
   out.minX=Math.min(out.minX,x);out.maxX=Math.max(out.maxX,x);
   out.minZ=Math.min(out.minZ,z);out.maxZ=Math.max(out.maxZ,z);
  }
  return out.minX<out.maxX&&out.minZ<out.maxZ?out:null;
 }
 function physicalFootprint(door,top){
  const out=footprint(top);
  const candidates=door.rects.filter(b=>Object.isFrozen(b)&&sameOutline(b,out));
  return candidates.length===1?candidates[0]:null;
 }
 function contact(a,b,key){
  if(!a||!b||a.feet!==4||b.feet!==4||a.samples!==b.samples||!Number.isInteger(a.samples)||
    ![a.maxGapM,b.maxGapM].every(x=>Number.isFinite(x)&&x>=0&&x<=5e-6))return false;
  if(key==='floor')return a.samples>=16;
  return a.samples>=32&&[a,b].every(v=>v.exactRidgeRays===v.samples&&v.interiorRays>=v.samples&&
    Number.isInteger(v.sourceMeshes)&&v.sourceMeshes>=1&&v.sourceMeshes<=4&&
    Number.isFinite(v.maxTriangleProbeLiftM)&&v.maxTriangleProbeLiftM>0&&v.maxTriangleProbeLiftM<=1e-5);
 }
 function mounted({force:f,forceMountAPI:api,scene,hall}){
  if(typeof api?.isCertified!=='function'||api.isCertified(f)!==true)return false;
  const r=f.root,desk=f.desk,rig=f.stage?.root,anchor=f.anchor,box=f.physicalFootprint,cert=f.certificate;
  if(!r?.isGroup||r!==f.stationObject||r!==desk?.root||r.parent!==hall||!under(r,scene)||!shown(r)||
    !solid(desk.deck)||!under(desk.deck,r)||!solid(f.floor)||desk.floor!==f.floor||f.floor.parent!==hall.parent||
    !Array.isArray(desk.feet)||desk.feet.length!==4||new Set(desk.feet).size!==4||desk.feet.some(x=>!solid(x)||!under(x,r))||
    !rig?.isGroup||rig.name!=='apparatus'||rig.parent!==r||f.apparatus?.root!==rig||desk.apparatus?.root!==rig||
    desk.anchor!==anchor||f.stage.anchor!==anchor||!under(anchor,r)||under(anchor,rig)||
    !['zero','hook','tray','payload','needle','scale'].every(k=>under(f.anchors?.[k],rig))||
    typeof f.stage?.update!=='function'||!Object.isFrozen(box)||desk.footprint!==box||
    !sameOutline(box,expected)||!sameOutline(footprint(desk.deck),box)||!cert||!Object.isFrozen(cert)||
    typeof f.verify!=='function')return false;
  const live=f.verify();
  return !!live&&Object.isFrozen(live)&&contact(cert.floor,live.floor,'floor')&&contact(cert.deck,live.deck,'deck')&&
   near(live.deckY,.84)&&near(live.donorMinY,.84,5e-6)&&near(live.scale,.02)&&
   ['deckY','donorMinY','donorMaxY','rawSoleY','modelOriginX','modelOriginY','modelOriginZ','scale'].every(k=>near(cert[k],live[k]));
 }
 function checkedLink({doorAPI,scene,cup,dig=cup?.otherStation,day,heat,force,forceStation:station,
  forceMountAPI=g.ScienceForceMeterMount,enable=false}={}){
  const legacy=[cup,dig,day,heat],all=[...legacy,station],oldDoor=cup?.door,previous=cup?.scienceRouting;
  const stockHull=oldDoor?.rects;
  if(enable!==true||!scene?.isScene||typeof doorAPI?.benchRouting!=='function'||typeof oldDoor?.toWorld!=='function'||
     typeof oldDoor?.classify!=='function'||!Array.isArray(stockHull)||!Object.isFrozen(stockHull)||
     !['has','plan','others','near','next','ownsHit'].every(k=>typeof previous?.[k]==='function')||
     new Set(all).size!==5||all.some(s=>s?.name!=='科学总馆'||s.transactionalTransfer!==true||s.earthTrip)||
     cup.labName!=='倒扣杯'||cup.otherStation!==dig||dig.otherStation!==cup||
     dig.stationId!=='science-digestive'||day.stationId!=='science-day-shadow'||heat.stationId!=='science-heat-rail'||
     station.stationId!=='science-force-meter'||station.door!==oldDoor||station.scienceRouting!=null||
     station.stationObject!==force?.stationObject||station.anchor!==force?.anchor||
     typeof station.benchReach!=='function'||distance(station.view,oldDoor.toWorld(seat.x,seat.z))>insideTone||
     oldDoor.classify(station.view)!=='inside'||!station.benchReach(station.view)||
     !stockHull.includes(oldDoor.bench)||legacy.some(r=>r.door!==oldDoor||r.scienceRouting!==previous||!previous.has(r)))return null;
  const hall=heat.stationObject?.parent;
  if(hall?.name!=='science pavilion'||!under(hall,scene)||
     !mounted({force,forceMountAPI,scene,hall})||stockHull.some(b=>sameOutline(b,force.physicalFootprint)))return null;
  const roots=new Map([[cup,cup.stage?.root??cup.createStage?.()?.root],[dig,dig.stationObject],[day,day.stationObject],
   [heat,heat.stationObject],[station,force.stationObject]]);
  if(new Set(roots.values()).size!==5||all.some(r=>!under(roots.get(r),scene)||!under(r.anchor,roots.get(r)))||
    !under(day.stationObject,dig.stationObject)||!under(heat.stationObject,hall)||
    legacy.some(r=>!previous.ownsHit(r,roots.get(r))))return null;
  const digFoot=physicalFootprint(oldDoor,dig.stationObject.getObjectByName('digestive-table-top-solid-bored-worktop'));
  const heatFoot=physicalFootprint(oldDoor,heat.stationObject.getObjectByName('heat-table solid bevelled laminated birch worktop'));
  if(!digFoot||!heatFoot||new Set([oldDoor.bench,digFoot,heatFoot,force.physicalFootprint]).size!==4)return null;
  const reach=(r,p)=>oldDoor.classify(p)==='inside'&&(r.benchReach?r.benchReach(p):distance(r.view,p)<1.16);
  const edges=[],stock=[],viaCup=new Map();
  for(const from of legacy){
   const others=previous.others(from);
   if(others.length!==3||new Set(others).size!==3||others.some(to=>to===from||!legacy.includes(to)))return null;
   for(const to of others){
    const route=previous.plan(from,to,from.view,reach);
    if(!route?.length||!samePoint(route.at(-1),to.view)||!route.every(point))return null;
    stock.push({from,to,route});edges.push({from,to,via:route.slice(0,-1),
     primary:(from===cup&&to===dig)||(from===dig&&to===cup)});
    if(to===cup)viaCup.set(from,route);
   }
  }
  const defaults=legacy.map(s=>previous.next(s,s.view,reach));
  if(defaults[0]!==dig||defaults[1]!==cup||defaults[2]!==dig||defaults[3]!==cup)return null;
  viaCup.set(cup,[oldDoor.toWorld(0,aisleZ)]);
  const west=oldDoor.toWorld(seat.x,aisleZ);
  for(const old of legacy){
   // Previously proven physical paths lead to the center aisle, then the
   // already measured straight western corridor. Only explicit edges.
   const via=[...viaCup.get(old),west];
   edges.push({from:old,to:station,via},{from:station,to:old,via:via.slice().reverse()});
  }
  const door=freeze({...oldDoor,rects:freeze([...stockHull,force.physicalFootprint])});
  const mounts=[
   {station:cup,root:roots.get(cup),footprint:oldDoor.bench},
   {station:dig,root:roots.get(dig),footprint:digFoot},
   {station:day,root:roots.get(day),footprint:digFoot,shareOf:dig},
   {station:heat,root:roots.get(heat),footprint:heatFoot},
   {station,root:roots.get(station),footprint:force.physicalFootprint}
  ];
  const viewObjects=[force.root,force.desk.deck,force.stage.root,force.anchor];
  const snapshot=viewObjects.map(o=>{o.updateWorldMatrix(true,false);return Array.from(o.matrixWorld.elements);});
  const unmoved=()=>viewObjects.every((o,i)=>{
   o.updateWorldMatrix(true,false);
   return snapshot[i].every((v,j)=>near(v,o.matrixWorld.elements[j],1e-7));
  });
  const slots=all.flatMap(r=>['door','scienceRouting'].map(key=>({r,key,before:Object.getOwnPropertyDescriptor(r,key)})));
  if(slots.some(({r,before})=>before?(!('value' in before)||!before.writable):!Object.isExtensible(r)))return null;
  function assign(target,value){
   for(const {r,key,before} of slots)if(key===target)Object.defineProperty(r,key,before?{...before,value}:
    {value,writable:true,enumerable:true,configurable:true});
  }
  function undo(){
   for(const {r,key,before} of slots)if(before)Object.defineProperty(r,key,before);else delete r[key];
  }
  let committed=false;
  try{
   assign('door',door);
   const base=doorAPI.benchRouting({door,mounts,edges,radius});
   if(!base||stock.some(({from,to,route})=>!sameRoute(base.plan(from,to,from.view,reach),route))||
     edges.slice(stock.length).some(({from,to})=>!base.plan(from,to,from.view,reach)?.length)||
     !mounted({force,forceMountAPI,scene,hall}))return null;
   const live=s=>{
    const r=roots.get(s);
    if(s?.door!==door||!under(r,scene)||!under(s.anchor,r))return false;
    if(s===day&&!under(r,roots.get(dig)))return false;
    if(s===heat&&r.parent!==hall)return false;
    return s!==station||(forceMountAPI.isCertified(force)===true&&r.parent===hall&&force.stage.root.parent===r&&
     shown(r)&&shown(force.stage.root)&&under(force.desk.deck,r)&&unmoved());
   };
   const gate=(r,allow=()=>true)=>(s,p)=>live(s)&&allow(s)&&typeof r==='function'&&r(s,p);
   const roster=freeze({
    has:s=>live(s)&&base.has(s),
    connected:(a,b)=>live(a)&&live(b)&&base.connected(a,b),
    others:s=>live(s)?base.others(s).filter(live):[],
    isNear:(a,b,p,r)=>live(a)&&live(b)&&base.isNear(a,b,p,gate(r)),
    near:(s,p,r)=>live(s)&&s!==station?base.near(s,p,gate(r,d=>d!==station&&d!==heat)):null,
    // Requestable, visible return from the active force seat. It is
    // still an ordinary explicit action, never a nearest-seat promotion.
    next:(s,p,r)=>live(s)?base.next(s,p,gate(r,d=>d!==station&&((s===heat||s===station)||d!==heat))):null,
    plan:(a,b,p,r)=>live(a)&&live(b)?base.plan(a,b,p,gate(r)):null,
    ownsHit:(s,o)=>live(s)&&base.ownsHit(s,o)
   });
   if(!roster.has(station)||!roster.ownsHit(station,force.anchors.hook)||
     !legacy.includes(roster.next(station,station.view,reach))||
     legacy.some((s,i)=>roster.next(s,s.view,reach)!==defaults[i]))return null;
   assign('scienceRouting',roster);
   function restore(){
    if(!all.every(s=>s.door===door&&s.scienceRouting===roster&&!s.earthTrip))return false;
    undo();return true;
   }
   committed=true;
   return freeze({station,door,roster,previous,restore});
  }finally{if(!committed)undo();}
 }
 function link(args){try{return checkedLink(args);}catch(_){return null;}}
 return freeze({link,seat,seatRadius});
});
