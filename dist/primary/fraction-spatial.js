/* Portable version of the hall's real magnetic board. Fractions, checking, and edit history
 * still belong to the original lesson; a renderer failure returns to the original SVG. */
(function(g){'use strict';
function mount(opts){
 const {T,core,donor,canvas,svg,area,home,toggle,help,read,select,commit,onKey,cycle,notify,repaint}=opts;
 if(!T?.WebGLRenderer||!donor?.build||!canvas||!svg||!area||!home||!toggle)return null;
 // Classroom looks at the work; the original full instrument remains reachable in the same scene.
 let framing='lesson',boundsKey='',fitBox=null,printBoard=null,compareFitPending=false,resizeFitPending=false;const glyphCache=new WeakMap();
 let renderer=null,model=null,scene=null,cam=null,ready=false,show=true,lost=false,enabled=true,deferredStart=false,pageAway=false,
    snap=null,frame=null,drag=null,paintJob=0,pr=0,w=0,h=0,yaw=0,pitch=0,zoom=1,touchPair=null,canvasTouched=false,eyeEpoch=0;
 const pointers=new Map(), owned=[], links=[], pan=new T.Vector3();
 const unitMarks=new Map();let unitInk=null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),
   box=()=>canvas.getBoundingClientRect(), finite=Number.isFinite,
   sameRect=(a,b)=>a&&b&&['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<.01),
   listen=(n,k,fn,o)=>{n?.addEventListener?.(k,fn,o);links.push([n,k,fn,o]);},
   take=(id,release=false)=>{try{if(release){if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}else canvas.setPointerCapture(id);}catch(_){return false;}return true;},
   inLesson=()=>enabled&&show&&!lost&&!pageAway&&!g.document.hidden;
 function isFront(){return 2*Math.abs(Math.sin(yaw/2))+2*Math.abs(Math.sin(pitch/2))+Math.abs(zoom-1)+pan.length()<.012;}
 const copy=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t;};
 function setMode(isModel){
   // SVGElement does not reliably reflect the HTMLElement .hidden property.
   if(isModel&&svg.getAttribute('hidden')===null){svg.setAttribute('hidden','');svg.setAttribute('aria-hidden','true');}
   else if(!isModel&&svg.getAttribute('hidden')!==null){svg.removeAttribute('hidden');svg.removeAttribute('aria-hidden');}
   if(canvas.hidden===isModel)canvas.hidden=!isModel;
   const mode=isModel?'model':'flat';
   if(isModel&&area.getAttribute('data-fraction-framing')!==framing)area.setAttribute('data-fraction-framing',framing);
   if(area.getAttribute('data-fraction-surface')!==mode){
     area.setAttribute('data-fraction-surface',mode);
     copy(toggle,isModel?'用平面板':'用实体板');
     toggle.setAttribute('aria-label',isModel?'切到原平面分数板':'切到实体磁力分数板');
     copy(help,isModel?'甲看 A，乙看 B；拖色条摆放，拖空白转板。':'一格一样长，两个整体可以不一样长。');
   }
   const next=framing==='near'?'看整板':!isFront()?'回整板':framing==='full'?'回课堂':read()?.selected?'放大色条':'看整板';
   copy(home,next);home.hidden=!isModel;
   opts.flatFraming?.();
 }
 function cancel(){
   const was=!!drag||!!touchPair||pointers.size>0;
   const ids=[...pointers.keys()];drag=null;touchPair=null;pointers.clear();frame=null;
   for(const id of ids)take(id,true);
   // A retired material grip must release the original lesson’s Check controls too,
   // including WebGL loss, window blur, remapped canvas and a browser-hidden tab.
   model?.clearPreview();if(was){repaint();if(enabled&&ready)requestDraw();}return was;
 }
 function fallback(canReturn=true){
   cancel();deferredStart=false;ready=false;show=false;frame=null;if(paintJob)g.cancelAnimationFrame(paintJob);paintJob=0;
   setMode(false);toggle.hidden=!canReturn||lost;
   if(g.document.activeElement===canvas)toggle.hidden?opts.picker?.focus?.({preventScroll:true}):toggle.focus?.({preventScroll:true});
 }
 function requestDraw(){if(!deferredStart&&!paintJob&&inLesson()&&model)paintJob=g.requestAnimationFrame(()=>{paintJob=0;draw();});}
 function size(){
   const r=area.getBoundingClientRect();if(!(r.width>1&&r.height>1))return false;
   const nextW=Math.max(1,Math.round(r.width)),nextH=Math.max(1,Math.round(r.height)),d=Math.min(1.75,Math.max(1,g.devicePixelRatio||1));
   if(nextW!==w||nextH!==h||d!==pr){if(snap)resizeFitPending=true;w=nextW;h=nextH;pr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
   return true;
 }
 function measured(o){
   const tx=o?.material?.map,img=tx?.image;if(!img)return null;if(glyphCache.has(tx))return glyphCache.get(tx);
   // The original texture contains the actual font's ink, not a CSS box or an assumed glyph width.
   let left=img.width,right=0,top=img.height,bottom=0;
   try{const rgba=img.getContext('2d').getImageData(0,0,img.width,img.height).data;
     for(let i=3;i<rgba.length;i+=4)if(rgba[i]>124){const at=(i-3)/4,x=at%img.width,y=Math.floor(at/img.width);
       left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);}
   }catch(_){return null;}
   if(right<=left||bottom<=top)return null;const a={left,right,top,bottom,w:img.width,h:img.height};glyphCache.set(tx,a);return a;
 }
 function mark(o,height,maxWidth,center,yy){
   const a=measured(o);if(!a)return;const g=o.geometry.parameters,spanX=a.right-a.left,spanY=a.bottom-a.top,px=Math.min(height/spanY,maxWidth/spanX);
   // Preserve the typeface in the physical world; only surface ink geometry is adjusted.
   o.scale.set(px*a.w/g.width,px*a.h/g.height,1);
   o.position.x=center-((a.left+a.right)/2-a.w/2)*px;o.position.y=yy+((a.top+a.bottom)/2-a.h/2)*px;
 }
 // Front-face score ink matches the flat board's internal equal-cell ticks.
 // Every color strip remains one solid piece; these are printed divisions,
 // not extra tiles, solid geometry, or extra grab targets.
 function prepareUnitInk(entry,unit){
   const count=entry.body.userData.length;if(count<2||entry.group.getObjectByName('standalone fraction unit score ink'))return;
   if(!unitInk){
     unitInk=[new T.MeshBasicMaterial({color:'#3b5849',transparent:true,opacity:.60,depthWrite:false}),
       new T.MeshBasicMaterial({color:'#fffef5',transparent:true,opacity:.40,depthWrite:false})];
     owned.push(...unitInk);
   }
   let shape=unitMarks.get(count);
   if(!shape){
     const pos=[],index=[],groups=[];
     // Every dark center is exactly the shared teacher-grid boundary.
     // A fine lighter edge makes it read as ink on one continuous strip.
     for(const [material,dx,width] of [[0,0,.0039],[1,.0028,.0016]]){
       const start=index.length;
       for(let i=1;i<count;i++){
         const x=(i-count/2)*unit+dx,l=pos.length/3;
         pos.push(x-width/2,-.019,0,x+width/2,-.019,0,x+width/2,.019,0,x-width/2,.019,0);
         index.push(l,l+1,l+2,l,l+2,l+3);
       }
       groups.push([start,index.length-start,material]);
     }
     shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));shape.setIndex(index);
     for(const a of groups)shape.addGroup(...a);
     shape.computeBoundingSphere();unitMarks.set(count,shape);owned.push(shape);
   }
   entry.body.geometry.computeBoundingBox();
   const score=new T.Mesh(shape,unitInk);score.name='standalone fraction unit score ink';
   // Seat ink on the real front face, below the original length/ID ink.
   // Opaque body depth still hides every mark from behind the board.
   score.position.z=entry.body.geometry.boundingBox.max.z+.00008;score.renderOrder=-1;
   entry.group.add(score);
 }
 function prepareInk(v){
   if(!v.layout||v.snapshot.board===printBoard)return;printBoard=v.snapshot.board;const by=v.boardCenterY;
   for(const entry of v.pieces){
     const n=entry.body.userData.length,half=n*v.unit*.5,one=n===1,id=entry.group.children.find(o=>o.name==='actual strip id ink '+entry.id);
     prepareUnitInk(entry,v.unit);
     if(!id)continue;const number=entry.ink;
     // One cell has two narrow slots. Longer strips have enough face for a normal-size left ID.
     const reserve=one?.028:n===2?.050:.082,lo=-half+.0035,hi=half-.0035;
     const nLeft=one?lo+reserve+.002:Math.max(lo+reserve+.003,-.044),nRight=one?hi:Math.min(hi,.044);
     mark(number,one?.032:.040,nRight-nLeft,(nLeft+nRight)/2,0);
     const ia=measured(id);if(ia){const ih=one?.023:.031,iw=Math.min(reserve,ih*(ia.right-ia.left)/(ia.bottom-ia.top));mark(id,ih,reserve,lo+iw/2,0);}
   }
   for(const o of v.hardware.children){
     let m=o.name.match(/^whole ruler ([ab]) scale ink (\d+)$/);if(m){const z=v.layout.zones[m[1]];
       // The original mounting has 35mm between the upper neighbouring strip and the ruler.
       // A tiny glued-on font is not a reading. Use that space, leaving a real clear edge.
       mark(o,.034,.095,z.left+Number(m[2])*v.unit,by+z.top+.0032);continue;}
     m=o.name.match(/^actual whole ([ab]) identification$/);if(m){const z=v.layout.zones[m[1]];mark(o,.046,.049,z.left-.050,by+z.headerY);continue;}
     if(o.name==='physical material tray label'){const z=v.layout.zones.bank;mark(o,.026,.116,z.left+.059,by+z.headerY);continue;}
     m=o.name.match(/^actual whole ruler ([ab])$/)||o.name.match(/^whole ruler ([ab]) tick \d+$/);
     if(m){if(!o.userData.classroomBaseY)o.userData.classroomBaseY=o.position.y;o.position.y=o.userData.classroomBaseY-.003;}
   }
   model.root.updateWorldMatrix(true,true);
 }
 function sizing(v,force=false){
   const b=v.snapshot.board,z=v.layout.zones,signature=b.a+':'+b.b+'|'+b.pieces.map(p=>p.id+':'+p.length).join('/');
   const same=signature===boundsKey;boundsKey=signature;
   const loose=v.pieces.filter(x=>x.body.userData.track==='bank');let xLeft=z.a.left;
   let xRight=Math.max(z.a.right,z.b.right,...loose.map(o=>v.layout.pieces[o.id].right));
   // Fit the digit's *outer ink*, not merely its engraved tick. A terminal 12 or 16
   // extends beyond the nominal endpoint. Keep an explicit visual gutter after resize.
   for(const o of v.hardware.children){
     if(!/^actual whole [ab] identification$/.test(o.name)&&!/^whole ruler [ab] scale ink /.test(o.name))continue;
     const a=measured(o);if(!a)continue;const width=o.geometry.parameters.width*o.scale.x;
     xLeft=Math.min(xLeft,o.position.x+(a.left/a.w-.5)*width);
     xRight=Math.max(xRight,o.position.x+(a.right/a.w-.5)*width);
   }
   const gutter=Math.max(.012,(xRight-xLeft)*9/Math.max(50,w-18));xLeft-=gutter;xRight+=gutter;
   const top=v.boardCenterY+z.a.top+.029;
   const bottom=v.boardCenterY+Math.min(z.b.bottom+.007,loose.length?Math.min(...loose.map(o=>v.layout.pieces[o.id].y))-.03:z.bank.firstY-.018);
   // A commit that creates fresh stacked rows must not send them out of shot.
   // Ordinary moves inside the *visible* aperture leave the current view still.
   if(!force&&same&&fitBox){
     if(framing!=='lesson'||!isFront()||drag||touchPair)return;
     const aspect=w/Math.max(1,h),keepH=Math.max(fitBox.hh,fitBox.hw/aspect),keepW=keepH*aspect;
     if(xLeft>=fitBox.x-keepW+.005&&xRight<=fitBox.x+keepW-.005&&top<=fitBox.y+keepH-.005&&bottom>=fitBox.y-keepH+.005)return;
   }
   fitBox={x:(xRight+xLeft)/2,y:(top+bottom)/2,hh:(top-bottom)/2+.014,hw:(xRight-xLeft)/2+.003};
 }
 function reference(){return framing==='full'||!fitBox?V(0,.593,-.133):V(fitBox.x,fitBox.y,-.104);}
 function camera(){
   // Default is exactly normal to both rails so one cell has the same projected length on A and B.
   // Pole crossing uses the current basis rather than clamping to an artificial hemisphere.
   const inside=framing!=='full'&&fitBox,hh=inside?fitBox.hh:.695,hw=inside?fitBox.hw:.815;
   const half=Math.max(hh,hw/(w/h)),distance=half/Math.tan(34*Math.PI/360)/zoom;
   // Front comparison: a 16 mm strip sits above the printed grid. Move the
   // eye back and lengthen this same lens, keeping scale at the board plane.
   // At either horizontal edge, (w/2)*.016/(2*w*.016) is .25 CSS px.
   // Blend inverse distance back to the ordinary lens by 20 degrees.
   const u=framing==='lesson'?clamp(Math.hypot(Math.sin(yaw/2),Math.sin(pitch/2))/Math.sin(Math.PI/18),0,1):1;
   const normal=distance/(distance+2*w*.016),mix=u*u*(3-2*u);
   cam.zoom=1/(normal+(1-normal)*mix);
   const retreat=distance*(cam.zoom-1);
   cam.near=.025+retreat;cam.far=15+retreat;
   // The posts and braces share one rear metal finish. A grazing post side
   // can bleed through the board at MSAA sample edges. Bias only this rear
   // material by half the local depth slope while the lens is lengthened.
   const rear=model.view().posts?.[0]?.material;
   if(rear){rear.polygonOffset=u<1;rear.polygonOffsetFactor=.5;}
   cam.aspect=w/h;cam.quaternion.setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
   const target=reference().add(pan);cam.position.copy(V(0,0,distance+retreat).applyQuaternion(cam.quaternion).add(target));cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
 }
 // Near observation belongs to this selected strip's actual body/ink
 // and the aperture it was framed against, not merely to a UI label.
 function nearDatum(v,id){
   const p=id&&v?.pieces?.find(o=>o.id===id);if(!p||!fitBox)return null;
   const meshes=[p.body,p.ink,p.group.children.find(o=>o.name==='actual strip id ink '+id)];
   if(meshes.some(o=>!o))return null;
   const pose=[fitBox.x,fitBox.y,fitBox.hh,fitBox.hw];
   for(const o of meshes){
     o.updateWorldMatrix(true,false);pose.push(...o.matrixWorld.elements);
   }
   return pose.every(Number.isFinite)?pose:null;
 }
 function snapshot(){
   const r=read();
   if(!r?.board)return false;
   if(!snap||snap.board!==r.board||snap.selection!==r.selected){
     const prior=snap?.selection,oldNear=framing==='near'?nearDatum(model.view(),prior):null;
     if(drag?.plan||touchPair)cancel();
     snap=Object.freeze({kind:'fraction',epoch:0,board:r.board,selection:r.selected});
     if(!model.update(snap))return false;const v=model.view();prepareInk(v);sizing(v);
     const nextNear=framing==='near'?nearDatum(v,r.selected):null;
     if(framing==='near'&&(prior!==r.selected||!oldNear||!nextNear||oldNear.some((x,i)=>Math.abs(x-nextNear[i])>1e-9))){
       framing='lesson';eyeEpoch++;yaw=pitch=0;pan.set(0,0,0);zoom=1;sizing(v,true);setMode(true);size();
     }
   }
   if(compareFitPending||(resizeFitPending&&framing==='lesson'&&!drag&&!touchPair)){
     sizing(model.view(),true);compareFitPending=false;
   }
   resizeFitPending=false;
   return true;
 }
 function receiptSurface(){
   const gl=renderer?.getContext?.(),info=renderer?.info?.render,r=box();
   if(!inLesson()||canvas.hidden||renderer?.domElement!==canvas||renderer.getRenderTarget?.()!==null||
     renderer.getScissorTest?.()!==false||renderer.info?.autoReset!==true||
     !gl||gl.canvas!==canvas||gl.isContextLost?.()||
     ![r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<=1||r.height<=1||
     !Number.isSafeInteger(gl.drawingBufferWidth)||!Number.isSafeInteger(gl.drawingBufferHeight)||
     gl.drawingBufferWidth<=1||gl.drawingBufferHeight<=1||gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height||
     !Number.isSafeInteger(info?.frame)||!Number.isSafeInteger(info?.calls)||!Number.isSafeInteger(info?.triangles))return null;
   return {gl,info,seq:info.frame,calls:info.calls,triangles:info.triangles,
     rect:{left:r.left,top:r.top,width:r.width,height:r.height},buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
 }
 const sameValues=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
 const sameSurface=(a,b)=>a&&b&&a.gl===b.gl&&a.info===b.info&&sameRect(a.rect,b.rect)&&sameValues(a.buffer,b.buffer);
 function suspendPresentation(){
   if(renderer?.getContext?.()?.isContextLost?.()){lost=true;fallback(false);return false;}
   fallback(true);w=h=pr=0;return null;
 }
 function draw(){
   if(!inLesson()){frame=null;return false;}
   if(!size())return suspendPresentation();
   frame=null;
   try{
     if(!snapshot()){fallback(true);return false;}
     if(!drag?.plan&&!touchPair){
       const k=read()?.ghost;
       if(k&&k.valid!==false&&k.id===snap.selection)model.previewPlacement({snapshot:snap,id:k.id},{id:k.id,track:k.track,start:k.start});
       else model.clearPreview();
     }
     camera();
     const offered=snap,eye=eyeEpoch,world=cam.matrixWorld.elements.slice(),projection=cam.projectionMatrix.elements.slice();
     const before=receiptSurface();
     if(!before)return suspendPresentation();
     renderer.render(scene,cam);
     const after=receiptSurface(),current=read();
     if(!sameSurface(before,after)||after.seq!==before.seq+1||after.calls<=0||after.triangles<=0||
       offered!==snap||eye!==eyeEpoch||current?.board!==offered.board||current?.selected!==offered.selection||
       !sameValues(world,cam.matrixWorld.elements)||!sameValues(projection,cam.projectionMatrix.elements))return suspendPresentation();
     // Only an actual new full-canvas submission of this board and camera owns a physical pick.
     const pos=cam.clone();pos.updateMatrixWorld(true);
     frame={camera:pos,scene,rect:after.rect,snap,eyeEpoch,surface:after};
     ready=true;toggle.hidden=false;setMode(true);return true;
   }catch(_){fallback(false);return false;}
 }
 function usable(requireCurrent=true){
   if(!inLesson()||!ready||!frame||frame.eyeEpoch!==eyeEpoch||
     (requireCurrent&&frame.snap?.board!==read()?.board)||read()?.editing||!sameRect(frame.rect,box()))return false;
   const current=receiptSurface();
   if(!sameSurface(frame.surface,current)||current.seq!==frame.surface.seq||current.calls<=0||current.triangles<=0)
     return suspendPresentation();
   return true;
 }
 function sample(e){
   if(!usable()||!finite(e.clientX)||!finite(e.clientY))return null;
   return {...frame,x:e.clientX,y:e.clientY};
 }
 function chord(e,end=false){
   if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return false;
   return (Number.isInteger(e.buttons)&&e.buttons!==(end?0:1))||(Number.isInteger(e.button)&&(end?e.button!==0:e.button>0));
 }
 // A physical strip lease belongs to the actual visible canvas and one
 // contact, not merely to a legal ray through a canvas under another control.
 const actualCanvas=e=>{
   const css=g.getComputedStyle?.(canvas);
   return !canvas.hidden&&g.document.hasFocus?.()!==false&&css?.display!=='none'&&css?.visibility!=='hidden'&&
     css?.visibility!=='collapse'&&css?.opacity!=='0'&&finite(e.clientX)&&finite(e.clientY)&&
     g.document.elementFromPoint?.(e.clientX,e.clientY)===canvas;
 };
 const plainPlacement=e=>!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.isPrimary===true;
 function placementPacket(e,d,up=false){
   if(canvas.hasPointerCapture?.(d.id)!==true||!inLesson()||!sameRect(frame?.rect,box())||!finite(e.timeStamp)||e.timeStamp<d.stamp)return false;
   const valid=(p,last=false)=>p.pointerId===d.id&&p.pointerType===d.kind&&plainPlacement(p)&&actualCanvas(p)&&
     p.buttons===(last?0:1)&&(last?p.button===0:p.button===0||p.button===-1);
   let t=d.stamp;
   try{
     const samples=e.getCoalescedEvents?.()||[];
     if(!Array.isArray(samples)||!valid(e,up))return false;
     for(const [i,p] of samples.entries()){
       const last=up&&i===samples.length-1&&p.timeStamp===e.timeStamp&&p.clientX===e.clientX&&p.clientY===e.clientY&&p.buttons===0;
       if(!valid(p,last)||!finite(p.timeStamp)||p.timeStamp<t||p.timeStamp>e.timeStamp)return false;
       t=p.timeStamp;
     }
     d.stamp=e.timeStamp;return true;
   }catch(_){return false;}
 }
 function focusPlane(x,y,camref,center){
   const r=box(), ray=new T.Raycaster();if(!r.width||!r.height)return null;
   ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},camref);
   return ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(camref.getWorldDirection(V()),center),V());
 }
 function physicalAnchor(x,y){
   const e=frame&&sameRect(frame.rect,box())&&frame.eyeEpoch===eyeEpoch?frame.camera:cam;
   if(!scene||!e)return null;const r=box(),ray=new T.Raycaster(),solids=[];
   if(!(r.width>0&&r.height>0))return null;
   ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},e);
   scene.traverseVisible(o=>{if(o.isMesh&&o.material?.visible&&!o.material.transparent&&o.material.depthWrite!==false)solids.push(o);});
   const h=ray.intersectObjects(solids,false)[0];return h?h.point:focusPlane(x,y,e,reference().add(pan));
 }
 function changeZoomAt(anchor,x,y,desired,basePan){
   eyeEpoch++;zoom=clamp(desired,.67,framing==='near'?7.25:3.2);pan.copy(basePan);camera();
   const b=anchor&&focusPlane(x,y,cam,anchor);
   if(anchor&&b){pan.add(anchor.clone().sub(b));pan.clampLength(0,.90);}
   requestDraw();
 }
 function hitFace(e,f){
   const direct=model.pick(snap,f);if(direct)return {hit:direct,dx:0,dy:0};
   if(e.pointerType!=='touch')return null;
   // A unique visible face just under the finger's perimeter is eligible. Equal neighbours
   // are deliberately not guessed; rays through a solid back panel can never select a strip.
   const found=new Map();
   const ring=[[0,-4],[0,4],[-4,0],[4,0],[-3,-3],[3,-3],[-3,3],[3,3]];
   // Keep fine mouse aiming. Only touch expands vertically on a front-facing, thin
   // real strip; neighbouring faces still veto each other and all candidates need
   // an unobstructed Three ray. Empty screen or the back can never invent a hit.
   const first=model.view().pieces[0]?.body;
   if(first&&2*Math.abs(Math.sin(yaw/2))+2*Math.abs(Math.sin(pitch/2))<.075){
     first.geometry.computeBoundingBox();const b=first.geometry.boundingBox,proj=y=>first.localToWorld(V(0,y,b.max.z)).project(f.camera).y;
     const thick=Math.abs(proj(b.max.y)-proj(b.min.y))*f.rect.height/2,reach=clamp(Math.ceil((24-thick)/2),4,9);
     if(reach>4)for(const sign of [-1,1])ring.push([0,sign*reach],[-2,sign*(reach-1)],[2,sign*(reach-1)]);
   }
   for(const [dx,dy] of ring){
     const hit=model.pick(snap,{...f,x:f.x+dx,y:f.y+dy});
     if(hit&&!found.has(hit.id))found.set(hit.id,{hit,dx,dy});
   }
   return found.size===1?[...found.values()][0]:null;
 }
 function onDown(e){
   if(!inLesson()||e.isPrimary===false&&e.pointerType!=='touch'||chord(e)||!finite(e.clientX)||!finite(e.clientY))return;
   if(pointers.has(e.pointerId))return;
   if(pointers.size===1&&e.pointerType==='touch'&&[...pointers.values()][0].kind==='touch'){
     if(!take(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,kind:'touch'});
     const [a,b]=[...pointers.values()];drag=null;model.clearPreview();touchPair={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom,pan:pan.clone(),anchor:physicalAnchor((a.x+b.x)/2,(a.y+b.y)/2)};requestDraw();e.preventDefault();return;
   }
   if(pointers.size||!usable())return;
   const f=sample(e);if(!f)return;const prevSnap=snap,priorEye=eyeEpoch;
   const touched=hitFace(e,f),hit=touched?.hit;
   // A first drag in the picker can precede the iframe's first click.
   if(hit&&e.isTrusted&&e.target===canvas&&plainPlacement(e)&&e.button===0&&e.buttons===1&&
      g.document.hasFocus?.()===false&&g.frameElement?.ownerDocument?.hasFocus?.()){
     canvas.focus({preventScroll:true});
     if(snap!==prevSnap||!usable())return;
   }
   if(hit&&(!actualCanvas(e)||!plainPlacement(e)||!['mouse','pen','touch'].includes(e.pointerType)||e.button!==0||e.buttons!==1||!finite(e.timeStamp)))return;
   if(hit&&!select(hit.id,false))return;
   if(hit&&!draw())return; // capture the actual *selected* board, not its retiring snapshot
   // A selection that retires a close-up remains selected, but the old
   // screen coordinate must not acquire another grip in the new camera.
   if(hit&&eyeEpoch!==priorEye){canvas.focus?.({preventScroll:true});e.preventDefault();return;}
   const next=sample(e);if(!next)return;const plan=hit?model.beginPlacement(snap,{...next,x:next.x+touched.dx,y:next.y+touched.dy}):null;
   if(hit&&(!plan||plan.id!==hit.id))return;
   if(!take(e.pointerId)||plan&&canvas.hasPointerCapture?.(e.pointerId)!==true)return;
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,kind:e.pointerType});
   drag={id:e.pointerId,plan,kind:e.pointerType,stamp:e.timeStamp,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,dx:touched?.dx||0,dy:touched?.dy||0,view:plan?snap:prevSnap};
   canvas.focus?.({preventScroll:true});canvasTouched=true;e.preventDefault();
 }
 function onMove(e){
   const pt=pointers.get(e.pointerId);if(!pt)return;
   if(drag?.plan?!placementPacket(e,drag):chord(e)||e.getCoalescedEvents?.().some(x=>chord(x))||!sameRect(frame?.rect,box())||!inLesson()){cancel();repaint();return;}
   pt.x=e.clientX;pt.y=e.clientY;
   if(touchPair){const [a,b]=[...pointers.values()];if(a&&b)changeZoomAt(touchPair.anchor,(a.x+b.x)/2,(a.y+b.y)/2,touchPair.zoom*Math.hypot(a.x-b.x,a.y-b.y)/touchPair.distance,touchPair.pan);e.preventDefault();return;}
   if(!drag||drag.id!==e.pointerId)return;
   const d=drag;if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)return;
   d.moved=true;
   if(d.plan){const f=sample(e),target=f&&model.samplePlacement(d.plan,{...f,x:f.x+d.dx,y:f.y+d.dy});
    if(target)model.previewPlacement(d.plan,target);else model.clearPreview();
   }else{eyeEpoch++;yaw=(yaw-(e.clientX-d.x)*.009)%(Math.PI*2);pitch=(pitch-(e.clientY-d.y)*.009)%(Math.PI*2);}
   d.x=e.clientX;d.y=e.clientY;requestDraw();e.preventDefault();
 }
 function end(e,finish){
   if(!pointers.has(e.pointerId))return;
   const d=drag;let target=null,clicked=false;
   if(finish&&!touchPair&&d?.id===e.pointerId&&d.plan&&placementPacket(e,d,true)){
     const f=sample(e),moved=d.moved||Math.hypot(e.clientX-d.startX,e.clientY-d.startY)>=5;
     if(f&&moved)target=model.samplePlacement(d.plan,{...f,x:f.x+d.dx,y:f.y+d.dy});else clicked=!!f&&!moved;
   }
   cancel();
   if(target)commit(d.plan.id,target.track,target.start);
   else if(d?.plan&&!clicked&&finish)notify('没有放在可用格线上，色条留在原位。');
   else if(d?.plan&&clicked)notify('已选中 '+d.plan.id.toUpperCase()+' 号色条。');
   repaint();requestDraw();e.preventDefault?.();
 }
 function goView(next){
   cancel();eyeEpoch++;framing=next;yaw=pitch=0;zoom=1;pan.set(0,0,0);
   if(next==='lesson'&&snap)sizing(model.view(),true);setMode(true);requestDraw();
 }
 function returnNormal(){goView('lesson');}
 function magnifyStrip(){
   const id=read()?.selected,entry=id&&model?.view()?.pieces?.find(p=>p.id===id);
   if(!entry||!isFront()){returnNormal();return;}
   cancel();eyeEpoch++;framing='near';setMode(true);size();
   const range=new T.Box3(),measures=[];
   for(const o of [entry.ink,entry.group.children.find(o=>o.name==='actual strip id ink '+entry.id)]){
     const a=measured(o);if(!a)continue;const span=new T.Box3(),g=o.geometry.parameters;
     for(const x of [a.left,a.right])for(const y of [a.top,a.bottom])
       span.expandByPoint(o.localToWorld(V((x/a.w-.5)*g.width,(.5-y/a.h)*g.height)));
     range.union(span);measures.push(span.getSize(V()));
   }
   const focal=measures.length===2?range.getCenter(V()):entry.body.getWorldPosition(V());
   pan.copy(focal).sub(reference()).clampLength(0,.90);zoom=2.05;
   if(measures.length===2){
     // Read the real number *and* its real serial without cropping either on long strips.
     // A tiny one-cell piece may need substantially more magnification than a broad one.
     const whole=range.getSize(V()),scale=h/(2*Math.max(fitBox.hh,fitBox.hw*h/w)),
       minimum=Math.max(2.05,25/(scale*measures[0].y),18/(scale*measures[1].y)),
       fits=Math.min((w-16)/(scale*whole.x),(h-16)/(scale*whole.y));
     zoom=clamp(Math.min(minimum,fits),1.05,7.25);
   }
   requestDraw();
 }
 let allocated=false;
 try{
   renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});allocated=true;
   scene=new T.Scene();scene.background=new T.Color('#eef3eb');cam=new T.PerspectiveCamera(34,1,.025,15);
   const hemi=new T.HemisphereLight(0xfff8e5,0xaac6c0,1.8),key=new T.DirectionalLight(0xffffff,1.75),rim=new T.DirectionalLight(0xcadbd7,.60);
   key.position.set(-1.7,3.3,2.6);key.target.position.set(0,.56,-.12);
   rim.position.set(2,1,-2);scene.add(hemi,key,key.target,rim);
   if(renderer.shadowMap&&key.shadow){
     renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
     key.castShadow=true;key.shadow.mapSize.set((g.innerWidth||600)<650?512:1024,(g.innerWidth||600)<650?512:1024);
     Object.assign(key.shadow.camera,{left:-1.06,right:1.06,bottom:-1.15,top:1.15,near:.5,far:7});
     key.shadow.normalBias=.0006;key.shadow.bias=-.00006;key.shadow.camera.updateProjectionMatrix();
   }
   const table=new T.Group();table.name='portable magnetic teaching board base';scene.add(table);
   // Compact maple plinth supports the *original* two feet. A milled, rounded edge,
   // not fake geometry or extra plot furniture; part of the underside stays visible when turned.
   const bevel=.002,halfX=.745-bevel,halfZ=.21-bevel,r=.017,outline=new T.Shape();
   outline.moveTo(-halfX+r,-halfZ);outline.lineTo(halfX-r,-halfZ);outline.quadraticCurveTo(halfX,-halfZ,halfX,-halfZ+r);
   outline.lineTo(halfX,halfZ-r);outline.quadraticCurveTo(halfX,halfZ,halfX-r,halfZ);
   outline.lineTo(-halfX+r,halfZ);outline.quadraticCurveTo(-halfX,halfZ,-halfX,halfZ-r);
   outline.lineTo(-halfX,-halfZ+r);outline.quadraticCurveTo(-halfX,-halfZ,-halfX+r,-halfZ);
   const topGeo=new T.ExtrudeGeometry(outline,{depth:.032-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:6,steps:1});
   topGeo.rotateX(-Math.PI/2);
   const tile=g.document.createElement('canvas');tile.width=256;tile.height=128;const ink=tile.getContext?.('2d');
   let woodMap=null;
   if(ink){
     ink.fillStyle='#d0ae85';ink.fillRect(0,0,256,128);let seed=0x721f44;
     const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
     for(let i=0;i<76;i++){const y=next()*128,k=next()*2*Math.PI;
       ink.strokeStyle=i%4?'rgba(115,76,43,.095)':'rgba(255,244,214,.27)';ink.lineWidth=.35+next()*.72;ink.beginPath();
       for(let x=0;x<=256;x+=4){let v=y+Math.sin(x/50+k)*1.4+Math.sin(x/26+k*.7)*.65;if(!x)ink.moveTo(x,v);else ink.lineTo(x,v);}
       ink.stroke();
     }
     woodMap=new T.CanvasTexture(tile);woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;owned.push(woodMap);
   }
   const wood=new T.MeshStandardMaterial({color:woodMap?0xffffff:0xc4a079,map:woodMap,roughness:.77,metalness:0});
   const top=new T.Mesh(topGeo,wood);top.name='matte wood stage top';top.position.set(0,-.032+bevel,-.119);top.receiveShadow=top.castShadow=true;table.add(top);owned.push(topGeo,wood);
   model=donor.build(T,table,{core,paintSlotFor:id=>g.FractionBoard?.paintSlot?.(svg,id)});if(!model)throw Error('missing magnetic board');model.setVisible(true);
   const bootRect=area.getBoundingClientRect();
   if(g.document.hidden||!(bootRect?.width>1&&bootRect?.height>1)){
     // Opening in a background tab is not a GPU failure. Leave the working 2D lesson
     // intact until a real visible slot exists rather than committing a hidden board.
     deferredStart=true;setMode(false);toggle.hidden=true;
   }else{
     canvas.hidden=false;setMode(true);
     if(draw()===false){fallback(false);if(!lost)throw Error('3D preview could not be drawn');}
   }
 }catch(_){enabled=false;fallback(false);model?.destroy();for(const o of owned)o.dispose();if(allocated)renderer.dispose();return null;}
 listen(canvas,'pointerdown',onDown);listen(canvas,'pointermove',onMove);listen(canvas,'pointerup',e=>end(e,true));
 listen(canvas,'pointercancel',e=>end(e,false));listen(canvas,'lostpointercapture',e=>end(e,false));
 listen(canvas,'dblclick',e=>{if(!inLesson())return;
   if(zoom>1.25){returnNormal();}else{
    const prior=pan.clone(),anchor=physicalAnchor(e.clientX,e.clientY);
    changeZoomAt(anchor,e.clientX,e.clientY,2.15,prior);
   }e.preventDefault();
 });
 listen(canvas,'wheel',e=>{if(!inLesson()||!canvasTouched&&!e.ctrlKey||drag||touchPair)return;
  const prior=pan.clone(),anchor=physicalAnchor(e.clientX,e.clientY);changeZoomAt(anchor,e.clientX,e.clientY,zoom*Math.exp(-clamp(e.deltaY,-600,600)*.0017),prior);e.preventDefault();},{passive:false});
 listen(canvas,'keydown',e=>{
   if(!inLesson()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!e.key)return;
   if(e.key==='Escape'&&(drag||touchPair)){cancel();repaint();e.preventDefault();return;}
   if(drag||touchPair)return;
   if(e.key==='0'){returnNormal();e.preventDefault();return;}
   if(e.key==='+'||e.key==='='||e.key==='-'){eyeEpoch++;zoom=clamp(zoom*(e.key==='-'?1/1.24:1.24),.67,framing==='near'?7.25:3.2);requestDraw();e.preventDefault();return;}
   if(e.key==='['||e.key===']'){if(cycle(e.key==='['?-1:1))e.preventDefault();return;}
   if(onKey(e.key))e.preventDefault();
 });
 listen(home,'click',()=>{if(!inLesson()||canvas.hidden)return;if(framing==='near'||!isFront())goView('full');else if(framing==='full')returnNormal();
   else if(read()?.selected)magnifyStrip();else goView('full');if(show)canvas.focus?.({preventScroll:true});});
 listen(toggle,'click',()=>{if(lost)return;if(show){fallback(true);opts.picker?.focus?.({preventScroll:true});return;}
  canvas.hidden=false;show=true;setMode(true);if(draw())canvas.focus?.({preventScroll:true});});
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;fallback(false);notify('模型暂不可见，已回到同一块平面板，摆放未改变。');});
 listen(canvas,'webglcontextrestored',()=>{lost=false;toggle.hidden=false;toggle.textContent='用实体板';});
 listen(g,'blur',()=>{if(cancel())repaint();if(inLesson())requestDraw();});
 listen(g,'pointerdown',e=>{if(drag?.plan&&e.pointerId!==drag.id&&e.target!==canvas)cancel();},true);
 // pagehide can precede a visibility change. Keep picking and painting
 // suspended until pageshow, even if a resize or blur requests a draw.
 listen(g,'pagehide',()=>{
   pageAway=true;
   if(paintJob){g.cancelAnimationFrame(paintJob);paintJob=0;}
   cancel();
 },true);
 listen(g,'pageshow',()=>{
   if(!pageAway)return;
   pageAway=false;frame=null;resumeSlot();requestDraw();
 });
 function resumeSlot(){
   if(!deferredStart||!enabled||lost||pageAway||g.document.hidden)return false;
   const r=area.getBoundingClientRect();if(!(r.width>1&&r.height>1))return false;
   deferredStart=false;show=true;canvas.hidden=false;setMode(true);requestDraw();return true;
 }
 listen(g.document,'visibilitychange',()=>{if(g.document.hidden){cancel();}else{resumeSlot();requestDraw();}});
 const remap=()=>{if((drag||touchPair)&&!sameRect(frame?.rect,box()))cancel();resumeSlot();requestDraw();};
 listen(g,'resize',remap);listen(g,'scroll',remap,{passive:true});listen(g.document,'scroll',remap,{capture:true,passive:true});
 const ro=typeof g.ResizeObserver==='function'?new g.ResizeObserver(remap):null;ro?.observe(area);
 return {update(){if(show)requestDraw();},compare(){if(show&&ready&&framing==='lesson'&&isFront()&&snap&&!drag&&!touchPair){compareFitPending=true;eyeEpoch++;requestDraw();}},cancel,owns(){return !!drag?.plan;},active(){return show&&ready&&!lost;},
  focus(){canvas.focus?.({preventScroll:true});},dispose(){enabled=false;fallback(false);ro?.disconnect();for(const [n,k,f,o] of links)n?.removeEventListener?.(k,f,o);model.destroy();for(const o of owned)o.dispose();renderer.dispose();}};
}
g.FractionSpatial=Object.freeze({mount});
})(globalThis);
