/* Explicit local visit to the original virtual 3-D label verification bench.
 * Original synthetic lesson controls, real card mesh selection and a bounded
 * session-local model notebook. One shared scene/camera/renderer; no real AI measurement. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReliabilityHallEntry=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const visible=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
function install({T,scene,mount,room,renderer,canvas,root,controlsHost,motion,bounds,radius=.38,scope,requestRoute,returnFocus,requestFront,evidence,nearAPI,recordsAPI,camera}={}){
 const d=root?.ownerDocument,hall=mount?.holder?.parent;
 if(!T?.Vector3||!d||!controlsHost||!hall||!within(hall,scene)||!mount?.healthy()||typeof mount.admit!=='function'||typeof mount.apply!=='function'||!evidence?.render||!motion?.step||
    typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function'||typeof requestFront!=='function'||renderer?.domElement!==canvas)return null;
 const V=(...a)=>new T.Vector3(...a),seat=mount.narrow;
 let dead=false,active=false,held=null,canceled=null,painted=null,paintReady=null,nearLens=null,records=null,journalOpen=false;
 const node=(tag,id,text)=>{const n=d.createElement(tag);if(id)n.id=id;if(text!=null)n.textContent=text;return n;};
 function button(id,text,fn){const n=node('button',id,text);n.type='button';n.addEventListener('click',fn);return n;}
 const entry=button('reliability-hall-entry','AI 图签核对台',()=>{const s=scope();go(s?.room===room?station:room);});entry.hidden=true;entry.disabled=true;
 const panel=node('section','reliability-hall-controls');panel.hidden=true;panel.setAttribute('aria-label','AI 图签核对台');
 const back=button('reliability-hall-back','返回取样台',()=>go(room));back.disabled=true;
 const caption=node('small','reliability-hall-caption','虚构图签练习 · 课堂点数');
 const head=node('div','reliability-hall-head');
 const nearToggle=button('reliability-hall-near','近观',()=>toggleNear());nearToggle.setAttribute('aria-pressed','false');nearToggle.title='拖动自由转镜，滚轮或加减键缩放，Esc 回全景';head.append(caption,nearToggle);
 const nearBar=node('div','reliability-hall-nearbar');nearBar.className='reliability-hall-row';nearBar.hidden=true;
 const target=node('select','reliability-hall-near-target');target.setAttribute('aria-label','近观原实体');
 for(const [v,t] of [['card','当前图签'],['a','甲仪器'],['b','乙仪器'],['both','甲乙对照']]){const n=node('option',null,t);n.value=v;target.append(n);}
 target.addEventListener('change',()=>{if(!held&&nearLens?.focus(target.value))paint();else if(nearLens)target.value=nearLens.focusKey??'card';});
 const zoomOut=button('reliability-hall-zoom-out','−',()=>zoomLens(-.16)),zoomIn=button('reliability-hall-zoom-in','+',()=>zoomLens(.16));zoomOut.setAttribute('aria-label','缩小真实近观视野');zoomIn.setAttribute('aria-label','放大真实近观视野');nearBar.append(target,zoomOut,zoomIn);
 const first=node('div','reliability-hall-first');first.className='reliability-hall-row';
 function option(value,text){const n=node('option',null,text);n.value=value;return n;}
 function select(id,label,values,fn){const n=node('select',id);n.setAttribute('aria-label',label);for(const [v,t] of values)n.append(option(v,t));n.addEventListener('change',()=>{request(fn,n.value);});return n;}
 const dataset=select('reliability-hall-dataset','图签题组',Object.entries(mount.core.DATASETS).map(([k,v])=>[k,v.label]),'dataset');
 const chosen=select('reliability-hall-case','核对图签',[],'select');let overviewChoice=null;
 const reset=button('reliability-hall-reset','重置',()=>request('reset'));
 const front=button('reliability-hall-front','回正',()=>recenter());front.setAttribute('aria-label','回到同一实体图签台的正视角');
 first.append(dataset,chosen,front,reset,back);
 const before=node('div','reliability-hall-before');before.className='reliability-hall-row';
 const guessA=button('reliability-hall-guess-a','先猜甲',()=>request('predict','a')),guessB=button('reliability-hall-guess-b','先猜乙',()=>request('predict','b')),reveal=button('reliability-hall-reveal','核对结果',()=>request('reveal'));
 guessA.setAttribute('aria-pressed','false');guessB.setAttribute('aria-pressed','false');before.append(guessA,guessB,reveal);
 const result=node('div','reliability-hall-result');result.hidden=true;result.setAttribute('role','region');result.setAttribute('aria-label','虚构工具核对结果');
 const scores=node('div','reliability-hall-scores');const scoreA=node('output','reliability-hall-score-a'),scoreB=node('output','reliability-hall-score-b'),winner=node('span','reliability-hall-winner');scores.append(scoreA,scoreB,winner);
 const weights=node('div','reliability-hall-weights');weights.className='reliability-hall-row';
 function weight(id,label,action){const wrap=node('label',null,label+'：');const field=node('select',id);field.setAttribute('aria-label',label+'（课堂点数）');for(let n=1;n<=5;n++)field.append(option(String(n),String(n)));field.addEventListener('change',()=>request(action,/^[1-5]$/.test(field.value)?Number(field.value):NaN));wrap.append(field);weights.append(wrap);return field;}
 const miss=weight('reliability-hall-miss','漏放','missCost'),block=weight('reliability-hall-block','误拦','blockCost');
 result.append(scores,weights);
 const detail=node('details','reliability-hall-details');detail.hidden=true;const summary=node('summary','reliability-hall-details-summary','图签原始核对资料');const caseText=node('p','reliability-hall-case-text');const ledger=node('div','reliability-hall-ledger');detail.append(summary,caseText,ledger);detail.addEventListener('toggle',()=>{if(detail.open)paint();});
 const status=node('small','reliability-hall-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const recordBar=node('div','reliability-hall-recordbar');recordBar.className='reliability-hall-row';recordBar.hidden=true;
 const remember=button('reliability-hall-record','记模型值',()=>saveRecord());remember.setAttribute('aria-label','记录当前虚构图签核对模型值（不是实测）');
 const journalToggle=button('reliability-hall-journal-toggle','记录 0',()=>toggleJournal(!journalOpen));journalToggle.setAttribute('aria-expanded','false');
 const recordStatus=node('small','reliability-hall-record-status');recordStatus.setAttribute('role','status');recordStatus.setAttribute('aria-live','polite');recordBar.append(remember,journalToggle,recordStatus);
 const journal=node('section','reliability-hall-journal');journal.hidden=true;journal.setAttribute('aria-label','课堂模型核对记录，非真实AI测评');
 const journalHead=node('div','reliability-hall-journal-head'),journalTitle=node('strong',null,'课堂模型核对记录'),journalClose=button('reliability-hall-journal-close','收起',()=>toggleJournal(false));
 journalHead.append(journalTitle,journalClose);const journalList=node('ol','reliability-hall-journal-list');journal.append(journalHead,node('small',null,'本次会话留存 · 虚构图签与模型计算 · 非真实AI测评'),journalList);
 panel.append(head,first,nearBar,before,result,recordBar,detail,status,journal);
 const edits=[dataset,chosen,reset,guessA,guessB,reveal,miss,block];

 // One stable real seat at 3.75m, including after desktop/portrait resize.
 // Fit the actual apparatus with the existing walk camera rather than teleport
 // or replace the scenery. A wide view may use its original tighter lens.
 const stage=freeze({root:mount.holder,anchor:mount.anchor,getWorldAnchor:()=>mount.anchor.getWorldPosition(V())});
 const station={name:room.name,labName:'AI 图签核对',stationId:'information-reliability',stage,anchor:mount.anchor,stationObject:mount.holder,
   get door(){return room.door;},view:seat,approach:[],benchReach:p=>point(p)&&dist(p,seat)<.43,transactionalTransfer:true,
   get pitch(){return Math.atan2(1.12-1.65,dist(seat,stage.getWorldAnchor()));},
   controls:freeze({element:panel,setVisible}),cancelBenchAction:suspend};
 if(!mount.admit(station))return null;
 controlsHost.append(panel);root.parentElement.append(entry);
 nearLens=nearAPI?.install({T,scene,mount,room,camera,renderer,canvas,root,scope:()=>active&&scope()?.room===station&&scope()?.atBench&&scopeOK(scope())});
 records=recordsAPI?.install({mount,witness:()=>authority(),blocked:()=>!active||!!held||journalOpen||!nearLens?.active||!scopeOK(scope())||scope()?.room!==station||!scope()?.atBench});
 function sourceStillValid(){const r=room.stage??room.createStage?.();return !!r?.root&&within(r.root,hall)&&visible(r.root)&&within(room.anchor,hall)&&room.door?.toWorld===mount.door.toWorld;}
 function healthy(a=room,b=station){return !dead&&connected(a,b)&&mount.healthy()&&sourceStillValid()&&visible(mount.model.root)&&station.door===room.door;}
 function connected(a,b){return a===room&&b===station||a===station&&b===room;}
 function free(p,hull,margin=radius+.035){return point(p)&&hull?.classify(p)==='inside'&&!hull.rects.some(r=>p.x>r.minX-margin+1e-8&&p.x<r.maxX+margin-1e-8&&p.z>r.minZ-margin+1e-8&&p.z<r.maxZ+margin-1e-8);}
 function mounted(r){return (r===room||r===station)&&healthy();}
 function scopeOK(s,menu=false){const gl=renderer.getContext?.();return !dead&&s?.inRoom&&(!s.busy||menu&&s.menu===true)&&!s.hidden&&s.focused!==false&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&!s.moving&&s.renderer===renderer&&s.scene===scene&&
    gl?.canvas===canvas&&gl.isContextLost?.()===false&&mounted(s.room)&&free(s.position,s.room.door)&&!(s.room===room&&room.controls?.element.hidden===false&&room.canTapPacket?.()===false);}
 function canRoute(menu=false){return !held&&!nearLens?.active&&!nearLens?.handback&&scopeOK(scope(),menu);}
 function setVisible(v){active=!!v&&!dead&&healthy();if(!active&&panel.contains(d.activeElement))returnFocus();panel.hidden=!active;back.disabled=!active||!canRoute();if(!active)suspend();paint();}
 function activate(){const s=scope();if(s?.room!==station||!s.atBench||!healthy()){setVisible(false);return false;}setVisible(true);return true;}
 function suspend(){cancelPointer();closeJournal();nearLens?.leave();mount.cancelPending();paint();}
 function updateNav(){const s=scope(),ok=scopeOK(s),seated=s?.room===station&&s.atBench&&active;if(nearLens?.active&&(!ok||!seated))suspend();
   const expose=ok&&(s.room===room||s.room===station&&!seated),label=s?.room===station?'返回取样台':'AI 图签核对台';
   if(entry.textContent!==label)entry.textContent=label;if(!expose&&d.activeElement===entry)returnFocus();entry.hidden=!expose;entry.disabled=!expose;
   if(active&&(!seated||!healthy()))setVisible(false);back.disabled=!ok||!seated||!!held||!!nearLens?.active||!!nearLens?.handback;if(held&&!(held.orbit?orbitLease(held):validLease(held)))cancelPointer();paint();
 }
 function go(to){const s=scope();if(held||nearLens?.active||nearLens?.handback||!scopeOK(s)||!connected(s.room,to)||!healthy(s.room,to))return false;if(!requestRoute(to))return false;returnFocus();return true;}
 function nearPeer(r,p){if(!mounted(r)||!free(p,r.door))return null;if(r===room&&station.benchReach(p))return station;if(r===station&&dist(p,room.view)<.43)return room;return null;}
 function plan(from,to,p){if(!healthy(from,to))return null;const hull=from.door,goal=to.view;if(!free(p,hull,radius)||!free(goal,hull))return null;
   const segment=(a,b)=>{let prev=a,n=Math.max(1,Math.ceil(dist(a,b)/.055));for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},z=motion.step(prev,{dx:q.x-prev.x,dz:q.z-prev.z},hull.rects,bounds,radius+.035);if(dist(z,q)>1e-6||!free(z,hull))return false;prev=z;}return true;};
   const vias=[[0,2.2],[0,1.72],[0,.65],[0,-.25],[-.95,.65],[-.95,-.25],[-1.65,-.25],[-1.65,1.5],[1.32,1.55],[1.32,.65]],nodes=[p,...vias.map(q=>hull.toWorld(...q)).filter(q=>free(q,hull)),goal],end=nodes.length-1;
   const lengths=Array(nodes.length).fill(Infinity),prev=Array(nodes.length).fill(-1),done=new Set();lengths[0]=0;
   while(done.size<nodes.length){let k=-1,best=Infinity;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&lengths[i]<best){best=lengths[i];k=i;}if(k<0)return null;
     if(k===end){const out=[];while(k>0){out.unshift(freeze({...nodes[k]}));k=prev[k];}return out;}done.add(k);
     for(let j=1;j<nodes.length;j++)if(!done.has(j)&&lengths[k]+dist(nodes[k],nodes[j])<lengths[j]&&segment(nodes[k],nodes[j])){lengths[j]=lengths[k]+dist(nodes[k],nodes[j]);prev[j]=k;}}
   return null;
 }
 function fovFor(r,aspect){const s=scope();if(r!==station||s.room!==station||!s.atBench||!active||!(aspect>0)||!healthy())return null;
   // The constant is the measured maximum horizontal tangent of this
   // actual fixed 3.75m stand plus a safe framing margin. The min 46° also
   // preserves the actual floor bearing at wide aspect. No fake zoom layer.
   return Math.min(120,Math.max(46,2*Math.atan(.62/aspect)*180/Math.PI));}
 function overview(){const s=scope(),draw=mount.submission;if(nearLens?.active||nearLens?.handback||!draw||s.room!==station||!s.atBench||!active||!scopeOK(s)||!healthy()||!draw.camera?.isCamera)return null;
   const b=new T.Box3().setFromObject(mount.holder);const eye=draw.camera;
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const q=V(x,y,z).project(eye);if(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>1)return null;}
   return freeze({draw,scene,model:mount.model.root,observation:false,interaction:false});}
 const labels={a:'甲',b:'乙',return:'退回复核',exhibit:'可以展出',clarify:'请补齐资料',unknown:'资料不足'};
 const put=(n,t)=>{t=String(t??'');if(n.textContent!==t)n.textContent=t;};
 function scopeLayout(){const b=root.getBoundingClientRect?.();return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>=32&&b.height>=32?[b.left,b.top,b.width,b.height]:null;}
 const eq=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
 function authority(){const full=nearLens?.active?nearLens.proof():overview(),layout=scopeLayout();if(!full||!layout||mount.awaiting||!eq(layout,full.draw.layout))return null;return full;}
 function recenter(){if(nearLens?.active){if(held||mount.awaiting)return false;const ok=nearLens.recenter();paint();return ok;}const s=scope();if(held||mount.awaiting||!active||s?.room!==station||!s.atBench||!scopeOK(s))return false;mount.revoke();const ok=requestFront(station);paint();return ok;}
 function toggleNear(){if(!nearLens||held)return false;if(nearLens.active){closeJournal();nearLens.leave();paint();returnFocus();return true;}if(!authority()||mount.awaiting)return false;
   const q=mount.state,compare=q.revealed&&q.selected===null;
   if(!(compare&&nearLens.enter('both'))&&!nearLens.enter('card'))return false;detail.open=false;paint();returnFocus();return true;}
 function zoomLens(delta){if(held||!nearLens?.active)return false;const ok=nearLens.zoom(delta);paint();return ok;}
 function wheel(e){if(!nearLens?.active&&!nearLens?.handback)return false;if(!held&&nearLens.active&&Number.isFinite(e.deltaY)&&e.deltaY!==0)zoomLens(-Math.sign(e.deltaY)*.12);return true;}
 function key(e,k){if(!nearLens?.active&&!nearLens?.handback)return false;
   if(k==='escape'){if(held)cancelPointer();else if(nearLens.active)toggleNear();e.preventDefault();return true;}
   if(panel.contains(e.target)&&e.target?.matches('input,select,button,summary,a'))return true;
   if(!held&&nearLens?.presented()&&!mount.awaiting){const v={arrowleft:[.13,0],arrowright:[-.13,0],arrowup:[0,.13],arrowdown:[0,-.13]}[k];
     if(v){nearLens.rotate(...v);paint();}}
   if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown',' ','e'].includes(k))e.preventDefault();return true;}
 function request(action,value){const r=!held&&authority();if(!r){paint();return false;}const ok=mount.apply(r.draw,action,value);if(ok)closeJournal();paint();return ok;}
 const outcome={'correct-return':'正确退回','correct-exhibit':'正确展出',missed:'漏放','false-block':'误拦',unscored:'不计分'};
 const recordReason={blocked:'关闭记录或近观当前图签',full:'已满24条',select:'先选图签',reveal:'先核对结果',duplicate:'已记此图签与点数配置',frame:'等待当前真实图签画面',focus:'近观所选原图签',source:'原模型与图签不一致'};
 function closeJournal(){if(!journalOpen)return false;journalOpen=false;journal.hidden=true;journalToggle.setAttribute('aria-expanded','false');journalList.replaceChildren();return true;}
 function printJournal(){const a=records?.rows??[];journalList.replaceChildren(...a.map(r=>{
   const c=r.card,p=r.configuration,z=r.result,li=node('li',null);const title=node('strong',null,r.sequence+'. '+r.dataset.label+' · '+c.id+' '+c.title);
   const evidenceLine=node('div',null,'图签：'+c.caption+' '+c.evidence);
   const config=node('small',null,'漏放 '+p.missCost+' / 误拦 '+p.blockCost+' 课堂点数'+(r.prediction?' · 先猜'+labels[r.prediction]:''));
   const decision=(k)=>{const t=z[k],label=c.scored?labels[t.decision]:(t.decision==='exhibit'?'猜测可以展出':labels[t.decision]);return labels[k]+'：'+label+'（'+outcome[t.classification]+(c.scored?' · '+t.caseLoss+'点':'')+'）';};
   const cardLine=node('div',null,'原核对：'+labels[c.truth]+(c.scored?'':'，不计分')+'；'+decision('a')+'；'+decision('b'));
   const total=node('small',null,'整组模型：甲 '+z.a.correct+'/'+z.a.total+' / 损失 '+z.a.loss+'点；乙 '+z.b.correct+'/'+z.b.total+' / 损失 '+z.b.loss+'点；'+(z.comparison.winner==='tie'?'计算损失相同':labels[z.comparison.winner]+'模拟损失较少'));
   li.append(title,evidenceLine,config,cardLine,total);return li;}));}
 function toggleJournal(v){if(!v){const ok=closeJournal();if(ok){paint();returnFocus();}return ok;}
   if(!records?.rows.length||!active||held||!authority()||mount.awaiting)return false;detail.open=false;journalOpen=true;journal.hidden=false;journalToggle.setAttribute('aria-expanded','true');printJournal();paint();journalClose.focus({preventScroll:true});return true;}
 function saveRecord(){if(!records)return false;const r=records.capture();if(r.ok){journalToggle.textContent='记录 '+records.rows.length+'/'+records.limit;}paint();return r.ok;}
 function paintRecords(ready){if(!records){recordBar.hidden=true;return;}const close=!!nearLens?.active,rows=records.rows,inspection=records.inspect(),text='记录 '+rows.length+'/'+records.limit;
   recordBar.hidden=!active||(!close&&!rows.length);remember.hidden=!close;remember.disabled=!inspection.ok;put(journalToggle,text);journalToggle.disabled=!active||!rows.length||!ready&&!journalOpen;
   if(journalOpen&&(!active||!scopeOK(scope())||mount.awaiting||!mount.submission)){closeJournal();}
   const reason=close&&!inspection.ok&&!journalOpen?recordReason[inspection.code]??'等待原模型':'';
   recordStatus.hidden=!reason;put(recordStatus,reason);remember.title=reason||'保存当前已呈现的原图签与虚构课堂模型计算值，不是AI实测';}
 
 function paint(){if(dead)return;
   const q=mount.state,s=q?.solution,proof=active&&authority(),ready=!!proof&&!held&&!mount.awaiting;if(!s)return;
   // The last accepted values remain the only readable state; never print
   // unseen provisional scores after a command or a stale camera/layout.
   if(painted!==q){
     const changed=painted?.solution.dataset!==s.dataset;
     if(changed){const blank=option('','选择图签');overviewChoice=blank;blank.disabled=true;chosen.replaceChildren(blank,...s.cases.map(c=>option(c.id,c.id+' · '+c.title)));detail.open=false;}
     if(overviewChoice){overviewChoice.disabled=!q.revealed;overviewChoice.textContent=q.revealed?'核对总览':'选择图签';}
     dataset.value=s.params.dataset;chosen.value=q.selected??'';miss.value=String(s.params.missCost);block.value=String(s.params.blockCost);
     guessA.setAttribute('aria-pressed',String(q.predicted==='a'));guessB.setAttribute('aria-pressed',String(q.predicted==='b'));
     if(!q.revealed){detail.open=!!q.selected&&detail.open;}
     painted=q;
   }
   for(const n of edits)n.disabled=!ready;
   // Invalid/user-rejected inputs snap immediately to the last accepted original value.
   dataset.value=s.params.dataset;chosen.value=q.selected??'';miss.value=String(s.params.missCost);block.value=String(s.params.blockCost);
   front.disabled=!active||!scopeOK(scope())||!!held||mount.awaiting||!!nearLens?.handback||(nearLens?.active&&!nearLens.presented());
   const close=!!nearLens?.active,navReady=close&&!!nearLens.presented()&&!held&&!mount.awaiting;
   nearToggle.hidden=!nearLens;nearToggle.disabled=!active||!!held||(!close&&!ready);nearToggle.textContent=close?'回全景':'近观';nearToggle.setAttribute('aria-pressed',String(close));
   nearBar.hidden=!close;target.disabled=zoomOut.disabled=zoomIn.disabled=!navReady;if(close){target.value=nearLens.focusKey;target.children[0].textContent=nearLens.focusCard?'图签 · '+nearLens.focusCard:'当前图签';}else target.children[0].textContent='当前图签';
   back.disabled=!active||!canRoute();
   before.hidden=q.revealed||!ready;result.hidden=!q.revealed||!ready;
   miss.disabled=block.disabled=!ready||!q.revealed;
   if(ready&&q.revealed){for(const [tool,n] of [['a',scoreA],['b',scoreB]]){const z=s.tools[tool];put(n,labels[tool]+' '+z.correct+'/'+z.total+' · 漏 '+z.missed+' · 误 '+z.falseBlocked+' · 损失 '+z.loss);}
     put(winner,s.comparison.winner==='tie'?'两台计算损失相同':labels[s.comparison.winner]+'的模拟损失较少');
   }else{put(scoreA,'');put(scoreB,'');put(winner,'');}
   const card=s.cases.find(x=>x.id===q.selected);detail.hidden=!ready||(!card&&!q.revealed);
   put(summary,card?card.id+' '+card.title+' · 核对资料':'图签原始核对资料');
   if(ready&&card){const f=card.archiveValue===null?card.evidence.replace(/^虚构原始核对表[｜|]/u,''):'原始记录：'+card.archiveValue+card.unit+'。';
     const info='图签：'+card.caption+f+(q.revealed?(card.truth==='unknown'?'缺资料，不计入10张评分':'核对结论：'+labels[card.truth])+'。甲：'+(card.truth==='unknown'&&card.outputs.a==='exhibit'?'猜测可以展出':labels[card.outputs.a])+'；乙：'+labels[card.outputs.b]+'。':'');put(caseText,info);
   }else put(caseText,'');
   if(ready&&q.revealed&&detail.open){if(paintReady!==q||!ledger.firstElementChild){evidence.render(ledger,{solution:s,selected:q.selected,revealed:true,checked:true,interactive:false});paintReady=q;}}
   else if(ledger.children.length){ledger.replaceChildren();paintReady=null;}
   status.hidden=ready||!active;put(status,!active?'':mount.awaiting||nearLens?.handback||nearLens?.active&&!nearLens.presented()?'等待当前画面':!proof?(nearLens?.active?'请转向原图签或仪器正面':'请正对图签台'):'');
   paintRecords(ready);
 }
 // Actual card identity from the original physical mesh. First test the
 // original closest face, then all other opaque geometry (including hall
 // furniture) up to that exact distance. No proxy card or invisible hotspot.
 const ray=new T.Raycaster(),box=new T.Box3(),pointHit=new T.Vector3();
 function opaque(m){return !!m&&m.visible!==false&&m.transparent!==true&&m.depthWrite!==false&&m.depthTest!==false&&m.colorWrite!==false;}
 function solid(h){const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;return o.isMesh&&visible(o)&&opaque(m);}
 function cardAt(e,view){const l=scopeLayout();if(!view||!l||!eq(l,view.draw.layout)||![e.clientX,e.clientY].every(Number.isFinite)||e.clientX<l[0]||e.clientX>=l[0]+l[2]||e.clientY<l[1]||e.clientY>=l[1]+l[3])return null;
   const top=d.elementFromPoint?.(e.clientX,e.clientY);if(top&&top!==root&&top!==canvas)return null;
   ray.far=Infinity;ray.setFromCamera({x:(e.clientX-l[0])/l[2]*2-1,y:1-(e.clientY-l[1])/l[3]*2},view.draw.camera);
   const first=ray.intersectObject(mount.model.root,true).find(solid),id=first&&mount.model.caseForObject(first.object);if(!id)return null;
   const blockers=[];ray.far=first.distance+.00001;
   scene.traverseVisible(o=>{if(!o.isMesh||within(o,mount.model.root)||![].concat(o.material??[]).some(opaque))return;
     if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox?.();if(!o.boundingBox){blockers.push(o);return;}box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}
     else{if(!o.geometry?.boundingBox)o.geometry?.computeBoundingBox?.();if(!o.geometry?.boundingBox)return;box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);}
     const hit=ray.ray.intersectBox(box,pointHit);if(box.containsPoint(ray.ray.origin)||hit&&hit.distanceTo(ray.ray.origin)<=ray.far)blockers.push(o);
   });
   const blocked=ray.intersectObjects(blockers,false).some(h=>solid(h)&&h.distance<first.distance-.0001);ray.far=Infinity;return blocked?null:id;
 }
 function sweep(h,e){if(![e.clientX,e.clientY].every(Number.isFinite)||Math.hypot(e.clientX-h.x,e.clientY-h.y)>=5)return true;let batch=[];try{batch=e.getCoalescedEvents?.()??[];}catch(_){return true;}return batch.some(q=>![q.clientX,q.clientY].every(Number.isFinite)||Math.hypot(q.clientX-h.x,q.clientY-h.y)>=5);}
 function orbitLease(h){return !!nearLens?.active&&scopeOK(scope())&&scope()?.room===station&&root.hasPointerCapture?.(h.id)===true&&eq(scopeLayout(),h.layout);}
 function validLease(h){const v=authority();return !!v&&v.draw.state===h.state&&v.draw.gl===h.gl&&v.draw.seq>=h.seq&&eq(v.draw.pose,h.pose)&&eq(v.draw.layout,h.layout)&&eq(v.draw.extent,h.extent)&&root.hasPointerCapture?.(h.id)===true;}
 function cancelPointer(retire=true){const h=held;held=null;if(!h){if(!retire)canceled=null;return false;}
   if(retire)canceled=freeze({id:h.id,type:h.type,at:h.at});else canceled=null;
   if(root.hasPointerCapture?.(h.id))try{root.releasePointerCapture(h.id);}catch(_){}return true;}
 function pointerDown(e){if(held){if(held.id!==e.pointerId)cancelPointer();return true;}if(canceled){if(e.isPrimary&&e.button===0&&e.buttons===1&&Number.isFinite(e.timeStamp)&&e.timeStamp>canceled.at)canceled=null;else return !!nearLens?.active||!!nearLens?.handback||canceled.id===e.pointerId;}
   if(e.isPrimary!==true||e.button!==0||e.buttons!==1||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||!['mouse','touch','pen'].includes(e.pointerType))return !!nearLens?.active||!!nearLens?.handback;
   const v=authority(),id=v&&cardAt(e,v),close=!!nearLens?.active;
   if(nearLens?.handback)return true;
   if(close&&!nearLens.presented())return true;
   if(!id&&!close)return false;
   try{root.setPointerCapture(e.pointerId);if(!root.hasPointerCapture?.(e.pointerId))return true;}catch(_){return true;}
   const draw=v?.draw??nearLens.presented();held={id:e.pointerId,type:e.pointerType,at:e.timeStamp,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,card:id,orbit:close,moved:false,state:draw.state,gl:draw.gl,seq:draw.seq,pose:draw.pose.slice(),layout:draw.layout.slice(),extent:draw.extent.slice()};returnFocus();paint();return true;}
 function pointerMove(e){const h=held;if(!h)return !!nearLens?.active||!!nearLens?.handback||canceled?.id===e.pointerId;if(h.id!==e.pointerId)return true;
   if(Number.isFinite(e.timeStamp)&&e.timeStamp<h.at)return true;
   if(h.orbit){if(e.pointerType!==h.type||e.isPrimary!==true||e.buttons!==1||!Number.isFinite(e.timeStamp)||![e.clientX,e.clientY].every(Number.isFinite)||!orbitLease(h)){cancelPointer();return true;}
     if(h.moved||sweep(h,e)){h.moved=true;const dx=e.clientX-h.lastX,dy=e.clientY-h.lastY;h.lastX=e.clientX;h.lastY=e.clientY;if(dx||dy){nearLens.rotate(-dx*.007,dy*.007);paint();}}return true;}
   if(e.pointerType!==h.type||e.isPrimary!==true||e.buttons!==1||!Number.isFinite(e.timeStamp)||sweep(h,e)||!validLease(h))cancelPointer();return true;}
 function pointerEnd(e,type){const h=held;if(!h){if(canceled?.id===e.pointerId){if(type!=='lostpointercapture'&&e.pointerType===canceled.type&&Number.isFinite(e.timeStamp)&&e.timeStamp>=canceled.at)canceled=null;return true;}return !!nearLens?.active||!!nearLens?.handback;}
   if(h.id!==e.pointerId)return true;if(Number.isFinite(e.timeStamp)&&e.timeStamp<h.at)return true;if(type==='lostpointercapture'&&root.hasPointerCapture?.(h.id))return true;
   const v=!h.moved&&h.card&&validLease(h)&&authority(),ok=type==='pointerup'&&e.pointerType===h.type&&e.isPrimary===true&&e.button===0&&e.buttons===0&&Number.isFinite(e.timeStamp)&&e.timeStamp>=h.at&&!sweep(h,e)&&v&&cardAt(e,v)===h.card;
   cancelPointer(false);if(ok)mount.apply(v.draw,'select',h.card);paint();return true;}
 function adjustLayout(){cancelPointer();mount.cancelPending();nearLens?.layoutChanged();paint();}
 function prepareNear(){return nearLens?.prepare();}
 function presentNear(ticket){const ok=nearLens?.present(ticket);paint();return ok;}
 function presentControls(){nearLens?.ordinary(mount.submission);paint();}
 function dispose(){if(dead)return false;setVisible(false);dead=true;entry.remove();panel.remove();mount.releaseStation(station);return true;}
 return freeze({station,room,entry,panel,back,connected,mounted,healthy,canRoute,nearPeer,plan,activate,updateNav,suspend,fovFor,dispose,adjustLayout,presentControls,pointerDown,pointerMove,pointerEnd,cancelPointer,request,key,wheel,prepareNear,presentNear,get rows(){return records?.rows??freeze([]);},get recordLimit(){return records?.limit??0;},get near(){return !!nearLens?.active;},get handback(){return !!nearLens?.handback;},get closeView(){return nearLens?.proof()??null;},get nearPose(){return nearLens?.pose??null;},get overview(){return overview();}});
}
return freeze({install});
});
