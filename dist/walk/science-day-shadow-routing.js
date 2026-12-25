(function(g,f){
 'use strict';
 const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceDayShadowRouting=api;
})(globalThis,function(){
 'use strict';
 const scale=.0022,seat=Object.freeze({x:-2.05,z:-1.26}),seatRadius=.10;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function below(node,ancestor){for(let p=node?.parent;p;p=p.parent)if(p===ancestor)return true;return false;}
 function visibleHit(h){
  for(let p=h.object;p;p=p.parent)if(p.visible===false)return false;
  const material=h.object.material;
  return (Array.isArray(material)?material[h.face?.materialIndex??0]:material)?.visible!==false;
 }
 function geometry(T,table,carrier,foot){
  const rig=carrier?.rig,root=rig?.root,frame=carrier?.root,
    deck=table?.tabletop,donor=table?.modelMount,parts=carrier?.parts,
    skins=[parts?.base,parts?.lip,parts?.skin,parts?.shoulder];
  if(!root||!frame||!deck||!donor||root.name!=='day-shadow-apparatus'||frame.parent!==table.root||
     !below(root,frame)||!skins.every(p=>p?.isMesh&&below(p,frame)&&!below(p,root))||
     typeof rig.update!=='function'||!['zero','tip','rod','north'].every(k=>below(rig.anchors?.[k],root)))return null;
  const ground=root.getObjectByName('day-shadow-ground-reference');
  if(ground?.geometry?.parameters?.width!==133||ground.geometry.parameters.height!==113)return null;
  const box=o=>new T.Box3().setFromObject(o,true);
  const top=box(deck),board=box(ground),base=box(parts.base),backing=box(frame),anatomy=box(donor);
  const offset=board.min.y-top.max.y,tip=rig.anchors.zero.getWorldPosition(new T.Vector3());
  const vector=(x,y,z)=>root.localToWorld(new T.Vector3(x,y,z)).sub(root.getWorldPosition(new T.Vector3()));
  const axis=(v,x,y,z)=>v.distanceTo(new T.Vector3(x,y,z))<1e-7;
  // Original cm/north axes, approved east strip, and actual fully supported
  // top face. Reject the raw plane copied exactly onto an opaque worktop.
  if(!axis(vector(1,0,0),scale,0,0)||!axis(vector(0,1,0),0,scale,0)||!axis(vector(0,0,1),0,0,scale)||
     Math.abs(top.min.x-foot.minX)>1e-6||Math.abs(top.max.x-foot.maxX)>1e-6||
     Math.abs(top.min.z-foot.minZ)>1e-6||Math.abs(top.max.z-foot.maxZ)>1e-6||
     offset<.001||offset>.007||Math.abs(board.max.y-board.min.y)>1e-7||
     Math.abs(base.min.y-top.max.y)>1e-6||board.min.y-base.max.y<.0005||board.min.y-base.max.y>.002||
     backing.min.x-anatomy.max.x<.003||top.max.x-backing.max.x<.003||
     backing.min.z-top.min.z<.025||top.max.z-backing.max.z<.025||
     board.min.x<base.min.x||board.max.x>base.max.x||board.min.z<base.min.z||board.max.z>base.max.z)return null;
  // The donor ground is the upper skin of this mount: no coincident
  // backing cap under it. The worktop supports the measured patch.
  let floorHits=0;
  for(const u of [.13,.50,.87])for(const v of [.13,.50,.87]){
   const x=board.min.x+(board.max.x-board.min.x)*u,z=board.min.z+(board.max.z-board.min.z)*v;
   const ray=new T.Raycaster(new T.Vector3(x,board.max.y+.006,z),new T.Vector3(0,-1,0));
   if(ray.intersectObjects(skins,true).some(h=>visibleHit(h)&&Math.abs(h.point.y-board.min.y)<.00008))return null;
   const support=ray.intersectObject(deck,true).find(visibleHit);
   if(!support||Math.abs(support.point.y-top.max.y)>1e-6)return null;
   floorHits++;
  }
  return {tip,offset,floorHits};
 }
 function link({T,doorAPI,cup,mount,carrier,inspector,scene,canvas,renderer,createSession,createControls,enable=false}={}){
  const dig=mount?.station,door=cup?.door,table=mount?.table,rig=carrier?.rig,root=rig?.root,foot=mount?.footprint;
  if(enable!==true||!T?.Raycaster||typeof doorAPI?.benchRouting!=='function'||
     !cup?.scienceRouting?.connected(cup,dig)||cup.otherStation!==dig||dig?.otherStation!==cup||
     !door||dig.door!==door||!door.rects.includes(foot)||
     !scene?.isScene||!canvas||renderer?.domElement!==canvas||inspector?.scene!==scene||inspector.canvas!==canvas||
     inspector.renderer!==renderer||inspector.apparatus!==root||!below(root,scene)||
     typeof inspector.open!=='function'||typeof inspector.close!=='function'||typeof inspector.supportsEntry!=='function'||
     typeof createSession!=='function'||typeof createControls!=='function')return null;
  const witness=geometry(T,table,carrier,foot);
  if(!witness)return null;
  const view=Object.freeze(door.toWorld(seat.x,seat.z)),aisle=Object.freeze(door.toWorld(seat.x,2.55)),
    junction=Object.freeze(door.toWorld(0,2.55));
  if(inspector.supportsEntry({view,radius:seatRadius})!==true||door.classify(view)!=='inside')return null;
  const anchor=rig.anchors.zero;
  const stage={root,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),update:state=>rig.update(state.solution)};
  const day={name:cup.name,labName:'一天中的影子变化',stationId:'science-day-shadow',door,view,anchor,
   pitch:Math.atan2(witness.tip.y-1.65,distance(witness.tip,view)),stationObject:carrier.root,
   approach:door.approach,transactionalTransfer:true,benchReach:p=>distance(p,view)<seatRadius,
   createStage:()=>stage,createSession,createControls:(parent,onAction)=>createControls(parent,onAction,{inspector,station:day}),
   cancelBenchAction:()=>inspector.close(day)};
  const old=cup.scienceRouting,edges=[
    {from:cup,to:dig,via:[dig.transfer,...dig.arrive],primary:true},
    {from:dig,to:cup,via:[...dig.depart,cup.transfer],primary:true},
    {from:cup,to:day,via:[junction,aisle]},{from:day,to:cup,via:[aisle,junction]},
    {from:dig,to:day,via:[...dig.depart,aisle]},{from:day,to:dig,via:[aisle,...dig.arrive]}];
  const roster=doorAPI.benchRouting({door,mounts:[
    {station:cup,root:cup.createStage().root,footprint:door.bench},
    {station:dig,root:table.root,footprint:foot},
    {station:day,root:carrier.root,footprint:foot,shareOf:dig}
  ],edges,radius:.38});
  const reach=(t,p)=>t.benchReach?t.benchReach(p):distance(t.view,p)<1.16;
  if(!roster||!edges.every(({from,to})=>roster.plan(from,to,from.view,reach)))return null;
  cup.scienceRouting=dig.scienceRouting=day.scienceRouting=roster;
  return Object.freeze({station:day,roster,previous:old,mountHeight:witness.offset,supportSamples:witness.floorHits});
 }
 return Object.freeze({link,seat,seatRadius});
});
