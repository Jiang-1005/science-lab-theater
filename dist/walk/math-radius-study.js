(function(g){'use strict';
function build(T,parent,{w=9,d=6.2,interactive=false}={}){
 const root=new T.Group();root.name='Fixed circular radius study on a bearing stand';parent.add(root);
 const left=2.735,right=Math.min(4.10,w/2-.32);
 root.position.set((left+right)/2,0,d/2-1.42);
 const m=(c,r=.69,metalness=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness});
 const blue=m('#3c577c',.55,.04),birch=m('#b89870'),ochre=m('#c6a76b',.57),ink=m('#34414b',.76);
 // Give only the actual radius arm a darker bronze finish so the
 // center-to-rim direction is distinct from the wooden face.
 const radiusArm=m('#69412b',.57);
 const bags=new Map(),n=new T.Vector3(),v=new T.Vector3(),nx=new T.Matrix3();
 function push(geo,mat,x=0,y=0,z=0,quat){
  let b=bags.get(mat);if(!b){b={p:[],n:[],uv:[],id:[]};bags.set(mat,b);}
  const pose=new T.Matrix4().compose(new T.Vector3(x,y,z),quat||new T.Quaternion(),new T.Vector3(1,1,1));
  nx.getNormalMatrix(pose);const p=geo.attributes.position,q=geo.attributes.normal,uv=geo.attributes.uv,k=b.p.length/3;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(pose);n.fromBufferAttribute(q,i).applyMatrix3(nx).normalize();
   b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);b.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0);
  }
  if(geo.index){for(let i=0;i<geo.index.count;i++)b.id.push(k+geo.index.getX(i));}else for(let i=0;i<p.count;i++)b.id.push(k+i);
  geo.dispose();
 }
 const box=(c,x,y,z,a,b,d)=>push(new T.BoxGeometry(a,b,d),c,x,y,z);
 const R=.362,ringOuter=.379,cy=1.425,z=.031;
 // The displayed mathematical circle should stay circular when the teacher
 // approaches the actual model. Match the two angular lattices so the
 // wooden disk and its blue inner rim share the same physical boundary.
 const circularSegments=128;
 const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
 const radial=new T.Vector3(.8,.6,0),shaft=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),radial);
 function beam(mat,a,b,z0,width,thickness){
   const mid=(a+b)/2;
   push(new T.BoxGeometry(width,b-a,thickness),mat,radial.x*mid,cy+radial.y*mid,z0,shaft);
 }
 for(const x of [-.407,.407])for(const z0 of [-.175,.175]){
   box(ink,x,.025,z0,.092,.05,.095);box(blue,x,.431,z0,.049,.778,.052);
 }
 for(const z0 of [-.175,.175])box(blue,0,.814,z0,.865,.062,.052);
 box(birch,0,.868,0,.966,.054,.493);
 // The rear spine visibly connects the hub to the base; it isn't a floating ring.
 box(blue,0,1.155,-.079,.114,.522,.128);
 box(ochre,0,.961,-.045,.282,.131,.145);
 push(new T.CylinderGeometry(.052,.052,.104,24),ink,0,cy,-.026,flat);
 push(new T.CylinderGeometry(R,R,.038,circularSegments),birch,0,cy,z,flat);
 const ring=new T.Shape();ring.absarc(0,0,ringOuter,0,Math.PI*2,false);
 const open=new T.Path();open.absarc(0,0,R,0,Math.PI*2,true);ring.holes.push(open);
 push(new T.ExtrudeGeometry(ring,{depth:.055,bevelEnabled:false,curveSegments:circularSegments/2}),blue,0,cy,z-.022);
 // Both ends of the actual indicator support meet fixed hardware. There is
 // no scale or mechanism claim: this device shows a static center-to-rim line.
 const armStart=bags.get(ochre).id.length;
 if(!interactive)beam(ochre,0,R,z+.027,.034,.018);
 const armEnd=bags.get(ochre).id.length;
 push(new T.CylinderGeometry(.049,.049,.082,24),ink,0,cy,z+.022,flat);
 if(!interactive){
  push(new T.CylinderGeometry(.026,.027,.015,20),ochre,0,cy,z+.068,flat);
  push(new T.CylinderGeometry(.018,.018,.017,16),ochre,R*.8,cy+R*.6,z+.035,flat);
 }
 for(const [mat,b] of bags){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setIndex(b.id);geo.computeBoundingSphere();
  let finish=mat;
  if(mat===ochre&&!interactive){
   // Preserve the support and both original gold end fittings. Only the
   // actual existing arm indices receive the contrasting material.
   geo.addGroup(0,armStart,0);geo.addGroup(armStart,armEnd-armStart,1);
   geo.addGroup(armEnd,b.id.length-armEnd,0);finish=[ochre,radiusArm];
  }
  const o=new T.Mesh(geo,finish);o.name='opaque fixed circular study | body and support';o.receiveShadow=true;root.add(o);
 }
 const study={radius:R,centerY:cy};
 if(!interactive)return {root,study};
 // The original passive reference stays the default. The live teaching
 // variant turns one real arm on the existing fixed axle, beyond the lip.
 const rotor=new T.Group();rotor.name='radius study | rotating bearing arm';
 const depth=.018,back=z+.043,outer=.064,bore=.050,width=.017,
  alpha=Math.asin(width/outer),join=Math.sqrt(outer*outer-width*width);
 rotor.position.set(0,cy,back);root.add(rotor);
 // Explicit shared contour samples avoid near-coincident implicit arc
 // connectors and leave a genuinely watertight annulus after welding.
 const outlinePoints=[new T.Vector2(join,-width),new T.Vector2(R,-width)];
 for(let i=1;i<32;i++){const a=-Math.PI/2+i*Math.PI/32;outlinePoints.push(new T.Vector2(R+width*Math.cos(a),width*Math.sin(a)));}
 outlinePoints.push(new T.Vector2(R,width),new T.Vector2(join,width));
 for(let i=1;i<112;i++){const a=alpha+i*(Math.PI*2-2*alpha)/112;outlinePoints.push(new T.Vector2(outer*Math.cos(a),outer*Math.sin(a)));}
 const outline=new T.Shape(outlinePoints);outline.closePath();
 const hole=new T.Path(Array.from({length:128},(_,i)=>{const a=-i*Math.PI*2/128;return new T.Vector2(bore*Math.cos(a),bore*Math.sin(a));}));hole.closePath();outline.holes.push(hole);
 const add=(parent,name,geometry,material,x,y,z0,q)=>{
  const o=new T.Mesh(geometry,material);o.name=name;o.position.set(x,y,z0);if(q)o.quaternion.copy(q);
  o.userData.keepInstanceTransform=true;o.receiveShadow=true;parent.add(o);return o;
 };
 const arm=add(rotor,'radius study | solid annular rotor and bronze arm',
  new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:64,steps:1}),radiusArm,0,0,0);
 const handle=add(rotor,'radius study | rim point handle',new T.CylinderGeometry(.018,.018,.017,32),ochre,R,0,depth+.0085,flat);
 // The original shaft ends at z+.063 (.094 m); the rotor clears it
 // radially and ends .002 m behind a real retaining washer.
 const washer=add(root,'radius study | axial retaining washer',
  new T.LatheGeometry([[.027,0],[.063,0],[.063,.006],[.027,.006],[.027,0]].map(([x,y])=>new T.Vector2(x,y)),96),
  ink,0,cy,z+.063,flat);
 const hub=add(root,'radius study | fixed center hub cap',new T.CylinderGeometry(.026,.027,.015,20),ochre,0,cy,z+.068,flat);
 let angle=Math.atan2(radial.y,radial.x);
 function setAngle(a){if(!Number.isFinite(a))return false;angle=((a%(Math.PI*2))+(Math.PI*2))%(Math.PI*2);rotor.rotation.z=angle;rotor.updateMatrixWorld(true);return true;}
 rotor.rotation.z=angle;root.updateMatrixWorld(true);
 return {root,study,mechanism:Object.freeze({rotor,arm,handle,hub,washer,getAngle:()=>angle,setAngle})};
}

