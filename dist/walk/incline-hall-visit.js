/* A local walk/visit of the actual original wood incline. This phase only
 * enters and inspects the original source with the same physical hall camera,
 * exact solver inputs, committed virtual timeline and actual stable model comparison. */
(function(g,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallVisit=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const within=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const shown=o=>!!o&&(()=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;})();
const same=(a,b)=>a?.length===b?.length&&a?.every((v,i)=>v===b[i]);
function install({T,scene,mount,prism,lens,circuit,buoy,pendulum,cart,renderer,canvas,root,controlsHost,radius=.38,core,nearFactory,parametersFactory,clockFactory,motionControlsFactory,recordsFactory,scope,requestRoute,returnFocus}={}){
 const d=root?.ownerDocument,hall=mount?.table?.root?.parent,peers=[prism,lens,circuit?.station,buoy?.station,pendulum?.station,cart?.station];let q=mount?.initialSolution;
 if(!T?.Raycaster||!d||!controlsHost||!root.parentElement||!mount?.healthy()||!hall||!within(hall,scene)||!q?.ok||renderer?.domElement!==canvas||
    !core?.commit||!nearFactory?.create||!parametersFactory?.create||!clockFactory?.create||!motionControlsFactory?.create||!recordsFactory?.create||!recordsFactory?.eligible||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function'||peers.some(r=>!r||r.door!==prism.door))return null;
 const clock=clockFactory.create(q);if(!clock)return null;
 const model=mount.model,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),world=()=>mount.anchor.getWorldPosition(V());
 const stage=F({root:mount.table.root,anchor:mount.anchor,getWorldAnchor:world});
 const station={name:prism.name,stationId:'physics-incline',labName:'斜面木箱',stage,anchor:mount.anchor,stationObject:mount.table.root,
   get door(){return prism.door;},view:mount.seat,approach:[],benchReach:p=>point(p)&&dist(p,mount.seat)<.43,narrowFov:76,transactionalTransfer:true,
   get pitch(){const p=world();return Math.atan2(p.y-1.65,dist(p,mount.seat));}};
 const refs=new Map([station,...peers].map(r=>[r,{root:r.stage.root,parent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}]));
 const names=['inclined-board-solid','box-body','release-handbar'];const watched=names.map(n=>model.roots.map(r=>r.getObjectByName(n)).find(Boolean));
 const ballast=model.ballastParts??[],allWatched=[...watched,...ballast],extra=f=>model.ballastFor?.(f.solution)??null;
 const caps=['release-thumb-cap','release-thumb-mark'].map(n=>model.arm.getObjectByName(n));
 if([...allWatched,...caps].some(o=>!o?.isMesh||!within(o,mount.carrier))||caps.some(o=>!model.releasePick.has(o)))return null;
 let dead=false,active=false,parked=false,home=null,ticket=null,receipt=null,viewFrame=null,image=false,pending=null,staged=null,press=null,forceWanted=false;
 const remembered=new Map(),ray=new T.Raycaster();
 const target=o=>{
   const g=o.geometry,a=g.attributes.position,i=g.index,N=i?.count??a.count,samples=[];
   for(let j=0;j<N;j+=3){const v=[0,1,2].map(k=>V().fromBufferAttribute(a,i?i.getX(j+k):j+k));samples.push(v[0].add(v[1]).add(v[2]).multiplyScalar(1/3));}
   return {o,samples};};const targets=allWatched.map(target),capTargets=caps.map(target).map(({o,samples})=>({o,samples:samples.length>32?Array.from({length:32},(_,i)=>samples[Math.floor(i*(samples.length-1)/31)]):samples}));
 const hooks=[...allWatched,...caps].map(o=>{const old=o.onAfterRender,hook=function(draw,origin,cam,...args){old?.call(this,draw,origin,cam,...args);
   if(ticket&&draw===renderer&&origin===scene&&cam===ticket.camera&&shown(o)&&within(o,mount.carrier))ticket.drawn.add(o);};o.onAfterRender=hook;return {o,old,hook};});
 const el=(tag,id,txt)=>{const n=d.createElement(tag);if(id)n.id=id;if(txt!=null)n.textContent=txt;return n;};
 const btn=(id,label,action)=>{const n=el('button',id,label);n.type='button';n.addEventListener('click',()=>{if(!n.hidden&&!n.disabled)action();});return n;};
 const panel=el('section','incline-hall-controls');panel.hidden=true;panel.setAttribute('aria-label','斜面木箱原模型');
 const head=el('div',null);head.className='incline-hall-row';const title=el('strong',null,'斜面木箱');const back=btn('incline-hall-return','返回上一个实验台',()=>go(home));head.append(title,back);
 const status=el('small','incline-hall-status','等待实际画面');status.setAttribute('role','status');
 const toggle=btn('incline-hall-near','自由观察',()=>near.active?leaveNear():enterNear());head.insertBefore?.(toggle,back);if(!head.contains(toggle))head.append(toggle);
 const forceButton=btn('incline-hall-vectors','受力',()=>{forceWanted=!forceWanted;sync();});forceButton.hidden=true;forceButton.setAttribute('aria-label','受力图示开关，同一屏幕牛顿标尺');forceButton.setAttribute('aria-pressed','false');head.append(forceButton);
 const views=el('div','incline-hall-views');views.hidden=true;
 const buttons={};for(const [k,label,f] of [['all','全台',()=>orient({focus:null,zoom:1})],['front','正',()=>{cancelPress();rollback();paramCancel();revoke();const ok=near.front();returnFocus();return ok;}],['top','顶',()=>orient({pitch:90})],['bottom','底',()=>orient({pitch:-90})],['minus','−',()=>orient({zoom:near.look.zoom-.15})],['plus','+',()=>orient({zoom:near.look.zoom+.15})]]){buttons[k]=btn('incline-hall-'+k,label,f);views.append(buttons[k]);}
 const near=nearFactory.create({T,mount,region:root,camera:scope().camera,scene,document:d});if(!near)return null;
 // The original control rail remains outside the single scrollable detail body.
 const body=el('div','incline-hall-scrollbody');body.append(head,views);
 const motionUI=motionControlsFactory.create({d,parent:body,actionsHost:panel,sample:()=>clock.sample,command:(kind,value)=>command(kind,value),can:kind=>can(kind)});if(!motionUI){near.end();return null;}
 const recordUI=recordsFactory.create({d,parent:body,canRecord:()=>!!recordCurrent(),witness:()=>recordWitness(),canOpen:()=>canCompare(),onChange:()=>{revoke();sync();},returnFocus});if(!recordUI){near.end();return null;}
 const params=parametersFactory.create({d,core,parent:body,getQ:()=>q,canEdit:()=>authority(),request:next=>request(next)});if(!params){near.end();return null;}body.append(status);panel.append(body);controlsHost.append(panel);
 const forceSvg=d.createElementNS('http://www.w3.org/2000/svg','svg');forceSvg.id='incline-hall-force-diagram';forceSvg.hidden=true;forceSvg.setAttribute('hidden','');forceSvg.setAttribute('role','img');forceSvg.setAttribute('aria-label','当前真实模型受力图示');forceSvg.setAttribute('data-force-state','off');root.append(forceSvg);
 const entry=btn('physics-incline-entry','斜面实验台',()=>go(station));entry.hidden=true;entry.disabled=true;root.parentElement.append(entry);
 function mounted(r){const f=refs.get(r);return !dead&&!!f&&within(hall,scene)&&r.stage?.root===f.root&&r.anchor===f.anchor&&f.root.parent===f.parent&&f.anchor.parent===f.anchorParent&&shown(f.root)&&shown(f.anchor)&&within(f.root,hall)&&within(f.anchor,hall);}
 function connected(a,b){return a===station&&peers.includes(b)||b===station&&peers.includes(a);}
 function healthy(a=null,b=null){const ok=!dead&&mount.healthy()&&mounted(station)&&watched.every(o=>shown(o)&&within(o,mount.carrier)&&scene.getObjectById(o.id)===o)&&ballast.every(o=>within(o,mount.carrier)&&scene.getObjectById(o.id)===o)&&peers.every(r=>mounted(r)&&r.door===station.door);return ok&&(!a&&!b||connected(a,b)&&mounted(a)&&mounted(b)&&a.door===b.door);}
 function free(p,hull){return point(p)&&hull?.classify(p)==='inside'&&!hull.rects.some(a=>p.x>a.minX-radius-.04+1e-8&&p.x<a.maxX+radius+.04-1e-8&&p.z>a.minZ-radius-.04+1e-8&&p.z<a.maxZ+radius+.04-1e-8);}
 function context(){const gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
     ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return null;return {gl,seq};}
 function scopeOK(s,allowMenu=false){return healthy()&&!parked&&!!context()&&s?.inRoom&&!s.hidden&&(!s.busy||allowMenu===true&&s.menu===true)&&!s.traveling&&!s.inspection&&!s.optical&&!s.drag&&!s.screenDrag&&!s.moving&&s.focused!==false&&s.renderer===renderer&&s.scene===scene&&mounted(s.room);}
 // Menu exception authorizes only a local collision-checked walk/return; never a source receipt.
 function canRoute(menu=false){const s=scope();if(menu===true&&(pending||staged||recordUI.open||params.draft||params.requested))return false;return !near.active&&!image&&!press&&scopeOK(s,menu)&&free(s.position,s.room.door);}
 function validSeat(){const s=scope();return active&&!panel.hidden&&scopeOK(s)&&s.room===station&&s.atBench&&station.benchReach(s.position);}
 function stateMatches(f=clock.sample){const z=f.solution,held=f.stage==='ready',push=held?0:.019;return model.board.rotation.z===z.rad&&model.crate.position.x===model.reach-f.travel*model.dTravel&&model.arm.rotation.y===(held?0:Math.PI/2)&&caps[0].position.y===.329-push&&caps[1].position.y===.3606-push&&watched.every(o=>shown(o)&&within(o,mount.carrier))&&(!model.ballastMatches||model.ballastMatches(z));}
 function rectangle(n){const r=n?.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?{left:r.left,top:r.top,right:r.left+r.width,bottom:r.top+r.height,width:r.width,height:r.height}:null;}
 function area(){if(!validSeat()||root.hidden||canvas.hidden||panel.hidden||root.isConnected===false||canvas.isConnected===false||panel.isConnected===false)return null;
   const s=scope(),c=context(),r=rectangle(root),cr=rectangle(canvas),p=rectangle(panel),bar=rectangle(root.parentElement.querySelector('.topbar'));
   if(!c||!s.camera?.isCamera||!r||!cr||!p||!bar||r.left!==cr.left||r.top!==cr.top||r.width!==cr.width||r.height!==cr.height||r.width<280||r.height<260)return null;
   const win=d.defaultView,vv=win?.visualViewport;
   if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
   for(const n of [root,canvas,panel]){const cs=win?.getComputedStyle?.(n);if(cs&&(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0))return null;}
   const px=c.gl.drawingBufferWidth/r.width,py=c.gl.drawingBufferHeight/r.height;if(![px,py].every(Number.isFinite)||Math.min(px,py)<.5||Math.abs(px/py-1)>.035)return null;
   return {...c,r,p,bar,camera:s.camera,key:[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,canvas.width,canvas.height,c.gl.drawingBufferWidth,c.gl.drawingBufferHeight].join('|')};}
 const pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&shown(o)&&!o.userData.decoration&&m?.visible!==false&&!m?.transparent&&m?.depthWrite!==false&&m?.colorWrite!==false;};
 function hitPoint(o,lp,cam,s,meshes){const w=o.localToWorld(lp.clone()),p=w.clone().project(cam);if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)return null;
   const x=s.r.left+(1+p.x)*s.r.width/2,y=s.r.top+(1-p.y)*s.r.height/2;
   if([s.p,s.bar].some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))return null;
   if(typeof d.elementFromPoint==='function'){const el=d.elementFromPoint(x,y);if(el!==root&&el!==canvas)return null;}
   ray.setFromCamera({x:p.x,y:p.y},cam);ray.near=cam.near;ray.far=Math.min(cam.far,w.clone().sub(ray.ray.origin).dot(ray.ray.direction)+.04);
   const h=ray.intersectObjects(meshes,false).find(solid);return h?.object===o?F({name:o.name,point:F(h.point.toArray()),local:lp,screen:F([x,y])}):null;}
 const actualMeshes=()=>{const a=[];scene.traverseVisible(o=>{if(o.isMesh&&!o.userData.decoration)a.push(o);});return a;};
 // This is a quantitative screen-space free-body diagram, not another
 // 3D object or renderer: each direction is the projection of the
 // original world force at the original crate centre; all lengths share
 // one linear CSS-pixel/Newton ruler. Perspective foreshortening is not
 // used as a force magnitude. A nearly unresolvable direction is omitted.
 const forceRay=new T.Raycaster(),svgNS='http://www.w3.org/2000/svg';
 const svgNode=(name,attrs={},text=null)=>{const n=d.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==null)n.textContent=text;return n;};
 const forceFmt=v=>v===0?'0':Math.abs(v)<.0005?v.toExponential(2):v.toFixed(3).replace(/\.?0+$/,'');
 function clearForce(reason='await-frame'){
   if(!forceSvg.hidden||forceSvg.childNodes?.length||forceSvg.children?.length)forceSvg.replaceChildren();
   forceSvg.hidden=true;forceSvg.setAttribute('hidden','');for(const k of ['data-frame','data-px-per-n','data-stage','data-origin','data-omitted'])forceSvg.removeAttribute(k);forceSvg.setAttribute('data-force-state',reason);
 }
 function forceSpecs(f){
   const z=f.solution,s=Math.sin(z.rad),c=Math.cos(z.rad),held=f.stage==='ready',onlyLatch=held&&z.paramsExact.ms==='0';
   return [{key:'G',label:'G',color:'#a64232',n:z.G,envelope:z.G,dir:V(0,-1,0)},
     {key:'N',label:'N',color:'#275d99',n:z.N,envelope:z.N,dir:V(-s,c,0)},
     {key:held?(onlyLatch?'R':'H'):'F',label:held?(onlyLatch?'R':'约束'):'f',color:held?'#9c5e24':'#21765e',n:held?z.par:z.F,envelope:Math.max(z.par,z.F),dir:V(c,s,0)}];
 }
 function foldFrame(r,a){
   if(!matches(r,a)||!authority()||receipt!==r)return false;
   scene.updateMatrixWorld(true);a.camera.updateMatrixWorld(true);
   if(!matches(r,a)||!stateMatches(r.sample))return false;
   // Intervening real solids can appear even before the next RAF.
   const meshes=actualMeshes();
   for(const v of r.source.filter(x=>names.slice(0,2).includes(x.name)||x.name===extra(r.sample)?.name)){
     const o=allWatched.find(o=>o.name===v.name),lp=o?.worldToLocal(V(...v.point));
     if(!o||!lp)return false;
     const h=hitPoint(o,lp,a.camera,a,meshes);
     if(!h||h.point.some((n,i)=>Math.abs(n-v.point[i])>1e-8)||h.screen.some((n,i)=>Math.abs(n-v.screen[i])>1e-6))return false;
   }
   return meshes;
 }
 function point2(v,a){const p=v.clone().project(a.camera);
   if(![p.x,p.y,p.z].every(Number.isFinite)||Math.abs(p.z)>=1)return null;
   return [(1+p.x)*a.r.width/2,(1-p.y)*a.r.height/2];}
 function centerSeen(w,p,a,meshes){
   if(!p||!screen({clientX:a.r.left+p[0],clientY:a.r.top+p[1]},a))return false;
   const z=w.clone().project(a.camera);forceRay.setFromCamera({x:z.x,y:z.y},a.camera);
   forceRay.near=a.camera.near;forceRay.far=Math.min(a.camera.far,w.clone().sub(forceRay.ray.origin).dot(forceRay.ray.direction)+.04);
   const h=forceRay.intersectObjects(meshes,false).find(solid);
   return !!h&&within(h.object,model.crate);
 }
 const containsRect=(r,p)=>p[0]>=r.left&&p[0]<=r.right&&p[1]>=r.top&&p[1]<=r.bottom;
 const overlapRect=(a,b,pad=0)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
 const rectAt=(x,y,w,h)=>({left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2});
 function segmentNear(a,b,r,pad=0){let lo=0,hi=1;
   for(const [x,u,min,max] of [[a[0],b[0]-a[0],r.left-pad,r.right+pad],[a[1],b[1]-a[1],r.top-pad,r.bottom+pad]]){
     if(Math.abs(u)<1e-10){if(x<min||x>max)return false;continue;}
     const p=(min-x)/u,z=(max-x)/u;lo=Math.max(lo,Math.min(p,z));hi=Math.min(hi,Math.max(p,z));if(lo>hi)return false;
   }return true;}
 const insideRect=(outer,inner)=>inner.left>=outer.left&&inner.right<=outer.right&&inner.top>=outer.top&&inner.bottom<=outer.bottom;
 function roomFor(p,unit,r){const limits=[];for(const [v,x,min,max] of [[unit[0],p[0],r.left,r.right],[unit[1],p[1],r.top,r.bottom]]){if(v>1e-9)limits.push((max-x)/v);else if(v< -1e-9)limits.push((min-x)/v);}return Math.min(...limits);}
 // Uniform scale throughout the force group; use the same upslope
 // envelope before/after release so the force switch itself cannot
 // secretly enlarge the remaining arrow.
 function forceDrawing(r,a,meshes){
   const f=r.sample,z=f.solution,surf=near.surface(a),center=model.crate.localToWorld(V(0,model.centreOfMassY?.(z)??.53,0)),p0=point2(center,a);
   if(!surf||!centerSeen(center,p0,a,meshes))return null;
   const safe={left:surf.left+7,right:surf.right-7,top:surf.top+7,bottom:surf.bottom-7};
   if(!containsRect(safe,p0))return null;
   const localCenter=mount.carrier.worldToLocal(center.clone()),defs=forceSpecs(f).map(o=>{
     const end=point2(mount.carrier.localToWorld(localCenter.clone().add(o.dir)),a);
     const d0=end?[end[0]-p0[0],end[1]-p0[1]]:null,n=d0?Math.hypot(...d0):0;
     return {...o,unit:n>=1.35?[d0[0]/n,d0[1]/n]:null,viewUnitPx:n};
   });
   const rulerN=[.5,1,2.5,5].find(n=>z.G<=n)??Math.ceil(z.G/10)*10,
     nominal=Math.min(126,(safe.right-safe.left)*.42,(safe.bottom-safe.top)*.48)/rulerN;
   const pxPerN=Math.min(nominal,...defs.filter(o=>o.unit&&o.envelope>0).map(o=>roomFor(p0,o.unit,safe)/o.envelope));
   if(!Number.isFinite(pxPerN)||pxPerN<=0)return null;
   const arrows=[],omitted=[];
   for(const o of defs){
     if(o.n===0){omitted.push(o.key+':zero');continue;}
     if(!o.unit||o.n*pxPerN<4){omitted.push(o.key+':unresolved');continue;}
     const tip=[p0[0]+o.unit[0]*pxPerN*o.n,p0[1]+o.unit[1]*pxPerN*o.n];
     if(!containsRect(safe,tip)){omitted.push(o.key+':outside');continue;}
     arrows.push({...o,tip,len:pxPerN*o.n});
   }
   if(!arrows.length)return null;
   const made=[],labels=[],occupied=[rectAt(p0[0],p0[1],9,9)];
   const freeLabel=r0=>insideRect(safe,r0)&&occupied.every(b=>!overlapRect(b,r0,2))&&arrows.every(o=>!segmentNear(p0,o.tip,r0,5));
   const caption=f.stage==='ready'?(z.paramsExact.ms==='0'?'锁止：R 是挡杆推力':'锁止：约束为挡杆与静摩擦的沿面总合力，不能拆成已知单力'):(z.slides?'松手后滑动：f 是动摩擦':'松手后静止：f 是实际静摩擦');
   made.push(svgNode('title',{},'受力图示：方向为当前真实三维模型投影；长度按同一屏幕牛顿标尺（非透视几何物长）。'+caption+'。'+defs.map(x=>x.label+' '+forceFmt(x.n)+' N').join('；')));
   made.push(svgNode('circle',{cx:p0[0],cy:p0[1],r:2.7,fill:'#fffdf0',stroke:'#35545a','stroke-width':1.25,'data-force-origin':'true'}));
   for(const o of arrows){
     const [u,v]=o.unit,side=[-v,u],h=Math.min(8.4,o.len*.52),half=Math.min(2.15,Math.max(.9,o.len*.16)),wide=Math.min(4.2,Math.max(half,h*.55));
     const at=(x,y)=>[p0[0]+u*x+side[0]*y,p0[1]+v*x+side[1]*y];
     const path=[at(0,-half),at(o.len-h,-half),at(o.len-h,-wide),o.tip,at(o.len-h,wide),at(o.len-h,half),at(0,half)];
     made.push(svgNode('path',{d:path.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ')+'Z',fill:o.color,stroke:'#fffaf0','stroke-width':Math.min(1.5,o.len*.25),'stroke-linejoin':'round','paint-order':'stroke',
       'data-force':o.key,'data-newtons':o.n,'data-start':p0.join(','),'data-end':o.tip.join(','),'data-project-unit':o.unit.join(','),'data-screen-length':o.len,'data-world-direction':o.dir.toArray().join(',')}));
   }
   // The visible linear scale repeats the same numerical ruler used by
   // every arrow. If no safe slot exists, omit the scale graphic rather
   // than put it on top of a true force; the diagram metadata remains.
   const scaleForce=rulerN*.5,scaleLen=scaleForce*pxPerN,scaleText=forceFmt(scaleForce)+' N',sw=scaleText.length*6.9+scaleLen+14,sh=17;
   let legend=null;
   if(scaleLen>=6)for(const [x,y] of [[safe.left+sw/2+2,safe.bottom-sh/2-2],[safe.left+sw/2+2,safe.top+sh/2+2],[safe.right-sw/2-2,safe.bottom-sh/2-2],[safe.right-sw/2-2,safe.top+sh/2+2]]){
     const b=rectAt(x,y,sw,sh);if(freeLabel(b)){legend=b;occupied.push(b);break;}
   }
   if(legend){const x=legend.left+5,y=(legend.top+legend.bottom)/2,g0=svgNode('g',{'data-force-ruler':scaleForce,'data-ruler-length':scaleLen});
     g0.append(svgNode('rect',{x:legend.left,y:legend.top,width:sw,height:sh,rx:4,fill:'#fffdf2','fill-opacity':.94,stroke:'#a4b3a5','stroke-width':.7}),
       svgNode('path',{d:'M'+x+' '+y+'h'+scaleLen+' M'+x+' '+(y-3)+'v6 M'+(x+scaleLen)+' '+(y-3)+'v6',stroke:'#374f52','stroke-width':1.35,fill:'none'}),
       svgNode('text',{x:x+scaleLen+5,y:y+3.7,fill:'#25464b','font-size':11,'font-family':'ui-monospace,monospace','font-weight':650},scaleText));made.push(g0);}
   for(const o of arrows){
     const tag=o.label+' '+forceFmt(o.n)+' N',w=Array.from(tag).reduce((sum,ch)=>sum+(/[\u4e00-\u9fff]/.test(ch)?12:7.1),10),h=17,[ux,uy]=o.unit,possible=[];
     for(const d1 of [1,.6,1.8])for(const [tx,ty] of [[ux,uy],[-uy,ux],[uy,-ux],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
       const x=o.tip[0]+tx*(w/2+5)*d1,y=o.tip[1]+ty*(h/2+5)*d1;possible.push(rectAt(x,y,w,h));}
     const b=possible.find(freeLabel);if(!b)continue;occupied.push(b);labels.push(o.key);
     const g0=svgNode('g',{'data-force-label':o.key,'data-label-rect':[b.left,b.top,b.right,b.bottom].join(',')});
     g0.append(svgNode('rect',{x:b.left,y:b.top,width:w,height:h,rx:4,fill:'#fffdf1','fill-opacity':.96,stroke:o.color,'stroke-opacity':.72,'stroke-width':.9}),
       svgNode('text',{x:(b.left+b.right)/2,y:b.top+12,fill:o.color,'font-size':11,'font-family':'ui-monospace,monospace','font-weight':700,'text-anchor':'middle'},tag));made.push(g0);
   }
   return {made,caption,arrows,omitted,labels,pxPerN,rulerN,legend:!!legend,p0,defs};
 }
 function syncForce(){
   forceButton.hidden=!near.active||recordUI.open;forceButton.disabled=!near.active||!validSeat()||recordUI.open;
   forceButton.setAttribute('aria-pressed',String(forceWanted));
   if(!forceWanted){forceButton.title='受力图示：方向取真实三维投影；长度共用屏幕牛顿标尺。';clearForce('off');return;}
   if(!authority()||press||params.draft||params.requested){forceButton.title='等待当前可见、已提交的板和木箱；旧画面不显示受力。';clearForce('await-frame');return;}
   const r=receipt,a=area(),meshes=a&&foldFrame(r,a);
   if(!meshes){clearForce('stale-source');return;}
   const d0=forceDrawing(r,a,meshes);
   if(!d0||!matches(r,a)||receipt!==r){forceButton.title='真实质心或受力方向不可见，转回全台查看；不绘制透视假箭头。';clearForce('occluded-or-unresolved');return;}
   const f=r.sample;
   forceSvg.setAttribute('viewBox','0 0 '+a.r.width+' '+a.r.height);forceSvg.setAttribute('data-force-state','active');forceSvg.setAttribute('data-frame',r.seq);
   forceSvg.setAttribute('data-stage',f.stage);forceSvg.setAttribute('data-px-per-n',d0.pxPerN);forceSvg.setAttribute('data-origin',d0.p0.join(','));forceSvg.setAttribute('data-omitted',d0.omitted.join('|'));
   forceSvg.setAttribute('aria-label','同一屏幕牛顿标尺受力示意。'+d0.caption+'。'+d0.defs.map(x=>x.label+' '+forceFmt(x.n)+' 牛').join('；')+'。方向是实际三维投影，长度不是透视物长。');
   forceButton.title=d0.caption+'；方向取真实投影，箭头长度共用屏幕牛顿标尺，不按透视缩短。'+(d0.omitted.length?'零力、过短或不可分辨方向不画。':'');
   forceSvg.replaceChildren(...d0.made);forceSvg.hidden=false;forceSvg.removeAttribute('hidden');
 }
 function visibility(cam,s,previous=null,f=clock.sample){const meshes=actualMeshes(),results=[];
   for(let i=0;i<targets.length;i++){const {o,samples}=targets[i];if(ballast.includes(o)&&o!==extra(f))continue;let p=null;
     if(previous){const old=previous.find(x=>x.name===o.name);if(old)p=hitPoint(o,old.local,cam,s,meshes);}
     else {const cached=remembered.get(o);if(cached)p=hitPoint(o,cached,cam,s,meshes);if(!p)for(const lp of samples){p=hitPoint(o,lp,cam,s,meshes);if(p)break;}}
     if(!p){continue;}remembered.set(o,p.local);results.push(p);
   }return !near.active&&!physicalSource(results,f)?null:F(results);}
 function capEvidence(cam,s,prior=null){const meshes=actualMeshes(),out=[];
   for(const {o,samples} of capTargets){let x=null;if(prior){const v=prior.find(v=>v.name===o.name);if(v)x=hitPoint(o,v.local,cam,s,meshes);}
     else{const cached=remembered.get(o);if(cached)x=hitPoint(o,cached,cam,s,meshes);if(!x)for(const lp of samples){x=hitPoint(o,lp,cam,s,meshes);if(x)break;}}
     if(x){remembered.set(o,x.local);out.push(x);}}
   return F(out);}
 function matches(r,a=area()){return !!r&&!!a&&a.gl===r.gl&&a.seq===r.seq&&a.key===r.key&&a.camera===r.camera&&same(pose(a.camera),r.pose)&&r.version===(near.active?near.version:null);}
 function current(){if(!receipt)return false;const ok=matches(receipt)&&receipt.solution===q&&receipt.sample===clock.sample&&stateMatches()&&!pending;if(!ok){receipt=null;clock.park();}return ok;}
 function viewCurrent(){if(!viewFrame)return false;const a=area(),ok=matches(viewFrame,a)&&viewFrame.solution===q&&viewFrame.sample===clock.sample&&stateMatches()&&!pending;if(!ok){viewFrame=null;clock.park();}return ok;}
 function physicalSource(points,f=clock.sample){return [...names.slice(0,2),...(extra(f)?[extra(f).name]:[])].every(name=>points?.some(x=>x.name===name));}
 function authority(){return near.active&&!recordUI.open&&current()&&physicalSource(receipt.source)&&!pending;}
 function canCompare(){return near.active&&validSeat()&&!pending&&!press&&clock.sample.stage!=='run';}
 function recordCurrent(){const f=clock.sample;if(!authority()||recordUI.open||pending||press||params.draft||!recordsFactory.eligible(f)||receipt.source.length!==names.length+(extra(f)?1:0)||receipt.sample!==f||!motionUI.current(f)||!params.current(f))return null;return receipt;}
 function recordWitness(){const x=recordCurrent(),s=area();if(!x||!s)return null;
   const invalidate=()=>{revoke();sync();return null;};
   // Just before a deliberate record, test the same actual submitted
   // source rays against current real mesh/world and UI state again.
   // A changed opaque object, layout or source identity cannot reuse an
   // earlier good frame's geometry claim or shown numbers.
   scene.updateMatrixWorld(true);s.camera.updateMatrixWorld(true);if(!current()||receipt!==x)return invalidate();
   const meshes=actualMeshes();for(const v of x.source){const o=allWatched.find(z=>z.name===v.name);if(!o)return invalidate();
     const lp=o.worldToLocal(V(...v.point)),h=hitPoint(o,lp,s.camera,s,meshes);
     if(!h||h.point.some((n,i)=>Math.abs(n-v.point[i])>1e-8)||h.screen.some((n,i)=>Math.abs(n-v.screen[i])>1e-6))return invalidate();}
   return recordCurrent()===x?x:invalidate();}
 function rollback(){if(staged||pending){const f=clock.sample;model.sync(f.solution,f.travel,f.stage);}staged=null;pending=null;clock.park();}
 function queue(next,kind){if(!next||pending)return false;pending={q:next.solution,frame:next,kind,lease:receipt};revoke();return true;}
 function request(next){if(!authority()||!next?.ok)return false;return queue(clock.action('params',next),'params');}
 function latchSeen(){return authority()&&(receipt.source.some(v=>v.name===names[2])||receipt.caps?.length>0);}
 function can(kind){const f=clock.sample;if(!near.active||!validSeat()||press||recordUI.open)return false;
   if(pending){const l=pending.lease;return kind==='seek'&&pending.kind==='seek'&&!staged&&l?.sample===f&&matches(l)&&stateMatches(f);}
   if(kind==='toggle'&&f.stage==='run')return true; // stop even when view is occluded
   if(!authority()||params.draft)return false;
   if(kind==='toggle')return f.stage!=='ready'||latchSeen();
   if(kind==='seek')return f.stage!=='ready'&&f.solution.slides;
   return kind==='speed'||kind==='reset';}
 function command(kind,value){if(!can(kind))return false;
   if(kind==='seek'&&pending?.kind==='seek'){const next=clock.action('seek',value);if(!next)return false;pending={...pending,frame:next};return true;}
   if(kind==='toggle'&&clock.sample.stage==='run'){
     if(!clock.halt())return false;revoke();sync();return true; // same exact already committed physical pose
   }
   return queue(clock.action(kind,value),kind);}
 function capHit(h){return !!h&&caps.includes(h.object)&&receipt?.caps?.some(x=>x.name===h.object.name);}
 function liftHit(h){return ['ready','rest'].includes(clock.sample.stage)&&authority()&&!params.draft&&h?.object.parent===model.board&&model.board.worldToLocal(h.point.clone()).x>=5.90;}
 function enterNear(focus=null){if(!validSeat()||!current()||near.active||!near.begin(focus))return false;revoke();image=true;root.classList.add('incline-hall-near');returnFocus();sync();return true;}
 function leaveNear(focus=true){if(!near.active)return false;recordUI.close(false);cancelPress();rollback();paramCancel();near.end();root.classList.remove('incline-hall-near');revoke();if(focus)returnFocus();sync();return true;}
 function paramCancel(){params.cancel();}
 function orient(p){if(!near.active||!validSeat())return false;cancelPress();rollback();paramCancel();revoke();const ok=near.view(p);returnFocus();sync();return ok;}
 function screen(e,a=area()){if(!e||!a||![e.clientX,e.clientY].every(Number.isFinite))return false;const x=e.clientX,y=e.clientY;
   if(x<a.r.left||x>=a.r.right||y<a.r.top||y>=a.r.bottom||[a.p,a.bar].some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))return false;
   const el=d.elementFromPoint?.(x,y);return !el||el===root||el===canvas;}
 function pointerRay(e,a=area()){if(!screen(e,a))return null;ray.setFromCamera({x:2*(e.clientX-a.r.left)/a.r.width-1,y:1-2*(e.clientY-a.r.top)/a.r.height},a.camera);ray.near=a.camera.near;ray.far=a.camera.far;return ray;}
 function hit(e,a=area()){const rr=pointerRay(e,a);return rr?.intersectObjects(actualMeshes(),false).find(solid)??null;}
 function part(h){if(!h||!within(h.object,mount.carrier))return null;return within(h.object,model.crate)?model.crate:within(h.object,model.arm)?model.arm:within(h.object,model.board)?model.board:null;}
 function localRay(){return ray.ray.clone().applyMatrix4(mount.carrier.matrixWorld.clone().invert());}
 function cancelPress(){const p=press;if(!p)return false;press=null;if(p.kind==='lift')near.release();if(root.hasPointerCapture?.(p.id))try{root.releasePointerCapture(p.id);}catch(_){}root.style.cursor='';return true;}
 function pointerDown(e){if(press&&press.id!==e.pointerId){cancelPress();rollback();paramCancel();revoke();e.preventDefault();return true;}
   if(!near.active||!validSeat()||!viewCurrent()||press||!e.isPrimary||e.button!==0||e.buttons!==1||e.ctrlKey||e.altKey||e.metaKey||!Number.isFinite(e.timeStamp))return false;
   const a=area();if(!screen(e,a))return false;const h=hit(e,a),pick=part(h),ph=pose(a.camera);let lift=null;
   const latch=clock.sample.stage==='ready'&&can('toggle')&&capHit(h);
   if(!latch&&liftHit(h)){
     const lr=localRay(),v=mount.carrier.worldToLocal(h.point.clone()),hinge=model.board.position;
     if(Math.abs(lr.direction.z)>=.30&&near.hold(a))lift={plane:new T.Plane(new T.Vector3(0,0,1),-v.z),anchor:Math.atan2(v.y-hinge.y,v.x-hinge.x)/Math.PI*180,start:q.params.angle,exact:q.paramsExact.angle};
   }
   try{root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture?.(e.pointerId)){if(lift)near.release();return false;}}catch(_){if(lift)near.release();return false;}
   press={kind:latch?'latch':lift?'lift':'orbit',lift,id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,time:e.timeStamp,key:a.key,pose:ph,part:pick,cap:latch?h.object:null,sample:clock.sample,moved:false};
   clock.park();clearForce('gesture');root.style.cursor=latch?'pointer':lift?'grabbing':'move';returnFocus();e.preventDefault();return true;}
 function validPress(e,p,up=false){const a=area();return !!a&&a.key===p.key&&validSeat()&&near.active&&e.isPrimary&&e.pointerType===p.type&&(!up||e.button===0)&&e.buttons===(up?0:1)&&root.hasPointerCapture?.(p.id)&&Number.isFinite(e.timeStamp)&&e.timeStamp>=p.time&&screen(e,a)&&
   ((p.kind!=='lift'&&p.kind!=='latch')||same(pose(a.camera),p.pose));}
 function liftMove(e,p){if(!authority()||params.draft||pending||!pointerRay(e))return false;const v=localRay().intersectPlane(p.lift.plane,V()),h=model.board.position;if(!v||Math.hypot(v.x-h.x,v.y-h.y)<.2)return false;
   const raw=p.lift.start+Math.atan2(v.y-h.y,v.x-h.x)/Math.PI*180-p.lift.anchor,ang=Math.abs(raw-p.lift.start)<1e-6?p.lift.exact:String(Math.round(10*Math.max(0,Math.min(50,raw)))/10);
   if(ang===q.paramsExact.angle)return true;const next=core.commit(q,{angle:ang});return next.ok&&request(next.solution);}
 function pointerMove(e){const p=press;if(!p||e.pointerId!==p.id){if(!p&&near.active&&viewCurrent()&&e.pointerType!=='touch'&&e.buttons===0){const h=hit(e);root.style.cursor=clock.sample.stage==='ready'&&can('toggle')&&capHit(h)?'pointer':liftHit(h)&&Math.abs(localRay().direction.z)>=.30?'ns-resize':'move';}return false;}if(!validPress(e,p)){cancelPress();rollback();paramCancel();revoke();e.preventDefault();return true;}
   p.time=e.timeStamp;const drift=Math.hypot(e.clientX-p.x,e.clientY-p.y);
   if(p.kind==='latch'){if(drift>6||!current()||clock.sample!==p.sample||hit(e)?.object!==p.cap){cancelPress();rollback();revoke();}e.preventDefault();return true;}
   if(!p.moved&&drift>(p.kind==='lift'?1.4:6))p.moved=true;
   if(p.moved&&p.kind==='lift')liftMove(e,p);else if(p.moved){const x=e.clientX-p.lastX,y=e.clientY-p.lastY;near.view({yaw:near.look.yaw-x*.55,pitch:near.look.pitch+y*.55});revoke();}
   p.lastX=e.clientX;p.lastY=e.clientY;e.preventDefault();return true;}
 function pointerEnd(e,type){const p=press;if(!p||e.pointerId!==p.id)return false;const ok=type==='pointerup'&&validPress(e,p,true),drift=Math.hypot(e.clientX-p.x,e.clientY-p.y);
   if(p.kind==='latch'){const fire=ok&&drift<=6&&current()&&clock.sample===p.sample&&capHit(hit(e))&&hit(e)?.object===p.cap;
     cancelPress();if(fire)command('toggle');else{rollback();revoke();}e.preventDefault();return true;}
   if(ok&&p.kind==='lift'&&drift>1.4&&!pending)liftMove(e,p);
   const focus=ok&&!p.moved&&drift<=6&&viewCurrent()&&same(pose(area().camera),p.pose)&&part(hit(e))===p.part?p.part:null;
   cancelPress();if(focus)orient({focus,zoom:1});else if(!ok){rollback();paramCancel();revoke();}
   e.preventDefault();return true;}
 function key(e,k){if(!near.active&&!image)return false;if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
   if(k==='escape'){if(press){cancelPress();rollback();revoke();}else leaveNear();e.preventDefault();return true;}
   if(near.active&&validSeat()&&!e.altKey&&!e.ctrlKey&&!e.metaKey){const p=near.look,next={arrowleft:{yaw:p.yaw-15},arrowright:{yaw:p.yaw+15},arrowup:{pitch:p.pitch+15},arrowdown:{pitch:p.pitch-15},'+':{zoom:p.zoom+.15},'=':{zoom:p.zoom+.15},'-':{zoom:p.zoom-.15}}[k];if(next){orient(next);e.preventDefault();return true;}if(k==='home'){cancelPress();rollback();revoke();near.front();e.preventDefault();return true;}}
   if(['w','a','s','d','e','home','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)){e.preventDefault();return true;}return false;}
 function wheel(e){if(!near.active||!validSeat()||!Number.isFinite(e.deltaY))return false;if(!press)orient({zoom:near.look.zoom-Math.sign(e.deltaY)*.12});e.preventDefault();return true;}
 function sync(){const s=scope(),show=scopeOK(s)&&peers.includes(s.room)&&free(s.position,s.room.door);if(!show&&d.activeElement===entry)returnFocus();entry.hidden=!show;entry.disabled=!show;
   back.hidden=near.active;back.disabled=!canRoute()||s.room!==station||!home||!healthy(station,home);
   toggle.textContent=near.active?'返回漫游':'自由观察';toggle.setAttribute('aria-pressed',String(near.active));toggle.disabled=!validSeat()||!near.active&&!current();views.hidden=!near.active;
   for(const [k,b] of Object.entries(buttons))b.disabled=!near.active||!validSeat()||!!press||k==='minus'&&near.look.zoom<=.72||k==='plus'&&near.look.zoom>=1.65;
   const seen=current(),loaded=!!extra(clock.sample),full=seen&&receipt.source.length===names.length+(loaded?1:0);
   const canPredict=seen&&physicalSource(receipt.source);
   const text=full?'已看到原斜面模型':canPredict?'板与木箱可见；挡杆未见':near.active&&viewCurrent()?(loaded?'未同时看到板、木箱及配重；可转回全台':'未同时看到板与木箱；可转回全台'):'等待实际画面';if(status.textContent!==text)status.textContent=text;
   params.sync(near.active&&!recordUI.open,!!canPredict,!!pending,clock.sample);motionUI.sync(near.active&&!recordUI.open,!!canPredict,pending?.kind??null);recordUI.sync(near.active);syncForce();}
 function revoke(park=true){ticket=null;receipt=null;viewFrame=null;clearForce('await-frame');if(park)clock.park();}
 function suspend(){recordUI.close(false);cancelPress();rollback();paramCancel();if(near.active){near.end();root.classList.remove('incline-hall-near');}revoke();sync();}
 function park(){parked=true;suspend();}function resume(){parked=false;suspend();}function adjustLayout(){suspend();}
 function setVisible(yes){if(!yes)suspend();revoke();active=!!yes;panel.hidden=!yes;sync();}
 station.controls=F({element:panel,setVisible});station.cancelBenchAction=suspend;
 function activate(){const s=scope();if(!healthy()||s.room!==station||!s.atBench){setVisible(false);return false;}parked=false;setVisible(true);return true;}
 function updateNav(){if(!validSeat()){if(near.active||press||pending)suspend();else revoke();}sync();}
 function go(to){const s=scope();if(!canRoute()||!healthy(s.room,to))return false;
   if(!requestRoute(to))return false;revoke();returnFocus();return true;}
 function onTransfer(a,b){if(b===station&&peers.includes(a))home=a;}
 function nearPeer(r,p){if(!healthy()||!mounted(r)||!free(p,r.door))return null;
   if(peers.includes(r)&&station.benchReach(p))return station;
   return r===station&&home&&healthy(r,home)&&dist(p,home.view)<.40?home:null;}
 function plan(from,to,p){if(!healthy(from,to)||!free(p,from.door))return null;const r=mount.plan(p,to.view);return r?r.slice():null;}
 function prepare(camera,now=d.defaultView?.performance?.now?.()){
   const prior=near.active&&current()&&physicalSource(receipt.source)&&!press;if(!prior)clock.park();
   const offered=pending?.frame??(prior?clock.advance(now):null),f=offered??clock.sample,z=f.solution;
   revoke(false);const s=area();if(!s||camera!==s.camera){rollback();sync();return null;}
   if(offered){staged=f;if(!model.sync(z,f.travel,f.stage)){rollback();sync();return null;}}
   if(near.active&&!near.apply(s,z,f)){rollback();sync();return null;}
   if(!stateMatches(f)){rollback();sync();return null;}scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   const seen=visibility(camera,s,null,f);if(!seen||offered&&!physicalSource(seen,f)){rollback();if(near.active)near.apply(s,q,clock.sample);sync();return null;}
   const cap=near.active&&f.stage==='ready'&&physicalSource(seen,f)?capEvidence(camera,s):F([]);
   ticket={camera,pose:F(pose(camera)),s,seen,cap,z,frame:f,offered,now,version:near.active?near.version:null,drawn:new Set()};return ticket;}
 function prepareNear(now){return near.active?prepare(scope().camera,now):null;}
 function ordinaryDraw(gl,seq){if(near.active||!image)return false;const c=context();if(!c||c.gl!==gl||c.seq!==seq+1||!(renderer.info?.render?.triangles>0))return false;image=false;sync();return true;}
 function present(t){const s=area();if(!t||t!==ticket||!s||s.camera!==t.camera||s.gl!==t.s.gl||s.seq!==t.s.seq+1||s.key!==t.s.key||!same(pose(s.camera),t.pose)||
   !(renderer.info?.render?.triangles>0)||!stateMatches(t.frame)||t.version!==(near.active?near.version:null)||!t.seen.every(x=>t.drawn.has(allWatched.find(o=>o.name===x.name)))){cancelPress();rollback();revoke();sync();return false;}
   const after=visibility(s.camera,s,t.seen,t.frame);if(!after||after.length!==t.seen.length||after.some((v,i)=>v.name!==t.seen[i].name||v.point.some((x,j)=>Math.abs(x-t.seen[i].point[j])>1e-8))){cancelPress();rollback();revoke();sync();return false;}
   if(t.offered){if(!physicalSource(after,t.frame)||staged!==t.frame||pending&&pending.frame!==t.frame||!clock.commit(t.frame)){rollback();revoke();sync();return false;}q=t.z;pending=null;staged=null;}
   const actualCaps=near.active&&clock.sample.stage==='ready'&&t.cap.length?capEvidence(s.camera,s,t.cap).filter(v=>t.drawn.has(caps.find(o=>o.name===v.name))&&t.cap.some(old=>old.name===v.name&&old.point.every((x,j)=>Math.abs(x-v.point[j])<=1e-8))):[];
   const base={solution:q,sample:clock.sample,gl:s.gl,seq:s.seq,key:s.key,camera:s.camera,pose:t.pose,version:t.version,measurement:false};
   if(near.active){image=true;viewFrame=F(base);}
   const witness=v=>F({name:v.name,point:v.point,screen:v.screen});
   receipt=after.length?F({...base,source:F(after.map(witness)),caps:F(actualCaps.map(witness))}):null;ticket=null;
   clock.observe(t.now,near.active&&physicalSource(after)&&!press);sync();return true;}
 function dispose(){if(dead)return false;suspend();dead=true;active=false;for(const {o,old,hook} of hooks)if(o.onAfterRender===hook)o.onAfterRender=old;forceSvg.remove();panel.remove();entry.remove();return true;}
 return F({station,healthy,mounted,connected,canRoute,plan,nearPeer,onTransfer,activate,updateNav,prepare,prepareNear,present,ordinaryDraw,suspend,park,resume,adjustLayout,dispose,key,wheel,pointerDown,pointerMove,pointerEnd,blocksCanvas:()=>near.active||image||!!press,
   get near(){return near.active;},get image(){return image;},get look(){return near.look;},get solution(){return q;},get sample(){return clock.sample;},get rows(){return recordUI.rows;},get pending(){return pending?.q??null;},get viewFrame(){return viewCurrent()?viewFrame:null;},get home(){return home;},get receipt(){return current()?receipt:null;}});
}
return F({install});
});
