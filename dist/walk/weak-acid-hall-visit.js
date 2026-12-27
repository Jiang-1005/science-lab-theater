/* A real local visit and optical close reading of the existing digital
 * classroom model, from its physically reachable walk seat. Original source
 * geometry and original mathematical comparisons; no physical procedure or real measurement. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceWeakAcidHallVisit=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
const within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const opaque=m=>!!m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;
const labels=F({'stock-ph':'原液 pH 实体表','diluted-ph':'稀液 pH 实体表','stock-volume':'原液刻度 V₀','diluted-volume':'稀液刻度 V₀'});
function install({T,scene,mount,peers,renderer,canvas,root,camera,motion,bounds,radius,scope,requestRoute,returnFocus}={}){
 const d=root?.ownerDocument,hall=mount?.holder?.parent,filter=peers?.[0];
 if(!T?.Raycaster||!d||!hall||!within(hall,scene)||!mount.healthy()||!camera?.isPerspectiveCamera||renderer?.domElement!==canvas||
    !Array.isArray(peers)||peers.length<3||!peers.every(r=>r?.door===filter.door&&filter.scienceRouting?.has(r))||!motion?.step||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function')return null;
 const V=(...a)=>new T.Vector3(...a),host=root.parentElement,seat=mount.view;
 let dead=false,active=false,near=null,handback=false,origin=filter,latest=null,ticket=null,geometryCache=null,wholeFrame=null,wholeVisible=false,wholeGeometry=null,dirty=false,problem='',printed=null,editing=false,historyOpen=false,pageActive=true,journalMessage='',journalKey=null,rows=F([]),recordPending=null,recordLease=null;
 const node=(tag,id,text)=>{const n=d.createElement(tag);if(id)n.id=id;if(text!=null)n.textContent=text;return n;};
 const button=(id,label,fn)=>{const n=node('button',id,label);n.type='button';n.addEventListener('click',fn);return n;};
 const entry=button('weak-acid-visit-entry','弱酸对照台',()=>go(station));entry.hidden=true;entry.disabled=true;
 const panel=node('section','weak-acid-visit');panel.hidden=true;panel.setAttribute('aria-label','弱酸虚拟模型近观');
 const begin=button('weak-acid-visit-near','近观读数',()=>enter('stock-ph')),finish=button('weak-acid-visit-wide','回全景',leave),back=button('weak-acid-visit-back','返回原台',()=>go(origin));
 const read=node('label','weak-acid-visit-choice','近观'),select=node('select','weak-acid-visit-target');select.setAttribute('aria-label','原模型实体近观位置');
 for(const [value,text]of Object.entries(labels)){const n=node('option',null,text);n.value=value;select.append(n);}
 select.addEventListener('change',()=>{if(!focus(select.value)&&near)select.value=near.key;});read.append(select);
 const status=node('small','weak-acid-visit-status','虚拟模型 · 非实测');status.setAttribute('aria-live','polite');
 const editor=button('weak-acid-model-edit','参数',()=>{if(near||historyOpen||mount.awaiting||dirty||!editing&&!overview(true))return;editing=!editing;paint();});editor.setAttribute('aria-expanded','false');
 const saveRecord=button('weak-acid-model-record','记录本组',record),historyButton=button('weak-acid-model-history','记录(0)',toggleHistory);
 historyButton.setAttribute('aria-expanded','false');historyButton.setAttribute('aria-controls','weak-acid-model-journal');
 const journal=node('section','weak-acid-model-journal'),journalTitle=node('strong',null,'历史模型计算 · 非实测'),journalRows=node('ol','weak-acid-model-journal-list');
 journal.setAttribute('aria-label','本次参观虚拟模型对照记录');journal.hidden=true;journal.append(journalTitle,journalRows);
 panel.append(begin,read,finish,back,editor,saveRecord,historyButton,status);
 // Only the two original abstract model parameters. Values and any expanded
 // computed reading stay out of the close optical view and out of a draft.
 const form=node('form','weak-acid-model-form');form.setAttribute('aria-label','虚拟数学模型参数');form.noValidate=true;form.autocomplete='off';
 const field=(key,title,lo,hi)=>{const label=node('label',null,title),n=node('input','weak-acid-model-'+key);
   n.type='number';n.min=String(lo);n.max=String(hi);n.step='any';n.inputMode='decimal';n.setAttribute('aria-label',title);label.append(n);form.append(label);
   n.addEventListener('input',()=>{if(mount.awaiting||historyOpen)return;dirty=true;problem='';journalMessage='';journalKey=null;n.removeAttribute('aria-invalid');paint();});return n;};
 const initial=field('initial','模型浓度 mol/L',0,.1),factor=field('factor','体积倍率 ×',1,100);
 const apply=node('button','weak-acid-model-apply','应用');apply.type='submit';
 const reset=button('weak-acid-model-cancel','还原草稿',()=>cancelDraft());form.append(apply,reset);
 form.addEventListener('submit',e=>{e.preventDefault();applyDraft();});
 const outputs=node('section','weak-acid-model-readouts');outputs.hidden=true;outputs.setAttribute('aria-label','已呈现的虚拟计算读数');
 const summary=node('div','weak-acid-model-summary');const details=node('details','weak-acid-model-details');details.append(node('summary',null,'计算明细'));
 const cells={};for(const [k,title]of [['stock','原液'],['diluted','稀液']]){
   const a=node('div',null,title+' '),p=node('output','weak-acid-model-'+k+'-ph'),v=node('output','weak-acid-model-'+k+'-volume');
   a.append(node('span',null,'pH '),p,node('span',null,' · V₀ '),v);summary.append(a);cells[k]={ph:p,volume:v};}
 const table=node('table',null),head=node('thead',null),tr=node('tr',null);for(const a of ['模型计算','原液','稀液'])tr.append(node('th',null,a));head.append(tr);table.append(head);
 const body=node('tbody',null);for(const [k,label]of [['alpha','电离比例'],['h','[H₃O⁺] mol/L'],['anion','[A⁻] mol/L']]){
   const row=node('tr',null),th=node('th',null,label);th.setAttribute('scope','row');row.append(th);
   for(const side of ['stock','diluted']){const td=node('td',null),out=node('output','weak-acid-model-'+side+'-'+k);td.append(out);row.append(td);cells[side][k]=out;}body.append(row);}
 table.append(body);details.append(table);outputs.append(summary,details);panel.append(form,outputs,journal);
 const pendingState=F({virtualModel:true,measurement:false,awaiting:true,running:false});
 const digits=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
 // The same formatting discipline as the existing original standalone page:
 // near-neutral nonzero virtual cases never print as exact pure water.
 const phText=p=>p===7?'7':p<7&&digits.format(p)==='7'?'略低于 7':digits.format(p);
 const alphaText=p=>{if(p===null)return '不适用';const v=p*100,s=digits.format(v);return v>0&&s==='0'?'＜0.001%':v<100&&s==='100'?'＜100%':s+'%';};
 const concentration=n=>{if(n===0)return '0';if(n>=.001)return String(Number(n.toPrecision(7)));const [raw,exponent]=n.toExponential(n>=9.9999999e-8&&n<1.0001e-7?8:5).split('e');let mantissa=raw.replace(/0+$/,'');if(mantissa.endsWith('.'))mantissa=mantissa.slice(0,-1);return mantissa+'e'+Number(exponent);};
 const recordKey=q=>JSON.stringify(q.params);
 const parameterText=(v,format)=>{const s=format(v);return Number(s)===v?s:String(v);};
 function renderJournal(){
   journalRows.replaceChildren();
   for(const row of rows){const li=node('li',null),title=node('b',null),p=row.params;
     title.textContent=parameterText(p.initial,concentration)+' mol/L · '+parameterText(p.factor,v=>digits.format(v))+' 倍';
     title.setAttribute('data-initial',String(p.initial));title.setAttribute('data-factor',String(p.factor));li.append(title);
     const list=node('dl',null);
     for(const [key,name,f]of [['alpha','电离比例',alphaText],['h','[H₃O⁺] mol/L',concentration],['anion','[A⁻] mol/L',concentration],['pH','pH',phText]]){
       const a=row.stock[key],b=row.diluted[key],term=node('dt',null,name),value=node('dd',null),left=node('span',null,f(a)),right=node('span',null,f(b));
       left.setAttribute('data-model-value',a===null?'':String(a));right.setAttribute('data-model-value',b===null?'':String(b));
       value.setAttribute('data-field',key);value.append(left,node('span',null,' → '),right);list.append(term,value);
     }li.append(list);journalRows.append(li);}
 }
 function retireRecordFrame(){recordPending=recordLease=null;}
 function closeHistory(){if(!historyOpen)return false;historyOpen=false;retireRecordFrame();paint();returnFocus();return true;}
 function toggleHistory(){if(historyOpen)return closeHistory();if(!pageActive||!active||near||handback||dirty||mount.awaiting||!rows.length||!overview(true))return false;
   editing=false;details.open=false;historyOpen=true;retireRecordFrame();paint();return true;}
 function record(){const r=recordAuthority(true);if(!r)return false;const key=recordKey(r.data);
   if(rows.some(x=>x.key===key)){journalMessage='这一组已记录';journalKey=key;paint();return false;}
   // The original calculated model owns the row; this is not a measured
   // concentration, pH, physical observation or preparation result.
   if(recordAuthority(true)!==r)return false;
   const row=F({key,params:r.data.params,stock:r.data.stock,diluted:r.data.diluted,source:r.solution,
     model:'original-virtual-weak-acid-equilibrium',virtualModel:true,calculated:true,measurement:false,observation:false,
     frame:F({seq:r.seq,revision:r.revision,layout:F(r.layout.slice()),extent:F(r.extent.slice())})});
   const replaced=rows.length===8;rows=F([row,...rows].slice(0,8));journalMessage=replaced?'已记录 · 替换最早一组':'已记录本组';journalKey=key;
   renderJournal();paint();return true;
 }
 function fields(){const q=mount.solution;if(!q)return;initial.value=String(q.params.initial);factor.value=String(q.params.factor);initial.removeAttribute('aria-invalid');factor.removeAttribute('aria-invalid');}
 function cancelDraft(){if(!active||historyOpen)return false;const pending=mount.cancelPending();if(!dirty&&!pending)return false;dirty=false;problem='';fields();paint();returnFocus();return true;}
 function applyDraft(){const r=overview(true);if(!active||near||historyOpen||!editing||!dirty||mount.awaiting||!r)return false;initial.removeAttribute('aria-invalid');factor.removeAttribute('aria-invalid');
   const result=mount.request(r,{initial:initial.value,factor:factor.value});if(!result.ok){problem=result.message||'草稿未应用';const n=result.field==='initial'?initial:result.field==='factor'?factor:null;if(n)n.setAttribute('aria-invalid','true');paint();return false;}
   dirty=false;problem='';fields();paint();returnFocus();return true;}
 function printData(receipt){const q=receipt?.data??null;if(printed===q){outputs.hidden=!q;return;}printed=q;outputs.hidden=!q;
   if(!q)details.open=false;
   for(const k of ['stock','diluted']){const v=q?.[k],rows=v?{ph:[phText(v.pH),v.pH],volume:[String(v.relativeVolume),v.relativeVolume],alpha:[alphaText(v.alpha),v.alpha],h:[concentration(v.h),v.h],anion:[concentration(v.anion),v.anion]}:null;
     for(const [key,o]of Object.entries(cells[k])){const x=rows?.[key];o.textContent=x?x[0]:'';if(x){o.setAttribute('data-value',x[1]===null?'':String(x[1]));if(key==='ph'&&x[0]==='略低于 7')o.setAttribute('aria-label','pH '+x[1]+'，略低于 7，不是纯水。');else o.removeAttribute('aria-label');}else{o.removeAttribute('data-value');o.removeAttribute('aria-label');}}}
 }
 fields();
 const stage=F({root:mount.holder,anchor:mount.anchor,getWorldAnchor:()=>mount.anchor.getWorldPosition(V())});
 const session=F({getState:()=>mount.data??pendingState});
 const station={name:filter.name,labName:'弱酸稀释对照',stationId:'chemistry-weak-acid',stage,session,anchor:mount.anchor,stationObject:mount.holder,
   get door(){return filter.door;},view:seat,approach:[],transfer:filter.transfer,transactionalTransfer:true,returnAimOnEarlyAbort:true,
   benchReach:p=>point(p)&&dist(p,seat)<.40,get pitch(){const a=stage.getWorldAnchor();return Math.atan2(a.y-1.65,dist(seat,a));},
   createStage:()=>stage,createSession:()=>session,createControls:()=>station.controls,controls:F({element:panel,setVisible}),cancelBenchAction:suspend};
 if(!mount.admit(station,visibleWhole))return null;host.append(entry,panel);
 function validPeer(r){return peers.includes(r)&&r.door===station.door&&filter.scienceRouting?.has(r)&&within(r.anchor,hall)&&shown(r.anchor)&&within(r.stationObject,hall)&&shown(r.stationObject);}
 function connected(a,b){return a===station&&peers.includes(b)||b===station&&peers.includes(a);}
 function healthy(a,b){return !dead&&connected(a,b)&&validPeer(a===station?b:a)&&mount.healthy()&&mount.holder.parent===hall&&shown(mount.holder)&&scene.getObjectById(mount.anchor.id)===mount.anchor;}
 const allHealthy=()=>!dead&&mount.healthy()&&peers.every(r=>validPeer(r));
 function free(p,hull,margin=radius){return point(p)&&hull.classify(p)==='inside'&&!hull.rects.some(r=>p.x>r.minX-margin+1e-8&&p.x<r.maxX+margin-1e-8&&p.z>r.minZ-margin+1e-8&&p.z<r.maxZ+margin-1e-8);}
 function scopeOK(s,menu=false,atSeat=true){const gl=renderer.getContext?.();return !dead&&s?.inRoom&&!s.hidden&&s.focused!==false&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&!s.moving&&
   (!s.busy||menu&&s.directoryOpen&&!s.labOpen&&!s.destinationsOpen)&&(!atSeat||s.atBench)&&
   (s.room===station||validPeer(s.room))&&allHealthy()&&free(s.position,station.door)&&s.renderer===renderer&&s.scene===scene&&gl?.canvas===canvas&&gl.isContextLost?.()===false;}
 function canRoute(fromFinder=false){return !near&&!handback&&!mount.awaiting&&scopeOK(scope(),fromFinder);}
 function canReturn(){const s=scope();return !near&&!handback&&!mount.awaiting&&s?.room===station&&scopeOK(s);}
 function onTransfer(a,b){if(b===station&&validPeer(a))origin=a;}
 function go(to){const s=scope();if(!canRoute()||!connected(s.room,to)||!requestRoute(to))return false;historyOpen=false;retireRecordFrame();returnFocus();return true;}
 function setVisible(v){active=!!v&&!dead&&allHealthy();if(!active){if(panel.contains(d.activeElement))returnFocus();suspend();editing=false;dirty=false;problem='';journalMessage='';journalKey=null;fields();handback=false;}panel.hidden=!active;paint();}
 function activate(){const s=scope();if(s?.room!==station||!s.atBench||!allHealthy())return false;setVisible(true);return true;}
 function segment(a,b,hull){let prev=a;const n=Math.max(1,Math.ceil(dist(a,b)/.045));for(let i=1;i<=n;i++){
   const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},p=motion.step(prev,{dx:q.x-prev.x,dz:q.z-prev.z},hull.rects,bounds,radius);
   if(dist(p,q)>1e-6||!free(p,hull))return false;prev=p;}return true;}
 function route(p,goal){const hull=station.door;if(!free(p,hull)||!free(goal,hull)||dist(p,goal)<1e-7)return null;if(segment(p,goal,hull))return [F({...goal})];
   const local=[[-.625,.15],[-.625,1.55],[-.625,2.30],[0,.15],[0,1.55],[0,2.35],[.85,.15],[.85,1.65],[.85,2.55],[1.75,.15],[1.75,1.4],[1.75,2.55],[-1.25,.15],[-1.25,1.25],[-2.02,2.12],[-2.55,.15],[-2.55,2.20],[-3.97,2.20],[-3.97,-2.08]];
   const nodes=[p,...peers.map(r=>r.view),...local.map(q=>hull.toWorld(...q)),goal].filter((q,i,a)=>free(q,hull)&&(i===0||i===a.length-1||dist(q,p)>1e-7&&dist(q,goal)>1e-7));
   const end=nodes.length-1,ds=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),done=new Set();ds[0]=0;
   while(done.size<nodes.length){let i=-1,best=Infinity;for(let j=0;j<nodes.length;j++)if(!done.has(j)&&ds[j]<best){best=ds[j];i=j;}if(i<0)return null;
     if(i===end){const a=[];while(i>0){a.unshift(F({...nodes[i]}));i=prev[i];}return a;}done.add(i);
     for(let j=1;j<nodes.length;j++)if(!done.has(j)&&ds[i]+dist(nodes[i],nodes[j])<ds[j]&&segment(nodes[i],nodes[j],hull)){ds[j]=ds[i]+dist(nodes[i],nodes[j]);prev[j]=i;}}
   return null;}
 function plan(a,b,p){return healthy(a,b)?route(p,b.view):null;}
 function recover(p){return allHealthy()?route(p,seat):null;}
 const layout=()=>{const b=canvas.getBoundingClientRect?.();return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>=32&&b.height>=32?[b.left,b.top,b.width,b.height]:null;};
 function frameContext(){const s=scope(),gl=renderer.getContext?.(),l=layout(),seq=renderer.info?.render?.frame;
   if(!active||s?.room!==station||!scopeOK(s)||dist(s.position,seat)>.065||!l||!Number.isSafeInteger(seq)||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
      ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return null;
   return {gl,l,seq,extent:[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight]};}
 const snapshot=()=>({position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),fov:camera.fov,near:camera.near,far:camera.far,zoom:camera.zoom,filmOffset:camera.filmOffset,aspect:camera.aspect,view:camera.view?{...camera.view}:null});
 function restore(s){camera.position.copy(s.position);camera.quaternion.copy(s.quaternion);camera.up.copy(s.up);for(const k of ['fov','near','far','zoom','filmOffset','aspect'])camera[k]=s[k];const l=layout();if(l)camera.aspect=l[2]/l[3];camera.view=s.view?{...s.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 const pose=()=>[...camera.matrixWorld.elements,...camera.projectionMatrix.elements];
 const model=mount.model,source=()=>mount.solution;
 // Preserve each original mesh callback. A record can use only the four
 // current front-facing original datum meshes submitted in the exact
 // same world/camera draw, not merely a valid geometry or another hall.
 const drawnFaces=new Map();
 const appearance=(face,geometry,material)=>F({geometry,material,position:geometry?.attributes?.position?.version,index:geometry?.index?.version,map:material?.map,mapVersion:material?.map?.version,matrix:F(face.matrixWorld.elements.slice())});
 const unchangedFace=(face,a)=>!!a&&a.geometry===face.geometry&&a.material===face.material&&a.position===face.geometry?.attributes?.position?.version&&a.index===face.geometry?.index?.version&&a.map===face.material?.map&&a.mapVersion===face.material?.map?.version&&same(a.matrix,face.matrixWorld.elements)&&shown(face)&&face.layers.test(camera.layers)&&opaque(face.material);
 function bindFace(face){if(!face?.isMesh||drawnFaces.has(face))return;const old=face.onAfterRender;
   const hook=function(display,world,eye,geometry,material,...args){old?.call(this,display,world,eye,geometry,material,...args);const p=recordPending;
     if(p&&display===renderer&&world===scene&&eye===camera&&p.token.camera===eye&&p.token.solution===source()&&shown(face)&&within(face,model.apparatus)&&face.layers.test(eye.layers)&&geometry===face.geometry&&material===face.material&&geometry?.attributes?.position?.count>0&&opaque(material))p.faces.set(face,appearance(face,geometry,material));};
   drawnFaces.set(face,{old,hook});face.onAfterRender=hook;
 }
 for(const k of ['stock','diluted']){const p=model.apparatus.getObjectByName(k+'-model-ph-index');for(const o of p?.children??[])if(o.name==='ph-index-value')bindFace(o);for(const f of model.cups[k].printedFaces)bindFace(f);}
 function prepareRecordFrame(token){retireRecordFrame();if(!pageActive||!token||!active||near||handback||historyOpen||dirty||token.camera!==camera||token.c?.room!==station||token.solution!==source())return null;
   const s=scope();if(!scopeOK(s)||s.room!==station||dist(s.position,seat)>=.065)return null;
   recordPending={token,faces:new Map()};return recordPending;
 }
 function presentRecordFrame(t){const prior=recordPending;recordPending=null;recordLease=null;if(!t||t!==prior)return false;
   const r=overview(true);if(!r||r.seq!==t.token.c.seq+1||r.solution!==t.token.solution||r.data!==t.token.data||r.revision!==t.token.revision||!same(r.pose,t.token.pose)||wholeFrame!==r||!wholeVisible||wholeGeometry?.sources?.length!==4)return false;
   if(!wholeGeometry.sources.every(q=>unchangedFace(q.face,t.faces.get(q.face))))return false;
   recordLease={receipt:r,faces:t.faces};return true;
 }
 function recordAuthority(fresh=false,receipt=null){if(!pageActive||!active||near||handback||historyOpen||dirty||mount.awaiting||!recordLease)return null;
   const r=fresh?overview(true):receipt??overview();if(!r||recordLease.receipt!==r||wholeFrame!==r||!wholeVisible||wholeGeometry?.q!==r.solution||wholeGeometry.sources?.length!==4||r.data!==mount.data||r.solution!==source())return null;
   const points=[];for(const q of wholeGeometry.sources){if(!unchangedFace(q.face,recordLease.faces.get(q.face)))return null;const v=q.point.clone().project(camera);
     if(![v.x,v.y,v.z].every(Number.isFinite)||Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=.99)return null;
     points.push([r.layout[0]+(v.x+1)*r.layout[2]/2,r.layout[1]+(1-v.y)*r.layout[3]/2]);}
   const css=globalThis.getComputedStyle?.(canvas);if(!css||canvas.isConnected===false||canvas.hidden||css.display==='none'||['hidden','collapse'].includes(css.visibility)||Number(css.opacity)===0||typeof d.elementFromPoint!=='function')return null;
   // Fail closed if the source points are not actually exposed to the user.
   if(!points.every(([x,y])=>{const el=d.elementFromPoint(x,y);return el===canvas||el===root;}))return null;
   return r;
 }
 function sourceMode(readLow=false){return model.apply({result:source(),showParticles:true,boardMode:'aliquot',view:'orbit'},readLow?'read':canvas.clientWidth<540||canvas.clientHeight<400,false);}
 function target(key,eye){if(!labels[key])return null;const [which,kind]=key.split('-'),ph=kind==='ph',group=model.apparatus.getObjectByName(which+(ph?'-model-ph-index':'-volume-cursor'));
   const xs=ph?group?.children.filter(o=>o.name==='ph-index-value'):[...model.cups[which].printedFaces];if(!xs?.length)return null;
   const face=xs.find(o=>shown(o)&&V(0,0,1).transformDirection(o.matrixWorld).dot(eye.clone().sub(o.getWorldPosition(V())))>0);
   if(!face||!within(face,model.apparatus))return null;
   const at=(x,y)=>face.localToWorld(V(x*face.geometry.parameters.width,y*face.geometry.parameters.height,0));
   const low=i=>.5-(.937-.869*i/100),volume=which==='stock'?1:source().params.factor;
   // At >10 the old physical ruler's printed major numbers are 10,25,50,
   // 75,100; retain an actual nearby major and the actual cursor in one
   // selectively enlarged view. No interpolation or replacement tick marks.
   let lo=0,hi=10,major=null,margin=1;
   if(!ph&&volume>10){major=[10,25,50,75,100].reduce((a,k)=>Math.abs(k-volume)<Math.abs(a-volume)?k:a,10);
     const delta=Math.abs(major-volume),center=(major+volume)/2,span=Math.max(10,delta+1.5);
     lo=Math.max(0,Math.min(100-span,center-span/2));hi=lo+span;margin=.45;}
   const interval=hi-lo,levels=[lo,(lo+hi)/2,hi];
   const points=ph?[-.42,.42].flatMap(x=>[-.42,.42].map(y=>at(x,y))).concat([at(0,0)]):[-.30,0,.30].flatMap(x=>levels.map(i=>at(x,low(i))));
   if(!ph&&major!==null)points.push(at(-.23,low(major)));
   const fit=ph?[-.49,.49].flatMap(x=>[-.49,.49].map(y=>at(x,y))):[-.48,.48].flatMap(x=>[lo-margin,hi+margin].map(i=>at(x,low(i))));
   const front=ph?null:group.children.filter(o=>o.name===which+'-cursor-tip').sort((a,b)=>a.getWorldPosition(V()).distanceToSquared(eye)-b.getWorldPosition(V()).distanceToSquared(eye))[0];
   if(!ph){if(!front||!shown(front)||Math.abs(group.position.y-model.apparatus.getObjectByName(which+'-liquid-surface').position.y)>1e-9)return null;const b=new T.Box3().setFromObject(front,true);
     for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])fit.push(V(x,y,z));}
   const center=fit.reduce((q,p)=>q.add(p),V()).multiplyScalar(1/fit.length);
   return {key,which,ph,group,face,front,points,fit,center,interval,lo,hi,major,faceWorld:face.matrixWorld.elements.slice(),cursorWorld:front?.matrixWorld.elements.slice()??null};
 }
 function available(l){const r=panel.getBoundingClientRect?.(),H=l[3],W=l[2];let top=Math.min(H*.40,W<650?157:149);
   if(r&&[r.top,r.bottom,r.left,r.right].every(Number.isFinite)&&r.bottom>r.top&&r.bottom-l[1]<H*.74&&r.left<l[0]+W&&r.right>l[0])top=Math.max(top,r.bottom-l[1]+12);
   const bottom=H-22;if(bottom-top<110||W<220)return null;return {top,bottom,mid:(top+bottom)/2};}
 function project(){if(!near)return false;const l=layout(),a=l&&available(l);if(!a)return false;
   if(!sourceMode(!near.t.ph)||!mount.healthy())return false;
   camera.position.copy(near.saved.position);camera.up.set(0,1,0);camera.lookAt(near.t.center);
   camera.near=near.saved.near;camera.far=near.saved.far;camera.zoom=1;camera.filmOffset=0;camera.aspect=l[2]/l[3];camera.clearViewOffset();camera.updateMatrixWorld(true);
   let x=0,y=0;for(const p of near.t.fit){const q=p.clone().applyMatrix4(camera.matrixWorldInverse);if(!(q.z<-.1))return false;x=Math.max(x,Math.abs(q.x/q.z));y=Math.max(y,Math.abs(q.y/q.z));}
   const xFraction=Math.max(.55,(l[2]-32)/l[2]),yFraction=(a.bottom-a.top)/l[3]*.83;
   camera.fov=Math.max(1.5,2*Math.atan(Math.max(x/(camera.aspect*xFraction),y/yFraction))*180/Math.PI);if(camera.fov>75)return false;
   const w=Math.round(l[2]),h=Math.round(l[3]);camera.setViewOffset(w,h,0,Math.round(h/2-a.mid),w,h);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   near.area=a;return true;}
 function clearScreen(points){return points.every(([x,y])=>{const el=d.elementFromPoint?.(x,y);return !el||el===canvas||el===root;});}
 const ray=new T.Raycaster(),box=new T.Box3(),scratch=V(),boundsCache=new WeakMap();
 function stockFor(t,eye){const search=new T.Box3().setFromPoints([eye,...t.fit]).expandByScalar(.025),out=[];
   scene.traverseVisible(o=>{if(!o.isMesh||o.material?.isShaderMaterial&&o.material.side===T.BackSide||![].concat(o.material??[]).some(opaque))return;
     const g=o.geometry,version=[g?.attributes.position?.version,g?.index?.version,o.instanceMatrix?.version],mask=[].concat(o.material??[]).map(m=>opaque(m)?m.id+':'+m.side:-1),m=o.matrixWorld.elements;let q=boundsCache.get(o);
     if(!q||q.g!==g||!same(q.version,version)||!same(q.mask,mask)||!same(q.matrix,m)){
       if(o.isInstancedMesh){if(!o.boundingBox||q&&!same(q.version,version))o.computeBoundingBox?.();if(!o.boundingBox)return;box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}
       else{if(g&&(!g.boundingBox||q&&!same(q.version,version)))g.computeBoundingBox();if(!g?.boundingBox)return;box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);}
       q={o,b:box.clone(),g,version,mask,matrix:m.slice()};boundsCache.set(o,q);}
     if(q.b.intersectsBox(search))out.push(q);});return out;}
 function hitAt(p,eye,stock){ray.set(eye,p.clone().sub(eye).normalize());ray.far=p.distanceTo(eye)+.00008;
   const objs=stock.filter(q=>q.b.containsPoint(eye)||(ray.ray.intersectBox(q.b,scratch)&&scratch.distanceTo(eye)<=ray.far)).map(q=>q.o);
   const hits=ray.intersectObjects(objs,false);ray.far=Infinity;return hits.find(h=>opaque(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material))?.object??null;}
 function projectPoint(p,l,area){const v=p.clone().project(camera);if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=.99)return null;
   const x=(v.x+1)*l[2]/2,y=(1-v.y)*l[3]/2;if(x<10||x>l[2]-10||y<area.top||y>area.bottom)return null;return [l[0]+x,l[1]+y];}
 function proofFor(l,p){const t=near.t;scene.updateMatrixWorld(true);if(!shown(t.face)||!within(t.face,model.apparatus)||!same(t.faceWorld,t.face.matrixWorld.elements)||t.front&&(!shown(t.front)||!same(t.cursorWorld,t.front.matrixWorld.elements)))return null;const eye=camera.getWorldPosition(V()),stock=stockFor(t,eye),old=geometryCache;
   if(old&&old.t===t&&same(old.l,l)&&same(old.pose,p)&&same(old.stock,stock))return old.value&&clearScreen(old.value.screen)?old.value:null;
   geometryCache={t,l:l.slice(),pose:p.slice(),stock,value:null};const screen=[];
   for(const pt of t.points){const q=projectPoint(pt,l,near.area);if(!q||hitAt(pt,eye,stock)!==t.face)return null;screen.push(q);}
   const span=t.ph?Math.min(Math.abs(screen[1][1]-screen[0][1]),Math.abs(screen[3][1]-screen[2][1])):Math.min(...[0,3,6].map(i=>Math.abs(screen[i+2][1]-screen[i][1])));
   const fontPx=t.ph?span/.84*65/94*.78:span/(.869*t.interval/100)*34/1150*.78;
   if(!Number.isFinite(fontPx)||fontPx<(t.ph?22:18))return null;
   const cursor=[];
   if(t.front){const g=t.front.geometry,a=g.attributes.position,index=g.index;for(let k=0,n=index?.count??a.count;k+2<n&&cursor.length<3;k+=3){
      const ps=[0,1,2].map(j=>V().fromBufferAttribute(a,index?index.getX(k+j):k+j).applyMatrix4(t.front.matrixWorld)),pt=ps.reduce((q,v)=>q.add(v),V()).multiplyScalar(1/3),
        normal=ps[1].clone().sub(ps[0]).cross(ps[2].clone().sub(ps[0]));if(normal.dot(eye.clone().sub(pt))<=0)continue;
      const q=projectPoint(pt,l,near.area);if(q&&hitAt(pt,eye,stock)===t.front){cursor.push(F({triangle:k/3,point:F(pt.toArray())}));screen.push(q);}}
      if(cursor.length<3)return null;}
   if(!clearScreen(screen))return null;const v=F({face:t.face,cursor:t.front,screen:F(screen.map(F)),faceSamples:t.points.length,cursorSamples:F(cursor),fontPx,source:source(),relativeVolume:mount.data[t.which].relativeVolume,pH:mount.data[t.which].pH,volumeUnit:'V₀',pHUnit:'dimensionless',rulerRange:t.ph?null:F([t.lo,t.hi]),majorMark:t.major,measurement:false,record:false});
   geometryCache.value=v;return v;}
 // An ordinary submitted camera may still be occluded by a new object.
 // Calculated readouts are not physical measurements, but they must refer to
 // the actual visible original source model in this exact frame. Only a
 // selective near observation uses the stricter screen-overlay authority.
 function visibleWhole(r,fresh=false){if(!fresh&&wholeFrame===r)return wholeVisible;
   wholeFrame=r;wholeVisible=false;scene.updateMatrixWorld(true);const eye=camera.getWorldPosition(V()),q=source(),sources=[];
   for(const key of ['stock-ph','diluted-ph','stock-volume','diluted-volume']){const t=target(key,eye);if(!t)return false;
     const v=t.ph?t.face.getWorldPosition(V()):t.face.localToWorld(V(-.23*t.face.geometry.parameters.width,(.5-(.937-.869*(t.which==='stock'?1:q.params.factor)/100))*t.face.geometry.parameters.height,0));
     const p=v.clone().project(camera);if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=.99)return false;sources.push({face:t.face,point:v});}
   const stock=stockFor({fit:sources.map(a=>a.point)},eye),matrix=pose(),old=wholeGeometry;
   if(old&&old.q===q&&same(old.pose,matrix)&&same(old.stock,stock)&&sources.every((a,i)=>a.face===old.sources[i].face&&a.point.distanceToSquared(old.sources[i].point)<1e-16))return wholeVisible=old.ok;
   const ok=sources.every(a=>hitAt(a.point,eye,stock)===a.face);wholeGeometry={q,pose:matrix,stock,sources,ok};return wholeVisible=ok;
 }
 function overview(fresh=false){if(near||handback||!active)return null;const s=scope();if(!scopeOK(s)||s.room!==station||dist(s.position,seat)>=.065)return null;const a=mount.read(fresh);return a?.camera===camera&&a.model===mount.holder&&a.wholeFrustum?a:null;}
 function enter(key){const old=overview(true);if(!old||historyOpen||dirty||mount.awaiting)return false;retireRecordFrame();const t=target(key,camera.position.clone());if(!t)return false;
   editing=false;near={t,saved:snapshot(),key,area:null};mount.revoke();latest=ticket=geometryCache=null;host.setAttribute('data-weak-acid-close','');if(!project()){leave();return false;}paint();returnFocus();return true;}
 function current(fresh=false){const c=frameContext(),r=latest;return near&&r&&c&&r.camera===camera&&r.gl===c.gl&&r.seq===c.seq&&same(r.layout,c.l)&&same(r.extent,c.extent)&&same(r.pose,pose())&&r.source===source()&&clearScreen(r.screen)&&(!fresh||proofFor(c.l,r.pose))?r:null;}
 function focus(key){if(!near||!current(true)||!labels[key])return false;const t=target(key,near.saved.position);if(!t)return false;const prior=near;near={...near,t,key};latest=ticket=geometryCache=null;
   if(!project()){near=prior;project();paint();return false;}paint();return true;}
 function leave(){if(!near)return false;const {saved}=near;near=null;latest=ticket=geometryCache=null;sourceMode(false);mount.revoke();restore(saved);host.removeAttribute('data-weak-acid-close');handback=true;paint();returnFocus();return true;}
 function suspend(){retireRecordFrame();historyOpen=false;wholeFrame=wholeGeometry=null;wholeVisible=false;if(near)leave();if(mount.cancelPending()){dirty=false;problem='';fields();}latest=ticket=geometryCache=null;mount.revoke();if(scope()?.room!==station||!allHealthy())handback=false;paint();}
 function journalPageHide(){pageActive=false;suspend();}
 function journalPageShow(){pageActive=true;retireRecordFrame();paint();}
 function resize(){retireRecordFrame();if(!near)return;latest=ticket=geometryCache=null;mount.revoke();}
 function prepareNear(){latest=ticket=null;if(!near||mount.awaiting||!frameContext()||!project())return null;
   const c=frameContext();if(!c)return null;ticket=F({c,pose:F(pose()),t:near.t,source:source()});return ticket;}
 function presentNear(t){const c=frameContext();if(!near||t!==ticket||!c||t.t!==near.t||t.source!==source()||c.gl!==t.c.gl||c.seq!==t.c.seq+1||!same(c.l,t.c.l)||!same(c.extent,t.c.extent)||!same(t.pose,pose())||!(renderer.info.render.triangles>0)){latest=ticket=null;paint();return false;}
   const v=proofFor(c.l,t.pose);ticket=null;if(!v){latest=null;paint();return false;}
   latest=F({...v,scene,model:mount.holder,camera,gl:c.gl,seq:c.seq,layout:F(c.l.slice()),extent:F(c.extent.slice()),pose:t.pose,observation:true,interaction:false});paint();return true;}
 function ordinary(){if(!active&&!handback)return;if(handback&&!near&&mount.submission?.camera===camera&&scope()?.room===station)handback=false;paint();}
 function paint(){if(dead)return;const close=!!near,ready=!!current(),full=overview(),waiting=mount.awaiting;
   begin.hidden=close||historyOpen;begin.disabled=historyOpen||!full||dirty||waiting;read.hidden=finish.hidden=!close;select.disabled=!ready;finish.disabled=false;back.hidden=close;back.disabled=!canReturn();
   editor.hidden=close||historyOpen;editor.disabled=historyOpen||dirty||waiting||!editing&&!full;const editLabel=editing?'收起参数':'参数';if(editor.textContent!==editLabel)editor.textContent=editLabel;editor.setAttribute('aria-expanded',String(editing));
   form.hidden=close||historyOpen||!editing;initial.disabled=factor.disabled=historyOpen||!editing||!full||waiting;apply.disabled=historyOpen||!editing||!full||!dirty||waiting;reset.disabled=!dirty&&!waiting;
   const cancelLabel=waiting?'撤销待呈现':'还原草稿';if(reset.textContent!==cancelLabel)reset.textContent=cancelLabel;
   printData(!close&&!historyOpen&&full&&!dirty&&!waiting?full:null);
   const canSave=!!full&&!!recordAuthority(false,full);saveRecord.hidden=close||historyOpen;saveRecord.disabled=!canSave;
   journal.hidden=!historyOpen;historyButton.hidden=close||!historyOpen&&!rows.length;historyButton.disabled=!historyOpen&&(!pageActive||!full||dirty||waiting||!rows.length);
   const historyLabel=historyOpen?'收起记录':'记录('+rows.length+')';if(historyButton.textContent!==historyLabel)historyButton.textContent=historyLabel;
   historyButton.setAttribute('aria-expanded',String(historyOpen));
   if(close&&select.value!==near.key)select.value=near.key;
   const label=close?(ready?'虚拟模型 · 非实测':'等待原实体清晰画面'):historyOpen?'历史虚拟模型计算 · 非实测':waiting?'等待当前虚拟模型画面':dirty?(problem||'草稿未应用 · 读数暂停'):full?'虚拟模型计算 · 非实测'+(journalKey===recordKey(full.data)&&journalMessage?' · '+journalMessage:recordLease?.receipt===full&&!canSave?' · 收起遮挡后记录':''):'等待当前画面';
   if(status.textContent!==label)status.textContent=label;}

 function updateNav(){const s=scope();if((near||mount.awaiting||historyOpen)&&(!scopeOK(s)||s.room!==station||!s.atBench))suspend();if(active&&(s.room!==station||!s.atBench||!allHealthy())){setVisible(false);}
   const expose=scopeOK(s)&&validPeer(s.room)&&!near&&!handback;entry.hidden=!expose;entry.disabled=!expose;if(!expose&&d.activeElement===entry)returnFocus();paint();}
 function key(e,k){if(!historyOpen&&!near&&!handback&&!mount.awaiting)return false;if(k==='escape'){if(historyOpen)closeHistory();else if(near)leave();else if(mount.awaiting)cancelDraft();e.preventDefault();return true;}if(panel.contains(e.target)&&e.target?.matches('input,select,button'))return false;
   if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown',' ','e','enter'].includes(k)){e.preventDefault();return true;}return false;}
 function dispose(){if(dead)return false;setVisible(false);dead=true;for(const [face,{old,hook}]of drawnFaces)if(face.onAfterRender===hook)face.onAfterRender=old;drawnFaces.clear();mount.release(station);entry.remove();panel.remove();return true;}
 return F({station,entry,panel,connected,healthy,canRoute,onTransfer,plan,recover,activate,updateNav,suspend,resize,prepareNear,presentNear,ordinary,key,dispose,prepareRecordFrame,presentRecordFrame,retireRecordFrame,journalPageHide,journalPageShow,journalRows:()=>rows,handoverReceipt:()=>recordAuthority(true),get historyOpen(){return historyOpen;},get near(){return !!near;},get handback(){return handback;},get blocked(){return historyOpen||!!near||handback||mount.awaiting;},get proof(){return current(true);},get reading(){return overview(true);},get focusKey(){return near?.key??null;},get origin(){return origin;}});
}
return F({install});
});