// One optional near observation of the real, mounted radius instrument.
// It neither moves the walker nor changes any mathematics workbench session.
function createVisit({T,model,scene,renderer,walker,viewport,canvas,returnButton,document:doc=g.document,
 surface,scope,uncovered,resetKeys=()=>{},focusRoot=()=>viewport.focus?.({preventScroll:true})}={}){
 const part=model?.mechanism,root=model?.root;
 if(!part||!root||!scene||!renderer||!walker||!viewport||!canvas||!returnButton||
    typeof surface!=='function'||typeof scope!=='function'||typeof uncovered!=='function')return null;
 const tau=2*Math.PI,R=model.study.radius,cy=model.study.centerY,eye=new T.OrthographicCamera(-1,1,1,-1,.018,20),
  ray=new T.Raycaster(),plane=new T.Plane(),normal=new T.Vector3(),world=new T.Vector3(),receipt=new Map();
 const pieces=[part.arm,part.handle,part.hub,part.washer],authored=pieces.map(o=>({o,g:o.geometry,m:o.material,
  p:o.geometry.attributes.position,i:o.geometry.index,pv:o.geometry.attributes.position.version,iv:o.geometry.index?.version,
  start:o.geometry.drawRange.start,count:o.geometry.drawRange.count,side:o.material.side,color:o.material.color.getHex()}));
 const priorHooks=new Map(),span=returnButton.querySelector('span'),host=viewport.parentElement;
 if(!span)return null;
 let active=false,image=false,dead=false,held=null,entry=null,viewLease=null,ordinary=null,shownAngle=part.getAngle(),lastLayout=null,parked=null;
 const normalAngle=a=>((a%tau)+tau)%tau;
 const worldVisible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return !!o&&scene.getObjectById(o.id)===o;};
 function healthy(){
  return !dead&&worldVisible(root)&&pieces.every((o,k)=>{const a=authored[k],q=o.geometry,m=o.material;
    return worldVisible(o)&&q===a.g&&m===a.m&&q.attributes.position===a.p&&q.index===a.i&&
     a.p.version===a.pv&&a.i?.version===a.iv&&q.drawRange.start===a.start&&q.drawRange.count===a.count&&
     m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&m.transparent!==true&&m.opacity===1&&
     m.side===a.side&&m.color.getHex()===a.color;});
 }
 function liveSurface(){
  const s=surface(),r=viewport.getBoundingClientRect?.();
  return s&&r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>30&&r.height>30&&
    renderer.domElement===canvas&&doc.hidden!==true&&doc.visibilityState!=='hidden'&&doc.hasFocus?.()!==false?
    {gl:s.gl,frame:s.frame,layout:s.layout,r}:null;
 }
 function submitted(o,display,origin,camera,geometry,material,group){
  const s=liveSurface(),count=geometry?.index?.count??geometry?.attributes?.position?.count;
  if(!s||display!==renderer||origin!==scene||geometry!==o.geometry||material!==o.material||
     !worldVisible(o)||!camera?.layers.test(o.layers)||(!Number.isSafeInteger(count)||count<3)||
     geometry.drawRange.start!==0||geometry.drawRange.count<count||
     (group&&(group.start!==0||group.count<count)))return;
  receipt.set(o,{camera,gl:s.gl,layout:s.layout,frame:s.frame,world:camera.matrixWorld.clone(),proj:camera.projectionMatrix.clone(),
    matrix:o.matrixWorld.clone(),angle:part.getAngle()});
 }
 for(const o of [part.hub,part.handle]){
  const after=o.onAfterRender;priorHooks.set(o,after);
  o.onAfterRender=function(...args){after?.apply(this,args);submitted(o,...args);};
 }
 function current(o,camera,s=liveSurface()){
  const t=receipt.get(o);return !!s&&!!t&&healthy()&&t.camera===camera&&t.gl===s.gl&&t.layout===s.layout&&t.frame===s.frame&&
    t.world.equals(camera.matrixWorld)&&t.proj.equals(camera.projectionMatrix)&&t.matrix.equals(o.matrixWorld)&&
    t.angle===part.getAngle()?t:null;
 }
 function rayFor(x,y,camera,s=liveSurface(),allowCover=false){
  const r=s?.r;if(!r||![x,y].every(Number.isFinite)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height||
     (!allowCover&&!uncovered(x,y)))return null;
  ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},camera);return ray;
 }
 function first(q,camera){
  return q?.intersectObject(scene,true).find(h=>{
    const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
    return o.isMesh&&worldVisible(o)&&camera.layers.test(o.layers)&&m&&m.visible!==false&&m.transparent!==true&&
      m.colorWrite!==false&&m.depthWrite!==false&&(m.opacity??1)>=.999;
  })?.object??null;
 }
 function retire(restore=true){
  const h=held;held=null;
  if(h)try{if(viewport.hasPointerCapture?.(h.id))viewport.releasePointerCapture(h.id);}catch(_){}
  if(restore&&part.getAngle()!==shownAngle)part.setAngle(shownAngle);
 }
 function restoreUI(){if(!parked)return;const p=parked;parked=null;
  span.textContent=p.word;returnButton.hidden=p.hidden;if(p.label===null)returnButton.removeAttribute('aria-label');else returnButton.setAttribute('aria-label',p.label);
  if(p.aria===null)viewport.removeAttribute('aria-label');else viewport.setAttribute('aria-label',p.aria);
  for(const [n,v]of p.hide)n.hidden=v;
 }
 function close(focus=true){entry=null;if(!active)return false;retire();active=false;viewLease=null;ordinary=null;lastLayout=null;
  restoreUI();resetKeys();if(focus)focusRoot();return true;}
 function open(q){
  const s=liveSurface();if(dead||active||image||!scope()||!s||!ordinary||ordinary!==current(part.hub,walker,s)||
     !q?.intersectObject(part.hub,false).length||first(q,walker)!==part.hub)return false;
  shownAngle=part.getAngle();active=true;viewLease=null;ordinary=null;lastLayout=null;resetKeys();
  const hide=['.movement','.keys','.statusWidget'].map(k=>host?.querySelector(k)).filter(Boolean).map(n=>[n,n.hidden]);
  parked={word:span.textContent,hidden:returnButton.hidden,label:returnButton.getAttribute('aria-label'),aria:viewport.getAttribute('aria-label'),hide};
  for(const [n]of hide)n.hidden=true;
  span.textContent='返回漫游';returnButton.setAttribute('aria-label','返回原漫游视角');returnButton.hidden=false;
  viewport.setAttribute('aria-label','同圆半径：拖动外缘把手，左右方向键也可旋转，Esc 返回漫游');
  focusRoot();return true;
 }
 const clean=e=>e&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&!e.isComposing;
 function openFrom(q,e){
  const p=entry;entry=null;
  if(!p||p.terminal!==e||p.id!==e.pointerId)return false;
  const actual=rayFor(e.clientX,e.clientY,walker);
  return !!actual&&open(actual);
 }
 function openCenter(e){
  entry=null;const s=liveSurface();if(!s||e.target!==viewport||e.repeat||!clean(e))return false;
  const q=rayFor(s.r.left+s.r.width*.5,s.r.top+s.r.height*.5,walker,s);return !!q&&open(q);
 }
 function fit(s){
  const aspect=s.r.width/s.r.height,h=Math.max(.49,.42/aspect),w=h*aspect;
  eye.left=-w;eye.right=w;eye.top=h;eye.bottom=-h;
  root.updateWorldMatrix(true,false);eye.position.copy(root.localToWorld(new T.Vector3(0,cy+.225,.707)));
  eye.up.set(0,1,0).transformDirection(root.matrixWorld);
  eye.lookAt(root.localToWorld(new T.Vector3(0,cy,.031)));eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
 }
 function draw(){
  if(!active)return false;const s=liveSurface();if(!s||!scope()||!healthy()){close(false);return false;}
  if(lastLayout!==null&&lastLayout!==s.layout)retire();
  lastLayout=s.layout;fit(s);receipt.delete(part.hub);receipt.delete(part.handle);
  image=true; // Even a failed callback can leave near-camera pixels on the canvas.
  try{renderer.render(scene,eye);}catch(_){close(false);return false;}
  const after=liveSurface(),hub=current(part.hub,eye,after),handle=current(part.handle,eye,after);
  if(!after||after.frame===s.frame||after.gl!==s.gl||after.layout!==s.layout||!hub||!handle){close(false);return false;}
  image=true;shownAngle=part.getAngle();viewLease={gl:after.gl,layout:after.layout,frame:after.frame,world:eye.matrixWorld.clone(),proj:eye.projectionMatrix.clone()};
  return true;
 }
 function ordinaryFrame(display,origin,camera,before){
  // Normal walker capture makes the general scope temporarily false.
  // Retain the actual *newly delivered* same-eye hub receipt only for
  // the already-qualified short-press; an unconsumed terminal cannot linger.
  if(entry?.terminal)entry=null;
  if(!image&&!scope()&&!entry){ordinary=null;return false;}
  const s=liveSurface();if(dead||active||!s||display!==renderer||origin!==scene||camera!==walker||
     !Number.isSafeInteger(before)||before===s.frame||!(renderer.info?.render?.triangles>0))return false;
  image=false;ordinary=scope()||entry?current(part.hub,walker,s):null;return true;
 }
 function angleAt(e,s){
  const q=rayFor(e.clientX,e.clientY,eye,s);if(!q)return null;
  normal.set(0,0,1).transformDirection(root.matrixWorld);world.copy(root.localToWorld(new T.Vector3(0,cy,.109)));
  plane.setFromNormalAndCoplanarPoint(normal,world);
  if(!q.ray.intersectPlane(plane,world))return null;root.worldToLocal(world);
  const dy=world.y-cy;if(Math.hypot(world.x,dy)<R*.20)return null;
  return Math.atan2(dy,world.x);
 }
 function contacts(e,id,type,down,terminal=false){
  return clean(e)&&e.pointerId===id&&e.pointerType===type&&e.isPrimary===true&&
   Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Number.isFinite(e.timeStamp)&&
   (terminal?e.button===0&&e.buttons===0:down?e.button===0&&e.buttons===1:(e.button===0||e.button===-1)&&e.buttons===1);
 }
 function owner(h,s){
  return !!h&&!!s&&active&&scope()&&healthy()&&viewLease&&viewLease.gl===s.gl&&viewLease.layout===s.layout&&
   viewLease.frame===s.frame&&viewLease.world.equals(eye.matrixWorld)&&viewLease.proj.equals(eye.projectionMatrix)&&
   viewport.hasPointerCapture?.(h.id)&&h.layout===s.layout;
 }
 // Observe the existing ordinary walker short-press without taking its
 // capture. A sweep away and back (including coalesced samples) remains
 // a camera gesture and cannot accidentally open this observation.
 function samples(e){
  const a=e.getCoalescedEvents?.()??[];
  if(!Array.isArray(a)||a.length>2048)throw Error('invalid pointer packet');
  return [...a,e];
 }
 function observeDown(e){
  entry=null;const s=liveSurface();
  if(!s||!scope()||!ordinary||ordinary!==current(part.hub,walker,s)||!contacts(e,e.pointerId,e.pointerType,true)||
    !['mouse','pen','touch'].includes(e.pointerType))return;
  const q=rayFor(e.clientX,e.clientY,walker,s);if(!q?.intersectObject(part.hub,false).length||first(q,walker)!==part.hub)return;
  try{if(samples(e).length!==1)return;}catch(_){return;}
  entry={id:e.pointerId,type:e.pointerType,start:e.timeStamp,last:e.timeStamp,x:e.clientX,y:e.clientY,layout:s.layout,terminal:null};
 }
 function observeEntry(e,terminal=false){
  const p=entry;if(!p||e.pointerId!==p.id)return;
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<p.start)return;
  const s=liveSurface();if(!s||s.layout!==p.layout||!viewport.hasPointerCapture?.(p.id)){entry=null;return;}
  let list;try{list=samples(e);}catch(_){entry=null;return;}
  let t=p.last;
  for(let i=0;i<list.length;i++){const a=list[i],end=terminal&&i===list.length-1;
   if(!contacts(a,p.id,p.type,false,end)||a.timeStamp<t||a.timeStamp>e.timeStamp||
      Math.hypot(a.clientX-p.x,a.clientY-p.y)>=4){entry=null;return;}t=a.timeStamp;
  }
  p.last=t;if(terminal)p.terminal=e;
 }
 function down(e){
  if(!active&&!image){observeDown(e);return false;}e.preventDefault();
  if(!active)return true;if(held){retire();return true;}
  const s=liveSurface();if(!s||!scope()||!healthy()||!current(part.handle,eye,s)||
    !contacts(e,e.pointerId,e.pointerType,true)||!['mouse','pen','touch'].includes(e.pointerType)||
    !rayFor(e.clientX,e.clientY,eye,s)?.intersectObject(part.handle,false).length||
    first(ray,eye)!==part.handle)return true;
  try{if(samples(e).length!==1)return true;}catch(_){return true;}
  const a=angleAt(e,s);if(a===null)return true;
  try{viewport.setPointerCapture(e.pointerId);}catch(_){return true;}
  if(!viewport.hasPointerCapture?.(e.pointerId))return true;
  held={id:e.pointerId,type:e.pointerType,start:e.timeStamp,last:e.timeStamp,layout:s.layout,offset:part.getAngle()-a};
  focusRoot();return true;
 }
 function packet(e,terminal=false){
  const h=held,s=liveSurface();if(!h||e.pointerId!==h.id)return false;
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<h.start)return false;
  if(!owner(h,s)){retire();return false;}
  let list;try{list=samples(e);}catch(_){retire();return false;}
  let t=h.last,next=part.getAngle();
  for(let i=0;i<list.length;i++){const a=list[i],isEnd=terminal&&i===list.length-1;
   if(!contacts(a,h.id,h.type,false,isEnd)||a.timeStamp<t||a.timeStamp>e.timeStamp){retire();return false;}
   const theta=angleAt(a,s);if(theta===null){retire();return false;}next=normalAngle(theta+h.offset);t=a.timeStamp;
  }
  h.last=t;part.setAngle(next);return true;
 }
 function move(e){if(!active&&!image){observeEntry(e);return false;}e.preventDefault();if(active&&held&&e.pointerId===held.id)packet(e);return true;}
 function end(e,type){if(!active&&!image){if(type==='pointerup')observeEntry(e,true);else if(entry?.id===e.pointerId)entry=null;return false;}e.preventDefault();const h=held;
  if(!active||!h||e.pointerId!==h.id)return true;
  if(Number.isFinite(e.timeStamp)&&e.timeStamp<h.start||type==='lostpointercapture'&&viewport.hasPointerCapture?.(h.id))return true;
  if(type==='pointerup'){const ok=packet(e,true);if(ok&&held===h)retire(false);else if(held===h)retire();}
  else retire();return true;
 }
 function competing(e){if(entry&&e.pointerId!==entry.id)entry=null;if(!active||!held||e.pointerId===held.id)return false;
  retire();return viewport.contains(e.target);}
 function key(e,k){
  if(!active&&!image)return false;
  if(k==='escape'&&!e.defaultPrevented){e.preventDefault();close();return true;}
  if(e.target===returnButton&&(k===' '||k==='enter'))return false;
  if(active&&['arrowleft','arrowright'].includes(k)&&e.target===viewport&&!held&&!e.defaultPrevented&&clean(e)&&
      current(part.handle,eye)&&scope()){
    part.setAngle(part.getAngle()+(k==='arrowleft'?1:-1)*Math.PI/36);e.preventDefault();return true;
  }
  if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','shift','e','home',' '].includes(k)){e.preventDefault();return true;}
  return false;
 }
 function wheel(e){if(!active&&!image)return false;e.preventDefault();retire();return true;}
 const lose=()=>{entry=null;close(false);ordinary=null;},visibility=()=>{if(doc.hidden||doc.visibilityState==='hidden')lose();};
 g.addEventListener?.('blur',lose);g.addEventListener?.('pagehide',lose);doc.addEventListener?.('visibilitychange',visibility);canvas.addEventListener?.('webglcontextlost',lose);
 function dispose(){if(dead)return;close();dead=true;image=false;ordinary=null;for(const [o,h]of priorHooks)o.onAfterRender=h;
  g.removeEventListener?.('blur',lose);g.removeEventListener?.('pagehide',lose);doc.removeEventListener?.('visibilitychange',visibility);canvas.removeEventListener?.('webglcontextlost',lose);}
 return Object.freeze({openFrom,openCenter,draw,ordinaryFrame,down,move,end,competing,key,wheel,close,dispose,active:()=>active,canvasShown:()=>image});
}
g.ScienceMathRadiusStudy=Object.freeze({build,createVisit});
})(typeof window==='object'?window:globalThis);
