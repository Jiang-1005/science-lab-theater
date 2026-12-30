/* Compact teaching controls of the original virtual incline timeline.
 * Current force/time readings are only shown for the host's actual
 * submitted source frame. No recording or synthetic observations. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallMotionControls=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,labels=F({ready:'松手',run:'暂停',paused:'继续',rest:'再试',end:'重播'}),states=F({ready:'锁止 · 待松手',run:'正在下滑',paused:'模型暂停',rest:'松手后静止',end:'到达 2 m'});
const fmt=v=>Number.isFinite(v)?(v===0?'0':Math.abs(v)<.0005?v.toExponential(2):v.toFixed(3).replace(/\.?0+$/,'')):'—';
function create({d,parent,actionsHost=null,sample,command,can}={}){
 if(!d?.createElement||!parent?.append||actionsHost&&!actionsHost.append||typeof sample!=='function'||typeof command!=='function'||typeof can!=='function')return null;
 const el=(tag,id,text)=>{const n=d.createElement(tag);if(id)n.id=id;if(text!=null)n.textContent=text;return n;},put=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
 const root=el('div','incline-hall-motion');root.hidden=true;
 const row=el('div','incline-hall-motion-actions');
 const button=(id,s,kind)=>{const n=el('button',id,s);n.type='button';n.addEventListener('click',()=>{if(!n.disabled&&!n.hidden)command(kind);});row.append(n);return n;};
 const toggle=button('incline-hall-release','松手','toggle'),speed=button('incline-hall-speed','½×','speed'),reset=button('incline-hall-repeat','重做','reset');
 toggle.setAttribute('aria-label','松手或暂停当前虚拟木箱');speed.setAttribute('aria-label','模型时钟半倍速或一倍速');reset.setAttribute('aria-label','同一组参数重新锁止');
 let seekDraft=null;const seek=el('input','incline-hall-progress');seek.type='range';seek.min='0';seek.max='1000';seek.step='1';seek.value='0';seek.setAttribute('aria-label','松手后模型运动进度');
 seek.addEventListener('input',()=>{const accepted=!seek.disabled&&command('seek',Number(seek.value));if(accepted)seekDraft=seek.value;else seek.value=seekDraft??progress(sample());});row.append(seek);
 const tele=el('output','incline-hall-telemetry','—'),force=el('output','incline-hall-live-force','—'),state=el('small','incline-hall-clock-state','');
 // Optional local panel rail: the same controls retain their original listeners.
 if(actionsHost){row.hidden=true;actionsHost.append(row);root.append(state,tele,force);}else root.append(row,state,tele,force);parent.append(root);
 const progress=s=>String(s.duration?Math.round(s.sec/s.duration*1000):0);
 let displayed=null;
 const telemetry=s=>'t '+fmt(s.sec)+' s · v '+fmt(s.velocity)+' m/s · x '+fmt(s.travel)+' m';
 function forceText(s){const q=s.solution;return s.stage==='ready'?(q.paramsExact.ms==='0'?'挡杆推力 R ':'沿面约束合力 ')+fmt(q.par)+' N · 当前 a 0 m/s²':(q.slides?'滑动摩擦 f ':'静摩擦 f ')+fmt(q.F)+' N · 合力 '+fmt(q.net)+' N · a '+fmt(q.a)+' m/s²';}
 function current(s){return !!s&&displayed===s&&!root.hidden&&tele.textContent===telemetry(s)&&force.textContent===forceText(s)&&state.textContent===states[s.stage];}
 function sync(visible,observed,pending){const s=sample(),q=s.solution;root.hidden=!visible;if(actionsHost)row.hidden=!visible;
   put(toggle,labels[s.stage]);put(speed,s.rate===.5?'½×':'1×');if(pending!=='seek'){seekDraft=null;seek.value=progress(s);}else if(seekDraft!==null)seek.value=seekDraft;
   speed.setAttribute('aria-pressed',String(s.rate===.5));seek.setAttribute('aria-valuetext',fmt(s.sec)+' 秒 / '+fmt(s.duration)+' 秒');
   toggle.disabled=!visible||!can('toggle');speed.disabled=!visible||!can('speed');reset.disabled=!visible||!can('reset');seek.disabled=!visible||!can('seek');
   displayed=visible&&observed&&!pending?s:null;if(!visible)return;put(state,pending?'等待模型画面':observed?states[s.stage]:s.stage==='run'?'画面受挡 · 模型时钟停驻':'等待当前模型画面');
   put(tele,observed?telemetry(s):'—');
   put(force,observed?forceText(s):'—');
 }
 return F({root,sync,current});
}
return F({create});
});
