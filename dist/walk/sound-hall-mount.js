/* Existing silent digital-wave apparatus in the actual physics pavilion.
 * The host owns the renderer and station UI. No audio backend or clock.
 * Same-scene virtual exhibit scale; no physical-device measurements. */
(function(g,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSoundHallMount=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,D=F({x:1.65,z:-2.55,sx:1.65,sz:-1.15,scale:.15,yaw:50*Math.PI/180});
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const within=(o,root)=>{for(let p=o;p;p=p.parent)if(p===root)return true;return false;};
const shown=o=>{if(!o)return false;for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
const hallOf=o=>{for(let p=o;p;p=p.parent)if(p.name==='physics pavilion')return p;return null;};
const intersects=(a,b)=>a.minX<b.maxX-1e-9&&a.maxX>b.minX+1e-9&&a.minZ<b.maxZ-1e-9&&a.maxZ>b.minZ+1e-9;
function install({T,scene,prism,lens,circuit,buoy,pendulum,cart,incline,Core,Instrument,Diagram,Factory,tableFactory,motion,bounds,radius=.38}={}){
 const peers=[prism,lens,circuit?.station,buoy?.station,pendulum?.station,cart?.station,incline?.station],hall=hallOf(prism?.stage?.root),old=prism?.door;
 if(!T?.Group||!T?.Box3||!hall||!within(hall,scene)||!shown(hall)||!Array.isArray(old?.rects)||
  !Core?.solve||!Instrument?.create||!Diagram?.render||!Factory?.create||!tableFactory?.build||!motion?.step||
  ![bounds?.minX,bounds?.maxX,bounds?.minZ,bounds?.maxZ].every(Number.isFinite)||!(radius>0&&radius<1)||
  peers.some(r=>!r||r.door!==old||hallOf(r.stage?.root)!==hall||hallOf(r.anchor)!==hall||!shown(r.stage.root)||!shown(r.anchor)))return null;
 if(hall.getObjectByName('sound waves | silent digital lab table'))return null;
 const owners=peers.filter(r=>Object.getOwnPropertyDescriptor(r,'door')?.writable===true);
 if(!owners.includes(prism)||peers.some(r=>!owners.includes(r)&&typeof Object.getOwnPropertyDescriptor(r,'door')?.get!=='function'))return null;
 const refs=peers.map(r=>({r,body:r.stage.root,bodyParent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}));
 let table=null,model=null,carrier=null,anchor=null,door=null,dead=false,footprint=null,seat=null;
 const clean=()=>{model?.dispose();table?.dispose();};const fail=()=>{clean();return null;};
 const V=(...x)=>new T.Vector3(...x);
 function localBox(thing,ref){ref.updateWorldMatrix(true,false);const inv=ref.matrixWorld.clone().invert(),bb=new T.Box3();thing.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes.position)return;const a=o.geometry.attributes.position,m=inv.clone().multiply(o.matrixWorld),v=V();for(let i=0;i<a.count;i++)bb.expandByPoint(v.fromBufferAttribute(a,i).applyMatrix4(m));});return bb;}
 const free=(p,rects)=>point(p)&&old.classify(p)==='inside'&&!rects.some(b=>p.x>b.minX-radius-.04+1e-8&&p.x<b.maxX+radius+.04-1e-8&&p.z>b.minZ-radius-.04+1e-8&&p.z<b.maxZ+radius+.04-1e-8);
 function step(a,b,rects){if(!free(a,rects)||!free(b,rects))return false;let prev=a,n=Math.max(1,Math.ceil(dist(a,b)/.06));for(let i=1;i<=n;i++){
  const t={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},actual=motion.step(prev,{dx:t.x-prev.x,dz:t.z-prev.z},rects,bounds,radius+.04);
  if(!free(t,rects)||dist(t,actual)>1e-7)return false;prev=actual;
 }return true;}
 const via=[[0,2.55],[0,1.34],[0,1.05],[0,.75],[0,.35],[0,-.14],[-1.55,-.14],[-1.55,.75],[-2.05,.48],[-3.9,.48],[-2.85,-.39],[-2.85,.30],[-2.1,-.39],[1.24,2.40],[1.24,1.34],[1.24,1.05],[1.24,.75],[1.24,-.39],[1.55,-.90],[1.65,-1.15],[1.4,-1.02]].map(p=>old.toWorld(...p));
 function route(a,b,rects){
  if(!free(a,rects)||!free(b,rects))return null;const nodes=[a,...via.filter(p=>free(p,rects)),b],last=nodes.length-1,distances=Array(nodes.length).fill(Infinity),prev=Array(nodes.length).fill(-1),seen=new Set();distances[0]=0;
  while(seen.size<nodes.length){let i=-1,best=Infinity;for(let k=0;k<nodes.length;k++)if(!seen.has(k)&&distances[k]<best){i=k;best=distances[k];}if(i<0)return null;
   if(i===last){const out=[];while(i>0){out.unshift(F({...nodes[i]}));i=prev[i];}return F(out);}seen.add(i);
   for(let j=1;j<nodes.length;j++){if(seen.has(j))continue;const d=distances[i]+dist(nodes[i],nodes[j]);if(d<distances[j]&&step(nodes[i],nodes[j],rects)){distances[j]=d;prev[j]=i;}}
  }return null;
 }
 try{
  table=tableFactory.build(T,hall,{x:D.x,z:D.z,floorY:0,yaw:0});if(!table)return null;
  table.root.name='sound waves | silent digital lab table';footprint=table.collisionBounds();seat=F(old.toWorld(D.sx,D.sz));
  if(!footprint||old.rects.some(r=>intersects(r,footprint)))return fail();
  const rects=F([...old.rects,footprint]),entrance=F(old.toWorld(0,2.55));
  if(!free(seat,rects)||[...peers.map(r=>r.view),entrance].some(p=>!route(p,seat,rects)||!route(seat,p,rects)))return fail();
  model=Factory.create({T,Core,Instrument,Diagram});if(!model)return fail();
  carrier=new T.Group();carrier.name='original silent digital waveform | uniform display datum';carrier.rotation.y=D.yaw;carrier.scale.setScalar(D.scale);table.root.add(carrier);
  if(!model.attach(carrier))return fail();hall.updateWorldMatrix(true,true);
  const deck=localBox(table.deck,table.root),body=localBox(model.root,table.root),center=body.getCenter(V());
  carrier.position.set(-center.x,deck.max.y-body.min.y,-center.z);hall.updateWorldMatrix(true,true);
  const ext=localBox(model.root,table.root);
  if(ext.isEmpty()||ext.min.y<deck.max.y-1e-8||ext.min.x<deck.min.x+.013||ext.max.x>deck.max.x-.013||ext.min.z<deck.min.z+.013||ext.max.z>deck.max.z-.013)return fail();
  const feet=[];model.root.traverse(o=>{if(o.isMesh&&['sound-wave-speaker-foot','sound-wave-mic-rubber-pad'].includes(o.name))feet.push(o);});if(feet.length!==8)return fail();
  // The original four pickup's virtual rubber bottoms are .0055 model
  // units higher than the original source's four bottoms. Extend the
  // existing soft pad downward in this hall assembly only, preserving its
  // original upper seat and all instrument/source/measurement coordinates.
  // Both independent donor files remain byte-identical. No physical-device
  // specification or real-world apparatus construction is represented.
  const pickPads=feet.filter(f=>f.name==='sound-wave-mic-rubber-pad');if(pickPads.length!==4)return fail();
  const topDatums=[];
  for(const f of pickPads){
   const b=localBox(f,table.root),gap=b.min.y-deck.max.y;f.geometry.computeBoundingBox();const G=f.geometry.boundingBox;
   if(!(gap>.0008&&gap<.00085)||!G||G.max.y<=G.min.y||f.rotation.x!==0||f.rotation.z!==0||f.scale.y<=0)return fail();
   const oldY=f.scale.y,nextY=oldY+gap/(D.scale*(G.max.y-G.min.y));topDatums.push([f,b.max.y]);
   f.scale.y=nextY;f.position.y+=(oldY-nextY)*G.max.y;
  }
  hall.updateWorldMatrix(true,true);
  const contacts=F(feet.map(f=>F({name:f.name,gap:localBox(f,table.root).min.y-deck.max.y})));
  if(contacts.some(f=>Math.abs(f.gap)>1e-8)||topDatums.some(([f,y])=>Math.abs(localBox(f,table.root).max.y-y)>1e-8))return fail();
  anchor=new T.Object3D();anchor.name='silent wave instrument observation centre';anchor.position.copy(ext.getCenter(V()));table.root.add(anchor);
  door=F({...old,rects});for(const r of owners)r.door=door;
  if(!peers.every(r=>r.door===door)){for(const r of owners)if(r.door===door)r.door=old;return fail();}
  function healthy(){const live=prism.door;return !dead&&table.root.parent===hall&&carrier.parent===table.root&&anchor.parent===table.root&&shown(table.root)&&within(model.root,carrier)&&
   model.root.parent===carrier&&shown(model.root)&&!model.isDisposed()&&live?.toWorld===old.toWorld&&live.toLocal===old.toLocal&&live.classify===old.classify&&Array.isArray(live.rects)&&live.rects.includes(footprint)&&
   refs.every(({r,body,anchor,bodyParent,anchorParent})=>r.door===live&&r.stage.root===body&&body.parent===bodyParent&&r.anchor===anchor&&anchor.parent===anchorParent&&within(body,scene)&&within(anchor,scene));}
  function plan(a,b=seat){return healthy()?route(a,b,prism.door.rects):null;}
  function dispose(){if(dead)return false;const live=prism.door;if(!peers.every(r=>r.door===live)||live?.toWorld!==old.toWorld||live.toLocal!==old.toLocal||live.classify!==old.classify||!live.rects?.includes(footprint))return false;
   const rest=live===door?old:F({...live,rects:F(live.rects.filter(x=>x!==footprint))});for(const r of owners)r.door=rest;dead=true;clean();return true;}
  return F({table,carrier,anchor,model,seat,footprint,contacts,peers:F(peers),hall,get door(){return prism.door;},healthy,plan,dispose});
 }catch(e){for(const r of owners)if(r.door===door)r.door=old;clean();throw e;}
}
return F({install,placement:D});
});
