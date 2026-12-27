/* Native collision-table mounting and explicit same-scene observation.
 * No renderer, clock, journal, directory registration, or autonomous motion.
 * The owning hall supplies the one actual draw and current pointer ownership. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCollisionHallMount=api;})(globalThis,function(){
 'use strict';
 const F=Object.freeze,D=F({x:4,z:1.9,sx:3.0656,sz:2.5828,scale:.14,w:.4288,l:2.276,deck:.82,yaw:-Math.PI/2,nearX:3.75});
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
 const shown=o=>{for(let n=o;n;n=n.parent)if(n.visible===false)return false;return !!o;};
 const under=(o,p)=>{for(;o;o=o.parent)if(o===p)return true;return false;};
 const hallOf=o=>{for(;o;o=o.parent)if(o.name==='physics pavilion')return o;return null;};
 const overlap=(a,b)=>a.minX<b.maxX-1e-8&&a.maxX>b.minX+1e-8&&a.minZ<b.maxZ-1e-8&&a.maxZ>b.minZ+1e-8;
 const sameRect=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>Number.isFinite(a[k])&&a[k]===b[k]);
 function rect(r){return r&&['left','top','width','height'].every(k=>Number.isFinite(r[k]))&&r.width>0&&r.height>0?F({left:r.left,top:r.top,width:r.width,height:r.height,right:r.left+r.width,bottom:r.top+r.height}):null;}
 function install({T,scene,renderer,canvas,prism,peers,Core,Stage,motion,bounds,makeCanvas,scope,radius=.38}={}){
  const hall=hallOf(prism?.stage?.root),old=prism?.door;
  if(!T?.Group||!T?.OrthographicCamera||!scene?.isScene||!hall||!under(hall,scene)||!shown(hall)||
     renderer?.domElement!==canvas||!Array.isArray(peers)||peers.length!==8||new Set(peers).size!==8||!peers.includes(prism)||
     !Array.isArray(old?.rects)||typeof old.toWorld!=='function'||typeof old.classify!=='function'||
     !Core?.solve||!Stage?.createApparatus||Stage.physicalRailEnd!==7.6||Stage.cartLength!==1.2||
     typeof makeCanvas!=='function'||typeof scope!=='function'||!motion?.step||
     ![bounds?.minX,bounds?.maxX,bounds?.minZ,bounds?.maxZ].every(Number.isFinite)||!(radius>0&&radius<1)||
     peers.some(r=>!r||r.door!==old||hallOf(r.stage?.root)!==hall||hallOf(r.anchor)!==hall||!shown(r.stage.root)||!shown(r.anchor)))return null;
  if(hall.getObjectByName('collision | real scale school bench'))return null;
  const owners=peers.filter(r=>Object.getOwnPropertyDescriptor(r,'door')?.writable===true);
  if(!owners.includes(prism)||peers.some(r=>!owners.includes(r)&&typeof Object.getOwnPropertyDescriptor(r,'door')?.get!=='function'))return null;
  const V=(...p)=>new T.Vector3(...p),footCorners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>old.toWorld(D.x+a*D.w*.5,D.z+b*D.l*.5)),
   footprint=F({minX:Math.min(...footCorners.map(p=>p.x)),maxX:Math.max(...footCorners.map(p=>p.x)),minZ:Math.min(...footCorners.map(p=>p.z)),maxZ:Math.max(...footCorners.map(p=>p.z))}),
   seat=F(old.toWorld(D.sx,D.sz)),entrance=F(old.toWorld(0,2.55));
  if(old.rects.some(r=>overlap(r,footprint)))return null;
  hall.updateWorldMatrix(true,true);
  let obstructed=false;hall.traverseVisible(o=>{
   if(!o.isMesh||!o.geometry?.attributes?.position||o.name.includes('shadow'))return;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
   if(b.max.y>.001&&b.min.y<1.13&&overlap({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z},footprint))obstructed=true;
  });
  if(obstructed)return null;
  const refs=peers.map(r=>({r,root:r.stage.root,parent:r.stage.root.parent,anchor:r.anchor,ap:r.anchor.parent}));
  const free=(p,rs)=>point(p)&&old.classify(p)==='inside'&&!rs.some(b=>p.x>b.minX-radius-.04+1e-8&&p.x<b.maxX+radius+.04-1e-8&&p.z>b.minZ-radius-.04+1e-8&&p.z<b.maxZ+radius+.04-1e-8);
  const via=[[0,2.55],[0,1.34],[0,1.05],[0,.75],[0,.35],[0,-.14],[-1.55,-.14],[-1.55,.75],[-2.05,.48],[-3.9,.48],[-2.85,-.39],[-2.85,.30],[-2.1,-.39],[1.24,2.40],[1.24,1.34],[1.24,1.05],[1.24,.75],[1.24,-.39],[1.55,-.90],[1.65,-1.15],[1.4,-1.02],[1.35,2.68],[2.25,2.68],[2.60,2.65],[3.0,2.65]].map(p=>old.toWorld(...p));
  function segment(a,b,rs){if(!free(a,rs)||!free(b,rs))return false;let prev=a,n=Math.max(1,Math.ceil(dist(a,b)/.06));for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},v=motion.step(prev,{dx:q.x-prev.x,dz:q.z-prev.z},rs,bounds,radius+.04);if(!free(q,rs)||dist(q,v)>1e-7)return false;prev=v;}return true;}
  function route(a,b,rs){if(!free(a,rs)||!free(b,rs))return null;
   const ns=[a,...via.filter(p=>free(p,rs)),b],N=ns.length-1,cost=Array(ns.length).fill(Infinity),prev=Array(ns.length).fill(-1),seen=new Set();cost[0]=0;
   while(seen.size<ns.length){let i=-1,best=Infinity;for(let k=0;k<ns.length;k++)if(!seen.has(k)&&cost[k]<best){i=k;best=cost[k];}if(i<0)return null;
    if(i===N){const out=[];while(i>0){out.unshift(F({...ns[i]}));i=prev[i];}return F(out);}
    seen.add(i);for(let j=1;j<ns.length;j++){if(seen.has(j))continue;const d=cost[i]+dist(ns[i],ns[j]);if(d<cost[j]&&segment(ns[i],ns[j],rs)){cost[j]=d;prev[j]=i;}}
   }return null;
  }
  const rects=F([...old.rects,footprint]);if(!free(seat,rects)||[entrance,...peers.map(p=>p.view)].some(p=>!route(p,seat,rects)||!route(seat,p,rects)))return null;
  const holder=new T.Group();holder.name='collision | real scale school bench';holder.position.set(D.x,0,D.z);
  const assets=new Set(),keep=x=>{assets.add(x);return x;};
  const finish=(c,r,m=0)=>keep(new T.MeshStandardMaterial({color:c,roughness:r,metalness:m})),
    walnut=finish(0xd6b88e,.76),rim=finish(0x789a8a,.48,.35),steel=finish(0x405d60,.48,.36),sole=finish(0x343d3d,.80),
    geo=keep(new T.BoxGeometry());
  const B=(name,w,h,l,x,y,z,mat)=>{const o=new T.Mesh(geo,mat);o.name=name;o.scale.set(w,h,l);o.position.set(x,y,z);holder.add(o);return o;};
  const deck=B('collision bench | actual level deck',D.w,.050,D.l,0,D.deck-.025,0,walnut);
  for(const sign of [-1,1]){
   B('collision bench | long apron',.038,.095,D.l-.048,sign*(D.w*.5-.038),.7225,0,steel);
   B('collision bench | end rail',D.w-.07,.060,.035,0,.74,sign*(D.l*.5-.04),rim);
   for(const xx of [-1,1]){
    const x=xx*(D.w*.5-.056),z=sign*(D.l*.5-.12);
    B('collision bench | real level foot',.074,.030,.074,x,.015,z,sole);
    B('collision bench | steel leg',.044,.645,.044,x,.3525,z,steel);
    B('collision bench | upper leg seat',.074,.095,.075,x,.7225,z,rim);
   }
  }
  for(const x of [-.15,.15])B('collision bench | low longitudinal tie',.027,.043,D.l-.24,x,.185,0,rim);
  for(const sign of [-1,1])B('collision bench | low end tie',.30,.043,.033,0,.185,sign*(D.l*.5-.12),rim);
  const carrier=new T.Group();carrier.name='collision | uniform original metre datum';carrier.scale.setScalar(D.scale);carrier.rotation.y=D.yaw;carrier.position.y=D.deck+.5625*D.scale;holder.add(carrier);
  let model=null,door=null,dead=false,accepted=null,pending=null,painted=null,armed=null,stamp=null;
  const eye=new T.OrthographicCamera(-1,1,1,-1,.005,120),anchor=new T.Object3D();anchor.name='collision bench | physical viewing centre';anchor.position.set(0,D.deck+.39*D.scale,0);holder.add(anchor);
  function clean(){model?.dispose?.();assets.forEach(x=>x.dispose());assets.clear();holder.removeFromParent();}
  function removeDoor(){const hull=prism.door;if(hull===door){for(const r of owners)if(r.door===door)r.door=old;}
   else if(door&&hull?.rects?.includes(footprint)&&hull.toWorld===old.toWorld&&refs.every(a=>a.r.door===hull)){
    const next=F({...hull,rects:F(hull.rects.filter(x=>x!==footprint))});for(const r of owners)if(r.door===hull)r.door=next;
   }}
  function healthy(){const hull=prism.door;return !dead&&holder.parent===hall&&carrier.parent===holder&&anchor.parent===holder&&model?.root?.parent===carrier&&under(holder,scene)&&shown(holder)&&
   refs.every(a=>a.r.door===hull&&a.r.stage.root===a.root&&a.root.parent===a.parent&&a.r.anchor===a.anchor&&a.anchor.parent===a.ap)&&
   hull?.toWorld===old.toWorld&&hull?.toLocal===old.toLocal&&hull.rects.includes(footprint)&&old.rects.every(r=>hull.rects.includes(r));}
  function invalidate(){if(armed){armed.restore();armed=null;}painted=null;stamp=null;}
  function rollback(){invalidate();if(pending){pending=null;if(accepted)model.applyFrame(accepted.q,accepted.opts);}}
  try{
   model=Stage.createApparatus({THREE:T,mount:carrier,makeCanvas,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
   const q=Core.solve();if(!model||!q?.ok||!model.applyFrame(q,{showVectors:false,vectorKind:'velocity'})){clean();return null;}
   accepted={q,opts:F({showVectors:false,vectorKind:'velocity'})};
   hall.add(holder);hall.updateWorldMatrix(true,true);
   const deckBox=new T.Box3().setFromObject(deck,true),body=new T.Box3(),pads=[];
   model.rig.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const p=o.geometry.attributes.position;for(let j=0;j<p.count;j++)body.expandByPoint(V().fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld));});
   model.rig.traverseVisible(o=>{if(o.name==='pedestal-foot-pad')pads.push(o);});
   if(pads.length!==5||Math.abs(body.min.y-deckBox.max.y)>1e-7||pads.some(o=>{const b=new T.Box3().setFromObject(o,true);return Math.abs(b.min.y-deckBox.max.y)>1e-7||b.min.x<deckBox.min.x+.01||b.max.x>deckBox.max.x-.01||b.min.z<deckBox.min.z+.01||b.max.z>deckBox.max.z-.01;})||
      body.min.x<deckBox.min.x+.01||body.max.x>deckBox.max.x-.01||body.min.z<deckBox.min.z+.01||body.max.z>deckBox.max.z-.01){clean();return null;}
   door=F({...old,rects});for(const r of owners)r.door=door;if(!healthy()){removeDoor();clean();return null;}
  }catch(e){removeDoor();clean();throw e;}
  const current=()=>pending??accepted,authored=new Map(model.observationMeshes.map(m=>{const g=m.geometry,p=g.attributes.position,i=g.index;return [m,{g,p,i,pArray:p.array,iArray:i?.array,pVersion:p.version,iVersion:i?.version,count:i?.count??p.count,groups:g.groups.map(x=>[x,x.start,x.count,x.materialIndex])}];}));
  function geometryOK(m,a){return !!a&&under(m,model.rig)&&m.geometry===a.g&&a.g.attributes.position===a.p&&a.g.index===a.i&&
   a.p.array===a.pArray&&a.i?.array===a.iArray&&a.p.version===a.pVersion&&a.i?.version===a.iVersion&&
   (a.i?.count??a.p.count)===a.count&&a.g.drawRange.start===0&&a.g.drawRange.count>=a.count&&a.g.groups.length===a.groups.length&&
   a.groups.every(([g,s,c,i],k)=>a.g.groups[k]===g&&g.start===s&&g.count===c&&g.materialIndex===i);}
  function surface(){
   if(!healthy())return null;let s;try{s=scope();}catch(_){return null;}
   if(!s||s.active!==true||s.scene!==scene||s.renderer!==renderer||s.canvas!==canvas||s.hidden||s.busy||
      typeof s.pointVisible!=='function'||renderer.domElement!==canvas||renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()===true||canvas.hidden)return null;
   const r=rect(canvas.getBoundingClientRect?.()),gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;
   if(!r||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq))return null;
   const buffer=[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight];
   if(!buffer.every(n=>Number.isFinite(n)&&n>1)||Math.abs(buffer[2]/r.width/(buffer[3]/r.height)-1)>.035)return null;
   return {r,gl,seq,buffer,pointVisible:s.pointVisible};
  }
  const sameBuffer=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  function fullDraw(s){try{const gl=s.gl;if(gl!==renderer.getContext?.()||renderer.domElement!==canvas||renderer.getRenderTarget?.()!==null||gl.isContextLost?.()!==false||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST))return false;
    const v=gl.getParameter(gl.VIEWPORT),m=gl.getParameter(gl.COLOR_WRITEMASK);return v?.length===4&&v[0]===0&&v[1]===0&&v[2]===s.buffer[2]&&v[3]===s.buffer[3]&&m?.length===4&&Array.from(m).every(x=>x===true);
   }catch(_){return false;}}
  function insideArea(f,r){return f&&r&&f.left>=r.left&&f.right<=r.right&&f.top>=r.top&&f.bottom<=r.bottom&&f.width>=160&&f.height>=100;}
  const viewBoxes=new WeakMap();
  function cameraFor(freeArea){
   if(armed)rollback();
   painted=null;stamp=null;const s=surface(),f=rect(freeArea);if(!s||!insideArea(f,s.r)){rollback();return null;}
   const world=carrier.localToWorld(V(0,.39,0)),side=old.toWorld(D.nearX,D.z);
   eye.position.set(side.x,world.y,side.z);eye.up.set(0,1,0);eye.lookAt(world);eye.updateMatrixWorld(true);
   if(!model.layoutVectors(eye)){rollback();return null;}model.root.updateWorldMatrix(true,true);
   const b=new T.Box3(),region=new T.Box3().expandByPoint(eye.position);model.rig.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    const p=o.geometry.boundingBox,g=o.geometry,pos=g.attributes.position,previous=viewBoxes.get(o),
     pin=[g,pos,pos.version,p,p.min.x,p.min.y,p.min.z,p.max.x,p.max.y,p.max.z];
    let actual=previous;
    if(!actual||!actual.world.equals(o.matrixWorld)||!actual.camera.equals(eye.matrixWorldInverse)||!actual.pin.every((v,j)=>Object.is(v,pin[j]))){
     const bounds=new T.Box3(),inEye=new T.Box3();
     // The entire model's current world matrices were updated above.
     // Applying that exact matrix avoids eight redundant ancestor walks.
     for(const x of [p.min.x,p.max.x])for(const y of [p.min.y,p.max.y])for(const z of [p.min.z,p.max.z]){
      const world=V(x,y,z).applyMatrix4(o.matrixWorld);bounds.expandByPoint(world);inEye.expandByPoint(world.applyMatrix4(eye.matrixWorldInverse));}
     actual={pin,world:o.matrixWorld.clone(),camera:eye.matrixWorldInverse.clone(),bounds,inEye};viewBoxes.set(o,actual);
    }
    region.union(actual.bounds);b.union(actual.inEye);
   });
   if(b.isEmpty()||b.min.z>=-.005||b.max.z>=-.005){rollback();return null;}
   const u=Math.max((b.max.x-b.min.x)/(f.width-24),(b.max.y-b.min.y)/(f.height-24)),cx=(b.max.x+b.min.x)*.5,cy=(b.max.y+b.min.y)*.5;
   if(!(u>0&&Number.isFinite(u))){rollback();return null;}
   const r=s.r,dx=(f.left+f.right-r.left-r.right)*.5,dy=(f.top+f.bottom-r.top-r.bottom)*.5;
   eye.left=cx+(-r.width*.5-dx)*u;eye.right=cx+(r.width*.5-dx)*u;
   eye.top=cy+(r.height*.5+dy)*u;eye.bottom=cy+(-r.height*.5+dy)*u;
   eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
   stamp={frame:current(),r:s.r,free:f,world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone(),layers:eye.layers.mask,gl:s.gl,buffer:s.buffer,region:region.expandByScalar(.025)};
   return eye;
  }
  function stamped(s){return !!stamp&&stamp.frame===current()&&sameRect(stamp.r,s.r)&&stamp.gl===s.gl&&sameBuffer(stamp.buffer,s.buffer)&&
    stamp.world.equals(eye.matrixWorld)&&stamp.projection.equals(eye.projectionMatrix)&&stamp.layers===eye.layers.mask;}
  function paintable(m){return !!m&&m.visible!==false&&m.colorWrite!==false&&!m.transparent&&(m.opacity??1)===1;}
  const meshMaterials=o=>Array.isArray(o.material)?o.material:[o.material];
  function expectedParts(){
   const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)),parts=new Map();
   for(const m of model.observationMeshes){if(!shown(m)||!m.layers.test(eye.layers)||m.frustumCulled&&!fr.intersectsObject(m))continue;
    const a=authored.get(m);if(!geometryOK(m,a))return null;
    const groups=Array.isArray(m.material)?m.geometry.groups:[null],map=new Map(),matrix=m.matrixWorld.clone();
    for(const group of groups){const material=group?m.material[group.materialIndex]:m.material,start=group?.start??0,count=group?.count??a.count;
     if(!paintable(material)||!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||count<3||count%3||start+count>a.count)return null;
     map.set(group,{mesh:m,a,group,material,start,count,matrix,tex:material.map,version:material.map?.version});
    }parts.set(m,map);
   }
   const keys=[...parts.keys()];
   if(!['a','b'].every(id=>keys.some(o=>o.name==='car-'+id+'-body'))||!keys.some(o=>o.name==='front-track-absolute-scale'&&o.position.z>0))return null;
   return parts;
  }
  const alive=t=>geometryOK(t.mesh,t.a)&&shown(t.mesh)&&t.mesh.matrixWorld.equals(t.matrix)&&
   (t.group?t.mesh.material[t.group.materialIndex]:t.mesh.material)===t.material&&paintable(t.material)&&t.material.map===t.tex&&t.material.map?.version===t.version;
  function prepare(camera){
   if(armed){rollback();return null;}painted=null;const s=surface();
   if(camera!==eye||!s||!stamped(s)||!fullDraw(s)){rollback();return null;}
   let parts,witness;try{parts=expectedParts();witness=blockers(stamp.region);}catch(_){rollback();return null;}if(!parts||!witness){rollback();return null;}
   let active=null,bad=false,restored=false;const finished=new Set(),saved=[],all=[...parts.values()].flatMap(p=>[...p.values()]);
   const frame=()=>renderer.info?.render,sceneOK=()=>eye===camera&&stamp?.world.equals(eye.matrixWorld)&&stamp?.projection.equals(eye.projectionMatrix)&&stamp?.layers===eye.layers.mask&&frame()?.frame===s.seq+1&&fullDraw(s);
   function borrow(o,k,f){const desc=Object.getOwnPropertyDescriptor(o,k),original=o[k];if(typeof original!=='function'||desc&&!('value'in desc))throw Error('draw observer unavailable');
    const wrap=f(original);if(!Reflect.defineProperty(o,k,desc?{...desc,value:wrap}:{value:wrap,writable:true,configurable:true}))throw Error('draw observer unavailable');
    saved.push({o,k,desc,wrap});if(o[k]!==wrap)throw Error('draw observer unavailable');}
   function restore(){if(restored)return !bad;restored=true;
    for(const {o,k,desc,wrap} of saved.reverse()){if(o[k]!==wrap)bad=true;if(!(desc?Reflect.defineProperty(o,k,desc):Reflect.deleteProperty(o,k)))bad=true;}
    return !bad;}
   try{
    for(const name of ['drawArrays','drawElements'])borrow(s.gl,name,original=>function(...args){const a=active;if(a){a.calls++;const t=a.part,idx=t.a.i,type=idx&&({1:s.gl.UNSIGNED_BYTE,2:s.gl.UNSIGNED_SHORT,4:s.gl.UNSIGNED_INT}[idx.array.BYTES_PER_ELEMENT]);
      if(this!==s.gl||!sceneOK()||!alive(t)||args[0]!==s.gl.TRIANGLES||
        (idx?name!=='drawElements'||args.length!==4||args[1]!==t.count||type===undefined||args[2]!==type||args[3]!==t.start*idx.array.BYTES_PER_ELEMENT:
         name!=='drawArrays'||args.length!==3||args[1]!==t.start||args[2]!==t.count))bad=true;}
     const v=Reflect.apply(original,this,args);if(a)a.completed++;return v;});
    borrow(renderer,'renderBufferDirect',original=>function(c,origin,g,m,o,group){const map=parts.get(o);if(!map)return Reflect.apply(original,this,arguments);
     const t=map.get(group??null),info=frame(),count=info?.triangles,calls=info?.calls;
     if(!t||finished.has(t)||active||this!==renderer||c!==eye||origin!==scene||g!==t.a.g||m!==t.material||!sceneOK()||!alive(t)||!Number.isFinite(count)||!Number.isFinite(calls)){bad=true;return Reflect.apply(original,this,arguments);}
     const token={part:t,calls:0,completed:0};active=token;try{return Reflect.apply(original,this,arguments);}
     finally{active=null;const after=frame();if(token.calls!==1||token.completed!==1||!sceneOK()||!alive(t)||after?.calls!==calls+1||after?.triangles!==count+t.count/3)bad=true;else finished.add(t);}
    });
   }catch(_){restore();rollback();return null;}
   const token={s,frame:current(),stamp,all,witness,restore,valid:()=>!bad&&finished.size===all.length&&sceneOK()&&all.every(alive)&&sameBlockers(witness,blockers(stamp.region))};
   armed=token;return F({ticket:token,scene,camera:eye,renderer,frame:token.frame.q});
  }
  // Called only from traverseVisible: the ancestor visibility traversal is already exact.
  function opaqueMesh(o){return o.isMesh&&o.geometry?.attributes.position?.count&&meshMaterials(o).some(m=>paintable(m)&&m.depthWrite!==false);}
  function hitMaterial(h){return Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;}
  // The exact rendered line of sight must remain the one that can own a
  // subsequent physical press. Bind only real opaque blocking stock in
  // the near camera-to-model volume, including original neighboring hall
  // objects; never promote a new unoccluded position from an older draw.
  const worldBounds=new WeakMap(),bodySamples=new WeakMap(),blockerCache=new WeakMap(),rayHits=new Map(),tempMatrix=new T.Matrix4();
  function worldBox(o){
   const g=o.geometry,p=g.attributes.position,inst=o.instanceMatrix,old=worldBounds.get(o),count=o.isInstancedMesh?o.count:null;
   if(old&&old.g===g&&old.p===p&&old.version===p.version&&old.inst===inst&&old.iv===inst?.version&&old.count===count&&old.world.equals(o.matrixWorld))return old.box;
   const local=old?.g===g&&old.p===p&&old.version===p.version?old.local:new T.Box3().setFromBufferAttribute(p);
   let box;
   if(o.isInstancedMesh){box=new T.Box3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,tempMatrix);box.union(local.clone().applyMatrix4(tempMatrix));}box.applyMatrix4(o.matrixWorld);}
   else box=local.clone().applyMatrix4(o.matrixWorld);
   worldBounds.set(o,{g,p,version:p.version,inst,iv:inst?.version,count,world:o.matrixWorld.clone(),local,box});return box;
  }
  function blockers(region){
   if(!region)return null;scene.updateMatrixWorld(true);const entries=[];let unsafe=false;
   scene.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes.position?.count)return;
    const box=worldBox(o);if(!box.intersectsBox(region)||!opaqueMesh(o))return;
    const g=o.geometry,p=g.attributes.position,i=g.index,im=o.instanceMatrix,ic=o.instanceColor;
    // Untracked animated deformation cannot create authority for this view.
    if(o.isSkinnedMesh||o.morphTargetInfluences?.some(x=>x!==0)){unsafe=true;return;}
    const mats=meshMaterials(o).flatMap(m=>[m,m.visible,m.transparent,m.opacity,m.colorWrite,m.depthWrite,m.side,m.alphaTest,m.map,m.map?.version]);
    const data=[g,p,p.array,p.version,i,i?.array,i?.version,im,im?.array,im?.version,ic,ic?.version,o.count,o.raycast,g.drawRange.start,g.drawRange.count,o.layers.mask,
      ...g.groups.flatMap(x=>[x,x.start,x.count,x.materialIndex]),...mats];
    const old=blockerCache.get(o);
    if(old&&old.box===box&&old.world.equals(o.matrixWorld)&&old.data.length===data.length&&old.data.every((v,k)=>Object.is(v,data[k])))entries.push(old);
    else{const e={o,box,world:o.matrixWorld.clone(),data};blockerCache.set(o,e);entries.push(e);}
   });return unsafe?null:entries;
  }
  function sameBlockers(a,b){return !!a&&!!b&&a.length===b.length&&a.every((x,j)=>x===b[j]);}

  const ray=new T.Raycaster();
  function screen(p,s){const d=p.clone().project(eye),x=s.r.left+(d.x+1)*s.r.width/2,y=s.r.top+(1-d.y)*s.r.height/2,f=stamp.free;
   if(![x,y,d.z].every(Number.isFinite)||Math.abs(d.z)>=1||x<f.left||x>f.right||y<f.top||y>f.bottom||!s.pointVisible(x,y))return null;
   return {d,x,y};
  }
  const entryPoint=V();
  // Exact lower bound of an actual mesh's conservative world box on the
  // current ray. No nearer triangle is possible outside this interval.
  function entryDistance(entry){
   if(entry.box.containsPoint(ray.ray.origin))return 0;
   const p=ray.ray.intersectBox(entry.box,entryPoint);
   return p?entryPoint.sub(ray.ray.origin).dot(ray.ray.direction):Infinity;
  }
  function firstSolid(witness){
   let hit=null,far=ray.far;const candidates=witness.map(e=>({e,d:entryDistance(e)})).filter(x=>x.d<=far).sort((a,b)=>a.d-b.d);
   for(const {e,d} of candidates){if(d>far)break;ray.far=far;
    const h=ray.intersectObject(e.o,false).find(h=>paintable(hitMaterial(h))&&hitMaterial(h).depthWrite!==false);
    if(h&&(!hit||h.distance<hit.distance)){hit=h;far=h.distance;}
   }return hit;
  }
  // Each key identifies an exact current world-space ray and its
  // complete finite interval. A bounded weak entry map reuses both exact
  // triangle intersection results and conservative box exclusions.
  // Current DOM coverage and the actual target primitive receipt are
  // always checked independently; cache entries never confer authority.
  function rayMemo(limit){
   const k=[...ray.ray.origin.toArray(),...ray.ray.direction.toArray(),ray.near,ray.far,ray.layers.mask,limit].join('|');
   let memo=rayHits.get(k);
   if(!memo){if(rayHits.size>=192)rayHits.delete(rayHits.keys().next().value);memo=new WeakMap();rayHits.set(k,memo);}
   return memo;
  }
  function cachedObstruction(entry,limit,memo){
   const prior=memo.get(entry);
   // This result depends only on the exact conservative world box, which
   // is pinned by the current blocker entry's geometry/matrix identity.
   if(prior?.outside)return false;
   if(!prior&&entryDistance(entry)>=limit){memo.set(entry,{outside:true});return false;}
   const g=entry.o.geometry,b=g.boundingBox,z=g.boundingSphere,
    bounds=[b,b?.min.x,b?.min.y,b?.min.z,b?.max.x,b?.max.y,b?.max.z,z,z?.center.x,z?.center.y,z?.center.z,z?.radius];
   if(prior&&prior.bounds.every((x,i)=>Object.is(x,bounds[i])))return prior.blocked;
   const blocked=ray.intersectObject(entry.o,false).some(h=>h.distance<limit&&paintable(hitMaterial(h))&&hitMaterial(h).depthWrite!==false);
   memo.set(entry,{bounds,blocked});return blocked;
  }
  function pointVisible(o,p,s,all){const v=screen(p,s);if(!v)return false;
   ray.setFromCamera(new T.Vector2(v.d.x,v.d.y),eye);ray.near=eye.near;const d=p.clone().sub(ray.ray.origin).dot(ray.ray.direction);ray.far=Math.min(eye.far,d+2e-5);
   const own=ray.intersectObject(o,false).find(h=>Math.abs(h.distance-d)<2e-5);if(!own)return false;
   const limit=d-1e-5;ray.far=Math.min(eye.far,limit);const memo=rayMemo(limit);
   for(const entry of all){if(entry.o===o)continue;
    if(cachedObstruction(entry,limit,memo))return false;
   }return true;
  }
  function physical(s,witness){
   const all=witness,ruler=model.gauges.children.find(o=>o.name==='front-track-absolute-scale'&&o.position.z>0);
   if(!ruler)return false;
   for(let i=-7;i<=7;i++)if(!pointVisible(ruler,ruler.localToWorld(V(i/(2*Stage.physicalRailEnd),0,0)),s,all))return false;
   for(const id of ['a','b']){
    const m=model.carts[id].getObjectByName('car-'+id+'-body');if(!m)return false;
    const g=m.geometry,p=g.attributes.position,idx=g.index,count=idx?.count??p.count;let bs=bodySamples.get(g);
    if(!bs||bs.p!==p||bs.i!==idx||bs.pv!==p.version||bs.iv!==idx?.version){
     const points=[];for(let k=0;k<count/3;k+=Math.max(1,Math.floor(count/3/42))){
      const [a,b,c]=[0,1,2].map(j=>V().fromBufferAttribute(p,idx?idx.getX(3*k+j):3*k+j)),
       normal=b.clone().sub(a).cross(c.clone().sub(a));
      if(normal.lengthSq()>1e-20)points.push({p:a.clone().add(b).add(c).multiplyScalar(1/3),normal:normal.normalize()});
     }bs={p,i:idx,pv:p.version,iv:idx?.version,points};bodySamples.set(g,bs);
    }
    const forward=eye.getWorldDirection(V()),normalMatrix=new T.Matrix3().getNormalMatrix(m.matrixWorld);
    // A front-sided back-facing triangle cannot be the first actual body
    // surface. Skip only those mathematically impossible witnesses.
    const yes=bs.points.some(t=>(m.material.side!==T.FrontSide||t.normal.clone().applyMatrix3(normalMatrix).dot(forward)<0)&&
      pointVisible(m,m.localToWorld(t.p.clone()),s,all));
    if(!yes)return false;
   }return true;
  }
  function present(handle){
   const t=armed;if(!t||handle?.ticket!==t){rollback();return false;}
   const s=surface();let ok=false;
   try{ok=!!s&&t.stamp===stamp&&stamped(s)&&t.frame===current()&&s.seq===t.s.seq+1&&t.valid()&&renderer.info.render.triangles>0&&physical(s,t.witness);}
   catch(_){ok=false;}finally{ok=t.restore()&&ok;armed=null;}
   if(!ok){rollback();return false;}
   if(pending){accepted=pending;pending=null;}
   painted=F({q:accepted.q,kind:accepted.opts.vectorKind,frame:accepted,s,stamp,parts:t.all,witness:t.witness});
   return true;
  }
  function receipt(){const t=painted,s=surface();if(t&&s&&t.frame===accepted&&t.stamp===stamp&&s.seq===t.s.seq&&stamped(s)&&fullDraw(s)&&
    renderer.info.render.triangles>0&&t.parts.every(alive)&&sameBlockers(t.witness,blockers(t.stamp.region)))return t;
   painted=null;return null;}
  function requestFrame(params,time,{showVectors=true,vectorKind='velocity'}={},prior){
   if(!prior||prior!==receipt()||pending||armed||typeof showVectors!=='boolean'||!['velocity','momentum'].includes(vectorKind))return false;
   const q=Core.solve(params,time);if(!q?.ok)return false;invalidate();
   const opts=F({showVectors,vectorKind});pending={q,opts};try{if(!model.applyFrame(q,opts)){rollback();return false;}}catch(_){rollback();return false;}return q;
  }
  const plans=new WeakSet();
  function gapPlan(x,y,prior){
   const t=receipt();if(!t||prior!==t||t.q.timeExact!=='0'||![x,y].every(Number.isFinite)||!t.s.pointVisible(x,y)||
      x<stamp.free.left||x>stamp.free.right||y<stamp.free.top||y>stamp.free.bottom)return null;
   const r=t.s.r;ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),eye);ray.near=eye.near;ray.far=eye.far;
   const hit=firstSolid(t.witness);
   const id=['a','b'].find(id=>hit&&under(hit.object,model.carts[id]));if(!id)return null;
   const q=t.q,proj=p=>model.rig.localToWorld(p).project(eye),a=proj(V(q.carts[id].x,.361,0)),b=proj(V(q.carts[id].x+1,.361,0)),
    dx=(b.x-a.x)*r.width*.5,dy=(a.y-b.y)*r.height*.5,norm=Math.hypot(dx,dy);
   if(!Number.isFinite(norm)||norm<12)return null;
   const plan=F({prior:t,id,x,y,dx,dy,norm,initial:q.params.gap,exact:q.paramsExact.gap});plans.add(plan);return plan;
  }
  // Only one fresh presented frame plans one physical symmetrical adjustment.
  // Native runtime must own actual pointer capture/slop/coalesced lifecycle.
  // No continuous stale action or record authority is exported by this module.
  function requestGap(plan,x,y){
   if(!plans.has(plan)||plan.prior!==receipt()||![x,y].every(Number.isFinite)||x<stamp.free.left||x>stamp.free.right||y<stamp.free.top||y>stamp.free.bottom||!plan.prior.s.pointVisible(x,y))return false;
   plans.delete(plan);
   const ux=x-plan.x,uy=y-plan.y,axial=(plan.dx*ux+plan.dy*uy)/plan.norm,cross=(plan.dy*ux-plan.dx*uy)/plan.norm;
   if(Math.hypot(ux,uy)<3||Math.abs(cross)>Math.max(14,Math.abs(axial)*.55)||Math.abs(axial)<Math.abs(cross)*1.2)return false;
   const delta=axial/plan.norm,value=Math.min(5,Math.max(.5,Math.round((plan.initial+(plan.id==='a'?-1:1)*2*delta)*10)/10));
   return requestFrame({...plan.prior.q.paramsExact,gap:String(value)},'0',accepted.opts,plan.prior);
  }
  function park(){rollback();accepted={q:accepted.q,opts:F({...accepted.opts,showVectors:false})};return model.applyFrame(accepted.q,accepted.opts);}
  function dispose(){if(dead)return false;rollback();dead=true;removeDoor();clean();return true;}
  const api=F({holder,deck,carrier,anchor,model,footprint,seat,peers:F(peers.slice()),hall,get door(){return prism.door;},healthy,
   plan:(a,b=seat)=>healthy()?route(a,b,prism.door.rects):null,cameraFor,prepare,present,receipt,requestFrame,gapPlan,requestGap,park,revoke:rollback,dispose,
   get frame(){return accepted.q;},get pendingFrame(){return pending?.q??null;}});
  return api;
 }
 return F({install,dimensions:D});
});
