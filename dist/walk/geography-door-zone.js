(function(g,f){'use strict';
 const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceGeographyDoor=api;
})(globalThis,function(){'use strict';
 const m=Object.freeze({cx:13,cz:-23,w:9,d:6.2,front:3.1,halfWidth:1.1,height:2.55,wall:.25,releaseZ:3.82});
 const fields=['minX','maxX','minZ','maxZ'];
 const near=(a,b)=>Math.abs(a-b)<1e-6,freeze=Object.freeze;
 const toWorld=(x,z)=>({x:m.cx+x,z:m.cz+z}),toLocal=p=>({x:p.x-m.cx,z:p.z-m.cz});
 const world=(x1,x2,z1,z2)=>({minX:m.cx+x1,maxX:m.cx+x2,minZ:m.cz+z1,maxZ:m.cz+z2});
 function build(portal,rects,{radius=.38}={}){
  if(!portal||portal.id!=='geography'||!Array.isArray(rects)||!(radius>=0&&radius<m.halfWidth)||
     !near(portal.normalZ,1)||!near(portal.normalX,0)||!near(portal.width,2.2)||
     !near(portal.x,13)||!near(portal.z,-18.66)||!near(portal.doorX,13)||!near(portal.doorZ,-19.9))return null;
  const X=m.w/2,Z=m.front,D=m.wall;
  const footprint=world(-X,X,-Z,Z),hits=rects.flatMap((q,i)=>q&&fields.every(k=>near(q[k],footprint[k]))?[i]:[]);
  if(hits.length!==1)return null;
  const sides=[
   world(-X,-m.halfWidth,Z-D,Z),world(m.halfWidth,X,Z-D,Z), // glazing and relief sill cannot be traversed as a door
   world(-X,-X+D,-Z+D,Z-D),world(X-D,X,-Z+D,Z-D),world(-X,X,-Z,-Z+D),
   world(-1.314,-1.104,Z-.193,Z+.127),world(1.104,1.314,Z-.193,Z+.127),
   world(-1.4,-1.1,Z-.186,Z+.124),world(1.1,1.4,Z-.186,Z+.124),
   world(-4.18,-1.58,Z-.253,Z+.057) // physical sill and outward-window framing at the left display
  ];
  const rockBench=freeze(world(-3.80,-1.96,1.130,1.710));
  // A broad-yoke slice at the exhibit's eyeline and real sphere band instead
  // of a rectangle covering all of the corner aisle. The two bounds also
  // contain the pedestal, its recessed limbs and its non-functional wheel.
  const globe=freeze(world(-.904,.344,-1.274,-.026));
  const globeYoke=freeze(world(-1.1161,.5561,-.698,-.602));
  sides.push(rockBench,globe,globeYoke);
  const collision=freeze(rects.flatMap((q,i)=>i===hits[0]?sides.map(freeze):[q]));
  const door=freeze({x:portal.doorX,z:portal.doorZ,width:2.2,height:m.height,
   minX:m.cx-m.halfWidth,maxX:m.cx+m.halfWidth,
   playerMinX:m.cx-m.halfWidth+radius,playerMaxX:m.cx+m.halfWidth-radius});
  function classify(p){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return 'outside';
   const a=toLocal(p);
   if(a.z>=Z-D-radius&&a.z<=Z+.127+radius&&Math.abs(a.x)<=m.halfWidth-radius+1e-8)return 'doorway';
   return a.z<Z-D-radius&&a.z>=-Z+D+radius-1e-8&&Math.abs(a.x)<=X-D-radius+1e-8?'inside':'outside';
  }
  // Ownership follows the optical model, not just the landing camera. This
  // does not alter movement or the tabletop's physical collision reserve.
  const center=freeze({x:(globe.minX+globe.maxX)/2,z:(globe.minZ+globe.maxZ)/2});
  function globeReach(p,seat,solids=collision){
   if(classify(p)!=='inside'||!seat||!Array.isArray(solids))return false;
   if(Math.hypot(p.x-seat.x,p.z-seat.z)>=1.16&&Math.hypot(p.x-center.x,p.z-center.z)>2.05)return false;
   const inside=r=>p.x>=r.minX&&p.x<=r.maxX&&p.z>=r.minZ&&p.z<=r.maxZ;
   if(inside(globe)||inside(globeYoke))return false;
   // The sightline to the instrument cannot pass through a different table,
   // window sill or wall. Our own shell and yoke are handled by mesh picking.
   const minX=Math.min(p.x,center.x),maxX=Math.max(p.x,center.x),minZ=Math.min(p.z,center.z),maxZ=Math.max(p.z,center.z);
   const cuts=r=>{
    if(r.maxX<minX||r.minX>maxX||r.maxZ<minZ||r.minZ>maxZ)return false;
    let enter=0,exit=1;
    for(const [a,b,lo,hi] of [[p.x,center.x,r.minX,r.maxX],[p.z,center.z,r.minZ,r.maxZ]]){
     const d=b-a;
     if(Math.abs(d)<1e-9){if(a<lo||a>hi)return false;continue;}
     const t=(lo-a)/d,u=(hi-a)/d;
     enter=Math.max(enter,Math.min(t,u));exit=Math.min(exit,Math.max(t,u));
     if(enter>exit)return false;
    }
    return exit>=0&&enter<=1;
   };
   return !solids.some(r=>r!==globe&&r!==globeYoke&&cuts(r));
  }
  function globeTransfer(start,link,tail,{solids=collision,bounds,step,route}={}){
   if(!Array.isArray(tail)||![start,link,...tail].every(p=>classify(p)==='inside')||!Array.isArray(solids)||typeof step!=='function')return null;
   const move=(p,dx,dz)=>step(p,{dx,dz},solids,bounds,radius);
   const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
   const straight=(p,q)=>gap(move(p,q.x-p.x,q.z-p.z),q)<1e-7;
   // Certify with the same .06 m waypoint reach and real collision kernel as
   // the walk loop. Cover normal, stalled, and variable frame budgets.
   const budgets=[[2.8/60],[2.8*.38],[2.8/60,2.8*.38,2.8/15]];
   function certified(points){
    if(!points.every(p=>classify(p)==='inside'))return false;
    return budgets.every(series=>{
     let p=start,i=0;
     for(let frame=0;frame<960&&i<points.length;frame++){
      let budget=series[frame%series.length];
      while(i<points.length&&budget>.001){
       const q=points[i],d=gap(p,q);
       if(d<.06){i++;continue;}
       const used=Math.min(budget,d),dx=(q.x-p.x)*used/d,dz=(q.z-p.z)*used/d;
       const want={x:p.x+dx,z:p.z+dz},next=move(p,dx,dz);
       if(gap(next,want)>1e-7||classify(next)!=='inside')return false;
       p=next;budget-=used;
      }
     }
     return i===points.length;
    });
   }
   const direct=[link,...tail];
   if(certified(direct))return direct; // Preserve the original front-of-room route when clear.
   if(typeof route!=='function')return null;
   // The existing path grid can snap across the narrow bay between table and
   // yoke. Try retreating along its open axis to a real side aisle first.
   const back=Math.min(globe.minZ,globeYoke.minZ)-radius-.22;
   const front=Math.max(globe.maxZ,globeYoke.maxZ)+radius+.22;
   for(const p of [start,{x:start.x,z:back},{x:start.x,z:front}]){
    if(classify(p)!=='inside'||!straight(start,p))continue;
    const detour=route(p,link,solids,bounds);
    if(!detour.length)continue;
    const raw=[...(p===start?[]:[p]),...detour,link],short=[];
    let from=start;
    for(let i=0;i<raw.length;){
     let j=raw.length-1;
     while(j>i&&!straight(from,raw[j]))j--;
     short.push(from=raw[j]);i=j+1;
    }
    for(const candidate of [[...short,...tail],[...raw,...tail]]){
     if(certified(candidate))return candidate;
    }
   }
   return null;
  }
  const workPoint=freeze(toWorld(-.28,2.22)),narrowPoint=freeze(toWorld(-.28,2.30));
  const approach=freeze([freeze(toWorld(0,2.38))]);
  return freeze({rects:collision,originalRect:freeze(footprint),door,rockBench,globe,globeYoke,globeReach,globeTransfer,approach,workPoint,narrowPoint,releaseZ:m.releaseZ,toWorld,toLocal,classify});
 }
 return freeze({build,dimensions:m});
});
