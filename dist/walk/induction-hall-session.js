/* Reversible on-table classroom visit for the original ideal magnetic induction
 * visual model. No separate renderer or simulated electrical measurements. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInductionHallSession=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...a)=>a.every(Number.isFinite),same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]),clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n)),
 visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;},within=(o,r)=>{for(let p=o;p;p=p.parent)if(p===r)return true;return false;},
 defaultPose=()=>({azimuth:344,elevation:24,zoom:1}),plain=e=>!e.defaultPrevented&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
function install({T,world,circuit,transformer,donor,core,orbit,support,renderer,root,canvas,scope,retireCircuit,returnFocus}={}){
 if(!T?.Raycaster||!world?.isScene||!core?.advance||!orbit?.turn||!support?.install||!root?.ownerDocument||!root.parentElement||renderer?.domElement!==canvas||typeof scope!=='function'||typeof retireCircuit!=='function'||typeof returnFocus!=='function')return null;
 const doc=root.ownerDocument,main=root.parentElement,V=(...a)=>new T.Vector3(...a),board=circuit?.root?.getObjectByName('Original series board coordinate scale'),deck=circuit?.root?.getObjectByName('Inset nonconductive board');
 let adapt=null,model=null,rootMesh=null,meterNodes=[],poleNodes=[],meterRestore=null,meterBroken=false;const bindings=new Map();
 const polarityPlate=o=>!!o?.isMesh&&['reference-pole','far-pole'].includes(o.parent?.name)&&o.geometry?.type==='PlaneGeometry'&&o.material?.map?.isCanvasTexture===true;
 function makeSupport(){if(adapt)return true;adapt=support.install({T,world,circuit,transformer,core,donor,orbit,document:doc,renderer,scope,retireCircuit});if(!adapt)return false;model=adapt.model;rootMesh=model.root;if(rootMesh)rootMesh.traverse(o=>{if(o.isMesh&&(o.name==='meter-dial'||o.name==='needle-tip'))meterNodes.push(o);else if(polarityPlate(o))poleNodes.push(o);});return !!rootMesh;}
 let active=false,image=false,dead=false,view='front',pose=defaultPose(),field=false,receipt=null,pending=null,queued=null,held=null,lastPlan=null,meterReturn=null,meterSide=0;
 let q=core.solve(core.defaults),notice='',clockTime=0,visits=0,finder=null,historyOpen=false,rows=[],recordIntent=null,recordEpoch=0;const HOLD_MS=85,MAX_STEP_MS=250,NOTEBOOK_LIMIT=10;
 const node=(tag,id,label)=>{const e=doc.createElement(tag);if(id)e.id=id;if(label!=null)e.textContent=label;return e;};
 const make=(id,label,fn)=>{const b=node('button',id,label);b.type='button';b.addEventListener('click',fn);return b;};
 const panel=node('section','induction-hall-controls'),entry=make('induction-hall-entry','磁铁与线圈',()=>activate());
 panel.setAttribute('aria-label','磁铁与线圈，同场景理想磁通模型');
 const toolbar=node('div','induction-hall-toolbar'),heading=node('strong',null,'磁铁与线圈'),back=make('induction-hall-back','返回电路台',()=>deactivate(true)),modeButtons=[];
 for(const [k,t] of [['front','仪表'],['orbit','转视角'],['ruler','刻尺'],['coil','线圈']])modeButtons.push([k,make('induction-hall-'+k,t,()=>k==='front'?toggleMeter():setView(k))]);
 toolbar.append(heading,...modeButtons.map(x=>x[1]),back);
 const setting=node('div','induction-hall-setting'),fields=new Map(),committedFields=new Map();
 for(const [k,t,step] of [['turns','匝数','1'],['radius','半径 cm','0.1']]){
   const label=node('label',null,t),input=node('input','induction-hall-'+k);input.type='number';input.min=String(core.limits[k][0]);input.max=String(core.limits[k][1]);input.step=step;input.inputMode='decimal';input.setAttribute('aria-label',t);
   label.append(input);setting.append(label);fields.set(k,input);
   input.addEventListener('change',()=>request({[k]:input.value}));
 }
 const pole=make('induction-hall-pole','',()=>request({polarity:-q.params.polarity})),arrows=make('induction-hall-field','磁场示意',()=>setField(!field));
 setting.append(pole,arrows);
 const values=node('div','induction-hall-values'),reading=node('output','induction-hall-reading'),distance=node('output','induction-hall-distance'),speed=node('output','induction-hall-speed'),flux=node('output','induction-hall-flux'),hint=node('small','induction-hall-hint');
 hint.setAttribute('aria-live','polite');values.append(distance,speed,flux,reading);
 const recordBar=node('div','induction-hall-record-bar'),save=make('induction-hall-save','记一刻',e=>saveRecord(e)),recordsButton=make('induction-hall-records','记录 0/10',()=>toggleHistory());
 recordsButton.setAttribute('aria-controls','induction-hall-history');recordsButton.setAttribute('aria-expanded','false');recordBar.append(save,recordsButton,hint);
 const history=node('section','induction-hall-history'),header=node('div'),historyClose=make('induction-hall-history-close','关闭',()=>closeHistory(true)),list=node('ol','induction-hall-record-list');
 header.append(node('strong',null,'模型计算记录 · 非伏安、非实测'),historyClose);history.append(header,list);history.hidden=true;panel.append(toolbar,setting,values,recordBar,history);entry.hidden=panel.hidden=true;main.append(entry,panel);
 save.addEventListener('pointerdown',e=>armRecord(e,'pointer'));save.addEventListener('pointerup',e=>releaseRecord(e,'pointer'));save.addEventListener('pointercancel',invalidateRecord);save.addEventListener('lostpointercapture',()=>{if(recordIntent&&!recordIntent.released)invalidateRecord();});
 save.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')armRecord(e,'key');});save.addEventListener('keyup',e=>{if(e.key===' ')releaseRecord(e,'key');});save.addEventListener('blur',invalidateRecord);
 const fmt=n=>n!==0&&Math.abs(n)<.0005?n.toExponential(2):String(Number(n.toFixed(3))),snum=n=>(n>0?'+':'')+fmt(n);
 function rect(e){const a=e?.getBoundingClientRect?.();return a&&finite(a.left,a.top,a.width,a.height)&&a.width>0&&a.height>0?{left:a.left,top:a.top,width:a.width,height:a.height,right:a.left+a.width,bottom:a.top+a.height}:null;}
 const rkey=r=>r?[r.left,r.top,r.width,r.height].join('|'):'';
 function mounted(s){const t=circuit.root,anchor=s?.anchor;return !!(t?.parent&&world.getObjectById(t.id)===t&&board?.parent===t&&deck?.parent===t&&visible(t)&&visible(deck)&&anchor&&world.getObjectById(anchor.id)===anchor&&within(anchor,t)&&s.door&&s.rects===s.door.rects);}
 function gate(s){return !dead&&s.scene===world&&s.renderer===renderer&&s.focused!==false&&!s.moving&&!s.drag&&!s.inspection&&!s.screenDrag&&!transformer?.blocks&&mounted(s);}
 function eligible(){const s=scope();return gate(s)&&s.ready===true&&(!active||adapt?.active&&adapt.mount.parent===circuit.root&&visible(adapt.mount)&&!board.visible);}
 function finderEligible(){const s=scope();return gate(s)&&s.finderEligible===true&&!active&&!image&&board.visible===true;}
 function cssVisible(o){for(let e=o;e&&e!==doc;e=e.parentElement){const c=doc.defaultView?.getComputedStyle?.(e);if(e.hidden||!c||c.display==='none'||['hidden','collapse'].includes(c.visibility)||Number(c.opacity)<.98)return false;}return true;}
 function surface(on=true,forFinder=false){
   if(!(forFinder?finderEligible():eligible())||doc.hidden||doc.visibilityState==='hidden'||doc.hasFocus?.()===false||on&&!active||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||!cssVisible(canvas)||
      renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
   const r=rect(root),c=rect(canvas),p=on?rect(panel):null,bar=rect(main.querySelector('.topbar')),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,vp=doc.defaultView?.visualViewport,w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight;
   if(!r||rkey(r)!==rkey(c)||r.width<90||r.height<90||on&&(!p||!cssVisible(panel))||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(frame)||!finite(w,h)||w<=0||h<=0||vp&&(vp.scale!==1||vp.offsetLeft||vp.offsetTop))return null;
   return {r,p,bar,gl,frame,w,h,key:[rkey(r),rkey(p),rkey(bar),w,h].join(';')};
 }
 function area(s){const r=s.r,l=8,t=s.bar?Math.max(8,Math.ceil(s.bar.bottom-r.top+4)):8,b=Math.min(r.height-8,Math.floor(s.p.top-r.top-4)),w=r.width-16,h=b-t;return w>=90&&h>=84?{l,t,w,h}:null;}
 function onCanvas(x,y,s){if(!finite(x,y)||x<s.r.left||y<s.r.top||x>=s.r.right||y>=s.r.bottom)return false;const o=doc.elementFromPoint?.(x,y);return o===canvas||o===root;}
 const poseKey=()=>[view,pose.azimuth,pose.elevation,pose.zoom,field,view==='ruler'?(held?.anchor??queued?.to.params.distance??q.params.distance):null,view==='meter'?meterSide:null].join('|');
 const camPose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
 function localState(o){o.updateWorldMatrix(true,false);const g=o.geometry,a=g?.attributes?.position,m=o.material;
   return {o,parent:o.parent,g,a,version:a?.version,m,map:m?.map,texVer:m?.map?.version,index:g?.index,indexVersion:g?.index?.version,matrix:[...o.matrixWorld.elements]};}
 function unchanged(x){const o=x?.o;if(!o||!visible(o)||!within(o,rootMesh)||o.parent!==x.parent||o.geometry!==x.g||o.geometry?.attributes?.position!==x.a||x.a?.version!==x.version||o.geometry?.index!==x.index||x.index?.version!==x.indexVersion||o.material!==x.m||o.material?.map!==x.map||x.map?.version!==x.texVer||o.material?.visible===false||o.material?.colorWrite===false)return false;o.updateWorldMatrix(true,false);return same(x.matrix,o.matrixWorld.elements);}
 function named(o,n){for(let p=o;p;p=p.parent)if(p.name===n)return true;return false;}
 function category(o){
   if(o.name==='needle-tip')return 'needle';if(o.name==='meter-dial')return 'dial';if(/^metric-tape-(?:front|back)$/.test(o.name))return 'tape';
   if(model.isGripTarget(o,'ruler'))return model.isGripTarget(o,'orbit')?'grip':'ruler-grip';
   if(named(o,'physical-coil')&&o.material?.transparent!==true)return 'coil';return null;
 }
 function bind(){
   const live=new Set();rootMesh.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position?.count||!category(o))return;live.add(o);if(bindings.has(o))return;
     const old=o.onAfterRender;bindings.set(o,old);
     o.onAfterRender=function(r,s,c,...rest){old?.call(this,r,s,c,...rest);
       if(pending&&r===renderer&&s===world&&c===pending.cam&&visible(o)&&o.material?.visible!==false&&o.material?.colorWrite!==false){const rendered=rest[1];if(rendered&&rendered!==o.material)return;pending.submitted.set(o,localState(o));}};
   });for(const [o,f] of bindings)if(!live.has(o)){o.onAfterRender=f;bindings.delete(o);}
 }
 function metadataIs(n){const m=model.metadata,p=n.params,pack=rootMesh.getObjectByName('magnet-carriage');if(!m||!pack||pack.position.x!==p.distance||pack.userData.distance!==p.distance||m.distance!==p.distance||m.radius!==p.radius||m.turns!==p.turns||m.polarity!==p.polarity||m.reading!==n.reading||m.linkedFlux!==n.linkedFlux||m.perTurnFlux!==n.perTurnFlux||m.status!==n.status)return false;
   let count=0,yes=true;rootMesh.traverse(o=>{if(o.name==='signed-needle'){count++;yes&&=o.userData.reading===n.reading&&o.userData.sign===Math.sign(n.reading)&&Math.abs(o.rotation.z+1.13*n.reading/(Math.abs(n.reading)+2))<1e-10;}});return count===2&&yes;}
 function hitAt(o,local,p,s){const pt=o.localToWorld(local.clone()).project(p.cam);if(!finite(pt.x,pt.y,pt.z)||Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))>=1)return false;
   const x=s.r.left+(pt.x+1)*s.r.width/2,y=s.r.top+(1-pt.y)*s.r.height/2;return onCanvas(x,y,s)&&adapt.hit(x,y,p.cam,s.r)?.object===o;}
 // Probe actual original mesh surfaces, including numbered tape UV positions;
 // center-of-box hit proxies are deliberately not accepted.
 function witness(p,s,types,accept=null){
   for(const [o,snap] of p.submitted){if(!types.includes(category(o))||!unchanged(snap)||accept&&!accept(o))continue;const a=o.geometry.attributes.position,I=o.geometry.index,len=I?.count??a.count;
     const pts=[];
     if(category(o)==='tape')for(const cm of [0,5,10,15,20,25])for(const dx of [-.009,0,.009]){const u=(cm+.41)/25.82;pts.push(V((o.name.endsWith('back')?1-u:u)-.5+dx,.5-.713,0));}
     else{
       const stride=Math.max(3,Math.floor(len/38)*3);for(let i=0;i+2<len;i+=stride){const z=V();for(let j=0;j<3;j++)z.add(V().fromBufferAttribute(a,I?I.getX(i+j):i+j));pts.push(z.multiplyScalar(1/3));}
     }
     for(const pt of pts)if(hitAt(o,pt,p,s))return {o,pt,snap};
   }return null;
 }
 function required(v){return v==='front'?[['dial'],['needle'],['grip']]:v==='meter'?[['dial'],['needle']]:v==='ruler'?[['tape'],['ruler-grip','grip']]:v==='coil'?[['coil']]:[['grip','coil','dial','tape']];}
 // Only the new observation entrance and meter view use these exact
 // original dial/needle submissions. The other classroom frame and
 // recording contracts remain as before.
 function faceOf(o){for(let n=o;n&&n!==rootMesh;n=n.parent)if(n.name==='meter-face')return n;return null;}
 function sideOf(o){const f=faceOf(o);return f?Math.sign(f.position.z):0;}
 function meterOwned(o){
   let found=false;for(let n=o;n;n=n.parent){if(!n.visible)return false;if(n===rootMesh)found=true;if(n===world)return found;if(!n.parent||!n.parent.children.includes(n))return false;}return false;
 }
 function meterMaterial(m){return !!m&&!Array.isArray(m)&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&m.depthTest!==false&&!m.transparent&&m.opacity>=.999&&!m.wireframe;}
 function meterPart(o){
   if(!(meterNodes.includes(o)||poleNodes.includes(o))||!o.isMesh||o.isInstancedMesh||!meterOwned(o)||!meterMaterial(o.material))return null;
   const g=o.geometry,m=o.material,p=g?.attributes?.position,i=g?.index,u=g?.attributes?.uv,n=g?.attributes?.normal,range=g?.drawRange,count=(i??p)?.count;
   if(!p||!Number.isSafeInteger(count)||count<3||count%3||!range||range.start!==0||!(range.count>=count))return null;
   o.updateWorldMatrix(true,false);
   const attr=[p,i,u,n].map(a=>a?{a,array:a.array,version:a.version}:null);
   return {o,g,m,attr,count,range:range.count,parent:o.parent,side:sideOf(o),matrix:o.matrixWorld.clone(),map:m.map,mapVersion:m.map?.version,color:m.color?.getHex?.(),materialSide:m.side};
 }
 function sameMeter(p,a){
   if(!a||!(meterNodes.includes(a.o)||poleNodes.includes(a.o))||!meterOwned(a.o)||!a.o.layers.test(p.cam.layers))return false;
   const o=a.o,g=o.geometry,m=o.material,range=g?.drawRange,attrs=[g?.attributes?.position,g?.index,g?.attributes?.uv,g?.attributes?.normal];
   if(o.parent!==a.parent||sideOf(o)!==a.side||g!==a.g||m!==a.m||!meterMaterial(m)||!range||range.start!==0||range.count!==a.range||
      (g.index??g.attributes.position).count!==a.count||!attrs.every((x,j)=>a.attr[j]?x===a.attr[j].a&&x.array===a.attr[j].array&&x.version===a.attr[j].version:!x)||
      m.map!==a.map||m.map?.version!==a.mapVersion||m.side!==a.materialSide||m.color?.getHex?.()!==a.color)return false;
   o.updateWorldMatrix(true,false);return o.matrixWorld.equals(a.matrix);
 }
 function meterGL(p,ink=false){
   try{const s=p.surface,gl=s.gl,v=gl.getParameter(gl.VIEWPORT),mask=ink?gl.getParameter(gl.COLOR_WRITEMASK):null;
    return renderer.getContext()===gl&&gl.canvas===canvas&&gl.isContextLost()===false&&gl.drawingBufferWidth===s.w&&gl.drawingBufferHeight===s.h&&renderer.getRenderTarget?.()===null&&
     gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.SCISSOR_TEST)&&v?.length===4&&v[0]===0&&v[1]===0&&v[2]===s.w&&v[3]===s.h&&renderer.info?.render?.frame===p.meterFrame&&
     (!ink||mask?.length===4&&Array.from(mask).every(x=>x===true));
   }catch(_){return false;}
 }
 function borrowMeter(owner,key,call){
   const before=Object.getOwnPropertyDescriptor(owner,key),original=owner[key];if(typeof original!=='function'||before&&!Object.hasOwn(before,'value'))return null;
   const wrap=function(...args){return call(original,this,args);},desc=before?{...before,value:wrap}:{value:wrap,writable:true,configurable:true,enumerable:false};
   try{Object.defineProperty(owner,key,desc);}catch(_){return null;}
   return ()=>{const d=Object.getOwnPropertyDescriptor(owner,key);if(!d||d.value!==wrap)return false;
    try{if(before)Object.defineProperty(owner,key,before);else delete owner[key];}catch(_){return false;}
    const end=Object.getOwnPropertyDescriptor(owner,key);return owner[key]===original&&(before?!!end&&Reflect.ownKeys(before).length===Reflect.ownKeys(end).length&&Reflect.ownKeys(before).every(k=>before[k]===end[k]):end===undefined);};
 }
 function finishMeterWatch(){const restore=meterRestore;meterRestore=null;if(!restore)return true;const ok=restore();if(!ok)meterBroken=true;return ok;}
 function watchMeter(p){
   if(meterBroken||!['front','orbit','meter'].includes(p.mode)||meterNodes.length!==4)return;
   const parts=new Map(),seen=new Set();
   // The existing exact native draw monitor can watch the original pole
   // plates, without making them eligible for either meter's observation.
   const watched=p.mode==='meter'?meterNodes:[...meterNodes,...poleNodes];
   for(const o of watched){const a=meterPart(o);if(a)parts.set(o,a);}
   if(!parts.size)return;let inDraw=null;
   meterRestore=borrowMeter(renderer,'renderBufferDirect',(direct,self,args)=>{
    const [cam,scene,g,m,o,group]=args,a=parts.get(o);
    if(inDraw){inDraw.bad=true;return Reflect.apply(direct,self,args);}
    if(!a)return Reflect.apply(direct,self,args);
    if(seen.has(o)){p.meterDraws.delete(o);return Reflect.apply(direct,self,args);}seen.add(o);
    if(self!==renderer||pending!==p||cam!==p.cam||scene!==world||g!==a.g||m!==a.m||group!=null||!meterGL(p)||!sameMeter(p,a))return Reflect.apply(direct,self,args);
    const gl=p.surface.gl,stats=renderer.info.render,calls=stats.calls,triangles=stats.triangles,d={bad:!Number.isSafeInteger(calls)||!Number.isSafeInteger(triangles),primitive:0,complete:0},releases=[];
    for(const key of ['drawArrays','drawElements']){
     const release=borrowMeter(gl,key,(draw,owner,argv)=>{
      d.primitive++;const index=a.attr[1]?.a,type=index&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[index.array.BYTES_PER_ELEMENT]);
      if(owner!==gl||argv[0]!==gl.TRIANGLES||!meterGL(p,true)||!sameMeter(p,a)||
       (index?!(key==='drawElements'&&argv.length===4&&argv[1]===a.count&&type!==undefined&&argv[2]===type&&argv[3]===0):!(key==='drawArrays'&&argv.length===3&&argv[1]===0&&argv[2]===a.count)))d.bad=true;
      const value=Reflect.apply(draw,owner,argv);d.complete++;return value;
     });
     if(!release){d.bad=true;break;}releases.push(release);
    }
    let returned=false;inDraw=d;
    try{const value=Reflect.apply(direct,self,args);returned=true;return value;}
    finally{inDraw=null;for(const release of releases.reverse())if(!release()){d.bad=true;meterBroken=true;}
     if(returned&&!d.bad&&d.primitive===1&&d.complete===1&&stats.calls===calls+1&&stats.triangles===triangles+a.count/3&&meterGL(p)&&sameMeter(p,a))p.meterDraws.set(o,a);
    }
   });
 }
 function meterDraw(p,o,side){return !meterBroken&&sideOf(o)===side&&sameMeter(p,p.meterDraws?.get(o))&&meterGL(p);}
 function poleDraw(p,o){return !meterBroken&&polarityPlate(o)&&poleNodes.includes(o)&&sameMeter(p,p.meterDraws?.get(o))&&meterGL(p);}
 function meterObservation(p,s,side){
   if(!p||!s||![1,-1].includes(side))return false;
   return [['dial'],['needle']].every(types=>!!witness(p,s,types,o=>meterDraw(p,o,side)));
 }
 function meterAt(e,p=receipt){
   const s=surface();if(!s||!p||!onCanvas(e.clientX,e.clientY,s)||!healthy())return null;
   const h=adapt.hit(e.clientX,e.clientY,p.cam,s.r),o=h?.object,face=faceOf(o),side=sideOf(o);
   if(!o||!face||!meterDraw(p,o,side)||!p.submitted.has(o)||
      V(0,0,1).transformDirection(face.matrixWorld).dot(p.cam.getWorldDirection(V()))>-.12||!meterObservation(p,s,side))return null;
   return {o,side,q,camera:p.camera.slice()};
 }
 // A virtual polarity exchange can be requested from the real original
 // N/S plate, as well as the existing parameter button. The magnet is at
 // rest; this does not model a new rotating-magnet induction transient.
 function poleAt(e,p=receipt){
   const s=surface();if(!s||!p||!['front','orbit'].includes(view)||q.params.speed!==0||!healthy()||invalidDraft()||
     [...fields].some(([k,input])=>input.value!==String(q.params[k]))||!onCanvas(e.clientX,e.clientY,s))return null;
   const h=adapt.hit(e.clientX,e.clientY,p.cam,s.r),o=h?.object;
   if(!polarityPlate(o)||!poleDraw(p,o)||!p.submitted.has(o)||!unchanged(p.submitted.get(o)))return null;
   const pt=o.worldToLocal(h.point.clone());
   return {o,pt,q,camera:p.camera.slice(),start:[e.clientX,e.clientY],stamp:e.timeStamp};
 }
 function shortPole(e,g,up=false){
   const k=g.pole,s=surface();if(!k||!s||q!==k.q||!same(receipt?.camera,k.camera)||!healthy()||
     !poleDraw(receipt,k.o)||!receipt?.submitted.has(k.o)||!unchanged(receipt.submitted.get(k.o))||!hitAt(k.o,k.pt,receipt,s))return false;
   let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}
   if(!Array.isArray(samples)||e.timeStamp-g.origin>750)return false;
   let last=k.stamp;const slop=g.type==='touch'?3:2;
   for(const x of [...samples,e]){
     const outer=x===e,release=up&&x?.buttons===0&&x?.button===0&&x?.timeStamp===e.timeStamp&&
       x?.clientX===e.clientX&&x?.clientY===e.clientY;
     if(!x||x.pointerId!==g.id||x.pointerType!==g.type||x.isPrimary!==true||!plain(x)||!finite(x.clientX,x.clientY,x.timeStamp)||
       x.timeStamp<last||x.timeStamp>e.timeStamp||Math.hypot(x.clientX-k.start[0],x.clientY-k.start[1])>=slop||
       (up&&outer?!release:!(release||x.buttons===1&&[0,-1].includes(x.button)))||!onCanvas(x.clientX,x.clientY,s))return false;
     last=x.timeStamp;
   }
   k.stamp=e.timeStamp;return true;
 }
 function valid(blocking=false){const s=surface(),r=receipt;if(!s||!r||queued||pending||r.q!==q||r.mode!==view||s.key!==r.surface.key||s.gl!==r.surface.gl||s.frame!==r.surface.frame||r.viewKey!==poseKey()||!same(r.camera,camPose(r.cam))||adapt.current()?.q!==q||!metadataIs(q))return false;
   return r.witnesses.every(w=>unchanged(w.snap)&&(!blocking||hitAt(w.o,w.pt,r,s))&&(view!=='meter'||meterDraw(r,w.o,meterSide)));
 }
 function healthy(){return !historyOpen&&valid(true);}
 function clear(){finishMeterWatch();pending=receipt=null;lastPlan=null;recordEpoch++;invalidateRecord();}
 function release(){const g=held;held=null;if(g)try{if(root.hasPointerCapture?.(g.id))root.releasePointerCapture(g.id);}catch(_){};}
 function rest(){const n=core.solve({...q.params,speed:0});return n.ok?n:q;}
 function revoke(reason='当前画面未确认'){
   cancelFinder();release();clear();queued=q.params.speed!==0?{from:q,to:rest(),kind:'rest'}:null;notice=reason;updateNav();return false;
 }
 function finderAvailable(){return !finder&&!held&&finderEligible()&&!!surface(false,true);}
 function requestFinder(){
   if(!finderAvailable()||!eligible())return false;const z=surface(false),s=scope();if(!z||!Array.isArray(s.seat)||s.seat.length!==4||!s.seat.every(Number.isFinite))return false;
   circuit.root.updateWorldMatrix(true,false);finder={gl:z.gl,key:z.key,frame:z.frame,seat:[...s.seat],door:s.door,rects:s.rects,anchor:s.anchor,table:circuit.root,matrix:[...circuit.root.matrixWorld.elements],q,visits};updateNav();return true;
 }
 function finderCurrent(f,after=false){
   const z=surface(false),s=scope();circuit.root.updateWorldMatrix(true,false);
   return !!(f&&z&&!active&&!image&&!held&&eligible()&&board.visible&&f.q===q&&f.visits===visits&&f.gl===z.gl&&f.key===z.key&&same(f.seat,s.seat)&&f.door===s.door&&f.rects===s.rects&&f.anchor===s.anchor&&f.table===circuit.root&&same(f.matrix,circuit.root.matrixWorld.elements)&&z.frame===f.frame+(after?1:0));
 }
 function cancelFinder(){finder=null;}
 function finishFinder(presented,beforeFrame){
   const f=finder;cancelFinder();return !!(f&&presented&&beforeFrame===f.frame&&finderCurrent(f,true)&&scope().currentOrdinary===true&&circuit.state?.()&&activate());
 }
 function activate(){
   if(active||image||finder||!eligible()||scope().currentOrdinary!==true||!surface(false)||!circuit.state?.()||!makeSupport())return false;
   q=rest();view='front';pose=defaultPose();field=false;meterReturn=null;meterSide=0;queued=null;clear();notice='';
   if(!adapt.enter(q))return false;active=image=true;visits++;
   root.classList.add('induction-hall-near');entry.hidden=entry.disabled=true;panel.hidden=false;returnFocus();updateNav();return true;
 }
 function deactivate(refocus=false){
   cancelFinder();if(!active)return false;closeHistory();release();active=false;clear();meterReturn=null;meterSide=0;queued=null;q=rest();adapt?.exit();root.classList.remove('induction-hall-near');panel.hidden=true;entry.hidden=entry.disabled=true;if(refocus)returnFocus();return true;
 }
 function ordinaryDraw(){if(!active){image=false;updateNav();}}
 let compactReadout=null;
 function updateNav(){
   // Keep the measured panel stable between the waiting, held and drawn
   // states. Wrapping after the draw would invalidate the exact surface.
   const narrow=doc.defaultView?.innerWidth<=460;
   if(active&&narrow!==compactReadout&&values.style&&recordBar.style){
     compactReadout=narrow;
     values.style.display=narrow?'grid':'';
     values.style.gridTemplateColumns=narrow?'repeat(2,minmax(0,1fr))':'';
     recordBar.style.minHeight=narrow?'2.7em':'';
   }
   if(finder&&!finderCurrent(finder))cancelFinder();
   const open=!active&&!image&&!finder&&scope().currentOrdinary===true&&!!surface(false)&&!!circuit.state?.();entry.hidden=entry.disabled=!open;panel.hidden=!active;
   if(!open&&!active&&doc.activeElement===entry)returnFocus();
   const fresh=active&&!historyOpen&&valid(),edit=fresh&&!held&&view!=='ruler'&&view!=='meter';
   for(const [k,b] of modeButtons){b.disabled=historyOpen||!!held||!active||(!fresh&&k!=='front')||view==='meter'&&k!=='front';b.setAttribute('aria-pressed',String(view===k||view==='meter'&&k==='front'));if(k==='front')b.textContent=view==='meter'?'返回原视角':view==='front'?'看仪表':'全台';}
   for(const [k,input] of fields){
     const v=String(q.params[k]),newCommitted=committedFields.get(k)!==v;
     if(doc.activeElement!==input||!edit||newCommitted){input.value=v;if(newCommitted||!edit)input.removeAttribute('aria-invalid');}
     committedFields.set(k,v);input.disabled=!edit;
   }
   pole.disabled=!edit;pole.textContent=q.params.polarity===1?'N 极朝线圈':'S 极朝线圈';arrows.disabled=!fresh||!!held||view==='ruler'||view==='meter';arrows.setAttribute('aria-pressed',String(field));
   const dash='—';distance.textContent=fresh?'轴距 '+fmt(q.params.distance)+' cm':'轴距 '+dash;
   speed.textContent=fresh?'轴速 '+snum(q.effectiveSpeed)+' cm/s':'轴速 '+dash;
   flux.textContent=fresh?'相对磁通 '+snum(q.linkedFlux):'相对磁通 '+dash;
   reading.textContent=fresh&&view==='front'?'相对感应 '+snum(q.reading):'相对感应 '+dash;
   save.disabled=!(fresh&&view==='front'&&!held&&!invalidDraft());recordsButton.disabled=!active||!eligible();if(!fresh)invalidateRecord();
   hint.textContent=!active?'':historyOpen?'查看记录':queued?'等待新画面':!fresh?notice||'等待实际模型画面':invalidDraft()?notice||'参数未应用':view==='front'&&notice==='等待真实仪表完整可见画面'?notice:view==='meter'?'近看相对方向表零位与正负标记 · 返回全台拖磁铁':view==='ruler'?'拖实体滑座；仪表在全景中':view==='coil'?'原线圈近看 · 模型量，非实测':view==='orbit'?'短点极面换极；拖握柄移动，拖空处转视角':q.status==='blocked'?'已到轴距边界，反向拖动':held?'松手即停 · R 记当前帧':'短点极面换极 · 拖握柄测感应（相对量，非伏安）';
 }
 function invalidateRecord(){if(recordIntent)recordIntent.invalid=true;}
 function invalidDraft(){return [...fields.values()].some(input=>input.getAttribute('aria-invalid')==='true');}
 function canRecord(){return !historyOpen&&view==='front'&&!invalidDraft()&&healthy();}
 function armRecord(e,source){
   const s=surface(),p=receipt,ok=plain(e)&&!e.repeat&&finite(e.timeStamp)&&!held&&canRecord()&&s&&
    (source==='key'||e.pointerId!=null&&finite(e.pointerId)&&e.isPrimary===true&&e.button===0&&e.buttons===1&&['mouse','touch','pen'].includes(e.pointerType));
   recordIntent={source,invalid:!ok,stamp:e.timeStamp,id:e.pointerId,type:e.pointerType,key:e.key,epoch:recordEpoch,q,layout:s?.key,gl:s?.gl,camera:p?.camera,released:source==='key'&&e.key==='Enter'};
 }
 function releaseRecord(e,source){const i=recordIntent;if(!i||i.source!==source)return;
   if(!plain(e)||!finite(e.timeStamp)||e.timeStamp<i.stamp||(source==='pointer'?(e.pointerId!==i.id||e.pointerType!==i.type||e.isPrimary!==true||e.button!==0||e.buttons!==0):e.key!==i.key)){i.invalid=true;return;}
   i.stamp=e.timeStamp;i.released=true;
 }
 function saveRecord(e,shortcut=false){
   const i=recordIntent;recordIntent=null;if(!plain(e)||!canRecord()||(!shortcut&&held))return false;
   if(!shortcut){
    const s=surface(),p=receipt;
    if(i){if(i.invalid||!i.released||i.q!==q||i.epoch!==recordEpoch||i.layout!==s?.key||i.gl!==s?.gl||!same(i.camera,p?.camera)||!finite(e.timeStamp)||e.timeStamp<i.stamp||(i.source==='key'?e.detail!==0:!(e.detail>0)||finite(e.pointerId)&&e.pointerId>=0&&e.pointerId!==i.id||e.pointerType&&e.pointerType!==i.type))return false;}
    else if(e.detail!==0)return false;
   }
   // Original 10-entry notebook behavior: retain immutable exact current
   // model observations, replacing the oldest only when the limit is full.
   rows=[q,...rows].slice(0,NOTEBOOK_LIMIT);renderHistory();return true;
 }
 function renderHistory(){recordsButton.textContent='记录 '+rows.length+'/'+NOTEBOOK_LIMIT;recordsButton.title=rows.length===NOTEBOOK_LIMIT?'再次记录将替换最早一条':'只记录已呈现的虚拟模型帧';list.replaceChildren(...rows.map((n,i)=>{const li=node('li',null,(i+1)+' · '+(n.params.polarity===1?'N':'S')+' 极 · '+fmt(n.params.distance)+' cm · '+snum(n.effectiveSpeed)+' cm/s · '+n.params.turns+' 匝 · 半径 '+fmt(n.params.radius)+' cm · 相对磁通 '+snum(n.linkedFlux)+' · 相对感应 '+snum(n.reading));return li;}));}
 function toggleHistory(){if(historyOpen)return closeHistory(true);if(!active||!eligible())return false;revoke();historyOpen=true;history.hidden=false;recordsButton.setAttribute('aria-expanded','true');historyClose.focus({preventScroll:true});updateNav();return true;}
 function closeHistory(refocus=false){if(!historyOpen)return false;historyOpen=false;history.hidden=true;recordsButton.setAttribute('aria-expanded','false');clear();if(refocus){recordsButton.focus({preventScroll:true});updateNav();}return true;}
 function request(claim){if(held||view==='ruler'||view==='meter'||!healthy())return false;const n=core.solve({...q.params,...claim,speed:0});if(!n.ok){notice=n.message;fields.get(n.field)?.setAttribute('aria-invalid','true');invalidateRecord();updateNav();return false;}
   notice='';for(const input of fields.values())input.removeAttribute('aria-invalid');
   if(core.sameSettings(q.params,n.params)){for(const [k,input] of fields)input.value=String(q.params[k]);updateNav();return true;}
   queued={from:q,to:n,kind:'setting'};clear();updateNav();return true;}
 function enterMeter(side){
   if(held||historyOpen||!active||!['front','orbit'].includes(view)||q.params.speed!==0||!healthy()||!meterObservation(receipt,surface(),side))return false;
   meterReturn={view,pose:{...pose},field};meterSide=side;view='meter';notice='';clear();returnFocus();updateNav();return true;
 }
 function leaveMeter(){
   if(!active||view!=='meter'||!meterReturn||!eligible()||historyOpen)return false;
   release();const r=meterReturn;meterReturn=null;meterSide=0;view=r.view;pose=r.pose;field=r.field;notice='';clear();returnFocus();updateNav();return true;
 }
 function toggleMeter(){if(view==='meter')return leaveMeter();if(view!=='front')return setView('front');if(enterMeter(1)||enterMeter(-1))return true;notice='等待真实仪表完整可见画面';updateNav();return false;}
 function setView(next){if(view==='meter')return next==='front'&&leaveMeter();if(held||historyOpen||!active||!eligible()||!['front','orbit','ruler','coil'].includes(next)||next!=='front'&&!healthy())return false;if(queued&&queued.kind!=='rest')return false;view=next;pose=defaultPose();if(next==='ruler')field=false;clear();returnFocus();updateNav();return true;}
 function setField(next){if(held||view==='ruler'||view==='meter'||!healthy()||typeof next!=='boolean')return false;field=next;clear();updateNav();return true;}
 function cameraFor(s,a){
   const cam=adapt.eye();if(!cam)return null;
   // The actual bench blocks the underside; do not advertise a fictitious
   // under-table view. The fixed physical apparatus remains on the inlay.
   if(cam.position.y<=new T.Box3().setFromObject(deck,true).max.y+.004)return null;
   const ux=(cam.right-cam.left)/a.w,uy=(cam.top-cam.bottom)/a.h;
   cam.left-=a.l*ux;cam.right=cam.left+s.r.width*ux;cam.top+=a.t*uy;cam.bottom=cam.top-s.r.height*uy;
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true);return cam;
 }
 function prepare(now){
   finishMeterWatch();if(!active)return null;if(finite(now))clockTime=Math.max(clockTime,now);
   if(historyOpen){if(!surface())deactivate();return null;}
   const s=surface(),a=s&&area(s);if(!s||!a){deactivate();return null;}
   if(held&&(clockTime-held.lastMove>=HOLD_MS)&&!queued&&q.params.speed!==0){queued={from:q,to:rest(),kind:'rest'};clear();}
   const target=queued?.to??q,vkey=poseKey(),key=s.key+';'+vkey;
   // Explicitly re-prepare after a state/view/size change or externally
   // modified model. A stable classroom frame reuses the exact fitted model.
   if(!lastPlan||lastPlan.q!==target||lastPlan.key!==key||!metadataIs(target)){
     const camera={...pose,...(view==='ruler'?{rulerAnchor:held?.anchor??target.params.distance}:view==='meter'?{meterSide}:{})};
     if(!adapt.prepare(target,{view,camera,showField:field,width:a.w,height:a.h})){revoke('模型未能定位');return null;}lastPlan={q:target,key};
   }
   const cam=cameraFor(s,a);if(!cam){revoke('真实台面限制了该视角');return null;}
   bind();pending={q:target,cam,surface:s,viewKey:vkey,mode:view,camera:camPose(cam),submitted:new Map(),meterFrame:s.frame+1,meterDraws:new Map()};watchMeter(pending);return pending;
 }
 function present(p){
   const meterOK=finishMeterWatch();const s=surface();if(!p||pending!==p||!s||s.key!==p.surface.key||s.gl!==p.surface.gl||s.frame!==p.surface.frame+1||p.viewKey!==poseKey()||!same(p.camera,camPose(p.cam))||!(renderer.info?.render?.triangles>0)||adapt.current()?.q!==p.q||!metadataIs(p.q))return revoke('当前帧未提交');
   let witnesses=[];const previous=receipt;
   if(previous&&previous.q===p.q&&same(previous.camera,p.camera)&&previous.mode===p.mode&&previous.surface.key===s.key&&previous.witnesses.every(w=>p.submitted.has(w.o)&&unchanged(w.snap))){
     witnesses=previous.witnesses.map(w=>({o:w.o,pt:w.pt,snap:p.submitted.get(w.o)}));
   }else{
     for(const types of required(view)){const w=witness(p,s,types,view==='meter'?o=>meterDraw(p,o,meterSide):null);if(!w)return revoke('实体观测被遮挡或未提交');witnesses.push(w);}
   }
   // No data is authoritative until the same physical ruler/grip/needle
   // has actually been submitted by the host and passes the complete-world
   // occlusion and DOM ray for this frame.
   if(!witnesses.every(w=>unchanged(w.snap)&&hitAt(w.o,w.pt,p,s)))return revoke('当前实体观测不可见');
   if(view==='meter'&&(!meterOK||!witnesses.every(w=>meterDraw(p,w.o,meterSide))))return revoke('等待同一原仪表完整可见画面');
   // While the new physical face tap is held, every actual frame must
   // still own that same dial and needle. A bad intervening submission
   // retires only this new contact even if the ordinary overview is valid.
   if(held?.meter&&(!meterDraw(p,held.meter.o,held.meter.side)||!meterObservation(p,s,held.meter.side)))release();
   if(held?.pole){const k=held.pole;if(!meterOK||p.q!==k.q||!same(p.camera,k.camera)||!poleDraw(p,k.o)||!p.submitted.has(k.o)||
     !unchanged(p.submitted.get(k.o))||!hitAt(k.o,k.pt,p,s))held.pole=null;}
   if(queued){if(queued.from!==q||queued.to!==p.q)return revoke();q=queued.to;queued=null;}
   if(p.q!==q)return revoke();
   receipt={...p,surface:s,witnesses};pending=null;updateNav();return true;
 }
 function terminal(e,g,up=false){const s=surface();let capture=false;try{capture=root.hasPointerCapture?.(g.id)===true;}catch(_){}
   return held===g&&capture&&s&&s.gl===g.gl&&s.key===g.key&&e.isPrimary===true&&e.pointerId===g.id&&e.pointerType===g.type&&plain(e)&&finite(e.clientX,e.clientY,e.timeStamp)&&e.timeStamp>=g.stamp&&e.buttons===(up?0:1)&&(up?e.button===0:[0,-1].includes(e.button))&&onCanvas(e.clientX,e.clientY,s);}
 function pointerDown(e){
   if(finder)cancelFinder();if(!active)return image;if(historyOpen||view==='meter')return true;if(held){if(e.pointerId!==held.id)revoke('多点触摸已停止');return true;}
   const s=surface();if(!s||!healthy()||!plain(e)||!onCanvas(e.clientX,e.clientY,s)||e.isPrimary!==true||!['mouse','pen','touch'].includes(e.pointerType)||e.button!==0||e.buttons!==1||!finite(e.pointerId,e.timeStamp))return true;
   const r=receipt,grip=adapt.grip(e.clientX,e.clientY,r.cam,s.r),meter=!grip&&['front','orbit'].includes(view)?meterAt(e,r):null,polarityFace=poleAt(e,r);
   if(view==='ruler'&&!grip||view==='coil'&&!grip)return true;
   if(grip&&(!r.submitted.has(grip.object)||!unchanged(r.submitted.get(grip.object))))return true;
   try{root.focus({preventScroll:true});root.setPointerCapture(e.pointerId);if(root.hasPointerCapture?.(e.pointerId)!==true)return true;}catch(_){return true;}
   held={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,stamp:e.timeStamp,origin:e.timeStamp,lastMove:clockTime,key:s.key,gl:s.gl,grip,meter,pole:polarityFace,meterStart:[e.clientX,e.clientY],anchor:view==='ruler'?q.params.distance:null,started:false};
   e.preventDefault?.();updateNav();return true;
 }
 // A new face tap is a short real primary contact, not an orbit
 // disguised by returning to its original pixel or a foreign merged sample.
 function meterTap(e,g,up=false){
   let history;try{history=e.getCoalescedEvents?.()??[];}catch(_){return -1;}
   if(!Array.isArray(history))return -1;const s=surface();if(!s)return -1;
   let last=g.stamp,moved=false;
   for(const x of [...history,e]){
    const outer=x===e,release=outer&&up;
    if(!x||x.pointerId!==g.id||x.pointerType!==g.type||x.isPrimary!==true||!plain(x)||!finite(x.clientX,x.clientY,x.timeStamp)||x.timeStamp<last||x.timeStamp>e.timeStamp||
      (release?x.buttons!==0||x.button!==0:!(x.buttons===1&&[0,-1].includes(x.button)||up&&!outer&&x.buttons===0&&x.button===0&&x.timeStamp===e.timeStamp&&x.clientX===e.clientX&&x.clientY===e.clientY))||!onCanvas(x.clientX,x.clientY,s))return -1;
    if(Math.hypot(x.clientX-g.meterStart[0],x.clientY-g.meterStart[1])>5)moved=true;last=x.timeStamp;
   }
   return moved||!finite(g.origin)||e.timeStamp-g.origin>750?0:1;
 }
 function pointerMove(e){
   if(!active)return image;const g=held;if(!g||e.pointerId!==g.id)return true;
   if(g.meter){if(!terminal(e,g)||!healthy()||q!==g.meter.q||!same(receipt?.camera,g.meter.camera)||!meterObservation(receipt,surface(),g.meter.side)){revoke('手势已取消');return true;}const ok=meterTap(e,g);if(ok<0){revoke('手势已取消');return true;}if(ok===1){g.stamp=e.timeStamp;return true;}g.meter=null;}
   else if(!terminal(e,g)||e.getCoalescedEvents?.().some(x=>x.buttons!==1||![0,-1].includes(x.button)||x.pointerId!==g.id||!finite(x.timeStamp))){revoke('手势已取消');return true;}
   if(g.pole){if(!shortPole(e,g))g.pole=null;else if(!g.grip)return true;}
   if(queued||pending)return true; // One still-unsubmitted change cannot authorize another.
   if(!healthy()){revoke('手势对应画面已失效');return true;}
   if(!g.grip){const dx=e.clientX-g.x,dy=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;g.stamp=e.timeStamp;
     if(dx||dy){view='orbit';const next=orbit.turn(pose,-dx*.5,0);pose={azimuth:next.azimuth,elevation:clamp(pose.elevation+dy*.4,1,82),zoom:1};clear();}updateNav();return true;}
   const den=g.grip.ax**2+g.grip.ay**2,along=((e.clientX-g.x)*g.grip.ax+(e.clientY-g.y)*g.grip.ay)/den,px=Math.abs(along)*Math.sqrt(den);
   if(!finite(along)||px<(g.started?.18:g.type==='touch'?3:2))return true;
   const dt=Math.min(MAX_STEP_MS,e.timeStamp-g.stamp)/1000;if(!(dt>0))return true;
   // Only a timestamped real signed move can advance the existing model.
   // A delayed release, missing frame or gap cannot infer an unseen pulse.
   const n=core.advance({...q.params,speed:clamp(along/dt,...core.limits.speed)},dt);if(!n.ok){revoke();return true;}
   g.started=true;g.x=e.clientX;g.y=e.clientY;g.stamp=e.timeStamp;g.lastMove=clockTime;
   if(n.params.distance!==q.params.distance||n.effectiveSpeed!==q.effectiveSpeed){queued={from:q,to:n,kind:'drag'};clear();updateNav();}
   return true;
 }
 function pointerEnd(e,type){
   if(!active)return image;const g=held;if(!g||e.pointerId!==g.id)return true;
   if(type==='lostpointercapture'&&root.hasPointerCapture?.(g.id)===true)return true;
   if(type!=='pointerup'||!terminal(e,g,true)){revoke('手势已取消');return true;}
   if(g.meter){const m=g.meter,ok=meterTap(e,g,true),hit=ok===1&&q===m.q&&same(receipt?.camera,m.camera)?meterAt(e):null;release();if(hit&&hit.o===m.o&&hit.side===m.side&&enterMeter(m.side))return true;clear();updateNav();return true;}
   const flip=!!(g.pole&&!g.started&&shortPole(e,g,true)&&poleAt(e)?.o===g.pole.o);
   // Never consume release coordinates for a movement that did not own a
   // rendered frame. A genuine short polarity setting uses the old request.
   release();if(flip&&request({polarity:-q.params.polarity}))return true;
   clear();queued=q.params.speed!==0?{from:q,to:rest(),kind:'rest'}:null;updateNav();return true;
 }
 function secondContact(e){if(finder)cancelFinder();if(held&&e.pointerId!==held.id){revoke('多点触摸已停止');return true;}return false;}
 function key(e){if(finder&&!e.defaultPrevented&&!e.isComposing)cancelFinder();if(!active&&!image)return false;const own=e.target&&panel.contains(e.target);if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return !!own;
   const k=String(e.key||'').toLowerCase();if(k==='escape'&&!e.shiftKey){if(historyOpen)closeHistory(true);else if(held)revoke();else if(active&&view==='meter')leaveMeter();else if(active)deactivate(true);e.preventDefault?.();return true;}
   if(own)return true;if(k==='r'&&active&&!historyOpen&&!e.repeat&&plain(e)&&canRecord()){saveRecord(e,true);e.preventDefault?.();return true;}if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
   if(!['w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown','home',' ','+','-','='].includes(k))return false;e.preventDefault?.();
   if(active&&view==='meter'){if(k==='home')leaveMeter();return true;}
   if(!active||held||!healthy())return true;if(k==='home')setView('front');else{
     const step=e.shiftKey?30:15,a={arrowleft:[step,0],arrowright:[-step,0],arrowup:[0,step],arrowdown:[0,-step]}[k];if(a){view='orbit';const n=orbit.turn(pose,a[0],0);pose={azimuth:n.azimuth,elevation:clamp(pose.elevation+a[1],1,82),zoom:1};clear();updateNav();}}
   return true;
 }
 function dispose(){if(dead)return;deactivate();dead=true;for(const [o,f] of bindings)o.onAfterRender=f;bindings.clear();adapt?.dispose();entry.remove();panel.remove();}
 return F({activate,deactivate,enter:activate,suspend:deactivate,revoke,healthy,prepare,present,ordinaryDraw,updateNav,finderAvailable,requestFinder,cancelFinder,finishFinder,adjustLayout:()=>revoke('布局已变化'),pointerDown,pointerMove,pointerEnd,secondContact,key,dispose,
    get active(){return active;},get image(){return image;},get blocks(){return active||image;},get holding(){return !!held;},get model(){return model;},get root(){return adapt?.mount??null;},get solution(){return q;},get records(){return F(rows.slice());},get finderPending(){return !!finder;},get visitCount(){return visits;},get view(){return view;}});
}
return F({install});
});
