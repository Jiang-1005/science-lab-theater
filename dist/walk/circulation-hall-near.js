/* Same-scene circulation observation. The host registers the genuine fifth
 * station and alone owns walk navigation, ordinary camera and collision hull.
 * No renderer, scene, experimental journal or duplicate science is created. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCirculationHallNear=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...v)=>v.every(Number.isFinite),same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]),shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
const basePose=()=>({azimuth:0,elevation:0}),focusIds=['whole','sample','vessel','valve'],modeIds=['section','exterior','chambers'];
const AORTIC='leftVentricle:aorta';
function install({T,scene,renderer,canvas,root,controlsHost,mount,station,core,session,evidence,orbit,scope,returnFocus,now=()=>performance.now()}={}){
 if(!T?.OrthographicCamera||!scene?.isScene||renderer?.domElement!==canvas||!root||!controlsHost?.ownerDocument||
    !mount?.model?.root||!mount?.placement||!station||!core?.solve||!session?.initial||!session?.reduce||
    !evidence?.render||!orbit?.pose||!orbit?.turn||typeof scope!=='function'||typeof returnFocus!=='function')return null;
 const doc=controlsHost.ownerDocument,V=(...v)=>new T.Vector3(...v),camera=new T.OrthographicCamera(-1,1,1,-1,.002,12),
   anatomy=mount.model.root.getObjectByName('circulation-teaching-model');
 if(!anatomy)return null;
 let state=session.initial({visible:false}),visual={mode:'section',focus:'whole',pose:basePose(),closed:false,restore:null},trial=null,
   near=false,active=false,dead=false,pending=null,receipt=null,gesture=null,message='',evidenceKey=null;
 if(!state?.ok)return null;
 // This callback is deliberately not a substitute registration mechanism.
 // The host must prove the real installed station and current movement hull.
 function eligible(){
   const x=scope(),r=station.door?.rects;
   return !dead&&active&&x?.registered===true&&x.room===station&&x.rects===r&&Array.isArray(r)&&r.includes(mount.placement.rect)&&
     x.atBench===true&&x.inRoom===true&&!x.busy&&!x.hidden&&!x.traveling&&!x.moving&&!x.inspection&&!x.drag&&!x.screenDrag&&x.focused!==false&&
     x.scene===scene&&x.renderer===renderer&&mount.root.parent&&scene.getObjectById(mount.root.id)===mount.root&&shown(mount.root)&&
     finite(x.position?.x,x.position?.z)&&Math.hypot(x.position.x-mount.placement.view.x,x.position.z-mount.placement.view.z)<.251;
 }
 const node=(tag,id,text)=>{const n=doc.createElement(tag);if(id)n.id='circulation-hall-'+id;if(text!==undefined)n.textContent=text;return n;};
 const button=(id,text,fn)=>{const b=node('button',id,text);b.type='button';b.addEventListener('click',fn);return b;};
 const panel=node('section','controls');panel.className='circulation-hall-controls';panel.hidden=true;panel.setAttribute('aria-label','血液循环观察');
 const head=node('div');head.className='circulation-hall-head';const enter=button('near','近看',()=>setNear(!near));head.append(node('strong',null,'血液循环'),enter);
 const read=node('output','reading','等待画面');read.setAttribute('role','status');
 const work=node('div','work');work.hidden=true;
 const row=node('div');row.className='circulation-hall-row';
 const back=button('back','上一步',()=>command('back')),next=button('next','下一步',()=>command('next')),play=button('play','播放',()=>command(state.play.running?'pause':'play'));
 row.append(back,next,play);
 function select(id,label,items,fn,parent){
   const l=node('label',null,label),s=node('select',id);
   for(const [k,v] of items){const op=node('option',null,v);op.value=k;s.append(op);}
   s.addEventListener('change',()=>{if(!fn(s.value))paint();});l.append(s);parent.append(l);return s;
 }
 const focus=select('focus','看',['全图','血样','当前血管','当前瓣叶'].map((n,i)=>[focusIds[i],n]),k=>setFocus(k),row);
 const settings=node('details','settings');settings.append(node('summary',null,'观察设置'));
 const modeRow=node('div');modeRow.className='circulation-hall-row';
 const modes=Object.fromEntries(modeIds.map((k,i)=>[k,button(k,['剖面','外观','四腔'][i],()=>command('mode',k))]));
 const cusp=button('aortic','主动脉瓣',()=>command('aortic'));modeRow.append(...Object.values(modes),cusp);settings.append(modeRow);
 const selectRow=node('div');selectRow.className='circulation-hall-row';
 const start=select('start','起点',core.nodes.map(n=>[n.id,n.label]),k=>command('startAt',k),selectRow),
   filter=select('filter','线路',[['both','全循环'],['pulmonary','肺循环'],['systemic','体循环']],k=>command('settings',{view:k}),selectRow),
   zoom=select('zoom','倍率',[['.75','0.75×'],['1','1×'],['1.5','1.5×'],['2','2×'],['3','3×']],k=>command('settings',{zoom:k}),selectRow),
   speed=select('speed','速度',[['.5','0.5×'],['1','1×'],['1.5','1.5×'],['2','2×']],k=>command('settings',{speed:k}),selectRow);
 const valves=button('valves','瓣膜',()=>command('settings',{showValves:!state.q.params.showValves}));selectRow.append(valves);settings.append(selectRow);
 const views=node('div');views.className='circulation-hall-row';
 for(const [k,v] of [['front','正'],['rear','背'],['top','顶'],['bottom','底']])views.append(button(k,v,()=>viewTo(k)));
 settings.append(views);const reset=button('reset','复原',()=>command('reset'));settings.append(reset);
 const detail=node('details');detail.append(node('summary',null,'核对血流'));
 const proof=node('div','evidence');detail.append(proof);work.append(row,settings,detail);
 panel.append(head,read,work);controlsHost.append(panel);
 const write=(n,v)=>{v=String(v);if(n.textContent!==v)n.textContent=v;},aria=(n,k,v)=>n.setAttribute(k,String(v));
 function viewRect(n){const r=n?.getBoundingClientRect?.();return r&&finite(r.left,r.top,r.right,r.bottom,r.width,r.height)&&r.width>0&&r.height>0?r:null;}
 function surf(){
   if(!eligible()||doc.hidden||doc.visibilityState==='hidden'||canvas.hidden||renderer.domElement!==canvas)return null;
   const gl=renderer.getContext?.(),r=viewRect(canvas),frame=renderer.info?.render?.frame;
   if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!r||r.width<100||r.height<100||
      !Number.isSafeInteger(frame)||canvas.width!==gl.drawingBufferWidth||canvas.height!==gl.drawingBufferHeight||
      !finite(canvas.width,canvas.height)||canvas.width<2||canvas.height<2||renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()===true)return null;
   const p=viewRect(panel),bar=viewRect(root.parentElement?.querySelector?.('.topbar')),key=[r.left,r.top,r.width,r.height,canvas.width,canvas.height,p?.left,p?.top,p?.width,p?.height,bar?.bottom].join('|');
   return {gl,r,frame,key,w:canvas.width,h:canvas.height,p,bar};
 }
 function area(s){
   const r=s.r,p=s.p,b=s.bar;let l=8,t=8,right=r.width-8,bottom=r.height-8;
   if(b&&b.bottom>r.top&&b.top<r.bottom)t=Math.max(t,b.bottom-r.top+6);
   if(p&&p.right>r.left&&p.left<r.right&&p.bottom>r.top&&p.top<r.bottom){
     if(r.width>650&&p.left>r.left+r.width*.48)right=Math.min(right,p.left-r.left-7);
     else if(p.top>r.top+r.height*.28)bottom=Math.min(bottom,p.top-r.top-7);
   }
   return right-l>=105&&bottom-t>=104?{l,t,right,bottom,w:right-l,h:bottom-t}:null;
 }
 const eyeKey=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements,...c.matrixWorldInverse.elements,c.near,c.far];
 function ink(m){return [m.visible,m.colorWrite,m.depthWrite,m.depthTest,m.depthFunc,m.opacity,m.transparent,m.side,m.wireframe,m.alphaTest,m.version,m.color?.getHex(),m.map,m.map?.version];}
 const origin=new WeakMap(),sampleMaterials=new Map();
 anatomy.traverse(o=>{if(o.isMesh&&o.name==='tracked-path-spine'&&!Array.isArray(o.material))sampleMaterials.set(o.material,ink(o.material));});
 function integrity(g){const a=g?.attributes;if(!a?.position?.count)return null;return [g,g.index,g.index?.array,g.index?.version,g.drawRange.start,g.drawRange.count,...Object.keys(a).sort().flatMap(k=>[k,a[k],a[k].array,a[k].version,a[k].count,a[k].itemSize])];}
 function original(o){
   if(!o?.isMesh||!shown(o)||!o.geometry?.attributes?.position?.count||Array.isArray(o.material))return false;
   // Original shape identity, never a similarly named replacement mesh.
   // The active traced sphere can change its original oxygen material.
   const path=origin.get(o);if(!path)return false;
   return same(path.geometry,integrity(o.geometry))&&o.material.visible!==false&&o.material.colorWrite!==false&&o.material.opacity>0&&
     !o.material.wireframe&&o.material.depthTest!==false&&(o.name==='tracked-blood-sample'?
       sampleMaterials.has(o.material)&&same(sampleMaterials.get(o.material),ink(o.material)):o.material===path.material&&same(path.ink,ink(o.material)));
 }
 const targetName=o=>o.isMesh&&(['tracked-blood-sample','vessel-near-wall','vessel-far-wall','myocardium-outer-surface','lumen-interior-wall','real-section-tissue','conceptual-valve-ring','conceptual-leaflet'].includes(o.name)||o.name.startsWith('observed-aortic-cusp-'));
 function register(){anatomy.traverse(o=>{
   if(targetName(o)&&!origin.has(o))origin.set(o,{geometry:integrity(o.geometry),material:o.material,ink:ink(o.material)});
 });}
 function known(){let ok=true;anatomy.traverse(o=>{if(targetName(o)&&!origin.has(o))ok=false;});return ok;}
 register();
 function currentPart(o){const g=o.geometry,m=o.material;return {g,m,geo:integrity(g),ink:ink(m),matrix:o.matrixWorld.clone(),count:g.index?.count??g.attributes.position.count};}
 function samePart(o,p){return !!p&&original(o)&&o.geometry===p.g&&o.material===p.m&&same(p.geo,integrity(o.geometry))&&same(p.ink,ink(o.material))&&p.matrix.equals(o.matrixWorld);}
 const tracked=anatomy.getObjectByName('single-tracked-blood-element'),valveGesture=Symbol('actual valve gesture');
 function modelState(next=state,v=visual,whole=false){
   const mode=whole?'section':v.mode,q=next.q,progress=q.activeInView?next.play.progress:0;
   if(!known()||!mount.prepare({solution:q,mode,progress,aorticClosed:!whole&&v.closed}))return false;
   register();const a=anatomy.userData;
   return a.mode===mode&&a.step===q.params.step&&a.circuit===q.params.view&&
     (mode!=='section'||!q.activeInView||tracked.visible===true&&tracked.userData.edgeId===q.edge.id&&Math.abs(tracked.userData.t-progress)<1e-12);
 }
 const named=(id)=>anatomy.getObjectByName(id);
 function valvesFor(v){
   const parent=named('optional-one-way-valves'),out=[];
   parent?.traverseVisible(o=>{if(o.isMesh&&(/conceptual-leaflet|conceptual-valve-ring|observed-aortic-cusp-/.test(o.name)))out.push(o);});return out;
 }
 function targets(st,v){
   const q=st.q;
   if(v.focus==='sample')return v.mode==='section'&&q.activeInView?[named('tracked-blood-sample')].filter(o=>o&&shown(o)):[];
   if(v.focus==='vessel'){const g=v.mode==='section'&&q.activeInView&&q.edge.circuit!=='heart'&&named('edge:'+q.edge.id);return g?g.children.filter(o=>o.name==='vessel-near-wall'||o.name==='vessel-far-wall'):[];}
   if(v.focus==='valve'){
     if(v.mode!=='section'&&v.mode!=='aortic-window'||!q.edge.valve||!q.visibleValveIds.includes(q.edge.valve))return [];
     const owner=named('valve:'+q.edge.valve),out=[];
     owner?.traverseVisible(o=>{if(o.isMesh&&(o.name==='conceptual-leaflet'||o.name.startsWith('observed-aortic-cusp-')))out.push(o);});return out;
   }
   const shell=named('heart-'+v.mode),out=[];
   shell?.traverseVisible(o=>{if(o.isMesh&&['myocardium-outer-surface','real-section-tissue','lumen-interior-wall'].includes(o.name))out.push(o);});return out;
 }
 function boxes(objects){
   const out=new T.Box3();for(const o of objects){if(!o.geometry.boundingBox||o.name==='tracked-direction-head')o.geometry.computeBoundingBox();out.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}return out;
 }
 function corners(b){const out=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])out.push(V(x,y,z));return out;}
 function fit(st,v,s,ar){
   const ts=targets(st,v).filter(original);if(!ts.length)return null;
   const all=[];anatomy.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count)all.push(o);});
   const b=boxes(all);if(b.isEmpty())return null;
   const frameBox=v.focus==='whole'?b:boxes(ts),target=v.focus==='sample'||v.focus==='vessel'?named('tracked-blood-sample')?.getWorldPosition(V()):frameBox.getCenter(V());
   if(!target||!finite(...target.toArray()))return null;
   const o=orbit.pose(v.pose,[0,0,0],1),d=V(...o.position).transformDirection(mount.rig.matrixWorld),up=V(...o.up).transformDirection(mount.rig.matrixWorld);
   // Camera remains on the observation side of EVERY original visible
   // facet, rather than entering a heart wall to fake a close-up.
   let depth=-Infinity;for(const p of corners(b))depth=Math.max(depth,p.clone().sub(target).dot(d));
   camera.position.copy(target).addScaledVector(d,Math.max(.014,depth+.008));camera.up.copy(up);camera.lookAt(target);camera.updateMatrixWorld(true);
   const horizontal=V().setFromMatrixColumn(camera.matrixWorld,0),vertical=V().setFromMatrixColumn(camera.matrixWorld,1);
   let hx=0,hy=0;
   if(v.focus!=='vessel')for(const p of corners(frameBox)){const x=p.clone().sub(target);hx=Math.max(hx,Math.abs(x.dot(horizontal)));hy=Math.max(hy,Math.abs(x.dot(vertical)));}
   const aspect=ar.w/ar.h,fitHalf=Math.max(hy,hx/aspect)*1.08,
     zoom=st.q.params.zoom,typical=v.focus==='sample'?.085:v.focus==='vessel'?.120:v.focus==='valve'?.055:fitHalf,
     half=v.focus==='whole'?Math.max(.025,fitHalf/zoom):Math.max(.034,fitHalf,typical/zoom),
     unit=2*half/ar.h,dx=ar.l+ar.w/2-s.r.width/2,dy=ar.t+ar.h/2-s.r.height/2;
   camera.left=-unit*(s.r.width/2+dx);camera.right=unit*(s.r.width/2-dx);
   camera.top=unit*(s.r.height/2+dy);camera.bottom=-unit*(s.r.height/2-dy);
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return ts;
 }
 function pointOnScreen(p,cam,s,ar){const n=p.clone().project(cam),x=(n.x+1)*s.r.width/2,y=(1-n.y)*s.r.height/2;
   if(!finite(x,y,n.z)||Math.abs(n.z)>=1||x<ar.l||x>ar.right||y<ar.t||y>ar.bottom)return null;
   const el=doc.elementFromPoint?.(x+s.r.left,y+s.r.top);
   if(el!==canvas&&el!==root)return null;return {x,y,n};
 }
 function opaque(h){
   const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
   return !!(m&&m.visible!==false&&m.depthWrite!==false&&m.depthTest!==false&&!m.transparent&&m.opacity>=.999);
 }
 function occluders(cam,maxDepth=Infinity){
   const out=[],frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),
     dir=cam.getWorldDirection(V()),abs=V(Math.abs(dir.x),Math.abs(dir.y),Math.abs(dir.z)),middle=V(),half=V();
   scene.traverseVisible(o=>{
     const mats=[].concat(o.material??[]),overlay=mats.some(m=>m&&m.visible!==false&&m.colorWrite!==false&&m.depthTest===false&&m.opacity>0);
     if(o.isSprite){if(overlay&&frustum.intersectsSprite(o))out.push({o,overlay:true});return;}
     if(!o.isMesh||!o.geometry?.attributes?.position?.count||!overlay&&mats.every(m=>!m||m.visible===false||m.transparent||!m.depthWrite))return;
     const g=o.geometry;if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();}else if(!g.boundingBox||o.name==='tracked-direction-head')g.computeBoundingBox();
     const box=(o.isInstancedMesh?o.boundingBox:g.boundingBox)?.clone().applyMatrix4(o.matrixWorld);
     if(!box||box.isEmpty()||!frustum.intersectsBox(box))return;
     if(!overlay&&finite(maxDepth)){
       const first=box.getCenter(middle).sub(cam.position).dot(dir)-box.getSize(half).multiplyScalar(.5).dot(abs);
       if(first>maxDepth+1e-6)return;
     }
     out.push({o,box,overlay});
   });return out;
 }
 function clearRay(ray,hit,solids){
   // The actual viewing ray originates in the verified air above this
   // mount, not through its opaque desk or the adjacent botanical beds.
   const p=mount.root.worldToLocal(ray.ray.origin.clone());
   if(ray.camera===camera&&(p.y<.841-1e-6||Math.abs(p.x)>.28+.008||Math.abs(p.z)>.66+.008||p.y>1.83))return false;
   // A separate depth-independent overlay can cover the target even
   // when its nominal z position is farther away. Do not grant through it.
   if(solids.some(({o,box,overlay})=>overlay&&o!==hit.object&&(!box||ray.ray.intersectsBox(box))&&ray.intersectObject(o,false).some(h=>{
     const m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
     if(m?.depthTest!==false||m.visible===false||m.colorWrite===false||!(m.opacity>0))return false;
     const image=m.map?.image;
     if(m.transparent&&h.uv&&image?.getContext&&image.width&&image.height)try{
       const x=Math.max(0,Math.min(image.width-1,Math.floor(h.uv.x*image.width))),
         y=Math.max(0,Math.min(image.height-1,Math.floor((m.map.flipY?1-h.uv.y:h.uv.y)*image.height))),
         a=image.getContext('2d').getImageData(x,y,1,1).data[3]/255*m.opacity;
       if(a<=Math.max(m.alphaTest??0,.04))return false;
     }catch(_){/* unknown overlay is conservatively retained */}
     return true;
   })))return false;
   const far=ray.far;ray.far=hit.distance-1e-6;
   const clear=!solids.some(({o,box})=>box&&o!==hit.object&&ray.ray.intersectsBox(box)&&ray.intersectObject(o,false).some(opaque));
   ray.far=far;return clear;
 }
 const ray=new T.Raycaster();
 function witness(ts,cam,s,ar,v){
   const direction=cam.getWorldDirection(V()),depth=Math.max(...corners(boxes(ts)).map(p=>p.sub(cam.position).dot(direction))),
     solids=occluders(cam,depth),found=new Set(),counts=new Set();let size=0,span=0,vesselWidth=0;
   for(const o of ts){
     const g=o.geometry,p=g.attributes.position,I=g.index,N=I?.count??p.count;
     let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity,good=0,tried=0;
     const sizePoints=v.focus==='whole'?corners(o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox)):
       Array.from({length:p.count},(_,j)=>V().fromBufferAttribute(p,j));
     for(const point of sizePoints){const q=point.applyMatrix4(o.matrixWorld).project(cam),x=(q.x+1)*s.r.width/2,y=(1-q.y)*s.r.height/2;loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y);}
     const extent=Math.min(hiX-loX,hiY-loY);size=Math.max(size,extent);
     if(v.focus==='sample'){
       // Test distributed screen rays, not seven neighbouring pole faces.
       // A mostly hidden marker must not borrow its unoccluded full diameter.
       let l=Infinity,r=-Infinity,b=-Infinity,t=Infinity;
       for(const u of [.12,.31,.50,.69,.88])for(const w of [.12,.31,.50,.69,.88]){
         const x=loX+(hiX-loX)*u,y=loY+(hiY-loY)*w;
         if(x<ar.l||x>ar.right||y<ar.t||y>ar.bottom||![canvas,root].includes(doc.elementFromPoint?.(x+s.r.left,y+s.r.top)))continue;
         ray.setFromCamera({x:x*2/s.r.width-1,y:1-y*2/s.r.height},cam);ray.near=cam.near;ray.far=cam.far;
         const h=ray.intersectObject(o,false)[0];if(!h||!clearRay(ray,h,solids))continue;
         l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);found.add(o);counts.add(Math.round(x)+':'+Math.round(y));
       }
       if(finite(l,r,t,b))span=Math.max(span,Math.min(r-l,b-t));
       continue;
     }
     if(v.focus==='vessel'){
       const n=g.parameters?.radialSegments,stride=n+1,rows=Math.floor(p.count/stride),marker=named('tracked-blood-sample').getWorldPosition(V()),centres=[];
       if(Number.isSafeInteger(n)&&n>=3&&rows>=2&&p.count===rows*stride){
         for(let j=0;j<rows;j++){const a=V();for(let i=0;i<n;i++)a.add(V().fromBufferAttribute(p,j*stride+i).applyMatrix4(o.matrixWorld));centres.push(a.multiplyScalar(1/n));}
         const j=centres.reduce((best,a,i)=>a.distanceToSquared(marker)<centres[best].distanceToSquared(marker)?i:best,0),px=q=>{const a=q.clone().project(cam);return new T.Vector2((a.x+1)*s.r.width/2,(1-a.y)*s.r.height/2);},
           direction=px(centres[Math.min(j+1,rows-1)]).sub(px(centres[Math.max(j-1,0)]));
         if(direction.lengthSq()>1e-8){const across=new T.Vector2(-direction.y,direction.x).normalize(),values=[];
           for(let i=0;i<n;i++)values.push(px(V().fromBufferAttribute(p,j*stride+i).applyMatrix4(o.matrixWorld)).dot(across));
           vesselWidth=Math.max(vesselWidth,Math.max(...values)-Math.min(...values));
         }
       }
     }
     const stride=3*Math.max(1,Math.floor(N/(v.focus==='vessel'?900:240)));
     for(let j=0;j+2<N&&good<7;j+=stride){
       const q=V();for(let k=0;k<3;k++)q.add(V().fromBufferAttribute(p,I?I.getX(j+k):j+k));
       q.multiplyScalar(1/3).applyMatrix4(o.matrixWorld);const scr=pointOnScreen(q,cam,s,ar);if(!scr)continue;
       if(++tried>80)break;
       ray.setFromCamera({x:scr.n.x,y:scr.n.y},cam);ray.near=cam.near;ray.far=cam.far;
       const hit=ray.intersectObject(o,false)[0];if(!hit||!clearRay(ray,hit,solids))continue;
       if(v.focus==='valve'&&mount.intersectValve(ray)?.object!==o)continue;
       found.add(o);good++;counts.add(Math.round(scr.x)+':'+Math.round(scr.y));
     }
   }
   const min=v.focus==='sample'?12:v.focus==='valve'?4:8;
   if(v.focus==='sample'&&(counts.size<9||span<Math.max(8,Math.min(12,.35*size)))||v.focus==='vessel'&&vesselWidth<8)return null;
   return size>=min&&counts.size>=3&&found.size?{required:found,size,visible:counts.size,span,vesselWidth,solids}:null;
 }
 // Only a scoped, exact native primitive for the actual subject can count.
 // Never install a global prototype hook or let a retired borrowed wrapper
 // overwrite a later owner's descriptor.
 const borrowed=new WeakMap(),descriptorSame=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
 function restore(object,name,prior,original,wrapper){
   try{if(object[name]!==wrapper)return false;if(prior)Object.defineProperty(object,name,prior);else if(!Reflect.deleteProperty(object,name))return false;
     return object[name]===original&&descriptorSame(prior,Object.getOwnPropertyDescriptor(object,name));}catch(_){return false;}
 }
 function installOwn(object,name,wrapper){
   const prior=Object.getOwnPropertyDescriptor(object,name),original=object[name];
   const desc=prior&&Object.hasOwn(prior,'value')?{...prior,value:wrapper}:{value:wrapper,writable:true,enumerable:prior?.enumerable??false,configurable:true};
   Object.defineProperty(object,name,desc);if(object[name]!==wrapper)throw Error('lease unavailable');
   return {object,name,prior,original,wrapper};
 }
 function clean(){
   const seen=new Set();for(;;){const fn=renderer.renderBufferDirect,p=borrowed.get(fn);if(!p||p.active)return true;if(seen.has(fn)||!restore(renderer,'renderBufferDirect',p.prior,p.direct,fn))return false;seen.add(fn);}
 }
 function nativeDraw(t,p,call){
   const gl=t.surface.gl,leases=[];let running=true,calls=0,completed=0,ok=true,value,returned=false;
   function check(name,self,a){calls++;try{
     const index=p.g.index,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[index?.array?.BYTES_PER_ELEMENT],
       primitive=index?name==='drawElements'&&a.length===4&&a[1]===p.count&&a[2]===type&&a[3]===0:name==='drawArrays'&&a.length===3&&a[1]===0&&a[2]===p.count,
       vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
     if(self!==gl||a[0]!==gl.TRIANGLES||!primitive||gl!==renderer.getContext()||gl.isContextLost()||renderer.getRenderTarget()!==null||
        gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||!same(Array.from(vp??[]),[0,0,t.surface.w,t.surface.h])||
        !same(Array.from(mask??[]),[true,true,true,true]))ok=false;
     if(gl.isEnabled(gl.SCISSOR_TEST)){const r=gl.getParameter(gl.SCISSOR_BOX);if(!r||r[0]>0||r[1]>0||r[0]+r[2]<t.surface.w||r[1]+r[3]<t.surface.h)ok=false;}
   }catch(_){ok=false;}}
   try{for(const name of ['drawArrays','drawElements']){
     const original=gl[name];if(typeof original!=='function')throw Error('native unavailable');
     const wrapper=function(...args){if(running)check(name,this,args);let done=false;try{const v=Reflect.apply(original,this,args);done=true;return v;}finally{if(running){if(done)completed++;else ok=false;}}};
     leases.push(installOwn(gl,name,wrapper));
   }}catch(_){ok=false;}
   try{value=call();returned=true;}finally{running=false;for(const a of leases.reverse())if(!restore(a.object,a.name,a.prior,a.original,a.wrapper))ok=false;}
   return {value,valid:returned&&ok&&calls===1&&completed===1};
 }
 function execute(t){
   if(!clean()||typeof renderer.renderBufferDirect!=='function')return false;
   const direct=renderer.renderBufferDirect,old=scene.onAfterRender;let active=true,after=0,invalid=false,sceneLease,drawLease,record;
   const wrapper=function(eye,world,g,m,o,group){
     if(!active||pending!==t){if(record&&!record.active&&renderer.renderBufferDirect===wrapper)restore(renderer,'renderBufferDirect',record.prior,direct,wrapper);return Reflect.apply(direct,this,arguments);}
     const p=t.parts.get(o);if(!p)return Reflect.apply(direct,this,arguments);
     const before=renderer.info?.render?.triangles,ok=this===renderer&&world===scene&&eye===t.cam&&g===p.g&&m===p.m&&group==null&&
       renderer.info.render.frame===t.surface.frame+1&&same(t.eye,eyeKey(eye))&&samePart(o,p)&&
       p.g.drawRange.start===0&&p.g.drawRange.count>=p.count&&p.count>0&&p.count%3===0&&Number.isSafeInteger(before)&&!t.submitted.has(o);
     const out=nativeDraw(t,p,()=>Reflect.apply(direct,this,arguments));
     if(ok&&out.valid&&renderer.info.render.triangles-before===p.count/3&&samePart(o,p))t.submitted.add(o);
     else if(t.required.has(o))invalid=true;
     return out.value;
   };
   try{
     drawLease=installOwn(renderer,'renderBufferDirect',wrapper);record={active:true,prior:drawLease.prior,direct};borrowed.set(wrapper,record);
     const post=function(r,w,c){old.call(this,r,w,c);if(active&&this===scene&&r===renderer&&w===scene&&c===t.cam&&same(t.eye,eyeKey(c)))after++;};
     sceneLease=installOwn(scene,'onAfterRender',post);
     renderer.render(scene,t.cam);
   }catch(_){invalid=true;}
   finally{active=false;if(record)record.active=false;
     if(sceneLease&&!restore(sceneLease.object,sceneLease.name,sceneLease.prior,sceneLease.original,sceneLease.wrapper))invalid=true;
     if(drawLease&&!restore(drawLease.object,drawLease.name,drawLease.prior,drawLease.original,drawLease.wrapper))invalid=true;}
   const s=surf();return !invalid&&after===1&&s&&s.gl===t.surface.gl&&s.key===t.surface.key&&s.frame===t.surface.frame+1&&
     subjectCurrent(t)&&same(t.eye,eyeKey(t.cam))&&[...t.required].every(o=>t.submitted.has(o)&&samePart(o,t.parts.get(o)));
 }
 function subjectCurrent(t){return t.subject===anatomy.userData&&t.flow===tracked.userData&&t.markerVisible===tracked.visible&&t.rootMatrix.equals(mount.root.matrixWorld)&&known();}
 function current(){
   const s=surf(),r=receipt;if(s&&r)mount.root.updateWorldMatrix(true,true);
   if(!s||!r||trial||pending||r.state!==state||r.visual!==visual||r.near!==near||r.surface.gl!==s.gl||r.surface.key!==s.key||r.surface.frame!==s.frame||
      !same(r.eye,eyeKey(r.cam))||!subjectCurrent(r)||![...r.required].every(o=>samePart(o,r.parts.get(o))))return false;
   return true;
 }
 function invalidate(){pending=receipt=null;}
 function pauseState(){const p=session.reduce(state,{type:'pause'});if(p.ok)state=p.state;}
 function rollback(text='等待同一画面'){trial=null;invalidate();pauseState();modelState(state,visual,!near);message=text;paint();}
 function prepare(walker,at=now()){
   if(!surf())return null;
   let candidate=trial??{state,visual};
   if(!trial&&near&&state.play.running){if(!current())return null;const r=session.reduce(state,{type:'tick',at,epoch:state.play.epoch});if(r.ok)candidate={state:r.state,visual};}
   if(!modelState(candidate.state,candidate.visual,!near))return null;
   mount.root.updateWorldMatrix(true,true);
   const s=surf();if(!s)return null;const ar=area(s);if(!ar)return null;
   const v=near?candidate.visual:{...candidate.visual,mode:'section',focus:'whole'},cam=near?camera:walker;
   if(!cam?.isCamera)return null;
   const ts=near?fit(candidate.state,v,s,ar):targets(candidate.state,v).filter(original);
   if(!ts?.length)return null;cam.updateMatrixWorld(true);
   const proof=witness(ts,cam,s,ar,v);if(!proof)return null;
   const parts=new Map();for(const o of new Set([...proof.required,...valvesFor(v).filter(original)])){
     const p=currentPart(o);if(p.count>0&&p.count%3===0)parts.set(o,p);
   }
   const handle=F({cam});
   pending={handle,candidate,cam,near,surface:s,eye:eyeKey(cam),rootMatrix:mount.root.matrixWorld.clone(),subject:anatomy.userData,flow:tracked.userData,markerVisible:tracked.visible,parts,required:proof.required,submitted:new Set(),size:proof.size,visible:proof.visible,span:proof.span,vesselWidth:proof.vesselWidth};return handle;
 }
 function draw(handle){
   const t=pending,s=surf();if(s)mount.root.updateWorldMatrix(true,true);
   if(!t||handle!==t.handle||!s||s.frame!==t.surface.frame||s.gl!==t.surface.gl||s.key!==t.surface.key||!subjectCurrent(t)||
      !same(t.eye,eyeKey(t.cam))||![...t.required].every(o=>samePart(o,t.parts.get(o)))){rollback();return false;}
   if(!execute(t)){rollback();return false;}
   state=t.candidate.state;visual=t.candidate.visual;trial=null;pending=null;
   const actual=surf();if(!actual){rollback();return false;}receipt={...t,state,visual,surface:actual};message='';paint();return true;
 }
 function frame(walker,at=now()){
   if(!eligible()){if(active)park();return false;}
   const t=prepare(walker,at);
   if(!t){rollback(near?'当前角度不可读；转动或返回全图':'等待同一画面');return false;}
   return draw(t);
 }
 function activeState(){return eligible()&&near;}
 function paint(){
   panel.hidden=!active;work.hidden=!near;aria(panel,'data-near',near);const ready=current(),q=state.q;enter.disabled=!near&&!ready;write(enter,near?'返回':'近看');
   focus.value=visual.focus;start.value=state.start;filter.value=q.params.view;zoom.value=q.params.zoom===.75?'.75':String(q.params.zoom);speed.value=q.params.speed===.5?'.5':String(q.params.speed);
   for(const n of [next,back,start,filter,zoom,speed,valves,reset,...Object.values(modes),cusp])n.disabled=!near||!ready;
   play.disabled=!near||!ready||visual.focus!=='whole'||visual.mode!=='section';write(play,state.play.running?'暂停':'播放');
   for(const [k,b] of Object.entries(modes))aria(b,'aria-pressed',visual.mode===k);
   cusp.hidden=visual.mode!=='aortic-window'&&!(visual.mode==='section'&&q.activeInView&&q.edge.id===AORTIC&&q.visibleValveIds.includes('aortic'));
   write(cusp,visual.mode==='aortic-window'?(visual.closed?'主动脉瓣·闭':'主动脉瓣·开'):'主动脉瓣');
   aria(valves,'aria-pressed',q.params.showValves);aria(panel,'data-circulation-ready',ready);
   if(ready){write(read,q.current.label+' → '+q.next.label+' · '+core.oxygenLabels[q.edge.oxygen]);
     if(evidenceKey!==q){evidence.render(proof,{solution:q,checked:true});evidenceKey=q;}}
   else {write(read,message||'等待画面');proof.replaceChildren();evidenceKey=null;}
 }
 function stopGesture(){const g=gesture;gesture=null;if(g)try{if(root.hasPointerCapture?.(g.id))root.releasePointerCapture(g.id);}catch(_){}}
 function setNear(v){
   if(v?near||!current():!near)return false;
   stopGesture();trial=null;invalidate();pauseState();near=v;
   visual={mode:'section',focus:'whole',pose:basePose(),closed:false,restore:null};modelState(state,visual,!near);message='';returnFocus();paint();return true;
 }
 function setFocus(k){
   if(!activeState()||!focusIds.includes(k))return false;
   const next={...visual,focus:k},q=state.q;
   if(k!=='whole'&&(!current()||!q.activeInView||k==='vessel'&&q.edge.circuit==='heart'||k==='valve'&&(!q.edge.valve||!q.visibleValveIds.includes(q.edge.valve))||k!=='valve'&&visual.mode!=='section'))return false;
   stopGesture();trial=null;invalidate();pauseState();visual=next;message='';paint();return true;
 }
 function viewTo(k){if(!activeState())return false;const poses={front:basePose(),rear:{azimuth:180,elevation:0},top:{azimuth:0,elevation:90},bottom:{azimuth:0,elevation:-90}};
   if(!poses[k])return false;stopGesture();trial=null;invalidate();pauseState();visual={...visual,pose:poses[k]};message='';paint();return true;}
 function turn(dx,dy){if(!activeState()||!finite(dx,dy))return false;trial=null;invalidate();pauseState();visual={...visual,pose:orbit.turn(visual.pose,dx,dy)};message='';paint();return true;}
 function command(k,value,authority){
   if(!activeState())return false;
   if(k==='pause'){trial=null;pauseState();invalidate();message='';paint();return true;}
   if(!current())return false;
   let v={...visual},next=state,result,action;
   if(k==='mode'){
     if(!modeIds.includes(value))return false;result=session.reduce(state,{type:'pause'});v={...v,mode:value,pose:v.restore??v.pose,focus:'whole',closed:false,restore:null};
   }else if(k==='aortic'){
     if(!state.q.activeInView||state.q.edge.id!==AORTIC||!state.q.visibleValveIds.includes('aortic')||!['section','aortic-window'].includes(v.mode))return false;
     result=session.reduce(state,{type:'pause'});
     v=v.mode==='aortic-window'?{...v,closed:!v.closed}:{...v,restore:v.pose,pose:mount.model.aorticView(),mode:'aortic-window',focus:'valve',closed:false};
   }else{
     if(k==='play'){if(v.focus!=='whole'||v.mode!=='section')return false;action={type:'play',at:now()};}
     else if(k==='settings')action={type:'settings',patch:value};
     else if(k==='startAt')action={type:k,node:value};
     else if(k==='inspectValve'){if(authority!==valveGesture)return false;action={type:k,id:value};}
     else if(['next','back','reset'].includes(k))action={type:k};
     else return false;
     result=session.reduce(state,action);
     if(result.ok&&['next','back','reset','startAt','inspectValve'].includes(k)){
       v={...v,mode:'section',pose:v.restore??v.pose,restore:null,closed:false};
       if(k==='reset')v={mode:'section',focus:'whole',pose:basePose(),closed:false,restore:null};
     }
   }
   if(!result?.ok)return false;next=result.state;
   if(v.mode==='aortic-window'&&(!next.q.activeInView||next.q.edge.id!==AORTIC||!next.q.visibleValveIds.includes('aortic')))v={...v,mode:'section',pose:v.restore??v.pose,restore:null,closed:false,focus:'whole'};
   if(v.focus!=='whole'&&(!next.q.activeInView||v.focus==='vessel'&&next.q.edge.circuit==='heart'||v.focus==='valve'&&(!next.q.edge.valve||!next.q.visibleValveIds.includes(next.q.edge.valve))))v={...v,focus:'whole'};
   trial={state:next,visual:v};stopGesture();invalidate();message='';paint();return true;
 }
 function pick(x,y){
   if(!activeState()||!current()||state.play.running)return null;const r=receipt,s=r.surface,ar=area(s),rx=x-s.r.left,ry=y-s.r.top;
   if(!ar||!finite(x,y)||rx<ar.l||rx>ar.right||ry<ar.t||ry>ar.bottom||![canvas,root].includes(doc.elementFromPoint?.(x,y)))return null;
   ray.setFromCamera({x:rx*2/s.r.width-1,y:1-ry*2/s.r.height},r.cam);ray.near=r.cam.near;ray.far=r.cam.far;
   const h=mount.intersectValve(ray);return h&&r.submitted.has(h.object)&&samePart(h.object,r.parts.get(h.object))&&clearRay(ray,h,occluders(r.cam,h.distance+.01))?h:null;
 }
 function pointerDown(e){
   if(!near)return false;if(gesture){if(e.pointerId!==gesture.id)stopGesture();return true;}
   if(!activeState()||!current()||e.isPrimary!==true||!['mouse','pen','touch'].includes(e.pointerType)||e.button!==0||e.buttons!==1||
      !finite(e.pointerId,e.clientX,e.clientY,e.timeStamp)||![canvas,root].includes(doc.elementFromPoint?.(e.clientX,e.clientY)))return true;
   const hit=pick(e.clientX,e.clientY);
   try{root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
   gesture={id:e.pointerId,type:e.pointerType,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,t:e.timeStamp,slop:e.pointerType==='touch'?7:3,hit,old:receipt,moved:false};return true;
 }
 function coalesced(e,g,ending=false){
   let samples=[];try{samples=e.getCoalescedEvents?.()??[];if(!Array.isArray(samples))return false;}catch(_){return false;}
   // A fast movement away and back can have an innocuous final point.
   // It still is an orbit, never a valve tap.
   let time=g.t;
   for(const p of [...samples,e]){
     if(p.pointerId!==g.id||p.pointerType!==g.type||p.isPrimary!==true||!finite(p.clientX,p.clientY,p.timeStamp)||p.timeStamp<time||
        (p===e&&ending?p.buttons!==0:p.buttons!==1))return false;
     time=p.timeStamp;if(Math.hypot(p.clientX-g.startX,p.clientY-g.startY)>g.slop){g.moved=true;g.hit=null;}
   }
   g.t=time;return true;
 }
 function pointerMove(e){
   if(!near)return false;const g=gesture;if(!g||e.pointerId!==g.id)return true;
   if(!activeState()||!root.hasPointerCapture(g.id)||!coalesced(e,g)){stopGesture();return true;}
   if(g.moved){const dx=e.clientX-g.x,dy=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;g.hit=null;if(dx||dy)turn(-dx*.55,dy*.55);}return true;
 }
 function pointerEnd(e,type='pointerup'){
   if(!near)return false;const g=gesture;if(!g||e.pointerId!==g.id)return true;
   const clean=type==='pointerup'&&coalesced(e,g,true);
   const h=clean&&g.hit&&!g.moved&&e.button===0&&root.hasPointerCapture(g.id)&&g.old.state===state&&g.old.visual===visual&&receipt&&same(g.old.eye,receipt.eye)?pick(e.clientX,e.clientY):null;
   stopGesture();if(h&&h.object===g.hit?.object){if(h.id==='aortic-cusp')command('aortic');else command('inspectValve',h.id,valveGesture);}return true;
 }
 function activate(){if(dead)return false;active=true;if(!eligible()){active=false;paint();return false;}const r=session.reduce(state,{type:'visibility',visible:true});if(r.ok)state=r.state;modelState(state,visual,true);paint();return true;}
 function park(){stopGesture();trial=null;invalidate();const r=session.reduce(state,{type:'visibility',visible:false});if(r.ok)state=r.state;
   active=false;near=false;visual={mode:'section',focus:'whole',pose:basePose(),closed:false,restore:null};modelState(state,visual,true);message='';paint();}
 function key(e){if(!near)return false;if(e.key==='Escape'){setNear(false);e.preventDefault?.();return true;}const p={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]}[e.key];
   if(!p)return false;turn(...p);e.preventDefault?.();return true;}
 function dispose(){if(dead)return;park();dead=true;panel.remove();}
 paint();
 return F({panel,activate,park,dispose,prepare,draw,frame,current,setNear,setFocus,viewTo,turn,command,pick,pointerDown,pointerMove,pointerEnd,key,
   get near(){return near;},get needsFrame(){return !current()||state.play.running||!!trial;},get snapshot(){return F({state,visual:F({...visual,pose:F({...visual.pose}),restore:visual.restore?F({...visual.restore}):null}),near,ready:current(),size:receipt?.size??0,visible:receipt?.visible??0,span:receipt?.span??0,vesselWidth:receipt?.vesselWidth??0});}});
}
return F({install});
});
