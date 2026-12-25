(function(g,f){'use strict';
const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceMicroscopeDoor=a;
})(typeof globalThis==='undefined'?this:globalThis,function(){'use strict';
const m=Object.freeze({cx:22,cz:8,w:9.4,d:6.8,front:3.4,halfWidth:1.1,height:2.55,leafHalf:.7916,releaseZ:5.12});
const fields=['minX','maxX','minZ','maxZ'];
const near=(a,b)=>Math.abs(a-b)<1e-6;
const freeze=Object.freeze;
const toWorld=(x,z)=>({x:m.cx-z,z:m.cz+x}),toLocal=p=>({x:p.z-m.cz,z:m.cx-p.x});
const world=(x1,x2,z1,z2)=>({minX:m.cx-z2,maxX:m.cx-z1,minZ:m.cz+x1,maxZ:m.cz+x2});
function build(portal,rects,{radius=.38}={}){
 if(!portal||portal.id!=='biology'||!Array.isArray(rects)||!(radius>=0&&radius<m.leafHalf)||
   !near(portal.normalX,-1)||!near(portal.normalZ,0)||!near(portal.width,2.2)||
   !near(portal.doorX,18.6)||!near(portal.doorZ,8)||!near(portal.x,17.36)||!near(portal.z,8))return null;
 const X=m.w/2,Z=m.front;
 const footprint=world(-X,X,-Z,Z),hits=rects.flatMap((q,i)=>q&&fields.every(k=>near(q[k],footprint[k]))?[i]:[]);
 if(hits.length!==1)return null;
 const blockers=[
  world(-X,-1.07,Z-.17,Z+.20),world(1.07,X,Z-.17,Z+.20), // continuous bay plinths and jamb shoes
  world(-X-.195,-X+.195,-Z-.10,Z+.10),world(X-.195,X+.195,-Z-.10,Z+.10),
  world(-X-.02,X+.02,-Z-.17,-Z+.17),
  world(-1.74,-1.40,Z+.945,Z+1.295),world(1.40,1.74,Z+.945,Z+1.295), // canopy post shoes
  world(-3.861,-1.562,-2.611,2.391),world(1.642,3.596,-2.079,2.562) // actual flanking exhibits, including overhanging foliage
 ];
 // v638 two swung leaves: original hinges ±1.084 and nominal rotation 1.32 rad.
 // Use a conservative projection of each actual frame/handle/panel rather than a nominal wall gap.
 const c=Math.cos(1.32),s=Math.sin(1.32);
 const leafParts=[[-.49,.99,0,.084],[-.98,.06,0,.086],[0,.06,0,.086],[-.49,.87,0,.026],[-.82,.034,.047,.075],[-.49,.88,.018,0]];
 for(const [x,w,z,d] of leafParts){
  const a=1.084+x*c-z*s,b=Z-.02+x*s+z*c,dx=(w*c+d*s)/2,dz=(w*s+d*c)/2;
  blockers.push(world(a-dx,a+dx,b-dz,b+dz), world(-a-dx,-a+dx,b-dz,b+dz));
 }
 const bench=freeze(world(-.765,.765,-2.125,-1.475));
 blockers.push(bench);
 const collision=freeze(rects.flatMap((q,i)=>i===hits[0]?blockers.map(freeze):[q]));
 const door=freeze({x:portal.doorX,z:portal.doorZ,width:2.2,height:m.height,minZ:m.cz-m.leafHalf,maxZ:m.cz+m.leafHalf,
   playerMinZ:m.cz-m.leafHalf+radius,playerMaxZ:m.cz+m.leafHalf-radius});
 const workPoint=freeze(toWorld(0,-.88));
 function classify(pos){
  if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.z))return 'outside';
  const p=toLocal(pos);
  if(p.z>=Z-.17-radius&&p.z<=Z+.20+radius&&Math.abs(p.x)<=1.07-radius+1e-8)return 'doorway';
  return p.z<Z-.17-radius&&p.z>=-Z+.17+radius-1e-8&&Math.abs(p.x)<=X-.195-radius+1e-8?'inside':'outside';
 }
 return freeze({rects:collision,originalRect:freeze(footprint),door,bench,approach:freeze([]),workPoint,releaseZ:m.releaseZ,toWorld,toLocal,classify});
}
return freeze({build,dimensions:m});
});
