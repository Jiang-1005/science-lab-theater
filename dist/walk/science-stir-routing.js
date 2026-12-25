/* Optional seventh Science Gallery bench. Physical member/transfer only:
 * no duplicate catalog entry, automatic arrival, room, input, draw or UI. */
(function(g,make){'use strict';const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirRouting=api;
})(globalThis,function(g){'use strict';
 const F=Object.freeze,stationId='science-stir-dissolve',title='搅拌与溶解快慢',id='stir-dissolve',
  seat=F({x:-3.83,z:-2.65}),layout=F({x:-4.95,z:-2.65,y:.84,scale:.05,width:1,depth:.70,yaw:Math.PI/2,seat}),
  official=F({minX:-5.30,maxX:-4.60,minZ:-26.15,maxZ:-25.15}),radius=.38,proofRadius=.56,seatRadius=.12,eps=2e-6;
 const gradeLabel='3–4年级（原剧场建议）',gradePrecision='catalogue-band',
  lesson=F({id,title,stationId,href:'/primary/stir-dissolve-lab.html',subject:'science',stage:'primary',kind:'experiment',
   grades:F([3,4]),gradeLabel,gradePrecision,role:'button',label:title,
   nativeLabel:'前往馆内'+title,nativeAriaLabel:'前往馆内'+title,
   standaloneLabel:'打开独立教具',standaloneAriaLabel:'打开独立教具：'+title});
 const fields=['minX','maxX','minZ','maxZ'],point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),
  distance=(a,b)=>point(a)&&point(b)?Math.hypot(a.x-b.x,a.z-b.z):Infinity,
  approx=(a,b,tol=eps)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol,
  samePos=(a,b)=>point(a)&&point(b)&&Object.is(a.x,b.x)&&Object.is(a.z,b.z),
  samePath=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((p,i)=>samePos(p,b[i])),
  sameBounds=(a,b)=>!!a&&!!b&&fields.every(k=>approx(a[k],b[k])),
  fn=(o,k)=>typeof o?.[k]==='function';
 const gradeBand=p=>p?.grades?.length===2&&p.grades[0]===3&&p.grades[1]===4&&
  p.gradeLabel===gradeLabel&&p.gradePrecision===gradePrecision;
 function matchesCatalog(item){
  return item?.id===id&&item.title===title&&item.href===lesson.href&&item.isIndependent===true&&
   item.kind===lesson.kind&&item.subject===lesson.subject&&item.stage===lesson.stage&&gradeBand(item)&&
   Array.isArray(item.placements)&&item.placements.some(p=>p.subject===lesson.subject&&p.stage===lesson.stage&&gradeBand(p));
 }
 function under(o,r){if(r)for(let p=o;p;p=p.parent)if(p===r)return true;return false;}
 function shown(o){if(!o)return false;for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;}
 function mesh(o,opaque=false){
  return !!o?.isMesh&&!o.isInstancedMesh&&shown(o)&&o.geometry?.getAttribute?.('position')?.count>0&&
   [].concat(o.material||[]).some(m=>m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0&&
    (!opaque||!m.transparent&&m.depthWrite!==false&&(m.opacity??1)>=.999));
 }
 function box(o){
  const a=o?.geometry?.getAttribute?.('position');if(!a?.count)return null;
  o.updateWorldMatrix(true,false);
  const m=o.matrixWorld.elements,b={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i),
    u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[2]*x+m[6]*y+m[10]*z+m[14];
   b.minX=Math.min(b.minX,u);b.maxX=Math.max(b.maxX,u);b.minY=Math.min(b.minY,v);b.maxY=Math.max(b.maxY,v);
   b.minZ=Math.min(b.minZ,w);b.maxZ=Math.max(b.maxZ,w);
  }
  return b;
 }
 function locate(door,board){
  const outline=mesh(board,true)?box(board):null,hits=door.rects.filter(r=>Object.isFrozen(r)&&sameBounds(r,outline));
  return hits.length===1?hits[0]:null;
 }
 function lease(n){
  n.updateWorldMatrix(true,false);
  const p=n.parent,geo=n.geometry,mat=n.material,data=geo?.getAttribute?.('position'),index=geo?.index,
    version=data?.version,indexVersion=index?.version,m=Array.from(n.matrixWorld.elements);
  return ()=>{
   if(n.parent!==p||!shown(n)||n.geometry!==geo||n.material!==mat||geo?.getAttribute?.('position')!==data||
      geo?.index!==index||data?.version!==version||index?.version!==indexVersion)return false;
   if(geo&&!mesh(n))return false;
   n.updateWorldMatrix(true,false);
   return n.matrixWorld.elements.every((v,i)=>approx(v,m[i],1e-8));
  };
 }
 const signs=[['front',1],['rear',-1]];
 function trueFaces(p){
  return ['a','b'].every(id=>signs.every(([side,sign])=>{
   const f=p?.faces?.[id]?.[side];return f?.side===side&&Number.isInteger(f.face)&&f.face>=0&&
    f.normal?.length===3&&f.normal.every(Number.isFinite)&&sign*f.normal[0]>.96&&f.point?.length===3&&f.point.every(Number.isFinite);
  }));
 }
 function supports(a,b,n){
  return !!a&&!!b&&[a,b].every(d=>d.feet===n&&d.samples===4*n&&Number.isFinite(d.maxGapM)&&d.maxGapM>=0&&d.maxGapM<=5e-6);
 }
 function physical(m,api,scene,hall){
  if(!fn(api,'isCertified')||api.isCertified(m)!==true||!fn(m,'verify')||
     !samePos(api.layout?.seat,seat)||!approx(api.layout?.scale,layout.scale))return null;
  const {root,desk,stage,floor,anchor,physicalFootprint:bounds,apparatus,certificate:c,supports:marks}=m,
   rig=stage?.root,stations=stage?.stations;
  if(!root?.isGroup||root.name!=='stir-dissolve table | open school workbench'||root!==m.stationObject||root!==desk?.root||
     root.parent!==hall||!under(root,scene)||!rig?.isGroup||rig.name!=='stir-dissolve-rig'||rig.parent!==root||
     apparatus?.root!==rig||stations!==apparatus.stations||!fn(stage,'update')||
     !mesh(floor,true)||floor!==desk.floor||floor.parent!==hall.parent||
     !mesh(desk.deck,true)||!under(desk.deck,root)||!anchor?.isObject3D||desk.anchor!==anchor||stage.anchor!==anchor||
     anchor.parent!==root||!Object.isFrozen(bounds)||desk.footprint!==bounds||!sameBounds(bounds,official)||
     !Object.isFrozen(c)||!approx(c.scale,layout.scale)||!approx(c.deckY,layout.y)||!approx(c.donorMinY,layout.y)||
     !trueFaces(c)||!Array.isArray(desk.feet)||!Array.isArray(apparatus.feet))return null;
  const board=box(desk.deck);
  if(!board||!sameBounds(board,official)||!approx(board.maxY,layout.y))return null;
  rig.updateWorldMatrix(true,false);
  const f=rig.matrixWorld.elements,s=layout.scale,target=[0,0,-s,0,0,s,0,0,s,0,0,0,-4.94355556,.85265,-25.65,1];
  if(!f.every((x,i)=>approx(x,target[i])))return null;
  function contact(key,actual,n,tag,parent,support){
   const q=marks?.[key];
   if(!Array.isArray(actual)||actual.length!==n||!Array.isArray(q)||q.length!==n||
      !q.every(v=>v.support===support&&v.points?.length===4))return null;
   const feet=q.map(v=>v.foot);
   return new Set(feet).size===n&&feet.every(p=>actual.includes(p)&&p.name.includes(tag)&&mesh(p,true)&&under(p,parent))?feet:null;
  }
  const naked=contact('deck',apparatus.feet,6,'stir-dissolve-rubber-foot',rig,desk.deck),
    lower=contact('floor',desk.feet,4,'actual rubber sole',root,floor);
  if(!naked||!lower)return null;
  const visible=[];
  for(const k of ['a','b']){
   const o=stations?.[k],g=o?.root;
   if(!g?.isGroup||g.parent!==rig||o.id!==k||g.name!=='stir-dissolve-station-'+k||
      !mesh(o.beaker)||o.beaker.parent!==g||o.beaker.geometry.type!=='LatheGeometry'||o.beaker.userData.openTop!==true||
      !mesh(o.frontReadout,true)||!mesh(o.rearReadout,true)||!under(o.frontReadout,g)||!under(o.rearReadout,g)||
      o.frontReadout.geometry!==o.rearReadout.geometry||o.frontReadout.material!==o.rearReadout.material)return null;
   visible.push(g,o.beaker,o.frontReadout,o.rearReadout);
  }
  const now=m.verify();
  if(!now||!Object.isFrozen(now)||!supports(c.floor,now.floor,4)||!supports(c.deck,now.deck,6)||!trueFaces(now)||
     !approx(now.scale,c.scale)||!approx(now.deckY,c.deckY)||!approx(now.donorMinY,c.donorMinY))return null;
  // Physics contacts were checked once before advertising the table.
  // Membership does not recompute triangles or touch the clock each frame.
  const guard=[root,desk.deck,rig,anchor,floor,...lower,...naked,...visible].map(lease);
  const live=()=>api.isCertified(m)===true&&m.root===root&&m.stage===stage&&stage.root===rig&&root.parent===hall&&
    under(hall,scene)&&guard.every(check=>check());
  return {root,rig,anchor,bounds,stations,live};
 }
 function checked({doorAPI,scene,cup,dig=cup?.otherStation,day,heat,force,seed,stir,stirStation:station,
   stirMountAPI=g.ScienceStirDissolveMount,catalogItem=g.SciencePlazaCatalog?.items?.find(i=>i.id===id),enable=false}={}){
  const oldDoor=cup?.door,previous=cup?.scienceRouting,stock=oldDoor?.rects;
  if(enable!==true||!matchesCatalog(catalogItem)||!scene?.isScene||!fn(doorAPI,'benchRouting')||
     !fn(oldDoor,'toWorld')||!fn(oldDoor,'classify')||!Array.isArray(stock)||!Object.isFrozen(stock)||
     !['has','others','plan','near','isNear','next','ownsHit'].every(k=>fn(previous,k)))return null;
  const members=previous.others(cup);
  if(!Array.isArray(members)||members.length!==5)return null;
  day=day??members.find(x=>x.stationId==='science-day-shadow');
  heat=heat??members.find(x=>x.stationId==='science-heat-rail');
  force=force??members.find(x=>x.stationId==='science-force-meter');
  seed=seed??members.find(x=>x.stationId==='science-seed-record');
  const old=[cup,dig,day,heat,force,seed],all=[...old,station],at=oldDoor.toWorld(seat.x,seat.z);
  if(new Set(all).size!==7||all.some(s=>s?.name!=='科学总馆'||s.transactionalTransfer!==true||s.earthTrip)||
     !old.slice(1).every(x=>members.includes(x))||cup.labName!=='倒扣杯'||dig.otherStation!==cup||dig.stationId!=='science-digestive'||
     day.stationId!=='science-day-shadow'||heat.stationId!=='science-heat-rail'||force.stationId!=='science-force-meter'||
     seed.stationId!=='science-seed-record'||station.stationId!==stationId||station.labName!==title||
     station.door!==oldDoor||station.scienceRouting!=null||!samePos(station.view,at)||oldDoor.classify(at)!=='inside'||
     !fn(station,'benchReach')||!station.benchReach(at)||!stock.includes(oldDoor.bench)||
     old.some(s=>s.door!==oldDoor||s.scienceRouting!==previous||!previous.has(s)))return null;
  const hall=heat.stationObject?.parent;
  if(hall?.name!=='science pavilion'||!under(hall,scene)||force.stationObject?.parent!==hall||seed.stationObject?.parent!==hall)return null;
  const mounted=physical(stir,stirMountAPI,scene,hall);
  if(!mounted||station.stationObject!==mounted.root||station.anchor!==mounted.anchor||
     stock.some(r=>sameBounds(r,mounted.bounds)))return null;
  const seedStage=seed.createStage?.(),forceStage=force.createStage?.();
  const r=[cup.stage?.root??cup.createStage?.()?.root,dig.stationObject,day.stationObject,
    heat.stationObject,force.stationObject,seed.stationObject,mounted.root];
  if(new Set(r).size!==7||r.some((v,i)=>!under(v,scene)||!under(all[i].anchor,v))||
     !under(r[2],r[1])||old.some((s,i)=>!previous.ownsHit(s,r[i]))||
     !seedStage?.root||!forceStage?.root||!under(seedStage.root,r[5])||!under(forceStage.root,r[4]))return null;
  const digFoot=locate(oldDoor,r[1].getObjectByName('digestive-table-top-solid-bored-worktop')),
    heatFoot=locate(oldDoor,r[3].getObjectByName('heat-table solid bevelled laminated birch worktop')),
    forceDeck=r[4].getObjectByName('force-meter table solid upper bearing plane'),forceFoot=locate(oldDoor,forceDeck),
    seedDeck=r[5].getObjectByName('force-meter table solid upper bearing plane'),seedFoot=locate(oldDoor,seedDeck);
  if(!digFoot||!heatFoot||!forceFoot||!seedFoot||new Set([oldDoor.bench,digFoot,heatFoot,forceFoot,seedFoot,mounted.bounds]).size!==6)return null;
  const seedParts=[];
  for(const k of ['a','b']){
   const t=seedStage.trays?.[k];
   if(!t?.root||!under(t.root,seedStage.root)||!under(t.floor,t.root)||t.feet?.length!==4||
      !t.feet.every(f=>mesh(f)&&under(f,t.root)))return null;
   seedParts.push(t.root,t.floor,...t.feet);
  }
  const guardSeed=[r[5],seed.anchor,seedDeck,seedStage.root,...seedParts].map(lease),
    guardForce=[r[4],force.anchor,forceStage.root,forceDeck].map(lease);
  const probe=(s,p)=>oldDoor.classify(p)==='inside'&&(s!==station||distance(p,at)<=seatRadius)&&
    (fn(s,'benchReach')?s.benchReach(p):distance(s.view,p)<1.16);
  const oldChoice=old.map(s=>previous.next(s,s.view,probe));
  if(oldChoice[0]!==dig||oldChoice[1]!==cup||oldChoice[2]!==dig||
     oldChoice[3]!==cup||oldChoice[4]!==cup||oldChoice[5]!==cup)return null;
  const paths=[],edges=[],hub=oldDoor.toWorld(0,2.55),westAisle=oldDoor.toWorld(-2.05,2.55),
    rearCross=oldDoor.toWorld(-2.05,seat.z),exits=new Map([[cup,[hub]]]);
  for(const from of old){
   const peers=previous.others(from);
   if(!Array.isArray(peers)||peers.length!==5||new Set(peers).size!==5||peers.some(s=>s===from||!old.includes(s)))return null;
   for(const to of peers){
    const p=previous.plan(from,to,from.view,probe);
    if(!p?.length||!p.every(point)||!samePos(p.at(-1),to.view))return null;
    paths.push({from,to,p});
    edges.push({from,to,via:p.slice(0,-1),primary:(from===cup&&to===dig)||(from===dig&&to===cup)});
    if(to===cup)exits.set(from,p);
   }
  }
  if(paths.length!==30||exits.size!==6)return null;
  for(const from of old){
   const via=from===day?[rearCross]:[...exits.get(from),westAisle,rearCross];
   edges.push({from,to:station,via},{from:station,to:from,via:via.slice().reverse(),primary:from===cup});
  }
  const door=F({...oldDoor,rects:F([...stock,mounted.bounds])}),foot=[oldDoor.bench,digFoot,digFoot,heatFoot,forceFoot,seedFoot,mounted.bounds],
   mounts=all.map((s,i)=>({station:s,root:r[i],footprint:foot[i],...(s===day?{shareOf:dig}:{})}));
  const changes=all.flatMap(s=>['door','scienceRouting'].map(key=>({s,key,was:Object.getOwnPropertyDescriptor(s,key)})));
  if(changes.some(({s,was})=>was?(!('value' in was)||!was.writable):!Object.isExtensible(s)))return null;
  function write(which,value){
   for(const {s,key,was} of changes)if(key===which)Object.defineProperty(s,key,was?{...was,value}:{value,enumerable:true,configurable:true,writable:true});
  }
  function undo(){for(const {s,key,was} of changes)if(was)Object.defineProperty(s,key,was);else delete s[key];}
  let installed=false;
  try{
   write('door',door);
   const base=doorAPI.benchRouting({door,mounts,edges,radius}),padded=doorAPI.benchRouting({door,mounts,edges,radius:proofRadius});
   if(!base||!padded||!mounted.live()||paths.some(({from,to,p})=>
     !samePath(p,base.plan(from,to,from.view,probe))||!samePath(p,padded.plan(from,to,from.view,probe)))||
      edges.slice(30).some(({from,to})=>{
       const p=base.plan(from,to,from.view,probe);
       return !p?.length||!samePath(p,padded.plan(from,to,from.view,probe));
      }))return null;
   function live(s){
    const i=all.indexOf(s),root=r[i];
    if(i<0||s.door!==door||!under(root,scene)||!under(s.anchor,root)||!shown(root))return false;
    if(s===day)return under(root,r[1]);
    if(s===heat)return root.parent===hall;
    if(s===force)return root.parent===hall&&guardForce.every(check=>check())&&force.createStage?.()?.root===forceStage.root;
    if(s===seed)return root.parent===hall&&guardSeed.every(check=>check())&&seed.createStage?.()?.root===seedStage.root;
    if(s===station)return samePos(s.view,at)&&s.stationObject===mounted.root&&s.anchor===mounted.anchor&&mounted.live();
    return true;
   }
   const gate=(reach,allow=()=>true)=>(s,p)=>live(s)&&allow(s)&&(s!==station||distance(p,at)<=seatRadius)&&
    typeof reach==='function'&&reach(s,p);
   const plan=(a,b,p,reach)=>live(a)&&live(b)?base.plan(a,b,p,gate(reach)):null;
   const roster=F({
    has:s=>live(s)&&base.has(s),
    connected:(a,b)=>live(a)&&live(b)&&base.connected(a,b),
    others:s=>live(s)?base.others(s).filter(live):[],
    isNear:(a,b,p,reach)=>live(a)&&live(b)&&base.isNear(a,b,p,gate(reach)),
    near:(s,p,reach)=>live(s)&&s!==force&&s!==seed&&s!==station?base.near(s,p,gate(reach,d=>
     d!==station&&d!==seed&&d!==force&&d!==heat)):null,
    next:(s,p,reach)=>live(s)?s===station||s===seed?
     (plan(s,cup,p,reach)?.length?cup:null):
     base.next(s,p,gate(reach,d=>d!==station&&d!==seed&&d!==force&&((s===heat||s===force)||d!==heat))):null,
    plan,ownsHit:(s,o)=>live(s)&&base.ownsHit(s,o)
   });
   if(!roster.has(station)||!roster.ownsHit(station,mounted.stations.a.beaker)||!roster.ownsHit(station,mounted.stations.b.beaker)||
      roster.next(station,station.view,probe)!==cup||old.some((s,i)=>roster.next(s,s.view,probe)!==oldChoice[i]))return null;
   write('scienceRouting',roster);installed=true;
   function restore(){
    if(!installed||station.controls?.element?.hidden===false||
       !all.every(s=>s.door===door&&s.scienceRouting===roster&&!s.earthTrip))return false;
    installed=false;undo();return true;
   }
   function counts(){
    const are=new Set(installed?all.filter(live):old.filter(s=>previous.has(s)));
    const read=installed?base:previous;
    const directedRoutes=[...are].reduce((count,from)=>count+read.others(from).filter(to=>are.has(to)).length,0);
    return F({stations:are.size,directedRoutes,catalogEntriesAdded:0});
   }
   function choice(item,from,p,reach){
    if(!installed||from===station||!matchesCatalog(item)||!plan(from,station,p,reach)?.length)return null;
    return F({station,label:title,role:lesson.role,ariaLabel:lesson.nativeAriaLabel,href:lesson.href});
   }
   return F({station,door,roster,previous,lesson,choice,counts,restore});
  }finally{if(!installed)undo();}
 }
 function link(args){try{return checked(args);}catch(_){return null;}}
 return F({link,stationId,title,seat,layout,seatRadius,lesson,matchesCatalog});
});
