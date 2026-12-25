/* One native circuit-table visit. The host owns its existing scene,
 * renderer, old ordinary receipt and old mode retirement. No extra solver. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCircuitHallCompareVisit=a;})(globalThis,function(){
 'use strict';
 function install({T,world,circuit,benchFactory,core,physical,passives,power,switches,renderer,root,canvas,scope,surface,ordinary,retireCircuit,muteHud,restoreHud,returnFocus}={}){
  if(!T?.Raycaster||!world?.isScene||!renderer||renderer.domElement!==canvas||!root?.parentElement||![scope,surface,ordinary,retireCircuit,muteHud,restoreHud,returnFocus].every(fn=>typeof fn==='function'))return null;
  const table=circuit?.root,board=table?.getObjectByName('Original series board coordinate scale'),deck=table?.getObjectByName('Inset nonconductive board'),station=circuit?.station,initialDoor=station?.door;
  if(!table||!board||!deck||board.parent!==table||deck.parent!==table||!initialDoor?.toWorld||!Array.isArray(initialDoor.rects)||world.getObjectById(table.id)!==table)return null;
  const api=benchFactory?.create({T,core,physical,passives,power,switches});if(!api)return null;
  const d=root.ownerDocument,main=root.parentElement,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),num=(...x)=>x.every(Number.isFinite);
  const make=(tag,id,text)=>{const a=d.createElement(tag);if(id)a.id=id;if(text!=null)a.textContent=text;return a;},button=(id,text,fn)=>{const a=make('button',id,text);a.type='button';a.addEventListener('click',fn);return a;};
  const entry=button('circuit-compare-entry','串并联对照',()=>enter()),top=make('section','circuit-compare-top'),bottom=make('section','circuit-compare-bottom'),toolbar=make('div','circuit-compare-modes'),params=make('div','circuit-compare-params'),rows=make('div','circuit-compare-reads'),status=make('output','circuit-compare-status','');
  top.setAttribute('aria-label','虚拟串并联对照');bottom.setAttribute('aria-label','虚拟元件参数与同帧模型计算读数');status.setAttribute('role','status');
  const series=button('circuit-compare-series','串联',()=>request('series')),parallel=button('circuit-compare-parallel','并联',()=>request('parallel')),exit=button('circuit-compare-exit','返回原电路台',()=>close('已返回',true));
  const wire=button('circuit-compare-wire','改接',()=>request('wire')),wireTargetButton=button('circuit-compare-connect','接 E',()=>{const f=read();if(f?.mode==='wire')request('wire',{target:f.wireTarget==='D'?'E':'D'});});
  wireTargetButton.hidden=true;wireTargetButton.setAttribute('aria-label','改接实际R2回线到另一空孔');
  toolbar.append(series,parallel,wire,wireTargetButton);top.append(toolbar,exit);
  const volt=make('input','circuit-compare-volts'),r1=make('input','circuit-compare-r1'),r2=make('input','circuit-compare-r2');
  function field(a,label,min,max,step,key){const l=make('label',null,label);a.type='number';a.setAttribute('min',String(min));a.setAttribute('max',String(max));a.setAttribute('step',String(step));a.setAttribute('aria-label',label);l.append(a);params.append(l);a.addEventListener('change',()=>change(key,a));a.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopPropagation();change(key,a);}});}
  field(volt,'电源 V',.5,24,.5,'volts');field(r1,'R1 Ω',1,1e6,'any','r1');field(r2,'R2 Ω',1,1e6,'any','r2');
  const knife=button('circuit-compare-switch','S1',()=>toggle());params.append(knife);
  const rowIds=['E1','R1','R2','S1'],rowOut=new Map(),rowName=new Map();for(const id of rowIds){const x=make('div','circuit-compare-row-'+id),label=make('strong',null,id==='E1'?'电源':id),out=make('output',null,'—');x.append(label,out);rows.append(x);rowOut.set(id,out);rowName.set(id,label);}
  bottom.append(params,rows,status);entry.hidden=top.hidden=bottom.hidden=true;main.append(entry,top,bottom);
  let dead=false,poison=false,visit=null,handback=null,committed=null,waiting=null,shown=null,inFlight=null,pointer=null,wireSelection=null;
  const owns=e=>top.contains(e)||bottom.contains(e),block=()=>!!visit||poison||!!handback;
  const visible=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===world)return true;}return false;};
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
  const rect=o=>{const q=o.getBoundingClientRect?.();return q&&num(q.left,q.top,q.width,q.height)&&q.width>0&&q.height>0?{left:q.left,top:q.top,width:q.width,height:q.height,right:q.left+q.width,bottom:q.top+q.height}:null;};
  function cssVisible(o){for(let x=o;x&&x!==d;x=x.parentElement){if(x.hidden)return false;const a=d.defaultView?.getComputedStyle?.(x);if(a&&(a.display==='none'||a.visibility==='hidden'||a.visibility==='collapse'||Number(a.opacity)<.98))return false;}return true;}
  const materialStamp=m=>[m.version,m.visible,m.colorWrite,m.depthWrite,m.transparent,m.opacity];
  const geomStamp=m=>{const a=m.geometry?.attributes?.position;return [m.geometry,a,a?.version,m.material,m.isInstancedMesh?m.instanceMatrix?.version:null,m.matrixWorld.clone(),materialStamp(m.material)];};
  const geomMatches=(m,s)=>m.geometry===s[0]&&m.geometry?.attributes?.position===s[1]&&m.geometry?.attributes?.position?.version===s[2]&&m.material===s[3]&&(!m.isInstancedMesh||m.instanceMatrix?.version===s[4])&&m.matrixWorld.equals(s[5])&&same(materialStamp(m.material),s[6]);
  function structural(){
   const door=station.door;if(!door?.toWorld||!Array.isArray(door.rects))return null;
   const oldSource=board.getObjectByName('E1 | original component'),oldKnife=board.getObjectByName('S1 | original blade switch'),digits=oldSource?.getObjectByName('source-voltage-digits');
   if(!oldSource||!oldKnife||!digits)return null;
   table.updateWorldMatrix(true,true);const oldParts=[];board.traverse(n=>{if(n!==board)oldParts.push({node:n,parent:n.parent,visible:n.visible,world:n.matrixWorld.clone(),mesh:n.isMesh?geomStamp(n):null});});
   return {oldParts,tableChildren:table.children.slice(),boardChildren:board.children.slice(),tableMatrix:table.matrixWorld.clone(),boardMatrix:board.matrixWorld.clone(),deckStamp:geomStamp(deck),door,rects:door.rects,rectData:door.rects.map(r=>[r.minX,r.maxX,r.minZ,r.maxZ]),source:oldSource,knife:oldKnife,digits,volts:oldSource.userData.volts,closed:oldKnife.userData.closed,display:digits.userData.text};
  }
  function structureOK(s,donor,oldVisible){
   const door=s?.door;
   if(!s||station.door!==door||door.rects!==s.rects||door.rects.length!==s.rectData.length||!door.rects.every((r,i)=>same([r.minX,r.maxX,r.minZ,r.maxZ],s.rectData[i]))||table!==circuit.root||board.parent!==table||deck.parent!==table||world.getObjectById(table.id)!==table||!visible(table)||!visible(deck)||board.visible!==oldVisible)return false;
   table.updateWorldMatrix(true,true);const descendants=[];board.traverse(n=>{if(n!==board)descendants.push(n);});if(!same(descendants,s.oldParts.map(x=>x.node))||s.oldParts.some(x=>x.node.parent!==x.parent||x.node.visible!==x.visible||!x.node.matrixWorld.equals(x.world)||x.mesh&&!geomMatches(x.node,x.mesh)))return false;
   if(!table.matrixWorld.equals(s.tableMatrix)||!board.matrixWorld.equals(s.boardMatrix)||!geomMatches(deck,s.deckStamp)||!same(table.children.filter(x=>x!==donor),s.tableChildren)||!same(board.children,s.boardChildren)||board.getObjectByName(s.source.name)!==s.source||board.getObjectByName(s.knife.name)!==s.knife||s.source.getObjectByName(s.digits.name)!==s.digits||s.source.userData.volts!==s.volts||s.knife.userData.closed!==s.closed||s.digits.userData.text!==s.display)return false;
   if(donor&&donor.parent!==table)return false;return true;
  }
  function eligible(){const s=scope();return !dead&&!!s&&s.eligible===true&&s.conflict!==true&&s.renderer===renderer&&s.scene===world&&s.station===station&&s.camera?.isCamera&&s.focused!==false&&cssVisible(canvas)?s:null;}
  function currentScope(){const s=eligible();return s&&visit&&same(s.seat,visit.seat)&&s.camera===visit.ordinaryCamera&&s.camera.matrixWorld.equals(visit.ordinaryPose)&&s.camera.projectionMatrix.equals(visit.ordinaryProj)&&structureOK(visit.snapshot,visit.model.root,false)?s:null;}
  function updateEntry(){const s=eligible();entry.hidden=block()||!s||!board.visible||!ordinary();entry.disabled=entry.hidden;}
  const originalDisplayZero=1e-9;
  // This is the original independent workbench graph-known open-display
  // rule, not another circuit solver. The immutable solved data stays raw.
  function displayValue(frame,p,key){const m=frame.answer.ans[p.id],n=m?.[key],conducting=x=>x.t==='R'||x.t==='E'||x.t==='W'||x.t==='S'&&x.closed;if(!Number.isFinite(n)||n===0||Math.abs(n)>=originalDisplayZero||!['ok','float'].includes(m?.status)||!conducting(p)||(key!=='i'&&key!=='w'&&!(p.t==='R'&&key==='v')))return n;const seen=new Set([p.a]),q=[p.a];for(let i=0;i<q.length&&!seen.has(p.b);i++)for(const a of frame.model.parts){if(a===p||!conducting(a))continue;const next=a.a===q[i]?a.b:a.b===q[i]?a.a:null;if(next!==null&&!seen.has(next)){seen.add(next);q.push(next);}}return seen.has(p.b)?n:0;}
  function fmt(n,unit){if(!Number.isFinite(n))return '—';if(n===0)return '0 '+unit;if(Math.abs(n)<originalDisplayZero)return '≈0 '+unit;if(Math.abs(n)<.001)return n.toExponential(1)+' '+unit;return String(Number(n.toFixed(3)))+' '+unit;}
  function paint(frame,message){const available=!!frame;for(const x of [series,parallel,wire,wireTargetButton,volt,r1,r2,knife])x.disabled=!available;wireTargetButton.hidden=frame?.mode!=='wire';
   if(frame){series.setAttribute('aria-pressed',String(frame.mode==='series'));parallel.setAttribute('aria-pressed',String(frame.mode==='parallel'));wire.setAttribute('aria-pressed',String(frame.mode==='wire'));top.setAttribute('aria-label',frame.mode==='wire'?'虚拟R2回线改接':'虚拟串并联对照');const x=Object.fromEntries(frame.model.parts.map(p=>[p.id,p]));rowName.get('E1').textContent='电源 '+x.E1.a+'+ / '+x.E1.b+'−';rowName.get('R2').textContent=frame.mode==='wire'?'R2 → '+frame.wireTarget:'R2';if(frame.mode==='wire'){const to=frame.wireTarget==='D'?'E':'D';wireTargetButton.textContent='接 '+to;wireTargetButton.setAttribute('aria-label','将实际R2回线接到 '+to+' 空孔');}volt.value=String(x.E1.v);r1.value=String(x.R1.r);r2.value=String(x.R2.r);knife.textContent=x.S1.closed?'S1 断开':'S1 闭合';knife.setAttribute('aria-pressed',String(x.S1.closed));
    for(const id of rowIds){const p=x[id],u=displayValue(frame,p,'v'),i=displayValue(frame,p,'i'),w=displayValue(frame,p,'w'),isSource=p.t==='E';rowOut.get(id).textContent=[fmt(u,'V'),fmt(isSource&&Number.isFinite(i)?-i:i,'A'),p.t==='R'&&w>0&&w<originalDisplayZero?'＜1 nW':fmt(isSource&&Number.isFinite(w)?-w:w,'W')].join(' · ');}}
   else{for(const x of rowOut.values())x.textContent='—';for(const x of [series,parallel,wire,knife])x.removeAttribute('aria-pressed');knife.textContent='S1';}
   status.textContent=message??(available?frame.mode==='wire'?'橙线接 '+frame.wireTarget+' · 点橙线再点另一空孔':'模型计算 · 非实际测量':'更新模型…');
  }
  function clearWireSelection(){wireSelection=null;}
  function clearPointer(){const id=pointer?.id;pointer=null;if(id!=null&&root.hasPointerCapture?.(id))try{root.releasePointerCapture(id);}catch{}}
  function removeModel(a){if(a){a.root.removeFromParent();a.dispose();}}
  function unbind(p){if(!p)return;for(const [o,prev] of p.hooks)o.onAfterRender=prev;p.hooks.clear();}
  function close(reason='已返回',focus=false){
   if(!visit)return false;entry.setAttribute('title',reason);const v=visit;visit=null;clearWireSelection();inFlight&&unbind(inFlight);inFlight=null;shown=null;committed=null;clearPointer();if(waiting&&waiting.model!==v.model)removeModel(waiting.model);waiting=null;removeModel(v.reference);v.reference=null;removeModel(v.model);if(v.previous&&v.previous!==v.model)removeModel(v.previous);
   board.visible=true;world.updateMatrixWorld(true);const good=structureOK(v.snapshot,null,true);if(!good)poison=true;else handback={snapshot:v.snapshot};retireCircuit();restoreHud(v.hud);root.removeAttribute('data-circuit-compare');root.setAttribute('aria-label',v.aria);top.hidden=bottom.hidden=true;paint(null,reason);if(focus)returnFocus();updateEntry();return good;
  }
  function finishHandback(draw,state){
   if(!handback)return false;if(!structureOK(handback.snapshot,null,true)){poison=true;handback=null;retireCircuit();return false;}
   const a=surface(),s=eligible(),f=draw?.frame;
   if(!a||!s||!state||!f||draw.scene!==world||draw.eye!==s.camera||draw.seq!==a.frame||draw.gl!==a.gl||!s.camera.matrixWorld.equals(draw.world)||!s.camera.projectionMatrix.equals(draw.proj))return false;
   const snap=handback.snapshot,E=f.model.parts.find(p=>p.id==='E1'),S=f.model.parts.find(p=>p.id==='S1');if(E?.v!==snap.volts||S?.closed!==snap.closed||state.closed!==snap.closed){poison=true;handback=null;retireCircuit();return false;}
   handback=null;return true;
  }
  function modelBox(model){const p=V(),b=new T.Box3(),m=new T.Matrix4(),inv=table.matrixWorld.clone().invert();model.root.updateWorldMatrix(true,true);model.root.traverseVisible(x=>{if(!x.isMesh)return;const a=x.geometry.attributes.position,nn=x.isInstancedMesh?x.count:1;for(let i=0;i<nn;i++){const mx=inv.clone().multiply(x.matrixWorld);if(x.isInstancedMesh){x.getMatrixAt(i,m);mx.multiply(m);}for(let k=0;k<a.count;k++){p.set(a.getX(k),a.getY(k),a.getZ(k)).applyMatrix4(mx);b.expandByPoint(p);}}});return b;}
  function fit(model){
   world.updateMatrixWorld(true);const b=modelBox(model),inv=table.matrixWorld.clone().invert(),db=new T.Box3();const a=deck.geometry.attributes.position,m=inv.clone().multiply(deck.matrixWorld);for(let i=0;i<a.count;i++)db.expandByPoint(V(a.getX(i),a.getY(i),a.getZ(i)).applyMatrix4(m));
   if(Math.min(b.min.x-db.min.x,db.max.x-b.max.x,b.min.z-db.min.z,db.max.z-b.max.z)<.008||b.min.y<db.max.y-.00001)return null;
   const u=V(0,1,0).transformDirection(table.matrixWorld),ray=new T.Raycaster();for(const f of model.feet){const p=f.mesh.localToWorld(f.point.clone());ray.set(p.clone().addScaledVector(u,.018),u.clone().negate());ray.far=.04;const h=ray.intersectObject(deck,false)[0];if(!h||h.point.distanceTo(p)>.00013)return null;ray.set(p.clone().addScaledVector(u,-.018),u);const a=ray.intersectObject(f.mesh,false)[0];if(!a||a.point.distanceTo(p)>.00013)return null;}
   return b;
  }
  function fixedViews(){const door=visit?.snapshot.door??station.door;return [door.toWorld(-1.33,1.05),door.toWorld(-.86,1.05)].map(p=>table.worldToLocal(V(p.x,1.65,p.z)).sub(V(0,.90,0)).divideScalar(.070));}
  function attach(model){model.root.position.y=.90;table.add(model.root);world.updateMatrixWorld(true);const b=fit(model);return b?b:null;}
  function safeArea(){const r=rect(root),a=rect(top),b=rect(bottom);if(!r||!a||!b||a.bottom>r.bottom||b.top<r.top)return null;const q={r,left:8,right:r.width-8,top:Math.max(8,a.bottom-r.top+5),bottom:Math.min(r.height-8,b.top-r.top-5)};return q.right-q.left>180&&q.bottom-q.top>135?q:null;}
  function vertices(o,fn){const p=V(),m=new T.Matrix4();o.traverseVisible(x=>{if(!x.isMesh)return;const a=x.geometry.attributes.position,nn=x.isInstancedMesh?x.count:1;for(let i=0;i<nn;i++){const mx=x.matrixWorld.clone();if(x.isInstancedMesh){x.getMatrixAt(i,m);mx.multiply(m);}for(let k=0;k<a.count;k++){p.set(a.getX(k),a.getY(k),a.getZ(k)).applyMatrix4(mx);fn(p);}}});}
  const pixel=(p,cam,r)=>{const q=p.clone().project(cam);return {x:(q.x+1)*r.width/2+r.left,y:(1-q.y)*r.height/2+r.top,z:q.z};};
  function detailCamera(model,b,area,s,reference){
   const cam=s.camera.clone(),r=area.r;cam.clearViewOffset?.();cam.aspect=r.width/r.height;cam.position.copy(s.camera.getWorldPosition(V()));
   // Both real original layouts share one camera for this visit. The
   // reference donor stays detached and is never a rendered/data owner.
   if(reference){reference.root.position.y=.90;reference.root.updateWorldMatrix(true,true);b=b.clone().union(new T.Box3().setFromObject(reference.root,true));}
   cam.lookAt(b.getCenter(V()).applyMatrix4(table.matrixWorld));cam.updateMatrixWorld(true);
   const unionVertices=fn=>{vertices(model.root,fn);if(reference)vertices(reference.root,p=>fn(p.applyMatrix4(table.matrixWorld)));};
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;let valid=true;unionVertices(p=>{p.applyMatrix4(cam.matrixWorldInverse);if(p.z>=-.05){valid=false;return;}const x=p.x/-p.z,y=p.y/-p.z;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);});if(!valid)return null;
   const tan=Math.max((maxX-minX)*r.height/(2*(area.right-area.left)*.96),(maxY-minY)*r.height/(2*(area.bottom-area.top)*.94));cam.fov=Math.max(24,2*Math.atan(tan)*180/Math.PI);if(cam.fov>70)return null;cam.updateProjectionMatrix();
   let pxmin=Infinity,pxmax=-Infinity,pymin=Infinity,pymax=-Infinity;unionVertices(p=>{const q=p.project(cam),x=(q.x+1)*r.width/2,y=(1-q.y)*r.height/2;pxmin=Math.min(pxmin,x);pxmax=Math.max(pxmax,x);pymin=Math.min(pymin,y);pymax=Math.max(pymax,y);});
   const ox=(pxmin+pxmax-area.left-area.right)/2,oy=(pymin+pymax-area.top-area.bottom)/2;cam.setViewOffset(r.width,r.height,ox,oy,r.width,r.height);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   // Query the actual projected apparatus, not a guessed camera crop.
   let inside=true;unionVertices(p=>{const a=pixel(p,cam,{left:0,top:0,width:r.width,height:r.height});if(a.x<area.left-1||a.x>area.right+1||a.y<area.top-1||a.y>area.bottom+1||Math.abs(a.z)>=1)inside=false;});
   return inside?cam:null;
  }
  function fitsCamera(model,cam,area){const r=area.r;let inside=true;vertices(model.root,p=>{const q=pixel(p,cam,{left:0,top:0,width:r.width,height:r.height});if(q.x<area.left-1||q.x>area.right+1||q.y<area.top-1||q.y>area.bottom+1||Math.abs(q.z)>=1)inside=false;});return inside;}
  function hitLayer(p){const x=d.elementFromPoint?.(p.x,p.y);return x===canvas||x===root;}
  function solid(h){const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;return h.object.isMesh&&visible(h.object)&&m?.visible!==false&&m?.colorWrite!==false&&m?.depthWrite!==false&&!m?.transparent;}
  function sight(model,cam,area){
   world.updateMatrixWorld(true);const r=area.r,ray=new T.Raycaster(),meshes=[],frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));world.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count&&o.layers.test(cam.layers)&&frustum.intersectsObject(o))meshes.push(o);});const points=[];
   function witness(p,target){const q=pixel(p,cam,r);if(Math.abs(q.z)>=1||!hitLayer(q))return false;const origin=cam.getWorldPosition(V()),delta=p.clone().sub(origin);ray.set(origin,delta.clone().normalize());ray.camera=cam;ray.near=.01;ray.far=delta.length()+.001;const h=ray.intersectObjects(meshes,false).find(solid);if(!h||h.object!==target&&h.object.parent!==target)return false;points.push(q);return true;}
   function height(o){let min=Infinity,max=-Infinity;vertices(o,p=>{const q=pixel(p,cam,r);min=Math.min(min,q.y);max=Math.max(max,q.y);});return max-min;}
   for(const l of model.labels){if(height(l.marking)<10)return null;for(const m of l.strokes)for(const z of [-.24,0,.24])if(!witness(m.localToWorld(V(0,.0045,z*m.geometry.parameters.depth)),l.marking))return null;
    if(l.sign){let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const m of l.signStrokes)vertices(m,p=>{const s=pixel(p,cam,r);xmin=Math.min(xmin,s.x);xmax=Math.max(xmax,s.x);ymin=Math.min(ymin,s.y);ymax=Math.max(ymax,s.y);});if(xmax-xmin<5||l.sign==='+'&&ymax-ymin<7)return null;}}

   const digits=model.components.get('E1').getObjectByName('source-voltage-digits');if(!digits?.isInstancedMesh||height(digits)<10)return null;const bm=digits.geometry.boundingBox??(digits.geometry.computeBoundingBox(),digits.geometry.boundingBox),mx=new T.Matrix4();for(let i=0;i<digits.count;i++){digits.getMatrixAt(i,mx);if(!witness(V(0,0,bm.max.z).applyMatrix4(mx).applyMatrix4(digits.matrixWorld),digits))return null;}
   if(model.frame.mode==='wire'){
    const info=wireInfo(model);if(!info)return null;
    // Sample actual mesh face centroids (not an inflated synthetic pick
    // rectangle). Require at least one currently visible true source lead
    // face and the unused actual jack's solid mouth or recessed floor.
    function realWitness(meshes,target){
      for(const mesh of meshes){if(!mesh?.geometry?.attributes?.position)continue;const a=mesh.geometry.attributes.position,i=mesh.geometry.index,count=i?.count??a.count,st=Math.max(1,Math.floor(count/3/120))*3;
       for(let k=0;k+2<count;k+=st){const point=V();for(let j=0;j<3;j++)point.add(V().fromBufferAttribute(a,i?i.getX(k+j):k+j));point.multiplyScalar(1/3);if(witness(mesh.localToWorld(point),target))return true;}}
      return false;
    }
    const lead=info.lead.lead,plug=lead.getObjectByName('circuit-lead-plug-b'),sleeve=lead.getObjectByName('circuit-lead-sleeve-b'),dest=info.empty.socket;
    if(!realWitness([plug,sleeve,info.lead.tube],lead)||!realWitness([dest.getObjectByName('circuit-terminal-open-brass-jack'),dest.getObjectByName('circuit-terminal-recessed-contact'),dest.getObjectByName('circuit-terminal-insulator')],dest))return null;
   }
   return points;
  }
  function required(model){const r=new Set();for(const b of model.banks.values()){r.add(b.bridge);for(const s of b.sockets)r.add(s.socket.getObjectByName('circuit-terminal-open-brass-jack'));}for(const l of model.leads)r.add(l.tube);for(const l of model.labels)for(const m of l.strokes)r.add(m);for(const [id,p] of model.components){if(id==='E1'){r.add(p.getObjectByName('source-voltage-digits'));r.add(p.getObjectByName('source-powder-coated-metal-enclosure'));}else if(id==='S1'){for(const m of model.actuators)r.add(m);}else r.add(p.getObjectByName('circuit-resistor-ceramic'));}
   if(model.frame.mode==='wire'){const q=wireInfo(model);if(!q)return [null];r.add(q.lead.lead.getObjectByName('circuit-lead-plug-b'));r.add(q.lead.lead.getObjectByName('circuit-lead-sleeve-b'));r.add(q.empty.socket.getObjectByName('circuit-terminal-recessed-contact'));r.add(q.occupied.socket.getObjectByName('circuit-terminal-open-brass-jack'));}
   return [...r];}
  function wireInfo(model){
   const f=model?.frame;if(f?.mode!=='wire'||!['D','E'].includes(f.wireTarget))return null;
   const t=f.wireTarget,u=t==='D'?'E':'D',part=f.model.parts.find(x=>x.id==='R2');
   if(!part||part.a!=='C'||part.b!==t)return null;
   const occupied=model.banks.get(t)?.sockets.find(j=>j.branch==='R2'&&j.end==='b'),empty=model.banks.get(u)?.sockets.find(j=>j.branch==='R2'&&j.end==='b'),matches=model.leads.filter(x=>x.branch==='R2'&&x.side==='b');
   if(!occupied||!empty||occupied.occupied!==true||empty.occupied!==false||matches.length!==1)return null;
   const lead=matches[0],plug=lead.lead.getObjectByName('circuit-lead-plug-b'),floor=empty.socket.getObjectByName('circuit-terminal-recessed-contact');
   if(!plug||!floor||!lead.plugs.b||plug.parent!==lead.lead||!model.root.getObjectById(floor.id)||occupied.socket.parent!==model.root||empty.socket.parent!==model.root||lead.lead.parent!==model.root)return null;
   model.root.updateWorldMatrix(true,true);
   const actual=plug.getWorldPosition(V()),expected=model.root.localToWorld(V(occupied.x,occupied.y,occupied.z)),absent=model.root.localToWorld(V(empty.x,empty.y,empty.z));
   if(actual.distanceTo(expected)>1e-6||actual.distanceTo(absent)<.01||Math.hypot(lead.b.x-occupied.x,lead.b.y-occupied.y,lead.b.z-occupied.z)>1e-7)return null;
   return {t,u,occupied,empty,lead};
  }
  function meta(model){const f=model.frame,E=f.model.parts.find(p=>p.id==='E1'),S=f.model.parts.find(p=>p.id==='S1');return model.components.get('E1')?.userData.volts===E.v&&model.components.get('E1')?.getObjectByName('source-voltage-digits')?.userData.text===E.v+' V'&&model.components.get('S1')?.userData.closed===S.closed&&f.model.parts.filter(p=>p.t==='R').every(p=>model.components.get(p.id)?.userData.ohms===p.r)&&f.model.parts.every(p=>['a','b'].every(e=>model.banks.get(p[e])?.sockets.some(s=>s.branch===p.id&&s.end===e)))&&(f.mode!=='wire'||!!wireInfo(model));}
  function refuse(reason){entry.setAttribute("title",reason);status.textContent=reason;return false;}
  function enter(){
   updateEntry();const s=eligible(),o=ordinary(),before=surface();if(entry.hidden||!s||!o||!before||o.seq!==before.frame||o.gl!==before.gl||o.eye!==s.camera||o.scene!==world)return refuse('原台未取得当前真实普通帧');
   const snap=structural();if(!snap||!structureOK(snap,null,true))return refuse("原实体台面未就绪");const old=o.frame.model,E=old.parts.find(p=>p.id==='E1'),S=old.parts.find(p=>p.id==='S1'),R1=old.parts.find(p=>p.id==='R1'),R2=old.parts.find(p=>p.id==='R2');let f,m,ref;
   try{f=api.frame('series',null,{volts:E.v,r1:R1.r,r2:R2.r,closed:S.closed});m=f&&api.build(f,{viewPoints:fixedViews()});const other=f&&api.frame('parallel',f);ref=other&&api.build(other,{viewPoints:fixedViews()});}catch(error){removeModel(m);removeModel(ref);return refuse("同台模型未能构造");}if(!m||!ref){removeModel(m);removeModel(ref);return refuse("模型参数无效");}
   // After potentially costly build, check same actual ordinary frame,
   // not a newly available seat or expired prebuild witness.
   if(ordinary()!==o||!structureOK(snap,null,true)||!eligible()){removeModel(m);removeModel(ref);return refuse("原台普通帧已失效");}
   const v={snapshot:snap,seat:[...s.seat],ordinaryCamera:s.camera,ordinaryPose:s.camera.matrixWorld.clone(),ordinaryProj:s.camera.projectionMatrix.clone(),model:m,reference:ref,commonCam:null,previous:null,hud:muteHud(),aria:root.getAttribute('aria-label')};visit=v;
   entry.hidden=true;top.hidden=bottom.hidden=false;root.setAttribute('data-circuit-compare','true');root.setAttribute('aria-label','原物理馆同桌串并联对照，可点击实体刀闸');paint(null);
   if(!retireCircuit()||circuit.state()!==null){close('原台未完成退役');return false;}board.visible=false;v.bounds=attach(m);if(!v.bounds||!structureOK(snap,m.root,false)){close('实体未能入原台');return false;}waiting={frame:f,model:m};returnFocus();return true;
  }
  function stable(p,checkPoints=true){const a=surface(),s=currentScope();return !!(p&&a&&s&&p.model===visit.model&&p.frame===committed&&a.frame===p.surface.frame&&a.gl===p.surface.gl&&a.layout===p.surface.layout&&p.cam.matrixWorld.equals(p.world)&&p.cam.projectionMatrix.equals(p.proj)&&meta(p.model)&&p.stamps.every(([m,v])=>visible(m)&&geomMatches(m,v))&&(!checkPoints||p.points.every(hitLayer)));}
  function read(){return shown&&stable(shown)?shown.frame:null;}
  function request(mode,patch={}){
   if(waiting||inFlight)return false;const f=read();if(!f||!visit||!sight(visit.model,shown.cam,shown.area)){close('当前实体读数不可用');return false;}if(mode===f.mode&&!Object.keys(patch).length){if(f.mode==='wire'){clearWireSelection();paint(f);}return true;}
   let next,m;try{next=api.frame(mode,f,patch);if(!next)return false;m=api.build(next,{viewPoints:fixedViews()});}catch{close('模型未能实际构造');return false;}if(!m)return false;
   if(read()!==f){removeModel(m);close('旧帧失效');return false;}waiting={frame:next,model:m};shown=null;clearWireSelection();clearPointer();paint(null);return true;
  }
  function change(key,input){clearWireSelection();const f=read();if(!f)return false;const raw=String(input.value??'').trim(),n=Number(raw),valid=raw!==''&&Number.isFinite(n)&&(key==='volts'?n>=.5&&n<=24&&Number.isInteger(n*2):n>=1&&n<=1e6);if(!valid){paint(f,'请输入有效模型参数');return false;}const p=f.model.parts.find(x=>x.id===(key==='volts'?'E1':key.toUpperCase())),old=key==='volts'?p.v:p.r;if(n===old){paint(f);return true;}return request(f.mode,{[key]:n});}
  function toggle(){const f=read();return f?request(f.mode,{closed:!f.model.parts.find(p=>p.id==='S1').closed}):false;}
  function prepare(){
   if(!visit)return null;if(!currentScope()){close('原台或画布已变化');return null;}
   const a=surface();if(!a){close('画布不可用');return null;}
   if(!waiting){if(!stable(shown))close('当前画卷已变化');return null;}
   const q=waiting;if(q.model!==visit.model){visit.previous=visit.model;visit.previous.root.removeFromParent();visit.model=q.model;visit.bounds=attach(q.model);if(!visit.bounds||!structureOK(visit.snapshot,q.model.root,false)){close('新实体不符合原台');return null;}}
   const ar=safeArea(),s=currentScope();let cam=visit.commonCam;
   if(ar&&s&&!cam){cam=detailCamera(q.model,visit.bounds,ar,s,visit.reference);visit.commonCam=cam;removeModel(visit.reference);visit.reference=null;}
   if(cam&&ar&&!fitsCamera(q.model,cam,ar))cam=null;
   const points=cam&&ar&&s&&sight(q.model,cam,ar);if(!cam){close('共同取景无法容纳完整实体');return null;}if(!points){close('当前视角读数不可辨');return null;}if(!meta(q.model)){close('模型数据不一致');return null;}
   const meshes=required(q.model);if(meshes.some(m=>!m||!visible(m)||!m.geometry?.attributes?.position?.count||!m.layers.test(cam.layers))){close('原实体网格缺失');return null;}
   const p={model:q.model,frame:q.frame,cam,area:ar,points,before:a,world:cam.matrixWorld.clone(),proj:cam.projectionMatrix.clone(),stamps:meshes.map(m=>[m,geomStamp(m)]),hooks:new Map(),submitted:new Set()};inFlight=p;
   for(const [m,stamp] of p.stamps){const old=m.onAfterRender;p.hooks.set(m,old);m.onAfterRender=function(rr,ss,ee,geometry,material,...args){old?.call(this,rr,ss,ee,geometry,material,...args);if(inFlight===p&&rr===renderer&&ss===world&&ee===cam&&geometry===m.geometry&&material===m.material&&visible(m)&&geomMatches(m,stamp))p.submitted.add(m);};}
   return p;
  }
  function present(p){
   const token=inFlight,a=surface();if(token)unbind(token);inFlight=null;
   if(!p||token!==p||!visit||!waiting||waiting.frame!==p.frame||!currentScope()||!a||a.gl!==p.before.gl||a.layout!==p.before.layout||a.frame!==p.before.frame+1||!(renderer.info?.render?.triangles>0)||!p.cam.matrixWorld.equals(p.world)||!p.cam.projectionMatrix.equals(p.proj)||p.stamps.some(([m,v])=>!p.submitted.has(m)||!visible(m)||!geomMatches(m,v))||!p.points.every(hitLayer)||!meta(p.model)){close('同帧提交失败，已退回原台');return false;}
   committed=p.frame;shown={...p,surface:a};waiting=null;removeModel(visit.previous);visit.previous=null;paint(committed);if(!safeArea()||!p.points.every(hitLayer)){close('读数被面板遮挡，返回原台');return false;}return true;
  }
  function raySolid(e){if(!read()||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;const r=shown.area.r,p={x:e.clientX,y:e.clientY};if(!hitLayer(p)||p.x<r.left||p.x>=r.right||p.y<r.top||p.y>=r.bottom)return null;const ray=new T.Raycaster();ray.setFromCamera({x:(p.x-r.left)*2/r.width-1,y:1-(p.y-r.top)*2/r.height},shown.cam);ray.near=shown.cam.near;ray.far=shown.cam.far;world.updateMatrixWorld(true);const arr=[],fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(shown.cam.projectionMatrix,shown.cam.matrixWorldInverse));world.traverseVisible(o=>{if(o.isMesh&&o.layers.test(shown.cam.layers)&&fr.intersectsObject(o))arr.push(o);});const hit=ray.intersectObjects(arr,false).find(solid);return hit?.object??null;}
  function rayTarget(e){const hit=raySolid(e);if(!hit)return null;if(shown.model.actuators.includes(hit))return {kind:'switch',obj:hit};
   const f=read(),info=wireInfo(shown.model);if(f?.mode!=='wire'||!info)return null;
   if(hit.parent===info.lead.lead)return {kind:'wire',obj:info.lead.lead};
   if(wireSelection?.frame===f&&wireSelection.lead===info.lead&&hit.parent===info.empty.socket)return {kind:'jack',obj:info.empty.socket,target:info.u};
   return null;
  }
  function pointerDown(e){if(!visit)return false;e.preventDefault();clearPointer();if(e.button!==0||e.isPrimary!==true||e.buttons!==1||!Number.isFinite(e.timeStamp)){clearWireSelection();const f=read();if(f?.mode==='wire')paint(f);return true;}const m=rayTarget(e);if(!m){clearWireSelection();const f=read();if(f?.mode==='wire')paint(f);return true;}try{root.setPointerCapture(e.pointerId);}catch{return true;}pointer={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,type:e.pointerType,m,frame:read()};returnFocus();return true;}
  function pointerMove(e){if(!visit)return false;e.preventDefault();if(pointer&&e.pointerId===pointer.id&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>4){clearPointer();clearWireSelection();const f=read();if(f?.mode==='wire')paint(f);}return true;}
  function pointerEnd(e,type){if(!visit)return false;e.preventDefault();const p=pointer;if(!p||e.pointerId!==p.id)return true;const ok=type==='pointerup'&&e.isPrimary===true&&e.button===0&&e.buttons===0&&e.pointerType===p.type&&e.timeStamp>=p.time&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=4&&root.hasPointerCapture?.(p.id)&&read()===p.frame;const actual=ok?rayTarget(e):null,sameTarget=actual&&actual.kind===p.m.kind&&actual.obj===p.m.obj&&actual.target===p.m.target;clearPointer();
   if(!sameTarget){clearWireSelection();const f=read();if(f?.mode==='wire')paint(f);return true;}
   if(actual.kind==='switch'){clearWireSelection();toggle();return true;}
   const f=read(),q=wireInfo(shown?.model);if(!f||!q){clearWireSelection();return true;}
   if(actual.kind==='wire'){wireSelection={frame:f,lead:q.lead};paint(f,'已选橙线 · 点 '+q.u+' 空孔');return true;}
   if(actual.kind==='jack'&&wireSelection?.frame===f&&wireSelection.lead===q.lead&&actual.target===q.u){clearWireSelection();request('wire',{target:q.u});}
   return true;}
  function key(e){if(!visit)return false;if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return true;if(e.key==='Escape'){e.preventDefault();close('已返回',true);return true;}if(owns(e.target))return true;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e',' '].includes(String(e.key).toLowerCase()))e.preventDefault();return true;}
  function dispose(){if(dead)return;close('退出');dead=true;entry.remove();top.remove();bottom.remove();}
  return Object.freeze({get active(){return !!visit;},get blocks(){return block();},get blocksOrdinary(){return !!visit||poison;},get handback(){return !!handback;},finishHandback,get entry(){return entry;},updateEntry,enter,close,prepare,present,read,pointerDown,pointerMove,pointerEnd,key,owns,dispose,current:()=>visit?.model??null});
 }
 return Object.freeze({install});
});
