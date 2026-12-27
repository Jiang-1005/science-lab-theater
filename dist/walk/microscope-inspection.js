(function(g){'use strict';
 const finite=(...n)=>n.every(Number.isFinite),L=.30,R=.67,skin=.025;
 const wrap=a=>((a%360)+360)%360,delta=(a,b)=>wrap(b-a+180)-180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function install({T,room,ctl,shot,scene,renderer,root,canvas,ordinaryCamera,scope,surface,orbit,focus,openEye,closeEye,reduced}){
  const model=room.stage.root,anchor=room.anchor,doc=root.ownerDocument;
  if(!orbit?.pose||!orbit.turn||!model||model.parent!==anchor||!model.scale.equals(new T.Vector3(.086,.086,.086)))return null;
  const V=(...v)=>new T.Vector3(...v),B=()=>new T.Box3(),normal=model.position.clone(),rotation=model.quaternion.clone(),scale=model.scale.clone();
  const slab=anchor.getObjectByName('quartz-slab');if(!slab||slab.parent!==anchor)return null;anchor.updateWorldMatrix(true,true);const slabPose=slab.matrixWorld.clone();
  const feet=[];for(const x of [-1.66,1.66])for(const z of [-2.86,2.04])feet.push(V(normal.x+x*scale.x,.794,normal.z+z*scale.z));
  const savedProps=new Set(),solid=o=>o.isMesh&&o.geometry?.attributes?.position?.count&&!Array.isArray(o.material)&&o.material?.visible!==false&&!o.material?.transparent&&o.material?.depthWrite&&o.material?.colorWrite;
  // On the original microscope root, never attach a duplicate to an orbit camera.
  const holder=new T.Group();holder.name='open four-foot microscope inspection support';holder.visible=false;anchor.add(holder);
  const steel=new T.MeshStandardMaterial({color:'#7b9899',metalness:.72,roughness:.31}),baseMat=new T.MeshStandardMaterial({color:'#315c59',roughness:.42,metalness:.45}),capMat=new T.MeshStandardMaterial({color:'#aebcbe',roughness:.29,metalness:.67}),ringMat=new T.MeshStandardMaterial({color:'#ba9a58',roughness:.36,metalness:.62});
  const tube=new T.CylinderGeometry(1,1,1,48),parts=feet.map((f,i)=>{
   const post=new T.Group();post.name='inspection-foot-support-'+(i+1);post.position.copy(f);holder.add(post);
   const make=(name,mat)=>{const m=new T.Mesh(tube,mat);m.name=name;post.add(m);return m;};
   return {post,base:make('bearing pedestal',baseMat),outer:make('outer lift column',steel),inner:make('inner lift spindle',capMat),collar:make('locking collar',ringMat),top:make('foot bearing pad',baseMat)};
  });
  const panel=doc.createElement('section');panel.id='micro-inspect-controls';panel.hidden=true;panel.setAttribute('aria-label','显微镜结构近观');
  const button=(id,text,fn,parent=panel)=>{const e=doc.createElement('button');e.id=id;e.type='button';e.textContent=text;e.addEventListener('click',()=>{if(!e.disabled&&!e.hidden)fn()});parent.append(e);return e;};
  const entry=button('micro-inspect-enter','结构近观',enter,ctl.element);
  const front=button('micro-inspect-front','正视',()=>setView(270,0)),top=button('micro-inspect-top','俯看',()=>setView(270,90)),bottom=button('micro-inspect-bottom','底视',()=>setView(270,-90));
  const minus=button('micro-inspect-less','−',()=>changeZoom(1/1.12)),plus=button('micro-inspect-more','＋',()=>changeZoom(1.12)),back=button('micro-inspect-back','回操作位',leave);
  minus.setAttribute('aria-label','缩小观察');plus.setAttribute('aria-label','放大观察');doc.querySelector('main').append(panel);
  let phase='idle',opened=false,activeQ=null,height=0,clock=null,pose={azimuth:270,elevation:0},goal={...pose},zoom=1,eye=null,entryEye=null,token=null,lease=null,ordinary=null,held=null,pinch=null,handback=false,disposed=false,routeQueue=[],routePose=null;
  const cam=new T.OrthographicCamera(-1,1,1,-1,.006,12);
  const originalFootprint=()=>model.position.equals(normal)&&model.quaternion.equals(rotation)&&model.scale.equals(scale);
  function setHeight(h){
   height=clamp(h,0,L);model.position.copy(normal);model.position.y+=height;
   holder.visible=height>1e-7;const put=(o,rad,lo,hi)=>{o.scale.set(rad,Math.max(hi-lo,1e-7),rad);o.position.y=(lo+hi)/2;};
   for(const p of parts){
    const a=.10*height,b=.64*height,c=.56*height,d=.91*height;
    put(p.base,.028,0,a);put(p.outer,.0185,a*.8,b);put(p.inner,.013,c,d);put(p.collar,.021,b-.045*height,b+.045*height);put(p.top,.020,d-.015*height,height);
   }
   anchor.updateWorldMatrix(true,true);
  }
  const originalVisible=()=>{for(let p=model;p;p=p.parent)if(!p.visible)return false;return slab.visible&&slab.matrixWorld.equals(slabPose)&&model.parent===anchor&&scene.getObjectById(model.id)===model&&holder.parent===anchor;};
  function occupied(){
   // Conservative physical exclusion volumes from the exact original model's
   // current assembled meshes, original stone top and actual four supports.
   const modelBox=B().setFromObject(model).expandByScalar(skin),slabBox=B().setFromObject(slab).expandByScalar(skin);
   const out=[modelBox,slabBox];
   const rack=room.stage.stock;if(rack?.visible)out.push(B().setFromObject(rack.root).expandByScalar(skin));
   if(holder.visible)for(const p of parts){const bb=B().setFromObject(p.post).expandByScalar(skin);out.push(bb);}
   return {modelBox,boxes:out};
  }
  function segmentClear(a,b,boxes){
   if(boxes.some(o=>o.containsPoint(a)||o.containsPoint(b)))return false;
   const d=b.clone().sub(a),n=d.length();if(n<1e-9)return true;
   const ray=new T.Ray(a,d.multiplyScalar(1/n)),hit=V();
   return !boxes.some(o=>ray.intersectBox(o,hit)&&hit.distanceTo(a)<n+1e-8);
  }
  function center(){const b=B().setFromObject(model);return b.getCenter(V());}
  function orbital(p,ctr){const o=orbit.pose(p,ctr.toArray(),R);return {ideal:V(...o.position),up:V(...o.up)}}
  function solveEye(from,ideal,boxes){
   if(segmentClear(from,ideal,boxes))return ideal;
   const candidates=[];function add(p){if(!boxes.some(b=>b.containsPoint(p)))candidates.push(p);}
   add(ideal.clone());
   for(const s of [.04,.08,.12,.16,.20,.24])for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]){
    if(!x&&!y&&!z)continue;add(ideal.clone().addScaledVector(V(x,y,z).normalize(),s));
   }
   candidates.sort((a,b)=>a.distanceToSquared(ideal)-b.distanceToSquared(ideal)||a.distanceToSquared(from)-b.distanceToSquared(from));
   const direct=candidates.find(p=>segmentClear(from,p,boxes));if(direct)return direct;
   // A post can lie between two otherwise legal camera endpoints. Do NOT
   // jump through the post: find a small visible-route around its actual
   // conservative world box and render each intermediate waypoint.
   const nodes=[from.clone()],near=p=>p.distanceTo(from)<.48&&p.distanceTo(ideal)<.48&&!boxes.some(b=>b.containsPoint(p));
   const ys=[from.y,ideal.y,(from.y+ideal.y)/2,boxes[0].min.y-.015,boxes[1].max.y+.015];
   for(const o of boxes.slice(2))for(const x of [o.min.x-.012,o.max.x+.012])for(const z of [o.min.z-.012,o.max.z+.012])for(const y of ys){const p=V(x,y,z);if(near(p))nodes.push(p);}
   const n=nodes.length,dist=new Array(n).fill(Infinity),parent=new Array(n).fill(-1),seen=new Set();dist[0]=0;
   for(let i=0;i<n;i++){let u=-1;for(let k=0;k<n;k++)if(!seen.has(k)&&(u<0||dist[k]<dist[u]))u=k;if(u<0||!Number.isFinite(dist[u]))break;seen.add(u);
    for(let v=1;v<n;v++){if(seen.has(v))continue;const d=dist[u]+nodes[u].distanceTo(nodes[v]);if(d<dist[v]&&d<.80&&segmentClear(nodes[u],nodes[v],boxes)){dist[v]=d;parent[v]=u;}}
   }
   for(const target of candidates){
    let best=-1,bestCost=Infinity;for(let i=1;i<n;i++){const cost=dist[i]+nodes[i].distanceTo(target);if(cost<bestCost&&cost<.80&&segmentClear(nodes[i],target,boxes)){best=i;bestCost=cost;}}
    if(best>=0){const route=[target.clone()];for(let j=best;j>0;j=parent[j])route.unshift(nodes[j].clone());target.safeRoute=route;return target;}
   }
   return null;
  }
  function advanceAngles(aim){
   const ctr=center(),{boxes}=occupied();
   if(routeQueue.length){const next=routeQueue.shift();if(!segmentClear(eye,next,boxes)){routeQueue=[];routePose=null;return false;}eye=next;if(!routeQueue.length){pose=routePose;routePose=null;}return true;}
   const a=delta(pose.azimuth,aim.azimuth),b=delta(pose.elevation,aim.elevation),n=Math.max(1,Math.ceil(Math.max(Math.abs(a),Math.abs(b))/5));
   for(let i=0;i<n;i++){const next=orbit.turn(pose,a/n,b/n),{ideal}=orbital(next,ctr),e=solveEye(eye,ideal,boxes);if(!e)return false;
    if(e.safeRoute?.length>1){routeQueue=e.safeRoute;routePose=next;const first=routeQueue.shift();if(!segmentClear(eye,first,boxes)){routeQueue=[];routePose=null;return false;}eye=first;return true;}
    pose=next;eye=e;
   }
   return true;
  }
  function currentScope(allowHandback=false){const s=scope();return !disposed&&s.room===room&&s.atBench&&!s.busy&&!s.hidden&&!s.traveling&&!s.other&&!s.drag&&!s.screenDrag&&!s.moving&&s.scene===scene&&s.renderer===renderer&&(!handback||allowHandback)&&doc.hasFocus?.()!==false&&originalVisible();}
  function setUI(){
   const near=phase!=='idle'&&phase!=='handoff';panel.hidden=!near;entry.disabled=near||handback||!ordinary;
   for(const b of [front,top,bottom,minus,plus])b.disabled=phase!=='orbit'||!lease;
   back.disabled=phase==='return'||phase==='lower';root.classList.toggle('micro-inspection-near',near);
   if(near||handback){ctl.element.inert=true;ctl.element.setAttribute('data-micro-inspection','true');}else {ctl.element.inert=false;ctl.element.removeAttribute('data-micro-inspection');}
  }
  // Bind original actual assembly submissions. Journal callbacks are preserved.
  for(const [name,bit] of [['microscope-body',1],['nosepiece',2],['focus-stage',4]])model.getObjectByName(name)?.traverse(o=>{
   if(!solid(o)||savedProps.has(o))return;savedProps.add(o);const old=o.onAfterRender;
   o.onAfterRender=function(display,world,c,...args){old?.call(this,display,world,c,...args);const t=token;if(t&&display===renderer&&world===scene&&t.cam===c&&solid(o)){let ok=true;for(let p=o;p;p=p.parent)if(!p.visible)ok=false;if(ok)t.mask|=bit;}};
  });
  function makeToken(c,kind,s){return token={cam:c,kind,s,q:room.session.getState().solution,matrix:model.matrixWorld.clone(),world:c.matrixWorld.clone(),projection:c.projectionMatrix.clone(),mask:0};}
  function accept(t,all){
   const s=surface();const ok=t&&t===token&&s&&s.gl===t.s.gl&&s.layout===t.s.layout&&s.frame===t.s.frame+1&&renderer.info?.render?.triangles>0&&t.q===room.session.getState().solution&&t.q===room.stage.view().state&&model.matrixWorld.equals(t.matrix)&&t.cam.matrixWorld.equals(t.world)&&t.cam.projectionMatrix.equals(t.projection)&&(all?t.mask===7:t.mask>0);
   token=null;return ok?s:null;
  }
  function prepareOrdinary(c){ordinary=null;token=null;if(phase!=='idle'&&phase!=='handoff'||!currentScope(true)||!originalFootprint()||holder.visible||c!==ordinaryCamera())return null;
   const s=surface();if(!s)return null;model.updateWorldMatrix(true,true);return makeToken(c,'ordinary',s);
  }
  function presentOrdinary(t){
   if(!t||t.kind!=='ordinary'){ordinary=null;if(token?.kind==='ordinary')token=null;setUI();return;}
   const s=accept(t,true);if(s&&currentScope(true)&&originalFootprint()){ordinary={s,q:t.q,world:t.world,projection:t.projection,matrix:t.matrix};if(handback){phase='idle';handback=false;if(opened)openEye();opened=false;}}
   setUI();
  }
  function validOrdinary(){const s=surface(),c=ordinaryCamera(),o=ordinary;return !!(o&&s&&o.s.frame===s.frame&&o.s.gl===s.gl&&o.s.layout===s.layout&&currentScope()&&originalFootprint()&&o.q===room.session.getState().solution&&o.matrix.equals(model.matrixWorld)&&o.world.equals(c.matrixWorld)&&o.projection.equals(c.projectionMatrix));}
  function enter(){
   if(phase!=='idle'||!validOrdinary())return false;
   activeQ=room.session.getState().solution;opened=!shot.hidden;entryEye=ordinaryCamera().position.clone();eye=entryEye.clone();pose={azimuth:270,elevation:0};goal={...pose};zoom=1;
   phase='lift';clock=null;ordinary=null;lease=null;routeQueue=[];routePose=null;closeEye();focus();setUI();return true;
  }
  function clearContacts(){const ids=[held?.id,pinch?.id].filter(v=>v!==undefined);held=pinch=null;for(const id of ids)try{if(root.hasPointerCapture(id))root.releasePointerCapture(id)}catch(_){}}
  function park(reason,restore=true){
   clearContacts();token=lease=ordinary=null;routeQueue=[];routePose=null;
   if(phase==='idle'&&!handback)return;
   model.quaternion.copy(rotation);model.scale.copy(scale);setHeight(0);phase='handoff';handback=true;if(!restore)opened=false;setUI();
  }
  function leave(){if(phase==='idle'||phase==='handoff')return false;clearContacts();lease=null;
   if(phase!=='orbit'){park('interrupted');focus();return true;}
   phase='return';goal={azimuth:270,elevation:0};clock=null;focus();setUI();return true;
  }
  function step(t){
   const dt=clock===null?0:clamp(t-clock,0,180);clock=t;const moveTo=(from,to)=>from.clone().lerp(to,reduced?.()?1:Math.min(1,dt*1.8/Math.max(1e-9,from.distanceTo(to))));
   if(phase==='lift'){setHeight(Math.min(L,height+(reduced?.()?L:dt*L/420)));if(height>=L){phase='approach';clock=t;}}
   if(phase==='approach'){const target=orbital(pose,center()).ideal,boxes=occupied().boxes,next=moveTo(eye,target);if(!segmentClear(eye,next,boxes)){park('approach-blocked');return false;}eye.copy(next);if(eye.distanceTo(target)<.001){eye.copy(target);phase='orbit';}}
   if(phase==='orbit'){if(!advanceAngles(goal)){goal={...pose};clearContacts();}}
   if(phase==='return'){const a=delta(pose.azimuth,goal.azimuth),b=delta(pose.elevation,goal.elevation);const n=reduced?.()?1:Math.max(1,Math.max(Math.abs(a),Math.abs(b))/15),next=orbit.turn(pose,a/n,b/n);if(!advanceAngles(next)){park('return-blocked');return false;}if(!routeQueue.length&&Math.abs(delta(pose.azimuth,goal.azimuth))+Math.abs(delta(pose.elevation,goal.elevation))<.001){phase='recede';}}
   if(phase==='recede'){const next=moveTo(eye,entryEye);if(!segmentClear(eye,next,occupied().boxes)){park('recede-blocked');return false;}eye.copy(next);if(eye.distanceTo(entryEye)<.001){eye.copy(entryEye);phase='lower';}}
   if(phase==='lower'){setHeight(Math.max(0,height-(reduced?.()?L:dt*L/420)));if(height<=0){park('handback');return false;}}
   return true;
  }
  function fit(){
   const b=B().setFromObject(model),ctr=b.getCenter(V()),{ideal,up}=orbital(pose,ctr),dir=ideal.clone().sub(ctr).normalize();
   cam.position.copy(eye);cam.up.copy(up);cam.lookAt(eye.clone().sub(dir));cam.updateMatrixWorld(true);
   const right=V(1,0,0).applyQuaternion(cam.quaternion),vert=V(0,1,0).applyQuaternion(cam.quaternion);
   const vp=root.getBoundingClientRect(),aspect=vp.width/vp.height;if(!(aspect>0))return false;
   // Orthographic optics can shift physically clear eye position without
   // changing the requested model-space view direction or clipping it.
   const offset=ctr.clone().sub(eye),cx=offset.dot(right),cy=offset.dot(vert),hh=.66*Math.max(1,1/aspect)/zoom,hw=hh*aspect;
   cam.left=cx-hw;cam.right=cx+hw;cam.top=cy+hh;cam.bottom=cy-hh;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);return true;
  }
  function draw(t){
   if(phase==='idle'||phase==='handoff')return false;
   if(!currentScope()||!surface()||activeQ!==room.session.getState().solution||activeQ!==room.stage.view().state||!model.quaternion.equals(rotation)||!model.scale.equals(scale)||!model.position.equals(normal.clone().add(V(0,height,0)))){park('scope');return false;}
   if(!step(t))return false;if(!fit()){park('fit');return false;}const s=surface();if(!s){park('surface');return false;}
   const tk=makeToken(cam,'inspection',s);
   try{renderer.render(scene,cam);}catch(e){park('render-failure');throw e;}
   const shown=accept(tk,false);if(!shown){park('non-submission');return true;}
   lease={s:shown,phase,pose:{...pose},q:activeQ};setUI();return true;
  }
  function valid(){const s=surface();return phase==='orbit'&&lease&&lease.phase==='orbit'&&s&&lease.s.frame===s.frame&&lease.s.gl===s.gl&&lease.s.layout===s.layout&&currentScope()&&lease.q===room.session.getState().solution;}
  function setView(a,b){if(!valid())return;clearContacts();goal={azimuth:a,elevation:b};focus();}
  function changeZoom(f){if(valid()){zoom=clamp(zoom*f,.8,1.9);focus();}}
  function inside(e){const b=root.getBoundingClientRect(),top=doc.elementFromPoint?.(e.clientX,e.clientY);return finite(e.clientX,e.clientY)&&e.clientX>=b.left&&e.clientX<b.right&&e.clientY>=b.top&&e.clientY<b.bottom&&(top===canvas||top===root);}
  function pointerDown(e){if(!blocks())return false;if(!valid()||held||!inside(e)||!finite(e.pointerId,e.timeStamp)||e.button!==0||e.buttons!==1||!e.isPrimary||!['mouse','touch','pen'].includes(e.pointerType))return true;try{focus();root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}held={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,stamp:e.timeStamp};return true;}
  function secondContact(e){if(!held||e.pointerId===held.id)return false;if(pinch){if(e.pointerId!==pinch.id)clearContacts();return true;}
   if(held.type==='touch'&&e.pointerType==='touch'&&!e.isPrimary&&e.button===0&&e.buttons===1&&finite(e.pointerId,e.timeStamp)&&e.timeStamp>=held.stamp&&inside(e)&&valid()&&root.hasPointerCapture(held.id)){try{root.setPointerCapture(e.pointerId);if(root.hasPointerCapture(e.pointerId)){pinch={id:e.pointerId,x:e.clientX,y:e.clientY,stamp:e.timeStamp};return true;}}catch(_){}}
   clearContacts();return true;
  }
  function pointerMove(e){if(!blocks())return false;if(!held)return true;const h=e.pointerId===held.id?held:pinch&&e.pointerId===pinch.id?pinch:null;if(!h||!finite(e.timeStamp)||e.timeStamp<h.stamp||e.pointerType!==held.type||e.isPrimary!==(h===held))return true;
   if(!valid()||!inside(e)||e.buttons!==1||!root.hasPointerCapture(h.id)||e.pointerType!==held.type){clearContacts();return true;}
   if(pinch){const before=Math.hypot(held.x-pinch.x,held.y-pinch.y);h.x=e.clientX;h.y=e.clientY;if(before>4)zoom=clamp(zoom*Math.hypot(held.x-pinch.x,held.y-pinch.y)/before,.8,1.9);}
   else{goal=orbit.turn(goal,-(e.clientX-h.x)*.5,(e.clientY-h.y)*.4);h.x=e.clientX;h.y=e.clientY;}
   h.stamp=e.timeStamp;return true;
  }
  function pointerEnd(e,type){if(!blocks())return false;if(!held)return true;const h=e.pointerId===held.id?held:pinch&&e.pointerId===pinch.id?pinch:null;
   if(!h)return true;if(type==='lostpointercapture'&&root.hasPointerCapture(h.id))return true;if(type!=='lostpointercapture'&&(!finite(e.timeStamp)||e.timeStamp<h.stamp||e.pointerType!==held.type||e.isPrimary!==(h===held)))return true;clearContacts();return true;
  }
  function key(e,k){if(!blocks())return false;if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;
   if(k==='escape'){e.preventDefault();if(held)clearContacts();else leave();return true;}if(panel.contains(e.target)&&e.target?.matches?.('button'))return false;
   if(!['w','a','s','d','e','home','arrowleft','arrowright','arrowup','arrowdown','+','=','-',' '].includes(k))return false;e.preventDefault();if(!valid()||held)return true;
   const n=e.shiftKey?30:15,axes={arrowleft:[n,0],arrowright:[-n,0],arrowup:[0,n],arrowdown:[0,-n]};if(axes[k])goal=orbit.turn(goal,...axes[k]);if(k==='home')goal={azimuth:270,elevation:0};if(k==='+'||k==='=')changeZoom(1.12);if(k==='-')changeZoom(1/1.12);return true;
  }
  function wheel(e){if(!blocks())return false;e.preventDefault();if(valid()&&inside(e)&&Number.isFinite(e.deltaY))zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.8,1.9);return true;}
  function depart(){clearContacts();token=lease=ordinary=null;routeQueue=[];routePose=null;opened=false;model.quaternion.copy(rotation);model.scale.copy(scale);setHeight(0);phase='idle';handback=false;setUI();}
  function blocks(){return phase!=='idle'||handback;}
  root.addEventListener('blur',()=>{if(held)clearContacts();});
  setUI();return Object.freeze({draw,prepareOrdinary,presentOrdinary,park,depart,leave,key,wheel,pointerDown,pointerMove,pointerEnd,secondContact,blocks,updateUI:setUI,entry,panel,holder,get phase(){return phase},get eye(){return eye?.clone()},get pose(){return {...pose}},get height(){return height},get zoom(){return zoom}});
 }
 g.ScienceMicroscopeInspection=Object.freeze({install});
})(globalThis);
