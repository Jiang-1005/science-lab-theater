(function(g,f){'use strict';
const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceFilterDoor=a;
})(typeof globalThis==='undefined'?this:globalThis,function(){'use strict';
const m=Object.freeze({cx:22,cz:-5,w:9.4,d:6.8,front:3.4,halfWidth:1.1,height:2.55,wall:.27,releaseZ:4.05});
const fields=['minX','maxX','minZ','maxZ'];
const near=(a,b)=>Math.abs(a-b)<1e-6;
const freeze=Object.freeze;
const toWorld=(x,z)=>({x:m.cx-z,z:m.cz+x}),toLocal=p=>({x:p.z-m.cz,z:m.cx-p.x});
const world=(x1,x2,z1,z2)=>({minX:m.cx-z2,maxX:m.cx-z1,minZ:m.cz+x1,maxZ:m.cz+x2});
function build(portal,rects,{radius=.38}={}){
 if(!portal||portal.id!=='chemistry'||!Array.isArray(rects)||!(radius>=0&&radius<m.halfWidth)||
   !near(portal.normalX,-1)||!near(portal.normalZ,0)||!near(portal.width,2.2)||
   !near(portal.doorX,18.6)||!near(portal.doorZ,-5)||!near(portal.x,17.36)||!near(portal.z,-5))return null;
 const X=m.w/2,Z=m.front;
 const footprint=world(-X,X,-Z,Z),hits=rects.flatMap((q,i)=>q&&fields.every(k=>near(q[k],footprint[k]))?[i]:[]);
 if(hits.length!==1)return null;
 const blockers=[
  world(-X,-m.halfWidth,Z-m.wall,Z),world(m.halfWidth,X,Z-m.wall,Z),
  world(-X,-X+m.wall,-Z,Z),world(X-m.wall,X,-Z,Z),world(-X,X,-Z,-Z+m.wall),
  world(-X-.0325,-X+m.wall+.0325,-Z+.025,Z-.025),world(X-m.wall-.0325,X+.0325,-Z+.025,Z-.025),
  world(-1.2215,-1.1065,Z-.16,Z+.06),world(1.1065,1.2215,Z-.16,Z+.06),
  world(-4.5,-1.185,Z-.046,Z+.050), // glazed ceramic strips and enclosing course
  world(1.578,4.292,Z-.26,Z+.073) // forward returns/frame of the stationary display window
 ];
 const bench=freeze(world(2.155,3.545,.674,1.426));
 const rearBench=freeze(world(-1.346,.9435,-2.687,-2.013));
 blockers.push(bench,rearBench);
 const collision=freeze(rects.flatMap((q,i)=>i===hits[0]?blockers.map(freeze):[q]));
 const door=freeze({x:portal.doorX,z:portal.doorZ,width:2.2,height:m.height,minZ:m.cz-1.1,maxZ:m.cz+1.1,
   playerMinZ:m.cz-1.1+radius,playerMaxZ:m.cz+1.1-radius});
 const workPoint=freeze(toWorld(1.50,1.85)),approach=freeze([freeze(toWorld(0,1.85))]);
 function classify(pos){
  if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.z))return 'outside';
  const p=toLocal(pos);
  if(p.z>=Z-m.wall-radius&&p.z<=Z+.073+radius&&Math.abs(p.x)<=m.halfWidth-radius+1e-8)return 'doorway';
  return p.z<Z-m.wall-radius&&p.z>=-Z+m.wall+radius-1e-8&&Math.abs(p.x)<=X-m.wall-.0325-radius+1e-8?'inside':'outside';
 }
 return freeze({rects:collision,originalRect:freeze(footprint),door,bench,rearBench,workPoint,approach,releaseZ:m.releaseZ,toWorld,toLocal,classify});
}
return freeze({build,dimensions:m});
});
