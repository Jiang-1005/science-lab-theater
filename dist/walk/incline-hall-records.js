/* Session-only comparison of actual submitted virtual incline samples.
 * No predicted-before-release, invisible, running, duplicate or fabricated
 * measurement; no independent clock, source geometry or storage. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallRecords=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,limit=24,fields=F(['angle','mass','ms','mk','g']),names=F(['inclined-board-solid','box-body','release-handbar']);
const fmt=v=>Number.isFinite(v)?(v===0?'0':Math.abs(v)<.0005?v.toExponential(2):v.toFixed(3).replace(/\.?0+$/,'')):'—';
const units=F({angle:'deg',mass:'kg',ms:'1',mk:'1',g:'m/s²',t:'s',x:'m',v:'m/s',a:'m/s²',G:'N',N:'N',par:'N',fmax:'N',F:'N',net:'N'});
function eligible(s){
 const q=s?.solution;if(q?.ok!==true||s.measurement!==false||![s.sec,s.travel,s.velocity,q.a,q.G,q.N,q.par,q.fmax,q.F,q.net].every(Number.isFinite)||s.sec<0||s.travel<0||s.travel>2||s.sec>s.duration||s.velocity!==s.sec*q.a||s.travel!==Math.min(2,.5*q.a*s.sec*s.sec))return false;
 if(s.stage==='rest')return !q.slides&&s.sec===0&&s.travel===0&&s.velocity===0&&q.a===0&&q.net===0;
 if(s.stage==='paused')return q.slides&&s.sec>0&&s.travel>0&&s.velocity>0&&s.travel<2;
 if(s.stage==='end')return q.slides&&s.sec>0&&s.travel>=2-1e-9&&s.velocity>0;
 return false;
}
function key(s){return JSON.stringify([fields.map(k=>s.solution.paramsExact[k]),s.stage,s.sec,s.travel]);}
function create({d,parent,canRecord,witness,canOpen,onChange,returnFocus}={}){
 if(!d?.createElement||!parent?.append||typeof canRecord!=='function'||typeof witness!=='function'||typeof canOpen!=='function'||typeof onChange!=='function')return null;
 const el=(tag,id,t)=>{const n=d.createElement(tag);if(id)n.id=id;if(t!=null)n.textContent=t;return n;},put=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
 const root=el('div','incline-hall-records');root.hidden=true;const actions=el('div','incline-hall-record-actions'),journal=el('section','incline-hall-journal');journal.hidden=true;journal.setAttribute('aria-label','本次虚拟斜面模型对照');
 const btn=(id,t,act)=>{const n=el('button',id,t);n.type='button';n.addEventListener('click',()=>{if(!n.hidden&&!n.disabled)act();});return n;};
 const remember=btn('incline-hall-record','记一组',()=>rememberFrame()),toggle=btn('incline-hall-compare','对照 0',()=>openJournal());
 remember.setAttribute('aria-label','记录当前已提交的稳定虚拟模型数据');remember.title='松手后静止、下滑暂停或到达2米；须当前板、箱、挡杆全部可见';
 const note=el('small','incline-hall-record-message','');note.setAttribute('role','status');actions.append(remember,toggle,note);
 const head=el('div','incline-hall-journal-head'),title=el('strong',null,'本次模型对照'),clear=btn('incline-hall-record-clear','清空',()=>clearAll()),close=btn('incline-hall-record-close','关闭',()=>closeJournal(true));head.append(title,clear,close);
 const explain=el('small','incline-hall-journal-note','虚拟模型计算 · 非实测'),list=el('ol','incline-hall-record-list');journal.append(head,explain,list);root.append(actions,journal);parent.append(root);
 const rows=[];let open=false,visible=false,message='';
 function renderRows(){put(explain,rows.length?'虚拟模型计算 · 非实测':'暂无记录 · 虚拟模型计算');list.replaceChildren(...rows.map((r,i)=>{
   const p=r.paramsExact,n=el('li'),label=r.stage==='rest'?'静止':r.stage==='end'?'滑动 · 2 m末帧':'滑动 · 暂停';
   const h=el('strong',null,(i+1)+'. '+p.angle+'° · '+label);
   const setup=el('span',null,'m '+p.mass+' kg · μₛ '+p.ms+' · μₖ '+p.mk+' · g '+p.g+' m/s²');
   const timing=el('span',null,'t '+fmt(r.modelTimeSec)+' s · x '+fmt(r.displacementM)+' m · v '+fmt(r.velocityMps)+' m/s');
   const force=el('span',null,(r.slides?'滑动':'静')+'摩擦 '+fmt(r.frictionN)+' N · 合力 '+fmt(r.netN)+' N · a '+fmt(r.accelerationMps2)+' m/s²');
   const other=el('span',null,'G '+fmt(r.gravityN)+' N · N支 '+fmt(r.normalN)+' N · G∥ '+fmt(r.alongN)+' N · fₛ,max '+fmt(r.maxStaticN)+' N');
   n.append(h,setup,timing,force,other);return n;
 }));}
 function rememberFrame(){if(!visible||open||!canRecord())return false;const r=witness(),s=r?.sample,q=s?.solution;
   const weight=q?.paramsExact?.mass==='2'?'calibrated-ballast-1kg':q?.paramsExact?.mass==='3'?'calibrated-ballast-2kg':null,expected=weight?[...names,weight]:names;
   if(!r||r.measurement!==false||r.solution!==q||!eligible(s)||!Number.isSafeInteger(r.seq)||r.source?.length!==expected.length||!expected.every(n=>r.source.some(x=>x.name===n&&x.point?.length===3&&x.point.every(Number.isFinite)))){message='当前完整模型画面失效，请重试';sync(visible);return false;}
   const k=key(s);if(rows.some(x=>x.key===k)){message='此组读数已记';sync(visible);return false;}
   if(rows.length>=limit){message='已满24组；先清空再记';sync(visible);return false;}
   const row=F({key:k,model:'original-virtual-incline',observation:'model-computed',measurement:false,source:s,solution:q,paramsExact:q.paramsExact,stage:s.stage,slides:q.slides,comparison:q.comparison,
     modelTimeSec:s.sec,displacementM:s.travel,velocityMps:s.velocity,accelerationMps2:q.a,gravityN:q.G,normalN:q.N,alongN:q.par,maxStaticN:q.fmax,frictionN:q.F,netN:q.net,criticalAngleDeg:q.critical,
     submittedFrame:r.seq,visualSource:F(r.source.map(v=>F({name:v.name,point:F([...v.point])}))),units});
   rows.push(row);renderRows();message='已记 '+rows.length+' 组';sync(visible);return true;}
 function openJournal(){if(open||!visible||!rows.length||!canOpen())return false;open=true;message='';renderRows();onChange();sync(visible);close.focus?.({preventScroll:true});return true;}
 function closeJournal(notify=false){if(!open)return false;open=false;message='';if(notify){onChange();returnFocus?.();}sync(visible);return true;}
 function clearAll(){if(!open||!visible||!rows.length)return false;rows.length=0;renderRows();message='已清空';onChange();sync(visible);return true;}
 function sync(show){visible=!!show;if(!visible)open=false;root.hidden=!visible;actions.hidden=open;journal.hidden=!open;
   remember.disabled=!visible||open||!canRecord();toggle.disabled=!visible||open||!rows.length||!canOpen();clear.disabled=!open||!rows.length;close.disabled=!open;
   put(toggle,'对照 '+rows.length);put(note,message);toggle.setAttribute('aria-expanded',String(open));}
 return F({root,sync,close:closeJournal,get open(){return open;},get rows(){return F([...rows]);}});
}
return F({create,eligible});
});
