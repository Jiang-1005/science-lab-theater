(function(g,f){'use strict';
 const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHallDoor=api;
})(globalThis,function(){'use strict';
 const m=Object.freeze({cx:0,cz:-23,w:13,d:8,front:4,halfWidth:1.1,height:2.55,wall:.28,releaseZ:4.58});
 const fields=['minX','maxX','minZ','maxZ'],physical=new WeakSet();
 const near=(a,b)=>Math.abs(a-b)<1e-6,freeze=Object.freeze;
 const toWorld=(x,z)=>({x:m.cx+x,z:m.cz+z}),toLocal=p=>({x:p.x-m.cx,z:p.z-m.cz});
 const world=(x1,x2,z1,z2)=>({minX:m.cx+x1,maxX:m.cx+x2,minZ:m.cz+z1,maxZ:m.cz+z2});
 // Call after the authentic 3D shell is built on the empty actual campus
 // hall group, before exhibits/signs and before campus static batching.
 function certifyShell(s){
  const root=s?.root,host=root?.parent,p=s?.door;
  if(!root||!host||host.children.length!==1||host.children[0]!==root||
    root.name!=='Science Hall | limestone natural-history gallery and low octagonal lantern'||
    !near(s.footprint?.w,m.w)||!near(s.footprint?.d,m.d)||!near(p?.x,0)||!near(p?.z,m.front)||
    !near(p?.width,2.2)||!near(p?.height,m.height)||!root.getObjectByName)return null;
  root.updateWorldMatrix(true,false);
  const a=root.matrixWorld?.elements;
  if(!a||!a.every((x,i)=>near(x,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,-23,1][i])))return null;
  const back=root.getObjectByName('central solid limestone door backing');
  const liner=root.getObjectByName('true entrance jamb outside 2.2m clear portal');
  const lintel=root.getObjectByName('structural central door lintel');
  const floor=root.getObjectByName('buried interior slab below the plaza');
  const slab=root.getObjectByName('true octagonal roof-hole slab');
  const li=liner?.geometry?.parameters,bl=back?.geometry?.parameters;
  if(!li||!bl||!lintel?.isMesh||!floor?.isMesh||
     !near(Math.abs(liner.position.x)-li.width/2,1.1015)||
     !near(back.position.y-bl.height/2,m.height)||!near(bl.width,2.2)||!near(bl.depth,m.wall)||
     !near(lintel.position.y-lintel.geometry.parameters.height/2,2.549)||
     !near(floor.position.y+floor.geometry.parameters.height/2,-.009)||
     slab?.geometry?.parameters?.shapes?.holes?.length!==1||
     root.children.filter(o=>o.name==='one outward glazed inclined skylight field').length!==8)return null;
  const proof=freeze({name:'v646 science hall physical shell',doorWidth:2.2,nominalHeight:m.height,lintelUnderside:2.549});
  physical.add(proof);return proof;
 }
 function build(portal,rects,{radius=.38,shellWitness,benchBounds=null}={}){
  if(!physical.has(shellWitness)||!portal||portal.id!=='science'||!Array.isArray(rects)||!(radius>=0&&radius<m.halfWidth)||
     !near(portal.normalZ,1)||!near(portal.normalX,0)||!near(portal.width,2.2)||
     !near(portal.x,0)||!near(portal.z,-17.76)||!near(portal.doorX,0)||!near(portal.doorZ,-19))return null;
  const X=m.w/2,Z=m.front,D=m.wall;
  const footprint=world(-X,X,-Z,Z),hits=rects.flatMap((q,i)=>q&&fields.every(k=>near(q[k],footprint[k]))?[i]:[]);
  if(hits.length!==1)return null;
  const sides=[
   world(-X,-m.halfWidth,Z-D,Z+.026),world(m.halfWidth,X,Z-D,Z+.026),
   world(-X,-X+D,-Z+D,Z-D),world(X-D,X,-Z+D,Z-D),world(-X,X,-Z,-Z+D),
   world(-1.355,-1.105,Z-.223,Z+.127),world(1.105,1.355,Z-.223,Z+.127),
   world(-5.615,-1.725,Z-.261,Z+.059),world(1.725,5.615,Z-.261,Z+.059),
   world(-X-.056,-X+.264,-1.535,1.285),world(X-.264,X+.056,-1.535,1.285)
  ];
  let bench=null;
  if(benchBounds){
   const {minX,maxX,minZ,maxZ}=benchBounds;
   if(![minX,maxX,minZ,maxZ].every(Number.isFinite)||minX>=maxX||minZ>=maxZ||
      minX<=-X+D||maxX>=X-D||minZ<=-Z+D||maxZ>=Z-D-2*radius)return null;
   bench=freeze(world(minX,maxX,minZ,maxZ));sides.push(bench);
  }
  const collision=freeze(rects.flatMap((q,i)=>i===hits[0]?sides.map(freeze):[q]));
  const door=freeze({x:portal.doorX,z:portal.doorZ,width:2.2,height:2.549,
    minX:-m.halfWidth,maxX:m.halfWidth,playerMinX:-m.halfWidth+radius,playerMaxX:m.halfWidth-radius});
  function classify(p){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return 'outside';
   const a=toLocal(p);
   if(a.z>=Z-D-radius&&a.z<=Z+.127+radius&&Math.abs(a.x)<=m.halfWidth-radius+1e-8)return 'doorway';
   return a.z<Z-D-radius&&a.z>=-Z+D+radius-1e-8&&Math.abs(a.x)<=X-D-radius+1e-8?'inside':'outside';
  }
  // Manual walk/door probe only. A working lesson and view require actual mounted exhibit evidence.
  const approach=freeze([freeze(toWorld(0,2.50))]);
  return freeze({rects:collision,originalRect:freeze(footprint),door,bench,approach,releaseZ:m.releaseZ,toWorld,toLocal,classify});
 }
 // This roster is for one mounted Science Hall only. It never discovers
 // stations from the catalog or from collision boxes alone.
 function benchRouting({door,mounts,edges,radius=.38}={}){
  const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const inside=p=>point(p)&&door.classify(p)==='inside';
  const rect=q=>q&&fields.every(k=>Number.isFinite(q[k]))&&q.minX<q.maxX&&q.minZ<q.maxZ;
  const solids=door?.rects;
  if(typeof door?.classify!=='function'||!Array.isArray(solids)||!solids.every(rect)||
     !(Number.isFinite(radius)&&radius>0)||!Array.isArray(mounts)||!Array.isArray(edges))return null;
  const booths=new Map(),footprints=new Map(),roots=new Map();
  function descendant(node,ancestor){
   for(let p=node?.parent;p;p=p.parent)if(p===ancestor)return true;
   return false;
  }
  for(const mount of mounts){
   if(!mount)return null;
   const {station,root,footprint,shareOf}=mount,existing=footprints.get(footprint);
   if(!station||station.door!==door||station.transactionalTransfer!==true||station.name!=='科学总馆'||
      !root?.parent||!station.anchor?.getWorldPosition||!inside(station.view)||!solids.includes(footprint)||
      booths.has(station)||roots.has(root))return null;
   // An accepted child apparatus can use its authentic table's existing
   // footprint. It cannot add furniture or reuse an unrelated footprint.
   if(existing?shareOf!==existing||!descendant(root,booths.get(existing).root)||!descendant(station.anchor,root):shareOf!=null)return null;
   booths.set(station,{root,support:existing?booths.get(existing).root:null,edges:new Map()});
   if(!existing)footprints.set(footprint,station);
   roots.set(root,station);
  }
  if(booths.size<2)return null;
  for(const link of edges){
   if(!link)return null;
   const {from,to,via=[],primary=false}=link,source=booths.get(from);
   if(!source||!booths.has(to)||from===to||source.edges.has(to)||!Array.isArray(via)||!via.every(inside)||
      (primary&&[...source.edges.values()].some(e=>e.primary)))return null;
   source.edges.set(to,{via:via.map(p=>freeze({x:p.x,z:p.z})),primary});
  }
  function live(station){
   const m=booths.get(station);
   return station?.door===door&&door.rects===solids&&m?.root.parent&&(!m.support||(descendant(m.root,m.support)&&descendant(station.anchor,m.root)));
  }
  function edge(from,to){return live(from)&&live(to)?booths.get(from).edges.get(to):null;}
  function ownsHit(station,object){
   // The most specific registered physical root owns its own meshes.
   // The old table still owns its stand and anatomy, never a new sub-rig.
   for(let p=object;p;p=p.parent)if(roots.has(p))return roots.get(p)===station&&!!live(station);
   return false;
  }
  function clip(a,b,lo,hi){
   if(a===b)return a>lo&&a<hi?[-Infinity,Infinity]:null;
   const x=(lo-a)/(b-a),y=(hi-a)/(b-a);
   return x<y?[x,y]:[y,x];
  }
  function clearSegment(a,b){
   if(!inside(a)||!inside(b))return false;
   // Same open inflated X/Z walls as the installed motion kernel. Its
   // .16 m x-then-z substep can be ahead in X or behind in Z, but never
   // leaves the span between the endpoints. Either one-axis envelope
   // encloses the swept center independently.
   const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
   const stride=length?Math.min(.16,length)/length:0;
   return !solids.some(q=>{
    const x0=q.minX-radius,x1=q.maxX+radius,z0=q.minZ-radius,z1=q.maxZ+radius;
    if(Math.max(a.x,b.x)<=x0||Math.min(a.x,b.x)>=x1||Math.max(a.z,b.z)<=z0||Math.min(a.z,b.z)>=z1)return false;
    const hits=(x,z)=>x&&z&&Math.max(0,x[0],z[0])<Math.min(1,x[1],z[1]);
    const rawX=clip(a.x,b.x,x0,x1),rawZ=clip(a.z,b.z,z0,z1);
    return hits(clip(a.x,b.x,x0-Math.max(0,dx)*stride,x1+Math.max(0,-dx)*stride),rawZ)&&
      hits(rawX,clip(a.z,b.z,z0-Math.max(0,-dz)*stride,z1+Math.max(0,dz)*stride));
   });
  }
  const others=from=>live(from)?[...booths.get(from).edges.keys()].filter(live):[];
  function isNear(from,to,pos,reach){
   return !!edge(from,to)&&point(pos)&&point(to.view)&&dist(pos,to.view)<.82&&reach(to,pos)&&clearSegment(pos,to.view);
  }
  function near(from,pos,reach){
   let result=null,best=Infinity;
   for(const station of others(from))if(isNear(from,station,pos,reach)){
    const d=dist(pos,station.view);
    if(d<best-1e-8||(Math.abs(d-best)<=1e-8&&edge(from,station).primary)){
     result=station;best=d;
    }
   }
   return result;
  }
  function plan(from,to,pos,reach){
   const e=edge(from,to),view=to?.view;
   if(!e||!inside(pos)||!inside(view)||!reach(to,view))return null;
   const route=[...e.via,{x:view.x,z:view.z}];
   for(let i=0;i<route.length;i++)if(!clearSegment(i?route[i-1]:pos,route[i]))return null;
   return route;
  }
  function next(from,pos,reach){
   let target=null,best=Infinity;
   for(const to of others(from)){
    const route=plan(from,to,pos,reach);
    if(!route)continue;
    if(edge(from,to).primary)return to; // Retain cup <-> digestion at their own benches.
    const length=route.reduce((d,p,i)=>d+dist(p,i?route[i-1]:pos),0);
    if(length<best){target=to;best=length;}
   }
   return target;
  }
  return freeze({has:r=>booths.has(r),connected:(a,b)=>!!edge(a,b),others,isNear,near,plan,next,ownsHit});
 }
 return freeze({certifyShell,build,benchRouting,dimensions:m});
});
