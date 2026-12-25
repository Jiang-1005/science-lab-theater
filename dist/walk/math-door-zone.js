(function(g,f){'use strict';
 const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMathDoor=api;
})(globalThis,function(){'use strict';
 const m=Object.freeze({cx:-13,cz:-23,w:9,d:6.2,front:3.1,halfWidth:1.1,height:2.55,wall:.25,releaseZ:3.85});
 const fields=['minX','maxX','minZ','maxZ'];
 const near=(a,b)=>Math.abs(a-b)<1e-6,freeze=Object.freeze;
 const toWorld=(x,z)=>({x:m.cx+x,z:m.cz+z}),toLocal=p=>({x:p.x-m.cx,z:p.z-m.cz});
 const world=(x1,x2,z1,z2)=>({minX:m.cx+x1,maxX:m.cx+x2,minZ:m.cz+z1,maxZ:m.cz+z2});
 function build(portal,rects,{radius=.38}={}){
  if(!portal||portal.id!=='math'||!Array.isArray(rects)||!(radius>=0&&radius<m.halfWidth)||
     !near(portal.normalZ,1)||!near(portal.normalX,0)||!near(portal.width,2.2)||
     !near(portal.x,-13)||!near(portal.z,-18.66)||!near(portal.doorX,-13)||!near(portal.doorZ,-19.9))return null;
  const X=m.w/2,Z=m.front,D=m.wall;
  const footprint=world(-X,X,-Z,Z), hits=rects.flatMap((q,i)=>q&&fields.every(k=>near(q[k],footprint[k]))?[i]:[]);
  if(hits.length!==1)return null;
  const solids=[
   world(-X,-m.halfWidth,Z-D,Z),world(m.halfWidth,X,Z-D,Z), // full-depth masonry including window's lower spandrel
   world(-X,-X+D,-Z+D,Z-D),world(X-D,X,-Z+D,Z-D),world(-X,X,-Z,-Z+D),
   world(-1.278,-1.104,Z-.205,Z+.125),world(1.104,1.278,Z-.205,Z+.125), // true liner, metal seam within its projection
   world(-2.545,-2.085,Z-.2715,Z+.1435),world(2.085,2.545,Z-.2715,Z+.1435), // pair of grounded arcade piers
  ];
  const bench=freeze(world(-.9835,.5035,-.9315,-.3685)); // fixed coupled net/cube display tabletop
  const radiusStudy=freeze(world(2.9345,3.9005,1.4335,1.9265));
  // The moving distal face protrudes past the fixed table. Keep its entire
  // world sweep outside the walking capsule, even during intermediate angles.
  const foldSweep=freeze(world(-.9657,-.0903,-.7038,-.1818));
  solids.push(bench,radiusStudy,foldSweep);
  const collision=freeze(rects.flatMap((q,i)=>i===hits[0]?solids.map(freeze):[q]));
  const door=freeze({x:portal.doorX,z:portal.doorZ,width:2.2,height:m.height,
     minX:m.cx-m.halfWidth,maxX:m.cx+m.halfWidth,
     playerMinX:m.cx-m.halfWidth+radius,playerMaxX:m.cx+m.halfWidth-radius});
  function classify(p){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return 'outside';
   const a=toLocal(p);
   if(a.z>=Z-D-radius&&a.z<=Z+.1435+radius&&Math.abs(a.x)<=m.halfWidth-radius+1e-8)return 'doorway';
   return a.z<Z-D-radius&&a.z>=-Z+D+radius-1e-8&&Math.abs(a.x)<=X-D-radius+1e-8?'inside':'outside';
  }
  const workPoint=freeze(toWorld(-.24,.80)),narrowPoint=freeze(toWorld(-.24,1.18));
  const approach=freeze([freeze(toWorld(0,1.48))]);
  return freeze({rects:collision,originalRect:freeze(footprint),door,bench,radiusStudy,approach,workPoint,narrowPoint,releaseZ:m.releaseZ,toWorld,toLocal,classify});
 }
 return freeze({build,dimensions:m});
});
