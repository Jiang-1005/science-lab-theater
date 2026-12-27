/* Free inspection of the existing Moon hall apparatus in its real physical
 * pavilion. A separate view-only mode; no new science/record authority.
 * The caller routes real input and delegates the same renderer's frame. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMoonHallFreeView=api;})(globalThis,function(){'use strict';
 const freeze=Object.freeze,PI=Math.PI,finite=(...a)=>a.every(Number.isFinite),wrap=a=>((a%360)+360)%360,
 clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sameRect=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
 const shell=freeze({center:freeze([10.45,1.18,-24.8]),min:freeze([8.925,.115,-25.755]),max:freeze([11.95,2.82,-23.78]),clearance:.038});
 const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return !!o;};
 const under=(o,p)=>{for(let n=o;n;n=n.parent)if(n===p)return true;return false;};
 function direction(T,y,p){const t=y*PI/180,v=p*PI/180;return new T.Vector3(Math.sin(t)*Math.cos(v),Math.sin(v),Math.cos(t)*Math.cos(v));}
 function poseAt(T,yaw,pitch,lens=84){
   if(!finite(yaw,pitch,lens))return null;
   yaw=wrap(yaw);pitch=wrap(pitch);const d=direction(T,yaw,pitch),a=d.toArray();let dist=Infinity;
   for(let i=0;i<3;i++)if(Math.abs(a[i])>1e-10)dist=Math.min(dist,((a[i]>0?shell.max[i]:shell.min[i])-shell.center[i])/a[i]);
   return {yaw,pitch,lens:clamp(lens,45,88),point:new T.Vector3(...shell.center).addScaledVector(d,dist)};
 }
 function intersects(a,b,box,pad=shell.clearance){
   let lo=0,hi=1;
   for(const k of ['x','y','z']){const d=b[k]-a[k],mn=box.min[k]-pad,mx=box.max[k]+pad;
     if(Math.abs(d)<1e-12){if(a[k]<mn||a[k]>mx)return false;continue;}
     const p=(mn-a[k])/d,q=(mx-a[k])/d;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));if(lo>hi)return false;
   }return true;
 }
 function physical(T,hall){
   const cache=new WeakMap();
   function boxes(){hall.updateWorldMatrix(true,true);const out=[];let fault=false;
     hall.traverseVisible(o=>{
       if(!o.isMesh)return;
       const g=o.geometry,p=g?.attributes?.position;if(!p?.count){fault=true;return;}
       let b;
       if(o.isInstancedMesh){if(!o.count)return;o.computeBoundingBox();b=o.boundingBox;}
       else{const old=cache.get(g);if(!old||old.p!==p||old.v!==p.version){g.computeBoundingBox();cache.set(g,{p,v:p.version,b:g.boundingBox?.clone()});}b=cache.get(g)?.b;}
       if(!b||b.isEmpty()||!finite(...b.min.toArray(),...b.max.toArray(),...o.matrixWorld.elements)){fault=true;return;}
       out.push({o,b:b.clone().applyMatrix4(o.matrixWorld)});
     });return fault?null:out;
   }
   // AABB of each actual submitted-model geometry is conservative. Not an
   // invented obstacle or a ray through empty space; any rejected near-leg
   // combination can be approached by another genuine clear route.
   function clear(a,b,all=boxes()){
     if(!all||!finite(...a.toArray(),...b.toArray())||[a,b].some(p=>p.x<8.82||p.x>12.05||p.y<.09||p.y>3.07||p.z< -25.80||p.z> -23.72))return false;
     return !all.some(x=>intersects(a,b,x.b));
   }
   return freeze({boxes,clear});
 }
 function create({T,mount,near,renderer,scene,canvas,walkerCamera,scope,readLayout,controlsHost,document:doc,pointerTarget=canvas,onReturn=()=>{}}={}){
   if(!T?.PerspectiveCamera||!mount?.apparatus?.moonBody||!near?.park||!near?.unpark||!near?.getState||
     !scene?.isScene||renderer?.domElement!==canvas||!walkerCamera?.isPerspectiveCamera||typeof scope!=='function'||typeof readLayout!=='function'||!doc||!controlsHost)return null;
   const hall=mount.root.parent,rig=mount.apparatus.root;
   if(!hall||!under(hall,scene)||!under(rig,mount.root))return null;
   const cam=new T.PerspectiveCamera(84,1,.018,80),center=new T.Vector3(...shell.center),cert=physical(T,hall);
   cam.name='Moon hall | free physical observation camera';
   const actors=[['地球',mount.apparatus.actors.earth.getObjectByName('earth-surface')],['月球',mount.apparatus.moonBody],['太阳',mount.apparatus.actors.sun.getObjectByName('sun-surface')]];
   if(actors.some(([,o])=>!o?.isMesh))return null;
   const panel=doc.createElement('section');panel.className='moon-hall-controls moon-hall-free';panel.hidden=true;panel.setAttribute('aria-label','月相器材自由观察');
   const group=doc.createElement('div');group.className='moon-hall-actions';panel.append(group);
   function btn(k,t){const b=doc.createElement('button');b.type='button';b.setAttribute('data-moon-free',k);b.textContent=t;group.append(b);return b;}
   const yawBtn=btn('yaw','水平30°'),pitchBtn=btn('pitch','垂直30°'),closer=btn('in','放大'),farther=btn('out','缩小'),back=btn('return','返回近读');
   const status=doc.createElement('output');status.className='moon-hall-status';status.setAttribute('role','status');panel.append(status);controlsHost.append(panel);
   let active=false,dead=false,parked=false,returning=false,writing=false,epoch=0,receipt=null,current=null,home=null,trail=[],queue=[],saved=null,
       hold=null,notice='',subjects=[],lastBlock=null;
   const scopeOK=()=>{let z;try{z=scope();}catch(_){return false;}return !dead&&!parked&&!doc.hidden&&z?.owner===mount&&z.renderer===renderer&&z.scene===scene&&z.canvas===canvas&&
     z.atBench===true&&!z.traveling&&!z.hidden&&!z.busy&&renderer.domElement===canvas&&mount.root.parent===hall&&visible(mount.root)&&under(hall,scene);};
   function exactMount(){mount.root.updateWorldMatrix(true,true);const m=new T.Matrix4().makeTranslation(10.45,0,-24.8),q=new T.Matrix4().makeScale(.062,.062,.062).setPosition(10.01042,1.18,-24.8);
     return mount.root.matrixWorld.elements.every((n,i)=>Math.abs(n-m.elements[i])<1e-6)&&rig.matrixWorld.elements.every((n,i)=>Math.abs(n-q.elements[i])<1e-6)&&under(rig,mount.root);}
   function box(){
     const r=canvas.getBoundingClientRect?.(),a=readLayout();
     if(!r||!a||!finite(r.left,r.top,r.width,r.height,a.left,a.right,a.top,a.bottom,canvas.clientWidth,canvas.clientHeight)||
        Math.abs(r.width-canvas.clientWidth)>1||Math.abs(r.height-canvas.clientHeight)>1||r.width<2||r.height<2||
        a.left<0||a.right>r.width||a.top<0||a.bottom>r.height||a.right-a.left<100||a.bottom-a.top<75)return null;
     return {r:{left:r.left,top:r.top,width:r.width,height:r.height},a:{left:a.left,right:a.right,top:a.top,bottom:a.bottom}};
   }
   const sameBox=(a,b)=>sameRect(a?.r,b?.r,['left','top','width','height'])&&sameRect(a?.a,b?.a,['left','top','right','bottom']);
   function configure(p,b){
     const t=p.yaw*PI/180,v=p.pitch*PI/180,r=b.r,a=b.a;
     cam.position.copy(p.point);cam.up.set(-Math.sin(t)*Math.sin(v),Math.cos(v),-Math.cos(t)*Math.sin(v));
     cam.aspect=r.width/r.height;cam.fov=p.lens;cam.lookAt(center);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
     // Real off-axis perspective. Fit the visual target to the measured
     // clear region rather than moving or hiding any physical object.
     cam.projectionMatrix.elements[8]=1-(a.left+a.right)/r.width;
     cam.projectionMatrix.elements[9]=(a.top+a.bottom)/r.height-1;
     cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
   }
   function fresh(){const s=receipt,b=box();return !!(active&&s&&scopeOK()&&saved&&mount.getState()?.angleExact===saved.angle&&s.epoch===epoch&&sameBox(b,s.box)&&
     renderer.info?.render?.frame===s.frame&&renderer.getContext?.()===s.gl&&s.gl.isContextLost?.()===false&&cam.matrixWorld.equals(s.pose)&&cam.projectionMatrix.equals(s.lens));}
   function ui(){
     const good=fresh(),p=current??home;panel.hidden=!active;for(const b of [yawBtn,pitchBtn,closer,farther])b.disabled=!!returning;
     back.textContent=returning?'正在沿实路返回':'返回近读';back.disabled=returning;
     status.textContent=(returning?'沿原可达路径返回 · ':notice?notice+' · ':'')+(good?(subjects.length?subjects.join('、')+'真实可见':'真实台体/支承，天体受遮挡或裁切'):'等待当前自由观察画面')+
       (p?' · 水平 '+Math.round(p.yaw)+'° 垂直 '+Math.round(p.pitch)+'°':'');
     panel.setAttribute('data-moon-free-presented',good?'true':'false');
   }
   function enter(){
     if(active||!scopeOK()||!exactMount()||!near.active?.())return false;
     const state=near.getState(),n=near.viewCamera?.(),b=box();if(!state.available||state.holding||!n?.isOrthographicCamera||!b)return false;
     const pos=n.getWorldPosition(new T.Vector3()),lens=b.r.width<680?84:66,p={yaw:wrap(state.yaw),pitch:wrap(state.pitch),lens,point:pos};
     const dest=poseAt(T,p.yaw,p.pitch,lens),all=cert.boxes();
     if(!dest||!cert.clear(pos,dest.point,all))return false;
     saved={angle:state.angle,records:JSON.stringify(state.records),mirror:state.mirrored,yaw:state.yaw,pitch:state.pitch};
     near.park();near.element.hidden=true;if(mount.getState()?.angleExact!==saved.angle){near.unpark();near.element.hidden=false;saved=null;return false;}
     active=true;home=p;current=p;trail=[p];queue=pos.distanceTo(dest.point)>1e-8?[dest]:[];epoch++;notice='';receipt=null;subjects=[];panel.hidden=false;ui();return true;
   }
   const samePose=(a,b)=>a.point.distanceTo(b.point)<1e-7&&Math.abs(a.yaw-b.yaw)<1e-6&&Math.abs(a.pitch-b.pitch)<1e-6;
   function remember(p){const k=trail.findIndex(o=>samePose(o,p));if(k>=0)trail.splice(k+1);else trail.push(p);}
   function turn(dy,dp,zoom=0){
     if(!active||returning||!scopeOK()||!exactMount()||!finite(dy,dp,zoom)||Math.abs(dy)>360||Math.abs(dp)>360||Math.abs(zoom)>25)return false;
     const all=cert.boxes(),first=queue.at(-1)??current;if(!first||!cert.clear(first.point,first.point,all))return false;
     const amount=Math.max(Math.abs(dy),Math.abs(dp)),count=Math.max(1,Math.ceil(amount/5)),lens=clamp(first.lens+zoom,45,88);
     if(queue.length+count>192||trail.length>1024){notice='已到观察路径上限，请先返回';ui();return false;}
     let last=first,valid=0;lastBlock=null;for(let i=1;i<=count;i++){const p=poseAt(T,first.yaw+dy*i/count,first.pitch+dp*i/count,lens);
       if(!cert.clear(last.point,p.point,all)){lastBlock={from:last.point.toArray(),to:p.point.toArray(),hit:all?.filter(x=>intersects(last.point,p.point,x.b)).map(x=>x.o.name)??[]};notice='实体限位，换一侧继续';break;}
       queue.push(p);last=p;valid++;
     }
     if(valid===count)notice='';ui();return valid>0;
   }
   function release(a){try{if(pointerTarget.hasPointerCapture?.(a.id))pointerTarget.releasePointerCapture(a.id);}catch(_){}}
   function cancelPointer(keepQueue=false){const a=hold;if(!a)return false;hold=null;if(!keepQueue)queue=[];release(a);return true;}
   function requestReturn(){
     if(!active||returning)return false;cancelPointer();queue=[];const reversed=trail.slice(0,-1).reverse(),all=cert.boxes();let p=current;
     for(const q of reversed){if(!cert.clear(p.point,q.point,all)){notice='返回路径有实体遮挡，请先换侧';ui();return false;}p=q;}
     queue=reversed;returning=true;notice='';ui();return true;
   }
   function finish(toNear){
     cancelPointer();active=false;returning=false;queue=[];receipt=null;epoch++;panel.hidden=true;
     if(toNear&&scopeOK()&&near.active?.()&&mount.getState()?.angleExact===saved?.angle&&JSON.stringify(near.getState().records)===saved.records){
       near.unpark();near.element.hidden=false;onReturn(true);
     }else{near.exit?.();onReturn(false);}return false;
   }
   const material=o=>o.isMesh&&!Array.isArray(o.material)&&o.material?.visible!==false&&o.material?.colorWrite!==false&&
     !o.material?.transparent&&o.material?.depthWrite!==false&&o.material?.opacity!==0;
   function hitAt(x,y){const ray=new T.Raycaster();ray.setFromCamera({x,y},cam);
     return ray.intersectObject(hall,true).find(h=>visible(h.object)&&material(h.object)&&h.object.parent!==mount.apparatus.angleGuide)?.object??null;}
   function pixelTarget(v,b){const n=v.clone().project(cam),px=(n.x+1)*b.r.width/2,py=(1-n.y)*b.r.height/2;
     if(!finite(n.x,n.y,n.z)||Math.abs(n.z)>=1||px<b.a.left+1||px>b.a.right-1||py<b.a.top+1||py>b.a.bottom-1)return null;
     const o=hitAt(n.x,n.y);return o&&under(o,mount.root)?{o,x:n.x,y:n.y}:null;
   }
   function inspect(b){
     let target=null;const names=[];
     for(const [name,o] of actors){const hit=pixelTarget(o.getWorldPosition(new T.Vector3()),b);if(hit?.o===o)names.push(name);if(!target&&hit)target=hit;}
     if(!target){
       const points=[center.clone(),new T.Vector3(10.45,.84,-24.8),new T.Vector3(10.45,.80,-24.8),new T.Vector3(10.45,.317,-25.49)];
       for(const p of points){target=pixelTarget(p,b);if(target)break;}
     }
     if(!target)mount.root.traverseVisible(o=>{if(!target&&material(o)){target=pixelTarget(o.getWorldPosition(new T.Vector3()),b);}});
     if(!target)for(const u of [.5,.25,.75])for(const v of [.5,.25,.75])if(!target){const x=(b.a.left+(b.a.right-b.a.left)*u)*2/b.r.width-1,y=1-(b.a.top+(b.a.bottom-b.a.top)*v)*2/b.r.height,o=hitAt(x,y);if(o&&under(o,mount.root))target={o,x,y};}
     return target?{...target,names}:null;
   }
   function proof(p,b,shot){
     const gl=renderer.getContext?.(),info=renderer.info,before=info?.render?.frame,g=shot.o.geometry,o=shot.o,m=o.material,position=g.attributes.position,index=g.index,
       start=g.drawRange.start,size=Math.min((index?.count??position.count)-start,g.drawRange.count),pv=position.version,iv=index?.version,
       pose=cam.matrixWorld.clone(),lens=cam.projectionMatrix.clone(),objectPose=o.matrixWorld.clone(),undo=[],direct=[];
     if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isFinite(before)||!Number.isInteger(size)||size<3||size%3||!Number.isInteger(start)||start<0)return null;
     let good=true,frame=null,called=0,submitted=null,tri=null,complete=false;
     const surface=()=>{try{const mask=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT);return renderer.getContext?.()===gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
       renderer.getRenderTarget?.()===null&&mask?.length===4&&mask.every(Boolean)&&v?.length===4&&v[0]===0&&v[1]===0&&
       v[2]===gl.drawingBufferWidth&&v[3]===gl.drawingBufferHeight&&gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.SCISSOR_TEST)===false&&
       canvas.width===gl.drawingBufferWidth&&canvas.height===gl.drawingBufferHeight&&canvas.width>1&&canvas.height>1&&
       Math.abs(canvas.width/b.r.width-canvas.height/b.r.height)<=1/b.r.width+1/b.r.height;}catch(_){return false;}};
     const exact=()=>visible(o)&&under(o,mount.root)&&o.layers.test(cam.layers)&&material(o)&&o.material===m&&o.geometry===g&&g.attributes.position===position&&position.version===pv&&g.index===index&&index?.version===iv&&
       g.drawRange.start===start&&Math.min((index?.count??position.count)-start,g.drawRange.count)===size&&o.matrixWorld.equals(objectPose)&&
       cam.matrixWorld.equals(pose)&&cam.projectionMatrix.equals(lens)&&renderer.info===info&&renderer.getContext?.()===gl;
     function wrapCall(obj,k,fn,list=undo){
       const previous=obj[k],old=Object.getOwnPropertyDescriptor(obj,k);if(typeof previous!=='function'||old&&!Object.hasOwn(old,'value'))return false;
       const f=function(...args){return fn(this,args,()=>previous.apply(this,args));};
       try{Object.defineProperty(obj,k,old?{...old,value:f}:{value:f,writable:true,configurable:true,enumerable:false});}catch(_){return false;}
       list.push(()=>{try{if(obj[k]!==f)return false;if(old)Object.defineProperty(obj,k,old);else delete obj[k];return obj[k]===previous;}catch(_){return false;}});return true;
     }
     const sameDraw=(that,a)=>that===o&&a[0]===renderer&&a[1]===scene&&a[2]===cam&&a[3]===g&&a[4]===m&&(!a[5]||a[5].start===start&&a[5].count>=size)&&exact();
     try{
       good=wrapCall(scene,'onAfterRender',(that,a,call)=>{const v=call();if(that!==scene||a[0]!==renderer||a[1]!==scene||a[2]!==cam||frame!==null)good=false;else frame=info.render.frame;return v;});
       good=wrapCall(o,'onBeforeRender',(that,a,call)=>{const v=call();if(!good||tri!==null||!sameDraw(that,a)){good=false;return v;}tri=info.render.triangles;submitted=info.render.frame;
         if(!wrapCall(gl,index?'drawElements':'drawArrays',(self,args,run)=>{
           if(self!==gl||called!==0||args[0]!==gl.TRIANGLES||!surface()||!sameDraw(that,a)||
              (index?(args[1]!==size||args[2]!==(index.array.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT)||args[3]!==start*index.array.BYTES_PER_ELEMENT):(args[1]!==start||args[2]!==size)))good=false;
           const r=run();called++;return r;
         },direct))good=false;return v;
       })&&good;
       good=wrapCall(o,'onAfterRender',(that,a,call)=>{if(!direct.pop()?.()||!sameDraw(that,a)||called!==1||complete||submitted!==info.render.frame||info.render.triangles-tri!==size/3)good=false;complete=true;return call();})&&good;
       if(!good)return null;renderer.render(scene,cam);
     }catch(_){good=false;}finally{for(const r of direct.reverse())if(!r())good=false;for(const r of undo.reverse())if(!r())good=false;}
     hall.updateWorldMatrix(true,true);
     return good&&complete&&called===1&&submitted===frame&&frame===before+1&&frame===info.render.frame&&exact()&&surface()&&sameBox(b,box())&&hitAt(shot.x,shot.y)===o?
       {gl,frame,pose,lens,target:o.name}:null;
   }
   function draw(t){
     if(!active)return false;
     if(parked||doc.hidden){receipt=null;ui();return true;}
     if(!scopeOK()){finish(false);return false;}
     if(writing||!finite(t)||!exactMount()||mount.getState()?.angleExact!==saved?.angle){receipt=null;notice='等待原场景';ui();return true;}
     const b=box(),next=queue[0]??current,all=cert.boxes();
     if(!b||!next||!cert.clear(current.point,next.point,all)){receipt=null;queue=[];returning=false;notice='实体限位，未穿越';ui();return true;}
     const e=epoch;configure(next,b);const shot=inspect(b);let drawn=null;writing=true;
     try{if(shot)drawn=proof(next,b,shot);}finally{writing=false;}
     if(!drawn||!active||epoch!==e||!scopeOK()){if(active){queue=[];returning=false;receipt=null;notice='当前帧未确认';configure(current,b);ui();}return true;}
     if(queue.length)queue.shift();current=next;remember(next);receipt={...drawn,epoch,box:b};subjects=inspect(b)?.names??[];
     if(returning&&!queue.length){finish(true);return true;}ui();return true;
   }
   const plain=(e,up=false)=>finite(e?.pointerId,e?.timeStamp,e?.clientX,e?.clientY)&&e.isPrimary===true&&['mouse','touch','pen'].includes(e.pointerType)&&
     !e.ctrlKey&&!e.altKey&&!e.metaKey&&(up?e.button===0&&e.buttons===0:[-1,0].includes(e.button)&&e.buttons===1);
   function beginPointer(e){
     if(hold){if(hold.kind==='touch'&&e?.pointerType==='touch'&&e.pointerId!==hold.id&&e.isPrimary===false&&e.button===0&&e.buttons===1&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&finite(e.pointerId,e.timeStamp)&&e.timeStamp>=hold.t)cancelPointer();return false;}
     const b=box();if(!fresh()||returning||!plain(e)||e.button!==0||!b||(e.target!==canvas&&e.target!==pointerTarget)||
      e.clientX<b.r.left+b.a.left||e.clientX>b.r.left+b.a.right||e.clientY<b.r.top+b.a.top||e.clientY>b.r.top+b.a.bottom)return false;
     const a={id:e.pointerId,kind:e.pointerType,t:e.timeStamp,x:e.clientX,y:e.clientY,b,epoch};queue=[];hold=a;
     try{pointerTarget.setPointerCapture(e.pointerId);}catch(_){hold=null;return false;}
     if(!pointerTarget.hasPointerCapture?.(e.pointerId)||!scopeOK()||hold!==a||epoch!==a.epoch){if(hold===a)cancelPointer();return false;}
     e.preventDefault?.();e.stopImmediatePropagation?.();return true;
   }
   function movePointer(e,up=false){
     const a=hold;if(!a||e.pointerId!==a.id)return false;
     if(!active||!scopeOK()||returning||!sameBox(a.b,box())||epoch!==a.epoch||!pointerTarget.hasPointerCapture?.(a.id)||!plain(e,up)||e.pointerType!==a.kind||e.timeStamp<a.t){cancelPointer();return true;}
     let list=null;if(!up&&typeof e.getCoalescedEvents==='function'){try{list=e.getCoalescedEvents();}catch(_){list=null;}
       if(hold!==a)return true;if(list!=null&&!Array.isArray(list)){cancelPointer();return true;}}
     let x=a.x,y=a.y,t=a.t,dy=0,dp=0;const points=[];
     function add(p,isUp=false){if(!p||p.pointerType!==a.kind||p.pointerId!==a.id||!plain(p,isUp)||p.timeStamp<t||p.timeStamp>e.timeStamp)return false;
       const tx=(p.clientX-x)*.35,ty=(p.clientY-y)*.35;if(Math.abs(tx)>90||Math.abs(ty)>90)return false;
       points.push([tx,ty]);dy+=tx;dp+=ty;x=p.clientX;y=p.clientY;t=p.timeStamp;return true;}
     if(list)for(const p of list)if(!add(p)){cancelPointer();return true;}
     if(!add(e,up)){cancelPointer();return true;}
     if(hold!==a||epoch!==a.epoch||!scopeOK()){cancelPointer();return true;}
     a.x=x;a.y=y;a.t=t;
     for(const [u,v] of points)if(Math.abs(u)+Math.abs(v)>1e-7&&!turn(u,v))break;
     if(up)cancelPointer(true);e.preventDefault?.();e.stopImmediatePropagation?.();return true;
   }
   function invalidate(){receipt=null;queue=[];returning=false;notice='等待当前完整画面';cancelPointer();epoch++;ui();}
   function park(){parked=true;invalidate();}function unpark(){parked=false;receipt=null;ui();}
   const hide=()=>{if(doc.hidden)invalidate();},context=()=>invalidate();
   doc.addEventListener?.('visibilitychange',hide);canvas.addEventListener?.('webglcontextlost',context);canvas.addEventListener?.('webglcontextrestored',context);
   yawBtn.addEventListener('click',()=>turn(30,0));pitchBtn.addEventListener('click',()=>turn(0,30));closer.addEventListener('click',()=>turn(0,0,-8));farther.addEventListener('click',()=>turn(0,0,8));back.addEventListener('click',requestReturn);
   function destroy(){if(dead)return;if(active)finish(false);dead=true;doc.removeEventListener?.('visibilitychange',hide);canvas.removeEventListener?.('webglcontextlost',context);canvas.removeEventListener?.('webglcontextrestored',context);panel.remove();}
   return freeze({element:panel,enter,requestReturn,draw,turn,active:()=>active,viewCamera:()=>active?cam:null,beginPointer,movePointer:e=>movePointer(e,false),
     endPointer:e=>movePointer(e,true),lostPointer:e=>hold&&e.pointerId===hold.id?cancelPointer():false,cancelPointer:()=>cancelPointer(),invalidate,park,unpark,abandon:()=>active?finish(false):false,destroy,
     getState:()=>freeze({active,available:fresh(),returning,queued:queue.length,angle:saved?.angle??null,recordsAuthority:false,yaw:current?.yaw??null,pitch:current?.pitch??null,
       point:current?.point.toArray()??null,visibleBodies:fresh()?subjects.slice():[],target:fresh()?receipt.target:null,block:lastBlock})});
 }
 return freeze({create,poseAt,physical,shell});
});
