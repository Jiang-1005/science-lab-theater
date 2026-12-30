/* Actual third station of the existing biology conservatory. The exact
 * independent LeafLightStage apparatus and Core are mounted into the shared
 * hall; no new renderer, new light-treatment model or second experiment.
 * There is no experimental clock in the original qualitative Core. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLeafLightHall=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...x)=>x.every(Number.isFinite),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),equal=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]),
 shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;},
 wrap=a=>((a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI,
 nearKeys=new Set(['w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown','home',' ']);
function install({T,scene,hall,micro,flower,core,evidence,donor,renderer,root,canvas,controlsHost,motion,radius,bounds,scope,requestRoute,returnFocus}={}){
 if(!T?.OrthographicCamera||!scene?.isScene||!hall?.isGroup||!micro?.anchor||!flower?.anchor||flower.stationId!=='biology-brassica'||micro.otherStation!==flower||flower.otherStation!==micro||
    micro.door!==flower.door||!Array.isArray(micro.door?.rects)||!core?.evaluateLeaf||!evidence?.leafReadout||!donor?.buildApparatus||typeof motion?.step!=='function'||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function')return null;
 const old=micro.door,V=(...a)=>new T.Vector3(...a),d=controlsHost?.ownerDocument,main=root?.parentElement;
 if(!d||!main||!controlsHost||renderer?.domElement!==canvas)return null;
 const X=-.98,Z=-.02,TOP=.84,SCALE=.075,sole=-.12250000184774398;
 const a=old.toWorld(X-.5,Z-.42),b=old.toWorld(X+.5,Z+.42),footprint=F({minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)});
 const view=F(old.toWorld(.08,-.02)),via=F(old.toWorld(.02,.36)),peers=[micro,flower];
 if(old.classify(view)!=='inside'||old.rects.some(r=>footprint.minX<r.maxX&&footprint.maxX>r.minX&&footprint.minZ<r.maxZ&&footprint.maxZ>r.minZ))return null;
 let door=F({...old,rects:F([...old.rects,footprint])}),extension=null;
 const mount=new T.Group();mount.name='leaf-light | open school observation workbench';mount.position.set(X,0,Z);hall.add(mount);
 const resources=new Set(),mat=(color,roughness,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});resources.add(m);return m;};
 const oak=mat(0xb89470,.72),edge=mat(0xd4b58f,.61),steel=mat(0x38554e,.56,.18),rubber=mat(0x55635a,.97),metal=mat(0xc2bfac,.46,.42);
 function box(name,p,x,y,z,w,h,l,m){
  const g=new T.BoxGeometry(w,h,l);resources.add(g);const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);p.add(o);o.castShadow=false;o.receiveShadow=true;return o;
 }
 // Bearing surfaces on BOTH outer edges carry all four exact narrow/wide
 // donor feet. The central bay stays physically open for lower leaf view.
 const rails=[];
 for(const x of [-.445,.445]){
  rails.push(box('leaf-light | solid laminated side bearing',mount,x,TOP-.025,0,.08,.05,.8,oak));
  box('leaf-light | shallow timber edge',mount,x,TOP-.0505,0,.073,.001,.788,edge);
  box('leaf-light | steel side apron',mount,x,TOP-.084,0,.052,.064,.77,steel);
  for(const z of [-.35,.35]){
   box('leaf-light | steel upright',mount,x,.402,z,.044,.732,.044,steel);
   box('leaf-light | floor bearing pad',mount,x,.018,z,.078,.036,.078,rubber);
   box('leaf-light | upper upright socket',mount,x,.782,z,.058,.043,.058,metal);
  }
 }
 for(const z of [-.386,.386])box('leaf-light | end-only cross rail',mount,0,TOP-.09,z,.81,.04,.035,steel);
 const carrier=new T.Group();carrier.name='leaf-light | original specimen datum';carrier.position.set(0,TOP-sole*SCALE,0);carrier.scale.setScalar(SCALE);mount.add(carrier);
 let model,panel,entry;const reject=()=>{for(const p of peers)p.door=old;entry?.remove();panel?.remove();model?.dispose();mount.removeFromParent();for(const x of resources)x.dispose?.();return null;};
 try{
 model=donor.buildApparatus(T,{parent:carrier,document:d});
 if(!model)return reject();
 let q=core.evaluateLeaf(core.DEFAULT_LIGHT),inspection=false,active=false,parked=false,near=false,nearImage=false,receipt=null,pending=null,held=null,pinch=null,twist=null,editLease=null,afterRelease=null,disposed=false;
 let angle={yaw:-.26,pitch:.72},viewName='front',zoom=1,notice='';
 if(!q?.ok||!model.applySolution(q,false))return reject();
 const anchor=new T.Object3D();anchor.name='leaf-light | original lesson observation anchor';anchor.position.set(0,.92,0);carrier.add(anchor);
 const aim=()=>anchor.getWorldPosition(V()),eye=new T.OrthographicCamera(-1,1,1,-1,.005,8);
 // The mounted lesson uses the same authored shade/assay geometry as the
 // independent page. An unrelated room draw or two printed labels cannot
 // certify an absent stain or sleeve. Require each nonempty, in-frame
 // native subject face to complete its own color draw on this shared eye.
 const proofMeshes=new Map(),dynamicProof=o=>/^light-(?:mask-opaque|specimen-dye-)/.test(o.name);
 const inkKey=m=>[m.visible,m.colorWrite,m.depthWrite,m.depthTest,m.transparent,m.opacity,m.side,m.wireframe,m.alphaTest,m.color?.getHex()].join('|');
 model.root.traverse(o=>{
  if(!o.isMesh||!/^light-(?:leaf-(?:upper|lower)(?:-second)?|marker-(?:underside-)?ink-[AB]|mask-opaque(?:-second)?|specimen-dye-(?:upper|lower)-[AB])$/.test(o.name))return;
  proofMeshes.set(o,{material:o.material,geometry:dynamicProof(o)?null:o.geometry,ink:inkKey(o.material),map:o.material.map});
 });
 const triangleCount=g=>g.index?.count??g.attributes.position?.count??0;
 function belongs(o){for(let p=o;p;p=p.parent)if(p===model.root)return true;return false;}
 function currentPart(o){
  const g=o.geometry,m=o.material,attr=g.attributes,range=g.drawRange;
  return {g,m,key:inkKey(m),version:m.version,map:m.map,mapVersion:m.map?.version,world:o.matrixWorld.clone(),
   total:triangleCount(g),start:range.start,count:range.count,pos:attr.position,pv:attr.position?.version,
   normal:attr.normal,nv:attr.normal?.version,uv:attr.uv,uvv:attr.uv?.version,color:attr.color,cv:attr.color?.version,
   indices:g.index,iv:g.index?.version};
 }
 function samePart(p,o){
  const r=currentPart(o);
  return !!p&&p.world.equals(r.world)&&Object.keys(p).every(k=>k==='world'||p[k]===r[k]);
 }
 function originalProof(o,p){
  return belongs(o)&&o.material===p.material&&(!p.geometry||o.geometry===p.geometry)&&
   inkKey(o.material)===p.ink&&o.material.map===p.map&&model.targetIntact(o);
 }
 function sameEvidence(t){
  if(!model.targetsIntact()||model.solution!==t.q||model.inspection!==t.inspection)return false;
  model.root.updateWorldMatrix(true,true);
  let n=0;
  for(const [o,original] of proofMeshes){
   if(!originalProof(o,original))return false;
   if(!shown(o)||!t.cam.layers.test(o.layers))continue;
   if(!samePart(t.parts.get(o),o))return false;n++;
  }
  return n===t.parts.size;
 }
 const ownedDraws=new WeakMap();
 function restoreOwnDraw(draw){
  if(!draw||renderer.renderBufferDirect!==draw.wrapper)return false;
  try{
   // Restore only our own currently installed method. An outer owner may
   // still be active and must never have its descriptor overwritten.
   const current=Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect');
   if(current?.value!==draw.wrapper)return false;
   if(draw.descriptor)Object.defineProperty(renderer,'renderBufferDirect',draw.descriptor);
   else if(!Reflect.deleteProperty(renderer,'renderBufferDirect'))return false;
   const actual=Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect'),prior=draw.descriptor;
   return renderer.renderBufferDirect===draw.direct&&(prior===undefined?actual===undefined:!!actual&&
    Reflect.ownKeys(prior).length===Reflect.ownKeys(actual).length&&Reflect.ownKeys(prior).every(k=>prior[k]===actual[k]));
  }catch(_){return false;}
 }
 function releaseDraw(t){
  if(!t?.draw)return false;
  const draw=t.draw;t.draw=null;
  return restoreOwnDraw(draw);
 }
 function cleanRetiredDraw(){
  // A different legitimate owner may restore a saved leaf wrapper after
  // the leaf receipt has already retired. Strip only recognisable, retired
  // wrappers of this apparatus before taking a fresh shared lease.
  const seen=new Set();
  for(;;){
   const wrapper=renderer.renderBufferDirect,draw=ownedDraws.get(wrapper);
   if(!draw||draw.t.draw===draw)return true;
   if(seen.has(wrapper)||!restoreOwnDraw(draw))return false;
   seen.add(wrapper);
  }
 }
 // Borrow only this shared context's own primitive entry points during
 // one original subject draw. A transient native colorMask(false...) can
 // leave renderer.info.triangles positive despite no stain pixels.
 function nativeColorDraw(t,p,draw){
  const gl=t.surface.gl,saved=[],w=t.surface.w,h=t.surface.h;
  let active=true,calls=0,completed=0,ok=true,value,returned=false;
  const same=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
  function restore(){
   active=false;
   for(const {name,own,original,wrapper} of saved.slice().reverse()){
    try{
     if(gl[name]!==wrapper){ok=false;continue;}
     if(own)Object.defineProperty(gl,name,own);else if(!Reflect.deleteProperty(gl,name))ok=false;
     if(gl[name]!==original||!same(own,Object.getOwnPropertyDescriptor(gl,name)))ok=false;
    }catch(_){ok=false;}
   }
  }
  function verify(name,self,args){
   calls++;
   try{
    const bytes=p.indices?.array?.BYTES_PER_ELEMENT,type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[bytes];
    const primitive=p.indices?name==='drawElements'&&args.length===4&&args[1]===p.total&&type!==undefined&&args[2]===type&&args[3]===0:
      name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.total;
    const viewport=gl.getParameter(gl.VIEWPORT),color=gl.getParameter(gl.COLOR_WRITEMASK);
    if(self!==gl||args[0]!==gl.TRIANGLES||!primitive||renderer.getContext?.()!==gl||gl.isContextLost?.()!==false||
       renderer.getRenderTarget?.()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
       !viewport||viewport.length!==4||viewport[0]!==0||viewport[1]!==0||viewport[2]!==w||viewport[3]!==h||
       !color||color.length!==4||!Array.from(color).every(v=>v===true))ok=false;
    if(gl.isEnabled(gl.SCISSOR_TEST)){
     const b=gl.getParameter(gl.SCISSOR_BOX);
     if(!b||b.length!==4||b[0]>0||b[1]>0||b[0]+b[2]<w||b[1]+b[3]<h)ok=false;
    }
   }catch(_){ok=false;}
  }
  try{
   if(typeof gl.getParameter!=='function'||typeof gl.isEnabled!=='function')throw Error('native state unavailable');
   for(const name of ['drawArrays','drawElements']){
    const own=Object.getOwnPropertyDescriptor(gl,name),original=gl[name];
    if(typeof original!=='function')throw Error('native primitive unavailable');
    const wrapper=function(...args){
     if(active)verify(name,this,args);
     let done=false;
     try{const v=Reflect.apply(original,this,args);done=true;return v;}
     finally{if(active){if(done)completed++;else ok=false;}}
    };
    const desc=own&&Object.hasOwn(own,'value')?{...own,value:wrapper}:{value:wrapper,writable:true,enumerable:own?.enumerable??false,configurable:true};
    Object.defineProperty(gl,name,desc);saved.push({name,own,original,wrapper});
    if(gl[name]!==wrapper)throw Error('native primitive not borrowed');
   }
  }catch(_){ok=false;}
  try{value=draw();returned=true;return {value,get valid(){return returned&&ok&&calls===1&&completed===1;}};}
  finally{restore();}
 }
 function armDraw(t){
  if(!cleanRetiredDraw())return false;
  const direct=renderer.renderBufferDirect,descriptor=Object.getOwnPropertyDescriptor(renderer,'renderBufferDirect');
  if(typeof direct!=='function'||!model.targetsIntact())return false;
  model.root.updateWorldMatrix(true,true);
  t.parts=new Map();t.required=new Set();t.invalid=false;
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(t.cam.projectionMatrix,t.cam.matrixWorldInverse));
  for(const [o,original] of proofMeshes){
   if(!originalProof(o,original))return false;
   if(!shown(o)||!t.cam.layers.test(o.layers))continue;
   const p=currentPart(o);t.parts.set(o,p);
   // The original shade may legitimately miss the blade. Back-facing
   // and cropped geometry remain ordinary optics, not invented targets.
   if(!p.total||o.frustumCulled&&!frustum.intersectsObject(o))continue;
   if(!Number.isSafeInteger(p.total)||p.total%3||p.start!==0||p.count<p.total||
      Array.isArray(p.m)||p.m.visible!==true||p.m.colorWrite!==true||!(p.m.opacity>0)||p.m.wireframe)return false;
   t.required.add(o);
  }
  if(!t.parts.size||!t.required.size)return false;
  const wrapper=function(eye,actual,g,m,o,group){
   // A retired wrapper retained by another owner is always a transparent
   // pass-through, even before that owner restores its saved descriptor.
   const ownDraw=ownedDraws.get(wrapper);
   if(!ownDraw||ownDraw.t.draw!==ownDraw||pending!==t){
    if(ownDraw&&ownDraw.t.draw!==ownDraw&&renderer.renderBufferDirect===wrapper)restoreOwnDraw(ownDraw);
    return direct.apply(this,arguments);
   }
   if(!proofMeshes.has(o))return direct.apply(this,arguments);
   const p=t.parts.get(o),before=renderer.info?.render?.triangles;
   const ok=p&&this===renderer&&pending===t&&eye===t.cam&&actual===scene&&
    renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()!==true&&
    renderer.getContext?.()===t.surface.gl&&renderer.info?.render?.frame===t.surface.frame+1&&
    equal(t.pose,pose(eye))&&g===p.g&&m===p.m&&group===null&&samePart(p,o)&&
    originalProof(o,proofMeshes.get(o))&&Number.isSafeInteger(before)&&p.start===0&&p.count>=p.total;
   if(!p?.total){const value=direct.apply(this,arguments);if(!ok)t.invalid=true;return value;}
   const draw=nativeColorDraw(t,p,()=>direct.apply(this,arguments));
   if(!ok||!draw.valid||renderer.info?.render?.triangles-before!==p.total/3||!samePart(p,o))t.invalid=true;
   else {t.required.delete(o);t.submitted.add(o);}
   return draw.value;
  };
  try{
   renderer.renderBufferDirect=wrapper;
   if(renderer.renderBufferDirect!==wrapper)return false;
   t.draw={direct,wrapper,descriptor,t};ownedDraws.set(wrapper,t.draw);return true;
  }catch(_){return false;}
 }
 const stationary=()=>F({solution:q,inspection,running:false});
 let sessionState=stationary();
 const node=(tag,id,txt)=>{const x=d.createElement(tag);if(id)x.id=id;if(txt!=null)x.textContent=txt;return x;};
 const button=(id,txt,fn)=>{const b=node('button',id,txt);b.setAttribute('type','button');b.addEventListener('click',fn);return b;};
 panel=node('section','leaf-hall-controls');panel.setAttribute('aria-label','叶片光照对照实验台');panel.hidden=true;
 const head=node('div');head.className='leaf-hall-head';
 const title=node('strong',null,'叶片光照对照'),nearButton=button('leaf-hall-near','近看',()=>setNear(!near));nearButton.setAttribute('aria-pressed','false');head.append(title,nearButton);
 const results=node('div');results.className='leaf-hall-results';
 const output={};for(const id of ['A','B']){const n=node('div'),lab=node('span',null,id),v=node('output','leaf-hall-read-'+id.toLowerCase(),'—');v.setAttribute('data-leaf-station',id);n.append(lab,v);results.append(n);output[id]=v;}
 const verdict=node('output','leaf-hall-verdict','等待画面');verdict.setAttribute('role','status');
 const actions=node('div');actions.className='leaf-hall-actions';
 const reveal=button('leaf-hall-reveal','看证据',()=>command('reveal')),lift=button('leaf-hall-lift','取下遮片',()=>command('lift')),reset=button('leaf-hall-reset','复原',()=>command('reset'));
 reveal.setAttribute('aria-pressed','false');lift.setAttribute('aria-pressed','false');lift.hidden=true;actions.append(reveal,lift,reset);
 const params=node('details','leaf-hall-params');params.append(node('summary',null,'调整条件'));
 const fields={},values={};
 function select(key,label,rows){const l=node('label',null,label),s=node('select','leaf-hall-'+key);for(const [v,text] of rows){const o=node('option',null,text);o.value=v;s.append(o);}l.append(s);params.append(l);fields[key]=s;s.addEventListener('change',()=>{if(!change(key,s.value))syncInputs();});}
 function range(key,label,min,max,step){const l=node('label',null,label),i=node('input','leaf-hall-'+key),o=node('output','leaf-hall-'+key+'-value','—');i.type='range';i.min=String(min);i.max=String(max);i.step=String(step);l.append(i,o);params.append(l);fields[key]=i;values[key]=o;i.addEventListener('input',()=>{if(!change(key,Number(i.value)))syncInputs();});}
 select('mode','样本',[['same','同一片叶'],['different','不同叶片']]);select('start','起始信号',[['matched','均未检出'],['unknown','未确认']]);
 range('angle','遮光条方向',-180,180,1);range('offset','遮光条位置',-.69,.69,.01);
 const modes=node('div');modes.className='leaf-hall-views';modes.hidden=true;
 const fixedButtons=[['front','正视'],['top','俯看'],['bottom','叶背']].map(([v,label])=>button('leaf-hall-'+v,label,()=>fixedView(v)));
 const zoomOut=button('leaf-hall-zoom-out','−',()=>zoomBy(-.12)),zoomIn=button('leaf-hall-zoom-in','+',()=>zoomBy(.12));zoomOut.setAttribute('aria-label','缩小观察');zoomIn.setAttribute('aria-label','放大观察');modes.append(...fixedButtons,zoomOut,zoomIn);
 const nav=node('div');nav.className='leaf-hall-neighbors';
 const goMicro=button('leaf-hall-microscope','显微镜',()=>go(micro)),goFlower=button('leaf-hall-flower','十字花',()=>go(flower));nav.append(goMicro,goFlower);
 panel.append(head,results,verdict,actions,params,modes,nav);controlsHost.append(panel);
 // This explicit entry belongs only to the existing two biology benches.
 // The hall-wide finder retains its original independent lesson links.
 entry=button('biology-leaf-entry','前往叶光台',()=>go(station));entry.hidden=true;main.append(entry);
 function syncInputs(){
  for(const k of Object.keys(fields)){const v=String(q.state[k]);if(fields[k].value!==v)fields[k].value=v;}
  text(values.angle,q.state.angle+'°');text(values.offset,(q.state.offset>0?'+':'')+q.state.offset.toFixed(2));
  attr(fields.angle,'aria-valuetext',q.state.angle+'度');attr(fields.offset,'aria-valuetext',q.state.offset.toFixed(2));
  text(reveal,q.state.revealed?'收起证据':'看证据');attr(reveal,'aria-pressed',q.state.revealed);
  lift.hidden=!q.state.revealed;text(lift,inspection?'放回遮片':'取下遮片');attr(lift,'aria-pressed',inspection&&q.state.revealed);
 }
 const allCommands=[...Object.values(fields),reveal,lift,reset];
 const text=(n,v)=>{if(n.textContent!==v)n.textContent=v;},attr=(n,k,v)=>{v=String(v);if(n.getAttribute(k)!==v)n.setAttribute(k,v);},remove=(n,k)=>{if(n.hasAttribute(k))n.removeAttribute(k);};
 const statusFor=s=>s.covered===null?'遮片边缘':s.covered?'遮光':'受光';
 function data(received,editable=false){
  syncInputs();
  for(const e of allCommands)e.disabled=!received&&!editable;
  // Restoring the authored starting state requires a current native frame,
  // not readable A/B evidence from the view the teacher is leaving.
  reset.disabled=!received&&!valid(false);
  for(const e of fixedButtons)e.disabled=!near;zoomIn.disabled=zoom>=1.6;zoomOut.disabled=zoom<=.75;
  nearButton.disabled=!near&&!valid(false);
  text(nearButton,near?'返回漫游':'近看');attr(nearButton,'aria-pressed',near);
  modes.hidden=!near;
  if(!received){
   for(const v of Object.values(output)){text(v,'—');remove(v,'data-signal');remove(v,'data-covered');}
   text(verdict,notice||'等待同一画面');remove(verdict,'data-conclusion');remove(verdict,'data-reason');
   attr(panel,'data-leaf-ready','false');return;
  }
  const read=evidence.leafReadout(q);
  for(const [i,s] of q.samples.entries()){
   const v=output[s.id],light=(inspection?'原':'')+statusFor(s),text=i?read.b:read.a;
   const message=q.state.revealed&&s.signal!=='unknown'?light+' · '+text:q.state.revealed?text:light;
   if(v.textContent!==message)v.textContent=message;attr(v,'data-signal',s.signal);attr(v,'data-covered',s.covered);
  }
  text(verdict,q.state.revealed?read.headline:(q.state.mode==='same'?'同叶':'异叶')+' · '+(q.state.start==='matched'?'起始均未检出':'起始未确认'));
  attr(verdict,'data-conclusion',q.conclusion);attr(verdict,'data-reason',q.reason??'');
  attr(panel,'data-leaf-ready','true');
 }
 function resetReceipt(){if(pending?.draw)releaseDraw(pending);receipt=pending=null;}
 function mounted(r){
  if(disposed||!r||r.door!==door)return false;
  const actual=o=>!!o&&scene.getObjectById(o.id)===o&&shown(o);
  if(r===station)return mount.parent===hall&&carrier.parent===mount&&model.root.parent===carrier&&anchor.parent===carrier&&actual(mount)&&actual(anchor)&&actual(model.root);
  if(!peers.includes(r)||!actual(r.anchor)||!actual(r.stationObject??r.anchor))return false;
  const stage=r.stage?.root;
  // The microscope intentionally hides its existing apparatus on a complete
  // exit; an attached hidden microscope is still a valid future destination.
  return !stage||(scene.getObjectById(stage.id)===stage&&(stage.visible!==false||r.hideStageOnExit===true));
 }
 const connected=(x,y)=>!!x&&!!y&&((x===station&&[...peers,station].includes(y))||(y===station&&peers.includes(x)));
 const tripOwns=(x,y)=>connected(x,y)||(peers.includes(x)&&peers.includes(y)&&x!==y);
 function healthy(x,y){return tripOwns(x,y)&&mounted(x)&&mounted(y)&&x.door===door&&y.door===door&&door.rects.includes(footprint);}
 // The original fourth bench owns its lease. Only that lease can append
 // one fifth real station; release must remain LIFO and never replace a
 // foreign door. Every installed station sees the same immutable hull.
 function addHull(rect,extra,previous){
  const members=previous?previous.members:[...peers,station];
  if(disposed||extension!==previous||previous?.previous||!extra?.anchor||members.includes(extra)||extra.door!==door||
     scene.getObjectById(extra.anchor.id)!==extra.anchor||
     ![...peers,station].every(r=>mounted(r))||!members.every(r=>r.door===door&&scene.getObjectById(r.anchor?.id)===r.anchor)||
     !finite(rect?.minX,rect?.maxX,rect?.minZ,rect?.maxZ)||rect.minX>=rect.maxX||rect.minZ>=rect.maxZ||
     door.rects.some(r=>rect.minX<r.maxX&&rect.maxX>r.minX&&rect.minZ<r.maxZ&&rect.maxZ>r.minZ))return null;
  const prior=door,installed=F({...prior,rects:F([...prior.rects,F(rect)])});
  const all=[...members,extra],layer={installed,prior,extra,previous,members:all,release:null};
  function release(){
   if(extension!==layer)return false;
   for(const r of all)if(r.door===installed)r.door=prior;
   door=prior;extension=previous;return true;
  }
  layer.release=release;door=installed;for(const r of all)r.door=installed;extension=layer;
  return F({door:installed,release,...(!previous?{extend:(r,e)=>addHull(r,e,layer)}:{})});
 }
 function extendHull(rect,extra){return addHull(rect,extra,null);}
 function free(p,extra=radius+.012){return finite(p?.x,p?.z)&&door.classify(p)==='inside'&&!door.rects.some(r=>p.x>r.minX-extra+1e-9&&p.x<r.maxX+extra-1e-9&&p.z>r.minZ-extra+1e-9&&p.z<r.maxZ+extra-1e-9);}
 function line(a,b){
  if(!free(a)||!free(b))return false;
  const n=Math.max(1,Math.ceil(dist(a,b)/.05));let p=a;
  for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};p=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},door.rects,bounds,radius+.012);if(dist(p,q)>2e-6||!free(p))return false;}
  return true;
 }
 function plan(a,b,at){if(!connected(a,b)||!healthy(a,b)||!free(at))return null;const target=b.view;if(line(at,target))return[ target ];if(line(at,via)&&line(via,target))return[via,target];return null;}
 function nearPeer(from,p){
  if(!free(p,radius)||!([station,...peers].includes(from)))return null;
  // Preserve original two-seat E priority; new targets need their actual
  // narrow working seat and a visitor no longer at the departure seat.
  if(from!==station&&!from.benchReach&&dist(p,from.view)<.5)return null;
  if(from===station&&dist(p,view)<.40)return null;
  return [station,...peers].filter(x=>connected(from,x)&&x!==from&&healthy(from,x)&&dist(p,x.view)<.38).sort((a,b)=>dist(p,a.view)-dist(p,b.view))[0]??null;
 }
 function go(target){
  const s=scope();if(!s.inRoom||s.busy||s.hidden||s.traveling||held||s.inspection||!healthy(s.room,target)||!plan(s.room,target,s.position))return false;
  suspend();returnFocus();return requestRoute(target)===true;
 }
 function updateNav(){
  const s=scope(),same=s.room===station,ok=!s.busy&&!s.hidden&&!s.traveling&&s.inRoom&&!s.inspection&&!s.drag&&!s.screenDrag;
  const expose=ok&&(peers.includes(s.room)||same&&!s.atBench)&&healthy(s.room,station);
  if(!expose&&d.activeElement===entry)returnFocus();
  entry.hidden=!expose;entry.disabled=!expose;entry.textContent=same?'回到叶光台':'前往叶光台';
  goMicro.disabled=!ok||!same||!healthy(station,micro);goFlower.disabled=!ok||!same||!healthy(station,flower);
 }
 const panelApi={element:panel,setVisible(v){
   active=v===true;panel.hidden=!active;
   if(!active){suspend();params.open=false;}
   else data(false);
 },update:()=>{}};
 const stage={root:model.root,getWorldAnchor:aim,update:()=>true};
 const session={getState:()=>sessionState};
 const station={stationId:'biology-leaf-light',name:'生物馆',labName:'叶片光照对照',door,view,anchor,stage,stationObject:mount,session,controls:panelApi,
  transactionalTransfer:true,otherStation:micro,transfer:via,approach:[],benchReach:p=>dist(p,view)<.40,returnAimOnEarlyAbort:true,
  get pitch(){const a=aim();return Math.atan2(a.y-1.65,dist(view,a));},
  cancelBenchAction:()=>suspend(),resumeMountedControls:true};
 for(const p of peers)p.door=door;
 if(!actualAnchorPreflight())return reject();
 function actualAnchorPreflight(){return scene.getObjectById(micro.anchor.id)===micro.anchor&&scene.getObjectById(flower.anchor.id)===flower.anchor&&scene.getObjectById(anchor.id)===anchor;}
 function base(){
  const s=scope();return !disposed&&!parked&&active&&!panel.hidden&&mounted(station)&&s.room===station&&s.atBench&&s.inRoom&&!s.busy&&!s.hidden&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&s.renderer===renderer&&s.scene===scene&&s.focused!==false&&free(s.position,radius);
 }
 const rect=o=>{const r=o?.getBoundingClientRect?.();return r&&finite(r.left,r.top,r.width,r.height)&&r.width>0&&r.height>0?{left:r.left,top:r.top,width:r.width,height:r.height,right:r.left+r.width,bottom:r.top+r.height}:null;};
 const rectKey=r=>[r.left,r.top,r.width,r.height].join('|');
 function surface(){
  if(!base()||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
  const r=rect(root),c=rect(canvas),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight,v=d.defaultView?.visualViewport;
  if(!r||!c||rectKey(r)!==rectKey(c)||r.width<30||r.height<30||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
     !Number.isSafeInteger(frame)||!finite(w,h)||w<=0||h<=0||v&&(v.scale!==1||v.offsetLeft||v.offsetTop))return null;
  const p=rect(panel);if(!p)return null;
  return {gl,frame,r,w,h,p,key:[rectKey(r),rectKey(p),w,h].join('|')};
 }
 const pose=cam=>[...cam.matrixWorld.elements,...cam.projectionMatrix.elements];
 function safeRegion(s){
  const r=s.r,p=s.p,bar=rect(main.querySelector('.topbar'));let left=9,right=r.width-9,top=9,bottom=r.height-9;
  if(bar&&bar.bottom>r.top)top=Math.max(top,Math.ceil(bar.bottom-r.top+6));
  const pl=p.left-r.left,pt=p.top-r.top;
  if(r.width>650&&pl>r.width*.45)right=Math.min(right,Math.floor(pl-7));
  else bottom=Math.min(bottom,Math.floor(pt-7));
  return right-left>=90&&bottom-top>=84?{left,right,top,bottom}:null;
 }
 function eyeFor(s){
  const area=safeRegion(s);if(!area)return null;
  const q0=angle,dir=V(Math.sin(q0.yaw)*Math.cos(q0.pitch),Math.sin(q0.pitch),Math.cos(q0.yaw)*Math.cos(q0.pitch)).transformDirection(model.root.matrixWorld);
  const up=V(-Math.sin(q0.yaw)*Math.sin(q0.pitch),Math.cos(q0.pitch),-Math.cos(q0.yaw)*Math.sin(q0.pitch)).transformDirection(model.root.matrixWorld);
  const target=aim(),points=[];let depth=0;
  for(const x of [-6.3,6.3])for(const y of [-.13,2])for(const z of (q.state.mode==='same'?[-2.55,2.55]:[-5.2,5.2])){
   const p=model.root.localToWorld(V(x,y,z));points.push(p);depth=Math.max(depth,Math.abs(p.clone().sub(target).dot(dir)));
  }
  // Orthographic optics can approach the underside through the real open
  // central bay instead of placing an observation camera below the floor.
  eye.position.copy(target).addScaledVector(dir,Math.max(.38,depth+.065));eye.up.copy(up);eye.lookAt(target);eye.updateMatrixWorld(true);
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const p of points){const c=p.clone().applyMatrix4(eye.matrixWorldInverse);x0=Math.min(x0,c.x);x1=Math.max(x1,c.x);y0=Math.min(y0,c.y);y1=Math.max(y1,c.y);}
  const whole=Math.min((area.right-area.left-6)/(x1-x0),(area.bottom-area.top-6)/(y1-y0))*.97;
  let px=whole*zoom,mx=(x0+x1)/2,my=(y0+y1)/2;
  // On a small screen, the existing + control should enlarge the specimen
  // evidence rather than the unused outer frame. Keep the real camera pose,
  // model, both tags and both stained surfaces; interpolate the projection
  // from the whole bench, so every intermediate zoom has the same identity.
  // Unknown/hidden signals and uninspected or wide views keep the old fit.
  if(inspection&&s.r.width<=650&&zoom>1&&q.samples.every(v=>v.signal==='detected'||v.signal==='not-detected')){
   let lx=Infinity,hx=-Infinity,ly=Infinity,hy=-Infinity,n=0;
   for(const key of ['A','B'])for(const part of ['light-marker-ink-','light-marker-underside-ink-','light-specimen-dye-upper-','light-specimen-dye-lower-']){
    const o=model.root.getObjectByName(part+key);if(!o?.isMesh||!shown(o))continue;
    const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const box=g.boundingBox;if(!box||box.isEmpty())continue;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
     const p=o.localToWorld(V(x,y,z)).applyMatrix4(eye.matrixWorldInverse);
     lx=Math.min(lx,p.x);hx=Math.max(hx,p.x);ly=Math.min(ly,p.y);hy=Math.max(hy,p.y);
    }
    n++;
   }
   if(n===8&&hx>lx&&hy>ly){
    const fitted=Math.min((area.right-area.left-18)/(hx-lx),(area.bottom-area.top-18)/(hy-ly),whole*3.2);
    if(Number.isFinite(fitted)&&fitted>whole*1.6){
     // Blend away smoothly whenever an orbit angle makes the evidence span
     // too broad; this also avoids a camera-centre jump at the fit boundary.
     const t=(zoom-1)/.6,mix=Math.min(1,(fitted/whole-1.6)/.5),
       first=px*(1-mix)+whole*(1-t)*mix,last=fitted*t*mix;
     px=first+last;mx=(mx*first+(lx+hx)*.5*last)/px;my=(my*first+(ly+hy)*.5*last)/px;
    }
   }
  }
  if(!(px>0&&Number.isFinite(px)))return null;
  const cx=mx+(s.r.width/2-(area.left+area.right)/2)/px,cy=my+((area.top+area.bottom)/2-s.r.height/2)/px;
  eye.left=cx-s.r.width/(2*px);eye.right=cx+s.r.width/(2*px);eye.top=cy+s.r.height/(2*px);eye.bottom=cy-s.r.height/(2*px);eye.updateProjectionMatrix();return eye;
 }
 function worldProject(point,cam,s){const p=point.clone().project(cam);return {x:s.r.left+(p.x+1)*s.r.width/2,y:s.r.top+(1-p.y)*s.r.height/2,z:p.z};}
 function onCanvas(x,y){
  if(!finite(x,y))return false;
  const s=surface();if(!s||x<s.r.left||x>=s.r.right||y<s.r.top||y>=s.r.bottom)return false;
  const top=d.elementFromPoint?.(x,y);return top===canvas||top===root;
 }
 function ray(x,y,cam,s){const cast=new T.Raycaster();cast.setFromCamera({x:(x-s.r.left)*2/s.r.width-1,y:1-(y-s.r.top)*2/s.r.height},cam);
  const forward=cam.getWorldDirection(V()),cos=cast.ray.direction.dot(forward);
  if(!(cos>0))return null;cast.near=Math.max(0,cam.near/cos);cast.far=cam.far/cos;return cast;
 }
 const hitMat=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material,
  opaque=h=>{const m=hitMat(h);return h.object.isMesh&&shown(h.object)&&m?.visible!==false&&m?.colorWrite!==false&&m?.depthTest!==false&&m?.depthWrite!==false&&!m?.transparent&&m?.opacity>=.999;};
 // All physical world solids can occlude. Exclude only non-physical
 // transparent layers, not whole neighboring stations or the supporting beams.
 function blocked(cast,hit){const far=cast.far;try{cast.far=Math.min(far,hit.distance-1e-6);if(cast.far<=cast.near)return false;return cast.intersectObject(scene,true).some(opaque);}finally{cast.far=far;}}
 // Ordinary narrow docks must not cover the physical evidence needed to
 // operate their own expanded controls. This is layout only: the receipt
 // still requires both labels' actual submitted, unobstructed canvas hits.
 let conditionDock=null,conditionMemo=null;
 function setConditionDock(cap){
  if(cap===conditionDock)return false;
  conditionDock=cap;
  if(cap===null)panel.style.removeProperty('max-height');
  else panel.style.setProperty('max-height',cap+'px');
  return true;
 }
 function clearConditionDock(){conditionMemo=null;return setConditionDock(null);}
 function conditionEligible(s){
  const v=d.defaultView;return !!(s&&!near&&params.open&&s.r.width<=650&&(!Number.isFinite(v?.innerWidth)||v.innerWidth<=650));
 }
 function fitConditionDock(cam,s,submitted){
  if(!conditionEligible(s))return clearConditionDock();
  const v=d.defaultView,labels=['A','B'].map(id=>['light-marker-ink-','light-marker-underside-ink-'].map(part=>model.root.getObjectByName(part+id))),
    key=[rectKey(s.r),s.p.left,s.p.right,s.p.bottom,v?.innerHeight??s.r.height,...labels.flat().map(o=>submitted.has(o)?1:0)].join('|'),
    p0=pose(cam),matrix=model.root.matrixWorld.elements,m=conditionMemo;
  if(m&&m.q===q&&m.inspection===inspection&&m.key===key&&equal(m.pose,p0)&&equal(m.matrix,matrix))return false;
  conditionMemo=null;
  const nominal=Math.floor(Math.min(s.r.height,Number.isFinite(v?.innerHeight)?v.innerHeight:s.r.height)*.44);
  let cap=nominal;
  for(const sides of labels){
   let best=-Infinity;
   for(const o of sides){
    if(!o?.isMesh||!shown(o)||!submitted.has(o))continue;
    const p=worldProject(o.getWorldPosition(V()),cam,s);
    if(Math.abs(p.z)>=1||p.x<s.r.left+2||p.x>s.r.right-2||p.y<s.r.top+2||p.y>s.r.bottom-2)continue;
    const overlaps=p.x>=s.p.left-2&&p.x<=s.p.right+2&&p.y<s.p.bottom,
      available=overlaps?Math.floor(s.p.bottom-p.y-8):nominal;
    if(available<=best)continue;
    const top=d.elementFromPoint?.(p.x,p.y);
    if(top!==canvas&&top!==root&&!panel.contains(top))continue;
    const cast=ray(p.x,p.y,cam,s),hit=cast?.intersectObject(o,false)[0];
    if(!hit||blocked(cast,hit))continue;
    best=available;
   }
   if(!Number.isFinite(best))return setConditionDock(null);
   cap=Math.min(cap,best);
  }
  conditionMemo={q,inspection,key,pose:p0,matrix:matrix.slice()};
  // Keep at least three ordinary control rows worth of a scrollable
  // viewport. A physically hidden or impossibly low label must not force
  // an unusable dock, and never grants observation authority.
  return setConditionDock(cap>=112&&cap<nominal?cap:null);
 }
 function labelSeen(eye,s,id,submitted){
  for(const part of ['light-marker-ink-','light-marker-underside-ink-']){
   const o=model.root.getObjectByName(part+id);if(!o?.isMesh||!shown(o)||!submitted.has(o))continue;
   const p=worldProject(o.getWorldPosition(V()),eye,s);
   if(Math.abs(p.z)>=1||p.x<s.r.left+2||p.x>s.r.right-2||p.y<s.r.top+2||p.y>s.r.bottom-2||!onCanvas(p.x,p.y))continue;
   const cast=ray(p.x,p.y,eye,s),hit=cast?.intersectObject(o,false)[0];
   if(hit&&!blocked(cast,hit))return true;
  }
  return false;
 }
 function valid(requireObserved=true){
  const s=surface(),r=receipt;return !!(s&&r&&r.q===q&&r.inspection===inspection&&r.near===near&&r.surface.gl===s.gl&&r.surface.key===s.key&&r.surface.frame===s.frame&&equal(r.pose,pose(r.cam))&&equal(r.model,model.root.matrixWorld.elements)&&sameEvidence(r)&&(!requireObserved||r.observed));
 }
 function editAllowed(key){const s=surface(),e=editLease;return !!(s&&e&&e.key===key&&e.receipt.surface.gl===s.gl&&e.receipt.surface.frame===s.frame&&e.receipt.surface.key===s.key&&e.receipt.near===near&&equal(e.receipt.pose,pose(e.receipt.cam))&&model.targetsIntact());}
 function syncModel(next,show){
  if(!next?.ok||!model.applySolution(next,show))return false;
  q=next;inspection=show===true&&q.state.revealed;sessionState=stationary();resetReceipt();return true;
 }
 function sameState(a,b){return ['mode','start','angle','offset','revealed'].every(k=>a.stateExact[k]===b.stateExact[k]);}
 function restore(s){if(s&&(!sameState(s.q,q)||s.inspection!==inspection))syncModel(s.q,s.inspection);}
 function endInput(cancel=true){
  const p=held,g=pinch,t=twist;held=pinch=twist=null;
  // Only keep a magnification that the original specimen really submitted.
  // A canceled/lifted pair cannot turn into a one-finger shade edit.
  if(g&&zoom!==g.shownZoom)zoom=g.shownZoom;
  if(p&&cancel&&p.shown)restore(p.shown);
  for(const k of [p,g?.other,t?.other])if(k)try{if(root.hasPointerCapture?.(k.id))root.releasePointerCapture(k.id);}catch(_){}
  if(cancel&&afterRelease){restore(afterRelease);afterRelease=null;}
  editLease=null;
 }
 function change(k,value){
  if(!(valid()||editAllowed(k))||!Object.hasOwn(fields,k))return false;
  const prior=valid()?receipt:editLease.receipt;endInput(true);
  const n=core.evaluateLeaf({...q.state,[k]:value,revealed:false});if(!n.ok)return false;
  if(sameState(q,n)){syncInputs();return true;}
  if(!syncModel(n,false))return false;editLease={key:k,receipt:prior};notice='';data(false,true);return true;
 }
 function command(k){
  if(!(k==='reset'?valid(false):valid()))return false;
  endInput(true);let n=q,show=inspection;
  if(k==='reveal'){n=core.evaluateLeaf({...q.state,revealed:!q.state.revealed});show=false;}
  else if(k==='lift'){if(!q.state.revealed)return false;show=!inspection;}
  else if(k==='reset'){n=core.evaluateLeaf(core.DEFAULT_LIGHT);show=false;angle={yaw:-.26,pitch:.72};viewName='front';zoom=1;}
  else return false;
  if(!syncModel(n,show))return false;notice='';data(false);return true;
 }
 function setNear(next){
  if(next&&!valid(false)||!next&&!near)return false;
  endInput(true);resetReceipt();clearConditionDock();near=next===true;root.classList.toggle('leaf-hall-near',near);
  if(near){angle={yaw:-.26,pitch:.72};viewName='front';zoom=1;}
  data(false);returnFocus();return true;
 }
 function fixedView(name,resetZoom=false){
  if(!near||!['front','top','bottom'].includes(name))return false;
  endInput(true);resetReceipt();if(resetZoom)zoom=1;viewName=name;angle={yaw:-.26,pitch:name==='front'?.72:name==='top'?Math.PI/2:-Math.PI/2};data(false);returnFocus();return true;
 }
 function zoomBy(v){if(!near)return false;endInput(true);resetReceipt();zoom=Math.max(.75,Math.min(1.6,Math.round((zoom+v)*100)/100));data(false);return true;}
 function retire(){endInput(true);resetReceipt();notice='';}
 function suspend(){retire();clearConditionDock();near=false;root.classList.remove('leaf-hall-near');data(false);}
 function activate(){if(!mounted(station))return false;parked=false;panelApi.setVisible(true);return true;}
 function prepare(walker){
  let s=surface();if(!conditionEligible(s)&&clearConditionDock())s=surface();
  if(!s){if(held||afterRelease)retire();else resetReceipt();data(false);return null;}
  if(twist&&!twist.pending&&twist.dirty&&!flushTwist(held,twist)){retire();data(false);return null;}
  const c=near?eyeFor(s):walker;if(!c){retire();data(false);return null;}
  const p=pose(c);
  if(held&&(held.surface!==s.key||held.gl!==s.gl||(held.kind!=='turn'&&!equal(held.pose,p))||(pinch&&!pinchSurface(held,pinch))||(twist&&!twistSurface(held,twist)))){retire();data(false);return null;}
  if(pending?.draw)resetReceipt();
  const t={q,inspection,near,cam:c,surface:s,pose:p,model:model.root.matrixWorld.elements.slice(),submitted:new Set()};pending=t;
  if(!armDraw(t)){if(held||afterRelease)retire();else resetReceipt();data(false);return null;}
  if(near)nearImage=true;return t;
 }
 function present(t){
  const clean=releaseDraw(t),s=surface();
  if(!clean||!s||pending!==t||t.q!==q||t.inspection!==inspection||t.near!==near||s.gl!==t.surface.gl||s.key!==t.surface.key||s.frame!==t.surface.frame+1||!(renderer.info?.render?.triangles>0)||!t.submitted.size||t.invalid||t.required.size||!equal(t.pose,pose(t.cam))||!equal(t.model,model.root.matrixWorld.elements)||!sameEvidence(t)){
   if(held||afterRelease)retire();else resetReceipt();data(false);return false;
  }
  if(twist){const g=twist,points=g.pending??g.accepted;
   if(!twistSurface(held,g)||!twistProof(t,g,points)){retire();data(false);return false;}
   if(g.pending){g.accepted=g.pending;g.pending=null;}
  }
  // The native draw above updated the very same geometry and camera.
  // A changed dock has a new surface key; wait for its own complete frame.
  if(fitConditionDock(t.cam,s,t.submitted)){resetReceipt();editLease=null;data(false);return false;}
  const observed=labelSeen(t.cam,s,'A',t.submitted)&&labelSeen(t.cam,s,'B',t.submitted);
  receipt={...t,surface:s,observed};pending=null;editLease=null;
  if(held)held.shown={q,inspection};
  if(pinch)pinch.shownZoom=zoom;
  if(afterRelease)afterRelease=null;
  notice=observed?'':'换视角看清 A、B';
  data(observed);
  if(!near)nearImage=false;
  return true;
 }
 function ordinaryDraw(){nearImage=false;}
 function pickShade(x,y,requireTop,p){
  const s=surface();if(!s||!onCanvas(x,y))return null;
  const cast=ray(x,y,p.cam,s),hit=cast&&model.pickShadeRay(cast,{topOnly:requireTop});
  if(!hit)return null;
  const same=cast.intersectObject(hit.cover,false)[0];
  return same&&!blocked(cast,same)?hit:null;
 }
 const kindOk=k=>['mouse','pen','touch'].includes(k);
 function capture(e){try{root.focus({preventScroll:true});root.setPointerCapture(e.pointerId);return root.hasPointerCapture(e.pointerId);}catch(_){return false;}}
 function pointerDown(e){
  if(!near)return nearImage;
  if(held)return true;
  if(!valid(false)||!onCanvas(e.clientX,e.clientY)||e.isPrimary!==true||!kindOk(e.pointerType)||e.button!==0||e.buttons!==1||!finite(e.timeStamp,e.pointerId))return true;
  const t=receipt,s=t.surface,cast=ray(e.clientX,e.clientY,t.cam,s);
  const hit=pickShade(e.clientX,e.clientY,false,t),top=hit&&pickShade(e.clientX,e.clientY,true,t);
  if(!capture(e))return true;
  const m=model.root.matrixWorld.clone(),inverse=m.clone().invert(),
    initial=hit?hit.point.clone().applyMatrix4(inverse):null;
  held={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
    kind:top?'mask':hit&&q.state.revealed&&!inspection?'tap':'turn',hit:hit?.cover??null,specimen:hit?.specimenId,canLift:!!hit&&q.state.revealed&&!inspection,
    initial,inverse,matrix:m,plane:initial?new T.Plane(V(0,1,0),-initial.y):null,offset:q.state.offset,normal:q.mask.normal,
    surface:s.key,gl:s.gl,cam:t.cam,pose:t.pose,shown:{q,inspection},moved:false};
  return true;
 }
 function owns(e,p,up=false){
  const s=surface();let captured=false;try{captured=root.hasPointerCapture(p.id);}catch(_){}
  return !!(captured&&held===p&&s&&s.key===p.surface&&s.gl===p.gl&&p.matrix.equals(model.root.matrixWorld)&&
   e.pointerId===p.id&&e.pointerType===p.type&&e.isPrimary===true&&finite(e.timeStamp,e.clientX,e.clientY)&&e.timeStamp>=p.time&&e.buttons===(up?0:1)&&
   (p.kind==='turn'||equal(p.pose,pose(p.cam)))&&onCanvas(e.clientX,e.clientY));
 }
 function sample(e,p,up=false){
  if(!owns(e,p,up))return false;p.time=e.timeStamp;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(!p.moved&&Math.hypot(dx,dy)<4)return true;p.moved=true;
  if(p.kind==='tap')p.kind='turn';
  if(p.kind==='turn'){
   const dx0=e.clientX-p.lastX,dy0=e.clientY-p.lastY;p.lastX=e.clientX;p.lastY=e.clientY;
   if(!dx0&&!dy0)return true;angle={yaw:wrap(angle.yaw-dx0*Math.PI/300),pitch:wrap(angle.pitch+dy0*Math.PI/300)};viewName='orbit';resetReceipt();data(false);return true;
  }
  const r=surface(),cast=ray(e.clientX,e.clientY,p.cam,r);if(!cast)return false;
  const local=cast.ray.clone().applyMatrix4(p.inverse);if(local.direction.y>-.98)return false;
  const contact=local.intersectPlane(p.plane,V());if(!contact)return false;
  const shift=((contact.x-p.initial.x)*p.normal.x-(contact.z-p.initial.z)*p.normal.y)/donor.SCALE;
  const [lo,hi]=core.LIMITS.offset,next=Math.max(lo,Math.min(hi,Math.round((p.offset+shift)*100)/100));
  if(next!==q.state.offset){const n=core.evaluateLeaf({...q.state,offset:next,revealed:false});if(!syncModel(n,false))return false;data(false);}
  return true;
 }
 // True two-contact magnification is confined to an already-owned free
 // observation orbit. All opaque shade grips/taps retain single ownership.
 function captured(id){try{return root.hasPointerCapture?.(id)===true;}catch(_){return false;}}
 // Two fingers on the same genuinely submitted opaque shade can turn it
 // in its own blade plane. Empty space still owns the old view pinch.
 // The local planes below are steering datums through the two actual
 // starting contacts, never alternate pick surfaces or science receipts.
 const twistMid=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
 function twistLocal(p,parent){const v=parent.worldToLocal(p.clone());return [v.x/donor.SCALE,-v.z/donor.SCALE,v.y];}
 function twistPoints(p,g){return [[p.lastX,p.lastY],[g.other.lastX,g.other.lastY]];}
 function twistSurface(p,g){
  const s=surface();return !!(s&&g===twist&&p===held&&near&&!inspection&&p.kind==='maskTwist'&&g.live===q&&
   p.surface===s.key&&p.gl===s.gl&&equal(p.pose,pose(p.cam))&&p.matrix.equals(model.root.matrixWorld)&&
   g.cover.parent===g.parent&&shown(g.cover)&&g.matrix.equals(g.parent.matrixWorld)&&model.targetsIntact()&&
   captured(p.id)&&captured(g.other.id)&&twistPoints(p,g).every(a=>onCanvas(...a)));
 }
 function twistProof(t,g,points){
  if(!t||t.q!==q||t.cam!==held?.cam||!t.submitted.has(g.cover)||!points?.every(a=>onCanvas(...a)))return false;
  const hits=points.map(a=>pickShade(a[0],a[1],true,t));
  if(!hits.every(h=>h?.cover===g.cover))return false;
  const a=twistLocal(hits[0].point,g.parent),b=twistLocal(hits[1].point,g.parent),m=twistMid(a,b),
    bias=q.mask.offset-m[0]*q.mask.normal.x-m[1]*q.mask.normal.y;
  // Only the original 1-degree/.01-position apparatus controls are
  // quantized; the physical midpoint still sits at its original signed
  // distance from the cut line, within that original .005 rounding.
  return finite(bias)&&Math.abs(bias-g.bias)<=.0075;
 }
 function beginTwist(p,e,s){
  if(!s||!near||inspection||p.kind!=='mask'||p.moved||!p.hit||p.type!=='touch'||e.pointerType!=='touch'||
    e.isPrimary!==false||e.button!==0||e.buttons!==1||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!finite(e.pointerId,e.timeStamp,e.clientX,e.clientY)||e.timeStamp<p.time||
    p.surface!==s.key||p.gl!==s.gl||!p.matrix.equals(model.root.matrixWorld)||!equal(p.pose,pose(p.cam))||
    !captured(p.id)||!valid(false)||!onCanvas(p.lastX,p.lastY)||!onCanvas(e.clientX,e.clientY)||
    Math.hypot(p.lastX-e.clientX,p.lastY-e.clientY)<24)return false;
  const first=pickShade(p.lastX,p.lastY,true,receipt),second=pickShade(e.clientX,e.clientY,true,receipt);
  if(first?.cover!==p.hit||second?.cover!==p.hit||!receipt.submitted.has(p.hit))return false;
  const parent=p.hit.parent;parent.updateWorldMatrix(true,false);const matrix=parent.matrixWorld.clone(),inverse=matrix.clone().invert(),
    a=twistLocal(first.point,parent),b=twistLocal(second.point,parent),m=twistMid(a,b),phi=Math.atan2(b[1]-a[1],b[0]-a[0]),
    surfaces=[a[2],b[2]].map(y=>new T.Plane(V(0,1,0),-y));
  // A top inspection, not a grazing perspective: steering in the local
  // plane must match actual visible shade contacts at each drawn frame.
  const cast=ray(p.lastX,p.lastY,p.cam,s);
  if(!cast||cast.ray.clone().applyMatrix4(inverse).direction.y>-.9999||!finite(...a,...b,...m,phi))return false;
  try{root.setPointerCapture(e.pointerId);}catch(_){}
  if(!captured(e.pointerId)||!captured(p.id)){try{if(captured(e.pointerId))root.releasePointerCapture(e.pointerId);}catch(_){}return false;}
  const points=[[p.lastX,p.lastY],[e.clientX,e.clientY]];
  twist={cover:p.hit,parent,matrix,inverse,surfaces,base:q.state.angle,bias:q.mask.offset-m[0]*q.mask.normal.x-m[1]*q.mask.normal.y,
    phi,total:0,mid:m,time:e.timeStamp,accepted:points,pending:null,dirty:false,live:q,
    other:{id:e.pointerId,stamp:e.timeStamp,lastX:e.clientX,lastY:e.clientY}};
  p.kind='maskTwist';p.canLift=false;p.moved=true;p.time=e.timeStamp;
  return true;
 }
 function twistSteer(p,g,points){
  const s=surface(),out=[];
  for(const [i,a] of points.entries()){
   const cast=s&&ray(a[0],a[1],p.cam,s);if(!cast)return null;
   const local=cast.ray.clone().applyMatrix4(g.inverse);
   if(local.direction.y>-.9999)return null;
   const h=local.intersectPlane(g.surfaces[i],V());if(!h)return null;
   out.push([h.x/donor.SCALE,-h.z/donor.SCALE]);
  }
  return out.every(a=>finite(...a))?out:null;
 }
 function flushTwist(p,g){
  if(!g.dirty||g.pending)return true;
  if(!twistSurface(p,g)||!valid(false)||!twistProof(receipt,g,g.accepted))return false;
  const points=twistPoints(p,g);
  const raw=Math.round(g.base+g.total*180/Math.PI),wrapped=((raw+180)%360+360)%360-180,
    wanted=wrapped===-180&&raw>0?180:wrapped;
  const rotated=core.evaluateLeaf({...q.state,angle:wanted,revealed:false});
  if(!rotated.ok)return false;
  const n=rotated.mask.normal,rawOffset=g.bias+g.mid[0]*n.x+g.mid[1]*n.y,offset=Math.round(rawOffset*100)/100||0,
    [lo,hi]=core.LIMITS.offset;
  // An out-of-range rigid move is stopped, not silently sheared by
  // clamping the normal distance or changing the underlying lesson.
  if(!finite(offset)||offset<lo||offset>hi)return false;
  if(wanted===q.state.angle&&offset===q.state.offset){
   if(!twistProof(receipt,g,points))return false;g.accepted=points;g.dirty=false;return true;
  }
  const next=core.evaluateLeaf({...q.state,angle:wanted,offset,revealed:false});
  if(!syncModel(next,false))return false;
  g.live=q;g.pending=points;g.dirty=false;data(false);return true;
 }
 function twistMove(e,p,g){
  const h=e.pointerId===p.id?p:e.pointerId===g.other.id?g.other:null;if(!h)return true;
  if(finite(e.timeStamp)&&e.timeStamp<g.time)return true;
  const owned=x=>x.pointerId===e.pointerId&&x.pointerType==='touch'&&x.isPrimary===(h===p)&&x.buttons===1&&
   (x.button===0||x.button===-1)&&!x.altKey&&!x.ctrlKey&&!x.metaKey&&!x.shiftKey&&finite(x.timeStamp,x.clientX,x.clientY)&&
   onCanvas(x.clientX,x.clientY);
  let packet;try{packet=e.getCoalescedEvents?.()??[];}catch(_){retire();data(false);return true;}
  if(!twistSurface(p,g)||!owned(e)||!Array.isArray(packet)){retire();data(false);return true;}
  let time=g.time;
  for(const x of [...packet,e]){
   if(!owned(x)||x.timeStamp<time||x.timeStamp>e.timeStamp){retire();data(false);return true;}
   h.lastX=x.clientX;h.lastY=x.clientY;time=x.timeStamp;
   const points=twistPoints(p,g),a=twistSteer(p,g,points);
   if(!a||Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1])<14){retire();data(false);return true;}
   const phi=Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]),delta=wrap(phi-g.phi);
   if(!finite(phi,delta)||Math.abs(delta)>Math.PI*.45){retire();data(false);return true;}
   g.phi=phi;g.total+=delta;g.mid=twistMid(a[0],a[1]);
  }
  h.time=g.time=time;g.dirty=true;
  // Batch the two physical contacts at the next ordinary render. The
  // previous accepted pair is still authoritative until that native
  // frame, so interleaved fingers never submit a one-finger shear.
  return true;
 }
 function pinchSurface(p,g){
  const s=surface();
  return s&&g===pinch&&p===held&&near&&p.kind==='turn'&&!p.hit&&g.q===q&&g.inspection===inspection&&p.surface===s.key&&p.gl===s.gl&&p.matrix.equals(model.root.matrixWorld)&&captured(p.id)&&captured(g.other.id)&&onCanvas(p.lastX,p.lastY)&&onCanvas(g.other.lastX,g.other.lastY)?s:null;
 }
 function pinchMove(e,p,g){
  const h=e.pointerId===p.id?p:e.pointerId===g.other.id?g.other:null;if(!h)return true;
  if(e.pointerType!=='touch'||e.isPrimary!==(h===p)||!finite(e.timeStamp)||e.timeStamp<g.time)return true;
  if(!pinchSurface(p,g)||e.buttons!==1||!onCanvas(e.clientX,e.clientY)){retire();data(false);return true;}
  const span=()=>Math.hypot(p.lastX-g.other.lastX,p.lastY-g.other.lastY),before=span();
  h.lastX=e.clientX;h.lastY=e.clientY;h.time=g.time=e.timeStamp;
  const nextSpan=span();if(before<=4||nextSpan<=4)return true;
  const next=Math.max(.75,Math.min(1.6,zoom*nextSpan/before));
  if(next!==zoom){zoom=next;resetReceipt();data(false);}return true;
 }
 function pointerMove(e){
  const p=held;if(!p)return near||nearImage;if(twist)return twistMove(e,p,twist);if(pinch)return pinchMove(e,p,pinch);if(e.pointerId!==p.id)return near;
  if(e.pointerType!==p.type||e.timeStamp<p.time)return true;
  if(!sample(e,p))retire();return true;
 }
 function pointerEnd(e,type){
  const p=held;if(!p)return near||nearImage;
  if(twist){const g=twist;if(e.pointerId!==p.id&&e.pointerId!==g.other.id)return true;
   if(type==='lostpointercapture'&&captured(e.pointerId))return true;
   if(type!=='lostpointercapture'&&(e.pointerType!=='touch'||!finite(e.timeStamp)||e.timeStamp<g.time))return true;
   // First lift/cancel ends both genuine leases; no queued unseen turn
   // becomes a fresh one-finger lift or a science condition.
   retire();data(false);return true;}
  if(pinch){
   const g=pinch;if(e.pointerId!==p.id&&e.pointerId!==g.other.id)return true;
   if(type==='lostpointercapture'){if(captured(e.pointerId))return true;retire();data(false);return true;}
   if(e.pointerType!=='touch'||!finite(e.timeStamp)||e.timeStamp<g.time)return true;
   // First lift terminates both leases. Stale moves/releases have no owner.
   retire();data(false);return true;
  }
  if(e.pointerId!==p.id)return near;
  if(type==='lostpointercapture'){let present=false;try{present=root.hasPointerCapture?.(p.id)===true;}catch(_){}if(!present)retire();return true;}
  if(e.pointerType!==p.type||e.timeStamp<p.time)return true;
  if(type!=='pointerup'||e.button!==0||!sample(e,p,true)){retire();data(false);return true;}
  const t=p.canLift&&!p.moved&&valid()&&pickShade(e.clientX,e.clientY,false,receipt)?.cover===p.hit;
  held=null;try{if(root.hasPointerCapture?.(p.id))root.releasePointerCapture(p.id);}catch(_){}
  if(t){if(syncModel(q,true)){afterRelease=p.shown;data(false);}}
  else if(p.shown&&(p.shown.q!==q||p.shown.inspection!==inspection))afterRelease=p.shown;
  return true;
 }
 function secondContact(e){
  const p=held;if(!p||e.pointerId===p.id)return false;
  if(twist){if(e.pointerId!==twist.other.id){retire();data(false);}return true;}
  if(pinch){if(e.pointerId!==pinch.other.id){retire();data(false);}return true;}
  const s=surface();if(beginTwist(p,e,s))return true;
  if(near&&p.kind==='turn'&&!p.hit&&!p.canLift&&p.type==='touch'&&e.pointerType==='touch'&&e.isPrimary===false&&e.button===0&&e.buttons===1&&finite(e.pointerId,e.timeStamp,e.clientX,e.clientY)&&e.timeStamp>=p.time&&s&&valid(false)&&p.surface===s.key&&p.gl===s.gl&&p.matrix.equals(model.root.matrixWorld)&&captured(p.id)&&onCanvas(p.lastX,p.lastY)&&onCanvas(e.clientX,e.clientY)&&Math.hypot(p.lastX-e.clientX,p.lastY-e.clientY)>4){
   try{root.setPointerCapture(e.pointerId);}catch(_){}
   if(captured(e.pointerId)&&captured(p.id)){p.canLift=false;p.moved=true;pinch={q,inspection,shownZoom:zoom,time:e.timeStamp,other:{id:e.pointerId,time:e.timeStamp,lastX:e.clientX,lastY:e.clientY}};return true;}
   try{if(captured(e.pointerId))root.releasePointerCapture(e.pointerId);}catch(_){}
  }
  retire();data(false);return true;
 }
 function cancelPinch(){if(pinch||twist){retire();data(false);}}
 function pinchVisibility(){if(d.hidden)cancelPinch();}
 function key(e){
  if(!near&&!nearImage)return false;
  const k=String(e.key||'').toLowerCase(),zoomKey=['+','=','-'].includes(k);
  // A real plus key may require Shift. Other modified keys keep their prior owner.
  if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey&&k!=='+')return false;
  if(k==='escape'){
   if(held){retire();data(false);}else if(near)setNear(false);
   e.preventDefault();return true;
  }
  if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
  // The standalone view uses +/-0.15 keyboard zoom. Keep the separate
  // native button step and the shared viewport/focus/capture ownership.
  if(zoomKey){if(e.target!==root||e.keyCode===229)return false;e.preventDefault();if(near)zoomBy(k==='-'?-.15:.15);return true;}
  if(!nearKeys.has(k))return false;e.preventDefault();
  if(!near)return true;
  if(k==='home'){fixedView('front',true);return true;}
  const a={arrowleft:[-.20,0],arrowright:[.20,0],arrowup:[0,.20],arrowdown:[0,-.20]}[k];
  if(a&&!held){resetReceipt();angle={yaw:wrap(angle.yaw+a[0]),pitch:wrap(angle.pitch+a[1])};viewName='orbit';data(false);}return true;
 }
 function adjustLayout(){retire();clearConditionDock();data(false);}
 function park(){parked=true;suspend();}
 function resume(){parked=false;resetReceipt();data(false);}
 function dispose(){if(disposed)return;root.removeEventListener('blur',cancelPinch);globalThis.removeEventListener?.('blur',cancelPinch);globalThis.removeEventListener?.('pagehide',cancelPinch);d.removeEventListener('visibilitychange',pinchVisibility);while(extension)extension.release();disposed=true;suspend();entry.remove();panel.remove();model.dispose();mount.removeFromParent();for(const x of resources)x.dispose?.();if(micro.door===door)micro.door=old;if(flower.door===door)flower.door=old;}
 syncInputs();data(false);
 root.addEventListener('blur',cancelPinch);
 globalThis.addEventListener?.('blur',cancelPinch);globalThis.addEventListener?.('pagehide',cancelPinch);
 d.addEventListener('visibilitychange',pinchVisibility);
 return F({station,connected,tripOwns,healthy,mounted,nearPeer,plan,extendHull,activate,prepare,present,ordinaryDraw,updateNav,adjustLayout,suspend,park,resume,dispose,key,pointerDown,pointerMove,pointerEnd,secondContact,root:mount,model,
  get near(){return near;},get image(){return nearImage;},get holding(){return !!held;},get state(){return sessionState;}});
 }catch(error){reject();throw error;}
}
return F({install});
});
