/* The fourth native teaching station in the existing biology pavilion.
 * Original CellCore and renderer-independent CellStage only. The original
 * precise section is a scoped submission of the same geometry in this room. */
(function(g,make){'use strict';const a=make();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCellHall=a;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...a)=>a.every(Number.isFinite),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),equal=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]),shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;},basePose=()=>({azimuth:326,elevation:28});
function install({T,scene,hall,micro,flower,leaf,core,donor,orbit,renderer,root,canvas,controlsHost,motion,radius,bounds,scope,requestRoute,returnFocus}={}){
 if(!T?.OrthographicCamera||!scene?.isScene||!hall?.isGroup||!micro||!flower||!leaf?.station||!leaf.extendHull||!core?.initial||!donor?.buildApparatus||!orbit?.turn||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function')return null;
 const d=controlsHost?.ownerDocument,main=root?.parentElement,old=leaf.station.door,V=(...x)=>new T.Vector3(...x),peers=[micro,flower,leaf.station];
 if(!d||!main||renderer.domElement!==canvas||!peers.every(r=>r.door===old&&leaf.mounted(r)))return null;
 const X=.94,Z=1.82,scale=.04,TOP=.84,sole=-6.436,bay=.64,length=1.06,
  p0=old.toWorld(X-bay/2,Z-length/2),p1=old.toWorld(X+bay/2,Z+length/2),
  box=F({minX:Math.min(p0.x,p1.x),maxX:Math.max(p0.x,p1.x),minZ:Math.min(p0.z,p1.z),maxZ:Math.max(p0.z,p1.z)}),
  view=F(old.toWorld(0,2.01)),via=F(old.toWorld(.02,.36));
 if(old.rects.some(r=>box.minX<r.maxX&&box.maxX>r.minX&&box.minZ<r.maxZ&&box.maxZ>r.minZ)||old.classify(view)!=='inside')return null;
 let door=old,hull=null,nextHull=null,model,panel,entry;
 const mount=new T.Group();mount.name='cell | open four-corner display support';mount.position.set(X,0,Z);hall.add(mount);
 const rig=new T.Group();rig.name='cell | original uniformly scaled specimen datum';rig.position.y=TOP-sole*scale;rig.rotation.y=-Math.PI/2;rig.scale.setScalar(scale);mount.add(rig);
 const resources=new Set(),mat=(color,roughness,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});resources.add(m);return m;},steel=mat(0x355d51,.52,.3),oak=mat(0xc0a17f,.72),pad=mat(0x42554c,.95);
 function block(name,x,y,z,w,h,l,m){const g=new T.BoxGeometry(w,h,l);resources.add(g);const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);mount.add(o);return o;}
 // Four independent posts actually carry the original four heel caps. The
 // lower optical bay stays open; the original specimen frame is not replaced.
 for(const x of [-11.70,11.70])for(const z of [-5.84,5.84]){
  const p=V(x*scale,0,z*scale).applyAxisAngle(V(0,1,0),-Math.PI/2);
  block('cell | solid floor bearing',p.x,.018,p.z,.087,.036,.087,pad);
  // The existing bearing is .048 m thick and its top is TOP. Seat the
  // steel end against its underside; keep the original .036 m floor datum.
  const uprightBottom=.036,uprightTop=TOP-.048;
  block('cell | steel upright',p.x,(uprightBottom+uprightTop)*.5,p.z,.046,uprightTop-uprightBottom,.046,steel);
  block('cell | actual heel-cap bearing',p.x,TOP-.024,p.z,.065,.048,.065,oak);
 }
 // Rear side bracing outside the clear vertical specimen bay.
 block('cell | rear lateral brace',.264,.24,0,.036,.034,.90,steel);
 const reject=()=>{hull?.release();entry?.remove();panel?.remove();model?.destroy();mount.removeFromParent();for(const x of resources)x.dispose?.();return null;};
 try{
 model=donor.buildApparatus(T,{parent:rig,document:d,orbit,maxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1});
 if(!model)return reject();
 let state=core.initial(),pose=basePose(),zoom=1,chosen=null,pointed=false,observedPart=null,assessment=null,active=false,near=false,sectionMode=false,image=false,parked=false,disposed=false,
  pending=null,receipt=null,held=null,pinch=null,lease=null,notice='',blankFitPending=false;
 // Assessment is a teacher's explicit check of one unchanged assembly,
 // not a new view receipt or a saved scientific observation. The Core's
 // immutable per-sample placement arrays distinguish every real edit.
 const checkedSamples=new Map();
 const anchor=new T.Object3D();anchor.name='cell | apparatus teaching anchor';anchor.position.set(0,.511,0);rig.add(anchor);
 const aim=()=>anchor.getWorldPosition(V()),snapshot=()=>F({state,chosen,pointed,assessment,running:false});let sessionState=snapshot();
 const node=(tag,id,txt)=>{const n=d.createElement(tag);if(id)n.id=id;if(txt!=null)n.textContent=txt;return n;};
 const button=(id,txt,fn)=>{const b=node('button',id,txt);b.type='button';b.addEventListener('click',fn);return b;};
 const text=(n,v)=>{if(n.textContent!==v)n.textContent=v;},attr=(n,k,v)=>{v=String(v);if(n.getAttribute(k)!==v)n.setAttribute(k,v);};
 panel=node('section','cell-hall-controls');panel.hidden=true;attr(panel,'aria-label','动植物细胞构建台');
 const head=node('div');head.className='cell-hall-head';const nearButton=button('cell-hall-near','近看',()=>setNear(!near));head.append(node('strong',null,'动植物细胞'),nearButton);
 const reading=node('output','cell-hall-reading','等待画面');reading.setAttribute('role','status');
 const work=node('div','cell-hall-work');work.hidden=true;
 const samples=node('div');samples.className='cell-hall-samples';const sampleButtons={};
 for(const [k,label] of [['onion','洋葱'],['leaf','叶肉'],['cheek','口腔']]){const b=button('cell-hall-'+k,label,()=>command('sample',k));sampleButtons[k]=b;samples.append(b);}
 const parts=node('div');parts.className='cell-hall-parts';const partButtons={};
 for(const k of Object.keys(core.parts)){const b=button('cell-hall-part-'+k,core.parts[k].name,()=>command('part',k));partButtons[k]=b;parts.append(b);}
 const option=node('div');option.className='cell-hall-options';const sliceLabel=node('label',null,'剖深'),slice=node('input','cell-hall-slice'),sliceOut=node('output','cell-hall-slice-value','—');
 slice.type='range';slice.min='0';slice.max='100';slice.step='1';sliceLabel.append(slice,sliceOut);slice.addEventListener('input',()=>command('slice',slice.value));
 const labels=button('cell-hall-labels','标注',()=>command('labels'));option.append(sliceLabel,labels);
 const ops=node('div');ops.className='cell-hall-ops';const example=button('cell-hall-example','装入示例',()=>command('example')),check=button('cell-hall-check','检查',()=>command('check')),clear=button('cell-hall-clear','清空本份',()=>command('clear'));ops.append(example,check,clear);
 const views=node('div');views.className='cell-hall-views';const fixed=[['front','正视'],['top','俯看'],['bottom','底视']].map(([k,v])=>button('cell-hall-'+k,v,()=>viewTo(k)));const less=button('cell-hall-zoom-out','−',()=>zoomBy(1/1.12)),more=button('cell-hall-zoom-in','+',()=>zoomBy(1.12));views.append(...fixed,less,more);
 const sectionButton=button('cell-hall-section','精确正剖',()=>setSection(!sectionMode));views.append(sectionButton);
 const sectionLink=node('a','cell-hall-section-link','精确正看剖面 · 独立页');sectionLink.href='../biology/cell-model.html';sectionLink.target='_blank';sectionLink.rel='noopener';attr(sectionLink,'title','独立页另开，不继承馆内拼装或视角');
 work.append(samples,parts,option,ops,views,sectionLink);
 const nav=node('div');nav.className='cell-hall-neighbors';const goButtons=peers.map((r,i)=>button('cell-hall-go-'+['micro','flower','leaf'][i],['显微镜','十字花','叶光台'][i],()=>go(r)));nav.append(...goButtons);
 panel.append(head,reading,work,nav);controlsHost.append(panel);
 entry=button('biology-cell-entry','前往细胞台',()=>go(station));entry.hidden=true;main.append(entry);
 const controls={element:panel,setVisible(v){active=v===true;panel.hidden=!active;if(!active)suspend();else data(false);},update(){}};
 const station={stationId:'biology-cell-model',name:'生物馆',labName:'动植物细胞构建',door,view,anchor,stage:{root:rig,getWorldAnchor:aim,update:()=>true},stationObject:mount,session:{getState:()=>sessionState},controls,
  transactionalTransfer:true,otherStation:micro,transfer:via,approach:[],benchReach:p=>dist(p,view)<.36,returnAimOnEarlyAbort:true,resumeMountedControls:true,
  get pitch(){const a=aim();return Math.atan2(a.y-1.65,dist(view,a));},cancelBenchAction:()=>suspend()};
 hull=leaf.extendHull(box,station);if(!hull)return reject();door=hull.door;station.door=door;
 if(!model.prepare({state,camera:basePose(),selected:null},400,300))return reject();
 hideLabels();
 function mounted(r){if(!r||r.door!==door||disposed)return false;if(r!==station)return peers.includes(r)&&leaf.mounted(r);
  return mount.parent===hall&&rig.parent===mount&&anchor.parent===rig&&[mount,rig,anchor].every(o=>scene.getObjectById(o.id)===o&&shown(o));}
 // The fourth owner's private door must move with the real fifth lease.
 function extendHull(rect,extra){
  if(disposed||nextHull||typeof hull?.extend!=='function'||!extra?.anchor||extra.door!==door||!peers.every(mounted)||!mounted(station))return null;
  const prior=door,lease=hull.extend(rect,extra);if(!lease)return null;
  door=lease.door;nextHull=lease;
  return F({door,release(){
   if(nextHull!==lease||!lease.release())return false;
   door=prior;nextHull=null;return true;
  }});
 }
 const connected=(a,b)=>!!a&&!!b&&(a===station&&[...peers,station].includes(b)||b===station&&peers.includes(a));
 const healthy=(a,b)=>connected(a,b)&&mounted(a)&&mounted(b)&&door.rects.includes(box);
 function free(p,margin=radius+.012){return finite(p?.x,p?.z)&&door.classify(p)==='inside'&&!door.rects.some(b=>p.x>b.minX-margin+1e-9&&p.x<b.maxX+margin-1e-9&&p.z>b.minZ-margin+1e-9&&p.z<b.maxZ+margin-1e-9);}
 function line(a,b){if(!free(a)||!free(b))return false;let p=a,n=Math.max(1,Math.ceil(dist(a,b)/.05));for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};p=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},door.rects,bounds,radius+.012);if(dist(p,q)>2e-6||!free(p))return false;}return true;}
 function plan(a,b,at){if(!healthy(a,b)||!free(at))return null;return line(at,b.view)?[b.view]:line(at,via)&&line(via,b.view)?[via,b.view]:null;}
 function nearPeer(from,p){if(!free(p,radius)||!([station,...peers].includes(from))||dist(p,from.view)<(from===station?.36:.46))return null;
  return [station,...peers].filter(x=>x!==from&&healthy(from,x)&&dist(p,x.view)<.34).sort((a,b)=>dist(p,a.view)-dist(p,b.view))[0]??null;}
 function go(target){const s=scope();if(!s.inRoom||s.busy||s.hidden||s.traveling||held||s.inspection||leaf.holding||leaf.near||leaf.image||!healthy(s.room,target)||!plan(s.room,target,s.position))return false;suspend();returnFocus();return requestRoute(target)===true;}
 function updateNav(){const s=scope(),same=s.room===station,ok=s.inRoom&&!s.busy&&!s.hidden&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&!leaf.near&&!leaf.holding&&!leaf.image;
  const show=ok&&(peers.includes(s.room)||same&&!s.atBench)&&healthy(s.room,station);
  if(!show&&d.activeElement===entry)returnFocus();entry.hidden=!show;entry.disabled=!show;text(entry,same?'回到细胞台':'前往细胞台');
  for(let i=0;i<peers.length;i++)goButtons[i].disabled=!same||!ok||!healthy(station,peers[i]);
 }
 function base(){const s=scope();return !disposed&&!parked&&active&&!panel.hidden&&mounted(station)&&s.room===station&&s.atBench&&s.inRoom&&!s.busy&&!s.hidden&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&s.renderer===renderer&&s.scene===scene&&s.focused!==false&&free(s.position,radius);}
 const rect=e=>{const r=e?.getBoundingClientRect?.();return r&&finite(r.left,r.top,r.width,r.height)&&r.width>0&&r.height>0?{left:r.left,top:r.top,width:r.width,height:r.height,right:r.left+r.width,bottom:r.top+r.height}:null;},rk=r=>[r.left,r.top,r.width,r.height].join('|');
 function surface(){if(!base()||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
  const r=rect(root),c=rect(canvas),p=rect(panel),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight,v=d.defaultView?.visualViewport;
  if(!r||!c||!p||rk(r)!==rk(c)||r.width<30||r.height<30||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(frame)||!finite(w,h)||w<=0||h<=0||v&&(v.scale!==1||v.offsetLeft||v.offsetTop))return null;
  return {r,p,gl,frame,w,h,key:[rk(r),rk(p),w,h].join('|')};}
 const camPose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements],modelPose=()=>rig.matrixWorld.elements.slice();
 function area(s){const bar=rect(main.querySelector('.topbar')),r=s.r,p=s.p;let l=9,t=9,b=r.height-9,right=r.width-9;if(bar&&bar.bottom>r.top)t=Math.max(t,Math.ceil(bar.bottom-r.top+6));const pl=p.left-r.left,pt=p.top-r.top;if(r.width>650&&pl>r.width*.45)right=Math.min(right,Math.floor(pl-7));else b=Math.min(b,Math.floor(pt-7));return right-l>=90&&b-t>=84?{l,t,right,b,w:right-l,h:b-t}:null;}
 function nearCamera(p,s,a){
  const c=p.camera.clone(),f=c.getWorldDirection(V());let closest=Infinity;
  rig.traverseVisible(o=>{const g=o.isMesh&&o.geometry;if(!g?.attributes?.position?.count)return;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;if(b.isEmpty())return;
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])closest=Math.min(closest,o.localToWorld(V(x,y,z)).sub(c.position).dot(f));});
  if(!Number.isFinite(closest))return null;c.position.addScaledVector(f,Math.max(0,closest-.075));
  if(c.position.y<=.05)return null;
  const ux=(c.right-c.left)/a.w,uy=(c.top-c.bottom)/a.h;
  c.left-=a.l*ux;c.right=c.left+s.r.width*ux;c.top+=a.t*uy;c.bottom=c.top-s.r.height*uy;c.near=.005;c.far=4;c.updateMatrixWorld(true);c.updateProjectionMatrix();return c;
 }
 const proofs=new Map();
 function bindProofs(){rig.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position?.count||proofs.has(o))return;const orig=o.onAfterRender;proofs.set(o,orig);o.onAfterRender=function(display,world,eye,...x){orig?.call(this,display,world,eye,...x);if(pending&&display===renderer&&world===scene&&eye===pending.cam&&pending.state===state)pending.submitted.add(o);};});}
 function labelLayers(show){
  // These billboards are the specimen's near-view annotation, not physical
  // room obstacles. Keep them completely out of unrelated walk raycasts
  // while hidden; restore the original layer 0 only for actual near captions.
  rig.traverse(o=>{if(o.isGroup&&(/^label-/.test(o.name)||/^hypothesis-placard/.test(o.name))){
   if(!show)o.visible=false;
   o.traverse(n=>{if(n.isSprite||n.isLine){if(show&&shown(n))n.layers.enable(0);else n.layers.disable(0);}});
  }});
 }
 function hideLabels(){labelLayers(false);}
 function updateState(){sessionState=snapshot();receipt=pending=null;lease=null;}
 function valid(){const s=surface(),p=receipt;return !!(s&&p&&p.state===state&&p.pointed===pointed&&p.observedPart===observedPart&&p.chosen===chosen&&p.near===near&&p.sectionMode===sectionMode&&p.surface.gl===s.gl&&p.surface.key===s.key&&p.surface.frame===s.frame&&p.p===model.prepared&&equal(p.pose,camPose(p.cam))&&equal(p.matrix,modelPose()));}
 function onCanvas(x,y,s){return finite(x,y)&&x>=s.r.left&&x<s.r.right&&y>=s.r.top&&y<s.r.bottom&&[canvas,root].includes(d.elementFromPoint?.(x,y));}
 function meshCenterOnCanvas(o,cam,s){if(!shown(o)||!o.geometry?.attributes?.position?.count)return false;const geo=o.geometry;if(!geo.boundingBox)geo.computeBoundingBox();if(geo.boundingBox.isEmpty())return false;const q=o.localToWorld(geo.boundingBox.getCenter(V())).project(cam);const x=s.r.left+(q.x+1)*s.r.width*.5,y=s.r.top+(1-q.y)*s.r.height*.5;return Math.abs(q.z)<1&&onCanvas(x,y,s);}
 function actualMeshFrame(p,s){for(const o of p.submitted){if(p.p.sectionCaps?.length&&!p.p.sectionCaps.includes(o))continue;if(meshCenterOnCanvas(o,p.cam,s))return true;}return false;}
 // A fit preflight is NOT a receipt. It only checks whether the empty
 // assembly's genuine original model has a possible on-canvas centre;
 // the existing actual submitted-mesh gate still authorizes every action.
 function canFrameBlank(cam,s){const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));let found=false;
  rig.traverseVisible(o=>{if(found||!o.isMesh||!o.layers.test(cam.layers)||o.material?.visible===false||!o.geometry?.attributes?.position?.count)return;
   if((o.frustumCulled===false||f.intersectsObject(o))&&meshCenterOnCanvas(o,cam,s))found=true;});return found;}

 function resetReceipt(){receipt=pending=null;lease=null;}
 function retire(){const g=held,h=pinch?.other;held=pinch=null;for(const k of [g,h])if(k)try{if(root.hasPointerCapture?.(k.id))root.releasePointerCapture(k.id);}catch(_){}resetReceipt();}
 function cancelPinch(){if(pinch){retire();data(false);}}
 function pinchVisible(){if(d.hidden)cancelPinch();}
 function capture(id){try{return root.hasPointerCapture?.(id)===true;}catch(_){return false;}}
 function suspend(){const was=near;retire();observedPart=null;near=false;sectionMode=false;blankFitPending=false;root.classList.remove('cell-hall-near');if(was&&!disposed)model.prepare({state,camera:basePose(),selected:pointed?'nucleus':chosen},400,300);data(false);hideLabels();}
 function park(){parked=true;suspend();}function resume(){parked=false;resetReceipt();data(false);}function adjustLayout(){retire();data(false);}
 function activate(){if(!mounted(station))return false;parked=false;controls.setVisible(true);return true;}
 // A successfully installed nucleus may be wholly outside a teacher's
 // chosen close view. Report only a proven complete crop (including the
 // real controls), never move the user's free camera or infer absence.
 let nucleusWindow=null;
 function nucleusOutside(p){
  const sample=rig.getObjectByName('sample-'+state.sample),c=p?.cam,s=p?.surface;
  if(!sample||!c||!s||!state.placed.includes('nucleus'))return false;
  const bounds=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity],r=s.r,
    key=[s.key,...p.pose,...p.matrix].join('|'),nodes=['front-nucleus','front-nucleolus'].map(name=>sample.getObjectByName(name));
  if(nucleusWindow?.state===state&&nucleusWindow.key===key&&nodes.every((n,i)=>n?.geometry===nucleusWindow.geometry[i]))return nucleusWindow.out;
  for(const node of nodes){
   const g=node?.geometry;
   if(!node||!shown(node)||!g?.attributes?.position?.count)return false;
   // The two real vertex sets form a conservative rectangular projection
   // of the native solid. Cache only this unchanged state/camera/surface.
   const pos=g.attributes.position,v=V();for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld).project(c);const px=r.left+(v.x+1)*r.width*.5,py=r.top+(1-v.y)*r.height*.5;
    if(!finite(px,py,v.z))return false;
    bounds[0]=Math.min(bounds[0],px);bounds[1]=Math.max(bounds[1],px);
    bounds[2]=Math.min(bounds[2],py);bounds[3]=Math.max(bounds[3],py);
    bounds[4]=Math.min(bounds[4],v.z);bounds[5]=Math.max(bounds[5],v.z);
   }
  }
  const l=Math.max(bounds[0],r.left),right=Math.min(bounds[1],r.right),
    t=Math.max(bounds[2],r.top),b=Math.min(bounds[3],r.bottom);
  const out=l>right||t>b||bounds[4]>1||bounds[5]<-1||[rect(main.querySelector('.topbar')),s.p].some(o=>o&&l>=o.left&&right<=o.right&&t>=o.top&&b<=o.bottom);
  nucleusWindow={state,key,geometry:nodes.map(n=>n.geometry),out};return out;
 }
 function data(received,editable=false){const ready=received&&near;work.hidden=!near;nearButton.disabled=!near&&!valid();text(nearButton,near?'返回漫游':'近看');attr(nearButton,'aria-pressed',near);
  for(const [k,b] of Object.entries(sampleButtons)){b.disabled=!ready;attr(b,'aria-pressed',state.sample===k);}
  for(const [k,b] of Object.entries(partButtons)){b.disabled=!ready||state.sample==='cheek'&&!core.specimens.cheek.required.includes(k);attr(b,'aria-pressed',state.placed.includes(k));}
  for(const e of [labels,example,check,clear])e.disabled=!ready;slice.disabled=!(ready||editable);
  example.disabled=!ready||state.placed.length>0;clear.disabled=!ready||state.placed.length===0;
  if(slice.value!==String(state.slice))slice.value=String(state.slice);attr(labels,'aria-pressed',state.labels);attr(slice,'aria-valuetext',ready?String(Number((100*receipt.p.referenceCutDepth).toFixed(1)))+'%':'等待画面');
  text(sliceOut,ready?String(Number((100*receipt.p.referenceCutDepth).toFixed(1)))+'%':'—');
  for(const b of fixed)b.disabled=!near;less.disabled=sectionMode||zoom<=.78;more.disabled=sectionMode||zoom>=2.35;
  sectionButton.disabled=!sectionMode&&(!ready||!state.slice);attr(sectionButton,'aria-pressed',sectionMode);text(sectionButton,sectionMode?'返回立体':'精确正剖');
  attr(panel,'data-cell-ready',ready);attr(panel,'data-cell-sample',state.sample);
  if(!ready){text(reading,notice||(!near?'选择近看，拼装当前样本':'等待同一画面'));return;}
  let msg=core.specimens[state.sample].name+' · '+state.placed.length+' 件';
  if(sectionMode)msg+=' · 正看剖面';
  if(pointed)msg='已指认暴露的细胞核';
  else if(observedPart&&partVisible(receipt,observedPart))msg='已指认暴露的'+core.parts[observedPart.id].name;
  else {
    if(assessment)msg=assessment.complete?'模型符合本例':(assessment.missing.length?'缺少 '+assessment.missing.map(k=>core.parts[k].name).join('、'):'')+(assessment.unexpected.length?'；多放 '+assessment.unexpected.map(k=>core.parts[k].name).join('、'):'');
    if(sectionMode&&receipt.p.sectionMissed?.length)msg+=' · 此平面未切到：'+receipt.p.sectionMissed.map(k=>core.parts[k].name).join('、');
    else if(receipt.p.sectionHidden?.length)msg+=' · 当前切深外：'+receipt.p.sectionHidden.map(k=>core.parts[k].name).join('、');
    else if(chosen==='nucleus'&&!sectionMode&&!state.slice&&zoom>1&&nucleusOutside(receipt))
      msg+=' · 细胞核已装入，当前视窗外；按 − 缩小查看';
  }
  text(reading,msg);
 }
 function mutate(next,selected,keepCheck=false){if(!next?.ok)return false;const before=state;state=next.state;if(state.placed.length)blankFitPending=false;else if(before.sample!==state.sample||before.placed.length)blankFitPending=true;chosen=selected;pointed=false;observedPart=null;
  if(!keepCheck){
   if(before.sample===state.sample&&before.placed!==state.placed)checkedSamples.delete(state.sample);
   const saved=checkedSamples.get(state.sample);
   assessment=saved?.ok&&saved.sample===state.sample&&saved.placed===state.placed?saved:null;
  }
  updateState();notice='';data(false);return true;}
 function command(k,v){
  const s=surface(),prior=valid()?receipt:null,edit=lease&&s&&lease.surface.key===s.key&&lease.surface.frame===s.frame&&lease.surface.gl===s.gl&&lease.near===near;
  if(!near||!prior&&!(k==='slice'&&edit))return false;
  const old=prior??lease;retire();
  if(k==='sample')return mutate(core.selectSample(state,v),null);
  if(k==='part'){const remove=state.placed.includes(v);return mutate((remove?core.remove:core.put)(state,v),remove?null:v);}
  if(k==='example'){if(state.placed.length)return false;let q=state;for(const id of core.specimens[state.sample].required){const r=core.put(q,id);if(!r.ok)return false;q=r.state;}return mutate({ok:true,state:q},null);}
  if(k==='clear'){let q=state;for(const id of state.placed)q=core.remove(q,id).state;return mutate({ok:true,state:q},null);}
  if(k==='labels')return mutate(core.configureView(state,{labels:!state.labels}),chosen,true);
  if(k==='slice'){const ok=mutate(core.configureView(state,{slice:v}),chosen,true);if(ok){if(!state.slice)sectionMode=false;lease=old;data(false,true);}return ok;}
  if(k==='check'){assessment=core.assess(state);if(assessment.ok)checkedSamples.set(state.sample,assessment);pointed=false;observedPart=null;updateState();data(false);return true;}
  return false;
 }
 function setNear(v){if(v&&!valid()||!v&&!near)return false;retire();observedPart=null;near=v===true;sectionMode=false;blankFitPending=false;root.classList.toggle('cell-hall-near',near);if(near){pose=basePose();zoom=1;}else{model.prepare({state,camera:basePose(),selected:pointed?'nucleus':chosen},400,300);hideLabels();}notice='';data(false);returnFocus();return true;}
 function setSection(v){if(!near||v&&(!valid()||!state.slice))return false;retire();sectionMode=v;if(!v&&!state.placed.length)blankFitPending=true;pointed=false;observedPart=null;updateState();data(false);returnFocus();return true;}
 function viewTo(k){if(!near)return false;retire();sectionMode=false;pose=k==='top'?{azimuth:0,elevation:90}:k==='bottom'?{azimuth:0,elevation:-90}:k==='front'?{azimuth:0,elevation:0}:basePose();pointed=false;observedPart=null;updateState();data(false);returnFocus();return true;}
 function zoomBy(f){if(!near||sectionMode)return false;retire();zoom=Math.max(.78,Math.min(2.35,zoom*f));pointed=false;observedPart=null;updateState();data(false);return true;}
 function prepare(walker){const s=surface();if(!s){retire();data(false);return null;}const a=near?area(s):null;if(near&&!a){retire();data(false);return null;}
  function frameAt(z){const poseArg=near?{...pose,zoom:sectionMode?1:z}:{...basePose(),zoom:1};
   const args={state,camera:poseArg,selected:pointed?'nucleus':chosen,protectExposedNucleus:near&&s.r.width<=650&&!sectionMode};
   const p=sectionMode?model.prepareSharedSection({...args,view:'section'},a.w,a.h):model.prepare(args,near?a.w:s.r.width,near?a.h:s.r.height);if(!p)return null;
   rig.updateWorldMatrix(true,true);if(near)labelLayers(true);else hideLabels();
   const cam=near?nearCamera(p,s,a):walker;return cam?{p,cam}:null;
  }
  let current=frameAt(zoom);if(!current){retire();data(false);return null;}
  // A switch to an empty workspace (or returning from its exact section)
  // can keep the old high magnification with every real mesh centre off
  // the canvas. Reframe only if necessary, using the teacher's existing
  // minus steps, retaining the first usable magnification and their orbit.
  // Do not commit any zoom if a transient overlay prevents every trial.
  if(blankFitPending&&near&&!sectionMode){blankFitPending=false;
   if(!state.placed.length&&zoom>1&&!canFrameBlank(current.cam,s)){
    let trial=zoom,found=false;
    for(let i=0;i<12;i++){const next=Math.max(.78,Math.min(2.35,trial*(1/1.12)));if(next===trial)break;trial=next;
     const f=frameAt(trial);if(!f)break;if(canFrameBlank(f.cam,s)){current=f;zoom=trial;found=true;break;}}
    if(!found){current=frameAt(zoom);if(!current){retire();data(false);return null;}}
   }
  }
  const {p,cam}=current;bindProofs();const t={p,state,chosen,pointed,observedPart,near,sectionMode,cam,surface:s,pose:camPose(cam),matrix:modelPose(),submitted:new Set(),partPaint:null};pending=t;if(near)image=true;return t;
 }

 // The shared donor's ray is only a geometric candidate. A new organelle
 // point needs its own full native color submission on this exact canvas,
 // even when unrelated room triangles or the original nucleus gate pass.
 const nativePartGL=renderer.getContext?.(),partMethods=new Map(['drawElements','drawArrays'].map(k=>[k,nativePartGL?.[k]]));
 function partStamp(mesh){
  const g=mesh?.geometry,i=g?.index,a=g?.attributes;
  if(!shown(mesh)||!g?.isBufferGeometry||!i?.count||i.count%3||g.drawRange.start!==0||g.drawRange.count<i.count||!a?.position)return null;
  return {mesh,g,i,count:i.count,iv:i.version,ia:i.array,world:mesh.matrixWorld.clone(),
    attrs:Object.entries(a).map(([k,x])=>[k,x,x.array,x.version,x.count]),pos:a.position.array.slice(),indices:i.array.slice()};
 }
 function samePart(x){
  if(!x||!shown(x.mesh)||x.mesh.geometry!==x.g||x.g.index!==x.i||x.i.count!==x.count||x.i.version!==x.iv||x.i.array!==x.ia||
    x.g.drawRange.start!==0||x.g.drawRange.count<x.count||!x.world.equals(x.mesh.matrixWorld))return false;
  const attrs=Object.entries(x.g.attributes);return x.attrs.length===attrs.length&&x.attrs.every(([k,a,arr,v,c],j)=>attrs[j][0]===k&&attrs[j][1]===a&&a.array===arr&&a.version===v&&a.count===c)&&
    equal(x.pos,x.g.attributes.position.array)&&equal(x.indices,x.i.array);
 }
 const matte=m=>m?.isMeshBasicMaterial&&m.side===T.DoubleSide&&m.visible===true&&m.colorWrite===true&&m.depthWrite===true&&m.depthTest===true&&!m.transparent&&m.opacity===1&&!m.wireframe&&!m.alphaTest&&!m.map&&!m.alphaMap&&!m.clippingPlanes?.length;
 function drawSectionParts(p){
  const targets=model.sharedSectionParts?.(p.p)||[],gl=renderer.getContext?.(),changes=[],entries=new Map(),s=p.surface,eye=p.cam;
  scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
  for(const {id,mesh} of targets){const stamp=partStamp(mesh),m=mesh.material;if(stamp&&matte(m))entries.set(mesh,{id,stamp,m,attempts:0,done:0,invalid:false});}
  if(!entries.size||gl!==nativePartGL||![...partMethods.values()].every(x=>typeof x==='function')){renderer.render(scene,eye);return null;}
  let valid=true,active=true,inTarget=null,open=false,ended=false;
  const exactEye=()=>equal(p.pose,camPose(eye))&&equal(p.matrix,modelPose());
  function surfaceOK(){return renderer.getContext?.()===gl&&renderer.domElement===canvas&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
    gl.drawingBufferWidth===s.w&&gl.drawingBufferHeight===s.h&&renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()===false&&
    !documentHidden()&&exactEye();}
  function documentHidden(){return d.hidden||scope().hidden||canvas.hidden;}
  const wrap=(owner,key,make,expected=null)=>{
    const old=owner[key],desc=Object.getOwnPropertyDescriptor(owner,key);if(typeof old!=='function'||expected&&old!==expected)throw Error('section draw owner');
    const fn=make(old);Object.defineProperty(owner,key,desc&&Object.hasOwn(desc,'value')?{...desc,value:fn}:{value:fn,writable:true,configurable:true,enumerable:desc?.enumerable??false});
    if(owner[key]!==fn)throw Error('section draw owner');changes.push({owner,key,fn,desc});
  };
  function colored(e,name,self,args){
   try{const mask=gl.getParameter(gl.COLOR_WRITEMASK),vp=gl.getParameter(gl.VIEWPORT),type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[e.stamp.i.array.BYTES_PER_ELEMENT];
    return open&&!ended&&surfaceOK()&&e.stamp.mesh.material===e.m&&matte(e.m)&&samePart(e.stamp)&&self===gl&&name==='drawElements'&&args.length===4&&args[0]===gl.TRIANGLES&&args[1]===e.stamp.count&&type!==undefined&&args[2]===type&&args[3]===0&&
      gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&(gl.DRAW_FRAMEBUFFER_BINDING===undefined||gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)===null)&&
      gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)===true&&!gl.isEnabled(gl.SCISSOR_TEST)&&
      mask?.length===4&&Array.from(mask).every(x=>x===true)&&vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===s.w&&vp[3]===s.h;
   }catch(_){return false;}
  }
  try{
   for(const key of ['drawElements','drawArrays'])wrap(gl,key,old=>function(...args){const e=inTarget;if(!active||!e)return old.apply(this,args);
    e.attempts++;const ok=colored(e,key,this,args),out=old.apply(this,args);if(ok)e.done++;return out;},partMethods.get(key));
   wrap(scene,'onBeforeRender',old=>function(r,w,c,target,...rest){
    if(open||ended||r!==renderer||w!==scene||c!==eye||target!==null||!surfaceOK())valid=false;
    open=true;return old.call(this,r,w,c,target,...rest);});
   wrap(scene,'onAfterRender',old=>function(r,w,c,...rest){
    if(!open||ended||r!==renderer||w!==scene||c!==eye||!surfaceOK())valid=false;
    ended=true;open=false;return old.call(this,r,w,c,...rest);});
   wrap(renderer,'renderBufferDirect',old=>function(c,w,g,m,o,group){
    const e=entries.get(o);if(!active||!e)return old.apply(this,arguments);
    const matches=open&&!ended&&this===renderer&&c===eye&&w===scene&&g===e.stamp.g&&m===e.m&&o.material===m&&group==null&&matte(m)&&samePart(e.stamp)&&
      renderer.info?.render?.frame===s.frame+1&&surfaceOK();
    const before=renderer.info?.render?.calls; if(!matches||!Number.isSafeInteger(before))e.invalid=true;
    inTarget=matches?e:null;try{return old.apply(this,arguments);}finally{inTarget=null;if(renderer.info?.render?.calls!==before+1)e.invalid=true;}
   });
  }catch(_){valid=false;}
  try{renderer.render(scene,eye);}
  finally{active=false;for(const {owner,key,fn,desc} of changes.reverse()){
   if(owner[key]!==fn){valid=false;continue;}
   try{if(desc)Object.defineProperty(owner,key,desc);else if(!Reflect.deleteProperty(owner,key))valid=false;}catch(_){valid=false;}
  }}
  const now=surface();
  if(!valid||!ended||open||!now||now.gl!==s.gl||now.key!==s.key||now.frame!==s.frame+1||!surfaceOK())return null;
  const seen=new Map();for(const [mesh,e] of entries)if(!e.invalid&&e.attempts===1&&e.done===1&&p.submitted.has(mesh)&&samePart(e.stamp))seen.set(mesh,e);
  return {seen,frame:now.frame,gl,key:now.key};
 }
 function partVisible(p,part){const s=surface(),proof=p?.partPaint,e=part&&proof?.seen.get(part.mesh);
  if(!s||!e||!p.sectionMode||proof.frame!==s.frame||proof.key!==s.key||proof.gl!==s.gl||e.id!==part.id||!samePart(e.stamp))return false;
  const v=V(...part.point).project(p.cam);if(Math.abs(v.z)>=1)return false;
  const hit=sharedPoint(s.r.left+(v.x+1)*s.r.width*.5,s.r.top+(1-v.y)*s.r.height*.5,p);
  return !!(hit&&hit.id===part.id&&hit.mesh===part.mesh);
 }
 function sharedPoint(x,y,p){const s=surface(),proof=p?.partPaint;
  if(!s||!near||!sectionMode||!p?.sectionMode||!proof||proof.frame!==s.frame||proof.key!==s.key||proof.gl!==s.gl||!onCanvas(x,y,s))return null;
  const ray=new T.Raycaster();ray.setFromCamera({x:(x-s.r.left)*2/s.r.width-1,y:1-(y-s.r.top)*2/s.r.height},p.cam);
  const hit=model.pickSharedSectionPart?.(ray,p.p,1),e=hit&&proof.seen.get(hit.mesh);
  if(!e||e.id!==hit.id||!samePart(e.stamp)||!p.submitted.has(hit.mesh)||hit.distance>p.cam.far)return null;
  ray.far=hit.distance-1e-6;
  const blockers=[];scene.traverseVisible(o=>{if(o.isMesh&&external(o)&&o.layers.test(ray.layers)&&o.geometry?.attributes?.position?.count)blockers.push(o);});
  if(ray.intersectObjects(blockers,false).some(h=>{const m=hitMat(h);return m?.visible!==false&&m?.colorWrite!==false&&(m?.opacity??1)>0;}))return null;
  return {id:hit.id,mesh:hit.mesh,stamp:e.stamp,point:hit.point};
 }
 function draw(p){if(pending!==p||p.p!==model.prepared)return false;
  if(p.sectionMode)return model.withSharedSection(p.p,()=>{p.partPaint=drawSectionParts(p);return true;})===true;
  renderer.render(scene,p.cam);return true;
 }
 function present(p){const s=surface();
  if(!s||pending!==p||p.p!==model.prepared||p.state!==state||p.chosen!==chosen||p.pointed!==pointed||p.observedPart!==observedPart||p.near!==near||p.sectionMode!==sectionMode||s.gl!==p.surface.gl||s.key!==p.surface.key||s.frame<=p.surface.frame||!(renderer.info?.render?.triangles>0)||!equal(p.pose,camPose(p.cam))||!equal(p.matrix,modelPose())||!p.submitted.size||!actualMeshFrame(p,s)){retire();data(false);return false;}
  receipt={...p,surface:s};pending=null;lease=null;notice='';
  // A missing or occluded section frame ends this press even if the target returns before release.
  if(held?.part&&(!samePart(held.part.stamp)||!partVisible(receipt,held.part)))held.part=null;
  data(true);if(!near)image=false;return true;
 }
 function ordinaryDraw(){image=false;}
 const hitMat=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 function external(o){for(let p=o;p;p=p.parent)if(p===rig)return false;return true;}
 function point(x,y,p){const s=surface();if(!s||!near||!state.slice||!onCanvas(x,y,s))return false;const ray=new T.Raycaster();ray.setFromCamera({x:(x-s.r.left)*2/s.r.width-1,y:1-(y-s.r.top)*2/s.r.height},p.cam);if(!model.pickExposedNucleus(ray,p.p,1))return false;
  const sample=rig.getObjectByName('sample-'+state.sample),targets=['section-nucleus','section-nucleolus'].map(k=>sample?.getObjectByName(k)).filter(o=>o?.isMesh&&shown(o)&&p.submitted.has(o));
  ray.far=p.cam.far;const hit=ray.intersectObjects(targets,false)[0];if(!hit)return false;ray.far=hit.distance-1e-6;
  const solids=[];scene.traverseVisible(o=>{if(o.isMesh&&external(o)&&o.geometry?.attributes?.position?.count)solids.push(o);});
  return !ray.intersectObjects(solids,false).some(h=>{const m=hitMat(h);return m?.visible!==false&&m?.colorWrite!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&!m?.transparent&&m?.opacity>=.999;});
 }
 function pointerDown(e){if(!near)return image;if(held)return true;const s=surface();if(!s||!valid()||!onCanvas(e.clientX,e.clientY,s)||e.isPrimary!==true||!['mouse','touch','pen'].includes(e.pointerType)||e.button!==0||e.buttons!==1||!finite(e.pointerId,e.timeStamp))return true;
  const isPoint=point(e.clientX,e.clientY,receipt),part=!isPoint&&plainPartContact(e)?sharedPoint(e.clientX,e.clientY,receipt):null;try{root.focus({preventScroll:true});root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
  held={id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,point:isPoint,part,moved:false,state,chosen,pointed,observedPart,key:s.key,gl:s.gl,sectionMode,initialPose:{...pose},initialZoom:zoom};return true;}
 function owns(e,g,up=false){const s=surface();let cap=false;try{cap=root.hasPointerCapture(g.id);}catch(_){}return !!(held===g&&cap&&s&&s.key===g.key&&s.gl===g.gl&&e.pointerId===g.id&&e.pointerType===g.type&&e.isPrimary===true&&finite(e.timeStamp,e.clientX,e.clientY)&&e.timeStamp>=g.stamp&&e.buttons===(up?0:1)&&onCanvas(e.clientX,e.clientY,s)&&state===g.state&&sectionMode===g.sectionMode);}
 function plainPartContact(e){return !e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.isComposing;}
 function partStayed(e,g,up){
  let samples;try{samples=e.getCoalescedEvents?.()||[];}catch(_){return false;}
  if(!Array.isArray(samples))return false;let t=g.stamp;const s=surface();
  for(const p of [...samples,e]){const end=up&&p===e;
   if(!s||!plainPartContact(p)||p.pointerId!==g.id||p.pointerType!==g.type||p.isPrimary!==true||!finite(p.timeStamp,p.clientX,p.clientY)||p.timeStamp<t||p.buttons!==(end?0:1)||(end?p.button!==0:p.button!==0&&p.button!==-1)||Math.hypot(p.clientX-g.x,p.clientY-g.y)>=4||!onCanvas(p.clientX,p.clientY,s))return false;t=p.timeStamp;}
  return true;
 }
 function sample(e,g,up=false){if(!owns(e,g,up))return false;if(g.part&&!partStayed(e,g,up))g.part=null;g.stamp=e.timeStamp;if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return true;g.moved=true;g.point=false;const dx=e.clientX-g.lastX,dy=e.clientY-g.lastY;g.lastX=e.clientX;g.lastY=e.clientY;if((dx||dy)&&!sectionMode){pose=orbit.turn(pose,-dx*.5,dy*.4);pointed=false;observedPart=null;updateState();data(false);}return true;}
 function pinchSurface(g,p){const s=surface();return s&&p===pinch&&g===held&&near&&!sectionMode&&g.state===state&&g.key===s.key&&g.gl===s.gl&&capture(g.id)&&capture(p.other.id)&&onCanvas(g.lastX,g.lastY,s)&&onCanvas(p.other.lastX,p.other.lastY,s)?s:null;}
 function pinchMove(e,g,p){
  const h=e.pointerId===g.id?g:e.pointerId===p.other.id?p.other:null;if(!h)return true;
  if(!finite(e.timeStamp)||e.timeStamp<p.stamp||e.pointerType!=='touch'||e.isPrimary!==(h===g))return true;
  const s=pinchSurface(g,p);if(!s||e.buttons!==1||!onCanvas(e.clientX,e.clientY,s)){retire();data(false);return true;}
  const distance=()=>Math.hypot(g.lastX-p.other.lastX,g.lastY-p.other.lastY),before=distance();h.lastX=e.clientX;h.lastY=e.clientY;h.stamp=p.stamp=e.timeStamp;
  if(before<=4)return true;
  const next=Math.max(.78,Math.min(2.35,zoom*distance()/before));if(next!==zoom){zoom=next;pointed=false;observedPart=null;updateState();data(false);}return true;
 }
 function pointerMove(e){const g=held;if(!g)return near||image;if(pinch)return pinchMove(e,g,pinch);if(e.pointerId!==g.id)return true;if(e.pointerType!==g.type||e.timeStamp<g.stamp)return true;if(!sample(e,g)){retire();data(false);}return true;}
 function pointerEnd(e,type){const g=held;if(!g)return near||image;
  if(pinch){const p=pinch;if(e.pointerId!==g.id&&e.pointerId!==p.other.id)return true;
   if(type==='lostpointercapture'){if(capture(e.pointerId))return true;retire();data(false);return true;}
   if(e.pointerType!=='touch'||!finite(e.timeStamp)||e.timeStamp<p.stamp)return true;
   // On first lift both leases end, so an old secondary release cannot
   // become a single-finger point or replay a previous orbit movement.
   retire();data(false);return true;}
  if(e.pointerId!==g.id)return true;if(type==='lostpointercapture'){try{if(root.hasPointerCapture(g.id))return true;}catch(_){}retire();data(false);return true;}
  if(e.pointerType!==g.type||e.timeStamp<g.stamp)return true;if(type!=='pointerup'||e.button!==0||!sample(e,g,true)){retire();data(false);return true;}
  const current=!g.moved&&valid()&&g.state===state&&g.chosen===chosen&&g.pointed===pointed&&g.observedPart===observedPart,
   pass=g.point&&current&&point(e.clientX,e.clientY,receipt),part=g.part&&current&&samePart(g.part.stamp)?sharedPoint(e.clientX,e.clientY,receipt):null;
  held=null;try{if(root.hasPointerCapture(g.id))root.releasePointerCapture(g.id);}catch(_){}
  if(pass){pointed=true;observedPart=null;updateState();data(false);}
  else if(part&&part.id===g.part.id&&part.mesh===g.part.mesh&&part.stamp.g===g.part.stamp.g){pointed=false;observedPart=F({id:part.id,mesh:part.mesh,point:part.point});updateState();data(false);}return true;}
 function secondContact(e){
  const g=held;if(!g||e.pointerId===g.id)return false;
  if(pinch){if(e.pointerId!==pinch.other.id){retire();data(false);}return true;}
  const s=surface();
  // Only free 3D accepts a second touch. Exact section and all competing
  // pen/mouse gestures retain their original single-contact safety.
  if(near&&!sectionMode&&g.type==='touch'&&e.pointerType==='touch'&&e.isPrimary===false&&e.button===0&&e.buttons===1&&finite(e.pointerId,e.timeStamp,e.clientX,e.clientY)&&e.timeStamp>=g.stamp&&s&&valid()&&g.state===state&&g.key===s.key&&g.gl===s.gl&&capture(g.id)&&onCanvas(g.lastX,g.lastY,s)&&onCanvas(e.clientX,e.clientY,s)){
   try{root.setPointerCapture(e.pointerId);}catch(_){}
   if(capture(e.pointerId)&&capture(g.id)){g.point=false;g.moved=true;pinch={stamp:e.timeStamp,other:{id:e.pointerId,stamp:e.timeStamp,lastX:e.clientX,lastY:e.clientY}};return true;}
   try{if(capture(e.pointerId))root.releasePointerCapture(e.pointerId);}catch(_){}
  }
  retire();data(false);return true;
 }
 function key(e){if(!near&&!image||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;const k=String(e.key||'').toLowerCase();if(k==='escape'&&!e.shiftKey){if(held){retire();data(false);}else if(near)setNear(false);e.preventDefault();return true;}
  if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;if(!['w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown','home','+','=','-',' '].includes(k))return false;e.preventDefault();if(!near)return true;const n=e.shiftKey?30:15,axes={arrowleft:[n,0],arrowright:[-n,0],arrowup:[0,n],arrowdown:[0,-n]};if(k==='home'){viewTo('default');return true;}if(k==='+'||k==='='){zoomBy(1.12);return true;}if(k==='-'){zoomBy(1/1.12);return true;}if(axes[k]&&!held&&!sectionMode){pose=orbit.turn(pose,...axes[k]);pointed=false;observedPart=null;updateState();data(false);}return true;}
 function dispose(){if(disposed)return;if(nextHull){nextHull.release();nextHull=null;door=hull.door;}disposed=true;suspend();root.removeEventListener('blur',cancelPinch);globalThis.removeEventListener?.('blur',cancelPinch);globalThis.removeEventListener?.('pagehide',cancelPinch);d.removeEventListener('visibilitychange',pinchVisible);entry.remove();panel.remove();for(const [o,orig] of proofs)o.onAfterRender=orig;proofs.clear();hull.release();model.destroy();mount.removeFromParent();for(const x of resources)x.dispose?.();}
 data(false);
 root.addEventListener('blur',cancelPinch);globalThis.addEventListener?.('blur',cancelPinch);globalThis.addEventListener?.('pagehide',cancelPinch);d.addEventListener('visibilitychange',pinchVisible);
 return F({station,connected,tripOwns:connected,healthy,mounted,nearPeer,plan,extendHull,activate,prepare,draw,present,ordinaryDraw,updateNav,adjustLayout,suspend,park,resume,dispose,key,pointerDown,pointerMove,pointerEnd,secondContact,root:mount,model,
  get near(){return near;},get image(){return image;},get holding(){return !!held;},get state(){return sessionState;}});
 }catch(e){reject();throw e;}
}
return F({install});
});
