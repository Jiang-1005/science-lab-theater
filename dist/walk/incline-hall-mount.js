/* Private school-exhibit placement of the unchanged virtual incline model.
 * Uses existing furniture and physical room hull. No new scene, camera,
 * renderer, clock, controls, entry point or recorded observations. */
(function(g,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallMount=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,D=freeze({x:-3.96,z:2.26,scale:.13,yaw:Math.PI/2,seatX:-2.25,seatZ:2.26});
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const belongs=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const shown=o=>{if(!o)return false;for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
const hallOf=o=>{for(let p=o;p;p=p.parent)if(p.name==='physics pavilion')return p;return null;};
const overlap=(a,b)=>a.minX<b.maxX-1e-9&&a.maxX>b.minX+1e-9&&a.minZ<b.maxZ-1e-9&&a.maxZ>b.minZ+1e-9;
function install({T,scene,prism,lens,circuit,buoy,pendulum,cart,core,donor,tableFactory,makeCanvas,motion,routes,bounds,radius=.38}={}){
 const peers=[prism,lens,circuit?.station,buoy?.station,pendulum?.station,cart?.station],hall=hallOf(prism?.stage?.root),old=prism?.door;
 if(!T?.Group||!T?.Box3||!hall||!belongs(hall,scene)||!shown(hall)||!Array.isArray(old?.rects)||
    !core?.solve||!donor?.createApparatus||!tableFactory?.build||typeof makeCanvas!=='function'||!motion?.step||!routes?.route||
    ![bounds?.minX,bounds?.maxX,bounds?.minZ,bounds?.maxZ].every(Number.isFinite)||!(radius>0&&radius<1)||
    peers.some(r=>!r||r.door!==old||hallOf(r.stage?.root)!==hall||hallOf(r.anchor)!==hall||!shown(r.stage.root)||!shown(r.anchor)))return null;
 if(hall.getObjectByName('incline | independent virtual classroom table'))return null;
 // The stock cart station has a read-only getter onto the prism hull.
 // Only the five physical hull owners can be assigned; the sixth follows.
 const owners=peers.slice(0,-1);
 if(owners.some(r=>Object.getOwnPropertyDescriptor(r,'door')?.writable!==true)||typeof Object.getOwnPropertyDescriptor(peers.at(-1),'door')?.get!=='function')return null;
 const refs=peers.map(r=>({r,body:r.stage.root,bodyParent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}));
 let table=null,model=null,carrier=null,anchor=null,door=null,dead=false;
 const clean=()=>{model?.dispose();table?.dispose();};
 const fail=()=>{clean();return null;};
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),box=o=>new T.Box3().setFromObject(o,true);
 const free=(p,rects)=>point(p)&&old.classify(p)==='inside'&&!rects.some(b=>p.x>b.minX-radius-.04+1e-8&&p.x<b.maxX+radius+.04-1e-8&&p.z>b.minZ-radius-.04+1e-8&&p.z<b.maxZ+radius+.04-1e-8);
 function prove(start,ends,rects){
   if(!free(start,rects)||!Array.isArray(ends))return null;
   let p={...start};const sequence=[];
   for(const q of ends){
     if(!free(q,rects))return null;
     const a=p,n=Math.max(1,Math.ceil(dist(a,q)/.065));
     for(let i=1;i<=n;i++){
       const t={x:a.x+(q.x-a.x)*i/n,z:a.z+(q.z-a.z)*i/n};
       if(!free(t,rects))return null;
       const actual=motion.step(p,{dx:t.x-p.x,dz:t.z-p.z},rects,bounds,radius);
       if(dist(actual,t)>1e-7)return null;p=actual;
     }
     sequence.push(freeze({x:q.x,z:q.z}));
   }
   return freeze(sequence);
 }
 function route(a,b,rects){
   if(!point(a)||!point(b))return null;
   const direct=prove(a,[b],rects);if(direct)return direct;
   const route=routes.route(a,b,rects,bounds);
   if(route?.length){const r=prove(a,[...route,b],rects);if(r)return r;}
   // Candidate links through the existing central aisle, still checked
   // against every current real collider for every movement step.
   const via=[old.toWorld(-1.15,2.26),old.toWorld(-1.15,.04),old.toWorld(0,1.34)];
   for(const v of via){const r=prove(a,[v,b],rects);if(r)return r;}
   for(const u of via)for(const v of via){const r=prove(a,[u,v,b],rects);if(r)return r;}
   return null;
 }
 try{
   // Rotate an existing complete birch/steel school workbench, not its
   // parts. The source apparatus keeps one uniform, explicit display scale.
   table=tableFactory.build(T,hall,{x:D.x,z:D.z,floorY:0,yaw:D.yaw});if(!table)return null;
   table.root.name='incline | independent virtual classroom table';
   const footprint=table.collisionBounds(),seat=freeze(old.toWorld(D.seatX,D.seatZ));
   if(!footprint||old.rects.some(r=>overlap(r,footprint)))return fail();
   const rects=freeze([...old.rects,footprint]);
   if(!free(seat,rects)||peers.some(r=>!free(r.view,rects)))return fail();
   const entrance=freeze(old.toWorld(0,2.55));
   // Verify the ordinary six seats and the doorway remain reachable from
   // the new seat before adding a real collision object to the room.
   const destinations=[...peers.map(r=>r.view),entrance];
   if(destinations.some(p=>!route(p,seat,rects)||!route(seat,p,rects)))return fail();
   carrier=new T.Group();carrier.name='incline original model | uniform local display datum';carrier.scale.setScalar(D.scale);table.root.add(carrier);
   anchor=new T.Object3D();anchor.name='incline observation centre';anchor.position.set(0,3,0);carrier.add(anchor);
   model=donor.createApparatus({THREE:T,mount:carrier,makeCanvas});
   const q=core.solve(core.defaults);if(!model||q?.ok!==true||!model.sync(q,0,'ready'))return fail();
   hall.updateWorldMatrix(true,true);
   const feet=[];for(const r of model.roots)r.traverse(o=>{if(o.isMesh&&o.name==='bench-foot')feet.push(o);});
   if(feet.length!==4)return fail();
   // Use actual original foot mesh minima, not a guessed solid contact.
   const bottoms=feet.map(o=>box(o).min.y),deck=box(table.deck).max.y;
   if(!bottoms.every(v=>Number.isFinite(v)&&Math.abs(v-bottoms[0])<1e-8)||!Number.isFinite(deck))return fail();
   carrier.position.y+=deck-bottoms[0];hall.updateWorldMatrix(true,true);
   if(feet.some(o=>Math.abs(box(o).min.y-deck)>1e-8))return fail();
   // The independent page owns two painted auxiliary shadow planes.
   // They are not physical parts and can extend beyond this short table
   // or board. In the existing hall, render real solids and venue light
   // only; never float a transparent artificial floor in the aisle.
   model.groundShadow.visible=false;model.boxShadow.visible=false;
   const ext=new T.Box3();for(const r of model.roots)r.traverseVisible(o=>{
     if(o.isMesh&&!o.userData.decoration&&o.geometry)ext.union(box(o));
   });
   if(ext.isEmpty()||ext.min.y<deck-1e-7||ext.min.x<footprint.minX-1e-7||ext.max.x>footprint.maxX+1e-7||ext.min.z<footprint.minZ-1e-7||ext.max.z>footprint.maxZ+1e-7)return fail();
   door=freeze({...old,rects});for(const r of owners)r.door=door;
   if(!peers.every(r=>r.door===door)){for(const r of owners)if(r.door===door)r.door=old;return fail();}
   function healthy(){const hull=prism.door;return !dead&&table.root.parent===hall&&carrier.parent===table.root&&anchor.parent===carrier&&
     model.roots.every(r=>r.parent===carrier&&belongs(r,scene))&&shown(table.root)&&
     hull?.toWorld===old.toWorld&&hull.toLocal===old.toLocal&&hull.classify===old.classify&&Array.isArray(hull.rects)&&hull.rects.includes(footprint)&&
     refs.every(({r,body,anchor,bodyParent,anchorParent})=>r.door===hull&&r.stage.root===body&&body.parent===bodyParent&&r.anchor===anchor&&anchor.parent===anchorParent&&belongs(body,scene)&&belongs(anchor,scene));}
   function plan(start,target=seat){if(!healthy())return null;return route(start,target,prism.door.rects);}
   function dispose(){
     if(dead)return false;const hull=prism.door;
     if(!peers.every(r=>r.door===hull)||hull?.toWorld!==old.toWorld||hull.toLocal!==old.toLocal||hull.classify!==old.classify||!hull.rects?.includes(footprint))return false;
     const rest=hull===door?old:freeze({...hull,rects:freeze(hull.rects.filter(v=>v!==footprint))});
     for(const r of owners)r.door=rest;dead=true;clean();return true;
   }
   return freeze({table,carrier,anchor,model,footprint,seat,entrance,deck,initialSolution:q,get door(){return prism.door;},healthy,plan,dispose});
 }catch(error){for(const r of owners)if(r.door===door)r.door=old;clean();throw error;}
}
return freeze({install,placement:D});
});
