/* Original two-cup virtual observation in the existing science pavilion.
 * Uses only the host's existing PerspectiveCamera; authentic model surfaces
 * and real tabletop remain present, including occlusion from underneath. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCondensationCupHallNear=api;})(globalThis,function(){
'use strict';
const rad=Math.PI/180,wrap=n=>(n%360+360)%360,phase=n=>wrap(n+180)-180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function create({T,mount,camera,region,document:doc,host,parameters,changed,canUse,focusRoot,onLayoutRestore,sectionReveal}={}){
 if(!T?.Vector3||!camera?.isPerspectiveCamera||!mount?.verify()||!region?.addEventListener||!host?.append||!doc?.createElement||!parameters?.isElement&&parameters?.nodeType!==1&&!parameters?.getBoundingClientRect)return null;
 const base=mount.apparatus.root,stage=mount.root.parent,support=stage.getObjectByName('genuine grounded comparison pedestal');if(!support)return null;
 const ui=doc.createElement('div');ui.className='condensation-cup-near-bar';ui.hidden=true;host.append(ui);
 let saved=null,pose={yaw:0,pitch:12,zoom:1,focus:null},overviewPose=null,version=0,press=null,dead=false,visibility=null,geometryCache=null,boundsReady=false;
 const V=(...a)=>new T.Vector3(...a),v=V(),ray=new T.Raycaster(),sourceBounds=new T.Box3(),surfaceBoxes=[],buttons={};
 const make=(key,label,aria,fn)=>{const n=doc.createElement('button');n.id='cold-near-'+key;n.type='button';n.textContent=label;n.setAttribute('aria-label',aria);n.addEventListener('click',()=>{if(!n.disabled)fn();});buttons[key]=n;ui.append(n);return n;};
 make('toggle','近看','近看同场景真实杯体',()=>saved?end():begin());
 make('overview','双杯','返回双杯近观',()=>view({focus:null}));make('front','正','恢复正向观察',frontView);make('top','顶','真实顶视方向',()=>view({yaw:0,pitch:90}));make('bottom','底','真实底视方向；桌面可能遮挡杯底',()=>view({yaw:0,pitch:-90}));make('minus','−','缩小当前近观',()=>view({zoom:clamp(pose.zoom-.15,.75,1.8)}));make('plus','+','放大当前近观',()=>view({zoom:clamp(pose.zoom+.15,.75,1.8)}));
 make('section-a','A剖面','观察原 A 杯真实立体剖面',()=>cutView('A'));make('section-b','B剖面','观察原 B 杯真实立体剖面',()=>cutView('B'));
 make('section-wall','杯壁','放大原剖面玻璃与外壁接触处',()=>cutWall());
 make('section-reveal','隐藏水珠','按原模型隐藏或揭示剖面外珠',()=>sectionReveal?.());
 // The original independent page provides a native specimen picker. Reuse
 // its semantics on this same desk without hiding or reconstructing a cup.
 const selector=doc.createElement('select');selector.id='cold-near-specimen';selector.hidden=true;selector.disabled=true;selector.setAttribute('aria-label','选择实际 A/B 杯或其测温片；漫游焦点 1/2 选杯、3/4 选测温片');selector.title='1/2 选杯，3/4 选测温片';
 for(const [key,label] of [['','选实物'],['A-cup','A 杯'],['B-cup','B 杯'],['A-meter','A 测温片'],['B-meter','B 测温片']]){const n=doc.createElement('option');n.value=key;n.textContent=label;selector.append(n);}
 selector.addEventListener('change',()=>{if(selector.disabled||selector.hidden||!chooseSpecimen(selector.value))selector.value=selectionValue();});ui.append(selector);
 // True donor diametral section only. No reconstructed vessel or substitute overlay.
 const cutPart=id=>mount.apparatus.sectionRoot(id),centroidCache=new WeakMap(),cutPointCache=new WeakMap();let lastCutBead=null;
 const visibleWorld=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return !!o;};
 function cutMeshes(part,id){const k=id.toLowerCase();return {glass:part?.getObjectByName('condensation-cup-section-glass-cut-'+k),liquid:part?.getObjectByName('condensation-cup-section-liquid-cut-'+k),beads:part?.getObjectByName('condensation-cup-section-beads-'+k)};}
 function centers(mesh){
  const a=mesh?.geometry?.attributes?.position,ix=mesh?.geometry?.index;if(!a?.count)return [];
  const cached=centroidCache.get(mesh.geometry);if(cached)return cached;const n=ix?ix.count:a.count,out=[];
  for(let i=0;i+2<n;i+=3){const p=V();for(let j=0;j<3;j++)p.add(V().fromBufferAttribute(a,ix?ix.getX(i+j):i+j));out.push(p.multiplyScalar(1/3));}
  centroidCache.set(mesh.geometry,out);return out;
 }
 // Macro framing finds a real authored bead cut-face at the observer side
 // and adjacent glass. Its virtual view box is only a framing crop.
 function wallBox(id,part){
  const {glass,beads}=cutMeshes(part,id),positive=centers(glass).filter(p=>p.x>0);
  if(!positive.length)return null;
  let anchor=positive.reduce((a,b)=>Math.abs(a.y-1.98)<Math.abs(b.y-1.98)?a:b),target=glass.localToWorld(anchor.clone());
  const faces=[];beads?.traverse(n=>{if(n.isMesh&&n.userData.wallDrop&&n.name.endsWith('-face-'+id.toLowerCase()))faces.push(n);});
  let best=null;
  for(const m of faces)for(const p of centers(m)){if(p.x<0)continue;const cost=Math.abs(p.y-1.98);if(!best||cost<best.cost)best={mesh:m,p,cost};}
  if(best){const wet=best.mesh.localToWorld(best.p.clone());target.lerp(wet,.52);}
  // The pedestal belongs to the whole specimen, not the microscopic wall crop.
  const specimen=new T.Box3();for(const child of part.children)if(!child.userData.sectionSupport)specimen.union(box(child));
  const dims=specimen.getSize(V());return new T.Box3().setFromCenterAndSize(target,V(dims.x*.43,dims.y*.39,Math.min(dims.z*.3,dims.x*.25)));
 }
 function cutView(id){
  if(!saved||dead||!canUse()||!['A','B'].includes(id))return false;
  const before=mount.section;if(!mount.selectSection(id))return false;const part=cutPart(id);
  if(!part?.visible){mount.selectSection(before);return false;}
  const next={...pose,yaw:0,pitch:5,zoom:1,focus:Object.freeze({id,type:'section',part,macro:false})};
  if(!geometry(next,realSurface())){mount.selectSection(before);return false;}
  return commitView(next);
 }
 function cutWall(){
  if(!saved||!canUse()||pose.focus?.type!=='section')return false;
  const f=pose.focus,macro=!f.macro;const crop=macro?wallBox(f.id,f.part):null;
  if(macro&&!crop)return false;
  const next={...pose,yaw:0,pitch:5,zoom:1,focus:Object.freeze({...f,macro,crop})};
  if(!geometry(next,realSurface()))return false;
  return commitView(next);
 }
 function sectionEvidence(){
  const f=pose.focus,s=realSurface();if(!saved||f?.type!=='section'||f.id!==mount.section||!s||!visibleWorld(f.part))return null;
  const {glass,liquid,beads}=cutMeshes(f.part,f.id);if(!visibleWorld(glass)||!visibleWorld(liquid)||!beads)return null;
  function see(mesh){
   const test=p=>{const n=mesh.localToWorld(p.clone()).project(camera),x=(n.x+1)*s.r.width/2+s.r.left,y=(1-n.y)*s.r.height/2+s.r.top;
    if(Math.abs(n.z)>=1||!inside({clientX:x,clientY:y},s))return null;
    ray.setFromCamera(n,camera);ray.near=camera.near;ray.far=camera.far;const h=mount.pick(ray);
    if(h?.object===mesh){cutPointCache.set(mesh,p);return {mesh,point:h.point.toArray()};}return null;};
   // Cached points choose a starting ray only, never cache visibility or
   // the frame lease; every observation recasts against the live scene.
   const prior=cutPointCache.get(mesh),same=prior&&test(prior);if(same)return same;
   for(const p of centers(mesh)){if(p===prior)continue;const h=test(p);if(h)return h;}return null;
  }
  const g=see(glass),l=see(liquid),wet=beads.visible;
  if(!g||!f.macro&&!l)return null;
  let bead=null;if(wet){const ms=[];beads.traverseVisible(m=>{if(m.isMesh&&m.userData.wallDrop&&m.name.endsWith('-face-'+f.id.toLowerCase()))ms.push(m);});if(ms.includes(lastCutBead))bead=see(lastCutBead);if(!bead)for(const m of ms){if(m===lastCutBead)continue;bead=see(m);if(bead)break;}if(!bead)return null;lastCutBead=bead.mesh;}
  return {id:f.id,part:f.part,macro:!!f.macro,surface:s.key,glass:g.mesh,liquid:l?.mesh??null,bead:bead?.mesh??null,wet};
 }
 function box(o){return new T.Box3().setFromObject(o,true);}
 function realSurface(){
  const r=region.getBoundingClientRect(),b=doc.querySelector('.topbar')?.getBoundingClientRect(),p=parameters.getBoundingClientRect(),u=ui.getBoundingClientRect();
  if(!b||![r.left,r.top,r.width,r.height,b.bottom,p.top,u.top].every(Number.isFinite)||r.width<280||r.height<300)return null;
  const vv=doc.defaultView?.visualViewport;
  if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop||vv.width+1<r.width||vv.height+1<r.height))return null;
  const top=Math.max(8,b.bottom-r.top+8),bottom=Math.min(r.height-8,p.top-r.top-8,saved?u.top-r.top-8:r.height-8);
  if(top<0||bottom-top<90)return null;
  return {r,top,bottom,left:12,right:r.width-12,key:[r.left,r.top,r.width,r.height,top,bottom].join('/')};
 }
 function inside(e,s){if(!e||!s||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false;const x=e.clientX-s.r.left,y=e.clientY-s.r.top;if(x<s.left||x>=s.right||y<s.top||y>=s.bottom)return false;
  const hit=doc.elementFromPoint?.(e.clientX,e.clientY);return !hit||hit===region||hit===region.querySelector?.('canvas')||region.contains?.(hit);}
 function save(){const r=region.getBoundingClientRect();return {W:r.width,H:r.height,position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),fov:camera.fov,aspect:camera.aspect,zoom:camera.zoom,filmGauge:camera.filmGauge,filmOffset:camera.filmOffset,near:camera.near,far:camera.far,view:camera.view?{...camera.view}:null,projection:camera.projectionMatrix.clone(),inverse:camera.projectionMatrixInverse.clone()};}
 function restore(){if(!saved)return;const s=saved;camera.position.copy(s.position);camera.quaternion.copy(s.quaternion);camera.up.copy(s.up);for(const k of ['fov','aspect','zoom','filmGauge','filmOffset','near','far'])camera[k]=s[k];camera.view=s.view?{...s.view}:null;camera.updateProjectionMatrix();camera.projectionMatrix.copy(s.projection);camera.projectionMatrixInverse.copy(s.inverse);camera.updateMatrixWorld(true);saved=null;const r=region.getBoundingClientRect();if(r.width!==s.W||r.height!==s.H)onLayoutRestore?.();}
 function paint(visible,ready){const active=!!saved;ui.hidden=!visible;const cls='condensation-cup-near-bar'+(active?' is-near':'');if(ui.className!==cls)ui.className=cls;
  const label=active?'返回漫游':'近看';if(buttons.toggle.textContent!==label)buttons.toggle.textContent=label;buttons.toggle.setAttribute('aria-label',active?'返回原漫游座位':'近看同场景真实杯体');buttons.toggle.disabled=!visible||!active&&!ready;
  const cut=active&&pose.focus?.type==='section';
  for(const [key,n] of Object.entries(buttons)){if(key==='toggle')continue;
   const sectionOnly=key==='section-wall'||key==='section-reveal';n.hidden=!active||sectionOnly&&!cut;
   n.disabled=!active||!ready||key==='minus'&&pose.zoom<=.75||key==='plus'&&pose.zoom>=1.8||key==='section-reveal'&&!cut;}
  selector.hidden=!active||cut;selector.disabled=!active||!ready||cut||!!press;if(selector.value!==selectionValue())selector.value=selectionValue();
  if(cut){buttons['section-wall'].textContent=pose.focus.macro?'看整剖面':'杯壁';buttons['section-reveal'].textContent=cutPart(pose.focus.id)?.getObjectByName('condensation-cup-section-beads-'+pose.focus.id.toLowerCase())?.visible?'隐藏水珠':'看结果';}
  for(const id of ['A','B'])buttons['section-'+id.toLowerCase()].setAttribute('aria-pressed',String(cut&&pose.focus.id===id));
 }
 function cancel(){if(!press)return false;const id=press.id;press=null;if(region.hasPointerCapture?.(id))try{region.releasePointerCapture(id);}catch(_){}return true;}
 function focusFrom(hit){const id=hit?.object?.userData?.cupId;if(!['A','B'].includes(id))return null;const k=id.toLowerCase(),type=hit.object.userData.wallMeter?'meter':'cup',owner=mount.apparatus.cupRoot(id),part=type==='meter'?owner?.getObjectByName('condensation-cup-wall-meter-'+k):owner;
  if(!part||!part.visible)return null;return Object.freeze({id,type,part,point:hit.point.clone()});}
 function selectionValue(){const f=pose.focus;return saved&&f&&f.type!=='section'?f.id+'-'+f.type:'';}
 function selectedPart(id,type){const cup=mount.apparatus.cupRoot(id);return type==='meter'?cup?.getObjectByName('condensation-cup-wall-meter-'+id.toLowerCase()):cup;}
 // The authentic screen normal, not a guessed HUD facing the viewer. A
 // comfortable front pose is still chosen by the original collision/fit
 // solver around the occupied physical desk; no second camera/renderer.
 function canonical(f){const cup=mount.apparatus.cupRoot(f.id),screen=cup?.getObjectByName('condensation-cup-wall-screen-'+f.id.toLowerCase());if(!f.part||!screen||!visibleWorld(f.part))return null;
  refreshBounds();screen.updateWorldMatrix(true,false);const n=V(0,0,1).transformDirection(screen.matrixWorld);if(Math.abs(n.y)>.25)return null;
  const center=sourceBounds.getCenter(V()),target=box(f.type==='meter'?screen:f.part).getCenter(V()),d=target.addScaledVector(n,1.36).add(V(0,f.type==='meter'?.1:.18,0)).sub(center);
  if(d.length()<.1)return null;return {...pose,yaw:wrap(Math.atan2(d.x,d.z)/rad),pitch:phase(Math.asin(clamp(d.y/d.length(),-1,1))/rad),zoom:1,focus:f};}
 function chooseSpecimen(key){if(!saved||dead||press||!canUse()||pose.focus?.type==='section')return false;if(key==='')return view({focus:null});
  const m=/^([AB])-(cup|meter)$/.exec(key);if(!m)return false;const [,id,type]=m,part=selectedPart(id,type);if(!part?.visible)return false;
  const f=Object.freeze({id,type,part,point:null}),next=canonical(f);return !!next&&!!geometry(next,realSurface())&&commitView(next);}
 function frontView(){if(!saved||dead||!canUse())return false;if(pose.focus?.type==='meter'){const next=canonical(pose.focus);return !!next&&!!geometry(next,realSurface())&&commitView(next);}return view({yaw:0,pitch:12});}
 function begin(focus=null){if(dead||saved||!canUse()||!mount.active)return false;saved=save();pose={yaw:0,pitch:12,zoom:1,focus};overviewPose=focus?{...pose,focus:null}:null;if(focus){const center=box(base).getCenter(V()),d=camera.position.clone().sub(center);pose.yaw=wrap(Math.atan2(d.x,d.z)/rad);pose.pitch=Math.asin(clamp(d.y/d.length(),-1,1))/rad;}
  version++;visibility=null;focusRoot?.();changed();return true;}
 function end(notify=true){if(!saved)return false;cancel();if(mount.section)mount.selectSection(null);restore();overviewPose=null;version++;visibility=null;if(notify){focusRoot?.();changed();}return true;}
 function commitView(next){if(!pose.focus&&next.focus)overviewPose={...pose};else if(pose.focus&&!next.focus)overviewPose=null;pose={...next};pose.yaw=wrap(pose.yaw);pose.pitch=phase(pose.pitch);pose.zoom=clamp(pose.zoom,.75,1.8);version++;visibility=null;cancel();changed();return true;}
 function view(next){if(!saved||dead||!canUse())return false;if(mount.section&&Object.hasOwn(next,'focus')&&next.focus?.type!=='section'&&!mount.selectSection(null))return false;
  // The existing double-cup action restores the pre-focus near pose.
  // Instrument/section magnification must never become the pair's zoom.
  const overview=pose.focus&&next.focus===null?overviewPose??{yaw:0,pitch:12,zoom:1,focus:null}:null;
  return commitView({...pose,...next,...overview});}
 // All blockers are actually existing desk support meshes; the real source
 // scene's occlusion is additionally enforced by mount.pick for every tap.
 function refreshBounds(){if(boundsReady)return;base.updateWorldMatrix(true,true);sourceBounds.copy(box(base));surfaceBoxes.length=0;support.traverse(o=>{if(o.isMesh&&o.visible&&o.material?.visible!==false)surfaceBoxes.push(box(o));});boundsReady=true;}
 function safe(p){if(p.y<.085||p.y>3.6||sourceBounds.distanceToPoint(p)<.075)return false;return surfaceBoxes.every(b=>b.distanceToPoint(p)>=.069);}
 function geometry(p=pose,s=realSurface()){
  if(!s||!saved||!mount.active)return null;refreshBounds();const center=sourceBounds.getCenter(V()),targetBox=p.focus?.type==='section'&&p.focus.macro&&p.focus.crop?p.focus.crop.clone():p.focus?box(p.focus.part):sourceBounds.clone(),target=targetBox.getCenter(V());
  const y=p.yaw*rad,t=p.pitch*rad,sy=Math.sin(y),cy=Math.cos(y),sp=Math.sin(t),cp=Math.cos(t),direction=V(sy*cp,sp,cy*cp),up=V(-sy*sp,cp,-cy*sp);
  // Shorten lower pole radius only as needed to remain above the real floor.
  // Test actual source and pedestal bounds before accepting any camera pose.
  const upper=sp<0?Math.min(1.72,(center.y-.09)/-sp):1.72,preferred=p.focus?1.36:1.48;
  if(upper<.33)return null;
  const candidates=[Math.min(upper,preferred)];for(let r=.36;r<=upper+1e-8;r+=.012)candidates.push(r);candidates.push(upper);candidates.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
  let result=null,lowerOnly=null;
  for(const r of candidates){const position=center.clone().addScaledVector(direction,r);if(!safe(position))continue;
   // Compute real camera basis analytically (no extra camera construction).
   const forward=target.clone().sub(position).normalize(),right=V().crossVectors(forward,up).normalize();if(right.lengthSq()<.5)continue;const elev=V().crossVectors(right,forward).normalize();
   let left=Infinity,rightmost=-Infinity,low=Infinity,high=-Infinity,minDepth=Infinity;
   for(const x of [targetBox.min.x,targetBox.max.x])for(const h of [targetBox.min.y,targetBox.max.y])for(const z of [targetBox.min.z,targetBox.max.z]){const a=V(x,h,z).sub(position),depth=a.dot(forward);minDepth=Math.min(minDepth,depth);if(depth<=camera.near*1.5)continue;const X=a.dot(right)/depth,Y=a.dot(elev)/depth;left=Math.min(left,X);rightmost=Math.max(rightmost,X);low=Math.min(low,Y);high=Math.max(high,Y);}
   if(minDepth<=camera.near*1.5||!Number.isFinite(left)||rightmost-left<=0||high-low<=0)continue;
   const W=s.r.width,H=s.r.height,fx=(s.right-s.left-12)/(rightmost-left),fy=(s.bottom-s.top-12)/(high-low),fit=Math.min(fx,fy),minimum=H/(2*Math.tan(108*rad/2));
   if(fit<minimum&&sp>=-1e-8)continue;
   const max=H/(2*Math.tan(15*rad/2)),focal=clamp(fit*p.zoom,minimum,max),fov=Math.atan(H/(2*focal))*2/rad,
     offsetX=W/2+focal*(left+rightmost)*.5-(s.left+s.right)*.5,offsetY=H/2-focal*(low+high)*.5-(s.top+s.bottom)*.5;
   const out={position,target,up,fov,offsetX,offsetY,W,H,r,sourceDirection:direction,fit:fit>=minimum&&p.zoom<=1,box:targetBox};
   if(fit<minimum){if(!lowerOnly)lowerOnly=out;continue;}result=out;break;
  }
  return result??lowerOnly;
 }
 // Actual single-object source. Meter housing/contact alone is not a
 // readable LCD. Each original digit is checked on its authored triangles,
 // plus decimal and unit; the visible approximation mark is evidence too.
 const digitCache=new WeakMap();
 function digitGeometry(display){const g=display.geometry,prior=digitCache.get(g);if(prior)return prior;const a=g.attributes.position;if(!a?.count)return null;const all=Array.from({length:a.count},(_,i)=>V().fromBufferAttribute(a,i)),cs=centers(display),digits=[];
  for(const x of [-.308,-.117,.103]){const vs=all.filter(p=>Math.abs(p.x-x)<.085),ts=cs.filter(p=>Math.abs(p.x-x)<.085);if(!vs.length||!ts.length)return null;
   digits.push({vertices:vs,points:[ts.reduce((a,b)=>a.y>b.y?a:b),ts.reduce((a,b)=>a.y<b.y?a:b)]});}
  const decimal=cs.find(p=>Math.abs(p.x)<.025&&p.y<-.095),unit=cs.find(p=>p.x>.22);if(!decimal||!unit)return null;const v={digits,points:[...digits.flatMap(d=>d.points),decimal,unit]};digitCache.set(g,v);return v;}
 function focusProject(world,s){const n=world.clone().project(camera);if(!n.toArray().every(Number.isFinite)||Math.abs(n.z)>=1)return null;return {n,x:(n.x+1)*s.r.width/2,y:(1-n.y)*s.r.height/2};}
 function focusInside(p,s){return !!p&&p.x>=s.left+2&&p.x<=s.right-2&&p.y>=s.top+2&&p.y<=s.bottom-2;}
 function focusUncovered(p,s){if(!focusInside(p,s))return false;const h=doc.elementFromPoint?.(s.r.left+p.x,s.r.top+p.y);return !h||h===region||h===region.querySelector?.('canvas');}
 function focusRay(world,s,test){const p=focusProject(world,s);if(!focusUncovered(p,s))return null;ray.setFromCamera(p.n,camera);ray.near=camera.near;ray.far=camera.far;const h=mount.pick(ray);return h&&test(h.object)?{object:h.object,point:h.point.toArray()}:null;}
 function meterRays(targets,s){if(typeof mount.pickMany!=='function')return null;const rs=[];for(const t of targets){const p=focusProject(t.point,s);if(!focusUncovered(p,s))return null;const cast=new T.Raycaster();cast.setFromCamera(p.n,camera);cast.near=camera.near;cast.far=camera.far;rs.push(cast);}
  const hits=mount.pickMany(rs);return hits&&hits.length===targets.length&&hits.every((h,i)=>h?.object===targets[i].mesh)?hits.map(h=>({object:h.object,point:h.point.toArray()})):null;}
 const meshStamp=n=>[n.id,n.geometry?.id,n.geometry?.index?.version,n.geometry?.attributes?.position?.version,n.geometry?.attributes?.color?.version,n.visible,...n.matrixWorld.elements].join('|');
 function focusEvidence(prior=null){const f=pose.focus,s=realSurface(),q=mount.solution;if(!saved||!f||!['cup','meter'].includes(f.type)||!s||!q?.ok||!mount.active||selectedPart(f.id,f.type)!==f.part||!visibleWorld(f.part))return null;
  const id=f.id,part=f.part,k=id.toLowerCase();camera.updateMatrixWorld(true);base.updateWorldMatrix(true,true);
  if(f.type==='meter'){const display=part.getObjectByName('condensation-cup-wall-display-'+k),screen=part.getObjectByName('condensation-cup-wall-screen-'+k),contact=part.getObjectByName('condensation-cup-wall-contact-'+k),approx=part.getObjectByName('condensation-cup-wall-approx-'+k),reading=q.cups.find(x=>x.id===id);
   if(!reading||![display,screen,contact].every(n=>n?.isMesh&&visibleWorld(n)&&n.userData.cupId===id&&n.userData.wallMeter)||!approx||approx.visible!==(Math.abs(reading.wallC-Math.round(reading.wallC*10)/10)>1e-9))return null;
   const normal=V(0,0,1).transformDirection(display.matrixWorld),dot=normal.dot(camera.getWorldPosition(V()).sub(display.getWorldPosition(V())).normalize()),spec=digitGeometry(display);if(!spec||dot<.35)return null;
   const dimensions=[];for(const d of spec.digits){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const p of d.vertices){const v=focusProject(display.localToWorld(p.clone()),s);if(!focusInside(v,s))return null;x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);}if(x1-x0<5||y1-y0<10)return null;dimensions.push([x1-x0,y1-y0]);}
   const targets=spec.points.map(p=>({mesh:display,point:display.localToWorld(p.clone())}));
   if(approx.visible){const pts=centers(approx);if(!pts.length)return null;targets.push({mesh:approx,point:approx.localToWorld(pts[Math.floor(pts.length/2)].clone())});}const hits=meterRays(targets,s);if(!hits)return null;
   return {id,type:f.type,part,source:q,wallC:reading.wallC,surface:s.key,display,screen,contact,approx,hits,dimensions,seal:[meshStamp(display),meshStamp(screen),meshStamp(contact),meshStamp(approx)].join('/')};
  }
  const valid=o=>o.userData.cupId===id&&!o.userData.wallMeter&&!o.userData.sectionPart;let h=null;if(prior?.id===id&&prior.type==='cup'&&prior.hits?.length)h=focusRay(V(...prior.hits[0].point),s,valid);
  if(!h){const b=box(part),m=b.getCenter(V());sample:for(const x of [m.x,b.min.x+(b.max.x-b.min.x)*.25,b.min.x+(b.max.x-b.min.x)*.75])for(const y of [m.y,b.min.y+(b.max.y-b.min.y)*.35,b.min.y+(b.max.y-b.min.y)*.7]){h=focusRay(V(x,y,m.z),s,valid);if(h)break sample;}}
  return h?{id,type:f.type,part,source:q,surface:s.key,hits:[h],seal:meshStamp(h.object)}:null;
 }
 function sameFocusEvidence(a,b){return !!a&&!!b&&a.id===b.id&&a.type===b.type&&a.part===b.part&&a.source===b.source&&a.wallC===b.wallC&&a.surface===b.surface&&a.display===b.display&&a.screen===b.screen&&a.contact===b.contact&&a.approx===b.approx&&a.seal===b.seal&&a.hits.length===b.hits.length&&a.hits.every((v,i)=>v.object===b.hits[i].object&&v.point.every((x,j)=>Math.abs(x-b.hits[i].point[j])<1e-6));}
 function apply(){if(dead||!saved||!mount.active)return false;const s=realSurface();if(!s)return false;const gkey=version+'|'+s.key;let a=geometryCache?.key===gkey?geometryCache.value:geometry(pose,s);if(!a)return false;geometryCache={key:gkey,value:a};
  camera.position.copy(a.position);camera.up.copy(a.up);camera.lookAt(a.target);camera.aspect=a.W/a.H;camera.zoom=1;camera.filmOffset=0;camera.fov=a.fov;camera.setViewOffset(a.W,a.H,a.offsetX,a.offsetY,a.W,a.H);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  // A physically blocked inspection keeps navigation, but cannot present
  // new visual evidence or authorize extra parameter edits. Conservative
  // actual scene rays per cup, rechecked with new camera/model/layout.
  if(pose.focus?.type==='section'){const witness=sectionEvidence();visibility={key:'only-current-cut',q:mount.solution,visible:!!witness,witness};return true;}
  const key=[version,s.key,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join('|'),q=mount.solution;
  if(pose.focus){const witness=focusEvidence(visibility?.witness);visibility={key,q,visible:!!witness,witness};return true;}
  if(!visibility||visibility.key!==key||visibility.q!==q){let visible=false;
   for(const id of pose.focus?[pose.focus.id]:['A','B']){
    const obj=pose.focus?.type==='meter'?pose.focus.part:mount.apparatus.cupRoot(id);if(!obj?.visible)continue;const bb=box(obj),m=bb.getCenter(V()),xs=[m.x,bb.min.x+(bb.max.x-bb.min.x)*.25,bb.min.x+(bb.max.x-bb.min.x)*.75];
    sample:for(const x of xs)for(const y of [m.y,bb.min.y+(bb.max.y-bb.min.y)*.35,bb.min.y+(bb.max.y-bb.min.y)*.7]){const n=V(x,y,m.z).project(camera),px=(n.x+1)*a.W/2,py=(1-n.y)*a.H/2;if(px<s.left||px>s.right||py<s.top||py>s.bottom||Math.abs(n.z)>=1)continue;ray.setFromCamera(n,camera);ray.near=camera.near;ray.far=camera.far;const h=mount.pick(ray);if(h?.object.userData.cupId===id&&(pose.focus?.type!=='meter'||h.object.userData.wallMeter)){visible=true;break sample;}}if(visible)break;
   }
   visibility={key,q,visible};
  }
  return true;}
 function hit(e,ticket){const s=realSurface();if(!ticket||!inside(e,s))return null;const x=e.clientX-s.r.left,y=e.clientY-s.r.top;
  ray.setFromCamera({x:x*2/s.r.width-1,y:1-y*2/s.r.height},camera);ray.near=camera.near;ray.far=camera.far;
  return mount.pick(ray);}
 // Both specimens must genuinely contribute current physical source rays.
 // A modeled wet state requires an actual original droplet first hit,
 // never a guessed or hidden symbol. Dry/threshold are model classifications.
 function pairEvidence(q,prior=null){
  if(dead||!mount.active||!q?.ok||saved&&pose.focus)return null;const s=realSurface();if(!s)return null;
  const cast=(point,id,wet)=>{const n=point.clone().project(camera),x=(n.x+1)*s.r.width/2+s.r.left,y=(1-n.y)*s.r.height/2+s.r.top;if(Math.abs(n.z)>=1||!inside({clientX:x,clientY:y},s))return null;
   ray.setFromCamera(n,camera);ray.near=camera.near;ray.far=camera.far;const h=mount.pick(ray);if(h?.object.userData.cupId!==id||wet&&!h.object.userData.wallDrop)return null;
   return Object.freeze({id,name:h.object.name,point:Object.freeze(h.point.toArray()),wallDrop:!!h.object.userData.wallDrop});};
  function find(c){const id=c.id,obj=mount.apparatus.cupRoot(id),drop=obj?.getObjectByName('condensation-cup-droplets-'+id.toLowerCase()),wet=c.state==='droplets';if(!obj?.visible||!drop||drop.visible!==wet)return null;
   const old=prior?.[id.toLowerCase()];if(old?.point?.length===3){const h=cast(V(...old.point),id,wet);if(h)return h;}
   // First prove an exposed cup surface. When a whole cup is behind a
   // true opaque object, stop rather than scanning dozens of hidden beads.
   const bounds=box(obj),m=bounds.getCenter(V());let body=null;
   bodySample:for(const x of [m.x,bounds.min.x+(bounds.max.x-bounds.min.x)*.25,bounds.min.x+(bounds.max.x-bounds.min.x)*.75])for(const y of [m.y,bounds.min.y+(bounds.max.y-bounds.min.y)*.3,bounds.min.y+(bounds.max.y-bounds.min.y)*.7]){const h=cast(V(x,y,m.z),id,false);if(h){body=h;break bodySample;}}
   if(!body||!wet||body.wallDrop)return body;
   if(wet){const meshes=[];drop.traverseVisible(o=>{if(o.isMesh&&o.userData.wallDrop)meshes.push(o);});
    for(const o of meshes){const h=cast(box(o).getCenter(V()),id,true);if(h)return h;}
    for(const o of meshes){const a=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:a.count;for(let i=0;i+2<n;i+=Math.max(3,3*Math.floor(n/8))){const p=V();for(let j=0;j<3;j++)p.add(V().fromBufferAttribute(a,ix?ix.getX(i+j):i+j));p.multiplyScalar(1/3);const h=cast(o.localToWorld(p),id,true);if(h)return h;}}return null;
   }
   return null;
  }
  // When exactly one cup is dry/boundary, check that cheaper exposed source
  // first. Failure of either specimen denies the whole modeled comparison.
  let a,b;if(q.cups[0].state==='droplets'&&q.cups[1].state!=='droplets'){b=find(q.cups[1]);if(!b)return null;a=find(q.cups[0]);}else{a=find(q.cups[0]);if(!a)return null;b=find(q.cups[1]);}
  return a&&b?Object.freeze({surface:s.key,a,b}):null;
 }
 function down(e,ticket){if(press&&press.id!==e.pointerId){cancel();e.preventDefault();return true;}if(dead||!canUse()||!e.isPrimary||e.button!==0||e.buttons!==1||!Number.isFinite(e.timeStamp)||!ticket||!inside(e,realSurface()))return false;
  if(press){cancel();return true;}const h=hit(e,ticket),surface=realSurface();if(!saved&&!h)return false;
  try{region.setPointerCapture(e.pointerId);}catch(_){return false;}if(!region.hasPointerCapture?.(e.pointerId))return false;
  press={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,time:e.timeStamp,near:!!saved,initial:ticket,surfaceKey:surface.key,hit:h,dragged:false};focusRoot?.();e.preventDefault();return true;}
 function move(e){if(!press||press.id!==e.pointerId)return false;const p=press;
  if(!e.isPrimary||e.pointerType!==p.type||e.buttons!==1||!region.hasPointerCapture?.(p.id)||!Number.isFinite(e.timeStamp)||e.timeStamp<p.time||realSurface()?.key!==p.surfaceKey||!inside(e,realSurface())){cancel();e.preventDefault();return true;}
  p.time=e.timeStamp;const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(!p.dragged&&Math.hypot(dx,dy)>6){p.dragged=true;}
  if(p.dragged&&p.near&&saved){const a=e.clientX-p.lastX,b=e.clientY-p.lastY;if(a||b){pose={...pose,yaw:wrap(pose.yaw-a*.55),pitch:phase(pose.pitch+b*.55)};version++;changed();}}
  p.lastX=e.clientX;p.lastY=e.clientY;e.preventDefault();return true;}
 function up(e,ticket,type){if(!press||press.id!==e.pointerId)return false;const p=press,valid=type==='pointerup'&&e.isPrimary&&e.button===0&&e.buttons===0&&e.pointerType===p.type&&region.hasPointerCapture?.(p.id)&&Number.isFinite(e.timeStamp)&&e.timeStamp>=p.time&&realSurface()?.key===p.surfaceKey&&inside(e,realSurface()),drift=Math.hypot(e.clientX-p.x,e.clientY-p.y);
  if(valid&&saved&&p.dragged&&p.near){const dx=e.clientX-p.lastX,dy=e.clientY-p.lastY;if(dx||dy){pose={...pose,yaw:wrap(pose.yaw-dx*.55),pitch:phase(pose.pitch+dy*.55)};version++;changed();}}
  const same=valid&&!p.dragged&&drift<=6&&ticket&&p.initial.parameters===ticket.parameters&&p.initial.scene===ticket.scene&&p.initial.gl===ticket.gl&&p.initial.layout===ticket.layout&&p.initial.world.equals(ticket.world)&&p.initial.lens.equals(ticket.lens),h=same?hit(e,ticket):null;
  cancel();if(h&&p.hit&&h.object===p.hit.object){if(saved&&pose.focus?.type==='section'&&h.object.userData.sectionPart)cutWall();else{const focus=focusFrom(h);if(focus){if(saved)view({focus,zoom:1});else begin(focus);}}}
  e.preventDefault();return true;}
 function key(e,k){if(!saved||!canUse()||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
  const choice={'1':'A-cup','2':'B-cup','3':'A-meter','4':'B-meter'}[k];if(choice&&!e.shiftKey&&!e.repeat&&pose.focus?.type!=='section'){e.preventDefault();chooseSpecimen(choice);return true;}
  if(k==='home'&&pose.focus?.type==='meter'){e.preventDefault();frontView();return true;}
  const next={arrowleft:{yaw:pose.yaw-15},arrowright:{yaw:pose.yaw+15},arrowup:{pitch:pose.pitch+15},arrowdown:{pitch:pose.pitch-15},home:{yaw:0,pitch:12},'+':{zoom:pose.zoom+.15},'=':{zoom:pose.zoom+.15},'-':{zoom:pose.zoom-.15}}[k];if(!next)return false;e.preventDefault();view(next);return true;}
 function wheel(e){if(!saved||!canUse()||!Number.isFinite(e.deltaY))return false;e.preventDefault();view({zoom:pose.zoom-Math.sign(e.deltaY)*.12});return true;}
 function dispose(){if(dead)return;end(false);cancel();dead=true;ui.remove();}
 return Object.freeze({ui,paint,begin,end,apply,cancel,down,move,up,key,wheel,dispose,pairEvidence,sectionEvidence,focusEvidence,sameFocusEvidence,get preparedFocusEvidence(){return saved&&pose.focus&&pose.focus.type!=='section'?visibility?.witness??null:null;},get preparedSectionEvidence(){return saved&&pose.focus?.type==='section'?visibility?.witness??null:null;},get section(){return saved&&pose.focus?.type==='section'?pose.focus:null;},get active(){return !!saved;},get held(){return !!press;},get version(){return saved?version:null;},get observable(){return !saved||visibility?.visible===true;},get pose(){return {...pose};},surface:realSurface,geometry});
}
return Object.freeze({create});
});
