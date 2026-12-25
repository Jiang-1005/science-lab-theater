(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceGalvanicHall=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),fields=['zinc','copper','load','internal'];
const dims=freeze({x:2.65,z:-1.15,width:1.55,depth:1.04,deck:.89,scale:.075});
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:4,useGrouping:false}),number=n=>Number.isFinite(n)?fmt.format(n):'—';
const live=n=>{for(let p=n;p;p=p.parent)if(!p.visible)return false;return true;};
function session(core,initialMotion=true){
 let state;const defaults=()=>core.solve({...core.defaults,wire:false});
 const draft=q=>freeze(Object.fromEntries(fields.map(k=>[k,q.paramsExact[k]])));
 function publish(q,{motion,probe,dirty=false,values=draft(q),error=''}={}){return state=freeze({solution:q,motion,probe,dirty,values,error});}
 publish(defaults(),{motion:initialMotion,probe:null});
 function action(k,v){
  const s=state,q=s.solution,opts={motion:s.motion,probe:s.probe,dirty:s.dirty,values:s.values};
  if(k==='draft'&&fields.includes(v?.field))return publish(q,{...opts,dirty:true,values:freeze({...s.values,[v.field]:String(v.value)})});
  if(k==='reset')return publish(defaults(),{motion:s.motion,probe:s.probe});
  if(k==='return')return s.probe===null?s:publish(q,{...opts,probe:null});
  if(k==='apply'){
   const next=core.solve({...q.paramsExact,...s.values});
   return next.ok?publish(next,{motion:s.motion,probe:s.probe}):publish(q,{...opts,dirty:true,error:next.message});
  }
  if(s.dirty)return s;
  if(k==='motion')return publish(q,{...opts,motion:!s.motion});
  if(k==='meter')return publish(q,{...opts,probe:s.probe===null?'cu':null});
  if(k==='reverse'||k==='probe-cu'||k==='probe-zn'){
   if(!s.probe)return s;
   const p=k==='reverse'?(s.probe==='cu'?'zn':'cu'):k.slice(6);
   return p===s.probe?s:publish(q,{...opts,probe:p});
  }
  let next;
  if(k==='wire'||k==='bridge')next=core.solve({...q.paramsExact,[k]:!q.params[k]});
  else if(k==='load-more'||k==='load-less'){
   const old=q.paramsExact.load,[whole,frac]=old.split('.'),n=Number(whole)+(k==='load-less'?-1:1),
    load=n<1?'1':n>=30?'30':String(n)+(frac?'.'+frac:'');
   if(load===old)return s;
   next=core.solve({...q.paramsExact,load});
  }
  return next?.ok?publish(next,{motion:s.motion,probe:s.probe}):s;
 }
 return freeze({getState:()=>state,dispatch:action});
}
function controls(parent,onAction){
 const d=parent.ownerDocument,el=d.createElement('section'),main=d.createElement('div'),near=d.createElement('div'),reads=d.createElement('div'),switches=d.createElement('div'),details=d.createElement('details'),summary=d.createElement('summary'),form=d.createElement('form'),status=d.createElement('p'),probeValue=d.createElement('output'),buttons={},outputs={},inputs={};
 el.className='galvanic-hall-controls';el.hidden=true;el.setAttribute('aria-label','锌铜原电池虚拟实验');main.className='gc-hall-main';near.className='gc-hall-near';reads.className='gc-hall-readings';switches.className='gc-hall-actions';details.className='gc-hall-details';summary.textContent='浓度与电阻';form.noValidate=true;status.className='gc-hall-note';status.setAttribute('role','status');
 function output(k,title){const row=d.createElement('div'),label=d.createElement('span'),value=d.createElement('output');label.textContent=title;value.textContent='—';value.setAttribute('data-galv-reading',k);row.append(label,value);reads.append(row);outputs[k]=value;}
 for(const [k,title]of [['emf','理论电动势'],['current','稳态电流'],['voltage','负载电压']])output(k,title);
 function addButton(host,k,text){const b=d.createElement('button');b.type='button';b.textContent=text;b.setAttribute('data-galv-action',k);b.addEventListener('click',()=>onAction(k));host.append(b);buttons[k]=b;return b;}
 addButton(switches,'wire','外导线');addButton(switches,'bridge','盐桥');addButton(switches,'meter','测负载');
 const motion=addButton(switches,'motion','方向动效');
 for(const [k,title]of [['zinc','Zn²⁺ 模型浓度'],['copper','Cu²⁺ 模型浓度'],['load','外接负载 Ω'],['internal','模型内阻 Ω']]){
  const label=d.createElement('label'),input=d.createElement('input');input.type='text';input.setAttribute('inputmode','decimal');input.setAttribute('data-galv-field',k);label.textContent=title;
  input.addEventListener('input',()=>onAction('draft',{field:k,value:input.value}));label.append(input);form.append(label);inputs[k]=input;
 }
 addButton(form,'apply','应用参数');addButton(form,'reset','恢复示例');form.addEventListener('submit',e=>{e.preventDefault();onAction('apply');});details.append(summary,form);
 main.append(reads,switches,details,status);
 addButton(near,'return','返回电池台');addButton(near,'reverse','对调表笔');probeValue.setAttribute('data-galv-reading','meter');probeValue.setAttribute('aria-live','polite');probeValue.textContent='—';near.append(probeValue);near.hidden=true;el.append(main,near);parent.append(el);
 let ready=false,s=null,isNear=false;
 function locks(){
  const clean=!s?.dirty;for(const k of ['wire','bridge','meter','motion','reverse'])buttons[k].disabled=!ready||!clean;
  buttons.apply.disabled=!ready;buttons.reset.disabled=!ready;
  buttons.return.disabled=!isNear;
 }
 function setNear(v){isNear=!!v;near.hidden=!isNear;main.hidden=isNear;el.setAttribute('data-galv-near',String(isNear));locks();}
 function invalidate(){ready=false;for(const o of Object.values(outputs))o.textContent='—';probeValue.textContent='—';status.textContent='';locks();}
 function publish(state){
  if(ready&&s===state)return;
  s=state;ready=true;const q=s.solution,shown=number(q.emf),std=number(q.theory.standardEMF);
  outputs.emf.textContent=(shown===std&&q.theory.emfShift!==0?(q.theory.emfShift>0?'略高于 ':'略低于 ')+q.theory.standardEMF.toFixed(2):shown)+' V';
  outputs.current.textContent=(q.conducting?number(q.current):'0')+' A';
  outputs.voltage.textContent=q.conducting?number(q.readings.loadVoltage)+' V':'未取得读数';
  for(const k of ['wire','bridge']){const b=buttons[k];b.textContent=(k==='wire'?'外导线':'盐桥')+' '+(q.params[k]?'接通':'断开');b.setAttribute('aria-pressed',String(q.params[k]));}
  motion.setAttribute('aria-pressed',String(s.motion));
  if(s.probe){const v=q.readings.loadVoltage;probeValue.textContent=q.conducting&&Number.isFinite(v)?(s.probe==='cu'?'+':'−')+Math.abs(v).toFixed(3)+' V':'未取得读数';}
  const off=q.status==='wire-open'?'外导线断开 · 无持续电流':q.status==='bridge-open'?'盐桥移出 · 无持续电流':'两路均断 · 无持续电流';
  status.textContent=s.error|| (s.dirty?'草稿未应用，通路已锁定。':q.conducting?'方向：电子 Zn→Cu · 电流 Cu→Zn · 阴离子→Zn · 阳离子→Cu · '+Number(q.steady.loadPower.toPrecision(5))+'\u00a0W':off);
  for(const k of fields)if(inputs[k].value!==s.values[k])inputs[k].value=s.values[k];
  locks();
 }
 function setVisible(v){el.hidden=!v;if(!v){setNear(false);invalidate();}}
 invalidate();return freeze({element:el,update:publish,setVisible,setNear,invalidate});
}
function routes({door,filter,titration,station,scene,roots,motion,bounds,radius,extra=null}){
 const own=new Map([[filter,roots[0]],[titration,roots[1]],[station,roots[2]],...(extra?[[extra,extra.stationObject]]:[])]),same=door.rects,V=door.toWorld,S=V(1.5,.06),F=V(1.5,1.85),J=V(0,1.85),W=titration.arrive[0],P=[J,W,F,S,V(0,2.55),V(-3.97,2.20),V(-3.97,-2.08)];
 const installed=r=>own.has(r)&&r.door===door&&door.rects===same&&own.get(r)?.parent&&scene.getObjectById(own.get(r).id)===own.get(r)&&r.anchor?.isObject3D&&scene.getObjectById(r.anchor.id)===r.anchor&&live(own.get(r))&&live(r.anchor);
 function clear(a,b){if(!point(a)||!point(b)||door.classify(a)!=='inside'||door.classify(b)!=='inside')return false;
  const n=Math.max(1,Math.ceil(dist(a,b)/.035));let curr=a;
  for(let k=1;k<=n;k++){const q={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n},p=motion.step(curr,{dx:q.x-curr.x,dz:q.z-curr.z},same,bounds,radius);if(dist(p,q)>1e-7||door.classify(p)!=='inside')return false;curr=p;}return true;}
 const connected=(a,b)=>a!==b&&installed(a)&&installed(b),others=r=>installed(r)?(r===extra?[filter,titration,station]:[...(r===filter?[titration,station]:r===titration?[filter,station]:[filter,titration]),...(extra?[extra]:[])]).filter(installed):[];
 function path(from,to){
  if(extra&&(from===extra||to===extra)){
   if(from===station)return [S,F,J,to.view];
   if(to===station)return [J,F,S,to.view];
   return [to.view];
  }
  if(from!==station&&to!==station)return [...(from.depart||[]),to.transfer,...(to.arrive||[]),to.view];
  if(from===filter)return [F,S,to.view];if(from===titration)return [W,J,F,S,to.view];
  return to===filter?[S,F,to.view]:[S,F,J,W,to.view];}
 function clearRoute(start,way){return way.every((p,i)=>clear(i?way[i-1]:start,p));}
 function plan(from,to,pos,reach){if(!connected(from,to)||!reach(to,to.view))return null;const way=path(from,to);return from!==station&&to!==station&&(!extra||from!==extra&&to!==extra)?way:clearRoute(pos,way)?way:null;}
 function isNear(from,to,pos,reach){return connected(from,to)&&dist(pos,to.view)<.82&&reach(to,pos)&&(from!==station&&to!==station&&(!extra||from!==extra&&to!==extra)||clear(pos,to.view));}
 function near(from,pos,reach){const xs=others(from).filter(to=>isNear(from,to,pos,reach));return xs.sort((a,b)=>dist(pos,a.view)-dist(pos,b.view))[0]??null;}
 function next(from,pos,reach){return others(from).find(to=>plan(from,to,pos,reach))??null;}
 function ownsHit(r,n){for(let p=n;p;p=p.parent)for(const [s,o]of own)if(p===o)return r===s&&installed(s);return false;}
 // Only used after the original return paths failed. All candidates are
 // actual accessible aisle points and every segment is swept by the same kernel.
 function recover(to,pos){if(!installed(to))return null;const end=to.view;if(clear(pos,end))return [end];
  const all=[pos,...P,...[filter,titration,station,...(extra?[extra]:[])].map(r=>r.view),end].filter((p,i,a)=>i===0||i===a.length-1||dist(p,pos)>1e-8&&dist(p,end)>1e-8),n=all.length,ds=Array(n).fill(Infinity),pred=Array(n).fill(-1),done=new Set();ds[0]=0;
  while(done.size<n){let i=-1;for(let j=0;j<n;j++)if(!done.has(j)&&(i<0||ds[j]<ds[i]))i=j;if(i<0||!Number.isFinite(ds[i]))break;done.add(i);
   if(i===n-1){const out=[];for(let j=i;j>0;j=pred[j])out.push(all[j]);return out.reverse();}
   for(let j=1;j<n;j++){if(done.has(j)||!clear(all[i],all[j]))continue;const d=ds[i]+dist(all[i],all[j]);if(d<ds[j]-1e-8){ds[j]=d;pred[j]=i;}}
  }return null;
 }
 const roster=[filter,titration,station,...(extra?[extra]:[])];if(!roster.every(installed)||!roster.every(a=>others(a).every(b=>clearRoute(a.view,path(a,b)))))return null;
 return freeze({has:installed,connected,others,isNear,near,plan,next,ownsHit,recover});
}
function install({T,scene,wet,filter,titration,core,source,motion,bounds,radius=.38,reducedMotion=false,onRequest}={}){
 const old=filter?.door;
 if(!T||!scene?.isScene||!wet?.parent||!old?.rects||titration?.door!==old||!filter.transactionalTransfer||!titration.transactionalTransfer||
  !filter.stationObject?.parent||!titration.stationObject?.parent||typeof core?.solve!=='function'||typeof source?.buildInHall!=='function'||typeof motion?.step!=='function'||typeof onRequest!=='function')return null;
 const table=new T.Group(),anchor=new T.Object3D(),support=new T.Group();table.name='Original virtual galvanic-cell dedicated workbench';table.position.set(dims.x,0,dims.z);wet.add(table);anchor.position.set(0,1.29,0);table.add(anchor,support);
 const porcelain=new T.MeshStandardMaterial({color:0xcacdc1,roughness:.55}),steel=new T.MeshStandardMaterial({color:0x667d79,roughness:.65,metalness:.18}),geos=[];
 function block(w,h,d,mat,x,y,z,name){const geometry=new T.BoxGeometry(w,h,d);geos.push(geometry);const o=new T.Mesh(geometry,mat);o.name=name;o.position.set(x,y,z);table.add(o);return o;}
 const deck=block(dims.width,.083,dims.depth,porcelain,0,dims.deck-.083/2,0,'Galvanic nonconductive worktop');
 for(const x of [-.65,.65])for(const z of [-.40,.40])block(.075,dims.deck-.083,.075,steel,x,(dims.deck-.083)/2,z,'Galvanic steel foot against floor');
 for(const z of [-.40,.40])block(1.38,.064,.058,steel,0,.29,z,'Galvanic lower crossmember');
 let native=null;const dispose=()=>{native?.destroy?.();table.removeFromParent();for(const g of geos)g.dispose();porcelain.dispose();steel.dispose();};
 try{native=source.buildInHall(T,support);}catch(_){dispose();return null;}
 if(!native){dispose();return null;}
 native.root.position.set(-.385*dims.scale,dims.deck+.36*dims.scale,1.68*dims.scale);native.root.scale.setScalar(dims.scale);
 const lesson=session(core,!reducedMotion);if(!native.update({solution:lesson.getState().solution,showElectrons:false,showIons:false})){dispose();return null;}
 table.updateWorldMatrix(true,true);const b=new T.Box3().setFromObject(deck),foot=freeze({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});if(old.rects.some(q=>foot.minX<q.maxX&&foot.maxX>q.minX&&foot.minZ<q.maxZ&&foot.maxZ>q.minZ)){dispose();return null;}
 const shared=freeze({...old,rects:freeze([...old.rects,foot])}),V=shared.toWorld,seat=freeze(V(dims.x,.06));
 if(shared.classify(seat)!=='inside'){dispose();return null;}
 const r={name:filter.name,labName:'锌铜原电池',stationId:'chemistry-galvanic',door:shared,view:seat,anchor,stationObject:table,otherStation:filter,
  get pitch(){const a=anchor.getWorldPosition(new T.Vector3());return Math.atan2(a.y-1.65,Math.hypot(seat.x-a.x,seat.z-a.z));},narrowFov:76,benchReach:p=>dist(p,seat)<.42,
  approach:filter.approach,transfer:V(0,1.85),depart:[V(1.5,.06),V(1.5,1.85)],arrive:[V(1.5,1.85),V(1.5,.06)],
  transactionalTransfer:true,returnAimOnEarlyAbort:true,
  createStage:()=>({root:native.root,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),update:()=>{}}),createSession:()=>lesson,
  createControls:(parent,action)=>controls(parent,action),requestBenchAction:(k,v)=>onRequest(r,k,v)};
 filter.door=titration.door=shared;let router=routes({door:shared,filter,titration,station:r,scene,roots:[filter.stationObject,titration.stationObject,table],motion,bounds,radius});
 if(!router){filter.door=titration.door=old;dispose();return null;}
 filter.scienceRouting=titration.scienceRouting=r.scienceRouting=router;
 // The new comparative model may extend the virtual hall only after its
 // real anchor and collision footprint exist and every prior route still
 // sweeps successfully. Failed proposals leave the original roster intact.
 let extension=null;
 function extendExhibit(extra,foot){
  if(extension||!extra?.stationObject?.parent||!extra.anchor?.parent||extra===r||!extra.transactionalTransfer||extra.door!==shared||
    !['minX','maxX','minZ','maxZ'].every(k=>Number.isFinite(foot?.[k]))||foot.minX>=foot.maxX||foot.minZ>=foot.maxZ||
    shared.rects.some(q=>foot.minX<q.maxX&&foot.maxX>q.minX&&foot.minZ<q.maxZ&&foot.maxZ>q.minZ))return false;
  const extended=freeze({...shared,rects:freeze([...shared.rects,freeze({...foot})])}),peers=[filter,titration,r,extra];
  peers.forEach(o=>o.door=extended);
  let next;
  try{next=routes({door:extended,filter,titration,station:r,scene,roots:[filter.stationObject,titration.stationObject,table],motion,bounds,radius,extra});}catch(_){}
  if(!next){peers.forEach(o=>o.door=shared);return false;}
  peers.forEach(o=>o.scienceRouting=next);router=next;extension=extra;return true;
 }
 let lease=null,tick=null,elapsed=0,lastQ=null;
 const ready=()=>r.controls?.element.hidden===false;
 function revoke(){lease=null;tick=null;r.controls?.invalidate();}
 function renderState(now){const s=lesson.getState(),q=s.solution;if(lastQ!==q){lastQ=q;elapsed=0;tick=null;}
  if(Number.isFinite(now)&&tick!==null&&s.motion&&!s.probe&&q.conducting)elapsed+=Math.max(0,Math.min(120,now-tick));tick=Number.isFinite(now)?now:null;
  const motion=s.motion&&!s.probe&&q.conducting;
  return native.update({solution:q,probeRedAt:s.probe,showElectrons:motion,showIons:motion,showStationary:!motion&&q.conducting,elapsedMs:elapsed});}
 function prepare(now,eye,rect,surface,display,origin){lease=null;if(!ready()||!surface||!eye||origin!==scene||!renderState(now)||!native.present(eye,rect))return null;
  return {s:lesson.getState(),eye,rect,surface,display,origin,world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone()};}
 function accept(d,surface,display,origin){if(!d||!ready()||!surface||d.display!==display||d.origin!==origin||origin!==scene||d.s!==lesson.getState()||
  surface.gl!==d.surface.gl||surface.layout!==d.surface.layout||surface.frame<=d.surface.frame||!d.world.equals(d.eye.matrixWorld)||!d.projection.equals(d.eye.projectionMatrix)){
   revoke();return false;}
  lease={...d,surface};r.controls.update(d.s);return true;}
 function receipt(surface,display,origin,near){const a=lease;return a&&ready()&&surface&&a.display===display&&a.origin===origin&&a.s===lesson.getState()&&
  (!!a.s.probe)===near&&surface.gl===a.surface.gl&&surface.layout===a.surface.layout&&surface.frame===a.surface.frame&&a.world.equals(a.eye.matrixWorld)&&a.projection.equals(a.eye.projectionMatrix)?a:null;}
 function pick(a,x,y){return a===lease&&!a.s.dirty?native.pick(scene,a.eye,a.rect,x,y):null;}
 function nearView(rect,top,bottom){if(!ready()||!lesson.getState().probe||!(rect?.width>=320&&rect.height>=320&&bottom-top>=150))return null;
  if(!renderState(null))return null;native.root.updateWorldMatrix(true,true);
  const load=native.root.getObjectByName('variable-external-load'),target=load.getWorldPosition(new T.Vector3());target.y+=dims.scale*1.03;const a=support.worldToLocal(target.clone()),eye=new T.OrthographicCamera(-1,1,1,-1,.04,3);
  eye.position.copy(support.localToWorld(a.clone().add(new T.Vector3(0,.48,.68))));eye.lookAt(target);eye.updateMatrixWorld(true);
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;const names=new Set(['key-legend-load-less','key-legend-load-more','voltmeter-differential-lcd','voltmeter-insulated-grip-red','voltmeter-insulated-grip-com']),v=new T.Vector3();
  native.root.traverseVisible(n=>{if(!n.isMesh||!names.has(n.name))return;if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();const b=n.geometry.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){v.set(x,y,z).applyMatrix4(n.matrixWorld).applyMatrix4(eye.matrixWorldInverse);xmin=Math.min(xmin,v.x);xmax=Math.max(xmax,v.x);ymin=Math.min(ymin,v.y);ymax=Math.max(ymax,v.y);}});
  if(![xmin,xmax,ymin,ymax].every(Number.isFinite))return null;
  const w=rect.width,h=rect.height,availableH=bottom-top-16,px=Math.min((w-36)/(xmax-xmin),(availableH)/(ymax-ymin),w<680?1050:2200);
  if(!(px>590))return null;
  const cx=(xmin+xmax)*.5,cy=(ymin+ymax)*.5+(top+bottom-h)/(2*px);eye.left=cx-w/(2*px);eye.right=cx+w/(2*px);eye.bottom=cy-h/(2*px);eye.top=cy+h/(2*px);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return eye;
 }
 r.repaintBench=()=>{revoke();renderState(null);};
 r.cancelBenchAction=()=>{native.showKeyPress(null);lesson.dispatch('return');revoke();r.controls?.setNear(false);renderState(null);};
 return freeze({station:r,session:lesson,native,get router(){return router;},extendExhibit,table,prepare,accept,receipt,revoke,pick,nearView,dispose});
}
return freeze({install,dims,session,controls});
});
