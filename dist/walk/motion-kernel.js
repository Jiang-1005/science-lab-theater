(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ScienceWalkMotion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const WORLD=Object.freeze({minX:-48,maxX:48,minZ:-48,maxZ:48});
  const finite=(n,d)=>Number.isFinite(n)?n:d;
  const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
  function step(position,delta,rects=[],bounds=WORLD,radius=.38){
    if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return {x:0,z:0};
    if(!delta||!Number.isFinite(delta.dx)||!Number.isFinite(delta.dz))return {x:position.x,z:position.z};
    const r=Number.isFinite(radius)&&radius>=0?radius:.38;
    const raw=bounds||WORLD;
    const minX=finite(raw.minX,WORLD.minX)+r,maxX=finite(raw.maxX,WORLD.maxX)-r,
      minZ=finite(raw.minZ,WORLD.minZ)+r,maxZ=finite(raw.maxZ,WORLD.maxZ)-r;
    if(minX>maxX||minZ>maxZ)return {x:position.x,z:position.z};
    const p={x:limit(position.x,minX,maxX),z:limit(position.z,minZ,maxZ)};
    const boxes=(Array.isArray(rects)?rects:[]).flatMap(q=>{
      if(!q||!Number.isFinite(q.minX)||!Number.isFinite(q.maxX)||!Number.isFinite(q.minZ)||!Number.isFinite(q.maxZ)
        ||q.minX>q.maxX||q.minZ>q.maxZ)return [];
      return [{minX:q.minX-r,maxX:q.maxX+r,minZ:q.minZ-r,maxZ:q.maxZ+r}];
    });
    // Bound path to stage extent and divide diagonal movement into short sweeps.
    // Each axis clips to the first crossed face so even a very thin wall cannot be skipped.
    const dx=limit(delta.dx,minX-maxX,maxX-minX),dz=limit(delta.dz,minZ-maxZ,maxZ-minZ);
    const n=Math.max(1,Math.min(2048,Math.ceil(Math.hypot(dx,dz)/.16)));
    const ux=dx/n,uz=dz/n;
    function sweep(axis,d,lo,hi){
      if(!d)return;
      const v=p[axis],other=p[axis==='x'?'z':'x'];
      const [a,b,c,e]=axis==='x'?['minX','maxX','minZ','maxZ']:['minZ','maxZ','minX','maxX'];
      let next=limit(v+d,lo,hi);
      for(const q of boxes){
        // Tangency is allowed, so a player already touching a wall can slide along it.
        if(other<=q[c]||other>=q[e])continue;
        if(d>0&&v<=q[a]&&next>q[a])next=q[a];
        else if(d<0&&v>=q[b]&&next<q[b])next=q[b];
      }
      p[axis]=next;
    }
    for(let i=0;i<n;i++){
      sweep('x',ux,minX,maxX);
      sweep('z',uz,minZ,maxZ);
    }
    return p;
  }
  // Coordinates are world X/Z. These points should be in walkable space:
  // pass a marker in front of a doorway, rather than the centre of a solid wall.
  function portalAt(position,portals,maximum=2.7){
    if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z)
      ||!Array.isArray(portals)||!Number.isFinite(maximum)||maximum<0)return null;
    let found=null,best=maximum*maximum;
    for(const q of portals){
      if(!q||q.accessible===false||q.enabled===false||q.disabled===true
        ||!Number.isFinite(q.x)||!Number.isFinite(q.z))continue;
      const dist=(q.x-position.x)**2+(q.z-position.z)**2;
      if(dist>best||(found&&dist===best))continue;
      best=dist;found=q;
    }
    return found;
  }
  return Object.freeze({step,portalAt});
});
