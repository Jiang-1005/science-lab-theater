(function(g,f){'use strict';
const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceWaterDoor=a;
})(typeof globalThis==='undefined'?this:globalThis,function(){'use strict';
const DIM=Object.freeze({w:9.4,d:6.8,front:3.4,halfWidth:1.10,rearThickness:.25,sideThickness:.25,frontThickness:.25,entryY:2.55});
const near=(a,b,t=1e-6)=>Math.abs(a-b)<=t;
const okay=q=>q&&[q.minX,q.maxX,q.minZ,q.maxZ].every(Number.isFinite);
const same=(a,b)=>okay(a)&&['minX','maxX','minZ','maxZ'].every(k=>near(a[k],b[k]));
const safe=(d)=>Object.freeze({...d});
function build(portal,rects,{radius=.38}={}){
 if(!portal||portal.id!=='technology'||!Array.isArray(rects)||!(radius>=0&&radius<DIM.halfWidth))return null;
 // The sole explicitly authorised footprint is the v634 technology workshop.
 if(!near(portal.normalX,1)||!near(portal.normalZ,0)||!near(portal.width,2.2)||
    !near(portal.doorX,-18.6)||!near(portal.doorZ,8)||!near(portal.x,-17.36)||!near(portal.z,8))return null;
 const cx=-22,cz=8,X=DIM.w/2,Z=DIM.front,W=DIM.sideThickness;
 const toWorld=(x,z)=>({x:cx+z,z:cz-x}),toLocal=p=>({x:cz-p.z,z:p.x-cx});
 const world=(x1,x2,z1,z2)=>({minX:cx+z1,maxX:cx+z2,minZ:cz-x2,maxZ:cz-x1});
 const footprint=world(-X,X,-Z,Z);
 const match=rects.reduce((found,q,i)=>same(q,footprint)?found.concat(i):found,[]);
 if(match.length!==1)return null;
 const blockers=[
   world(-X,-DIM.halfWidth,Z-DIM.frontThickness,Z),
   world(DIM.halfWidth,X,Z-DIM.frontThickness,Z),
   world(-X,-X+W,-Z,Z),world(X-W,X,-Z,Z),
   world(-X,X,-Z,-Z+DIM.rearThickness)
 ];
 // Eight real 320mm truss sockets protrude inward past the side wall,
 // so the camera cannot walk through them when examining the installation.
 for(const x of [-4.36,4.36])for(const z of [-2.55,-.85,.85,2.55]){
  blockers.push(world(x-.16,x+.16,z-.145,z+.145));
 }
 // Fixed v634 water desk from the measured 1.418 × .699 m worktop, itself
 // at (−.12,−.65). Its front timer selector extends to the same Z envelope.
 const bench=world(-.829,.589,-.9995,-.3005);
 blockers.push(bench);
 // Grounded mortise specimen display is separate from the active water lesson.
 blockers.push(world((1.73+4.12)/2-.6385,(1.73+4.12)/2+.6385,1.82-.292,1.82+.292));
 const collision=Object.freeze(rects.flatMap((q,i)=>i===match[0]?blockers.map(safe):[q]));
 const door=safe({x:portal.doorX,z:portal.doorZ,width:2.2,height:2.55,
  minZ:cz-DIM.halfWidth,maxZ:cz+DIM.halfWidth,
  playerMinZ:cz-DIM.halfWidth+radius,playerMaxZ:cz+DIM.halfWidth-radius});
 function classify(pos){
  if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.z))return 'outside';
  const p=toLocal(pos);
  if(Math.abs(p.x)>X+radius||p.z< -Z-radius||p.z>Z+radius)return 'outside';
  if(p.z>=Z-DIM.frontThickness-radius){
   return Math.abs(p.x)<=DIM.halfWidth-radius+1e-8?'doorway':'outside';
  }
  return Math.abs(p.x)<=X-W-radius+1e-8&&p.z>=-Z+DIM.rearThickness+radius-1e-8?'inside':'outside';
 }
 const workPoint=safe(toWorld(-.12,.23));
 return Object.freeze({rects:collision,originalRect:safe(footprint),door,bench:safe(bench),workPoint,toLocal,toWorld,classify});
}
return Object.freeze({build,dimensions:DIM});
});
