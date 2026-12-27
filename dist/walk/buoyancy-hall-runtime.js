/* A single real apparatus in the Physics pavilion; all local lengths in
 * the donor model remain cm, and the room/table/Walker remains metres.
 * No extra renderer, HTML frame, simulated second experiment, or clock.
 */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceBuoyancyHallRuntime=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const hallOf=n=>{for(let p=n;p;p=p.parent)if(p.name==='physics pavilion')return p;return null;};
const shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
const exactKey=q=>[q.bottom,q.mass,q.density].map(x=>x.toFixed(6)).join('|')+(q.specimenShape==='round'?'|specimen:round':'');
const sameQ=(a,b)=>a&&b&&Object.keys(a).every(k=>a[k]===b[k]);
function install({T,scene,campus,prism,lens,circuit,core,donor,orbit,tableFactory,renderer,root,canvas,controlsHost,
  motion,radius,bounds,scope,requestRoute,returnFocus,pressureCore=globalThis.PressureCore,pressureDonor=globalThis.PressureStage}={}){
 const hall=hallOf(prism?.stage?.root),old=prism?.door;
 if(!hall||hallOf(lens?.stage?.root)!==hall||hallOf(circuit?.station?.stage?.root)!==hall||
    lens.door!==old||circuit.station.door!==old||!Array.isArray(old?.rects)||
    !donor?.buildApparatus||!core?.solve||!orbit?.pose||!tableFactory?.build)return null;
 const table=tableFactory.build(T,hall,{x:2.85,z:-1.55,floorY:0,yaw:0});
 if(!table)return null;
 let model=null,panel=null,entry=null,pressureRig=null,pressureCarrier=null;
 const depthCopies=[];
 function releaseDepthCopies(){for(const {mesh,base,copy} of depthCopies){
   if(mesh.material===copy)mesh.material=base;copy.dispose();
 }depthCopies.length=0;}
 const peers=[prism,lens,circuit.station];
 const reject=()=>{for(const p of peers)p.door=old;entry?.remove();panel?.remove();releaseDepthCopies();model?.dispose();pressureRig?.dispose();pressureCarrier?.removeFromParent();table.dispose();return null;};
 try{
 const carrier=new T.Group();carrier.name='buoyancy apparatus | shared cm datum';
 carrier.position.set(.1259124926567078,.8930249994993209,0);carrier.scale.setScalar(.035);table.root.add(carrier);
 model=donor.buildApparatus(T,carrier,{document:controlsHost.ownerDocument,core,specimenShapes:true,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
 if(!model||typeof model.setSpecimenShape!=='function'||typeof model.specimenWitnesses!=='function'||model.specimenShape!=='rectangular')return reject();
 const footprint=table.collisionBounds(),seat=freeze(old.toWorld(2.85,-.39));
 if(!footprint||!point(seat)||old.classify(seat)!=='inside'||old.rects.some(r=>footprint.minX<r.maxX&&footprint.maxX>r.minX&&footprint.minZ<r.maxZ&&footprint.maxZ>r.minZ))return reject();
 const door=freeze({...old,rects:freeze([...old.rects,footprint])});
 
 const anchor=new T.Object3D();anchor.name='buoyancy observation anchor';anchor.position.set(-3.54,11.66,0);carrier.add(anchor);
 const aim=()=>anchor.getWorldPosition(new T.Vector3());
 let q=freeze(core.solve(core.defaults)),rows=[],receipt=null,prepared=null,near=false,nearImage=false,
   grip=null,turn=null,angle={azimuth:0,elevation:15},parked=false,active=false,readingStatus='', editLease=null,firstSeat=false;
 let pressureMode=false,pressurePending=null,pressureReceipt=null,savedNear=null,
   pressureNear=false,pressureFocus=false,pressureEye=null,pressureTurn=null,pressureGrip=null,pressureAction=null,pressureAngle={azimuth:0,elevation:0,zoom:1};
 let pressureRows=[],pressureSavedKey=null,pressureSavedText='',pressureFinder=null,buoyancyFinder=null,pressureConfirmedVessel='rectangular';
 let sampleFocus=false,sampleAngle={azimuth:0,elevation:55,zoom:1},sampleTap=null,sampleIntent=null,sampleOrigin=null;
 let confirmedSpecimen='rectangular',specimenAction=null;
 if(!model.applySolution(q))return reject();
 const eye=new T.OrthographicCamera(-1,1,1,-1,.04,20);
 const d=controlsHost.ownerDocument,main=root.parentElement;
 const node=(tag,id,text)=>{const n=d.createElement(tag);if(id)n.id=id;if(text!=null)n.textContent=text;return n;};
 const button=(id,text,fn)=>{const b=node('button',id,text);b.setAttribute('type','button');b.addEventListener('click',fn);return b;};
 panel=node('section','buoy-hall-controls');panel.setAttribute('aria-label','浮力实验台');panel.hidden=true;
 const header=node('div');header.className='buoy-hall-head';
 const title=node('strong',null,'浮力实验台');
 const view=button('buoy-hall-near','受力近看',()=>setNear(!near));
 view.setAttribute('aria-pressed','false');header.append(title,view);
 const swap=button('buoy-hall-exchange','静水压强',exchange);
 swap.hidden=!pressureCore?.solve||!pressureDonor?.buildApparatus;swap.disabled=true;
 const pressureNearButton=button('buoy-hall-pressure-near','近看',()=>setPressureNear(!pressureNear));
 pressureNearButton.hidden=true;pressureNearButton.disabled=true;pressureNearButton.setAttribute('aria-pressed','false');
 if(!swap.hidden)header.append(swap,pressureNearButton);
 const readings=node('div','buoy-hall-readings');readings.className='buoy-hall-readings';readings.setAttribute('aria-label','同一观察的测量读数');
 const makeOutput=(label,id)=>{const a=node('div'),caption=node('span',null,label),v=node('output',id,'—');a.append(caption,v);readings.append(a);return v;};
 const tension=makeOutput('测力计','buoy-hall-tension'),volume=makeOutput('排液','buoy-hall-volume'),level=makeOutput('液面','buoy-hall-level');
 const force=makeOutput('浮力','buoy-hall-force');force.parentElement.hidden=true;
 const params=node('details','buoy-hall-params');params.append(node('summary',null,'调参数'));
 const inputs={};const param=(label,id,input)=>{const l=node('label',null,label);input.id=id;l.setAttribute('for',id);l.append(input);params.append(l);return input;};
 const bottom=node('input');bottom.setAttribute('type','range');bottom.setAttribute('min',String(core.limits.bottomMin));bottom.setAttribute('max',String(core.limits.bottomMax));bottom.setAttribute('step','.01');inputs.bottom=param('底高 / cm','buoy-hall-bottom',bottom);
 const bottomLabel=node('output','buoy-hall-bottom-read','—');params.append(bottomLabel);
 // The actual suspended 80 cm³ sample and existing liquid plate already
 // support the Core's bounded masses/densities. Retain the fast presets;
 // an intentional custom edit is a local draft, not a new measurement.
 const customFields={};
 const customFormat=(key,n)=>key==='mass'?String(n):(n/1000).toFixed(2);
 const customDirty=()=>Object.values(customFields).some(x=>x.dirty);
 function select(key,label,values,customLabel,min,max,step){
   const s=node('select');for(const [value,text] of values){const n=node('option',null,text);n.value=String(value);s.append(n);}
   const own=node('option',null,'自定…');own.value='custom';s.append(own);inputs[key]=param(label,'buoy-hall-'+key,s);
   const field=node('input');field.setAttribute('type','number');field.setAttribute('min',String(min));field.setAttribute('max',String(max));
   field.setAttribute('step',String(step));field.setAttribute('inputmode',key==='mass'?'numeric':'decimal');
   param(customLabel,'buoy-hall-'+key+'-custom',field);field.parentElement.hidden=true;field.disabled=true;
   const x=customFields[key]={field,row:field.parentElement,values:values.map(v=>v[0]),active:false,dirty:false,error:''};
   field.addEventListener('input',()=>{
     if(!params.open||!x.active||x.row.hidden||field.disabled)return;
     x.dirty=true;x.error='';field.removeAttribute('aria-invalid');syncCustomUI(valid()||editAllowed());syncStatus();
   });
   field.addEventListener('keydown',e=>{
     if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!params.open||!x.active||x.row.hidden)return;
     if(e.key==='Enter'&&customDirty()){e.preventDefault();e.stopPropagation();applyCustom();}
     if(e.key==='Escape'&&(customDirty()||x.values.includes(q[key]))){e.preventDefault();e.stopPropagation();cancelCustomDrafts();invalid();if(x.row.hidden)s.focus({preventScroll:true});}
   });
   return s;
 }
 select('mass','物块质量',[[160,'160 g'],[200,'200 g'],[240,'240 g']],'自定质量 / g',core.limits.massMin,core.limits.massMax,1);
 select('density','液体密度',[[1000,'1.00 g/cm³'],[1120,'1.12 g/cm³']],'自定液密 / g/cm³',core.limits.densityMin/1000,core.limits.densityMax/1000,.01);
 const specimenChoice=node('select','buoy-hall-specimen');
 for(const [value,label]of [['rectangular','方柱 · 80 cm³'],['round','圆柱 · 80 cm³']]){
   const o=node('option',null,label);o.value=value;specimenChoice.append(o);
 }
 specimenChoice.value='rectangular';specimenChoice.disabled=true;
 specimenChoice.setAttribute('aria-label','同体积与横截面积的悬挂物块形状');
 specimenChoice.setAttribute('title','同质量、液密和浸没高度，更换实际等截面积物块');
 param('物块形状','buoy-hall-specimen',specimenChoice);
 specimenChoice.addEventListener('change',e=>{if(!changeSpecimen(specimenChoice.value,e))syncInputs();syncCustomUI(valid()||editAllowed());});
 const customApply=button('buoy-hall-custom-apply','应用自定',applyCustom);
 customApply.hidden=true;customApply.disabled=true;customApply.setAttribute('aria-label','应用输入的自定物块质量与液体密度');params.append(customApply);
 for(const [key,input] of Object.entries(inputs))input.addEventListener(key==='bottom'?'input':'change',()=>{
   if(key==='bottom'){if(!change(key,Number(input.value)))syncInputs();return;}
   const x=customFields[key],raw=input.value,n=Number(raw);
   if(raw==='custom'){
     if(input.disabled||!params.open||!(valid()||editAllowed())){syncInputs();return;}
     if(!x.active){x.active=true;x.dirty=false;x.error='';invalid();}else syncInputs();
     return;
   }
   if(!x.values.includes(n)||!change(key,n)){syncInputs();return;}
   x.active=false;x.dirty=false;x.error='';x.field.removeAttribute('aria-invalid');syncInputs();syncCustomUI(valid()||editAllowed());syncStatus();
 });
 const presets=node('div');presets.className='buoy-hall-buttons';
 const sampleBtns=[['air','空气中',10],['half','半浸入',core.halfBottom],['full','全浸没',4]].map(([id,label,n])=>button('buoy-hall-'+id,label,()=>change('bottom',n)));
 presets.append(...sampleBtns);params.append(presets);
 const journal=node('details','buoy-hall-journal'),journalTitle=node('summary',null,'对照 · 0/8'),journalRows=node('ol','buoy-hall-rows');
 const clear=button('buoy-hall-clear','清空对照',()=>{if(!valid())return;rows=[];readingStatus='已清空';renderRows();syncStatus();});
 journal.append(journalTitle,journalRows,clear);
 const record=button('buoy-hall-record','记一次',recordNow),status=node('span','buoy-hall-status','等待画面');status.setAttribute('role','status');
 const bottomActions=node('div');bottomActions.className='buoy-hall-actions';bottomActions.append(record,status);
 const nav=node('div','buoy-hall-neighbors');nav.className='buoy-hall-neighbors';
 const out=peers.map((p,i)=>button('buoy-hall-peer-'+i,['三棱镜','凸透镜','串联电路'][i],()=>go(p)));
 nav.append(...out);
 const pressureStatus=node('div','buoy-hall-pressure-status','等待当前装置画面');pressureStatus.setAttribute('role','status');pressureStatus.hidden=true;
 const pressureTools=node('div','buoy-hall-pressure-tools');pressureTools.hidden=true;
 const focusMeter=button('buoy-hall-pressure-focus','看表盘',togglePressureFocus);focusMeter.hidden=true;focusMeter.disabled=true;focusMeter.setAttribute('aria-pressed','false');
 const pressureRecord=button('buoy-hall-pressure-record','记一次',recordPressure);
 pressureRecord.hidden=true;pressureRecord.disabled=true;pressureRecord.setAttribute('title','当前两表同帧有效读数、无未提交参数时记录');
 pressureTools.append(pressureStatus,focusMeter,pressureRecord);
 const pressureValues=node('div','buoy-hall-pressure-values');pressureValues.hidden=true;pressureValues.setAttribute('aria-label','与当前物理表盘一致的辅助读数');
 const pressureOutputs={};
 for(const id of ['a','b']){
   const row=node('div'),label=node('span',null,id.toUpperCase()),value=node('output','buoy-pressure-'+id+'-value','—');
   row.append(label,value);pressureValues.append(row);pressureOutputs[id]=value;
 }
 const pressureParams=node('details','buoy-hall-pressure-params');pressureParams.hidden=true;pressureParams.append(node('summary',null,'调压强参数'));
 const pressureFields={};
 const sampleEntry=button('buoy-pressure-samples','看液样',requestSampleFocus);
 sampleEntry.hidden=true;sampleEntry.disabled=true;sampleEntry.setAttribute('aria-label','近看台上三个不同密度的真实对照液样');
 const vesselChoice=node('select','buoy-pressure-vessel'),vesselLabel=node('label',null,'容器（同液深）');
 vesselLabel.setAttribute('for',vesselChoice.id);vesselLabel.hidden=true;vesselChoice.disabled=true;
 vesselChoice.setAttribute('aria-label','选择容器，同液深，液量随容器形状改变');
 vesselChoice.setAttribute('title','在全台正面观察后换容器，液量随容器形状改变');
 for(const [value,label] of [['rectangular','直壁槽'],['tapered','梯形槽']]){const o=node('option',null,label);o.value=value;vesselChoice.append(o);}
 vesselChoice.value='rectangular';vesselLabel.append(vesselChoice);pressureParams.append(vesselLabel);
 vesselChoice.addEventListener('change',e=>{if(!changePressureVessel(vesselChoice.value,e))pressureSync(true);refreshPressureSave();});
 for(const [key,label] of Object.entries({rho:'密度 · kg/m³',g:'重力 · m/s²',level:'液面 · cm',aHeight:'A 高度 · cm',aAngle:'A 朝向 · °',bHeight:'B 高度 · cm',bAngle:'B 朝向 · °'})){
   const range=pressureCore?.limits?.[key];if(!range)continue;
   const n=node('input','buoy-pressure-'+key),l=node('label',null,label);n.setAttribute('type','number');n.setAttribute('step','any');n.setAttribute('min',String(range[0]));n.setAttribute('max',String(range[1]));n.setAttribute('inputmode','decimal');
   n.value=String(pressureCore.defaults[key]);n.disabled=true;l.setAttribute('for',n.id);l.append(n);
   if(key==='rho'){const row=node('div','buoy-pressure-rho-row');row.append(l,sampleEntry);pressureParams.append(row);}
   else pressureParams.append(l);pressureFields[key]=n;
   n.addEventListener('change',()=>{if(!changePressure(key,n.value))pressureSync(true);refreshPressureSave();});
   n.addEventListener('input',()=>refreshPressureSave());
 }
 const pressureJournal=node('details','buoy-hall-pressure-journal');pressureJournal.hidden=true;pressureJournal.setAttribute('aria-label','静水压强对照记录，最近12组');
 const pressureSummary=node('summary'),pressureCount=node('span','buoy-hall-pressure-count','对照 · 0/12'),pressureSaveNote=node('span','buoy-hall-pressure-save-note','');
 pressureSaveNote.setAttribute('role','status');pressureSummary.append(pressureCount,pressureSaveNote);
 const pressureList=node('ol','buoy-hall-pressure-rows');pressureJournal.append(pressureSummary,pressureList);
 panel.append(header,readings,params,bottomActions,journal,pressureTools,pressureValues,pressureParams,pressureJournal,nav);controlsHost.append(panel);
 entry=button('physics-buoyancy-entry','前往浮力台',()=>go(station));entry.hidden=true;main.append(entry);
 function syncInputs(){
   if(specimenChoice.value!==model.specimenShape)specimenChoice.value=model.specimenShape;
   if(Number(inputs.bottom.value)!==q.bottom)inputs.bottom.value=String(q.bottom);
   for(const [k,x] of Object.entries(customFields)){
     if(!x.values.includes(q[k]))x.active=true;
     const v=x.active?'custom':String(q[k]);if(inputs[k].value!==v)inputs[k].value=v;
     x.row.hidden=!x.active;
     const text=customFormat(k,q[k]);if(!x.dirty&&x.field.value!==text)x.field.value=text;
   }
   bottomLabel.textContent=Number(q.bottom.toFixed(3))+' cm';bottom.setAttribute('aria-valuetext',bottomLabel.textContent);
   sampleBtns[0].setAttribute('aria-pressed',String(q.mode==='air'));sampleBtns[1].setAttribute('aria-pressed',String(q.bottom===core.halfBottom));sampleBtns[2].setAttribute('aria-pressed',String(q.mode==='submerged'));
 }
 function cancelCustomDrafts(){
   for(const [k,x] of Object.entries(customFields)){x.active=!x.values.includes(q[k]);x.dirty=false;x.error='';x.field.removeAttribute('aria-invalid');}
   syncInputs();
 }
 function syncCustomUI(can){
   for(const x of Object.values(customFields))x.field.disabled=!can||!x.active||x.row.hidden;
   const dirty=customDirty();customApply.hidden=!dirty;customApply.disabled=!can||!dirty;
   specimenChoice.disabled=!can||!near||!params.open||dirty||!!grip||!!turn||!!specimenAction||!valid();
   record.disabled=dirty||!valid();
 }
 function syncStatus(){const available=!!receipt?.observed&&valid(),draft=Object.values(customFields).find(x=>x.dirty);
   const s=available?(draft?(Object.values(customFields).find(x=>x.error)?.error||'自定参数尚未应用'):(readingStatus||(rows.length===8?'已满8组 · 再记将替换最早':'当前画面'))):'等待当前可见画面';
   if(status.textContent!==s)status.textContent=s;
 }
 function renderRows(){journalTitle.textContent='对照 · '+rows.length+'/8';const li=rows.map(x=>node('li',null,
   (x.specimenShape==='round'?'圆柱 · ':'')+Number(x.bottom.toFixed(3))+' cm · '+x.mass+' g · '+(x.density/1000).toFixed(2)+' g/cm³ · '+x.tension.toFixed(3)+' N · '+x.volume.toFixed(2)+' cm³ · 液面 '+x.waterline.toFixed(2)+' cm · 浮力 '+x.buoyancy.toFixed(3)+' N'));
   journalRows.replaceChildren(...li);if(!rows.length)journal.open=false;
 }
 function setDisplay(r){
   const ok=!!r?.observed;
   const set=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
   force.parentElement.hidden=!near;
   set(tension,ok?r.q.tension.toFixed(3)+' N':'—');set(volume,ok?r.q.volume.toFixed(2)+' cm³':'—');set(level,ok?r.q.waterline.toFixed(2)+' cm':'—');
   set(force,ok&&r.ticket.vectors?r.q.buoyancy.toFixed(3)+' N':'—');
   for(const n of [...Object.values(inputs),...sampleBtns])n.disabled=!ok&&!editAllowed();
   clear.disabled=!ok;record.disabled=!ok||customDirty();
   view.disabled=!baseScope()||(!r&&!near);view.textContent=near?'返回漫游':'受力近看';view.setAttribute('aria-pressed',String(near));
   swap.disabled=pressureMode?!seatScope():!r||!baseScope()||!!grip||!!turn;
   syncInputs();syncCustomUI(ok||editAllowed());syncStatus();
 }
 function setVisible(v){if(v===true&&!active)firstSeat=true;active=v===true;panel.hidden=!active;if(!active){suspend();if(pressureMode)restoreBuoyancy(false);params.open=false;journal.open=false;}else setDisplay(null);}
 const controls=freeze({element:panel,setVisible});
 const stage=freeze({root:table.root,anchor,getWorldAnchor:aim});
 const station={name:prism.name,labName:'浮力',stationId:'physics-buoyancy',stage,anchor,door,view:seat,
  benchReach:p=>dist(p,seat)<.43,narrowFov:79,approach:[],stationObject:table.root,transactionalTransfer:true,
  get pitch(){const a=aim();return Math.atan2(a.y-1.65,dist(seat,a));},
  controls,cancelBenchAction:()=>suspend()};
 
 let installed=false;
 const belongs=(node,owner)=>{for(let p=node;p;p=p.parent)if(p===owner)return true;return false;};
 const refs=new Map([...peers,station].map(r=>[r,{root:r.stage?.root,rootParent:r.stage?.root?.parent,anchor:r.anchor,parent:r.anchor?.parent}]));
 // This is the real furniture which was not part of the original donor
 // apparatus. Its closed birch top, front/rear aprons and posts may sit
 // *in front of* a force annotation in a legitimate low-angle orbit.
 // Exclude the donor so its intentional internal teaching overlay is
 // unchanged unless the external table can actually occlude it.
 const tableBody=[];
 table.root.traverse(o=>{if(o.isMesh&&!belongs(o,carrier)&&[].concat(o.material||[]).some(solid))tableBody.push(o);});
 // The original vector intentionally shares one flat material for the
 // cylindrical shaft and cone. When only the shaft can be behind the
 // furniture, setting that shared material would also unnecessarily
 // depth-occlude a fully clear arrow tip against the original sample.
 // Retain all original visual parameters, copy just the cone material in
 // this native mounted instance, and mirror the donor's default on every
 // fresh pose BEFORE selective per-mesh table-depth eligibility.
 for(const name of ['weight','tension','buoyancy']){
   const parts=model.forceOverlay.getObjectByName(name)?.children.filter(o=>o.isMesh)??[];
   if(parts.length===2&&parts[0].material===parts[1].material){
     const mesh=parts[1],base=mesh.material,copy=base.clone();mesh.material=copy;depthCopies.push({mesh,base,copy});
   }
 }


 function mounted(r){const f=refs.get(r);if(!f?.root||!f.anchor||r.stage?.root!==f.root||r.anchor!==f.anchor||
   f.anchor.parent!==f.parent||f.root.parent!==f.rootParent||hallOf(f.root)!==hall||hallOf(f.anchor)!==hall||!shown(f.root)||!shown(f.anchor)||
   !belongs(f.root,scene)||!belongs(f.anchor,scene))return false;
   return r!==station||carrier.parent===table.root&&model.root.parent===carrier&&model.forceOverlay.parent===carrier&&
      (pressureMode?pressureMounted():shown(model.root)&&(!pressureCarrier||pressureCarrier.parent!==table.root));
 }
 function connected(a,b){return a===station&&(b===station||peers.includes(b))||b===station&&peers.includes(a);}
 function hullOK(hull){
   if(hull===door)return true;
   if(!hull||hull.toWorld!==door.toWorld||hull.toLocal!==door.toLocal||hull.classify!==door.classify||!Array.isArray(hull.rects))return false;
   // A future independently mounted neighbor may enlarge the common
   // collision hull. Never use our initial list if its new physical
   // obstacles are part of the current owner. No original blocker may
   // disappear, including this table's real footprint.
   return door.rects.every(a=>hull.rects.some(b=>b.minX<=a.minX+1e-9&&b.maxX>=a.maxX-1e-9&&b.minZ<=a.minZ+1e-9&&b.maxZ>=a.maxZ-1e-9));
 }
 function healthy(a,b){return connected(a,b)&&mounted(a)&&mounted(b)&&a.door===b.door&&hullOK(a.door);}
 function free(p,hull,r=radius){
   return point(p)&&hull.classify(p)==='inside'&&!hull.rects.some(a=>p.x>a.minX-r+1e-8&&p.x<a.maxX+r-1e-8&&p.z>a.minZ-r+1e-8&&p.z<a.maxZ+r-1e-8);
 }
 function nearPeer(from,p){if(!point(p))return null;
   if(!mounted(from)||!hullOK(from.door)||!free(p,from.door))return null;
   if(peers.includes(from))return healthy(from,station)&&station.benchReach(p)?station:null;
   if(from===station)return peers.filter(r=>healthy(from,r)&&dist(p,r.view)<.40).sort((a,b)=>dist(p,a.view)-dist(p,b.view))[0]??null;
   return null;
 }
 // Explicit local-only route. Sample each real swept capsule with an extra
 // clearance for the Walker's 6cm arrival tolerance; never route through
 // table footprints, and do not alter any old pair's authored path.
 function plan(from,to,p){
  if(!connected(from,to)||!mounted(from)||!mounted(to)||!point(p)||installed&&!healthy(from,to))return null;
  const hull=installed?from.door:door,goal=to.view;
  if(!free(goal,hull,radius+.04)||!free(p,hull))return null;
  const clear=(a,b)=>{let prev=a,steps=Math.max(1,Math.ceil(dist(a,b)/.06));
    for(let i=1;i<=steps;i++){
      const x={x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps};
      const next=motion.step(prev,{dx:x.x-prev.x,dz:x.z-prev.z},hull.rects,bounds,radius+.04);
      if(dist(x,next)>1e-6||!free(next,hull,radius+.04))return false;prev=next;
    }return true;};
  const via=[[1.24,-.39],[1.24,.75],[1.24,1.05],[1.24,1.34],[0,1.34],[0,1.05],[.94,.190451049196],[0,2.55],[1.24,2.40]].map(a=>hull.toWorld(...a));
  const nodes=[p,...via,goal],known=new Set([0]),todo=[[0]];
  while(todo.length){const path=todo.shift(),i=path.at(-1);
    for(let j=1;j<nodes.length;j++)if(!known.has(j)&&clear(nodes[i],nodes[j])){
      const next=[...path,j];if(j===nodes.length-1)return next.slice(1).map(k=>freeze({...nodes[k]}));
      known.add(j);todo.push(next);
    }
  }return null;
 }
 // All physical routes are fully verified before touching the old shared
 // door reference. Failed installation leaves the prior three rooms.
 if(peers.some(r=>!plan(r,station,r.view)||!plan(station,r,seat))){
    return reject();
 }
 for(const p of peers)p.door=door;installed=true;
 function go(to){const s=scope();if(!healthy(s.room,to)||s.busy||s.traveling||s.hidden||!s.inRoom)return false;
   if(!requestRoute(to)){if(to===station)entry.textContent='路径受阻 · 重试';else status.textContent='请从开阔处重试';return false;}entry.textContent='前往浮力台';returnFocus();return true;
 }
 
 function updateNav(){
   const s=scope(),same=s.room===station,ok=!s.hidden&&!s.busy&&!s.traveling&&s.inRoom&&!s.inspection;
   const returning=same&&!s.atBench,expose=ok&&(peers.includes(s.room)||returning)&&healthy(s.room,station)&&!s.drag&&!s.screenDrag;
   if(entry.hidden===expose){if(!expose&&d.activeElement===entry)returnFocus();entry.hidden=!expose;}
   const command=returning?'回到浮力台':'前往浮力台';
   if(expose&&!entry.textContent.includes('重试')&&entry.textContent!==command)entry.textContent=command;
   // Compute a collision-checked route only on an actual click.
   entry.disabled=!expose;
   for(let i=0;i<out.length;i++)out[i].disabled=!ok||!same||!healthy(station,peers[i]);
   if(pressureMode){
     const r=pressureReceipt,s=surface(true);
     if(!s){abortPressure();retirePressure();}else if(r&&!pressureValid()){abortPressure();retirePressure();}
   }
 }
 function seatScope(){
   const s=scope();return mounted(station)&&hullOK(station.door)&&free(s.position,station.door)&&!parked&&active&&!panel.hidden&&s.room===station&&s.atBench&&s.inRoom&&!s.busy&&!s.traveling&&!s.hidden&&!s.inspection&&s.focused!==false&&s.renderer===renderer&&s.scene===scene&&!s.drag&&!s.screenDrag&&!s.moving;
 }
 function baseScope(){return !pressureMode&&seatScope();}
 function rectOf(o){const r=o?.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?
  freeze({left:r.left,top:r.top,width:r.width,height:r.height,right:r.left+r.width,bottom:r.top+r.height}):null;}
 function surface(forPressure=false){
  if(!(forPressure?pressureMode&&seatScope():baseScope())||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||renderer.domElement!==canvas||
     renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
  const win=d.defaultView,vv=win?.visualViewport;
  if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
  for(const n of [root,canvas]){const style=win?.getComputedStyle?.(n);if(style&&(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0))return null;}
  const r=rectOf(root),b=rectOf(canvas),p=rectOf(panel),bar=rectOf(main.querySelector('.topbar')),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame;
  if(!r||!b||!p||!bar||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
    ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(v=>Number.isFinite(v)&&v>0)||
    !Number.isSafeInteger(frame)||!equal([r.left,r.top,r.width,r.height],[b.left,b.top,b.width,b.height])||
    r.width<280||r.height<260)return null;
  const key=[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,
    canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].join('|');
  return {r,b,p,bar,gl,frame,key};
 }
 function safeRegion(s){
   const {r,p,bar}=s;let right=r.right-12,bottom=r.bottom-12;
   const top=Math.max(r.top+12,bar.bottom+8),left=r.left+12;
   if(p.left>r.left+r.width*.48&&p.width<r.width*.48)right=Math.min(right,p.left-10);
   else bottom=Math.min(bottom,p.top-8);
   return right-left>=120&&bottom-top>=110?{left,right,top,bottom,width:right-left,height:bottom-top}:null;
 }
 const vec=(x,y,z)=>new T.Vector3(x,y,z),ray=new T.Raycaster();
 function worldTarget(o){return o.getWorldPosition(vec());}
 function inSurface(x,y,s,region=null){
   if(![x,y].every(Number.isFinite)||x<s.r.left+2||x>s.r.right-2||y<s.r.top+2||y>s.r.bottom-2)return false;
   if(region&&(x<region.left||x>region.right||y<region.top||y>region.bottom))return false;
   for(const a of [s.p,s.bar])if(x>=a.left&&x<=a.right&&y>=a.top&&y<=a.bottom)return false;
   if(typeof d.elementFromPoint==='function'){const at=d.elementFromPoint(x,y);if(at!==root&&at!==canvas)return false;}
   return true;
 }
 function lensFor(s){
   const safe=safeRegion(s);if(!safe)return null;
   const centre=aim(),pose=orbit.pose(angle,[0,0,0],.91),transform=carrier.getWorldQuaternion(new T.Quaternion()),
     offset=vec(...pose.position).applyQuaternion(transform),up=vec(...pose.up).applyQuaternion(transform);
   eye.position.copy(centre).add(offset);eye.up.copy(up);eye.lookAt(centre);
   // A single real orthographic lens frames the 0.98m-high original
   // apparatus inside the actual unobstructed screen area; the model
   // remains on its table and its full scene stays in this draw.
   const metres=Math.max(1.18/safe.width,1.18/safe.height),dx=(safe.left+safe.right-s.r.left-s.r.right)/2,
     dy=(safe.top+safe.bottom-s.r.top-s.r.bottom)/2;
   eye.left=(-s.r.width/2-dx)*metres;eye.right=(s.r.width/2-dx)*metres;
   eye.top=(s.r.height/2+dy)*metres;eye.bottom=(-s.r.height/2+dy)*metres;
   eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return eye;
 }
 const block=model.root.getObjectByName('block'),water=model.root.getObjectByName('water-surface');
 const digits=[];model.root.traverse(o=>{
   const a=o.material?.map?.image;if(o.isMesh&&a?.width===624&&a?.height===160)digits.push(o);
 });
 function solid(m){return m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false&&(m.opacity??1)>.999;}
 const hitMaterial=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 function visibleMesh(o,cam,s){
   if(!o?.isMesh||!shown(o))return false;
   const a=o.geometry?.attributes?.position,k=o.geometry?.index,count=k?.count??a?.count??0;
   for(let i=0;i<count/3;i+=Math.max(1,Math.floor(count/3/24))){
     const v=vec();for(let j=0;j<3;j++)v.add(vec().fromBufferAttribute(a,k?k.getX(3*i+j):3*i+j));v.multiplyScalar(1/3);o.localToWorld(v);
     const b=v.clone().project(cam),x=s.r.left+(b.x+1)*s.r.width*.5,y=s.r.top+(1-b.y)*s.r.height*.5;
     if(Math.abs(b.z)>=.999||!inSurface(x,y,s))continue;
     ray.setFromCamera({x:b.x,y:b.y},cam);const length=v.clone().sub(ray.ray.origin).dot(ray.ray.direction);
     ray.near=cam.near;ray.far=Math.min(cam.far,length+.00015);
     const hits=ray.intersectObject(o,false);if(!hits.some(h=>Math.abs(h.distance-length)<.0002))continue;
     if(!ray.intersectObject(scene,true).some(h=>h.distance<length-.00015&&shown(h.object)&&solid(hitMaterial(h))))return true;
   }
   return false;
 }
 // Conservative real eye-space bounds for a live orthographic view.
 // A projected physical triangle or billboard fragment blocked by the
 // actual table must lie within these x/y/depth intervals. This catches
 // narrow apron edges even if a badge centre is not behind them. Only
 // use the existing depth buffer, never move/recolour or resize an arrow.
 function eyeBounds(o,cam){
   const v=vec();
   if(o.isSprite){
     const world=o.getWorldPosition(v),scale=o.getWorldScale(vec()),
       right=vec(1,0,0).transformDirection(cam.matrixWorld),up=vec(0,1,0).transformDirection(cam.matrixWorld),
       dy=(Math.abs(right.y)*scale.x+Math.abs(up.y)*scale.y)/2,
       minY=world.y-dy,maxY=world.y+dy,p=world.applyMatrix4(cam.matrixWorldInverse);
     return {l:p.x-scale.x/2,r:p.x+scale.x/2,b:p.y-scale.y/2,t:p.y+scale.y/2,near:-p.z,far:-p.z,minY,maxY};
   }
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox?.(); const bb=o.geometry.boundingBox;
   if(!bb||bb.isEmpty())return null;
   const pts=[],worldY=[];
   for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z]){
     const p=vec(x,y,z).applyMatrix4(o.matrixWorld);worldY.push(p.y);pts.push(p.applyMatrix4(cam.matrixWorldInverse));
   }
   return {l:Math.min(...pts.map(p=>p.x)),r:Math.max(...pts.map(p=>p.x)),b:Math.min(...pts.map(p=>p.y)),t:Math.max(...pts.map(p=>p.y)),
     near:Math.min(...pts.map(p=>-p.z)),far:Math.max(...pts.map(p=>-p.z)),minY:Math.min(...worldY),maxY:Math.max(...worldY)};
 }
 function preserveTableOcclusion(cam){
   if(!cam.isOrthographicCamera||!model.forceOverlay.visible)return;
   for(const {base,copy} of depthCopies)copy.depthTest=base.depthTest;
   table.root.updateWorldMatrix(true,true);
   const blockers=tableBody.filter(o=>shown(o)&&[].concat(o.material||[]).some(solid)).map(o=>eyeBounds(o,cam)).filter(x=>x&&x.far>cam.near&&x.near<cam.far),
     dy=cam.getWorldDirection(vec()).y;
   const canBlock=(a,b)=>{
     // At a downward-pointed orthographic eye every preceding point on
     // EVERY ray is higher than its endpoint. A table part entirely below
     // an annotation therefore cannot obscure ANY of its fragments, even
     // where their conservative screen AABBs overlap. Symmetric upward
     // case also avoids turning original legitimate labels off.
     if(dy<=0&&a.minY>=b.maxY||dy>=0&&a.maxY<=b.minY)return false;
     return b.near<a.far&&a.l<b.r&&a.r>b.l&&a.b<b.t&&a.t>b.b;
   };
   model.forceOverlay.traverseVisible(o=>{
     if(!(o.isMesh||o.isSprite)||o.material?.depthTest!==false)return;
     const a=eyeBounds(o,cam);if(!a||a.far<=cam.near||a.near>=cam.far)return;
     if(blockers.some(b=>canBlock(a,b)))o.material.depthTest=true;
   });
 }
 let visibilityMemo=null;
 function observed(ticket,s,cam){
   const key=[q.bottom,q.mass,q.density,model.specimenShape,s.key,...cam.matrixWorld.elements,...cam.projectionMatrix.elements,ticket.vectors].join('|');
   // Other room geometry never moves while this station owns its stable
   // view; a changed scene/parent or camera requires a fresh proof.
   if(visibilityMemo?.key===key)return visibilityMemo.result;
   const result=digits.some(o=>visibleMesh(o,cam,s))&&visibleMesh(block,cam,s)&&visibleMesh(water,cam,s);
   visibilityMemo={key,result};return result;
 }

 // Two native donor rigs share exactly one existing table and Walker route.
 // Allocate the second apparatus only at the first authorised local switch;
 // detach it again on return, retaining its separate model identity/state.
 function pressureMounted(){
   return !!(pressureRig&&!pressureRig.disposed&&pressureCarrier?.parent===table.root&&
     pressureRig.root.parent===pressureCarrier&&shown(pressureRig.root)&&!model.root.visible&&!model.forceOverlay.visible);
 }
 function ensurePressure(){
   if(pressureRig)return !pressureRig.disposed;
   const p=new T.Group();p.name='hydrostatic pressure | shared cm datum';
   p.position.set(0,table.deckHeight+.030*1.9595,0);p.scale.setScalar(.030);
   let built=null;
   try {
     built=pressureDonor.buildApparatus(T,{parent:p,document:d,core:pressureCore,orbit,comparisonSamples:true,
       maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
     if(!built?.solution?.ok)throw new Error('pressure donor unavailable');
     const witnesses=['opaque-deck','tank-seat-bed','lcd-a','lcd-b','lcd-rear-a','lcd-rear-b'],witnessParts=witnesses.map(name=>built.root.getObjectByName(name));
     if(witnessParts.some(part=>!part?.isMesh)||!built.beginSharedControl||!Array.isArray(built.controlParts)||!built.controlParts.length)throw new Error('pressure witness missing');
     const sampleParts=new Set(built.sampleTray?.parts??[]);
     for(const part of new Set([...witnessParts,...built.controlParts,...sampleParts])){
       const name=part.name;
       const prior=part.onAfterRender;
       part.onAfterRender=function(display,world,cam,...args){
         prior?.call(this,display,world,cam,...args);
         const p=pressurePending;
         if(p&&pressureMode&&pressureMounted()&&display===renderer&&world===scene&&cam===p.cam&&
             p.q===built.solution&&shown(part)){
           if(witnessParts.includes(part))p.submitted.add(name);
           if(p.sampleFocus&&sampleParts.has(part))p.sampleSubmitted.add(part);
           p.parts.add(part);
         }
       };
     }
     pressureCarrier=p;pressureRig=built;pressureConfirmedVessel=built.vesselShape??'rectangular';vesselLabel.hidden=!vesselSupported();return true;
   }catch(_){built?.dispose();p.removeFromParent();return false;}
 }
 function pressurePanel(){
   title.textContent=pressureMode?'静水压强':'浮力实验台';
   panel.setAttribute('aria-label',pressureMode?'静水压强实验台':'浮力实验台');
   swap.textContent=pressureMode?'回浮力台':'静水压强';
   for(const n of [view,readings,params,bottomActions,journal])n.hidden=pressureMode;
   pressureStatus.hidden=!pressureMode;pressureTools.hidden=!pressureMode;pressureButtons();
 }
 function pressureLabel(text,a='none',b='none'){
   if(pressureStatus.textContent!==text)pressureStatus.textContent=text;
   if(pressureStatus.getAttribute('data-face-a')!==a)pressureStatus.setAttribute('data-face-a',a);
   if(pressureStatus.getAttribute('data-face-b')!==b)pressureStatus.setAttribute('data-face-b',b);
 }
 function pressureButtons(ready=false){
   pressureNearButton.hidden=!pressureMode;pressureNearButton.disabled=!pressureMode||!seatScope()||(!pressureNear&&!ready);
   const nearText=pressureNear?'返回漫游':'近看',focusText=pressureFocus||sampleFocus?'看全台':'看表盘';
   if(pressureNearButton.textContent!==nearText)pressureNearButton.textContent=nearText;
   if(pressureNearButton.getAttribute('aria-pressed')!==String(pressureNear))pressureNearButton.setAttribute('aria-pressed',String(pressureNear));
   focusMeter.hidden=!pressureMode||!pressureNear;focusMeter.disabled=!pressureMode||!pressureNear||!ready||!!pressureGrip||!!pressureAction||!!sampleTap||!!sampleIntent;
   if(focusMeter.textContent!==focusText)focusMeter.textContent=focusText;
   if(focusMeter.getAttribute('aria-pressed')!==String(pressureFocus||sampleFocus))focusMeter.setAttribute('aria-pressed',String(pressureFocus||sampleFocus));
   const local=pressureMode&&pressureNear,read=local&&!sampleFocus;
   pressureValues.hidden=!read;pressureParams.hidden=!read;pressureRecord.hidden=!read;pressureJournal.hidden=!read;
   sampleEntry.hidden=!read||!pressureParams.open||pressureFocus||!pressureRig?.sampleTray;
   if(!local&&pressureParams.open)pressureParams.open=false;
   if(!local&&pressureJournal.open)pressureJournal.open=false;
   updatePressureControls(ready&&read?pressureReceipt?.faces:null);
 }
 function retirePressure(){
   pressurePending?.vesselWatch?.restore();buoyancyFinder=null;pressurePending=null;pressureReceipt=null;
   if(pressureMode){pressureLabel('等待当前装置画面');swap.disabled=!seatScope();}
   pressureButtons();
 }
 function restoreBuoyancy(restoreView){
   endPressureTurn();abortPressure();pressureNear=false;pressureFocus=false;retirePressure();pressureCarrier?.removeFromParent();pressureMode=false;
   model.root.visible=true;
   near=restoreView&&savedNear?.near===true;
   if(near)angle={...savedNear.angle};
   savedNear=null;root.classList.toggle('buoy-hall-near',near);pressurePanel();
   invalid();
 }
 function exchange(){
   buoyancyFinder=null;if(!seatScope()||grip||turn||pressureTurn)return false;
   if(pressureMode){abortPressure();restoreBuoyancy(true);returnFocus();return true;}
   if(!valid({observedOnly:false})||!ensurePressure())return false;
   savedNear={near,angle:{...angle}};pressureNear=false;pressureFocus=false;pressureAngle={azimuth:0,elevation:0,zoom:1};
   cancelCustomDrafts();cancelInput();near=false;firstSeat=false;root.classList.remove('buoy-hall-near');
   model.root.visible=false;model.forceOverlay.visible=false;
   table.root.add(pressureCarrier);pressureMode=true;pressurePanel();retirePressure();setDisplay(null);
   returnFocus();return true;
 }

 // Explicit catalog choice can request the pressure rig only from this
 // mounted seat; do not change mode before the next ordinary submitted frame.
 function pressureFinderAvailable(){const s=scope();return !!pressureCore&&typeof pressureDonor?.buildApparatus==='function'&&
   mounted(station)&&hullOK(station.door)&&active&&!parked&&!panel.hidden&&s.room===station&&s.atBench&&s.inRoom&&!s.hidden&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&!s.moving&&s.renderer===renderer&&s.scene===scene;}
 function requestPressureFinder(){
   buoyancyFinder=null;if(!pressureFinderAvailable()||!seatScope()||near||pressureNear||grip||turn||pressureGrip||pressureTurn)return false;
   if(pressureMode)return true;
   const s=surface();if(!s)return false;
   pressureFinder={gl:s.gl,key:s.key,frame:s.frame,q};return true;
 }
 // The reciprocal exact catalogue row is local to the already mounted table.
 // Do not detach the alternate donor until its next ordinary render actually
 // submits, or mutate either science solution and its own independent ledger.
 function buoyancyFinderAvailable(){
   const s=scope(),gl=renderer.getContext?.();return mounted(station)&&hullOK(station.door)&&free(s.position,station.door)&&
     !parked&&active&&!panel.hidden&&s.room===station&&s.atBench&&s.inRoom&&!s.hidden&&!s.traveling&&!s.inspection&&s.focused!==false&&
     s.renderer===renderer&&s.scene===scene&&!s.drag&&!s.screenDrag&&!s.moving&&
     !!gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&!pressureFinder&&!buoyancyFinder&&!grip&&!turn&&!pressureGrip&&!pressureTurn&&!pressureAction;
 }
 function requestBuoyancyFinder(){
   if(!buoyancyFinderAvailable()||!seatScope()||near||pressureNear)return false;
   const s=surface(pressureMode),t=scope();if(!s||!point(t.position))return false;
   buoyancyFinder={gl:s.gl,key:s.key,frame:s.frame,q,pressureMode,pressure:pressureMode?pressureRig.solution:null,
     x:t.position.x,z:t.position.z};return true;
 }
 function buoyancyFinderCurrent(f,s,offset=0){
   const t=scope();return !!(f&&s&&s.gl===f.gl&&s.key===f.key&&s.frame===f.frame+offset&&q===f.q&&
     pressureMode===f.pressureMode&&(!pressureMode||pressureRig.solution===f.pressure)&&t.position.x===f.x&&t.position.z===f.z&&
     !near&&!pressureNear&&!grip&&!turn&&!pressureGrip&&!pressureTurn&&!pressureAction);
 }
 function finishBuoyancyFinder(p,s){
   const f=buoyancyFinder;buoyancyFinder=null;
   if(!f||f.frame!==p.surface.frame||!buoyancyFinderCurrent(f,s,1))return false;
   return pressureMode?exchange():true;
 }
 function pressureValid(){
   const s=surface(true),r=pressureReceipt,p=r?.p;
   if(!s||!p||r.frame!==s.frame||p.q!==pressureRig.solution||p.vessel!==vesselCurrent()||p.vessel!==pressureConfirmedVessel||p.near!==pressureNear||p.focus!==pressureFocus||p.sampleFocus!==sampleFocus||p.surface.gl!==s.gl||p.surface.key!==s.key||
     !equal(poseKey(p.cam),p.pose))return false;
   pressureRig.root.updateWorldMatrix(true,false);return equal(pressureRig.root.matrixWorld.elements,p.matrix);
 }
 function setPressureNear(next){
   if(!pressureMode||!seatScope()||next&&!pressureValid())return false;
   endPressureTurn();abortPressure();pressureNear=next===true;pressureFocus=false;
   if(pressureNear)pressureAngle={azimuth:0,elevation:0,zoom:1};
   root.classList.toggle('buoy-hall-near',pressureNear);
   retirePressure();returnFocus();return true;
 }
 function togglePressureFocus(){
   if(sampleFocus){if(!pressureNear)return false;abortPressure();endPressureTurn();retirePressure();returnFocus();return true;}
   if(!pressureNear||pressureGrip||pressureAction||sampleTap||sampleIntent||!pressureValid())return false;
   endPressureTurn();pressureFocus=!pressureFocus;retirePressure();returnFocus();return true;
 }
 function pressureLens(s){
   const safe=safeRegion(s);if(!safe)return null;
   pressureEye??=new T.OrthographicCamera(-1,1,1,-1,.01,8);
   const cam=pressureEye;
   if(sampleFocus?(!pressureRig.poseSampleNear||!pressureRig.poseSampleNear(cam,sampleAngle,safe.width,safe.height)):!pressureRig.poseNear(cam,pressureAngle,safe.width,safe.height))return null;
   let metres=(cam.right-cam.left)/safe.width,cx=(cam.right+cam.left)/2,cy=(cam.top+cam.bottom)/2;
   if(pressureFocus&&!sampleFocus){
     // Zoom the real two meters on the observer's current side. Preserve
     // the same camera position/orbit and the actual instrument geometry.
     // Neither side selection nor projection alone certifies readability.
     const axis=cam.getWorldDirection(vec()).applyQuaternion(pressureRig.root.getWorldQuaternion(new T.Quaternion()).invert());
     const mix=Math.max(0,Math.min(1,(-axis.z+.25)/.5)),t=mix*mix*(3-2*mix);
     const extent=(rear)=>{
       const corners=[];
       for(const id of ['a','b']){
         const o=pressureRig.root.getObjectByName('lcd-'+(rear?'rear-':'')+id);
         if(!o?.isMesh)return null;
         for(const x of [-.5,.5])for(const y of [-.5,.5])corners.push(o.localToWorld(vec(x,y,0)).applyMatrix4(cam.matrixWorldInverse));
       }
       const xs=corners.map(x=>x.x),ys=corners.map(x=>x.y);
       const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
       return {x:(x0+x1)/2,y:(y0+y1)/2,k:Math.max(metres/2.45,(x1-x0+.032)/safe.width,(y1-y0+.028)/safe.height)};
     };
     const f=extent(false),r=extent(true);if(!f||!r)return null;
     // Blend image-space aim through side and pole views rather than
     // instantly jumping between separate front/rear screen positions.
     // The physical eye and model remain at exactly their continuous pose.
     metres=r.k+(f.k-r.k)*t;cx=r.x+(f.x-r.x)*t;cy=r.y+(f.y-r.y)*t;

   }
   const dx=(safe.left+safe.right-s.r.left-s.r.right)/2,dy=(safe.top+safe.bottom-s.r.top-s.r.bottom)/2;
   cam.left=cx+(-s.r.width/2-dx)*metres;cam.right=cx+(s.r.width/2-dx)*metres;
   cam.top=cy+(s.r.height/2+dy)*metres;cam.bottom=cy+(-s.r.height/2+dy)*metres;
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true);return cam;
 }
 function pressureReadFaces(p,s){
   // A face must actually have been submitted by this exact shared renderer,
   // be in the unoccluded DOM canvas, and pass the solid first-hit ray test.
   // Geometry is sampled every current committed frame; no cached LOS is
   // treated as authority when another object, camera or viewport moves.
   const cam=p.cam,safe=safeRegion(s),out={a:{face:null,small:false,observed:null},b:{face:null,small:false,observed:null}};
   if(!safe)return out;
   scene.updateMatrixWorld(true);
   const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),blockers=[];
   scene.traverseVisible(o=>{
     if(o.isMesh&&o.layers.test(cam.layers)&&[].concat(o.material||[]).some(solid)&&frustum.intersectsObject(o))blockers.push(o);
   });
   const rr=new T.Raycaster(),ndc=new T.Vector3();rr.layers.mask=cam.layers.mask;
   const screen=v=>[s.r.left+(v.x+1)*s.r.width/2,s.r.top+(1-v.y)*s.r.height/2];
   const px=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   for(const id of ['a','b'])for(const side of ['front','rear']){
     const name='lcd-'+(side==='rear'?'rear-':'')+id,o=pressureRig.root.getObjectByName(name),m=o?.parent?.userData,q=p.q.probes[id];
     if(!p.submitted.has(name)||!o?.isMesh||!shown(o)||!o.layers.test(cam.layers)||!solid(o.material)||
       m?.status!==q.status||m?.readingPa!==q.readingPa||typeof m?.display!=='string'||!pressureDatumMatches(id,p.q))continue;
     const corners=[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].map(([x,y])=>screen(o.localToWorld(vec(x,y,0)).project(cam)));
     const width=Math.min(px(corners[0],corners[1]),px(corners[2],corners[3])),
       height=Math.min(px(corners[0],corners[2]),px(corners[1],corners[3]));
     let clear=0;
     for(const x of [-.33,0,.33])for(const y of [-.27,0,.27]){
       const point=o.localToWorld(vec(x,y,0));ndc.copy(point).project(cam);
       if(!ndc.toArray().every(Number.isFinite)||Math.abs(ndc.z)>=1||Math.abs(ndc.x)>=1||Math.abs(ndc.y)>=1||!inSurface(...screen(ndc),s,safe))continue;
       rr.setFromCamera({x:ndc.x,y:ndc.y},cam);rr.near=0;rr.far=Infinity;
       const self=rr.intersectObject(o,false)[0];if(!self||self.point.distanceToSquared(point)>1e-11)continue;
       rr.far=self.distance+Math.max(1e-7,self.distance*1e-7);
       const first=rr.intersectObjects(blockers,false).find(h=>shown(h.object)&&solid(hitMaterial(h)));
       if(first?.object===o&&first.point.distanceToSquared(point)<=1e-11)clear++;
     }
     if(clear!==9||!corners.every(v=>inSurface(...v,s,safe)))continue;
     // A compressed or edge-on display is a visible surface, not a
     // readable instrument: minimum physical CSS pixel area and screen
     // edge lengths reject microscopic/edge-on glyphs. This makes no
     // claim about real-world human legibility on an untested device.
     const area=Math.abs((corners[1][0]-corners[0][0])*(corners[2][1]-corners[0][1])-(corners[1][1]-corners[0][1])*(corners[2][0]-corners[0][0]));
     const observed=freeze({side,status:m.status,display:m.display,depth:q.depth});
     if(!(width>=96&&height>=19&&area>=1450)){if(!out[id].face)out[id]={face:null,small:true,observed};continue;}
     out[id]={face:side,status:m.status,small:false,observed};
   }
   return out;
 }

 function pressureDatumMatches(id,q){
   const r=pressureRig.root,o=r.getObjectByName('probe-tip-'+id),water=r.getObjectByName('waterline'),zero=r.getObjectByName('depth-rule-zero'),floor=r.getObjectByName('height-rule-zero'),probe=q.probes[id];
   if(!o||!water||!zero||!floor||!shown(o)||!shown(water)||!shown(zero)||!shown(floor))return false;
   const localY=x=>r.worldToLocal(x.getWorldPosition(vec())).y,hy=localY(o),wy=localY(water),zy=localY(zero),fy=localY(floor);
   if(![hy,wy,zy,fy].every(Number.isFinite)||Math.abs(fy)>1e-7||Math.abs(hy-probe.height)>1e-7||Math.abs(wy-q.params.level)>1e-7||Math.abs(zy-wy)>1e-7)return false;
   if(o.userData.height!==probe.height||o.userData.depth!==probe.depth||o.userData.status!==probe.status||o.userData.readingPa!==probe.readingPa)return false;
   return probe.depth===null?wy-hy<=1e-7:Math.abs(wy-hy-probe.depth)<1e-7;
 }
 function pressureKeys(key){
   return key==='aHeight'||key==='aAngle'?['a']:key==='bHeight'||key==='bAngle'?['b']:['a','b'];
 }
 const pressureObserved=(key,faces)=>!!faces&&pressureKeys(key).every(id=>!!faces[id]?.observed);
 function pressureReadText(r){
   if(!r)return '—';
   const value=r.status==='dry'?'未测':r.status==='overrange'?'超量程':r.display+' Pa';
   const depth=r.depth===null?'未浸液':r.depth>0&&r.depth<.001?'深 <0.001 cm':'深 '+Number(r.depth.toFixed(3))+' cm';
   return value+' · '+depth;
 }
 function pressureSync(force=false){
   if(!pressureRig?.solution?.ok)return;
   if(vesselChoice.value!==vesselCurrent())vesselChoice.value=vesselCurrent();
   const q=pressureRig.solution,raw=pressureRaw(q);
   for(const [key,n] of Object.entries(pressureFields)){
     if(!force&&d.activeElement===n)continue;
     const v=displayDecimal(raw?.[key]??String(q.params[key]));if(n.value!==v)n.value=v;
   }
 }
 function updatePressureControls(faces){
   for(const [id,n] of Object.entries(pressureOutputs)){
     const text=pressureReadText(faces?.[id]?.observed);
     if(n.textContent!==text)n.textContent=text;
   }
   for(const [key,n] of Object.entries(pressureFields))n.disabled=!pressureMode||!pressureNear||sampleFocus||!!sampleTap||!!sampleIntent||!!pressureGrip||!!pressureAction||!!pressureTurn||!pressureObserved(key,faces);
   vesselChoice.disabled=!pressureMode||!pressureNear||pressureFocus||sampleFocus||!!sampleTap||!!sampleIntent||!vesselSupported()||!!pressureGrip||!!pressureAction||!!pressureTurn||!pressureObserved('vessel',faces)||!vesselFacing(pressureReceipt?.p?.cam);
   pressureSync();refreshPressureSave(faces);
 }
 function displayDecimal(v){
   const k=/^(-?)([0-9]+)e(-?[0-9]+)$/.exec(v);if(!k)return v;
   const [_,sign,digits,e]=k,n=Number(e);
   if(!Number.isSafeInteger(n)||Math.abs(n)>80)return v;
   if(n>=0)return sign+digits+'0'.repeat(n);
   const at=digits.length+n;
   return sign+(at>0?digits.slice(0,at)+'.'+digits.slice(at):'0.'+'0'.repeat(-at)+digits);
 }
 // Recover the core's exact normalized decimal strings rather than round
 // untouched inputs back through Float64 when changing a single field.
 function pressureRaw(q){
   const keys=Object.keys(pressureCore.defaults),parts=pressureCore.observationKey(q.params)?.split('|');
   return parts?.length===keys.length?Object.fromEntries(keys.map((k,i)=>[k,parts[i]])):null;
 }
 function pressureSolve(q,key,value,dragValue=false){
   const raw=pressureRaw(q);if(!raw||!Object.hasOwn(raw,key))return null;
   if(!dragValue){const next=pressureCore.solve({...raw,[key]:value});return next.ok?next:null;}
   if(!Number.isFinite(value))return null;
   const rounded=String(Number(value.toFixed(3))),precise=String(Number(value.toFixed(9)));
   const a=pressureCore.solve({...raw,[key]:rounded}),b=pressureCore.solve({...raw,[key]:precise});
   if(!a.ok||!b.ok)return null;
   // Preserve source exact contact/full-scale/depth-order classifications
   // at the physical end of a grip even when convenient 3dp changes them.
   return ['a','b'].some(id=>a.probes[id].status!==b.probes[id].status||a.precision.rangeRelation[id]!==b.precision.rangeRelation[id])||
     a.precision.depthOrder!==b.precision.depthOrder?b:a;
 }
 const samePressure=(a,b)=>a&&b&&pressureCore.observationKey(a.params)===pressureCore.observationKey(b.params);
 function pressureAuthority(key){
   if(!pressureNear||sampleFocus||sampleTap||sampleIntent||!pressureValid()||pressureGrip||pressureAction||pressureTurn)return null;
   const s=surface(true),p=pressureReceipt.p;
   if(!s||!pressureObserved(key,pressureReceipt.faces))return null;
   const faces=pressureReadFaces(p,s);return pressureObserved(key,faces)?{s,p,faces}:null;
 }

 const measurablePressure=p=>p?.status==='reading'||p?.status==='surface';
 function pressureDraftClean(q){
   if(!pressureParams.open)return true;
   const fields=Object.fromEntries(Object.entries(pressureFields).map(([k,n])=>[k,n.value]));
   if(Object.keys(fields).length!==Object.keys(pressureCore.defaults).length)return false;
   const draft=pressureCore.validate(fields);
   return draft.ok&&pressureCore.observationKey(draft.params)===pressureCore.observationKey(q.params);
 }
 function pressureDisplayed(q,id){
   const x=q.probes[id],n=x.readingPa;
   if(!measurablePressure(x)||!Number.isFinite(n))return null;
   // Match the actual donor's one-decimal LCD and near-range edge label.
   const rounded=Math.round(n*10+1e-10)/10;
   return n>0&&n<.1?'<0.1':q.precision.rangeRelation[id]==='below'&&rounded>=pressureCore.rangePa?
     '<'+pressureCore.rangePa:String(rounded);
 }
 function pressureSampleMatches(q,faces){
   if(!pressureObserved('record',faces)||!q?.ok)return false;
   const root=pressureRig.root,info=root.userData,fill=root.getObjectByName('liquid-fill');
   // Density and g are the actual applied model's state, not uncommitted
   // form values. Verify the real liquid geometry and both actual rotor
   // directions as well as the existing datum/height/LCD witness.
   if(!fill||!shown(fill)||info?.rho!==q.params.rho||info?.g!==q.params.g||info?.level!==q.params.level||
     fill.userData?.rho!==q.params.rho||fill.userData?.level!==q.params.level)return false;
   const fillY=root.worldToLocal(fill.getWorldPosition(vec())).y;
   if(![fill.scale.y,fillY].every(Number.isFinite)||Math.abs(fill.scale.y-q.params.level)>1e-7||Math.abs(fillY-q.params.level/2)>1e-7)return false;
   const inv=root.getWorldQuaternion(new T.Quaternion()).invert();
   for(const id of ['a','b']){
     const x=q.probes[id],seen=faces[id]?.observed,old=info[id==='a'?'probeA':'probeB'],rotor=root.getObjectByName('probe-orientation-'+id),tip=root.getObjectByName('probe-tip-'+id);
     if(!measurablePressure(x)||!seen||seen.status!==x.status||seen.depth!==x.depth||seen.display!==pressureDisplayed(q,id)||
       !pressureDatumMatches(id,q)||!rotor||!tip||!shown(rotor)||!old||
       ['height','depth','angle','status','physicalPa','readingPa'].some(k=>old[k]!==x[k]))return false;
     const desired=vec(Math.cos(x.angle*Math.PI/180),Math.sin(x.angle*Math.PI/180),0);
     const real=vec(0,0,1).applyQuaternion(rotor.getWorldQuaternion(new T.Quaternion())).applyQuaternion(inv).normalize();
     if(!real.toArray().every(Number.isFinite)||real.distanceToSquared(desired)>1e-12||!Array.isArray(tip.userData.normal)||tip.userData.normal.length!==3||
       !tip.userData.normal.every(Number.isFinite)||Math.hypot(tip.userData.normal[0]-desired.x,tip.userData.normal[1]-desired.y,tip.userData.normal[2]-desired.z)>1e-7)return false;
   }
   return true;
 }
 function pressureRecordReady(faces){
   const q=pressureReceipt?.p?.q;
   return !!(pressureMode&&pressureNear&&!sampleFocus&&!sampleTap&&!sampleIntent&&!pressureGrip&&!pressureAction&&!pressureTurn&&pressureValid()&&pressureConfirmedVessel===vesselCurrent()&&faces&&q&&
      pressureDraftClean(q)&&pressureSampleMatches(q,faces));
 }
 function refreshPressureSave(faces=pressureReceipt?.faces){
   const ready=pressureRecordReady(faces),key=ready&&pressureLedgerKey(pressureReceipt.p.q,pressureReceipt.p.vessel);
   pressureRecord.disabled=!ready;
   const current=pressureReceipt?.p?.q;
   sampleEntry.disabled=sampleEntry.hidden||!pressureMode||!pressureNear||pressureFocus||sampleFocus||!!sampleTap||!!sampleIntent||
     !!pressureGrip||!!pressureAction||!!pressureTurn||!current||!pressureValid()||!pressureObserved('rho',faces)||!pressureDraftClean(current);
   if(!ready||key!==pressureSavedKey){pressureSavedKey=null;pressureSavedText='';}
   if(pressureSaveNote.textContent!==pressureSavedText)pressureSaveNote.textContent=pressureSavedText;
 }
 function depthDecimal(raw,id,probe){
   if(!measurablePressure(probe))return null;
   const parse=k=>{const m=/^(-?[0-9]+)e(-?[0-9]+)$/.exec(raw[k]);return m?{n:BigInt(m[1]),e:Number(m[2])}:null;};
   const level=parse('level'),height=parse(id+'Height');if(!level||!height)return null;
   let e=Math.min(level.e,height.e),n=level.n*10n**BigInt(level.e-e)-height.n*10n**BigInt(height.e-e);
   if(n<0n||Number(n+'e'+e)!==probe.depth)return null;
   if(n===0n)return '0';
   while(n%10n===0n){n/=10n;e++;}
   return displayDecimal(n+'e'+e);
 }
 function pressureRow(auth){
   const q=auth.p.q,key=pressureLedgerKey(q,auth.p.vessel),raw=pressureRaw(q);
   if(!raw||!key)return null;
   const fields=freeze(Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,displayDecimal(v)]))),probes={};
   for(const id of ['a','b']){
     const x=q.probes[id],seen=auth.faces[id]?.observed,depth=depthDecimal(raw,id,x);
     if(depth===null||!seen||seen.depth!==x.depth||seen.status!==x.status||seen.display!==pressureDisplayed(q,id))return null;
     probes[id]=freeze({height:fields[id+'Height'],angle:fields[id+'Angle'],depth,status:x.status,readingPa:x.readingPa,display:seen.display,side:seen.side});
   }
   return freeze({key,fields,probes:freeze(probes),frame:auth.s.frame,vessel:auth.p.vessel});
 }
 function renderPressureRows(){
   pressureCount.textContent='对照 · '+pressureRows.length+'/12';
   const nodes=pressureRows.map(item=>{
     const li=node('li');li.setAttribute('data-observation-key',item.key);li.setAttribute('data-presented-frame',String(item.frame));li.setAttribute('data-vessel-shape',item.vessel??'rectangular');
     const f=item.fields;
     li.append(node('div',null,(item.vessel==='tapered'?'梯形槽 · ':'')+'液面 '+f.level+' cm · 密度 '+f.rho+' kg/m³ · g '+f.g+' m/s²'));
     for(const id of ['a','b']){
       const x=item.probes[id],row=node('div',null,id.toUpperCase()+' 底高 '+x.height+' cm · 朝向 '+x.angle+'° · 深度 '+x.depth+' cm · '+x.display+' Pa · '+(x.status==='surface'?'液面':'浸液'));
       row.setAttribute('data-pressure-probe',id);row.setAttribute('data-pressure-state',x.status);li.append(row);
     }
     return li;
   });
   pressureList.replaceChildren(...nodes);
 }
 function recordPressure(){
   if(!pressureMode||!pressureNear||pressureRecord.hidden||pressureRecord.disabled)return false;
   const old=pressureReceipt,auth=pressureAuthority('record');
   // Re-prove both physical surfaces against the current scene/DOM at the
   // explicit click. Do not mix a current A with a previous B or silently
   // authorize a changed LCD/rotor from the old submitted frame.
   const sameFace=id=>{
     const a=old?.faces?.[id]?.observed,b=auth?.faces?.[id]?.observed;
     return a&&b&&['side','status','depth','display'].every(k=>a[k]===b[k]);
   };
   if(!auth||pressureReceipt!==old||!pressureRecordReady(auth.faces)||!sameFace('a')||!sameFace('b')){
     retirePressure();return false;
   }
   const item=pressureRow(auth);
   if(!item||!pressureValid()||pressureReceipt!==old){retirePressure();return false;}
   pressureSavedKey=item.key;
   if(pressureRows.some(x=>x.key===item.key)){pressureSavedText=' · 本组已记录';refreshPressureSave(auth.faces);return true;}
   pressureRows.unshift(item);const evicted=pressureRows.length>12;
   if(evicted)pressureRows.pop();
   pressureSavedText=evicted?' · 已记，替换最早':' · 已记录';
   renderPressureRows();refreshPressureSave(auth.faces);return true;
 }

 // One same-table geometric vessel comparison; no new clock or solver.
 function vesselSupported(){return typeof pressureRig?.setVesselShape==='function'&&Array.isArray(pressureRig.vesselParts)&&pressureRig.vesselParts.length>0;}
 function vesselCurrent(){return pressureRig?.vesselShape??'rectangular';}
 function pressureLedgerKey(q,shape){const k=pressureCore.observationKey(q?.params);return k&&(shape==='tapered'?k+'|vessel:tapered':k);}
 function vesselFacing(cam){
   if(!cam?.isCamera||!pressureRig)return false;
   const axis=cam.getWorldDirection(vec()).applyQuaternion(pressureRig.root.getWorldQuaternion(new T.Quaternion()).invert());
   return Math.abs(axis.z)>=.45;
 }
 function changePressureVessel(next,e){
   if(e?.defaultPrevented||e?.ctrlKey||e?.altKey||e?.metaKey||e?.shiftKey||!pressureMode||!pressureNear||pressureFocus||
      !pressureParams.open||vesselLabel.hidden||vesselChoice.disabled||!vesselSupported()||!['rectangular','tapered'].includes(next))return false;
   const auth=pressureAuthority('vessel'),prior=pressureRig.solution,old=vesselCurrent();
   if(!auth||!vesselFacing(auth.p.cam)||!pressureDraftClean(prior)||old!==pressureConfirmedVessel)return false;
   if(next===old)return true;
   if(!pressureRig.setVesselShape(next)||pressureRig.solution!==prior)return false;
   pressureAction={key:'vessel',prior,expected:prior,priorVessel:old,expectedVessel:next,pose:auth.p.pose,cam:auth.p.cam,surface:auth.s.key,gl:auth.s.gl,token:null};
   pressureSync(true);retirePressure();return true;
 }
 function vesselVisual(p,s){
   if(!vesselFacing(p.cam)||p.focus||!p.near)return false;
   const r=pressureRig.root,cam=p.cam;
   const axis=cam.getWorldDirection(vec()).applyQuaternion(r.getWorldQuaternion(new T.Quaternion()).invert());
   const pane=r.getObjectByName('glass-end-'+(axis.z<0?1:-1)),fill=r.getObjectByName('liquid-fill');
   // At the ordinary horizontal eye the real cap is edge-on. Its draw
   // is still required, alongside a visibly clear liquid pane and the
   // actual front/rear containing wall. No opaque sheet grants authority.
   return !!(pane&&fill&&visibleMesh(pane,cam,s)&&visibleMesh(fill,cam,s));
 }
 function watchVessel(p){
   const parts=[...pressureRig.vesselParts,...['a','b'].flatMap(id=>['probe-outboard-bearing-'+id,'probe-head-rim-'+id,'membrane-face-'+id].map(k=>pressureRig.root.getObjectByName(k)))];
   return watchPressureParts(p,parts);
 }
 function watchPressureParts(p,parts){
   parts=[...new Set(parts)];
   if(!parts.length||parts.some(o=>!o?.isMesh||!shown(o)||o.isInstancedMesh||Array.isArray(o.material)))return null;
   const targets=new Map(),seen=new Set(),saved=[],s=p.surface,gl=s.gl,frame=()=>renderer.info?.render;
   let active=null,bad=false,closed=false;
   for(const o of parts){const g=o.geometry,n=g.index?.count??g.attributes.position.count,start=g.drawRange.start,count=Math.min(n-start,g.drawRange.count);
     if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(count)||count<3||count%3||o.material.visible===false||o.material.colorWrite===false||o.material.opacity<=0)return null;
     targets.set(o,{g,mat:o.material,pos:g.attributes.position,idx:g.index,version:g.attributes.position.version,start,count,matrix:o.matrixWorld.clone()});}
   const present=()=>frame()?.frame===s.frame+1&&renderer.domElement===canvas&&renderer.getContext?.()===gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
      renderer.getRenderTarget?.()==null&&renderer.getScissorTest?.()!==true;
   const color=()=>{try{const m=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)),v=Array.from(gl.getParameter(gl.VIEWPORT));return m.length===4&&m.every(Boolean)&&v.length===4&&equal(v,[0,0,gl.drawingBufferWidth,gl.drawingBufferHeight]);}catch(_){return false;}};
   const correct=(o,t)=>o.geometry===t.g&&o.material===t.mat&&o.matrixWorld.equals(t.matrix)&&t.g.attributes.position===t.pos&&t.pos.version===t.version&&t.g.index===t.idx&&
     t.g.drawRange.start===t.start&&Math.min((t.idx?.count??t.pos.count)-t.start,t.g.drawRange.count)===t.count&&shown(o)&&t.mat.visible!==false&&t.mat.colorWrite!==false&&t.mat.opacity>0;
   function borrow(o,k,fn){const desc=Object.getOwnPropertyDescriptor(o,k),old=o[k];if(typeof old!=='function'||desc&&!('value' in desc))throw Error('vessel witness');
     const wrap=fn(old);if(!Reflect.defineProperty(o,k,desc?{...desc,value:wrap}:{value:wrap,writable:true,configurable:true}))throw Error('vessel witness');saved.push({o,k,desc,wrap});}
   function restore(){if(closed)return !bad;closed=true;for(const {o,k,desc,wrap}of saved.reverse()){if(o[k]!==wrap)bad=true;if(!(desc?Reflect.defineProperty(o,k,desc):Reflect.deleteProperty(o,k)))bad=true;}return !bad;}
   try{
     for(const k of ['drawArrays','drawElements'])borrow(gl,k,old=>function(...args){const a=active;if(a){a.calls++;const t=a.t,i=t.idx,ty=i&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[i.array.BYTES_PER_ELEMENT]);
       if(this!==gl||!present()||!color()||args[0]!==gl.TRIANGLES||(i?k!=='drawElements'||args[1]!==t.count||args[2]!==ty||args[3]!==t.start*i.array.BYTES_PER_ELEMENT:k!=='drawArrays'||args[1]!==t.start||args[2]!==t.count))a.ok=false;}
       const ret=Reflect.apply(old,this,args);if(a)a.done++;return ret;});
     borrow(renderer,'renderBufferDirect',old=>function(cam,world,g,mat,o,group){const t=targets.get(o);if(!t)return Reflect.apply(old,this,arguments);
       if(active||this!==renderer||cam!==p.cam||world!==scene||g!==t.g||mat!==t.mat||group||!correct(o,t)||!present()){
         bad=true;return Reflect.apply(old,this,arguments);}
       const f=frame(),a={t,calls:0,done:0,ok:true},tri=f.triangles,calls=f.calls;active=a;
       try{return Reflect.apply(old,this,arguments);}finally{active=null;const now=frame();if(a.ok&&a.calls===1&&a.done===1&&present()&&now.calls===calls+1&&now.triangles===tri+t.count/3&&correct(o,t))seen.add(o);else bad=true;}
     });
   }catch(_){restore();return null;}
   return {restore,valid:()=>closed&&!bad&&seen.size===targets.size&&[...targets].every(([o,t])=>correct(o,t))};
 }
 // One physical tray interaction. First tap the actual visible tray to
 // inspect the three real sample vials; a second true sample pick
 // requests replacement. The source remains one scene and one renderer.
 function pickSample(p,s,x,y,type){
   if(!pressureRig?.sampleTray||!pressureRig.sampleAt||!p||!s||!inSurface(x,y,s))return null;
   const hit=pressureRig.sampleAt(p.cam,scene,s.r,x,y);
   if(!hit||!p.parts.has(hit.part)||!inSurface(hit.x,hit.y,s))return null;
   if(!sampleFocus)return {...hit,sample:null,rho:null};
   if(!hit.sample)return hit;
   const identity=pressureRig.sampleIdentity?.(p.cam,scene,s.r,hit.sample);
   return identity&&p.parts.has(identity.ink)&&identity.points.every(q=>inSurface(q.x,q.y,s))?hit:null;
 }
 function cancelSampleTap(){const k=sampleTap;sampleTap=null;if(k)release(k.id);}
 function sampleIntentAlive(s,next){
   const t=sampleIntent;if(!t)return true;
   return !!s&&t.focus===sampleFocus&&t.q===pressureRig.solution&&t.vessel===vesselCurrent()&&t.cam===next&&t.gl===s.gl&&t.surface===s.key&&equal(poseKey(next),t.pose)&&pressureNear&&!pressureFocus;
 }
 // Explicit low-frequency accessible entry inside the existing density
 // field (only while its details are open). It changes only the physical
 // owner's inspection camera, never the scientific solution or journal.
 function requestSampleFocus(){
   if(sampleEntry.hidden||sampleEntry.disabled||!pressureParams.open||pressureFocus||sampleFocus||!pressureRig?.sampleTray)return false;
   const auth=pressureAuthority('rho'),prior=pressureRig.solution;
   if(!auth||!pressureDraftClean(prior))return false;
   sampleOrigin={angle:{...pressureAngle},gl:auth.s.gl,q:prior,vessel:vesselCurrent()};
   sampleFocus=true;sampleAngle={azimuth:0,elevation:55,zoom:1};retirePressure();returnFocus();return true;
 }
 function samplePacket(t,e,s,terminal=false){
   const limit=t.type==='touch'?7:4,ok=(n,end)=>n&&n.pointerId===t.id&&n.pointerType===t.type&&n.isPrimary===true&&
     !n.ctrlKey&&!n.altKey&&!n.metaKey&&Number.isFinite(n.timeStamp)&&(end?n.button===0&&n.buttons===0:n.buttons===1&&[-1,0].includes(n.button))&&
     Math.hypot(n.clientX-t.x,n.clientY-t.y)<=limit&&inSurface(n.clientX,n.clientY,s);
   if(!ok(e,terminal)||e.timeStamp<t.time)return false;
   let history;try{history=e.getCoalescedEvents?.()??[];}catch(_){return false;}
   if(!Array.isArray(history))return false;
   let last=t.time;for(const n of history){if(!ok(n,false)||n.timeStamp<last||n.timeStamp>e.timeStamp)return false;last=n.timeStamp;}
   return true;
 }
 function beginSampleTap(e,p,s){
   if(pressureFocus)return false;
   const hit=pickSample(p,s,e.clientX,e.clientY,e.pointerType);if(!hit)return false;
   if(!['mouse','pen','touch'].includes(e.pointerType)||!samplePacket({id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY},e,s))return true;
   if(!sampleFocus){const auth=pressureAuthority('rho');if(!auth||!pressureDraftClean(pressureRig.solution))return true;}
   if(!capture(e))return true;
   sampleTap={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,hit,focus:sampleFocus,q:pressureRig.solution,vessel:vesselCurrent(),cam:p.cam,pose:p.pose,surface:s.key,gl:s.gl};
   pressureButtons(true);return true;
 }
 function moveSampleTap(e){
   const t=sampleTap;if(!t||t.id!==e.pointerId)return !!t;
   const s=surface(true);
   if(!s||!pressureValid()||s.key!==t.surface||s.gl!==t.gl||sampleFocus!==t.focus||pressureRig.solution!==t.q||vesselCurrent()!==t.vessel||
      !root.hasPointerCapture?.(t.id)||!samplePacket(t,e,s)){
     cancelSampleTap();retirePressure();
   }else t.time=e.timeStamp;
   return true;
 }
 function finishSampleTap(e,type){
   const t=sampleTap;if(!t||t.id!==e.pointerId)return !!t;
   if(type==='lostpointercapture'&&root.hasPointerCapture?.(t.id))return true;
   const s=surface(true),p=pressureReceipt?.p;
   const hit=type==='pointerup'&&pressureValid()&&s?.key===t.surface&&s.gl===t.gl&&p.cam===t.cam&&equal(poseKey(p.cam),t.pose)&&
     sampleFocus===t.focus&&pressureRig.solution===t.q&&vesselCurrent()===t.vessel&&root.hasPointerCapture?.(t.id)&&samplePacket(t,e,s,true)?pickSample(p,s,e.clientX,e.clientY,t.type):null;
   cancelSampleTap();
   if(!hit||hit.sample!==t.hit.sample){retirePressure();return true;}
   sampleIntent={...t,hit,mode:t.focus?(hit.sample?'choose':'close'):'open',x:e.clientX,y:e.clientY};
   retirePressure();return true;
 }
 function commitSampleIntent(p,s,faces){
   const t=sampleIntent;if(!t)return false;
   if(p.sampleIntent!==t||!sampleIntentAlive(s,p.cam)||!p.vesselWatch?.valid())return false;
   const h=pickSample(p,s,t.x,t.y,t.type);if(!h||h.part!==t.hit.part||h.sample!==t.hit.sample)return false;
   if(t.mode==='open'){
     if(!pressureObserved('rho',faces)||!pressureDraftClean(pressureRig.solution))return false;
     sampleOrigin={angle:{...pressureAngle},gl:s.gl,q:t.q,vessel:t.vessel};sampleIntent=null;sampleFocus=true;
     sampleAngle={azimuth:0,elevation:55,zoom:1};retirePressure();returnFocus();return true;
   }
   if(t.mode==='close'){sampleIntent=null;sampleFocus=false;sampleOrigin=null;retirePressure();returnFocus();return true;}
   const o=sampleOrigin,prior=pressureRig.solution;
   if(!o||!h.sample||prior!==o.q||o.vessel!==vesselCurrent()||o.gl!==s.gl)return false;
   const next=pressureSolve(prior,'rho',String(h.sample.rho));if(!next||!pressureRig.applySolution(next))return false;
   sampleIntent=null;sampleFocus=false;sampleOrigin=null;
   pressureAngle={...o.angle};pressureAction={key:'sample',prior,expected:pressureRig.solution,expectVessel:o.vessel,waitFull:true,angle:o.angle,cam:p.cam,gl:o.gl,token:null};
   pressureSync(true);retirePressure();returnFocus();return true;
 }
 function changePressure(key,value){
   if(!pressureMode||!pressureNear||!pressureParams.open||!Object.hasOwn(pressureFields,key))return false;
   const auth=pressureAuthority(key);if(!auth)return false;
   const prior=pressureRig.solution,next=pressureSolve(prior,key,String(value));if(!next)return false;
   if(samePressure(prior,next)){pressureSync(true);return true;}
   if(!pressureRig.applySolution(next))return false;
   pressureAction={key,prior,expected:pressureRig.solution,pose:auth.p.pose,cam:auth.p.cam,surface:auth.s.key,gl:auth.s.gl,token:null};
   pressureSync(true);retirePressure();return true;
 }
 function abortPressure(){
   pressurePending?.vesselWatch?.restore();
   cancelSampleTap();sampleIntent=null;sampleFocus=false;sampleOrigin=null;
   const g=pressureGrip,a=pressureAction;pressureGrip=null;pressureAction=null;
   if(g)release(g.id);
   if(a?.key==='vessel'&&vesselCurrent()!==a.priorVessel)pressureRig?.setVesselShape(a.priorVessel);
   const last=g?.last??a?.prior;
   if(last&&pressureRig&&!samePressure(last,pressureRig.solution))pressureRig.applySolution(last);
   if(last)pressureSync(true);
 }
 function pressureGripMove(e,terminal=false){
   const g=pressureGrip;if(!g||e.pointerId!==g.id)return !!g;
   if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.time||e.pointerType!==g.type)return true;
   const s=surface(true);
   if(!s||s.key!==g.surface||s.gl!==g.gl||!pressureNear||!root.hasPointerCapture?.(g.id)||e.isPrimary!==true||
     (terminal?e.button!==0||e.buttons!==0:e.buttons!==1)||!inSurface(e.clientX,e.clientY,s)||!g.token.valid(g.cam,scene,s.r)){
     abortPressure();retirePressure();return true;
   }
   g.time=e.timeStamp;
   if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<(g.type==='touch'?5:3)&&!g.moved)return true;
   const value=g.token.sample(e.clientX,e.clientY);
   if(!Number.isFinite(value)){
     if(g.token.kind!=='angle'){abortPressure();retirePressure();}
     return true;
   }
   g.moved=true;
   const q=pressureSolve(g.start,g.token.key,value,true);
   if(!q){abortPressure();retirePressure();return true;}
   if(!samePressure(q,pressureRig.solution)){
     if(!pressureRig.applySolution(q)){abortPressure();retirePressure();return true;}
     g.expected=pressureRig.solution;pressureSync(true);retirePressure();
   }
   return true;
 }
 function pressureGripFinish(e,type){
   const g=pressureGrip;if(!g||e.pointerId!==g.id)return !!g;
   if(!Number.isFinite(e.timeStamp)||e.timeStamp<g.time||e.pointerType&&e.pointerType!==g.type||type==='lostpointercapture'&&root.hasPointerCapture?.(g.id))return true;
   if(type!=='pointerup'){abortPressure();retirePressure();return true;}
   pressureGripMove(e,true);
   if(pressureGrip!==g)return true;
   pressureGrip=null;release(g.id);
   if(!samePressure(g.last,pressureRig.solution)){
     pressureAction={key:g.token.key,prior:g.last,expected:pressureRig.solution,pose:g.pose,cam:g.cam,surface:g.surface,gl:g.gl,token:g.token};
   }
   retirePressure();return true;
 }
 function pressureActionAlive(s,next){
   const g=pressureGrip,a=pressureAction,t=g??a;if(!t)return true;
   if(a?.key==='sample'&&a.waitFull){
     if(!s||!next?.isCamera||next!==a.cam||s.gl!==a.gl||!pressureNear||pressureFocus||sampleFocus||a.expectVessel!==vesselCurrent()||a.expected!==pressureRig.solution||
        !Object.keys(a.angle).every(k=>a.angle[k]===pressureAngle[k]))return false;
     a.pose=poseKey(next);a.surface=s.key;a.waitFull=false;
   }
   return s&&next===t.cam&&t.surface===s.key&&t.gl===s.gl&&t.expected===pressureRig.solution&&equal(poseKey(next),t.pose)&&
     (a?.key==='vessel'?a.expectedVessel===vesselCurrent():pressureConfirmedVessel===vesselCurrent())&&(!t.token||t.token.valid(next,scene,s.r));
 }
 function pressureCommitAction(p,s,faces){
   const g=pressureGrip,a=pressureAction,t=g??a;if(!t)return true;
   if(!pressureActionAlive(s,p.cam)||!pressureObserved(g?g.token.key:a.key,faces))return false;
   if(a?.key==='vessel'){
     if(p.vessel!==a.expectedVessel||!p.vesselWatch?.valid()||!vesselVisual(p,s))return false;
     pressureConfirmedVessel=p.vessel;pressureAction=null;return true;
   }
   if(a?.key==='sample'){
     const q=p.q,r=pressureRig.root,fill=r.getObjectByName('liquid-fill'),cap=r.getObjectByName('water-surface'),rho=q.params.rho,
       color=rho===800?0xc8a064:rho===1200?0x75aaa0:0x67b5cf,capColor=rho===800?0xe5ce9e:rho===1200?0xb7d8d0:0x91cfdc;
     if(p.vessel!==a.expectVessel||!p.vesselWatch?.valid()||!vesselVisual(p,s)||!fill||!cap||fill.userData.rho!==rho||fill.userData.level!==q.params.level||r.userData.rho!==rho||
       fill.material.color.getHex()!==color||cap.material.color.getHex()!==capColor||!['a','b'].every(id=>pressureDatumMatches(id,q))||
       !pressureRig.sampleTray?.samples.every(v=>v.plate.material.color.getHex()===(v.rho===rho?0xb9dfce:0xe6efeb)))return false;
     pressureAction=null;return true;
   }
   if(t.token){
     const hit=t.token.witness(p.cam,scene,s.r);
     if(!hit||!p.parts.has(hit.part)||!inSurface(hit.x,hit.y,s))return false;
   }
   if(g)g.last=p.q;else pressureAction=null;
   return true;
 }

 function endPressureTurn(){
   const k=pressureTurn;pressureTurn=null;
   if(k)release(k.id);
 }
 function pressurePointerDown(e){
   if(!pressureNear)return nearImage;
   if(sampleTap||sampleIntent){abortPressure();retirePressure();return true;}
   if(pressureGrip){abortPressure();retirePressure();return true;}
   if(pressureAction)return true;
   if(pressureTurn){endPressureTurn();retirePressure();return true;}
   if(!pressureValid()||e.button!==0||e.buttons!==1||e.isPrimary!==true||!Number.isFinite(e.timeStamp)||!Number.isFinite(e.pointerId))return true;
   const s=surface(true);
   if(!s||!inSurface(e.clientX,e.clientY,s))return true;
   const p=pressureReceipt.p;if(beginSampleTap(e,p,s))return true;
   const token=sampleFocus?null:pressureRig.beginSharedControl(p.cam,scene,s.r,e.clientX,e.clientY);
   if(token){
     const auth=pressureAuthority(token.key);
     if(!auth||!p.parts.has(token.part)||!capture(e))return true;
     pressureGrip={token,id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,surface:s.key,gl:s.gl,pose:p.pose,cam:p.cam,
       start:pressureRig.solution,last:pressureRig.solution,expected:pressureRig.solution,moved:false};
     pressureButtons(true);return true;
   }
   if(!capture(e))return true;
   pressureTurn={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,key:s.key,gl:s.gl,sampleFocus};refreshPressureSave();return true;
 }
 function pressurePointerMove(e){
   if(sampleTap)return moveSampleTap(e);
   if(pressureGrip)return pressureGripMove(e,false);
   const k=pressureTurn;if(!k)return pressureNear||nearImage;
   if(e.pointerId!==k.id||e.pointerType!==k.type||!Number.isFinite(e.timeStamp)||e.timeStamp<k.time)return true;
   const s=surface(true);
   if(!s||s.key!==k.key||s.gl!==k.gl||!pressureNear||k.sampleFocus!==sampleFocus||e.isPrimary!==true||e.buttons!==1||
     !root.hasPointerCapture?.(k.id)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)){endPressureTurn();retirePressure();return true;}
   if(sampleFocus)sampleAngle=orbit.turn(sampleAngle,(e.clientX-k.x)*.45,(k.y-e.clientY)*.32);else pressureAngle=orbit.turn(pressureAngle,(e.clientX-k.x)*.45,(k.y-e.clientY)*.32);
   k.x=e.clientX;k.y=e.clientY;k.time=e.timeStamp;retirePressure();return true;
 }
 function pressurePointerEnd(e,type){
   if(sampleTap)return finishSampleTap(e,type);
   if(pressureGrip)return pressureGripFinish(e,type);
   const k=pressureTurn;
   if(k&&e.pointerId===k.id){
     if(e.timeStamp<k.time||e.pointerType&&e.pointerType!==k.type||type==='lostpointercapture'&&root.hasPointerCapture?.(k.id))return true;
     endPressureTurn();retirePressure();return true;
   }
   return pressureNear||nearImage;
 }
 function pressureKey(e){
   if(!pressureNear&&!nearImage)return false;
   if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;
   const k=e.key.toLowerCase();
   if(k==='escape'&&!e.shiftKey&&pressureNear){
     if(sampleFocus||sampleTap||sampleIntent||pressureGrip||pressureAction){endPressureTurn();abortPressure();retirePressure();}else if(pressureTurn){endPressureTurn();retirePressure();}else setPressureNear(false);
     e.preventDefault();return true;
   }
   if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
   if(pressureNear){
     const axis={arrowleft:[-12,0],arrowright:[12,0],arrowup:[0,10],arrowdown:[0,-10]}[k];
     if(axis){if(seatScope()){if(pressureGrip||pressureAction||sampleTap||sampleIntent)abortPressure();else {endPressureTurn();if(sampleFocus)sampleAngle=orbit.turn(sampleAngle,...axis);else pressureAngle=orbit.turn(pressureAngle,...axis);}retirePressure();}e.preventDefault();return true;}
   }
   if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','e','home',' ','shift'].includes(k)){
     e.preventDefault();return true;
   }
   return false;
 }

 function preparePressure(cam){
   pressurePending?.vesselWatch?.restore();pressurePending=null;pressureReceipt=null;
   const s=surface(true);
   if(buoyancyFinder&&!buoyancyFinderCurrent(buoyancyFinder,s))buoyancyFinder=null;
   if(pressureTurn&&(!s||s.gl!==pressureTurn.gl||s.key!==pressureTurn.key)){endPressureTurn();retirePressure();return null;}
   const next=s?(pressureNear?pressureLens(s):cam):null;
   if(!s||!next?.isCamera||!pressureRig.faceCamera(next)||!pressureActionAlive(s,next)||!sampleIntentAlive(s,next)){abortPressure();retirePressure();return null;}
   pressureRig.root.updateWorldMatrix(true,false);
   const p={cam:next,pose:poseKey(next),matrix:pressureRig.root.matrixWorld.elements.slice(),
   q:pressureRig.solution,surface:s,near:pressureNear,focus:pressureFocus,submitted:new Set(),parts:new Set(),vessel:vesselCurrent(),sampleFocus,sampleSubmitted:new Set(),sampleIntent};
   if(pressureAction?.key==='vessel'||pressureAction?.key==='sample'||sampleIntent){
     scene.updateMatrixWorld(true);
     p.vesselWatch=sampleIntent?watchPressureParts(p,[sampleIntent.hit.part,...(sampleIntent.mode==='choose'?sampleIntent.hit.sample.essential:[])]):watchVessel(p);
     if(!p.vesselWatch){abortPressure();retirePressure();return null;}
   }
   pressurePending=p;return p;
 }
 function presentPressure(p){
   const s=surface(true),expected=pressurePending;pressurePending=null;expected?.vesselWatch?.restore();
   pressureRig?.root.updateWorldMatrix(true,false);
   if(!s||!p||p!==expected||p.q!==pressureRig.solution||p.vessel!==vesselCurrent()||p.near!==pressureNear||p.focus!==pressureFocus||p.sampleFocus!==sampleFocus||
      !equal(poseKey(p.cam),p.pose)||!equal(pressureRig.root.matrixWorld.elements,p.matrix)||
      s.gl!==p.surface.gl||s.key!==p.surface.key||s.frame!==p.surface.frame+1||
      !(renderer.info?.render?.triangles>0)||(!p.submitted.size&&!(sampleFocus&&p.sampleSubmitted.size))){
     abortPressure();retirePressure();return false;
   }
   const faces=pressureNear&&!sampleFocus?pressureReadFaces(p,s):null;
   if(sampleIntent){if(!commitSampleIntent(p,s,faces)){abortPressure();retirePressure();return false;}return true;}
   if(!pressureCommitAction(p,s,faces)){abortPressure();retirePressure();return false;}
   pressureReceipt={p,frame:s.frame,faces};nearImage=pressureNear;
   if(faces){
     const msg=(id)=>{const x=faces[id];if(x.face)return id.toUpperCase()+' '+(x.status==='dry'?'未测':x.status==='surface'?'液面':x.status==='overrange'?'超量程':'表盘可见');return id.toUpperCase()+(x.small?' 表盘太小':' 未看清');};
     pressureLabel(msg('a')+' · '+msg('b'),faces.a.face|| (faces.a.small?'small':'none'),faces.b.face||(faces.b.small?'small':'none'));
   }else pressureLabel(sampleFocus?'读到标牌再换液 · 颜色仅作区分':'当前静水压强装置已显示');
   pressureButtons(true);swap.disabled=false;finishBuoyancyFinder(p,s);return true;
 }
 function poseKey(cam){return [...cam.matrixWorld.elements,...cam.projectionMatrix.elements];}
 function valid({observedOnly=true}={}){
   const s=surface(),r=receipt;
   if(!s||!r||specimenAction||r.specimen!==confirmedSpecimen||model.specimenShape!==confirmedSpecimen||r.q!==q||s.gl!==r.surface.gl||s.key!==r.surface.key||s.frame!==r.surface.frame||
      r.near!==near||!equal(poseKey(r.cam),r.pose)||!shown(model.root)||!model.projectShared(r.ticket,-3.54,11.66,0)||observedOnly&&!r.observed)return false;
   return true;
 }
 // Only an observed shape transaction may change the specimen's accepted
 // identity. A cancelled, stale or failed physical draw restores the
 // previous exact geometry before releasing the old q/ledger.
 function abortSpecimen(){
   prepared?.specimenWatch?.restore();
   const a=specimenAction;specimenAction=null;
   if(a&&model.specimenShape!==a.before){
     if(!model.setSpecimenShape(a.before,a.q)){model.applySolution(a.q);model.setSpecimenShape(a.before,a.q);}
   }
 }
 function changeSpecimen(next,e){
   if(!['rectangular','round'].includes(next)||pressureMode||!near||!params.open||specimenChoice.disabled||specimenAction||grip||turn||customDirty()||!valid()||
     e&&(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey))return false;
   const before=confirmedSpecimen,r=receipt;
   if(next===before)return true;
   if(!model.setSpecimenShape(next,q))return false;
   specimenAction={before,expected:next,q,cam:r.cam,pose:r.pose,surface:r.surface.key,gl:r.surface.gl};
   receipt=null;prepared=null;visibilityMemo=null;editLease=null;readingStatus='';setDisplay(null);return true;
 }
 function invalid(){abortSpecimen();receipt=null;prepared=null;visibilityMemo=null;editLease=null;setDisplay(null);}
 function editAllowed(){const s=surface(),r=editLease;return !!(s&&r&&r.observed&&s.gl===r.surface.gl&&s.key===r.surface.key&&s.frame===r.surface.frame&&r.near===near&&equal(poseKey(r.cam),r.pose));}
 function renderRowsAfter(){renderRows();syncStatus();}
 function recordNow(){if(customDirty()||!valid())return false;
   const s=surface();visibilityMemo=null;if(!observed(receipt.ticket,s,receipt.cam)){invalid();return false;}
   const item={...receipt.q,...(confirmedSpecimen==='round'?{specimenShape:'round'}:{})},key=exactKey(item),repeat=rows.some(x=>exactKey(x)===key),replace=!repeat&&rows.length===8;
   rows=rows.filter(x=>exactKey(x)!==key);rows.push(freeze(item));if(rows.length>8)rows.shift();
   readingStatus=repeat?'已更新同条件':replace?'已替换最早一组':'已记录';renderRowsAfter();return true;
 }
 function customValue(k,raw){
   const s=String(raw).trim();if(s.length>24)return null;
   if(k==='mass'){
     if(!/^\d{3}(?:\.0+)?$/.test(s))return null;
     const n=Number(s);return n>=core.limits.massMin&&n<=core.limits.massMax?n:null;
   }
   const m=/^1(?:\.(\d{1,2})0*)?$/.exec(s);
   if(!m)return null;
   const n=1000+Number((m[1]??'').padEnd(2,'0'))*10;
   return n>=core.limits.densityMin&&n<=core.limits.densityMax?n:null;
 }
 function applyCustom(e){
   if(e&&(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||Number.isFinite(e.button)&&e.button!==0||Number.isFinite(e.buttons)&&e.buttons!==0)||
       !params.open||customApply.hidden||customApply.disabled||!customDirty()||!(valid()||editAllowed()))return false;
   const patch={},dirty=Object.entries(customFields).filter(([,x])=>x.dirty);
   for(const [k,x] of dirty){
     if(!x.active||x.row.hidden||x.field.disabled)return false;
     const v=customValue(k,x.field.value);
     x.error=v===null?(k==='mass'?'质量请输入 160–240 的整数克':'液体密度请输入 1.00–1.12，精确到 0.01'):'';
     if(x.error)x.field.setAttribute('aria-invalid','true');else{x.field.removeAttribute('aria-invalid');patch[k]=v;}
   }
   if(dirty.some(([,x])=>x.error)){syncCustomUI(valid()||editAllowed());syncStatus();return false;}
   if(!changeValues(patch))return false;
   for(const [,x] of dirty){x.dirty=false;x.error='';x.field.removeAttribute('aria-invalid');}
   syncInputs();syncCustomUI(valid()||editAllowed());syncStatus();return true;
 }
 function change(k,n){return changeValues({[k]:n});}
 function changeValues(patch){
   if(specimenAction||!(valid()||editAllowed())||!Object.keys(patch).length)return false;
   for(const [k,n] of Object.entries(patch)){
     if(!Object.hasOwn(inputs,k)||!Number.isFinite(n))return false;
     if(k==='mass'&&(!Number.isSafeInteger(n)||n<core.limits.massMin||n>core.limits.massMax)||
        k==='density'&&(!Number.isSafeInteger(n)||n%10!==0||n<core.limits.densityMin||n>core.limits.densityMax))return false;
   }
   const authority=valid()?receipt:editLease;endGrip(true);endTurn();const next=freeze(core.solve({...q,...patch}));
   if(sameQ(q,next)){syncInputs();return true;}
   q=next;readingStatus='';model.retireSharedView();receipt=null;prepared=null;visibilityMemo=null;editLease=authority;setDisplay(null);return true;
 }
 function capture(e){try{root.focus({preventScroll:true});root.setPointerCapture(e.pointerId);return root.hasPointerCapture?.(e.pointerId)===true;}catch(_){return false;}}
 function release(id){try{if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);}catch(_){}}
 function endGrip(cancel){
   if(!grip)return;const old=grip;grip=null;model.endSharedGrip(old.token);release(old.id);
   // Keep last actual visible draw, not a late unseen pointer sample.
   if(cancel&&old.lastDraw&&q!==old.lastDraw){q=old.lastDraw;model.applySolution(q);invalid();}
 }
 function endTurn(){if(!turn)return;const old=turn;turn=null;release(old.id);}
 function cancelInput(){buoyancyFinder=null;pressureFinder=null;endGrip(true);endTurn();model.retireSharedView();invalid();}
 function setNear(next){
   if(!baseScope()||(!near&&!valid({observedOnly:false})))return false;
   cancelCustomDrafts();cancelInput();near=next===true;root.classList.toggle('buoy-hall-near',near);
   if(near)angle={azimuth:0,elevation:15};
   setDisplay(null);view.textContent=near?'返回漫游':'受力近看';view.setAttribute('aria-pressed',String(near));view.disabled=false;
   returnFocus();return true;
 }
 function suspend(){cancelCustomDrafts();cancelInput();endPressureTurn();abortPressure();pressureNear=false;pressureFocus=false;retirePressure();near=false;root.classList.remove('buoy-hall-near');setDisplay(null);}
 function activate(){if(!mounted(station)){setVisible(false);return false;}parked=false;setVisible(true);return true;}
 function prepare(cam){
   if(pressureMode)return preparePressure(cam);
   prepared?.specimenWatch?.restore();
   const s=surface();if(buoyancyFinder&&!buoyancyFinderCurrent(buoyancyFinder,s))buoyancyFinder=null;
   if(pressureFinder&&(!s||s.gl!==pressureFinder.gl||s.key!==pressureFinder.key||s.frame!==pressureFinder.frame||q!==pressureFinder.q))pressureFinder=null;
   if(!s){if(grip||turn||specimenAction)cancelInput();else if(receipt)invalid();return null;}
   const next=near?lensFor(s):cam;if(!next){invalid();return null;}
   const pose=poseKey(next),vectors=near&&!turn,shape=model.specimenShape;
   if(specimenAction&&(specimenAction.q!==q||specimenAction.expected!==shape||specimenAction.gl!==s.gl||
     specimenAction.surface!==s.key||specimenAction.cam!==next||!equal(specimenAction.pose,pose)||!near)){cancelInput();return null;}
   if(grip&&(grip.surface!==s.key||grip.gl!==s.gl||!equal(grip.pose,pose))){cancelInput();return null;}
   const prior=prepared?.q===q&&prepared.specimen===shape&&prepared.cam===next&&prepared.surface.key===s.key&&prepared.vectors===vectors&&equal(prepared.pose,pose)?prepared:null;
   let ticket=prior?.ticket??model.prepareShared(q,next,s.r,{vectors,grip:grip?.token});
   if(!ticket||!model.projectShared(ticket,-3.54,11.66,0)){ticket=model.prepareShared(q,next,s.r,{vectors,grip:grip?.token});}
   if(!ticket){cancelInput();return null;}
   if(vectors&&ticket!==prior?.ticket)preserveTableOcclusion(next);
   const has=!turn&&observed(ticket,s,next);
   prepared={q,ticket,cam:next,pose,surface:s,vectors,near,observed:has,specimen:shape};
   if(specimenAction){
     const w=model.specimenWitnesses(),label=w.massLabels.find(o=>visibleMesh(o,next,s));
     if(!has||w.shape!==shape||w.body!==block||w.waterCap!==water||!label){cancelInput();return null;}
     scene.updateMatrixWorld(true);
     prepared.specimenLabel=label;
     // The existing strict per-primitive witness already proves the
     // current native renderer, actual full geometry, GL colour mask
     // and viewport. No new renderer or parallel observation path.
     prepared.specimenWatch=watchPressureParts(prepared,[block,water,label]);
     if(!prepared.specimenWatch){cancelInput();return null;}
   }
   // No receipt until that exact native draw is confirmed by the owner.
   receipt=null;return prepared;
 }
 function present(p){
   if(pressureMode)return presentPressure(p);
   prepared?.specimenWatch?.restore();
   const s=surface();
   if(!p||prepared!==p||p.q!==q||p.specimen!==model.specimenShape||p.near!==near||!s||s.gl!==p.surface.gl||s.key!==p.surface.key||
     s.frame===p.surface.frame||!(renderer.info?.render?.triangles>0)||!equal(poseKey(p.cam),p.pose)||!shown(model.root)||!model.projectShared(p.ticket,-3.54,11.66,0)){
      cancelInput();return false;
   }
   if(specimenAction){
     const a=specimenAction;
     visibilityMemo=null;
     if(s.frame!==p.surface.frame+1||a.expected!==p.specimen||a.q!==q||!p.specimenWatch?.valid()||
       !p.observed||!observed(p.ticket,s,p.cam)||!visibleMesh(p.specimenLabel,p.cam,s)){cancelInput();return false;}
     confirmedSpecimen=a.expected;specimenAction=null;
   }
   if(p.specimen!==confirmedSpecimen){cancelInput();return false;}
   receipt={...p,surface:s};editLease=null;
   if(grip)grip.lastDraw=q;
   nearImage=near;
   setDisplay(receipt);
   const request=pressureFinder;pressureFinder=null;
   if(request&&request.gl===s.gl&&request.key===s.key&&request.frame===p.surface.frame&&s.frame===request.frame+1&&request.q===q&&exchange())return true;
   finishBuoyancyFinder(p,s);
   if(firstSeat&&!near){firstSeat=false;
     // A portrait seat can have the original apparatus masked by its native
     // dock. Only after the real ordinary draw, use the same room's fitted
     // orthographic lens to make the apparatus and evidence operable.
     if(!p.observed&&s.r.width<=650)setNear(true);
   }
   return true;
 }
 function ordinaryDraw(){buoyancyFinder=null;nearImage=false;if(specimenAction||!baseScope()&&receipt)invalid();if(pressureMode)retirePressure();}
 // Standard buoyancy's actual lift is a primary, single-hand measurement.
 // Qualify every sample before changing the donor; a bad packet must not
 // advance a real reading beyond the last submitted physical position.
 function liftSample(g,e,s,terminal=false){return !!e&&e.pointerId===g.id&&e.pointerType===g.type&&e.isPrimary===true&&
   Number.isFinite(e.timeStamp)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&
   (terminal?e.button===0&&e.buttons===0:e.buttons===1&&[-1,0].includes(e.button))&&inSurface(e.clientX,e.clientY,s);}
 function liftPacket(g,e,s,terminal=false){
   if(!liftSample(g,e,s,terminal))return false;
   let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}
   if(!Array.isArray(samples))return false;
   let prior=-Infinity;for(const p of samples){
     if(!liftSample(g,p,s)||p.timeStamp<prior||p.timeStamp>e.timeStamp)return false;
     prior=p.timeStamp;
   }
   return true;
 }
 function pointerDown(e){
   buoyancyFinder=null;if(pressureMode)return pressurePointerDown(e);
   if(specimenAction){cancelInput();return near||nearImage;}
   if(!baseScope()||!near&&!valid({observedOnly:false}))return nearImage;
   if(grip||turn){cancelInput();return true;}
   if(e.button!==0||e.buttons!==1||!e.isPrimary||!Number.isFinite(e.timeStamp))return near;
   const s=surface(),r=receipt;
   if(!s||!r||!valid({observedOnly:false})||!inSurface(e.clientX,e.clientY,s))return near;
   const token=model.beginSharedGrip(r.ticket,e.clientX,e.clientY,[scene],s.r);
   if(token){
     if(!['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||
       !liftPacket({id:e.pointerId,type:e.pointerType},e,s)||!capture(e)){model.endSharedGrip(token);return true;}
     grip={token,id:e.pointerId,type:e.pointerType,time:e.timeStamp,bottom:q.bottom,lastDraw:q,surface:s.key,gl:s.gl,pose:r.pose};return true;
   }
   if(!near)return false;
   if(capture(e)){turn={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY};}
   return true;
 }
 function sample(e,terminal){
   if(!grip||e.pointerId!==grip.id)return false;
   const g=grip;
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.time)return true;
   const s=surface();
   if(!s||s.key!==g.surface||s.gl!==g.gl||!root.hasPointerCapture?.(g.id)||!liftPacket(g,e,s,terminal)){
     endGrip(true);return true;
   }
   const delta=model.sharedGripDelta(g.token,e.clientX,e.clientY,s.r);
   if(!Number.isFinite(delta)){endGrip(true);return true;}
   const next=freeze(core.solve({...q,bottom:Math.abs(delta)<.005?g.bottom:Math.round((g.bottom+delta)*100)/100}));
   if(!sameQ(q,next)){q=next;receipt=null;readingStatus='';setDisplay(null);}
   g.time=e.timeStamp;return true;
 }
 function pointerMove(e){
   if(pressureMode)return pressurePointerMove(e);
   if(grip)return e.pointerId===grip.id?sample(e,false):true;
   if(turn){
     const g=turn;if(e.pointerId!==g.id||!Number.isFinite(e.timeStamp)||e.timeStamp<g.time||e.pointerType!==g.type)return true;
     if(!baseScope()||!root.hasPointerCapture?.(g.id)||!e.isPrimary||e.buttons!==1||![e.clientX,e.clientY].every(Number.isFinite)){endTurn();invalid();return true;}
     angle=orbit.turn(angle,(e.clientX-g.x)*.45,(g.y-e.clientY)*.32);g.x=e.clientX;g.y=e.clientY;g.time=e.timeStamp;receipt=null;setDisplay(null);return true;
   }
   return near||nearImage;
 }
 function pointerEnd(e,type){
   if(pressureMode)return pressurePointerEnd(e,type);
   if(grip&&e.pointerId===grip.id){
     if(e.timeStamp<grip.time||e.pointerType&&e.pointerType!==grip.type||type==='lostpointercapture'&&root.hasPointerCapture?.(grip.id))return true;
     if(type==='pointerup')sample(e,true);
     if(grip)endGrip(type!=='pointerup');return true;
   }
   if(turn&&e.pointerId===turn.id){if(e.timeStamp<turn.time||type==='lostpointercapture'&&root.hasPointerCapture?.(turn.id))return true;endTurn();invalid();return true;}
   return near||nearImage||!!grip;
 }
 function key(e){
   if(!e.defaultPrevented&&!e.isComposing)buoyancyFinder=null;if(pressureMode)return pressureKey(e);
   if(!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.key.toLowerCase()==='escape'&&customDirty()){cancelCustomDrafts();invalid();e.preventDefault();return true;}
   if(!near&&!grip&&!nearImage)return false;
   if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;
   const k=e.key.toLowerCase(),form=e.target?.matches?.('input,select,textarea,button,[contenteditable]');
   if(k==='escape'&&!e.shiftKey){if(specimenAction||grip||turn)cancelInput();else if(near)setNear(false);else return false;e.preventDefault();return true;}
   if(form)return false;
   if(near){
     const axis={arrowleft:[-12,0],arrowright:[12,0],arrowup:[0,10],arrowdown:[0,-10]}[k];
     if(axis){cancelInput();angle=orbit.turn(angle,...axis);e.preventDefault();return true;}
     if(['w','a','s','d','e','home',' ','shift'].includes(k)){e.preventDefault();return true;}
   }
   if(grip||nearImage){if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','e','home'].includes(k)){e.preventDefault();return true;}}
   return false;
 }
 function secondContact(e){buoyancyFinder=null;if(!pressureMode&&specimenAction){cancelInput();return true;}if(pressureMode&&sampleTap&&e.pointerId!==sampleTap.id||pressureMode&&sampleIntent&&e.pointerId!==sampleIntent.id){abortPressure();retirePressure();return true;}if(pressureMode&&pressureGrip&&e.pointerId!==pressureGrip.id){abortPressure();retirePressure();return true;}if(pressureMode&&pressureTurn&&e.pointerId!==pressureTurn.id){endPressureTurn();retirePressure();return true;}if(grip&&e.pointerId!==grip.id||turn&&e.pointerId!==turn.id){cancelInput();return true;}return false;}
 function park(){parked=true;suspend();}
 function resume(){parked=false;}
 function adjustLayout(){cancelInput();endPressureTurn();abortPressure();retirePressure();}
 params.addEventListener('toggle',()=>{if(!params.open)cancelCustomDrafts();adjustLayout();});journal.addEventListener('toggle',adjustLayout);pressureParams.addEventListener('toggle',adjustLayout);pressureJournal.addEventListener('toggle',adjustLayout);
 setDisplay(null);updateNav();
 // The source donor owns its original materials; these three local visual
 // copies (not geometry or textures) belong to this hall. Dispose them on
 // context teardown, or before the explicit original donor disposal.
 canvas.addEventListener('webglcontextlost',()=>{releaseDepthCopies();abortSpecimen();invalid();endPressureTurn();abortPressure();retirePressure();},{once:true});
 const mountedModel=freeze({...model,get specimenShape(){return model.specimenShape;},dispose(){releaseDepthCopies();abortSpecimen();abortPressure();pressureRig?.dispose();pressureCarrier?.removeFromParent();retirePressure();return model.dispose();}});
 return freeze({station,root:table.root,table,carrier,model:mountedModel,core,connected,mounted,healthy,nearPeer,plan,activate,suspend,park,resume,adjustLayout,updateNav,
    pressureFinderAvailable,requestPressureFinder,buoyancyFinderAvailable,requestBuoyancyFinder,prepare,present,ordinaryDraw,pointerDown,pointerMove,pointerEnd,secondContact,key,get near(){return near||pressureNear;},get image(){return nearImage;},
    get holding(){return !!grip||!!turn||!!pressureTurn||!!pressureGrip;},get q(){return q;},get rows(){return rows.slice();}});
 }catch(error){reject();throw error;}
}
return freeze({install});
});
