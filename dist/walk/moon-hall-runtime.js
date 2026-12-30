/* Same-scene Moon Phase near-reading controller. The walker owns the single
 * renderer and calls draw(t) instead of its normal pass ONLY while active.
 * It must route actual user actions/ownership here; no route or station is
 * registered by this module. Ordinary top-side orbit, not free 360° vertical. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMoonHallRuntime=api;})(globalThis,function(){'use strict';
 const freeze=Object.freeze,clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),PI=Math.PI,finite=(...v)=>v.every(Number.isFinite);
 const norm=x=>String(x).trim().normalize('NFKC').replaceAll('−','-'),shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return !!o;};
 const under=(o,p)=>{for(let n=o;n;n=n.parent)if(n===p)return true;return false;};
 const same=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>a[k]===b[k]);
 const sameArea=(a,b)=>!!a&&!!b&&['left','right','top','bottom'].every(k=>a[k]===b[k]);
 function create({T,mount,core,evidence,renderer,scene,canvas,walkerCamera,scope,readLayout,controlsHost,document:doc,pointerTarget=canvas,onExit=()=>{}}={}){
   if(!T?.OrthographicCamera||!mount?.apparatus?.moonBody||typeof core?.solve!=='function'||typeof evidence?.create!=='function'||
      !scene?.isScene||renderer?.domElement!==canvas||!walkerCamera?.isPerspectiveCamera||typeof scope!=='function'||
      typeof readLayout!=='function'||!controlsHost||!doc?.createElement)return null;
   const V=(...a)=>new T.Vector3(...a),A=mount.apparatus,rig=A.root,hall=mount.root.parent;
   const earth=A.actors.earth.getObjectByName('earth-surface'),moon=A.moonBody,sun=A.actors.sun.getObjectByName('sun-surface');
   const nodes=[earth,moon,sun],book=evidence.create(),camera=new T.OrthographicCamera(-1,1,1,-1,.025,80);
   camera.name='Moon hall | real high-side orbital observation';
   if(nodes.some(o=>!o?.isMesh||!o.geometry?.index?.count)||!hall||!under(hall,scene))return null;
   const authorized=nodes.map(o=>({o,g:o.geometry,p:o.geometry.attributes.position,i:o.geometry.index,material:o.material,
     pv:o.geometry.attributes.position.version,iv:o.geometry.index.version,normal:o.geometry.attributes.normal,uv:o.geometry.attributes.uv,
     nv:o.geometry.attributes.normal?.version,uvv:o.geometry.attributes.uv?.version,
     vert:o.material.vertexShader,frag:o.material.fragmentShader,
     map:o.material.map??o.material.uniforms?.albedo?.value,count:o.geometry.index.count})).map(a=>({...a,mapImage:a.map?.image,mapVersion:a.map?.version}));
   const layout=()=>{const r=canvas.getBoundingClientRect?.(),a=readLayout();
     if(!r||!finite(r.left,r.top,r.width,r.height)||r.width<2||r.height<2||!finite(canvas.clientWidth,canvas.clientHeight)||Math.abs(r.width-canvas.clientWidth)>1||Math.abs(r.height-canvas.clientHeight)>1||!a||!finite(a.left,a.right,a.top,a.bottom)||
      a.left<0||a.right>r.width||a.top<0||a.bottom>r.height||a.right-a.left<140||a.bottom-a.top<88)return null;
     return {r:{left:r.left,top:r.top,width:r.width,height:r.height},a:{left:a.left,right:a.right,top:a.top,bottom:a.bottom}};
   };
   let active=false,dead=false,parked=false,epoch=0,receipt=null,available=false,playing=false,start=false,lastWall=null,
       committed=mount.getState(),pending=null,mirrored=false,pendingMirror=null,yaw=0,pitch=68,needsDraw=true,writing=false,reason='未进入观察';
   let prediction=null,checked=false,showEvidence=false,grab=null,rollbackBase=null;
   const state0=()=>{try{return scope()??{};}catch(_){return {};}};
   function permitted(enter=false){
     const z=state0();return !dead&&!parked&&!doc.hidden&&z.owner===mount&&z.renderer===renderer&&z.scene===scene&&z.canvas===canvas&&
       z.atBench===true&&!z.traveling&&!z.hidden&&!z.busy&&(!enter||z.canEnter===true)&&
       renderer.domElement===canvas&&mount.root.parent===hall&&under(hall,scene)&&shown(mount.root)&&rig.parent?.parent===mount.root;
   }
   const row=doc.createElement('section');row.className='moon-hall-controls';row.hidden=true;row.setAttribute('aria-label','月相观察 · 高位环看');
   const line=doc.createElement('div');line.className='moon-hall-actions';row.append(line);
   const control=(tag,id,txt)=>{const n=doc.createElement(tag);n.setAttribute('data-moon-hall',id);if(txt)n.textContent=txt;if(tag==='button')n.type='button';line.append(n);return n;};
   const number=control('input','angle');number.type='text';number.inputMode='decimal';number.setAttribute('aria-label','月球绕行角度 0 至 360 度');number.value=committed.angleExact;
   const apply=control('button','apply','应用'),step=control('button','step','+15°'),play=control('button','play','播放');
   const turn=control('button','turn','环看30°'),top=control('button','top','俯看'),restore=control('button','reset','示例');
   const desk=control('button','evidence','地球视盘·更多'),mirror=control('button','mirror','镜像'),save=control('button','record','记录'),clear=control('button','clear','清空');
   desk.setAttribute('aria-label','地球视盘与更多操作');
   const back=control('button','return','返回原视角');
   const slot=control('select','slot');slot.setAttribute('aria-label','选择要替换的月相记录');slot.hidden=true;
   for(const [v,n] of [['','不替换'],['1','替换1'],['2','替换2']]){let o=doc.createElement('option');o.value=v;o.textContent=n;slot.append(o);}slot.value='';
   const status=doc.createElement('output');status.className='moon-hall-status';status.setAttribute('role','status');row.append(status);
   const panel=doc.createElement('div');panel.className='moon-hall-evidence';panel.hidden=true;row.append(panel);
   const challenge=doc.createElement('div');challenge.className='moon-hall-actions';panel.append(challenge);
   const vbtn=(txt,fn)=>{const b=doc.createElement('button');b.type='button';b.textContent=txt;challenge.append(b);b.addEventListener('click',fn);return b;};
   const g1=vbtn('地球挡光',()=>guess('shadow')),g2=vbtn('观察角度',()=>guess('view')),check=vbtn('核对',()=>{if(fresh(true)&&prediction){checked=!checked;paint();}});
   const evidenceHost=doc.createElement('div');panel.append(evidenceHost);controlsHost.append(row);
   const dirty=()=>norm(number.value)!==committed.angleExact;
   // First observation: choose an angle, confirm it or record the actual
   // current view, and retain direct free observation and the real exit.
   // The original evidence disclosure also reveals the secondary controls
   // in their original order. During playback, Pause never hides on folding.
   const secondary=[step,turn,top,restore,mirror,clear];
   function sync(){const previous=doc.activeElement,editing=dirty(),inPlay=playing||start;
     row.hidden=!active;panel.hidden=!showEvidence;desk.setAttribute('aria-expanded',String(showEvidence));mirror.setAttribute('aria-pressed',String(mirrored));
     apply.hidden=!editing;save.hidden=editing||inPlay;play.hidden=!showEvidence&&!inPlay;
     for(const n of secondary)n.hidden=!showEvidence;
     play.textContent=playing||start?'暂停':'播放';top.textContent=pitch===90?'斜看':'俯看';const records=book.getRecords(),full=records.length===2;
     slot.hidden=!full||!showEvidence;if(slot.hidden)slot.value='';clear.disabled=!active||!records.length||!!grab;const ready=fresh();
     save.disabled=!ready||dirty()||playing||start||!!pending||!!grab||!!rollbackBase||full&&(slot.hidden||!['1','2'].includes(slot.value));
     check.disabled=!ready||dirty()||!prediction||!!grab||!!rollbackBase;
     for(const n of [number,apply,step,play,turn,top,restore,mirror,desk,g1,g2])n.disabled=!!grab;g1.setAttribute('aria-pressed',String(prediction==='shadow'));g2.setAttribute('aria-pressed',String(prediction==='view'));
     status.textContent=(ready?committed.angleExact+'° · 当前三维观察':'保留 '+committed.angleExact+'° · '+(reason||'等待当前完整三维画面'));
     status.title=committed.angleExact+'°';status.setAttribute('data-angle',committed.angleExact);
     row.setAttribute('data-moon-presented',ready?'true':'false');
     // Moving focus only when its own button becomes contextually hidden
     // avoids sending a keyboard user to the document or stealing input focus.
     if(active&&!parked&&!grab&&previous?.hidden&&[apply,save,play,...secondary].includes(previous)){
       const next=secondary.includes(previous)?desk:(editing?[apply,desk]:inPlay?[play,desk]:[save,desk]).find(n=>!n.hidden&&!n.disabled);
       if(next&&!next.hidden&&!next.disabled)next.focus?.({preventScroll:true});
     }
   }
   function paint(){book.render(evidenceHost,{solution:committed,mirror:mirrored,prediction,checked,showMethod:checked,nativeObserverGuide:true});sync();}
   function guess(k){if(!fresh(true)||dirty())return;prediction=k;checked=false;paint();}
   function releaseGrab(a){try{if(pointerTarget.hasPointerCapture?.(a.id))pointerTarget.releasePointerCapture(a.id);}catch(_){}}
   function lose(msg='等待当前完整三维画面'){const a=grab,base=a?.base??rollbackBase;grab=null;rollbackBase=null;
     receipt=null;available=false;playing=false;start=false;lastWall=null;pending=null;pendingMirror=null;reason=msg;epoch++;needsDraw=true;
     if(base){number.value=base.angleExact;mount.update(base.angleExact);committed=mount.getState();}else mount.update(committed.angleExact);
     if(a)releaseGrab(a);paint();
   }
   function enter(){if(active||!permitted(true))return false;const p=walkerCamera.getWorldPosition(V()),a=mount.placement.seat,b=mount.placement.link;
     if(Math.abs(p.y-1.65)>.08||Math.min(Math.hypot(p.x-a.x,p.z-a.z),Math.hypot(p.x-b.x,p.z-b.z))>.34)return false;
     active=true;epoch++;receipt=null;available=false;reason='等待近观画面';needsDraw=true;row.hidden=false;paint();return true;
   }
   function exit(){if(!active)return false;active=false;lose('已退出近观');row.hidden=true;onExit();return true;}
   function invalidate(msg){if(active)lose(msg);return false;}
   function propose(raw){if(!active||!permitted()||grab)return false;const q=core.solve({angle:norm(raw)});
     playing=false;start=false;lastWall=null;receipt=null;available=false;
     if(!q.ok){pending=null;number.setAttribute('aria-invalid','true');reason=q.message;sync();return false;}
     number.removeAttribute('aria-invalid');number.value=q.angleExact;pending=q;needsDraw=true;reason='等待画面';sync();return true;
   }
   function advance(){if(!active||!permitted()||dirty()||!fresh()||grab||rollbackBase)return false;const [whole,fraction]=committed.angleExact.split('.');let n=Number(whole)+15;
     if(n>360||n===360&&fraction)n-=360;return propose(fraction?n+'.'+fraction:String(n));
   }
   function togglePlay(){if(!active||!permitted()||dirty()||grab||rollbackBase)return false;
     if(playing||start){playing=false;start=false;lastWall=null;needsDraw=true;sync();return true;}
     if(committed.angleExact==='360')pending=core.solve({angle:0});else if(committed.params.angle===360){pending=core.solve({angle:360});needsDraw=true;return true;}
     start=true;receipt=null;available=false;needsDraw=true;reason='等待起始画面';sync();return true;
   }
   function changeCamera(y,p){if(!active||!permitted()||!finite(y,p)||grab)return false;yaw=((y%360)+360)%360;pitch=clamp(p,60,90);
     receipt=null;available=false;lastWall=null;needsDraw=true;sync();return true;
   }
   function viewBox(b){const p=b.a,r=b.r;
     // Exact original donor pose. The fixed home footprint is certified by
     // the mount; a future placement must re-establish real room clearance.
     rig.updateWorldMatrix(true,true);const s=rig.getWorldScale(V()),base=rig.getWorldPosition(V());
     const expected=new T.Matrix4().makeScale(.062,.062,.062).setPosition(10.01042,1.18,-24.8),table=new T.Matrix4().makeTranslation(10.45,0,-24.8);
     if(Math.abs(s.x-.062)>1e-7||Math.abs(s.y-s.x)>1e-8||Math.abs(s.z-s.x)>1e-8||!rig.matrixWorld.elements.every((n,i)=>Math.abs(n-expected.elements[i])<1e-6)||
       !mount.root.matrixWorld.elements.every((n,i)=>Math.abs(n-table.elements[i])<1e-6))return null;
     const target=rig.localToWorld(V(7.09,0,0)),theta=yaw*PI/180,phi=pitch*PI/180,dir=V(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi));
     camera.position.copy(target).addScaledVector(dir,1.70);camera.up.copy(V(-Math.sin(theta)*Math.sin(phi),Math.cos(phi),-Math.cos(theta)*Math.sin(phi)));
     if(camera.position.x<9||camera.position.x>11.9||camera.position.y<2.55||camera.position.y>3.0||camera.position.z< -25.72||camera.position.z> -23.88)return null;
     camera.lookAt(target);camera.updateMatrixWorld(true);
     const right=V().setFromMatrixColumn(camera.matrixWorld,0),up=V().setFromMatrixColumn(camera.matrixWorld,1),origin=camera.position;
     let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
     const add=(v,rx=0,ry=rx)=>{const z=v.clone().sub(origin),x=z.dot(right),y=z.dot(up);x0=Math.min(x0,x-rx);x1=Math.max(x1,x+rx);y0=Math.min(y0,y-ry);y1=Math.max(y1,y+ry);};
     // The actual full 360° orbit and body dimensions, not current UI labels.
     const u=V(1,0,0).transformDirection(rig.matrixWorld),v=V(0,0,1).transformDirection(rig.matrixWorld),R=10.4*s.x,rm=1.18*s.x;
     add(base,R*Math.hypot(u.dot(right),v.dot(right))+rm,R*Math.hypot(u.dot(up),v.dot(up))+rm);
     for(const n of [earth,sun]){const center=n.getWorldPosition(V()),radius=n.getWorldScale(V()).x*(n===earth?1.032:1.037);add(center,radius);}
     const rayBox=new T.Box3().setFromObject(A.rays);
     if(!rayBox.isEmpty())for(const x of [rayBox.min.x,rayBox.max.x])for(const y of [rayBox.min.y,rayBox.max.y])for(const z of [rayBox.min.z,rayBox.max.z])add(V(x,y,z));
     const unit=Math.max((x1-x0)/(p.right-p.left-8),(y1-y0)/(p.bottom-p.top-8));
     if(!finite(unit)||unit<=0||2*rm/unit<10)return null;
     camera.left=(x0+x1)/2-unit*(p.left+p.right)/2;camera.right=camera.left+unit*r.width;
     camera.top=(y0+y1)/2+unit*(p.top+p.bottom)/2;camera.bottom=camera.top-unit*r.height;camera.updateProjectionMatrix();
     return {minMoonPx:2*rm/unit,pose:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone()};
   }
   function bodyValid(a){const {o,g,p,i,material,map,count}=a;
     return shown(o)&&under(o,rig)&&under(o,scene)&&o.layers.test(camera.layers)&&o.geometry===g&&g.attributes.position===p&&g.index===i&&p.version===a.pv&&i.version===a.iv&&i.count===count&&
      g.drawRange.start===0&&g.drawRange.count>=count&&g.attributes.normal===a.normal&&g.attributes.uv===a.uv&&a.normal?.version===a.nv&&a.uv?.version===a.uvv&&
      o.material===material&&material.vertexShader===a.vert&&material.fragmentShader===a.frag&&material.visible!==false&&material.colorWrite===true&&material.depthWrite===true&&material.depthTest===true&&
      !material.transparent&&!material.wireframe&&(material.map??material.uniforms?.albedo?.value)===map&&map?.image===a.mapImage&&map?.version===a.mapVersion;
   }
   function optical(a,b){const n=a.o.getWorldPosition(V()).project(camera),r=b.r,p=b.a,x=(n.x+1)*r.width/2,y=(1-n.y)*r.height/2;
     if(!finite(x,y,n.z)||Math.abs(n.z)>=1||x<p.left+1||x>p.right-1||y<p.top+1||y>p.bottom-1)return false;
     // Real opaque nearest body from the camera, not an HTML or analytic hit.
     // The bounded high-side view is inside this physical pavilion.
     const ray=new T.Raycaster();ray.setFromCamera({x:n.x,y:n.y},camera);
     ray.far=ray.ray.origin.distanceTo(a.o.getWorldPosition(V()))+.4;
     const hit=ray.intersectObject(hall,true).find(h=>shown(h.object)&&h.object!==A.angleGuide&&h.object.parent!==A.angleGuide&&h.object.isMesh&&[].concat(h.object.material).some(m=>m&&m.visible!==false&&m.colorWrite!==false&&!m.transparent&&m.depthWrite!==false));
     return hit?.object===a.o;
   }
   function closeFrame(b,eye,q){
     const gl=renderer.getContext?.(),info=renderer.info,before=info?.render?.frame,rootPose=rig.matrixWorld.clone(),undo=[];
     if(!gl||!Number.isFinite(before)||gl.canvas!==canvas||gl.isContextLost?.()!==false||renderer.getRenderTarget?.()!==null)return false;
     const surface=()=>{try{const m=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT);
       return gl.canvas===canvas&&gl.isContextLost?.()===false&&renderer.getContext?.()===gl&&renderer.getRenderTarget?.()===null&&m?.length===4&&m.every(Boolean)&&
         gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.SCISSOR_TEST)===false&&v?.length===4&&v[0]===0&&v[1]===0&&
         v[2]===gl.drawingBufferWidth&&v[3]===gl.drawingBufferHeight&&canvas.width===gl.drawingBufferWidth&&canvas.height===gl.drawingBufferHeight&&canvas.width>1&&canvas.height>1&&
         Math.abs(canvas.width/b.r.width-canvas.height/b.r.height)<=1/b.r.width+1/b.r.height;
     }catch(_){return false;}};
     const view=()=>camera.matrixWorld.equals(eye.pose)&&camera.projectionMatrix.equals(eye.lens)&&rig.matrixWorld.equals(rootPose)&&
       mount.getState().angleExact===q.angleExact&&renderer.info===info&&renderer.domElement===canvas;
     let good=true,sceneFrame=null;const results=[];
     function wrap(obj,key,fn,owner=undo){
       const old=Object.getOwnPropertyDescriptor(obj,key),original=obj[key];if(typeof original!=='function'||old&&!Object.hasOwn(old,'value'))return false;
       const wrapped=function(...args){return fn(this,args,()=>original.apply(this,args));};
       try{Object.defineProperty(obj,key,old?{...old,value:wrapped}:{value:wrapped,writable:true,configurable:true,enumerable:false});}catch(_){return false;}
       owner.push(()=>{try{if(obj[key]!==wrapped)return false;if(old)Object.defineProperty(obj,key,old);else delete obj[key];return obj[key]===original;}catch(_){return false;}});
       return true;
     }
     try{
       // Real foreign apparatus in this pavilion may have moved since the
       // walker frame. Resolve current world matrices before any first ray.
       hall.updateWorldMatrix(true,true);
       for(const a of authorized){if(!bodyValid(a)||!optical(a,b))return false;}
       good=wrap(scene,'onAfterRender',(self,args,call)=>{const v=call();
         if(self!==scene||args[0]!==renderer||args[1]!==scene||args[2]!==camera||sceneFrame!==null)good=false;else sceneFrame=info.render.frame;return v;});
       let inBody=null;
       for(const a of authorized){const x={a,pose:a.o.matrixWorld.clone(),start:null,native:0,frame:null,complete:false,direct:[]};results.push(x);
         const sameBody=(self,args)=>self===a.o&&args[0]===renderer&&args[1]===scene&&args[2]===camera&&args[3]===a.g&&args[4]===a.material&&
           (!args[5]||(args[5].start===0&&args[5].count>=a.count))&&view()&&bodyValid(a)&&a.o.matrixWorld.equals(x.pose);
         good=wrap(a.o,'onBeforeRender',(self,args,call)=>{
           const v=call();if(!good||inBody||x.start!==null||!sameBody(self,args)){good=false;return v;}
           const preArgs=args;x.start=info.render.triangles;x.frame=info.render.frame;inBody=x;
           if(!wrap(gl,'drawElements',(native,args,exec)=>{
             if(native!==gl||inBody!==x||x.native!==0||args[0]!==gl.TRIANGLES||args[1]!==a.count||args[3]!==0||
                args[2]!==(a.i.array.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT)||!sameBody(self,preArgs)||!surface())good=false;
             const ret=exec();x.native++;return ret;
           },x.direct))good=false;
           return v;
         })&&good;
         good=wrap(a.o,'onAfterRender',(self,args,call)=>{
           const ok=x.direct.pop()?.()===true;if(!ok||inBody!==x||x.complete||x.native!==1||!sameBody(self,args)||x.frame!==info.render.frame||
             !Number.isFinite(x.start)||info.render.triangles-x.start!==a.count/3)good=false;
           x.complete=true;inBody=null;return call();
         })&&good;
       }
       if(!good)return false;
       renderer.render(scene,camera);
     }catch(_){good=false;}
     finally{for(const x of results)for(const r of x.direct.reverse())if(!r())good=false;for(const r of undo.reverse())if(!r())good=false;}
     const after=layout();
     return good&&sceneFrame===before+1&&sceneFrame===info.render.frame&&results.length===authorized.length&&results.every(x=>x.complete&&x.native===1&&x.frame===sceneFrame&&bodyValid(x.a)&&x.a.o.matrixWorld.equals(x.pose))&&
       view()&&surface()&&same(b.r,after?.r)&&sameArea(b.a,after?.a)?{gl,frame:sceneFrame}:false;
   }
   function fresh(requireOptical=false){const b=layout(),r=receipt;if(requireOptical&&r)hall.updateWorldMatrix(true,true);
     if(!active||!available||!r||!permitted()||r.epoch!==epoch||r.q!==committed||r.mirror!==mirrored||pending||pendingMirror!==null||
       renderer.info?.render?.frame!==r.frame||renderer.getContext?.()!==r.gl||r.gl.isContextLost?.()!==false||
       !same(b?.r,r.box.r)||!sameArea(b?.a,r.box.a)||!camera.matrixWorld.equals(r.eye.pose)||!camera.projectionMatrix.equals(r.eye.lens))return false;
     return authorized.every((a,i)=>bodyValid(a)&&a.o.matrixWorld.equals(r.poses[i]))&&(!requireOptical||authorized.every(a=>optical(a,b)));
   }
   // Geometric, screen-space Moon planning uses a prior real same-camera
   // receipt. The caller routes native down/move/up/cancel here before a
   // competing walker gesture; no global pointer listeners or modal tokens.
   const plain=(e,up=false)=>finite(e?.pointerId,e?.timeStamp,e?.clientX,e?.clientY)&&e.isPrimary===true&&
     !e.ctrlKey&&!e.altKey&&!e.metaKey&&['mouse','touch','pen'].includes(e.pointerType)&&
     (up?e.button===0&&e.buttons===0:[-1,0].includes(e.button)&&e.buttons===1);
   const insideArea=(x,y,b)=>x>=b.r.left+b.a.left&&x<=b.r.left+b.a.right&&y>=b.r.top+b.a.top&&y<=b.r.top+b.a.bottom;
   function pointerPlan(e,r){
     const b=r.box,cam=camera.clone(),inv=rig.matrixWorld.clone().invert(),R=10.4,ray=new T.Raycaster(),P=V(),O=V(),D=V();
     let offset=null;
     const inBand=p=>Math.hypot(p.x,p.z)>=.40*R&&Math.hypot(p.x,p.z)<=1.78*R,
       heading=p=>Math.atan2(-p.z,p.x)*180/PI;
     const map=(x,y)=>{
       if(!finite(x,y)||!insideArea(x,y,b))return null;
       ray.setFromCamera({x:(x-b.r.left)*2/b.r.width-1,y:1-(y-b.r.top)*2/b.r.height},cam);
       O.copy(ray.ray.origin).applyMatrix4(inv);D.copy(ray.ray.direction).transformDirection(inv);
       if(Math.abs(D.y)<.26)return null;const t=-O.y/D.y;if(!(t>0))return null;P.copy(O).addScaledVector(D,t);
       if(!inBand(P))return null;if(offset){P.sub(offset);if(!inBand(P))return null;}return heading(P);
     };
     if(map(e.clientX,e.clientY)===null)return null;
     const hit=ray.intersectObject(hall,true).find(h=>shown(h.object)&&h.object.parent!==A.angleGuide&&h.object.isMesh&&[].concat(h.object.material).some(m=>m?.visible!==false&&m?.colorWrite!==false&&!m?.transparent&&m?.depthWrite!==false));
     if(hit?.object!==moon)return null;const center=moon.getWorldPosition(V()).applyMatrix4(inv);offset=P.clone().sub(center);
     return {map,angle:heading(center),matrix:rig.matrixWorld.clone(),camera:cam,box:b};
   }
   function currentGrip(a,requiresCapture=true){
     const b=layout();return a===grab&&active&&permitted()&&epoch===a.epoch&&(!requiresCapture||pointerTarget.hasPointerCapture?.(a.id)===true)&&
       same(b?.r,a.track.box.r)&&sameArea(b?.a,a.track.box.a)&&rig.matrixWorld.equals(a.track.matrix)&&camera.matrixWorld.equals(a.track.camera.matrixWorld)&&
       camera.projectionMatrix.equals(a.track.camera.projectionMatrix);
   }
   function cancelGrip(){const a=grab;if(!a)return false;grab=null;rollbackBase=a.base;pending=a.base;
     receipt=null;available=false;needsDraw=true;number.value=a.base.angleExact;reason='已取消，等待原角度画面';releaseGrab(a);sync();return true;
   }
   function beginPointer(e){
     if(grab){if(grab.kind==='touch'&&e?.pointerType==='touch'&&e.pointerId!==grab.id&&e.isPrimary===false&&
          e.button===0&&e.buttons===1&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&finite(e.pointerId,e.timeStamp)&&e.timeStamp>=grab.t)cancelGrip();return false;}
     if(!active||rollbackBase||!fresh(true)||dirty()||playing||start||!plain(e)||e.button!==0||
        (e.target!==canvas&&e.target!==pointerTarget)||!pointerTarget?.setPointerCapture)return false;
     const r=receipt,track=pointerPlan(e,r);if(!track)return false;
     const a={id:e.pointerId,kind:e.pointerType,base:committed,track,epoch,t:e.timeStamp,x:e.clientX,y:e.clientY,previous:track.angle,delta:0,moved:false,finishing:false};
     grab=a;
     try{pointerTarget.setPointerCapture(a.id);}catch(_){grab=null;return false;}
     if(!currentGrip(a)||receipt!==r){if(grab===a)cancelGrip();return false;}
     e.preventDefault?.();e.stopImmediatePropagation?.();sync();return true;
   }
   function movePointer(e,up=false){
     const a=grab;if(!a||e.pointerId!==a.id)return false;
     if(a.finishing)return true;
     if(!currentGrip(a)||!plain(e,up)||e.pointerType!==a.kind||e.timeStamp<a.t){cancelGrip();return true;}
     let list=null;if(!up&&typeof e.getCoalescedEvents==='function'){try{list=e.getCoalescedEvents();}catch(_){list=null;}
       if(grab!==a)return true;if(list!=null&&!Array.isArray(list)){cancelGrip();return true;}}
     let prior=a.previous,delta=a.delta,stamp=a.t,moved=a.moved;
     function take(p,isUp=false){
       if(!p||p.pointerId!==a.id||p.pointerType!==a.kind||!plain(p,isUp)||p.timeStamp<stamp||p.timeStamp>e.timeStamp)return false;
       const angle=a.track.map(p.clientX,p.clientY);if(angle===null)return false;
       const d=(angle-prior+540)%360-180;if(Math.abs(d)>105)return false;
       delta+=d;prior=angle;stamp=p.timeStamp;
       if(Math.hypot(p.clientX-a.x,p.clientY-a.y)>=(a.kind==='touch'?3:1.5))moved=true;return true;
     }
     if(list)for(const p of list){if(!take(p)){cancelGrip();return true;}}
     if(!take(e,up)||!currentGrip(a)){if(grab===a)cancelGrip();return true;}
     a.previous=prior;a.delta=delta;a.t=e.timeStamp;a.moved=moved;
     const total=a.base.params.angle+delta,rounded=Math.round(total),within=((rounded%360)+360)%360;
     const angle=!moved||Math.abs(delta)<.00001?a.base.angleExact:String(!within&&total>180?360:within),q=core.solve({angle});
     if(!q.ok){cancelGrip();return true;}pending=q;available=false;receipt=null;needsDraw=true;number.value=q.angleExact;
     if(up){a.finishing=true;releaseGrab(a);if(grab!==a||epoch!==a.epoch)return true;}
     e.preventDefault?.();e.stopImmediatePropagation?.();sync();return true;
   }
   function lostPointer(e){if(grab&&e.pointerId===grab.id&&!grab.finishing)return cancelGrip();return false;}
   function draw(t){
     if(!active)return false;if(!permitted()){exit();return false;}
     if(writing||!finite(t)){invalidate('没有新的有效绘制');return true;}
     const b=layout();if(grab&&!currentGrip(grab,!grab.finishing))cancelGrip();const eye=b&&viewBox(b);if(!eye){invalidate('当前窗口不足以观察三体');return true;}
     const e=epoch,hasPending=!!pending,typed=number.value,wasDirty=dirty();let next=pending??committed;
     if(playing&&!pending&&lastWall!==null){const dt=t-lastWall;if(dt<0||dt>250){lose('连续绘制中断，已暂停');return true;}
       const n=Math.min(360,committed.params.angle+12*dt/1000);next=core.solve({angle:String(Number(n.toFixed(4)))});
     }
     if(!next.ok){lose('无效角度');return true;}
     if(!mount.update(next.angleExact)){lose('模型未更新');return true;}
     const wantMirror=pendingMirror??mirrored;writing=true;let proof;
     try{proof=closeFrame(b,eye,next);}finally{writing=false;}
     if(!proof||epoch!==e||!active||!permitted()){if(active)lose('未取得完整当前三体画面');return true;}
     committed=mount.getState();pending=null;mirrored=wantMirror;pendingMirror=null;available=true;reason='';number.value=wasDirty&&!hasPending&&!playing&&!start?typed:committed.angleExact;
     receipt={...proof,epoch,q:committed,mirror:mirrored,box:b,eye,poses:authorized.map(a=>a.o.matrixWorld.clone())};needsDraw=false;
     if(grab?.finishing)grab=null;if(rollbackBase)rollbackBase=null;
     if(start){start=false;playing=true;}if(committed.angleExact==='360'){playing=false;start=false;}lastWall=playing?t:null;
     paint();const latest=layout();if(!same(b.r,latest?.r)||!sameArea(b.a,latest?.a))needsDraw=true;return true;
   }
   number.addEventListener('input',()=>{if(!active||!permitted())return;playing=false;start=false;lastWall=null;pending=null;number.removeAttribute('aria-invalid');sync();});
   apply.addEventListener('click',()=>propose(number.value));number.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();propose(number.value);}});
   step.addEventListener('click',advance);play.addEventListener('click',togglePlay);turn.addEventListener('click',()=>changeCamera(yaw+30,pitch));
   top.addEventListener('click',()=>changeCamera(yaw,pitch===90?68:90));restore.addEventListener('click',()=>propose(core.defaults.angle));
   desk.addEventListener('click',()=>{if(active&&permitted()&&!grab){showEvidence=!showEvidence;slot.value='';receipt=null;available=false;lastWall=null;needsDraw=true;paint();}});
   mirror.addEventListener('click',()=>{if(active&&permitted()&&!grab){pendingMirror=!(pendingMirror??mirrored);receipt=null;available=false;needsDraw=true;sync();}});
   slot.addEventListener('change',sync);
   save.addEventListener('click',()=>{if(!fresh(true)||dirty()||playing||start||pending||grab||rollbackBase)return;
     const full=book.getRecords().length===2,replace=full&&!slot.hidden&&['1','2'].includes(slot.value)?Number(slot.value):undefined;
     if(full&&replace===undefined){slot.value='';sync();return;}const r=book.record(committed,{mirror:mirrored,slot:replace});
     if(r.ok)slot.value='';paint();});
   clear.addEventListener('click',()=>{if(active&&permitted()&&!grab){book.clear();slot.value='';paint();}});
   back.addEventListener('click',exit);
   function park(){parked=true;invalidate('页面离开，已暂停');}
   function unpark(){parked=false;receipt=null;available=false;needsDraw=true;sync();}
   const hide=()=>{if(doc.hidden)invalidate('页面隐藏，已暂停');};
   const lost=()=>invalidate('三维设备不可用，已暂停'),restored=()=>invalidate('等待重新取得完整画面');
   doc.addEventListener?.('visibilitychange',hide);canvas.addEventListener?.('webglcontextlost',lost);canvas.addEventListener?.('webglcontextrestored',restored);
   function destroy(){if(dead)return;exit();dead=true;doc.removeEventListener?.('visibilitychange',hide);canvas.removeEventListener?.('webglcontextlost',lost);canvas.removeEventListener?.('webglcontextrestored',restored);row.remove();}
   return freeze({element:row,enter,exit,draw,invalidate,park,unpark,destroy,active:()=>active,needsDraw:()=>active&&(needsDraw||playing||start),
     viewCamera:()=>active?camera:null,getState:()=>freeze({active,available:fresh(),playing:playing||start,angle:committed.angleExact,solution:committed,mirrored,
       yaw,pitch,holding:!!grab,records:book.getRecords(),frame:receipt?.frame??null,minimumMoonPx:receipt?.eye.minMoonPx??null}),changeCamera,
     beginPointer,movePointer:e=>movePointer(e,false),endPointer:e=>movePointer(e,true),cancelPointer:cancelGrip,lostPointer});
 }
 return freeze({create});
});
