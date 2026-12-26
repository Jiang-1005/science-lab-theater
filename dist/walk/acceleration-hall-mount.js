/* Original acceleration apparatus at the rear of the existing physics hall.
 * Physical mount and the stock solver's current frame. No private clock or data collection.
 * All donor coordinates remain in its own metres; the uniform exhibition scale is 1:2. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAccelerationHallMount=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,D=freeze({x:-1.50,z:-2.52,scale:.5,deck:.84,sole:-.17,halfW:1.2315,halfD:.195,seatX:-1.55,seatZ:-.14});
const hallOf=o=>{for(let n=o;n;n=n.parent)if(n.name==='physics pavilion')return n;return null;};
const belongs=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
const intersects=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
function install({T,scene,prism,lens,circuit,buoy,pendulum,core,donor,renderer,canvas,makeCanvas,scope,radius=.38}={}){
 const peers=[prism,lens,circuit?.station,buoy?.station,...(pendulum?.station?[pendulum.station]:[])],
   hall=hallOf(prism?.stage?.root),old=prism?.door;
 if(!T?.Group||!hall||!belongs(hall,scene)||!Array.isArray(old?.rects)||typeof scope!=='function'||
    !core?.solve||!donor?.createApparatus||renderer?.domElement!==canvas||typeof makeCanvas!=='function'||
    peers.some(r=>!r||r.door!==old||hallOf(r.stage?.root)!==hall||hallOf(r.anchor)!==hall||!shown(r.stage.root)||!shown(r.anchor)))return null;
 if(hall.getObjectByName('acceleration rear rail | open exhibition mount'))return null;
 const worldRect=(x,z,w,d)=>{const pts=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([i,j])=>old.toWorld(x+i*w,z+j*d));
   return freeze({minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minZ:Math.min(...pts.map(p=>p.z)),maxZ:Math.max(...pts.map(p=>p.z))});};
 const footprint=worldRect(D.x,D.z,D.halfW,D.halfD),
   reserved=worldRect(-2.85,-1.55,.5,.35),seat=freeze(old.toWorld(D.seatX,D.seatZ));
 const colliders=[...old.rects,footprint];
 function clear(p,rs=colliders){
   return point(p)&&old.classify(p)==='inside'&&!rs.some(b=>p.x>b.minX-radius-.04&&p.x<b.maxX+radius+.04&&p.z>b.minZ-radius-.04&&p.z<b.maxZ+radius+.04);
 }
 // The pending west pendulum position is reserved for a separate line.
 // It is checked here but never installed as an invisible physical blocker.
 if(old.rects.some(r=>intersects(footprint,r))||intersects(footprint,reserved)||!clear(seat,[...colliders,reserved])||
   peers.some(r=>!clear(r.view)))return null;
 const holder=new T.Group();holder.name='acceleration rear rail | open exhibition mount';holder.position.set(D.x,0,D.z);
 const stand=new T.Group();stand.name='Acceleration school rail | twin open steel bearings';holder.add(stand);
 const carrier=new T.Group();carrier.name='Original acceleration rail | uniform half-scale metre datum';carrier.position.set(-2*D.scale,D.deck-D.sole*D.scale,0);
 carrier.scale.setScalar(D.scale);holder.add(carrier);
 const anchor=new T.Object3D();anchor.name='acceleration rail physical overview centre';anchor.position.set(2,.08,0);carrier.add(anchor);
 const assets=new Set(),keep=x=>{assets.add(x);return x;};let model=null,door=null,dead=false,pending=null,submitted=null,frame=null,vectorsOn=false;
 const refs=peers.map(r=>({r,body:r.stage.root,parent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}));
 const material=(color,roughness,metalness)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
 const geom=new Map();
 function box(name,w,h,d,x,y,z,m){
   const key=[w,h,d].join('|');if(!geom.has(key))geom.set(key,keep(new T.BoxGeometry(w,h,d)));
   const p=new T.Mesh(geom.get(key),m);p.name=name;p.position.set(x,y,z);
   p.castShadow=true;p.receiveShadow=true;stand.add(p);return p;
 }
 function cleanup(){
   holder.removeFromParent();model?.dispose();for(const a of assets)a.dispose?.();assets.clear();geom.clear();holder.clear();
 }
 function revoke(){pending=submitted=null;}
 try{
   const rail=material(0x405958,.52,.49),rim=material(0x9faeaa,.39,.60),foot=material(0x263b40,.86,.03),pin=material(0x667d79,.50,.55);
   // The exact donor rubber pad bottom lies at y=.84. Both entire narrow
   // beam tops meet all seven pads per rail without blocking its central
   // undercarriage or the down-hanging paired readout markers.
   for(const z of [-.09,.09]){
     box('continuous external narrow bearing',2.302,.04,.0245,0,.820,z,rail);
     for(const x of [-1.1555,1.1555])box('flush bearing end cap',.009,.04,.0245,x,.820,z,rim);
     for(const x of [-1.115,-.40,.395,1.115]){
       box('grounded elastomer sole',.062,.009,.054,x,.0045,z,foot);
       box('levelling shoe load spreader',.055,.008,.047,x,.013,z,rim);
       box('recessed levelling socket',.020,.019,.019,x,.0265,z,pin);
       box('slender solid steel post',.028,.756,.029,x,.414,z,rail);
       box('flush beam-seat connection',.038,.008,.042,x,.796,z,pin);
     }
   }
   // Low cross-ties stiffen the open stand; nothing spans the donor rail
   // deck or hangs next to its actual physical side rulers.
   for(const x of [-1.115,1.115])box('low end cross-tie',.024,.026,.151,x,.183,0,rail);
   for(const z of [-.09,.09])for(const [a,b] of [[-1.115,-.40],[-.40,.395],[.395,1.115]])
     box('low longitudinal tie',b-a-.028,.025,.018,(a+b)/2,.183,z,rail);
   model=donor.createApparatus({THREE:T,mount:carrier,makeCanvas,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
   frame=core.solve(core.defaults,0);
   // A still, actual source-solved apparatus is all this phase introduces.
   // Do not mint the optional reader pair or claim a measured position;
   // the original independent experiment retains its own observations.
   if(!model||!frame?.ok||!model.applyFrame(frame,{showVectors:false,observedFlags:null,recording:false})){cleanup();return null;}
   if(!['x','time','v','a'].every(k=>model.root.userData[k]===frame[k])||
      model.root.userData.mass!==frame.params.mass||model.root.userData.force!==frame.params.force){cleanup();return null;}
   // Both arrow captions are non-interactive annotations. The Three
   // Raycaster normally visits hidden Sprites even under hidden groups.
   // Do not burden unrelated optical/biology picks or require a Sprite
   // camera for these parked stock labels. The donor meshes, materials,
   // ink, geometry, draw methods and independent page remain unchanged.
   model.vectors.traverse(o=>{
     if(o.isSprite&&(o.name==='force-vector-label'||o.name==='velocity-vector-label'))o.raycast=()=>{};
   });
   hall.add(holder);hall.updateWorldMatrix(true,true);
   // Physically verify the erected mount fits the registered footprint in
   // actual world coordinates (not a screen-plane or an assumed table).
   const ext=new T.Box3();holder.traverseVisible(o=>{
     if(!o.isMesh||!o.geometry||!([].concat(o.material||[]).some(m=>m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false)))return;
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();ext.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
   });
   if(ext.min.x<footprint.minX-1e-6||ext.max.x>footprint.maxX+1e-6||
      ext.min.z<footprint.minZ-1e-6||ext.max.z>footprint.maxZ+1e-6){cleanup();return null;}
   door=freeze({...old,rects:freeze(colliders)});
   for(const p of peers)p.door=door;
   function healthy(){
     const hull=prism.door;
     return !dead&&holder.parent===hall&&carrier.parent===holder&&anchor.parent===carrier&&model.root.parent===carrier&&
       belongs(hall,scene)&&shown(model.root)&&refs.every(({r,body,parent,anchor,anchorParent})=>r.door===hull&&r.stage.root===body&&body.parent===parent&&r.anchor===anchor&&anchor.parent===anchorParent)&&
       Array.isArray(hull?.rects)&&hull.toWorld===old.toWorld&&hull.toLocal===old.toLocal&&
       door.rects.every(a=>hull.rects.includes(a)||hull.rects.some(b=>b.minX<=a.minX+1e-9&&b.maxX>=a.maxX-1e-9&&b.minZ<=a.minZ+1e-9&&b.maxZ>=a.maxZ-1e-9));
   }
   const pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
   function sameFrame(){
     const s=model.root.userData;
     return s.x===frame.x&&s.time===frame.time&&s.v===frame.v&&s.a===frame.a&&s.mass===frame.params.mass&&
       s.force===frame.params.force&&s.status===frame.status&&s.terminal===frame.terminal&&model.cart.position.x===frame.x&&
       model.cartIndex.userData.worldX===frame.x;
   }
   // The hall runtime is the sole owner of playback time. This method
   // preserves the one actual original apparatus and accepts only a live
   // source-solved frame; no copied ruler, second renderer or measurement.
   function apply(q,previous=null,showVectors=vectorsOn){
     if(!healthy()||!q?.ok||!q.params||!core.validate(q.params).ok||typeof showVectors!=='boolean')return false;
     revoke();
     if(!model.applyFrame(q,{showVectors,observedFlags:null,recording:!!previous,previousSubmitted:previous}))return false;
     frame=q;vectorsOn=showVectors;return sameFrame();
   }
   function context(){
     const s=scope();
     if(!peers.includes(s?.room)||s.hidden||s.busy||s.renderer!==renderer||s.scene!==scene||
        renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
        !healthy()||!sameFrame())return null;
     const gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;
     if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||
        ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(v=>Number.isFinite(v)&&v>0))return null;
     return {gl,seq,extent:[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight]};
   }
   function prepare(camera){
     revoke();const c=context();if(!c||!camera?.isCamera)return null;
     // Current-state draw token only. No measurement authority, no input,
     // no claim that the apparatus is actually in the visitor's viewport.
     camera.updateWorldMatrix(true,false);
     pending=freeze({frame,c,camera,pose:freeze(pose(camera))});return pending;
   }
   function present(ticket){
     const c=context();
     if(!ticket||ticket!==pending||!c||c.gl!==ticket.c.gl||c.seq!==ticket.c.seq+1||!equal(c.extent,ticket.c.extent)||
        !(renderer.info?.render?.triangles>0)||!equal(pose(ticket.camera),ticket.pose)){revoke();return false;}
     submitted=freeze({frame,gl:c.gl,seq:c.seq,extent:freeze(c.extent.slice()),camera:ticket.camera,pose:ticket.pose,measurement:false});pending=null;return true;
   }
   function dispose(){
     if(dead)return false;dead=true;revoke();
     const hull=prism.door;
     if(hull===door){for(const p of peers)if(p.door===door)p.door=old;}
     else if(hull?.rects?.includes(footprint)&&hull.toWorld===old.toWorld&&refs.every(a=>a.r.door===hull)){
       // Preserve later independently mounted furniture. This removes
       // only our exact collision object, never a covering rectangle.
       const remainder=freeze({...hull,rects:freeze(hull.rects.filter(r=>r!==footprint))});
       for(const p of peers)p.door=remainder;
     }
     cleanup();return true;
   }
   return freeze({holder,stand,carrier,anchor,model,door,footprint,seat,get frame(){return frame;},get vectorsOn(){return vectorsOn;},core,apply,healthy,prepare,present,revoke,dispose,
     get submission(){const c=context();return c&&submitted&&c.gl===submitted.gl&&c.seq===submitted.seq&&
       equal(c.extent,submitted.extent)&&equal(pose(submitted.camera),submitted.pose)?submitted:null;}});
 }catch(e){for(const p of peers)if(p.door===door)p.door=old;cleanup();throw e;}
}
return freeze({install});
});
