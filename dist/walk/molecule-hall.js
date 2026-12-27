(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMoleculeHall=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),step=Math.PI/12;
const dims=F({x:-3.92,z:1.65,width:1.72,depth:.82,yaw:Math.PI/2,seatX:-2.02,seatZ:2.12,top:.91,centerY:1.28,scale:.17,gap:.80,radius:1.92601});
const live=(o,scene)=>!!o&&scene?.getObjectById(o.id)===o&&(()=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;})();
const validRect=r=>r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;
const turns={left:[-step,0],right:[step,0],up:[0,-step],down:[0,step]},recordLimit=12;
function readingText(s,r,i){
 return (i?'B ':'A ')+r.formula+(r.hidden?' · 构型待判断':
    ' · '+(r.showAngle?r.angle+'° · ':'')+r.shape+' · 成'+r.count+'/孤'+r.pairs+
    (s.q.showDomains?' · '+r.total+'域 '+r.domain+' '+r.type:'')+
    (s.q.showDipole?' · '+r.polarity+(r.co2Local?' · 合偶极0':''):''));
}
function controls(parent,request,donor){
 const d=parent.ownerDocument,el=d.createElement('section'),read=d.createElement('div'),nav=d.createElement('div'),actions=d.createElement('div'),settings=d.createElement('div'),selects=d.createElement('div'),flags=d.createElement('div'),presets=d.createElement('div'),challenge=d.createElement('div'),answer=d.createElement('output'),choices=d.createElement('div'),history=d.createElement('div'),historyTitle=d.createElement('div'),historyList=d.createElement('ol'),clearNav=d.createElement('div'),buttons={},out=[],inputs=[];
 el.className='molecule-hall-controls';el.hidden=true;el.setAttribute('aria-label','分子构型双模型观察');read.className='molecule-hall-readings';nav.className='molecule-hall-nav';actions.className='molecule-hall-turn';settings.className='molecule-hall-settings';selects.className='molecule-hall-selects';flags.className='molecule-hall-flags';presets.className='molecule-hall-presets';challenge.className='molecule-hall-challenge';choices.className='molecule-hall-choices';history.className='molecule-hall-history';historyTitle.className='molecule-hall-history-title';historyList.className='molecule-hall-history-list';clearNav.className='molecule-hall-clear';
 const status=d.createElement('div');status.className='molecule-hall-status';status.textContent='分子空间示意 · 同一比例';
 for(const side of ['A','B']){const o=d.createElement('output');o.setAttribute('data-mol-side',side);o.textContent='—';out.push(o);read.append(o);}
 function button(root,k,text,label=text,value){const b=d.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.setAttribute('data-mol-action',k);b.disabled=true;b.addEventListener('click',()=>request(k,value));root.append(b);buttons[k]=b;return b;}
 button(nav,'near','近看双模型');button(nav,'return','返回化学馆');button(nav,'settings','构型和图示');button(nav,'record','记一次','记录本次同屏模型观察');button(nav,'history','记录','本次参观的模型示意记录');button(nav,'axis-probe','测角','选择同一模型的两个实际方向；A/B可分别重选示意角');
 button(actions,'left','←','两模型同步向左转');button(actions,'right','→','两模型同步向右转');button(actions,'up','↑','两模型同步向上转');button(actions,'down','↓','两模型同步向下转');button(actions,'face','正视','两模型同步恢复正视');
 for(let i=0;i<2;i++){const l=d.createElement('label'),n=d.createElement('select');l.textContent=i?'B':'A';n.setAttribute('aria-label',(i?'B':'A')+'侧分子');n.setAttribute('data-mol-specimen',String(i));
  for(const k of donor.KEYS){const o=d.createElement('option');o.value=k;o.textContent=donor.DATA[k].formula;n.append(o);}n.addEventListener('change',()=>request('select',[i,n.value]));l.append(n);selects.append(l);inputs.push(n);}
 const fields=[['showPairs','孤对'],['showAngle','键角'],['showDomains','电子域'],['showDipole','键偶极'],['filled','填充']];
 for(const [k,label]of fields)button(flags,k,label);
 button(presets,'preset-water','水 / CO₂');button(presets,'preset-tetra','氨 / CH₄');button(presets,'reset','还原');button(presets,'quiz','挑战');
 for(const k of [2,3,4])button(choices,'choice-'+k,k+' 个','选择 '+k+' 个电子域',k);
 button(choices,'exit-quiz','退出挑战');answer.setAttribute('aria-live','polite');
 challenge.append(answer,choices);settings.append(selects,flags,presets);
 button(clearNav,'clear-arm','清空全部记录');button(clearNav,'clear-confirm','确认清空');button(clearNav,'clear-cancel','取消');
 history.append(historyTitle,historyList,clearNav);el.append(status,read,nav,actions,settings,challenge,history);parent.append(el);
 const empty=F([]);let ready=false,near=false,config=false,hist=false,armed=false,state=null,held=false,ledger=F({rows:empty,limit:recordLimit,duplicate:false,notice:''}),priorRows=null,probeMode=false,probeText='';
 function updateLedger(data){if(!data)return;ledger=data;held=!!data.held;
  if(priorRows!==data.rows){priorRows=data.rows;historyList.replaceChildren();for(const row of data.rows){const li=d.createElement('li'),title=d.createElement('strong');title.textContent='第 '+row.sequence+' 组 · 模型计算示意';li.append(title);
   for(const text of row.text){const p=d.createElement('div');p.textContent=text;li.append(p);}historyList.append(li);}}
  locks();
 }
 function locks(){const q=state?.q,quiz=!!q?.quiz;
  buttons.near.hidden=near;buttons.near.disabled=near||!ready;buttons.return.hidden=!near;buttons.return.disabled=!near;buttons.settings.disabled=el.hidden;buttons.settings.setAttribute('aria-expanded',String(config));buttons.history.disabled=el.hidden;buttons.history.setAttribute('aria-expanded',String(hist));nav.setAttribute('data-near',String(near));
  buttons.record.hidden=!near;buttons.record.textContent=ledger.rows.length>=ledger.limit?'已满':ledger.duplicate?'已记':'记一次';
  buttons['axis-probe'].hidden=!near||config||hist||quiz;buttons['axis-probe'].disabled=!ready||!near||config||hist||quiz||held;buttons['axis-probe'].setAttribute('aria-pressed',String(probeMode));buttons['axis-probe'].textContent=probeMode?'退出测角':'测角';
  buttons.record.disabled=probeMode||!ready||!near||config||hist||quiz||held||ledger.duplicate||ledger.rows.length>=ledger.limit;
  const fallback=near?'分子示意 · 拖动同步旋转':'分子空间示意 · 同一比例';
  status.setAttribute('data-probe',String(probeMode));status.textContent=probeMode?(ready?probeText||'点两个端原子或孤对':'等待实际模型画面'):ledger.notice||(ledger.rows.length>=ledger.limit?'已满 '+ledger.limit+' 组 · 清空全部后再记':ledger.duplicate?'此组科学条件已记 · 转动不重复':fallback);
  actions.hidden=!near||config||hist;for(const k of ['left','right','up','down','face'])buttons[k].disabled=!ready||!near||config||hist;
  settings.hidden=!config;challenge.hidden=!quiz||config||hist;read.hidden=config||quiz||hist;status.hidden=config||quiz||hist;
  history.hidden=!hist;historyTitle.textContent='本次参观 · 模型示意观察 '+ledger.rows.length+'/'+ledger.limit+' 组'+(ledger.rows.length>=ledger.limit?'（已满）':'');
  buttons['clear-arm'].hidden=armed;buttons['clear-arm'].disabled=!hist||armed||!ledger.rows.length;
  buttons['clear-confirm'].hidden=!armed;buttons['clear-confirm'].disabled=!hist||!armed||!ledger.rows.length;buttons['clear-confirm'].textContent='确认清空 '+ledger.rows.length+' 组';
  buttons['clear-cancel'].hidden=!armed;buttons['clear-cancel'].disabled=!hist||!armed;
  for(let i=0;i<2;i++){inputs[i].disabled=!ready||!config;if(q)inputs[i].value=q.keys[i];}
  for(const [k]of fields){buttons[k].disabled=!ready||!config;buttons[k].setAttribute('aria-pressed',String(!!q?.[k]));}
  for(const k of ['preset-water','preset-tetra','reset','quiz'])buttons[k].disabled=!ready||!config;
  if(q){buttons.quiz.disabled=buttons.quiz.disabled||!q.quiz&&q.keys[0]===q.keys[1];buttons.quiz.textContent=q.quiz?'退出挑战':'挑战';buttons.showDipole.textContent=q.keys.some(k=>k==='NH3'||k==='CH4')?'球棍偶极':'键偶极';}
  for(const v of [2,3,4])buttons['choice-'+v].disabled=!ready||!quiz||config||hist||q?.choice!==null;buttons['exit-quiz'].disabled=!ready||!quiz||config||hist;
 }
 function invalidate(){ready=false;out.forEach(o=>o.textContent='—');answer.textContent='';locks();}
 function setNear(v){near=!!v;config=false;hist=false;armed=false;invalidate();}
 function toggleSettings(){config=!config;hist=false;armed=false;invalidate();return config;}
 function toggleHistory(){hist=!hist;config=false;armed=false;invalidate();return hist;}
 function armClear(){if(!hist||!ledger.rows.length)return false;armed=true;locks();return true;}
 function cancelClear(){armed=false;locks();return true;}
 function takeClear(){if(!hist||!armed||!ledger.rows.length)return false;armed=false;locks();return true;}
 function setHeld(v){held=!!v;locks();}
 function setProbe(on,text){probeMode=!!on;probeText=text||'';locks();}
 function recordText(){if(probeMode||!ready||!near||config||hist||state?.q.quiz||held||el.hidden||read.hidden)return null;return out.map(o=>o.textContent);}
 function hideSettings(){if(config){config=false;invalidate();}}
 function update(s,data){if(!s?.q)return;state=s;ready=true;
  s.readings.forEach((r,i)=>{out[i].textContent=readingText(s,r,i);});
  if(s.q.quiz){const r=s.readings[1];answer.textContent=s.q.choice===null?'B 侧中心原子有几个电子域？':(s.q.choice===r.total?'答对了。':'看 B 模型：')+r.count+' 个成键方向 + '+r.pairs+' 对孤电子 = '+r.total;}else answer.textContent='';
  if(data)updateLedger(data);else locks();}
 function setVisible(v){el.hidden=!v;if(!v){near=false;config=false;hist=false;armed=false;invalidate();}else locks();}
 invalidate();return F({element:el,update,updateLedger,setNear,setVisible,invalidate,toggleSettings,hideSettings,toggleHistory,historyOpen:()=>hist,configOpen:()=>config,nearActive:()=>near,setProbe,armClear,cancelClear,takeClear,setHeld,recordText});
}
function install({T,scene,wet,filter,titration,galvanic,donor,orbit,document,onRequest}={}){
 if(!T?.Group||!scene?.isScene||!wet?.isObject3D||!galvanic?.station||!galvanic?.extendExhibit||!donor?.buildApparatus||!orbit?.turn||!document?.createElement||typeof onRequest!=='function')return null;
 const table=new T.Group(),anchor=new T.Object3D(),model=new T.Group();table.name='Molecule comparison | abstract instructional display';table.position.set(dims.x,0,dims.z);table.rotation.y=dims.yaw;wet.add(table);anchor.position.set(0,dims.centerY,0);table.add(anchor,model);model.name='Molecule comparison original two models';
 const owned=[],materials=[],textures=[],apps=[],pair=[],badges=[];let installed=false;
 const mat=(color,roughness=.63,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m;};
 const wood=mat(0xc6a988,.66),structure=mat(0x60736d,.52,.15),trim=mat(0xede7d6,.48),glass=mat(0xb2d7cd,.3,.07);
 function shape(geometry,material,x,y,z,name,parent=table){const o=new T.Mesh(geometry,material);o.name=name;o.position.set(x,y,z);parent.add(o);owned.push(geometry);o.castShadow=true;o.receiveShadow=true;return o;}
 function box(w,h,d,m,x,y,z,name){return shape(new T.BoxGeometry(w,h,d),m,x,y,z,name);}
 function textPlane(text,width,height,color,bg,owner,x,y,z,name){
  const c=document.createElement('canvas'),badge=text.startsWith('••');c.width=badge?176:160;c.height=80;const ctx=c.getContext('2d');if(!ctx)return null;ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=color;
  if(badge){
   // The original •• ①/② is a geometric symbol, not a font dependency.
   // Some native/default fonts omit circled numerals completely.
   const numeral=text.endsWith('①')?'1':text.endsWith('②')?'2':null;
   for(const x of numeral?[40,75]:[65,111]){ctx.beginPath();ctx.arc(x,40,10,0,Math.PI*2);ctx.fill();}
   if(numeral){ctx.strokeStyle=color;ctx.lineWidth=5.5;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();ctx.arc(131,40,25,0,Math.PI*2);ctx.stroke();ctx.beginPath();
    if(numeral==='1'){ctx.moveTo(123,30);ctx.lineTo(131,23);ctx.lineTo(131,56);ctx.moveTo(122,56);ctx.lineTo(141,56);}
    else{ctx.moveTo(119,30);ctx.quadraticCurveTo(124,20,135,24);ctx.quadraticCurveTo(145,27,141,36);ctx.lineTo(119,56);ctx.lineTo(144,56);}
    ctx.stroke();}
  }else{ctx.font='700 72px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,c.width/2,40,c.width-12);}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false,toneMapped:false,side:T.DoubleSide});materials.push(m);
  const o=shape(new T.PlaneGeometry(1,1),m,x,y,z,name,owner);o.scale.set(width,height,1);o.castShadow=false;o.receiveShadow=false;o.renderOrder=8;o.userData.annotation=true;return o;
 }
 const probePairs=[null,null],probeInks=[null,null],probeRefs=[null,null];
 function probeMeshes(side){
  if(probeRefs[side])return probeRefs[side].map(m=>m.o);
  const meshes=[];probeInks[side]?.traverse(o=>{if(o.isMesh)meshes.push(o);});return meshes;
 }
 let lease=null,dead=false,held=null,probe=false,probeQ=null,probeFirst=null,probeFrame=null,probeArm=null,probeNote='';
 function clearProbeArm(){
  if(!probeArm)return;
  for(const e of probeArm.entries)if(e.o.onAfterRender===e.hook)e.o.onAfterRender=e.before;
  probeArm=null;
 }
 function clearProbeInk(side){
  for(const {o,material,color} of probeRefs[side]||[]){
   material.color.copy(color);delete o.userData.modelAngleProbe;
  }
  probeRefs[side]=null;
  const ink=probeInks[side];if(!ink)return;ink.removeFromParent();ink.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});probeInks[side]=null;
 }
 function resetProbe(){clearProbeArm();for(let i=0;i<2;i++){clearProbeInk(i);probePairs[i]=null;}probe=false;probeQ=null;probeFirst=null;probeFrame=null;probeNote='';r?.controls?.setProbe(false,'');}
 function probeAllowed(){return r.controls?.nearActive()&&!r.controls.configOpen()&&!r.controls.historyOpen()&&!state.q.quiz&&probeQ===state.q;}
 function revoke(){lease=null;probeFrame=null;clearProbeArm();if(probe&&!probeAllowed())resetProbe();r?.controls?.invalidate();}
 function dispose(){if(dead)return;cancelPointer();if(probe)resetProbe();dead=true;apps.forEach(a=>a.dispose());table.removeFromParent();owned.forEach(o=>o.dispose());materials.forEach(o=>o.dispose());textures.forEach(o=>o.dispose());}
 const deck=box(dims.width,.075,dims.depth,wood,0,dims.top-.075/2,0,'Molecule display grounded worktop');
 for(const x of [-dims.width*.43,dims.width*.43])for(const z of [-dims.depth*.42,dims.depth*.42])box(.064,dims.top-.075,.064,structure,x,(dims.top-.075)/2,z,'Molecule display foot against real floor');
 // These virtual models are instructional schemata, not literal molecules
 // held by a fabricated support rod. All geometries may rotate above
 // identical raised color fields on a floor-seated display plinth.
 for(let i=0;i<2;i++){
  const x=(i?1:-1)*dims.gap/2,holder=new T.Group();holder.position.set(x,dims.centerY,0);holder.scale.setScalar(dims.scale);model.add(holder);pair.push(holder);
  const disc=shape(new T.CylinderGeometry(.345,.345,.018,64),i?trim:glass,x,dims.top+.009,0,'Scale-identical virtual model display platform '+(i?'B':'A'));disc.castShadow=false;
  const tag=textPlane(i?'B':'A',.14,.07,'#263c35','#ede7d6',table,x,dims.top+.030,.315,'Schematic model plate '+(i?'B':'A'));if(!tag){dispose();return null;}tag.rotation.x=-.55;
  try{const a=donor.buildApparatus(T,holder,{side:i,document,Orbit:orbit});if(!a)throw Error('donor unavailable');apps.push(a);}catch(_){dispose();return null;}
 }
 let state=F({q:donor.defaults,orientation:F(orbit.DEFAULT),readings:F([donor.readings(donor.defaults,0),donor.readings(donor.defaults,1)]),running:false});
 // Observation history is independent of the original scientific session.
 // Resetting a model, changing its pose, and leaving the station never
 // discard the teacher's prior observation rows.
 let ledgerRows=F([]),notice='';
 const signature=()=>JSON.stringify(state.q);
 function recordView(){return F({rows:ledgerRows,limit:recordLimit,duplicate:ledgerRows.some(r=>r.signature===signature()),held:!!held,notice});}
 function publishControls(){r.controls?.update(state,recordView());}
 function clearNotice(){notice='';}
 function clearRecords(){if(!r.controls?.takeClear())return false;ledgerRows=F([]);notice='已明确清空本次参观记录';revoke();r.controls?.updateLedger(recordView());return true;}
 function reportRecord(message){notice=message;r.controls?.updateLedger(recordView());return false;}
 // Actual source anchors may change with the original science controls.
 // Each host-owned badge is separately disposed; source model update
 // never clears another model or the shared chemistry scene.
 let badgesComplete=false;
 function forget(a,x){const i=a.indexOf(x);if(i>=0)a.splice(i,1);}
 function clearBadges(){badgesComplete=false;for(const {p} of badges){p.removeFromParent();forget(owned,p.geometry);p.geometry.dispose();const t=p.material.map;forget(textures,t);t.dispose();forget(materials,p.material);p.material.dispose();}badges.length=0;}
 function makeBadges(){clearBadges();for(const a of apps)for(const l of a.labels.filter(l=>l.kind==='cloudBadge')){
  const p=textPlane(l.text,.11,.035,'#ffdf99','rgba(48,33,49,0.95)',model,0,0,0,'Original lone-pair annotation');
  if(!p)throw Error('source cloud annotation unavailable');badges.push({p,a,origin:l.pos.clone()});
 }badgesComplete=true;}
 function retryBadges(){if(badgesComplete)return true;if(apps.length!==2||apps.some(a=>JSON.stringify(a.state)!==JSON.stringify(state.q)))return false;try{makeBadges();return true;}catch(_){clearBadges();return false;}}
 try{makeBadges();}catch(_){dispose();return null;}
 function dispatch(k,v){
  const d=turns[k],o=k==='face'?orbit.FRONT:d?orbit.turn(state.orientation,...d):null;
  if(o){if(o.yaw===state.orientation.yaw&&o.pitch===state.orientation.pitch)return state;return state=F({...state,orientation:F({...o})});}
  const action=k==='preset-water'||k==='preset-tetra'?'preset':k.startsWith('choice-')?'choice':k==='exit-quiz'?'quiz':k;
  const value=k==='preset-water'?['H2O','CO2']:k==='preset-tetra'?['NH3','CH4']:k.startsWith('choice-')?Number(k.slice(7)):v;
  if(k==='exit-quiz'&&!state.q.quiz)return state;
  const q=donor.reduce(state.q,action,value);if(!q)return state;
  const pose=k==='reset'?orbit.DEFAULT:action==='preset'?orbit.FRONT:state.orientation;
  if(JSON.stringify(q)===JSON.stringify(state.q)&&pose.yaw===state.orientation.yaw&&pose.pitch===state.orientation.pitch)return state;
  // The original 109-state source geometry has already been compared
  // byte-for-byte. Do not introduce any second VSEPR model or parameter.
  if(JSON.stringify(q)!==JSON.stringify(state.q)){
   try{for(const a of apps)if(!a.update(q))throw Error('invalid source geometry');makeBadges();}
   catch(_){
    // Do not sign a partially regenerated model. Restore the previously
    // accepted scientific state, or keep all scientific actions disabled.
    clearBadges();apps.forEach(a=>a.dispose());apps.length=0;
    try{for(let i=0;i<2;i++){const a=donor.buildApparatus(T,pair[i],{side:i,document,Orbit:orbit});if(!a)throw Error('original snapshot unavailable');apps.push(a);if(!a.update(state.q))throw Error('original snapshot unavailable');}makeBadges();}catch(_){clearBadges();}
    revoke();return state;
   }
  }
  return state=F({q,orientation:F({...pose}),readings:F([donor.readings(q,0),donor.readings(q,1)]),running:false});
 }
 function turnBy(dx,dy){if(!Number.isFinite(dx)||!Number.isFinite(dy))return state;const o=orbit.turn(state.orientation,dx*.013,dy*.012);if(o.yaw===state.orientation.yaw&&o.pitch===state.orientation.pitch)return state;return state=F({...state,orientation:F(o)});}
 const lesson=F({getState:()=>state,dispatch});
 table.updateWorldMatrix(true,true);
 const bb=new T.Box3().setFromObject(deck),foot=F({minX:bb.min.x,maxX:bb.max.x,minZ:bb.min.z,maxZ:bb.max.z});
 const old=filter.door,view=F(old.toWorld(dims.seatX,dims.seatZ)),r={name:filter.name,labName:'分子构型对照',stationId:'chemistry-molecule',door:old,view,anchor,stationObject:table,otherStation:filter,approach:filter.approach,transfer:filter.transfer,depart:[],arrive:[],transactionalTransfer:true,returnAimOnEarlyAbort:true,
   get pitch(){const a=anchor.getWorldPosition(new T.Vector3());return Math.atan2(a.y-1.65,Math.hypot(view.x-a.x,view.z-a.z));},narrowFov:76,benchReach:p=>dist(p,view)<.42,
   createStage:()=>({root:model,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),update:()=>{}}),createSession:()=>lesson,createControls:(p,action)=>controls(p,action,donor),requestBenchAction:(k,v)=>onRequest(r,k,v),cancelBenchAction:()=>{cancelPointer();revoke();},repaintBench:()=>{revoke();retryBadges();}};
 if(!galvanic.extendExhibit(r,foot)){dispose();return null;}installed=true;
 function pixels(eye,rect,holder){if(eye.isOrthographicCamera)return rect.height/(eye.top-eye.bottom);if(!eye.isPerspectiveCamera)return null;const p=holder.getWorldPosition(new T.Vector3()).applyMatrix4(eye.matrixWorldInverse);return rect.height/(2*Math.tan(eye.fov*Math.PI/360)*Math.max(.01,-p.z));}
 function present(eye,rect){
  if(dead||!badgesComplete||apps.length!==2||!validRect(rect)||!eye?.isCamera||!live(model,scene))return false;eye.updateWorldMatrix(true,false);
  for(let i=0;i<apps.length;i++){const scale=pixels(eye,rect,pair[i])*dims.scale;if(JSON.stringify(apps[i].state)!==JSON.stringify(state.q)||!Number.isFinite(scale)||scale<=0||!apps[i].present(eye,{scale,viewportWidth:rect.width,orientation:state.orientation}))return false;}
  for(let i=0;i<2;i++)if(probeInks[i]&&probePairs[i]){const a=apps[i],ink=probeInks[i];ink.position.copy(a.root.position);ink.quaternion.copy(a.root.quaternion);ink.scale.copy(a.root.scale);}
  model.updateWorldMatrix(true,true);const q=eye.getWorldQuaternion(new T.Quaternion());
  for(const b of badges){const p=b.p,px=pixels(eye,rect,pair[b.a.side]);p.position.copy(model.worldToLocal(b.a.root.localToWorld(b.origin.clone())));
   p.quaternion.copy(model.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));const em=Math.min(12,Math.max(10,rect.width*.01)),width=Math.min(.19,em*4.2/px);p.scale.set(width,width*80/176,1);p.updateWorldMatrix(true,false);}
  return true;
 }
 function nearView(rect,top,bottom){
  if(!validRect(rect)||rect.width<320||rect.height<300||!Number.isFinite(top)||!Number.isFinite(bottom)||bottom-top<145)return null;
  const eye=new T.OrthographicCamera(-1,1,1,-1,.025,4),target=anchor.getWorldPosition(new T.Vector3());eye.position.copy(table.localToWorld(new T.Vector3(0,dims.centerY,1.25)));eye.lookAt(target);eye.updateMatrixWorld(true);
  const ext=dims.radius*dims.scale,px=Math.min((rect.width-24)/(dims.gap+2*ext),(bottom-top-16)/(2*ext),900);
  if(!(px>170))return null;const cy=(top+bottom-rect.height)/(2*px);
  eye.left=-rect.width/(2*px);eye.right=rect.width/(2*px);eye.bottom=cy-rect.height/(2*px);eye.top=cy+rect.height/(2*px);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return eye;
 }
 function visible(eye){return pair.map(o=>o.getWorldPosition(new T.Vector3()).project(eye)).every(v=>[v.x,v.y,v.z].every(Number.isFinite)&&Math.abs(v.x)<.96&&Math.abs(v.y)<.96&&v.z>=-1&&v.z<=1);}
 function prepare(eye,rect,surface,display,origin,near){lease=null;probeFrame=null;clearProbeArm();if(probe&&(!near||!probeAllowed()))resetProbe();if(!installed||!surface||origin!==scene||r.controls?.element.hidden!==false||!present(eye,rect)||!visible(eye))return null;
  const d={s:state,eye,rect,surface,display,origin,near,world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone()};
  if(probe)armProbeFrame(d);return d;}
 function accept(d,surface,display,origin){if(!d||!surface||d.s!==state||d.origin!==scene||origin!==scene||display!==d.display||surface.gl!==d.surface.gl||surface.layout!==d.surface.layout||surface.frame<=d.surface.frame||!d.world.equals(d.eye.matrixWorld)||!d.projection.equals(d.eye.projectionMatrix)||!live(model,scene)){revoke();return false;}lease={...d,surface};acceptProbeFrame(d,lease);publishControls();return true;}
 function receipt(surface,display,origin,near){const a=lease;return a&&surface&&a.s===state&&a.near===near&&a.display===display&&a.origin===origin&&origin===scene&&r.controls?.element.hidden===false&&live(model,scene)&&surface.gl===a.surface.gl&&surface.frame===a.surface.frame&&surface.layout===a.surface.layout&&a.world.equals(a.eye.matrixWorld)&&a.projection.equals(a.eye.projectionMatrix)?a:null;}
 // Direct observation starts only on an actual first opaque source
 // atom/bond, not an invisible padded region of the shared hall.
 function pickSource(rec,x,y,cloudArea=null){
  if(!rec||rec!==lease||!rec.near||rec.s!==state||!validRect(rec.rect)||!Number.isFinite(x)||!Number.isFinite(y))return null;
  const z=rec.rect,ndc=new T.Vector2((x-z.left)/z.width*2-1,1-(y-z.top)/z.height*2);if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)return null;
  const ray=new T.Raycaster();ray.setFromCamera(ndc,rec.eye);const box=new T.Box3(),meshes=[];
  const solid=m=>m&&m.visible!==false&&!m.transparent&&m.colorWrite!==false&&m.depthWrite!==false;
  scene.traverseVisible(o=>{
   if(!o.isMesh||!o.geometry?.attributes.position||!(Array.isArray(o.material)?o.material:[o.material]).some(solid))return;
   if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}
   else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);}
   if(ray.ray.intersectsBox(box))meshes.push(o);
  });
  const hit=ray.intersectObjects(meshes,false).find(h=>solid(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material));
  // Preserve the existing first opaque original atom/bond authority.
  // Scientific record rays still use exactly this opaque-only branch.
  if(hit)for(const app of apps)if(app.bodies.includes(hit.object))return {side:app.side,body:hit.object};
  if(!cloudArea||!state.q.showPairs||![cloudArea.left,cloudArea.right,cloudArea.top,cloudArea.bottom].every(Number.isFinite)||
     x<cloudArea.left||x>cloudArea.right||y<cloudArea.top||y>cloudArea.bottom)return null;
  // A real, drawn source electron-domain region may also start the same
  // linked rotation. This is a schematic region, never a material electron
  // or invented transparent hit pad. An opaque object in front still wins.
  const lobes=[],owners=new Map();
  for(const app of apps){
   if(state.readings[app.side].hidden||state.readings[app.side].pairs<1)continue;
   app.root.traverseVisible(o=>{
    const m=o.material;
    if(!o.isMesh||o.userData.role!=='lone-pair-region'||!Number.isInteger(o.userData.domainIndex)||!live(o,scene)||
       !m||Array.isArray(m)||m.visible===false||m.transparent!==true||!(m.opacity>0)||m.colorWrite===false||m.depthTest===false)return;
    lobes.push(o);owners.set(o,app.side);
   });
  }
  const cloud=ray.intersectObjects(lobes,false)[0];
  if(!cloud||hit&&hit.distance<=cloud.distance+1e-6)return null;
  return {side:owners.get(cloud.object),body:cloud.object};
 }
 function pickBody(rec,x,y){return pickSource(rec,x,y);}

 // A directional teaching probe samples only the original visible source
 // nuclear centers and schematic lone-pair envelope directions. It is not
 // a measurement of physical orbitals or experimental molecular geometry.
 const within=(a,x,y)=>a&&[a.left,a.right,a.top,a.bottom,x,y].every(Number.isFinite)&&x>=a.left&&x<=a.right&&y>=a.top&&y<=a.bottom;
 function axisFor(side,o){
  const a=apps[side],key=state.q.keys[side],d=donor.DATA[key];
  if(!a||!d||!live(o,scene)||state.readings[side].hidden)return null;
  const ends=a.bodies.filter(n=>n.userData.role==='atom'&&!n.userData.center),center=a.bodies.find(n=>n.userData.role==='atom'&&n.userData.center);
  if(!center||!live(center,scene)||ends.length!==d.n)return null;
  const bond=ends.includes(o),i=bond?ends.indexOf(o):o.userData.domainIndex;
  if(!Number.isInteger(i)||i<0||i>=d.n+d.pairs||!bond&&(!state.q.showPairs||i<d.n||o.userData.role!=='lone-pair-region'||!a.root.getObjectById(o.id)||o.material.transparent!==true||!(o.material.opacity>0)))return null;
  const delta=o.getWorldPosition(new T.Vector3()).sub(center.getWorldPosition(new T.Vector3()));
  if(!bond&&new T.Vector3(0,1,0).applyQuaternion(o.getWorldQuaternion(new T.Quaternion())).dot(delta.clone().normalize())<1-1e-8)return null;
  const vector=a.root.worldToLocal(o.getWorldPosition(new T.Vector3())).sub(a.root.worldToLocal(center.getWorldPosition(new T.Vector3()))).normalize(),expected=donor.directions(key)[i];
  if(!expected||vector.distanceTo(new T.Vector3(...expected))>1e-8)return null;
  return {side,key,i,bond,o,vector,label:bond?d.outer+String(i+1):'孤对'+String(i-d.n+1)};
 }
 function eligibleAxisMeshes(){const list=[];for(const a of apps){for(const o of a.bodies)if(axisFor(a.side,o))list.push(o);a.root.traverseVisible(o=>{if(o.isMesh&&o.userData.role==='lone-pair-region'&&axisFor(a.side,o))list.push(o);});}return list;}
 function armProbeFrame(d){
  const members=eligibleAxisMeshes();
  for(let side=0;side<2;side++)for(const o of probeMeshes(side))if(live(o,scene))members.push(o);
  const arm={d,entries:[],seen:new Set()};probeArm=arm;
  for(const o of members){const entry={o,before:o.onAfterRender,g:o.geometry,m:o.material,world:o.matrixWorld.clone(),hook:null};
   entry.hook=function(renderer,origin,eye,geometry,material,...rest){
    entry.before?.call(this,renderer,origin,eye,geometry,material,...rest);
    if(probeArm===arm&&renderer===d.display&&origin===d.origin&&eye===d.eye&&geometry===entry.g&&material===entry.m&&o.geometry===entry.g&&o.material===entry.m&&live(o,scene)&&o.matrixWorld.equals(entry.world))arm.seen.add(o);
   };o.onAfterRender=entry.hook;arm.entries.push(entry);
  }
 }
 function acceptProbeFrame(d,rec){
  const arm=probeArm;
  if(!probe){clearProbeArm();return;}
  if(!arm||arm.d!==d||rec.surface.frame!==d.surface.frame+1||!probeAllowed()){clearProbeArm();r.controls.setProbe(true,'等待实际模型画面');return;}
  const seen=new Set(arm.entries.filter(e=>arm.seen.has(e.o)&&e.o.geometry===e.g&&e.o.material===e.m&&e.o.matrixWorld.equals(e.world)&&live(e.o,scene)).map(e=>e.o));
  clearProbeArm();probeFrame={rec,seen};
  const results=probePairs.map((p,i)=>{
   if(!p)return null;
   const first=axisFor(i,p.first),second=axisFor(i,p.second),ink=probeMeshes(i);
   const ready=!!first&&!!second&&seen.has(first.o)&&seen.has(second.o)&&ink.length===3&&ink.every(o=>seen.has(o));
   return {side:i,full:ready?p.text:'等待实际模型画面',short:ready?p.short:(i?'B':'A')+' 等待画面'};
  });
  // Each specimen is authorized independently by its current actual
  // source and three annotation meshes. A dropped B draw may not
  // overwrite, fabricate or disqualify a freshly submitted A result.
  if(results[0]&&results[1])r.controls.setProbe(true,results.map(p=>p.short).join(' | ')+' · 模型示意');
  else {
   const result=results.find(Boolean);
   if(result&&probeFirst){
    const pending=(probeFirst.side?'B':'A')+' '+probeFirst.label.replace('孤对','孤')+' '+(probeNote==='须在同一侧选择两个方向'?'需同侧':probeNote==='请选择另一个方向'?'另选':'已选');
    const pieces=[];pieces[result.side]=result.short;pieces[probeFirst.side]=pending;
    r.controls.setProbe(true,pieces.join(' | ')+' · 模型示意');
   }else if(result)r.controls.setProbe(true,result.full);
   else if(probeFirst)r.controls.setProbe(true,probeNote||((probeFirst.side?'B':'A')+' · '+probeFirst.label+' 已选，再点一个'));
   else r.controls.setProbe(true,probeNote||'点两个端原子或孤对');
  }
 }
 function probeSurface(rec,scope){return probe&&probeAllowed()&&probeFrame?.rec===rec&&rec===lease&&scope?.surface?.gl===rec.surface.gl&&scope.surface.frame===rec.surface.frame&&scope.surface.layout===rec.surface.layout;}
 function probeTarget(rec,scope,x,y){
  if(!probeSurface(rec,scope)||!within(scope.observation,x,y))return null;
  const el=document.elementFromPoint?.(x,y);if(el&&el!==scope.root&&el!==rec.display.domElement)return null;
  const hit=pickSource(rec,x,y,scope.observation);
  if(!hit||!probeFrame.seen.has(hit.body))return null;
  return axisFor(hit.side,hit.body);
 }
 function toggleAngleProbe(rec,scope){
  if(!rec||rec!==lease||!rec.near||held||r.controls.configOpen()||r.controls.historyOpen()||state.q.quiz||!scope||scope.surface?.frame!==rec.surface.frame||scope.surface?.gl!==rec.surface.gl)return false;
  if(probe)resetProbe();else{probe=true;probeQ=state.q;r.controls.setProbe(true,'等待实际模型画面');}
  revoke();return true;
 }
 function chooseAxis(axis){
  if(!axis)return false;
  // A completed specimen remains independent while the other is
  // sampled. Re-selecting a completed side retires only its own old
  // geometry; an incomplete pair still rejects a cross-side endpoint.
  if(!probeFirst){clearProbeInk(axis.side);probePairs[axis.side]=null;probeFirst=axis;probeNote='';return true;}
  if(probeFirst.side!==axis.side||probeFirst.i===axis.i){probeNote=probeFirst.side!==axis.side?'须在同一侧选择两个方向':'请选择另一个方向';return false;}
  const a=axisFor(probeFirst.side,probeFirst.o),b=axisFor(axis.side,axis.o);
  if(!a||!b){probeFirst=null;probeNote='所选方向已改变，请重新选择';return false;}
  const angle=Math.acos(Math.max(-1,Math.min(1,a.vector.dot(b.vector))))*180/Math.PI;
  if(!Number.isFinite(angle))return false;
  // The displayed bond angle always joins terminal atoms 0 and 1.
  // Reuse its three depth-tested meshes in either order. They still
  // need to be submitted in this side's current frame before reading.
  if(state.q.showAngle&&a.bond&&b.bond&&a.i+b.i===1){
   const nodes=apps[a.side].root.children;
   const refs=['arc','start','end'].map(id=>nodes.find(o=>o.isMesh&&o.userData.anglePart===id));
   if(refs.some(o=>!o||!live(o,scene)||!o.material?.color||!o.material.visible))return false;
   probeRefs[a.side]=refs.map(o=>({o,material:o.material,color:o.material.color.clone()}));
   for(const o of refs){o.material.color.setHex(0x147987);o.userData.modelAngleProbe=true;}
  }else{
   const group=new T.Group();group.name='Selected model directional angle annotation';
   try{
    for(const {id,r:radius,p} of donor.angleReference([a.vector.toArray(),b.vector.toArray()],state.q.filled)){
     const line=new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)));
     const mesh=new T.Mesh(new T.TubeGeometry(line,id==='arc'?32:1,radius*1.16,8,false),new T.MeshBasicMaterial({color:0x147987,transparent:true,opacity:.96,depthTest:true,depthWrite:false,toneMapped:false}));
     mesh.name='Selected directional angle '+id;mesh.userData={annotation:true,modelAngleProbe:true};mesh.renderOrder=9;group.add(mesh);
    }
   }catch(_){group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});return false;}
   pair[a.side].add(group);probeInks[a.side]=group;
  }
  const text=(a.side?'B':'A')+' '+a.label+'–'+b.label+' '+angle.toFixed(2)+'° · '+(a.bond&&b.bond?'模型键角':'示意方向');
  const short=(a.side?'B':'A')+' '+a.label.replace('孤对','孤')+'–'+b.label.replace('孤对','孤')+' '+angle.toFixed(2)+'°';
  probePairs[a.side]=F({side:a.side,key:a.key,first:a.o,second:b.o,indices:F([a.i,b.i]),angle,text,short,kind:'VSEPR-model-direction-angle',measured:false});
  probeFirst=null;probeNote='';return true;
 }
 function cancelPointer(){
  if(!held)return false;const h=held;held=null;
  if(h.root.style)h.root.style.cursor=h.oldCursor;r.controls?.setHeld(false);
  try{if(h.root.hasPointerCapture?.(h.id))h.root.releasePointerCapture?.(h.id);}catch(_){}
  return true;
 }
 function probeTravelled(h,e){
  const slop=h.type==='touch'?5:3;
  const moved=p=>!Number.isFinite(p?.clientX)||!Number.isFinite(p?.clientY)||Math.hypot(p.clientX-h.x0,p.clientY-h.y0)>=slop;
  if(moved(e))return true;
  try{return typeof e.getCoalescedEvents==='function'&&e.getCoalescedEvents().some(moved);}catch(_){return true;}
 }
 const normalInput=e=>e?.isPrimary===true&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&Number.isFinite(e.pointerId)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Number.isFinite(e.timeStamp)&&['mouse','touch','pen'].includes(e.pointerType);
 function startPointer(e,rec,scope){
  if(!normalInput(e)||e.button!==0||e.buttons!==1||!scope||!rec||scope.surface?.gl!==rec.surface.gl||scope.surface?.frame!==rec.surface.frame)return false;
  // A new real primary pointer can recover an already-lost capture even
  // when its old lostpointercapture notification has not arrived.
  if(held){if(e.timeStamp<held.t||held.root.hasPointerCapture?.(held.id))return false;cancelPointer();}
  const hit=pickSource(rec,e.clientX,e.clientY,scope.observation);if(!hit)return false;
  const root=scope.root;try{root.setPointerCapture(e.pointerId);}catch(_){return false;}if(!root.hasPointerCapture?.(e.pointerId))return false;
  held={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,t:e.timeStamp,q:state.q,root,layout:scope.layout,gl:scope.surface.gl,side:hit.side,oldCursor:root.style?.cursor||'',measure:probe,axis:probe?probeTarget(rec,scope,e.clientX,e.clientY):null,s:state,dragged:false,x0:e.clientX,y0:e.clientY};
  if(root.style)root.style.cursor='grabbing';r.controls?.setHeld(true);return true;
 }
 function movePointer(e,scope){
  const h=held;if(!h)return false;if(e.pointerId!==h.id)return true;
  // Delayed events from an older capture cannot retire a new one.
  if(!Number.isFinite(e.timeStamp)||e.timeStamp<h.t)return true;
  if(!normalInput(e)||e.pointerType!==h.type||e.buttons!==1||!scope||scope.root!==h.root||scope.layout!==h.layout||scope.surface?.gl!==h.gl||h.q!==state.q||!h.root.hasPointerCapture?.(h.id)){cancelPointer();return true;}
  if(h.measure&&!h.dragged){if(!probeTravelled(h,e)){h.t=e.timeStamp;return true;}h.dragged=true;}
  const old=state;turnBy(e.clientX-h.x,e.clientY-h.y);h.x=e.clientX;h.y=e.clientY;h.t=e.timeStamp;
  if(state!==old)revoke();return true;
 }
 function endPointer(e,type,scope){
  const h=held;if(!h)return false;if(e.pointerId!==h.id)return true;
  if(!Number.isFinite(e.timeStamp)||e.timeStamp<h.t||type==='lostpointercapture'&&h.root.hasPointerCapture?.(h.id)||e.pointerType&&e.pointerType!==h.type)return true;
  // Release is a sample only for a real click in explicit probe mode.
  // Original drag movement still owns rotation, never a release delta.
  if(h.measure&&!h.dragged&&h.axis&&type==='pointerup'&&normalInput(e)&&e.button===0&&e.buttons===0&&h.s===state&&h.q===state.q&&scope?.root===h.root&&scope.layout===h.layout&&scope.surface?.gl===h.gl&&h.root.hasPointerCapture?.(h.id)&&!probeTravelled(h,e)){
   const selected=probeTarget(lease,scope,e.clientX,e.clientY);
   if(selected&&selected.o===h.axis.o){chooseAxis(selected);probeFrame=null;r.controls.setProbe(true,'等待实际模型画面');}
  }
  cancelPointer();return true;
 }
 function fullObservation(rec,scope){
  const area=scope?.observation;
  if(!area||![area.left,area.right,area.top,area.bottom].every(Number.isFinite)||area.left>=area.right||area.top>=area.bottom||!rec.eye.isOrthographicCamera)return false;
  // The two real model envelopes must still fit in the actual 3D area
  // between the visible toolbar and the current controls, not merely the
  // whole canvas underneath an overlapping card.
  const bounds=new T.Box3().setFromObject(model,true);if(bounds.isEmpty())return false;
  const z=rec.rect;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const p of [bounds.min.z,bounds.max.z]){
   const v=new T.Vector3(x,y,p).project(rec.eye),sx=z.left+(v.x+1)*z.width/2,sy=z.top+(1-v.y)*z.height/2;
   if(!Number.isFinite(sx)||!Number.isFinite(sy)||v.z<-1||v.z>1||sx<area.left+2||sx>area.right-2||sy<area.top+2||sy>area.bottom-2)return false;
  }
  // Every projected original nuclear center must first hit the same
  // actual specimen. Ordinary self-occlusion by another bonded atom is
  // valid; a foreign object or a second station covering it is not.
  return apps.every(a=>{const atoms=a.bodies.filter(o=>o.userData.role==='atom');return atoms.length>0&&atoms.every(o=>{
   const v=o.getWorldPosition(new T.Vector3()).project(rec.eye),x=z.left+(v.x+1)*z.width/2,y=z.top+(1-v.y)*z.height/2;
   return pickBody(rec,x,y)?.side===a.side;
  });});
 }
 function recordObserved(rec,scope){
  if(!rec||rec!==lease||!rec.near||rec.s!==state||held||probe||state.q.quiz||!badgesComplete||!scope||scope.surface?.gl!==rec.surface.gl||scope.surface?.frame!==rec.surface.frame)return false;
  const text=r.controls?.recordText();if(!text||text.length!==2||text.some((v,i)=>v!==readingText(state,state.readings[i],i)))return false;
  const sig=signature();
  if(ledgerRows.length>=recordLimit)return reportRecord('记录已满12组 · 明确清空全部后再记');
  if(ledgerRows.some(row=>row.signature===sig))return reportRecord('此组科学条件已记 · 转动视角不重复记');
  if(!fullObservation(rec,scope))return reportRecord('请先让两个实际模型完整可见，再记一次');
  const q=state.q,readings=state.readings.map(a=>{
   const d={key:a.key,formula:a.formula,shape:a.shape,center:a.center,bonded:a.count,lonePairs:a.pairs};
   if(a.showAngle){d.angle=a.angle;d.angleName=a.angleName;}
   if(q.showDomains){d.totalDomains=a.total;d.domain=a.domain;d.type=a.type;}
   if(q.showDipole){d.polarity=a.polarity;if(a.co2Local)d.netDipole=0;}
   return F(d);
  });
  const row=F({kind:'virtual-classroom-VSEPR-observation',measured:false,sequence:ledgerRows.length+1,signature:sig,q,
   orientation:F({...rec.s.orientation}),renderFrame:rec.surface.frame,view:F({kind:'same-scene-orthographic-pair',width:rec.rect.width,height:rec.rect.height}),
   readings:F(readings),text:F(text.slice())});
  ledgerRows=F([...ledgerRows,row]);
  notice='已记第 '+row.sequence+' 组 · 模型计算示意'+(ledgerRows.length===recordLimit?' · 已满12组，明确清空后再记':'');
  revoke();r.controls?.updateLedger(recordView());return true;
 }
 return F({station:r,table,model,get apps(){return F(apps.slice());},pair:F(pair.slice()),foot,state:()=>state,lesson,present,prepare,accept,receipt,revoke,retryBadges,nearView,pickBody,startPointer,movePointer,endPointer,cancelPointer,holding:()=>held!==null,
  toggleAngleProbe,records:()=>ledgerRows,recordLimit,recordObserved,clearRecords,clearNotice,publishControls,recordView,dispose});
}
return F({install,dims});
});
