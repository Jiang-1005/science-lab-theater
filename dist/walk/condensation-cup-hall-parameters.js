/* Original virtual condensation teaching values, with no independent renderer
 * or observation record. Exact source Core alone computes every quantity. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCondensationCupHallParameters=api;})(globalThis,function(){
'use strict';
const fields=Object.freeze(['wallAC','wallBC','rhPct','airC']),names={wallAC:'A 杯壁温',wallBC:'B 杯壁温',rhPct:'室内湿度',airC:'室温'},labels={dry:'未达结露条件',droplets:'有外壁水珠',threshold:'刚到露点'};
const wall=k=>k==='wallAC'||k==='wallBC',index=k=>k==='wallAC'?0:1;
const setting=(q,k)=>wall(k)?q.cups[index(k)].wallC:q[k];
const params=q=>({wallAC:q.cups[0].wallC,wallBC:q.cups[1].wallC,airC:q.airC,rhPct:q.rhPct});
const temp=n=>String(Number(n.toFixed(1)))+' °C';
const offDetent=(s,k)=>wall(k)&&s.references[k]===setting(s.q,k)&&Math.abs(setting(s.q,k)-Math.round(setting(s.q,k)*10)/10)>1e-9;
const wallText=(s,k)=>offDetent(s,k)?'≈'+setting(s.q,k).toFixed(2)+' °C':temp(setting(s.q,k));
const same=(a,b)=>a?.ok===true&&b?.ok===true&&Object.is(a.airC,b.airC)&&Object.is(a.rhPct,b.rhPct)&&Object.is(a.dewC,b.dewC)&&a.cups.length===2&&b.cups.length===2&&a.cups.every((r,i)=>{const s=b.cups[i];return r.id===s.id&&Object.is(r.wallC,s.wallC)&&r.state===s.state&&Object.is(r.gapC,s.gapC);});
function create(core){
 if(!core?.solve||!core.LIMITS||!core.DEFAULTS)return null;
 const allowed=q=>Number.isFinite(q.dewC)&&q.dewC>=core.LIMITS.wallAC[0]&&q.dewC<=core.LIMITS.wallAC[1];
 const make=(q,revealed,references)=>Object.freeze({q,revealed,references:Object.freeze(references)});
 const initial=make(core.solve(core.DEFAULTS),true,{wallAC:null,wallBC:null});if(!initial.q.ok)return null;
 function detent(k,raw){if(!fields.includes(k)||typeof raw!=='string'&&typeof raw!=='number'||typeof raw==='string'&&raw.trim()==='')return null;
  const n=Number(raw),tick=k==='rhPct'?1:10,[lo,hi]=core.LIMITS[k];return Number.isFinite(n)&&n>=lo&&n<=hi&&Math.abs(n*tick-Math.round(n*tick))<1e-8?Math.round(n*tick)/tick:null;}
 function propose(s,action,value){
  if(!s?.q?.ok||!s.references)return null;let next=params(s.q),refs={...s.references},revealed=s.revealed;
  if(fields.includes(action)){const n=detent(action,value);if(n===null)return null;next[action]=n;if(wall(action))refs[action]=null;}
  else if(action==='swap'){[next.wallAC,next.wallBC]=[next.wallBC,next.wallAC];[refs.wallAC,refs.wallBC]=[refs.wallBC,refs.wallAC];}
  else if(action==='equal'){next.wallAC=next.wallBC=next.airC;refs.wallAC=refs.wallBC=null;}
  else if(action==='reference-a'||action==='reference-b'){
   if(!revealed||!allowed(s.q))return null;const k=action==='reference-a'?'wallAC':'wallBC';next[k]=s.q.dewC;refs[k]=s.q.dewC;
  }else if(action==='reveal')revealed=!revealed;else return null;
  const q=core.solve(next);if(!q.ok)return null;
  if(same(q,s.q)&&revealed===s.revealed&&Object.is(refs.wallAC,s.references.wallAC)&&Object.is(refs.wallBC,s.references.wallBC))return s;
  return make(q,revealed,refs);
 }
 function adjacent(s,k,d,thumb){
  if(!offDetent(s,k)||![-1,1].includes(d))return null;
  const n=setting(s.q,k),[lo,hi]=core.LIMITS[k],tick=d>0?Math.ceil(n*10):Math.floor(n*10),next=Math.max(lo,Math.min(hi,tick/10)),native=Math.max(lo,Math.min(hi,(Math.round(thumb*10)+d)/10));
  // Leave ordinary native arrows alone when they land on the true neighboring detent.
  return native===next&&native!==thumb?null:next;
 }
 let onsetKey='',onsetText='';
 function onset(s){const p=params(s.q),key=[p.airC,p.wallAC,p.wallBC].join('|');if(key===onsetKey)return onsetText;
  const [min,max]=core.LIMITS.rhPct,samples=new Map(),at=(percent,i)=>{if(!samples.has(percent))samples.set(percent,core.solve({...p,rhPct:percent}).cups);return samples.get(percent)[i].state==='droplets';};
  const first=i=>{if(at(min,i))return min+'% 已达';if(!at(max,i))return '滑块范围内未达';let low=min,high=max;while(high-low>1){const mid=Math.floor((low+high)/2);if(at(mid,i))high=mid;else low=mid;}return high+'%';};
  onsetKey=key;return onsetText='结露起点（按湿度滑块）：A '+first(0)+'；B '+first(1)+'。';
 }
 return Object.freeze({initial,allowed,propose,adjacent,onset});
}
function build({doc,host,logic,onAction}={}){
 if(!doc?.createElement||!host?.append||!logic||typeof onAction!=='function')return null;
 function node(tag,id,text){const n=doc.createElement(tag);if(id)n.id=id;if(text!=null)n.textContent=text;return n;}
 const panel=node('section','condensation-hall-parameters');panel.className='condensation-cup-parameters';panel.hidden=true;panel.setAttribute('aria-label','杯壁凝结实验参数');
 const header=node('div');header.className='cold-hall-heading';const status=node('output','cold-hall-status','等待同一画面'),dew=node('output','cold-hall-dew','');status.setAttribute('aria-live','polite');header.append(dew,status);
 const grid=node('div');grid.className='cold-hall-ranges';const inputs={},reads={};
 let displayed=logic.initial,shown=false,enabled=new Set(),currentReceipt=false,blockedView=false,sectionView=false;
 function text(n,v){v=String(v);if(n.textContent!==v)n.textContent=v;}
 function attr(n,k,v){v=String(v);if(n.getAttribute(k)!==v)n.setAttribute(k,v);}
 function setHidden(n,h){if(n.hidden!==h)n.hidden=h;}
 function disable(n,d){if(n.disabled!==d)n.disabled=d;}
 function value(n,v){v=String(v);if(n.value!==v)n.value=v;}
 for(const k of fields){
  const l=node('label'),title=node('span',null,names[k]),o=node('output','cold-hall-read-'+k),i=node('input','cold-hall-'+k);l.className='cold-hall-range';i.type='range';i.min=String(k==='rhPct'?20:k==='airC'?10:2);i.max=String(k==='rhPct'?100:36);i.step=k==='rhPct'?'1':'0.1';i.setAttribute('aria-label',names[k]);
  l.append(title,o,i);grid.append(l);inputs[k]=i;reads[k]=o;
  i.addEventListener('input',()=>{if(!enabled.has(k)||!onAction(k,i.value))paint(displayed,{shown,ready:currentReceipt,obscured:blockedView,enabled});});
  if(wall(k))i.addEventListener('keydown',e=>{if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!enabled.has(k))return;
   const d=e.key==='ArrowUp'||e.key==='ArrowRight'?1:e.key==='ArrowDown'||e.key==='ArrowLeft'?-1:0,adj=logic.adjacent(displayed,k,d,Number(i.value));if(adj===null)return;e.preventDefault();if(!onAction(k,adj))paint(displayed,{shown,ready:currentReceipt,obscured:blockedView,enabled});});
 }
 const results=node('div');results.className='cold-hall-results';const a=node('output','cold-hall-result-a'),b=node('output','cold-hall-result-b');results.append(a,b);
 const actions=node('div');actions.className='cold-hall-actions';const helperActions=node('div');helperActions.className='cold-hall-actions cold-hall-helper-actions';const buttons={};
 for(const [k,label,aria] of [['swap','交换','交换两杯壁温'],['equal','同室温','两杯都与室内同温'],['reference-a','A=露点','A 杯壁设为当前模型露点'],['reference-b','B=露点','B 杯壁设为当前模型露点'],['reveal','隐藏结果','隐藏或显示结果']]){
  const n=node('button','cold-hall-'+k,label),helper=k==='equal'||k.startsWith('reference-');n.type='button';n.setAttribute('aria-label',aria);n.addEventListener('click',()=>{if(!n.disabled&&shown&&currentReceipt&&(helper?details.open&&!details.hidden:!details.open||details.hidden))onAction(k);});buttons[k]=n;(helper?helperActions:actions).append(n);
 }
 const details=node('details','cold-hall-onset'),summary=node('summary',null,'辅助对照'),onset=node('output','cold-hall-onset-read');summary.setAttribute('aria-label','辅助对照：同室温、设为露点、湿度起点');details.append(summary,helperActions,onset);details.addEventListener('toggle',()=>paint(displayed,{shown,ready:currentReceipt,obscured:blockedView,section:sectionView,enabled}));
 panel.append(header,grid,results,actions,details);host.append(panel);
 function result(n,c,q){const threshold=c.state==='threshold',below=c.state==='droplets',mag=Math.abs(c.gapC),amount=(mag<.01?'<0.01':mag.toFixed(2))+' °C';
  const tie=c.state!=='threshold'&&c.wallC.toFixed(2)===q.dewC.toFixed(2),verdict=tie?(below?'略低于露点':'略高于露点'):labels[c.state];
  text(n,c.id+' '+verdict+(threshold?'':' · '+(below?'低 ':'高 ')+amount));attr(n,'data-state',c.state);attr(n,'aria-label',c.id+' 杯壁'+(threshold?'刚到露点':(below?'低于露点':'高于露点')+(mag<.01?'不到 0.01 °C':amount))+'，'+verdict);
 }
 function paint(s,{shown:see=false,ready=false,obscured=false,section=false,enabled:allow=[]}={}){
  displayed=s;shown=!!see;currentReceipt=!!(shown&&ready);blockedView=shown&&obscured||false;sectionView=!!section;enabled=new Set(allow);const visibleResult=currentReceipt&&s.revealed,q=s.q;
  setHidden(panel,!shown);attr(panel,'data-cold-ready',currentReceipt);
  for(const k of fields){const n=setting(q,k),off=offDetent(s,k),v=off?Math.round(n*10)/10:n,label=wall(k)?wallText(s,k):k==='rhPct'?n+'%':temp(n);
   value(inputs[k],v);text(reads[k],label);attr(inputs[k],'aria-valuetext',off?label+'，滑条位置 '+temp(v)+'，步长 0.1 °C':label);disable(inputs[k],!shown||!enabled.has(k));}
  for(const [k,n] of Object.entries(buttons))disable(n,!currentReceipt||k.startsWith('reference-')&&(!s.revealed||!logic.allowed(q)));
  text(buttons.reveal,s.revealed?'隐藏结果':'看结果');attr(buttons.reveal,'aria-pressed',s.revealed);
  text(dew,visibleResult?'露点 '+q.dewC.toFixed(2)+' °C':'');setHidden(dew,!visibleResult);
  const alias=visibleResult&&q.cups.some(c=>c.state!=='threshold'&&c.wallC.toFixed(2)===q.dewC.toFixed(2));
  text(status,!currentReceipt?(section?'剖面观察；返回双杯调整与记录':blockedView?(typeof blockedView==='string'?blockedView:'杯体被遮挡，转回观察'):'等待同一画面'):!s.revealed?'结果已隐藏':!logic.allowed(q)?'露点在壁温范围外':alias?'显示值四舍五入':'');setHidden(status,currentReceipt&&s.revealed&&logic.allowed(q)&&!alias);
  setHidden(results,!visibleResult);if(visibleResult){result(a,q.cups[0],q);result(b,q.cups[1],q);}else for(const n of [a,b]){text(n,'');n.removeAttribute('data-state');n.removeAttribute('aria-label');}
  // The existing disclosure borrows, rather than stacks over, the original
  // action row. Prediction may still use same-room temperature, but never
  // reveals the humidity onset or enables the exact dew-point shortcuts.
  const helpers=shown&&!sectionView;setHidden(details,!helpers);if(!helpers&&details.open)details.open=false;
  setHidden(actions,helpers&&details.open);setHidden(onset,!visibleResult);text(onset,visibleResult&&details.open?logic.onset(s):'');
 }
 paint(logic.initial);return Object.freeze({panel,actions,inputs,buttons,paint,dispose:()=>panel.remove()});
}
return Object.freeze({fields,params,same,create,build});
});
