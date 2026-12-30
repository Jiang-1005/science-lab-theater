/* One local classroom cart, with the unchanged source solver and rail.
 * Release/pause/reset and settings are actual operations on the shared 3D
 * model. Only a successfully presented source frame advances the clock.
 * The readout and explicitly saved model observations are calculations, never measurements. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceAccelerationHallRuntime=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
const within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
function install({T,scene,mount,prism,lens,circuit,buoy,pendulum,renderer,canvas,root,controlsHost,motion,bounds,radius=.38,scope,requestRoute,returnFocus}={}){
 const peers=[prism,lens,circuit?.station,buoy?.station,...(pendulum?.station?[pendulum.station]:[])],hall=mount?.holder?.parent,d=root?.ownerDocument;
 if(!mount?.healthy()||!hall||!d||!controlsHost||!T?.OrthographicCamera||typeof scope!=='function'||!motion?.step||
    typeof requestRoute!=='function'||typeof returnFocus!=='function'||peers.some(r=>!r||r.door!==prism.door))return null;
 const model=mount.model,core=mount.core,carrier=mount.carrier,eye=new T.OrthographicCamera(-1,1,1,-1,.015,120),captionView=new T.OrthographicCamera(-1,1,1,-1,.015,120);
 const front=model.rulers.children.find(o=>o.name==='ruler-side-ink'&&o.position.z>0);
 let tip=null,massFace=null;
 model.cartIndex.traverse(o=>{if(o.isMesh&&o.name==='cart-index-side-tip'&&o.position.z>0)tip=o;});
 model.cart.traverse(o=>{if(o.isMesh&&o.material?.map?.name==='cart-mass-lcd'&&o.parent?.name==='mass-label-side'&&o.parent.position.z>0)massFace=o;});
 if(!front||!tip||!massFace||!Number.isFinite(front.geometry?.parameters?.height))return null;
 let dead=false,home=null,near=false,image=false,parked=false,active=false,prepared=null,receipt=null,panel=null,entry=null;
 let frame=mount.frame,accepted=frame,command=null,running=false,lastTime=null,late=false,dirty=false,note='',hold=null,journalOpen=false;
 const rows=[],maxRows=12;
 // The A/B module owns recorded source-frame references, never the clock or
 // second apparatus. Its source proof is this runtime's actual submitted
 // token. The old independent 12-point journal remains separate.
 let abOpen=false,abIntent=null,abSetup=null,abStructural=null,abMode='v',probeRecord=undefined;
 const ab=globalThis.ScienceAccelerationAB?.create({core,evidence:globalThis.AccelerationEvidence,authorize:(ticket,purpose)=>{
   if(purpose==='forced-return')return ticket===abStructural&&mount.frame===accepted&&syncFrame()&&mount.healthy()?
      {ticket,frame:accepted,measurement:false,structural:true}:null;
   const r=valid();if(!r||ticket!==r||r.preview||!r.near||!r.visible.readable||r.frame!==accepted)return null;
   return {ticket,frame:accepted,seq:r.s.seq,measurement:false};
 }});
 const replaying=()=>!!ab?.snapshot().replay;
 let raw=Object.fromEntries(Object.entries(core?.defaults??{}).map(([k,v])=>[k,String(v)]));
 const end=q=>q.status==='track-end'||q.status==='window-end';
 if(!core?.solve||typeof mount.apply!=='function')return null;
 const watched=[front,tip,massFace],hooks=[];
 // Lowest actual front-side pointer nose, from the stock extruded mesh,
 // not a fabricated screen-space pointer. The original ink uses the
 // normalized unit plane scaled to 4.30m in donor coordinates.
 const noseGeometry=tip.geometry.attributes.position;let nose=null;
 for(let i=0;i<noseGeometry.count;i++){
   const p=[noseGeometry.getX(i),noseGeometry.getY(i),noseGeometry.getZ(i)];
   if(!nose||p[1]<nose[1]-1e-8||Math.abs(p[1]-nose[1])<=1e-8&&p[2]>nose[2])nose=p;
 }
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ray=new T.Raycaster(),pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
 const noseCuts=[];{
   const idx=tip.geometry.index,count=idx?.count??noseGeometry.count;
   for(let i=0;i<count;i+=3){
     const points=[0,1,2].map(j=>V().fromBufferAttribute(noseGeometry,idx?idx.getX(i+j):i+j));
     for(let j=0;j<3;j++)if(points[j].y<=nose[1]+.0001){
       for(const edge of [.12,.25])noseCuts.push(points[j].clone().multiplyScalar(1-edge).addScaledVector(points[(j+1)%3],edge*.5).addScaledVector(points[(j+2)%3],edge*.5));
     }
   }
 }
 const node=(tag,id,text)=>{const n=d.createElement(tag);if(id)n.id=id;if(text!=null)n.textContent=text;return n;};
 const btn=(id,text,fn)=>{const b=node('button',id,text);b.setAttribute('type','button');b.addEventListener('click',fn);return b;};
 const put=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
 panel=node('section','acceleration-hall-controls');panel.hidden=true;panel.setAttribute('aria-label','匀加速小车');
 const head=node('div',null);head.className='acceleration-hall-head';
 const title=node('strong',null,'匀加速小车');
 const zoom=btn('acceleration-hall-near','近看刻度',()=>setNear(!near));
 zoom.setAttribute('aria-pressed','false');
 const compare=btn('acceleration-hall-ab-toggle','A/B 对照',()=>toggleAB(!abOpen));
 compare.setAttribute('aria-expanded','false');compare.hidden=true;
 const headActions=node('div');headActions.className='acceleration-hall-head-actions';headActions.append(compare,zoom);head.append(title,headActions);
 const metrics=node('div',null);metrics.className='acceleration-hall-values';const values={};
 for(const [k,label] of [['x','位置 x'],['v','速度 v'],['a','加速度 a']]){
   const row=node('div');const caption=node('span',null,label);const out=node('output','acceleration-hall-'+k,'—');out.setAttribute('aria-live','off');values[k]=out;row.append(caption,out);metrics.append(row);
 }
 const actions=node('div');actions.className='acceleration-hall-actions';
 const release=btn('acceleration-hall-release','释放小车',()=>start());
 const stop=btn('acceleration-hall-pause','暂停',()=>pause());
 const reset=btn('acceleration-hall-reset','复位',()=>resetCart());
  const remember=btn('acceleration-hall-record','记模型值',()=>rememberFrame());remember.setAttribute('title','暂停且原尺、指针清晰后记录当前模型计算值；不是实测');remember.setAttribute('aria-label','记一条当前模型计算值');
 actions.append(release,stop,reset,remember);
 const settings=node('form','acceleration-hall-settings');settings.className='acceleration-hall-settings';settings.noValidate=true;
 const field=node('select','acceleration-hall-param');field.setAttribute('aria-label','调节参数');
 const paramMeta={mass:['质量 · kg','.01'],force:['水平净力 · N','.01'],x0:['起点 · m','.01'],v0:['初速度 · m/s','.01'],duration:['时长 · s','.01']};
 for(const [k,[label]] of Object.entries(paramMeta)){const n=node('option',null,label);n.value=k;field.append(n);}field.value='mass';
 const input=node('input','acceleration-hall-value');input.type='number';input.setAttribute('aria-label','参数值');input.setAttribute('inputmode','decimal');
 const apply=btn('acceleration-hall-apply','应用',()=>changeSetting());
 settings.addEventListener('submit',e=>{e.preventDefault();changeSetting();});
 field.addEventListener('change',()=>{syncSetting();setDisplay(valid());});
 input.addEventListener('input',()=>{if(abOpen||abIntent||replaying()){syncSetting();setDisplay(valid());return;}dirty=true;note='';input.removeAttribute('aria-invalid');setDisplay(valid());});
 settings.append(field,input,apply);
 function syncSetting(){
   const key=Object.hasOwn(paramMeta,field.value)?field.value:'mass';field.value=key;
   input.min=String(core.limits[key][0]);input.max=String(core.limits[key][1]);input.step=paramMeta[key][1];
   input.value=raw[key]??String(accepted.params[key]);dirty=false;input.removeAttribute('aria-invalid');
 }
 const foot=node('div');foot.className='acceleration-hall-foot';
 const status=node('span','acceleration-hall-status','等待实际画面');status.setAttribute('role','status');status.setAttribute('aria-live','off');
 const back=btn('acceleration-hall-return','返回原台',()=>{if(near||image||!canRoute())return false;return go(home);});
  const journalToggle=btn('acceleration-hall-journal-toggle','记录 0',()=>toggleJournal(!journalOpen));
 journalToggle.setAttribute('aria-expanded','false');
 const journal=node('section','acceleration-hall-journal');journal.hidden=true;journal.setAttribute('aria-label','模型观察记录（计算值）');
 const journalTitle=node('strong',null,'模型观察记录 · 计算值');const journalClose=btn('acceleration-hall-journal-close','返回实验',()=>toggleJournal(false));
 const journalHead=node('div');journalHead.className='acceleration-hall-journal-head';journalHead.append(journalTitle,journalClose);
 const journalList=node('ol','acceleration-hall-journal-list');
 journal.append(journalHead,node('small',null,'仅保存当前模型输出，不是实测数据。轨端为入端值。'),journalList);
 // Open only when the actual near frame is readable and paused. A drawer
 // is intentionally not observation authority. Actions close it and wait
 // for a fresh genuine frame before a command can change the one cart.
 const abDrawer=node('section','acceleration-hall-ab');abDrawer.hidden=true;abDrawer.setAttribute('aria-label','A/B 模型计算对照');
 const abHead=node('div');abHead.className='acceleration-ab-head';
 const abClose=btn('acceleration-hall-ab-close','返回实验',()=>toggleAB(false));abHead.append(node('strong',null,'A/B 试次对照'),abClose);
 const abInfo=node('p','acceleration-ab-info','同一小车的两次顺序试验，不同时运行。');abInfo.className='acceleration-ab-info';
 const abSummary=node('div','acceleration-ab-summary');abSummary.className='acceleration-ab-summary';
 const modes=node('div');modes.className='acceleration-ab-actions';
 const vMode=btn('acceleration-ab-v','速度 v–t',()=>{abMode='v';printAB();});
 const xMode=btn('acceleration-ab-x','位置 x–t',()=>{abMode='x';printAB();});
 const pin=btn('acceleration-ab-pin','将 A 固定为 B',()=>queueAB('pin'));
 const clearB=btn('acceleration-ab-clear','清除 B',()=>queueAB('clear'));
 modes.append(vMode,xMode,pin,clearB);
 const plot=d.createElementNS('http://www.w3.org/2000/svg','svg');plot.id='acceleration-ab-plot';
 const probeRow=node('div');probeRow.className='acceleration-ab-actions';
 const group=node('select','acceleration-ab-group');group.setAttribute('aria-label','选择回看试次');
 for(const [g,label] of [['A','A 当前'],['B','B 对照']]){const o=node('option',null,label);o.value=g;group.append(o);}group.value='A';
 const pick=node('input','acceleration-ab-frame');pick.type='range';pick.min='0';pick.step='1';pick.value='0';pick.setAttribute('aria-label','已记录帧');
 const picked=node('output','acceleration-ab-picked','—');picked.setAttribute('aria-live','off');
 const probes=node('div');probes.className='acceleration-ab-probes';
 const probeGroup=node('label');probeGroup.append(node('span',null,'试次'),group);
 const probe1=node('select','acceleration-ab-t1'),probe2=node('select','acceleration-ab-t2');
 probe1.setAttribute('aria-label','第一个已记录时刻');probe2.setAttribute('aria-label','第二个已记录时刻');
 const p1Label=node('label');p1Label.append(node('span',null,'时刻 1'),probe1);
 const p2Label=node('label');p2Label.append(node('span',null,'时刻 2'),probe2);
 probes.append(probeGroup,p1Label,p2Label);
 const differences=node('div','acceleration-ab-differences');differences.className='acceleration-ab-differences';differences.setAttribute('aria-live','polite');
 probe1.addEventListener('change',()=>printProbe());probe2.addEventListener('change',()=>printProbe());
 const replayBtn=btn('acceleration-ab-replay','回看此帧',()=>queueAB('view'));
 const liveBtn=btn('acceleration-ab-live','恢复现场 A',()=>queueAB('return'));
 group.addEventListener('change',()=>{pick.value='0';printAB();});pick.addEventListener('input',()=>printPick());
 probeRow.append(pick,replayBtn,liveBtn);
 abDrawer.append(abHead,abInfo,abSummary,modes,probes,plot,differences,picked,probeRow);
 foot.append(status,back,journalToggle);panel.append(head,metrics,actions,settings,foot,journal,abDrawer);controlsHost.append(panel);syncSetting();
 function printPick(){
   const st=ab?.snapshot(),record=group.value==='B'?st?.reference:st?.current,n=record?.frames.length??0;
   pick.disabled=!n;pick.max=String(Math.max(0,n-1));
   const i=Math.min(Math.max(0,Math.floor(Number(pick.value)||0)),Math.max(0,n-1));pick.value=String(i);
   const q=record?.frames[i];put(picked,q?'t '+q.time.toFixed(2)+' s · x '+q.x.toFixed(2)+' m · v '+q.v.toFixed(2)+' m/s · s '+(q.x-q.params.x0).toFixed(2)+' m':'无有效帧');
   replayBtn.disabled=!q;liveBtn.hidden=!st?.replay;
 }
 function syncProbes(record){
   if(record===probeRecord&&probe1.options?.length===(record?.frames.length??0))return;
   probeRecord=record??null;const frames=record?.frames??[];
   for(const select of [probe1,probe2]){
     select.replaceChildren(...frames.map((q,i)=>{
       const shown=String(Number(q.time.toFixed(3))),approx=Number(shown)!==q.time;
       const o=node('option',null,(i+1)+' · '+(approx?'≈':'')+shown+' s');o.value=String(i);o.setAttribute('title','原模型时刻 '+q.time+' s');return o;
     }));select.disabled=!frames.length;
   }
   probe1.value=frames.length?'0':'';probe2.value=frames.length?String(frames.length-1):'';
 }
 function numberWord(v){
   if(v===0)return '0';
   if(Math.abs(v)<.001)return (v<0?'负值，绝对值':'')+'＜0.001';
   return String(Number(v.toFixed(3)));
 }
 function printProbe(){
   if(!abOpen||!ab)return;
   const st=ab.snapshot(),record=group.value==='B'?st.reference:st.current,groupId=group.value==='B'?'B':'A';
   syncProbes(record);
   const i=Number(probe1.value),j=Number(probe2.value),a=Number.isInteger(i)?record?.frames[i]:null,b=Number.isInteger(j)?record?.frames[j]:null;
   const probe=a&&b?{record:groupId==='A'?'current':'reference',t1:a.time,t2:b.time}:undefined;
   globalThis.AccelerationEvidence.render(plot,{mode:abMode,current:st.current,reference:st.reference,probe});
   // Both readouts are the existing Evidence two-point interrogation of
   // exact captured source-frame times; no second trajectory or samples.
   if(!a||!b){put(differences,'本组尚无有效取点。');return;}
   if(!(b.time>a.time)){put(differences,'第二个时刻必须晚于第一个；不计算斜率。');return;}
   const v=ab.read(groupId,{t1:a.time,t2:b.time,mode:'v'}),x=ab.read(groupId,{t1:a.time,t2:b.time,mode:'x'});
   const hint=q=>q.reason==='velocity-resolution'?'速度差未分辨':q.reason==='time-resolution'?'时刻太近，结果不可分辨':'无有效读数';
   const as=node('output','acceleration-ab-dvdt',v.ok?'Δv '+numberWord(v.delta)+' m/s · Δv/Δt '+numberWord(v.slope)+' m/s²':hint(v));
   const xs=node('output','acceleration-ab-dxdt',x.ok?'Δx '+numberWord(x.delta)+' m · 平均速度 '+numberWord(x.slope)+' m/s':hint(x));
   if(v.ok){as.setAttribute('data-delta',String(v.delta));as.setAttribute('data-slope',String(v.slope));as.setAttribute('data-dt',String(v.dt));}
   if(x.ok){xs.setAttribute('data-delta',String(x.delta));xs.setAttribute('data-slope',String(x.slope));xs.setAttribute('data-dt',String(x.dt));}
   differences.replaceChildren(as,xs);
 }
 function printAB(){
   if(!ab||!abOpen)return;
   const st=ab.snapshot(),A=st.current,B=st.reference,win=ab.timeWindow();
   abSummary.replaceChildren(...[['A',A],['B',B]].map(([k,r])=>{
     const card=node('div');card.className='acceleration-ab-group';const q=r?.frames.at(-1),p=r?.params;
     card.append(node('strong',null,k+(k==='A'?' 当前试次':' 固定对照')),node('small',null,q?'有效到 '+q.time.toFixed(2)+' s · '+r.frames.length+' 帧 · Δx '+(q.x-p.x0).toFixed(2)+' m':'尚无有效记录'));
     if(p)card.append(node('small',null,'m '+p.mass+' kg · F净 '+p.force+' N · x₀ '+p.x0+' m · v₀ '+p.v0+' m/s · T '+p.duration+' s'));
     if(q?.terminal)card.append(node('small',null,'抵达'+(q.x===0?'左':'右')+'端；入端 v '+q.v.toFixed(2)+' m/s'));return card;
   }));
   put(abInfo,st.replay?'正在用原车回看 '+st.replay.group+' · 返回现场后才可继续试验。':win.common?'同一时间轴 · 共同有效 0–'+win.common.max.toFixed(2)+' s · 不外推轨端。':'同一小车顺序试验 · 固定 A 为 B，再复位或改参数运行 A。');
   pin.disabled=!!st.replay||!A||A.frames.length<2||!['paused','terminal','full'].includes(st.phase);
   put(pin,B?'用 A 替换 B':'将 A 固定为 B');clearB.disabled=!!st.replay||!B;
   vMode.setAttribute('aria-pressed',String(abMode==='v'));xMode.setAttribute('aria-pressed',String(abMode==='x'));
   printProbe();printPick();
 }
 function toggleAB(v){
   if(!ab)return false;
   if(v){if(abOpen||!near||running||hold||command||dirty||journalOpen||abIntent||!authority())return false;}
   else if(!abOpen)return false;
   abOpen=v===true;abDrawer.hidden=!abOpen;compare.setAttribute('aria-expanded',String(abOpen));invalid();
   if(abOpen){printAB();abClose.focus({preventScroll:true});}else returnFocus();return true;
 }
 function queueAB(kind){
   if(!abOpen||!ab||abIntent||running||hold||command)return false;
   const st=ab.snapshot(),g=group.value;
   if(kind==='pin'&&pin.disabled||kind==='clear'&&clearB.disabled||kind==='view'&&(replayBtn.disabled||!['A','B'].includes(g))||kind==='return'&&!st.replay)return false;
   const intent=freeze({kind,frame:accepted,current:st.current,reference:st.reference,replay:st.replay,group:g,index:Number(pick.value)});
   toggleAB(false);abIntent=intent;return true;
 }
 function applyABIntent(r){
   const intent=abIntent;abIntent=null;if(!intent||!ab)return;
   const st=ab.snapshot();
   if(!r||r.frame!==intent.frame||accepted!==intent.frame||st.current!==intent.current||st.reference!==intent.reference||st.replay!==intent.replay)return;
   let z;
   if(intent.kind==='pin'){z=ab.pinReference(r,{replace:!!intent.reference});if(z.ok)note='已固定 B 对照';}
   else if(intent.kind==='clear'){z=ab.clearReference(r);if(z.ok)note='已清除 B';}
   else if(intent.kind==='view')z=ab.requestReplay(intent.group,intent.index,r,raw);
   else if(intent.kind==='return')z=ab.requestReturn(r);
   if(z?.ok&&z.plan){command={next:z.plan.frame,settings:z.plan.raw,kind:'ab',plan:z.plan};note='';}
   else if(!z?.ok)note='对照未改变，请重新近看';
 }
 function parkAB(){
   if(!ab)return true;
   abIntent=null;
   if(command?.plan){ab.cancelPending(command.plan);command=null;syncSetting();}
   ab.suspend();
   if(!replaying())return true;
   const z=ab.interruptReplay(),p=z?.plan;
   if(!z.ok||!p||!mount.apply(p.frame))return false;
   accepted=frame=mount.frame;raw={...p.raw};prepared=receipt=null;syncSetting();
   abStructural=freeze({});const done=ab.commitForcedReturn(p,abStructural);abStructural=null;
   return !!done.ok;
 }
 // Journal typography only: trim IEEE-754 arithmetic residue, retain
 // ample precision for genuine non-terminating results and mark rounding.
 // Stored rows, exact setup strings, source frames and duplicate checks
 // stay untouched; the original full-number line remains in the tooltip.
 function journalNumber(v){
   if(!Number.isFinite(v))return String(v);
   const rounded=Number(v.toPrecision(12));
   const noise=Math.abs(v-rounded)<=4*Number.EPSILON*Math.abs(v);
   return (noise?'':'≈')+String(rounded);
 }
 function printJournal(){
   journalList.replaceChildren(...rows.map((r,i)=>{
     const li=node('li'),exact=(i+1)+'. t '+r.time+' s · x '+r.x+' m · v '+r.v+' m/s · a '+r.a+' m/s²';
     const line=node('div',null,(i+1)+'. t '+journalNumber(r.time)+' s · x '+journalNumber(r.x)+' m · v '+journalNumber(r.v)+' m/s · a '+journalNumber(r.a)+' m/s²');
     if(line.textContent!==exact)line.setAttribute('title','原模型计算值：'+exact);
     const setup=node('small',null,'m '+r.settings.mass+' kg · F '+r.settings.force+' N · x₀ '+r.settings.x0+' m · v₀ '+r.settings.v0+' m/s · T '+r.settings.duration+' s'+(r.terminal?' · 轨端 '+r.terminal.end+' m（入端）':''));
     li.append(line,setup);return li;
   }));
 }
 function duplicate(q){return rows.some(r=>core.sameSettings(r.params,q.params)&&r.time===q.time&&r.x===q.x&&r.v===q.v&&r.a===q.a&&r.status===q.status);}
 function currentNose(r){
   return !!r&&r.visible?.readable&&r.visible.geometryAligned&&r.visible.alignmentPx<.8&&noseCuts.some(p=>rayVisible(tip,tip.localToWorld(p.clone()),r.cam,r.s));
 }
 function rememberFrame(){
   const r=authority(),q=accepted;
   if(!r||running||hold||command||dirty||journalOpen||abOpen||abIntent||replaying()||rows.length>=maxRows||duplicate(q)||!currentNose(r))return false;
   rows.push(freeze({observation:'model-computed',measurement:false,params:q.params,settings:freeze({...raw}),time:q.time,x:q.x,v:q.v,a:q.a,status:q.status,terminal:q.terminal,
     units:freeze({time:'s',x:'m',v:'m/s',a:'m/s²',mass:'kg',force:'N'}),sourceFrame:q,submittedFrame:r.s.seq}));
   printJournal();note='已记模型值 '+rows.length+'/'+maxRows;setDisplay(r);return true;
 }
 function toggleJournal(v){
   if(v&&(!near||running||hold||command||abOpen||abIntent||replaying()||!rows.length||!authority()))return false;
   if(!v&&!journalOpen)return false;
   journalOpen=!!v;journal.hidden=!journalOpen;journalToggle.setAttribute('aria-expanded',String(journalOpen));invalid();
   if(journalOpen)journalClose.focus({preventScroll:true});else returnFocus();return true;
 }
 entry=btn('physics-acceleration-entry','匀加速小车实验台',()=>go(station));entry.hidden=true;root.parentElement.append(entry);
 function healthy(){
   return !dead&&mount.healthy()&&within(hall,scene)&&shown(model.root)&&
     peers.every(r=>r.door===prism.door&&within(r.stage?.root,hall)&&within(r.anchor,hall));
 }
 function mounted(r){return (r===station||peers.includes(r))&&healthy();}
 function connected(a,b){return a===station&&peers.includes(b)||b===station&&peers.includes(a);}
 function linkOK(a,b){return connected(a,b)&&mounted(a)&&mounted(b)&&a.door===b.door;}
 function free(p,hull,margin=radius+.04){
   return point(p)&&hull.classify(p)==='inside'&&!hull.rects.some(a=>p.x>a.minX-margin+1e-8&&p.x<a.maxX+margin-1e-8&&p.z>a.minZ-margin+1e-8&&p.z<a.maxZ+margin-1e-8);
 }
 function scopeOK(s,allowMenu=false){return !dead&&!parked&&s?.inRoom&&(!s.busy||allowMenu===true&&s.menu===true)&&!s.hidden&&s.focused!==false&&!s.traveling&&!s.inspection&&
   !s.drag&&!s.screenDrag&&!s.moving&&s.renderer===renderer&&s.scene===scene&&mounted(s.room);}
 function canRoute(menu=false){const s=scope();
   if(menu===true){
     // A finder choice never samples/commits a draft, a moving cart, or an
     // unsubmitted frame. The original near-view remains the only lab authority.
     if(near||image||hold||command||dirty||journalOpen||abOpen||abIntent||replaying()||running)return false;
     try{const gl=renderer.getContext?.();if(renderer.domElement!==canvas||gl?.canvas!==canvas||gl.isContextLost?.()!==false||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||!(gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0))return false;}catch(_){return false;}
   }
   return scopeOK(s,menu)&&free(s.position,s.room.door);
 }
 function activate(){
   if(!healthy()){setVisible(false);return false;}
   parked=false;setVisible(true);return true;
 }
 function updateNav(){
   const s=scope(),v=canRoute(),expose=v&&peers.includes(s.room)&&!near&&!image;
   if(!expose&&d.activeElement===entry)returnFocus();
   if(entry.hidden===expose)entry.hidden=!expose;entry.disabled=!expose;
   if(s.room===station&&active&&(!scopeOK(s)||!s.atBench)){ab?.suspend();running=false;invalid();}
   back.disabled=!v||near||image||running||!!command||!home||!linkOK(station,home);
 }
 function go(to){
   const s=scope();if(!canRoute()||near||image||running||command||abOpen||abIntent||replaying()||!linkOK(s.room,to))return false;
   if(!requestRoute(to)){put(status,'路径受阻，请从开阔处重试');return false;}
   returnFocus();return true;
 }
 function onTransfer(from,to){if(to===station&&peers.includes(from))home=from;}
 function nearPeer(r,p){
   if(!mounted(r)||!free(p,r.door))return null;
   if(peers.includes(r)&&station.benchReach(p))return station;
   return r===station&&home&&linkOK(r,home)&&dist(p,home.view)<.40?home:null;
 }
 function plan(from,to,p){
   if(!linkOK(from,to))return null;
   const hull=from.door,goal=to.view;
   if(!free(p,hull,radius)||!free(goal,hull))return null;
   // Collision-checked local walking; no new campus/global route graph.
   const segment=(a,b)=>{let prev=a,n=Math.max(1,Math.ceil(dist(a,b)/.07));for(let i=1;i<=n;i++){
      const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};
      const got=motion.step(prev,{dx:q.x-prev.x,dz:q.z-prev.z},hull.rects,bounds,radius+.04);
      if(dist(got,q)>1e-6||!free(got,hull))return false;prev=got;
    }return true;};
   const vias=[[0,2.64],[0,1.34],[0,1.05],[0,.75],[0,.35],[0,-.14],[-1.55,-.14],[-1.55,.75],[-2.05,.48],[-3.9,.48],
     [1.24,2.40],[1.24,1.34],[1.24,1.05],[1.24,.75],[1.24,-.39],[0,2.55]];
   const nodes=[p,...vias.map(a=>hull.toWorld(...a)).filter(p=>free(p,hull)),goal],last=nodes.length-1,ways=Array(nodes.length).fill(Infinity),prev=Array(nodes.length).fill(-1),done=new Set();
   ways[0]=0;
   while(done.size<nodes.length){
     let k=-1,best=Infinity;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&ways[i]<best){k=i;best=ways[i];}
     if(k<0)return null;
     if(k===last){const out=[];while(k>0){out.unshift(freeze({...nodes[k]}));k=prev[k];}return out;}
     done.add(k);
     for(let j=1;j<nodes.length;j++)if(!done.has(j)&&ways[k]+dist(nodes[k],nodes[j])<ways[j]&&segment(nodes[k],nodes[j])){
       ways[j]=ways[k]+dist(nodes[k],nodes[j]);prev[j]=k;
     }
   }return null;
 }
 const stage=freeze({root:mount.holder,anchor:mount.anchor,getWorldAnchor:()=>mount.anchor.getWorldPosition(V())});
 const station={name:prism.name,labName:'匀加速小车',stationId:'physics-acceleration',stage,anchor:mount.anchor,stationObject:mount.holder,
   get door(){return prism.door;},view:mount.seat,benchReach:p=>point(p)&&dist(p,mount.seat)<.43,approach:[],transactionalTransfer:true,narrowFov:68,
   get pitch(){const a=stage.getWorldAnchor();return Math.atan2(a.y-1.65,dist(a,mount.seat));},controls:freeze({element:panel,setVisible}),cancelBenchAction:suspend};
 function rect(n){
   const b=n?.getBoundingClientRect?.();return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0?
     {left:b.left,top:b.top,width:b.width,height:b.height,right:b.left+b.width,bottom:b.top+b.height}:null;
 }
 function base(){
   const s=scope();return active&&s.room===station&&scopeOK(s)&&s.atBench&&station.benchReach(s.position)&&!panel.hidden;
 }
 function syncFrame(){
   const s=model.root.userData;return mount.frame===frame&&s.x===frame.x&&s.time===frame.time&&s.v===frame.v&&s.a===frame.a&&s.mass===frame.params.mass&&
    s.force===frame.params.force&&s.status===frame.status&&s.terminal===frame.terminal&&model.cart.position.x===frame.x&&model.cartIndex.userData.worldX===frame.x;
 }
 function surface(){
   if(journalOpen||abOpen||!base()||!syncFrame()||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||panel.isConnected===false||
      renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true)return null;
   const win=d.defaultView,vv=win?.visualViewport;if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
   for(const n of [root,canvas,panel]){const s=win?.getComputedStyle?.(n);if(s&&(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0))return null;}
   const r=rect(root),cr=rect(canvas),p=rect(panel),bar=rect(root.parentElement?.querySelector('.topbar')),gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;
   if(!r||!p||!bar||!cr||r.left!==cr.left||r.top!==cr.top||r.width!==cr.width||r.height!==cr.height||r.width<280||r.height<260||
      !Number.isSafeInteger(seq)||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
      ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(v=>Number.isFinite(v)&&v>0))return null;
   const ratioX=gl.drawingBufferWidth/r.width,ratioY=gl.drawingBufferHeight/r.height;
   if(Math.abs(ratioX/ratioY-1)>.035||Math.min(ratioX,ratioY)<.5)return null;
   const key=[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,
     canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].join('|');
   return {r,p,bar,gl,seq,key,ratioX,ratioY};
 }
 function freeArea(s){
   const {r,p,bar}=s;let left=r.left+12,right=r.right-12,top=Math.max(r.top+12,bar.bottom+8),bottom=r.bottom-12;
   if(p.left>r.left+r.width*.48&&p.width<r.width*.48)right=Math.min(right,p.left-10);
   else if(p.bottom<r.top+r.height*.65)top=Math.max(top,p.bottom+9);
   else bottom=Math.min(bottom,p.top-9);
   return right-left>=145&&bottom-top>=100?{left,right,top,bottom,width:right-left,height:bottom-top}:null;
 }
 function closeCamera(s){
   if(hold)return s.key===hold.surfaceKey?hold.camera:null;
   const a=freeArea(s);if(!a)return null;
   // Use the positive side of the original side-ink plane and pointer.
   // Render the actual apparatus in place; its metre datum is never rescaled.
   const target=carrier.localToWorld(V(frame.x,.080,.215)),
     cam=carrier.localToWorld(V(frame.x,.46,1.14)),up=V(0,1,0).applyQuaternion(carrier.getWorldQuaternion(new T.Quaternion()));
   eye.position.copy(cam);eye.up.copy(up);eye.lookAt(target);eye.updateMatrixWorld(true);
   // Expand only for the real donor arrow geometry, never rescale its SI lengths.
   // The normal close ruler framing remains the minimum.
   let width=.62,height=.30,loX=-.31,hiX=.31,loY=-.15,hiY=.15,midX=0,midY=0;
   const envelope=o=>{
     if(!o.isMesh||!o.geometry)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;
     for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
       const p=o.localToWorld(V(x,y,z)).applyMatrix4(eye.matrixWorldInverse);
       width=Math.max(width,2*(Math.abs(p.x)+.012));height=Math.max(height,2*(Math.abs(p.y)+.012));
       loX=Math.min(loX,p.x-.012);hiX=Math.max(hiX,p.x+.012);
       loY=Math.min(loY,p.y-.012);hiY=Math.max(hiY,p.y+.012);
     }
   };
   if(mount.vectorsOn){model.vectors.updateWorldMatrix(true,true);model.vectors.traverseVisible(envelope);}
   let metres=Math.max(width/a.width,height/a.height);
   // The symmetric arrow envelope can consume the last fraction of a
   // short display's real 0.1 m tick spacing. Keep the original minimum
   // ruler rectangle and every actual visible cart and arrow mesh inside
   // the free area. Only when the unchanged 20 px gate would fail, use a
   // shifted joint envelope if it really fits at readable scale.
   const p0=carrier.localToWorld(V(frame.x,0,0)).applyMatrix4(eye.matrixWorldInverse),
     p1=carrier.localToWorld(V(frame.x+.1,0,0)).applyMatrix4(eye.matrixWorldInverse),
     stepX=p1.x-p0.x,stepY=p1.y-p0.y,
     readLimit=Math.min(Math.hypot(stepX,stepY),Math.hypot(stepX*s.ratioX,stepY*s.ratioY))/20;
   if(mount.vectorsOn&&Number.isFinite(readLimit)&&readLimit>0&&metres>readLimit){
     model.cart.updateWorldMatrix(true,true);model.cart.traverseVisible(envelope);
     const fit=Math.max((hiX-loX)/a.width,(hiY-loY)/a.height),goal=readLimit*.985;
     if(Number.isFinite(fit)&&fit<=goal){
       metres=goal;midX=(loX+hiX)*.5;midY=(loY+hiY)*.5;
     }
   }
   const dx=(a.left+a.right-s.r.left-s.r.right)/2,dy=(a.top+a.bottom-s.r.top-s.r.bottom)/2;
   eye.left=(-s.r.width/2-dx)*metres+midX;eye.right=(s.r.width/2-dx)*metres+midX;
   eye.top=(s.r.height/2+dy)*metres+midY;eye.bottom=(-s.r.height/2+dy)*metres+midY;eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return eye;
 }
 function layoutVectorCaptions(cam,s){
   const a=freeArea(s),r=s.r;if(!a||!cam.isOrthographicCamera)return false;
   // Only the native model's caption placement uses the corresponding free-area
   // sub-frustum; the one true submitted rendering still uses cam, unchanged.
   captionView.copy(cam);const dx=(cam.right-cam.left)/r.width,dy=(cam.top-cam.bottom)/r.height;
   captionView.left=cam.left+(a.left-r.left)*dx;captionView.right=cam.left+(a.right-r.left)*dx;
   captionView.top=cam.top-(a.top-r.top)*dy;captionView.bottom=cam.top-(a.bottom-r.top)*dy;
   captionView.updateProjectionMatrix();captionView.updateMatrixWorld(true);model.layoutCaptions(captionView,a.width,a.height);
   // Native caption artwork stays on the original Sprite. Its billboard can
   // otherwise overlap the real side ruler when the hall close view is short.
   // Use actual projected physical objects as keep-outs, not a second HUD.
   const project=v=>{const p=v.clone().project(cam);return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,z:p.z};};
   const rectFor=(o,mesh=false)=>{let box;if(mesh){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box=o.geometry.boundingBox;}else box=new T.Box3().setFromObject(o);
     if(box.isEmpty())return null;const pts=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])pts.push(project(mesh?o.localToWorld(V(x,y,z)):V(x,y,z)));
     return {left:Math.min(...pts.map(p=>p.x)),right:Math.max(...pts.map(p=>p.x)),top:Math.min(...pts.map(p=>p.y)),bottom:Math.max(...pts.map(p=>p.y))};};
   const blocked=[rectFor(front,true),rectFor(tip,true),rectFor(model.cart)].filter(Boolean);
   model.vectors.traverseVisible(o=>{if(o.isMesh&&o.geometry){const b=rectFor(o,true);if(b)blocked.push(b);}});
   const inside=b=>b.left>=a.left+1&&b.right<=a.right-1&&b.top>=a.top+1&&b.bottom<=a.bottom-1;
   const intersects=(b,c)=>b.left<c.right+2&&b.right>c.left-2&&b.top<c.bottom+2&&b.bottom>c.top-2;
   for(const name of ['force','velocity']){const arrow=model.vectors.getObjectByName(name+'-arrow'),tag=arrow?.getObjectByName(name+'-vector-label');if(!tag||!arrow.visible)continue;
     const parentScale=arrow.getWorldScale(V()),old=project(tag.getWorldPosition(V()));
     // The same original caption texture needs readable actual ink in a projected hall lesson.
     const h=Math.min(40,Math.max(24,a.width*.095),Math.max(24,a.height*.12)),w=Math.min(a.width*.43,h*(705/193));
     if(!(w>0&&h>0&&parentScale.x>0&&parentScale.y>0)){tag.visible=false;continue;}
     const boxAt=(x,y)=>({left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2});
     const safe=b=>inside(b)&&!blocked.some(c=>intersects(b,c));const oldBox=boxAt(old.x,old.y);
     if(tag.visible&&safe(oldBox)){tag.scale.set(w*dx/parentScale.x,h*dy/parentScale.y,1);blocked.push(oldBox);continue;}
     const head=arrow.children.find(o=>o.isMesh&&o.geometry?.type==='ConeGeometry');if(!head){tag.visible=false;continue;}
     const anchor=project(head.localToWorld(V(0,.5,0))),minX=a.left+w/2+2,maxX=a.right-w/2-2,minY=a.top+h/2+2,maxY=a.bottom-h/2-2;
     if(minX>maxX||minY>maxY){tag.visible=false;continue;}
     const limit=(v,l,u)=>Math.min(u,Math.max(l,v)),xs=[anchor.x,minX,maxX],ys=[anchor.y,minY,maxY];
     for(const b of blocked){xs.push(b.left-w/2-4,b.right+w/2+4);ys.push(b.top-h/2-4,b.bottom+h/2+4);}
     let best=null;for(const x0 of xs)for(const y0 of ys){const x=limit(x0,minX,maxX),y=limit(y0,minY,maxY),b=boxAt(x,y);if(!safe(b))continue;
       const cost=(x-anchor.x)**2+(y-anchor.y)**2;if(!best||cost<best.cost)best={x,y,b,cost};}
     if(!best){tag.visible=false;continue;}
     tag.position.copy(arrow.worldToLocal(V(2*(best.x-r.left)/r.width-1,1-2*(best.y-r.top)/r.height,anchor.z).unproject(cam)));
     tag.scale.set(w*dx/parentScale.x,h*dy/parentScale.y,1);tag.visible=true;blocked.push(best.b);
   }
   return true;
 }
 function covers(p,x,y){return x>=p.left&&x<=p.right&&y>=p.top&&y<=p.bottom;}
 function screen(v,cam,s){
   const p=v.clone().project(cam),x=s.r.left+(p.x+1)*s.r.width/2,y=s.r.top+(1-p.y)*s.r.height/2;
   if(![p.x,p.y,p.z,x,y].every(Number.isFinite)||Math.abs(p.z)>=.999||x<s.r.left+4||x>s.r.right-4||y<s.r.top+4||y>s.r.bottom-4||
      covers(s.p,x,y)||covers(s.bar,x,y))return null;
   if(typeof d.elementFromPoint==='function'){
     const o=d.elementFromPoint(x,y);if(o!==root&&o!==canvas)return null;
   }
   return {p,x,y};
 }
 function solid(h){
   const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
   return shown(h.object)&&m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false&&(m.opacity??1)>.999;
 }
 function rayVisible(o,v,cam,s){
   if(!shown(o)||!within(o,model.root))return null;
   const at=screen(v,cam,s);if(!at)return null;
   ray.setFromCamera({x:at.p.x,y:at.p.y},cam);const length=v.clone().sub(ray.ray.origin).dot(ray.ray.direction);
   ray.near=cam.near;ray.far=Math.min(cam.far,length+.0003);
   const own=ray.intersectObject(o,false).find(h=>Math.abs(h.distance-length)<.00035);
   if(!own||ray.intersectObject(hall,true).some(h=>solid(h)&&h.object!==o&&h.distance<length-.00025))return null;
   return {x:at.x,y:at.y};
 }
 function visibleTri(o,cam,s){
   const a=o.geometry?.attributes?.position,idx=o.geometry?.index,count=idx?.count??a?.count??0;
   for(let i=0;i<count/3;i+=Math.max(1,Math.floor(count/3/24))){
     const q=V();for(let j=0;j<3;j++)q.add(V().fromBufferAttribute(a,idx?idx.getX(3*i+j):3*i+j));
     q.multiplyScalar(1/3);const at=rayVisible(o,o.localToWorld(q),cam,s);if(at)return at;
   }return null;
 }
 function visibility(cam,s){
   if(![front,tip,massFace].every(shown))return null;
   scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
   const tick0=Math.round(frame.x*10)/10,sign=tick0>=3.9?-1:1,
     x1=tick0+sign*.1,x2=tick0+sign*.2,h=front.geometry.parameters.height;
   const at=x=>rayVisible(front,front.localToWorld(V((x-front.position.x)/front.scale.x,h*.43,0)),cam,s);
   const a=at(x1),b=at(x2),pin=visibleTri(tip,cam,s),mass=visibleTri(massFace,cam,s),px=a&&b?Math.hypot(b.x-a.x,b.y-a.y):0,
     bufferPx=a&&b?Math.hypot((b.x-a.x)*s.ratioX,(b.y-a.y)*s.ratioY):0;
   const datum=front.localToWorld(V((frame.x-front.position.x)/front.scale.x,h*.43,0)),point=tip.localToWorld(V(...nose));
   const dp=screen(datum,cam,s),pp=screen(point,cam,s),alignmentPx=dp&&pp?Math.abs(dp.x-pp.x):null,
     geometryAligned=Math.abs(carrier.worldToLocal(point.clone()).x-frame.x)<1e-6&&Math.abs(carrier.worldToLocal(datum.clone()).x-frame.x)<1e-6;
   // A genuine displayed cart body and pointer authorize closer
   // viewing; the overview may be too steep to see the side ink.
   // Only near with actual adjacent 0.1m marks, tip and
   // mass receives full observed/readable status; solver numbers are not
   // measurements. No screen overlay ruler and no copied texture.
   return freeze({overview:!!(pin&&mass),readable:!!(pin&&mass&&a&&b&&px>=20&&bufferPx>=20&&geometryAligned&&alignmentPx!==null&&alignmentPx<.8),tickPx:px,bufferTickPx:bufferPx,alignmentPx,geometryAligned,
     marks:freeze([x1,x2]),pointer:!!pin,mass:!!mass});
 }
 for(const o of watched){
   const saved=o.onAfterRender;
   const hook=function(draw,origin,cam,...rest){
     saved?.call(this,draw,origin,cam,...rest);
     if(prepared&&draw===renderer&&origin===scene&&cam===prepared.cam&&shown(o)&&within(o,model.root))prepared.seen.add(o);
   };hooks.push({o,saved,hook});o.onAfterRender=hook;
 }
 function modelStamp(){
   model.root.updateWorldMatrix(true,true);return [model.root,model.cart,...watched].flatMap(o=>[o,o.geometry,o.material,o.material?.map,o.material?.map?.version,...o.matrixWorld.elements]);
 }
 // Reject an attempted new pose as a whole. A late/no-draw/hidden
 // callback never becomes classroom time or a new displayed readout.
 function releaseHold(h){try{if(root.hasPointerCapture?.(h.id))root.releasePointerCapture(h.id);}catch(_){}root.classList.remove('acceleration-cart-held');}
 function cancelHold(){
   if(!hold)return false;const h=hold;hold=null;releaseHold(h);accepted=h.before;raw=h.raw;syncSetting();note='';
   if(mount.frame!==accepted){mount.apply(accepted);}frame=mount.frame;prepared=receipt=null;lastTime=null;late=false;return true;
 }
 function rollback(){
   cancelHold();
   if(frame!==accepted||mount.frame!==accepted){if(mount.apply(accepted))frame=accepted;else frame=mount.frame;}
   prepared=receipt=null;lastTime=null;late=false;
   if(command){if(command.plan)ab?.cancelPending(command.plan);command=null;syncSetting();note='未显示新画面，保留上一状态';}
   if(abIntent)note='对照未改变，重新近看后再试';abIntent=null;
 }
 function invalid(){rollback();setDisplay(null);}
 function authority(){
   const r=valid();return !journalOpen&&!abOpen&&!hold&&near&&base()&&r?.frame===accepted&&(near?r.visible.readable:r.visible.overview)&&visibility(r.cam,r.s)?.[near?'readable':'overview']?r:null;
 }
 function start(){
   const r=authority();
   if(running||command||hold||dirty||abIntent||replaying()||end(accepted)||!r)return false;
   if(ab&&!ab.begin(r,raw).ok)return false;
   running=true;lastTime=null;late=false;note='';setDisplay(valid());return true;
 }
 function pause(){
   if(!running)return false;
   if(ab){const r=valid();if(!r||!ab.pause(r).ok)ab.suspend();}
   rollback();running=false;note='';setDisplay(null);return true;
 }
 function resetCart(){
   if(running||command||hold||abIntent||replaying()||!authority())return false;
   const next=core.solve(accepted.params,0);if(!next.ok)return false;
   command={next,kind:'reset'};note='';setDisplay(valid());return true;
 }
 function changeSetting(){
   if(running||command||hold||abIntent||replaying()||!dirty||!authority()||!Object.hasOwn(paramMeta,field.value))return false;
   const key=field.value,settings={...raw,[key]:input.value},next=core.solve(settings,0);
   if(!next.ok){note=next.message??'请检查参数';input.setAttribute('aria-invalid','true');setDisplay(valid());return false;}
   if(core.sameSettings(accepted.params,next.params)){syncSetting();note='参数未变';setDisplay(valid());return true;}
   command={next,kind:'setting',settings};note='';setDisplay(valid());return true;
 }
 function candidate(now){
   const nextClock={time:lastTime,late,running};
   if(hold)return {q:hold.requested,nextClock,drag:hold};
   if(command)return {q:command.next,nextClock,kind:command.kind};
   if(!running||!Number.isFinite(now))return {q:accepted,nextClock};
   if(lastTime===null){nextClock.time=now;return {q:accepted,nextClock};}
   if(now<=lastTime)return {q:accepted,nextClock};
   const dt=now-lastTime;nextClock.time=now;
   // Same bounded visible steps as the stock classroom player. One long
   // interruption costs no time; sustained slow paints stay bounded.
   if(dt>=250&&!late){nextClock.late=true;return {q:accepted,nextClock};}
   nextClock.late=dt>=250;
   const q=core.solve(accepted.params,Math.min(accepted.params.duration,accepted.time+Math.min(dt,80)/1000));
   if(!q.ok)return null;
   nextClock.running=!end(q);return {q,nextClock};
 }
 function atPixel(v,cam,s){
   const p=v.clone().project(cam);return {x:s.r.left+(p.x+1)*s.r.width/2,y:s.r.top+(1-p.y)*s.r.height/2};
 }
 function realCartHit(e,r){
   const s=r?.s,x=e.clientX,y=e.clientY;
   if(!s||![x,y].every(Number.isFinite)||x<s.r.left+4||x>s.r.right-4||y<s.r.top+4||y>s.r.bottom-4||covers(s.p,x,y)||covers(s.bar,x,y))return false;
   if(typeof d.elementFromPoint==='function'){const at=d.elementFromPoint(x,y);if(at!==root&&at!==canvas)return false;}
   scene.updateMatrixWorld(true);r.cam.updateMatrixWorld(true);
   ray.setFromCamera({x:2*(x-s.r.left)/s.r.width-1,y:1-2*(y-s.r.top)/s.r.height},r.cam);ray.near=r.cam.near;ray.far=r.cam.far;
   const hit=ray.intersectObject(hall,true).find(solid)?.object;
   return !!hit&&within(hit,model.cart);
 }
 function down(e){
   if(hold){cancelHold();setDisplay(null);return true;}
   if(!near||running||command||dirty||journalOpen||abOpen||abIntent||replaying()||accepted.time!==0||accepted.status!=='ready'||e.isPrimary!==true||e.button!==0||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey||!['mouse','touch','pen'].includes(e.pointerType)||!Number.isFinite(e.timeStamp))return false;
   const r=authority();if(!r||!currentNose(r)||!realCartHit(e,r))return false;
   const s=r.s,center=carrier.localToWorld(V(accepted.x,0,0)),other=carrier.localToWorld(V(accepted.x+1,0,0)),a=atPixel(center,r.cam,s),b=atPixel(other,r.cam,s),
     dx=b.x-a.x,dy=b.y-a.y,mag=Math.hypot(dx,dy),area=freeArea(s);
   if(!area||mag<200||Math.abs(dy)>mag*.02)return false;
   const bounds=new T.Box3().setFromObject(model.cart,true),pix=[];
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])pix.push(atPixel(V(x,y,z),r.cam,s));
   const lower=(area.left+10-Math.min(...pix.map(p=>p.x)))/dx,upper=(area.right-10-Math.max(...pix.map(p=>p.x)))/dx;
   const lo=accepted.x+Math.min(0,Math.min(lower,upper)),hi=accepted.x+Math.max(0,Math.max(lower,upper));
   if(![lo,hi].every(Number.isFinite))return false;
   try{root.setPointerCapture(e.pointerId);}catch(_){return false;}
   if(root.hasPointerCapture?.(e.pointerId)!==true)return false;
   const camera=r.cam.clone();camera.updateMatrixWorld(true);
   hold={id:e.pointerId,type:e.pointerType,at:e.timeStamp,lastAt:e.timeStamp,x:e.clientX,y:e.clientY,dx,dy,lo:Math.max(core.limits.x0[0],lo),hi:Math.min(core.limits.x0[1],hi),
     before:accepted,raw:{...raw},requested:accepted,camera,surfaceKey:s.key,gl:s.gl,moved:false,ending:false,latest:accepted};
   root.classList.add('acceleration-cart-held');returnFocus();note='';setDisplay(r);return true;
 }
 function heldScope(h){
   const s=surface(),r=valid();
   return s&&r&&r.frame===accepted&&r.visible?.readable&&s.key===h.surfaceKey&&s.gl===h.gl&&accepted===h.latest&&
     !running&&!command&&h.before.params&&equal(pose(r.cam),pose(h.camera))&&root.hasPointerCapture?.(h.id)===true?r:null;
 }
 function editHold(e,final=false){
   const h=hold;if(!h)return false;
   if(h.ending)return true;
   if(e.pointerId!==h.id){cancelHold();setDisplay(null);return true;}
   const r=heldScope(h);
   if(!Number.isFinite(e.timeStamp)||e.timeStamp<h.lastAt||e.pointerType!==h.type||e.isPrimary!==true||(final?e.button!==0||e.buttons!==0:e.buttons!==1)||!r){
     cancelHold();setDisplay(null);return true;
   }
   if(!visibility(r.cam,r.s)?.readable||!currentNose(r)){cancelHold();setDisplay(null);return true;}
   h.lastAt=e.timeStamp;const s=r.s,x=e.clientX,y=e.clientY,u=x-h.x,v=y-h.y;
   if(![x,y].every(Number.isFinite)||x<s.r.left||x>s.r.right||y<s.r.top||y>s.r.bottom||covers(s.p,x,y)||covers(s.bar,x,y)){cancelHold();setDisplay(null);return true;}
   if(typeof d.elementFromPoint==='function'){const at=d.elementFromPoint(x,y);if(at!==root&&at!==canvas){cancelHold();setDisplay(null);return true;}}
   const along=u*h.dx+v*h.dy,across=v*h.dx-u*h.dy;
   if(!h.moved&&Math.hypot(u,v)<(h.type==='touch'?5:3)){if(final){cancelHold();setDisplay(null);}return true;}
   if(!h.moved&&Math.abs(across)>Math.abs(along)){cancelHold();setDisplay(null);return true;}
   const delta=along/(h.dx*h.dx+h.dy*h.dy),same=Math.abs(delta)<=1e-9;
   // Quantization belongs to the stock 0.01m classroom setup. Clamp to
   // the actual visible frozen rail window as well as the source limits.
   const low=Math.ceil((h.lo-1e-9)*100)/100,high=Math.floor((h.hi+1e-9)*100)/100;
   if(low>high&&!same){cancelHold();setDisplay(null);return true;}
   const next=same?h.before.params.x0:Math.max(low,Math.min(high,Math.round((h.before.params.x0+delta)*100)/100));
   const q=next===h.before.params.x0?h.before:core.solve({...h.raw,x0:String(next)},0);
   if(!q.ok){cancelHold();setDisplay(null);return true;}
   if(q===h.before||q.params.x0!==h.requested.params.x0)h.requested=q;
   h.moved=true;h.ending=final;
   // Actual rendering is the commit. The pointer capture is retained until
   // that same frame proves readable; lost/cancel before then restores start.
   setDisplay(valid());return true;
 }
 function pointerMove(e){return hold?editHold(e):false;}
 function pointerEnd(e,type){
   if(!hold)return false;
   if(type!=='pointerup'){
     if(e.pointerId===hold.id){
       // Native touch/mouse capture is implicitly released AFTER pointerup.
       // A legitimate up has already frozen the final point; its resulting
       // lost-capture event must not masquerade as an interrupted drag.
       if(type==='lostpointercapture'&&hold.ending&&!root.hasPointerCapture?.(hold.id))return true;
       if(Number.isFinite(e.timeStamp)&&e.timeStamp<hold.lastAt)return true;
       if(type==='lostpointercapture'&&root.hasPointerCapture?.(hold.id))return true;
       cancelHold();setDisplay(null);
     }return true;
   }
   return editHold(e,true);
 }
 function competing(e){if(hold&&e.pointerId!==hold.id){cancelHold();setDisplay(null);return true;}return false;}
 function valid(){
   const s=surface(),r=receipt;
   return s&&r&&r.frame===accepted&&r.near===near&&s.gl===r.s.gl&&s.seq===r.s.seq&&s.key===r.s.key&&equal(pose(r.cam),r.pose)&&equal(modelStamp(),r.modelStamp)&&
     watched.every(o=>shown(o)&&within(o,model.root)&&r.seen.has(o))?r:null;
 }
 function setDisplay(r){
   const ready=!!r?.visible?.overview&&(r.near?r.visible.readable:true);
   // Feedback is source-solver state, not a new physical measurement.
   for(const [k,unit] of [['x','m'],['v','m/s'],['a','m/s²']])put(values[k],ready?frame[k].toFixed(2)+' '+unit:'—');
   const q=accepted,replay=replaying(),can=near&&ready&&!command&&!hold&&!journalOpen&&!abOpen&&!abIntent&&!replay;
   actions.hidden=settings.hidden=!near;
   const time=q.time.toFixed(2)+' s',label=replay?'回看 '+ab.snapshot().replay.group:hold?'起点预览':q.status==='track-end'?'轨端 · 入端速度':q.status==='window-end'?'观察结束':running?'运动中':q.time===0?'可拖小车设起点':'暂停（时间冻结）';
   put(status,ready?((note||time+' · '+label)+' · 计算值'):'等待实际可见画面');
   zoom.disabled=!!command||!!hold||journalOpen||abOpen||!!abIntent||(!near&&!r?.visible?.overview);
   release.disabled=!can||running||dirty||end(q);put(release,q.time>0&&!end(q)?'继续':'释放小车');
   stop.disabled=!active||!running;
   reset.disabled=!can||running;
   field.disabled=input.disabled=!can||running;
   apply.disabled=!can||running||!dirty;
   remember.disabled=!can||running||dirty||!r?.noseReadable||rows.length>=maxRows||duplicate(q);
   put(remember,rows.length>=maxRows?'记录已满':'记模型值');
   back.hidden=near;back.disabled=near||image||running||!!command||!home||!canRoute()||!linkOK(station,home);
   journalToggle.hidden=!near;journalToggle.disabled=!journalOpen&&(!can||running||!rows.length);
   compare.hidden=!near||!ab;compare.disabled=!abOpen&&(!near||!ready||running||!!command||!!hold||dirty||journalOpen||!!abIntent);
   put(compare,replay?'回看 '+ab.snapshot().replay.group:'A/B 对照');put(journalToggle,journalOpen?'返回实验':'记录 '+rows.length);
   journal.hidden=!journalOpen;
   put(zoom,near?'返回漫游':'近看与实验');zoom.setAttribute('aria-pressed',String(near));
 }
 function setVisible(v){
   active=v===true;panel.hidden=!active;
   if(!active)suspend();else{invalid();updateNav();}
 }
 function setNear(v){
   if(command||hold||journalOpen||abOpen||abIntent)return false;
   if(v===true){
     const r=valid();if(!base()||near||image||!r?.visible?.overview||!visibility(r.cam,r.s)?.overview)return false;
   }else if(!near)return false;
   if(!v){if(!parkAB())return false;running=false;}
   near=v===true;if(!near&&mount.vectorsOn)mount.apply(accepted,null,false);root.classList.toggle('acceleration-hall-near',near);invalid();returnFocus();return true;
 }
 function prepare(walkCam,now){
   if(prepared)rollback();
   // A failed structural restore must never masquerade as a current
   // readable replay after reopening or a context interruption.
   if(replaying()&&!near&&!parkAB()){invalid();return null;}
   receipt=null;if(frame!==accepted||mount.frame!==accepted){rollback();if(frame!==accepted)return null;}
   const s=surface();if(!s){invalid();return null;}
   if(hold&&(s.key!==hold.surfaceKey||s.gl!==hold.gl||(!hold.ending&&!root.hasPointerCapture?.(hold.id)))){invalid();return null;}
   const move=candidate(now);if(!move){invalid();running=false;return null;}
   if(move.q!==accepted||mount.vectorsOn!==near){
     if(!mount.apply(move.q,running?accepted:null,near)){invalid();return null;}
     frame=move.q;
   }
   const cam=near?closeCamera(s):walkCam;if(!cam?.isCamera){invalid();return null;}
   cam.updateMatrixWorld(true);if(near&&mount.vectorsOn)layoutVectorCaptions(cam,s);
   // A single post-submit physical ray proof, not duplicate per-frame
   // preflight work. The draw's actual stock-object callbacks are armed
   // against this exact renderer, scene and camera.
   const token={cam,s,near,move,frame,pose:freeze(pose(cam)),modelStamp:freeze(modelStamp()),seen:new Set()};
   prepared=token;if(near)image=true;return token;
 }
 function present(token){
   const s=surface();
   if(!token||token!==prepared||!s||token.frame!==frame||token.move.drag!== (hold??undefined)||token.near!==near||s.gl!==token.s.gl||s.seq!==token.s.seq+1||s.key!==token.s.key||
      !(renderer.info?.render?.triangles>0)||!equal(pose(token.cam),token.pose)||!equal(modelStamp(),token.modelStamp)||!watched.every(o=>token.seen.has(o)&&shown(o)&&within(o,model.root))){invalid();return false;}
   // Re-check physical visibility at submission (the renderer callback
   // witnesses the same actual objects, not just a sequence counter).
   const vis=visibility(token.cam,s);if(!vis?.overview||near&&!vis.readable){invalid();return false;}
   const noseReadable=near&&!token.move.nextClock.running&&currentNose({visible:vis,cam:token.cam,s});
   if(hold&&(!noseReadable||token.move.q!==hold.requested||s.key!==hold.surfaceKey||s.gl!==hold.gl)){invalid();return false;}
   const acceptedBefore=accepted,rawBefore=raw;accepted=frame;
   const nc=token.move.nextClock;lastTime=nc.time;late=nc.late;running=nc.running;
   const committed=command,previous=acceptedBefore,previousRaw=rawBefore;
   if(command){if(command.settings)raw={...command.settings};command=null;syncSetting();note='';}
   if(hold){
     hold.latest=frame;
     if(hold.ending){
       const h=hold;hold=null;releaseHold(h);raw=frame===h.before?h.raw:{...h.raw,x0:String(frame.params.x0)};syncSetting();note='';
       if(ab&&frame!==h.before)abSetup='drag';
       prepared=receipt=null;setDisplay(null);return true; // fresh recentered frame required before another action.
     }
   }
   receipt=freeze({...token,s,visible:vis,noseReadable,measurement:false,preview:!!hold,frame});prepared=null;if(!near)image=false;
   if(ab&&near&&!hold){
     const r=receipt;
     if(committed?.plan){
       const result=committed.plan.kind==='return'?ab.commitReturn(committed.plan,r):ab.commitReplay(committed.plan,r);
       if(!result.ok){ab.cancelPending(committed.plan);accepted=previous;raw=previousRaw;syncSetting();invalid();return false;}
     }else{
       if(committed?.kind==='setting'||committed?.kind==='reset')abSetup=committed.kind==='reset'?'reset':'parameter';
       if(abSetup&&ab.setupCommitted(r,raw,{reason:abSetup}).ok)abSetup=null;
       if(ab.snapshot().phase==='running'){
         const result=ab.append(r);
         if(!result.ok){ab.suspend();running=false;note='对照记录暂停，保留有效帧';}
         else if(result.pause)running=false;
       }
       if(abIntent)applyABIntent(r);
     }
   }
   setDisplay(receipt);return true;
 }
 function ordinaryDraw(committed){if(committed&&!near){image=false;if(!base()&&receipt)invalid();}}
 function suspend(){parkAB();near=false;if(mount.vectorsOn)mount.apply(accepted,null,false);running=false;abOpen=false;abDrawer.hidden=true;compare.setAttribute('aria-expanded','false');journalOpen=false;journal.hidden=true;journalToggle.setAttribute('aria-expanded','false');root.classList.remove('acceleration-hall-near');invalid();syncSetting();}
 function park(){parked=true;suspend();updateNav();}function resume(){parked=false;updateNav();}
 function adjustLayout(){invalid();}
 function key(e,k){
   if(!near&&!image||e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return false;
   if(k==='escape'&&near){e.preventDefault();if(hold){cancelHold();setDisplay(null);}else if(abOpen)toggleAB(false);else if(journalOpen)toggleJournal(false);else setNear(false);return true;}
   if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
   if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','e','home',' ','shift'].includes(k)){e.preventDefault();return true;}
   return false;
 }
 function blocksCanvas(){return near||image;}
 function dispose(){
   if(dead)return false;dead=true;suspend();root.removeEventListener('blur',rootBlur);panel.remove();entry.remove();for(const {o,saved,hook} of hooks)if(o.onAfterRender===hook)o.onAfterRender=saved;
   return true;
 }
 function rootBlur(){if(hold){cancelHold();setDisplay(null);}}
 root.addEventListener('blur',rootBlur);
 invalid();updateNav();
 return freeze({station,connected,mounted,healthy:linkOK,canRoute,nearPeer,plan,onTransfer,activate,updateNav,suspend,park,resume,adjustLayout,prepare,present,ordinaryDraw,key,blocksCanvas,dispose,pointerDown:down,pointerMove,pointerEnd,competing,
   get near(){return near;},get image(){return image;},get home(){return home;},get receipt(){return valid();},get frame(){return accepted;},get running(){return running;},get holding(){return !!hold;},get rows(){return freeze(rows.slice());},get comparison(){return ab?.snapshot()??null;}});
}
return freeze({install});
});
