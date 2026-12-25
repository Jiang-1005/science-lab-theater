(function(g,f){'use strict';
const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.SciencePrismDoor=a;
})(typeof globalThis==='undefined'?this:globalThis,function(){'use strict';
const m=Object.freeze({cx:-22,cz:-5,w:9.4,d:6.8,front:3.4,halfWidth:1.1,height:2.55,wall:.27});
const fields=['minX','maxX','minZ','maxZ'];
const near=(a,b)=>Math.abs(a-b)<1e-6;
const freeze=Object.freeze;
const toWorld=(x,z)=>({x:m.cx+z,z:m.cz-x});
const toLocal=p=>({x:m.cz-p.z,z:p.x-m.cx});
const world=(x1,x2,z1,z2)=>({minX:m.cx+z1,maxX:m.cx+z2,minZ:m.cz-x2,maxZ:m.cz-x1});
function build(portal,rects,{radius=.38}={}){
 if(!portal||portal.id!=='physics'||!Array.isArray(rects)||!(radius>=0&&radius<m.halfWidth)||
   !near(portal.normalX,1)||!near(portal.normalZ,0)||!near(portal.width,2.2)||
   !near(portal.doorX,-18.6)||!near(portal.doorZ,-5)||!near(portal.x,-17.36)||!near(portal.z,-5))return null;
 const X=m.w/2,Z=m.front;
 const footprint=world(-X,X,-Z,Z);
 const hits=rects.flatMap((r,i)=>r&&fields.every(k=>near(r[k],footprint[k]))?[i]:[]);
 if(hits.length!==1)return null;
 const blockers=[
  world(-X,-m.halfWidth,Z-m.wall,Z+.015),world(m.halfWidth,X,Z-m.wall,Z+.015),
  world(-X,-X+m.wall,-Z,Z),world(X-m.wall,X,-Z,Z),
  world(-X,X,-Z,-Z+m.wall),
  world(-3.23,3.23,-Z+m.wall,-Z+m.wall+.074), // physical relief, remains distinct from main wall
  world(-1.37,-m.halfWidth,Z-.26,Z+.175),world(m.halfWidth,1.37,Z-.26,Z+.175) // shown footing/jamb
 ];
 // Physical worktop, not the narrower plinth feet. The active model must fit this envelope.
 const bench=freeze(world(1.9,3.46,.835,1.845));
 // Walnut worktop above the four feet, rotated with the original passive mount.
 const a=Math.PI/5,hx=.725*Math.cos(a)+.34*Math.sin(a),hz=.725*Math.sin(a)+.34*Math.cos(a);
 const passiveBench=freeze(world(-hx,hx,-1.45-hz,-1.45+hz));
 blockers.push(bench,passiveBench);
 const collision=freeze(rects.flatMap((r,i)=>i===hits[0]?blockers.map(freeze):[r]));
 const door=freeze({x:portal.doorX,z:portal.doorZ,width:m.halfWidth*2,height:m.height,
   minZ:m.cz-m.halfWidth,maxZ:m.cz+m.halfWidth,
   playerMinZ:m.cz-m.halfWidth+radius,playerMaxZ:m.cz+m.halfWidth-radius});
 function classify(pos){
  if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.z))return 'outside';
  const p=toLocal(pos);
  if(p.z>=Z-m.wall-radius && p.z<=Z+.175+radius && Math.abs(p.x)<=m.halfWidth-radius+1e-8)return 'doorway';
  return p.z<Z-m.wall-radius&&p.z>=-Z+m.wall+radius-1e-8&&Math.abs(p.x)<=X-m.wall-radius+1e-8?'inside':'outside';
 }
 const workPoint=freeze(toWorld(1.24,1.34));
 return freeze({rects:collision,originalRect:freeze(footprint),door,bench,passiveBench,workPoint,toWorld,toLocal,classify});
}
return freeze({build,dimensions:m});
});
