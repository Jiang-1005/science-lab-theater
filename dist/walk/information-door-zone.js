(function(g,f){'use strict';
 const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInformationDoor=api;
})(globalThis,function(){'use strict';
 const m=Object.freeze({cx:0,cz:23,w:10.8,d:6.1,front:3.05,halfWidth:1.1,height:2.55,wall:.24,releaseZ:3.72});
 const fields=['minX','maxX','minZ','maxZ'],physical=new WeakSet();
 const near=(a,b)=>Math.abs(a-b)<1e-6,freeze=Object.freeze;
 const toWorld=(x,z)=>({x:m.cx-x,z:m.cz-z}),toLocal=p=>({x:m.cx-p.x,z:m.cz-p.z});
 const world=(x1,x2,z1,z2)=>({minX:m.cx-x2,maxX:m.cx-x1,minZ:m.cz-z2,maxZ:m.cz-z1});
 // This must run immediately after the standalone physical shell builder,
 // before sign/furnishing attachment and before campus surface batching.
 // Title/portal metadata or the generic closed façade cannot certify access.
 function certifyShell(s){
  const root=s?.root,host=root?.parent,p=s?.door;
  if(!root||!host||host.children.length!==1||host.children[0]!==root||
    root.name!=='Information Technology Pavilion | daylight instrument workshop'||
    !near(s.footprint?.w,m.w)||!near(s.footprint?.d,m.d)||!near(p?.x,0)||!near(p?.z,m.front)||
    !near(p?.width,2.2)||!near(p?.height,m.height)||!root.getObjectByName)return null;
  root.updateWorldMatrix(true,false);
  const a=root.matrixWorld?.elements;
  if(!a||!a.every((x,i)=>near(x,[-1,0,0,0,0,1,0,0,0,0,-1,0,0,0,23,1][i])))return null;
  const back=root.getObjectByName('solid spanning door backing');
  const realLiner=root.getObjectByName('true doorway metal reveal outside 2.20m clearance');
  const li=realLiner?.geometry?.parameters,bl=back?.geometry?.parameters;
  if(!realLiner?.isMesh||!back?.isMesh||!li||!bl||
     !near(Math.abs(realLiner.position.x)-li.width/2,1.106)||
     !near(back.position.y-bl.height/2,m.height)||!near(bl.width,2.2)||
     !near(bl.depth,m.wall)||!root.getObjectByName('one outward front exhibit glazing')||
     !root.getObjectByName('one outward side exhibit glazing'))return null;
  const proof=freeze({name:'v645 information physical replacement R2',doorWidth:2.2,doorHeight:m.height});physical.add(proof);
  return proof;
 }
 function build(portal,rects,{radius=.38,shellWitness}={}){
  if(!physical.has(shellWitness)||!portal||portal.id!=='information'||!Array.isArray(rects)||!(radius>=0&&radius<m.halfWidth)||
     !near(portal.normalZ,-1)||!near(portal.normalX,0)||!near(portal.width,2.2)||
     !near(portal.x,0)||!near(portal.z,18.71)||!near(portal.doorX,0)||!near(portal.doorZ,19.95))return null;
  const X=m.w/2,Z=m.front,D=m.wall;
  const footprint=world(-X,X,-Z,Z),hits=rects.flatMap((q,i)=>q&&fields.every(k=>near(q[k],footprint[k]))?[i]:[]);
  if(hits.length!==1)return null;
  const sides=[
   world(-X,-m.halfWidth,Z-D,Z),world(m.halfWidth,X,Z-D,Z),
   world(-X,-X+D,-Z+D,Z-D),world(X-D,X,-Z+D,Z-D),world(-X,X,-Z,-Z+D),
   world(-1.348,-1.108,Z-.223,Z+.097),world(1.108,1.348,Z-.223,Z+.097),
   world(-5.28,-1.34,Z-.022,Z+.021), // porcelain outer cassette projection
   world(1.6825,4.5375,Z-.249,Z+.041), // the front exhibit window's real sill projection
   world(X-.249,X+.041,-1.8975,.7175) // side exhibit window remains a solid physical boundary
  ];
  const sensorBench=freeze(world(-1.12,1.62,-2.3625,-1.5375)); // actual integrated 2.74 x .825 m tabletop
  const pulseBench=freeze(world(2.88,4.24,.3115,.8285));
  sides.push(sensorBench,pulseBench);
  const collision=freeze(rects.flatMap((q,i)=>i===hits[0]?sides.map(freeze):[q]));
  const door=freeze({x:portal.doorX,z:portal.doorZ,width:2.2,height:m.height,
     minX:m.cx-m.halfWidth,maxX:m.cx+m.halfWidth,
     playerMinX:m.cx-m.halfWidth+radius,playerMaxX:m.cx+m.halfWidth-radius});
  function classify(p){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return 'outside';
   const a=toLocal(p);
   if(a.z>=Z-D-radius&&a.z<=Z+.097+radius&&Math.abs(a.x)<=m.halfWidth-radius+1e-8)return 'doorway';
   return a.z<Z-D-radius&&a.z>=-Z+D+radius-1e-8&&Math.abs(a.x)<=X-D-radius+1e-8?'inside':'outside';
  }
  const approach=freeze([freeze(toWorld(0,1.72))]),workPoint=freeze(toWorld(.25,2.34)),narrowPoint=freeze(toWorld(.25,2.34));
  return freeze({rects:collision,originalRect:freeze(footprint),door,sensorBench,pulseBench,approach,workPoint,narrowPoint,releaseZ:m.releaseZ,toWorld,toLocal,classify});
 }
 return freeze({certifyShell,build,dimensions:m});
});
