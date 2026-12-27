/* Hands-on science hall controls. Readings come from the original model. */
(function(g){
'use strict';
function build({parent,onAction,onExitFocus,core=g.DayShadowCore,evidence=g.DayShadowEvidence}={}){
 if(!parent?.ownerDocument||typeof onAction!=='function'||typeof core?.solve!=='function'||typeof evidence?.reading!=='function')return null;
 const d=parent.ownerDocument,fields={},keys=['latitudeDeg','rodCm','minutes'],dirty=new Set();
 let q=core.solve(core.DEFAULTS),issue=null,looking=false,available=false,returning=false,layoutBlocked=false,focusFrom=null,playReady=false,playing=false;
 const node=(tag,cls,txt)=>{const e=d.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
 const button=(txt)=>{const e=node('button','',txt);e.type='button';return e;};
 const text=(e,txt)=>{if(e.textContent!==txt)e.textContent=txt;};
 const el=node('section','day-shadow-hall-controls');el.hidden=true;el.setAttribute('aria-label','日影操作');
 const clock=node('div','day-shadow-hall-clock'),form=node('form','day-shadow-hall-setup');
 form.id='day-shadow-hall-setup';form.hidden=true;form.setAttribute('novalidate','');
 const label=node('label'),caption=node('span','day-shadow-hall-time-caption','地方真太阳时'),timeText=node('output'),t=node('input');
 t.type='range';[t.min,t.max]=core.LIMITS.minutes.map(String);t.step='1';t.setAttribute('aria-label','地方真太阳时');
 caption.append(timeText);label.append(caption,t);clock.append(label);
 const shortcuts=[540,720,900].map(v=>{
   const title=String(v/60).padStart(2,'0')+':00',b=button(title);
   b.setAttribute('aria-label','地方真太阳时 '+title);b.addEventListener('click',()=>time(v));clock.append(b);return [b,v];
 });
 const play=button('播放');play.hidden=true;play.disabled=true;play.setAttribute('data-day-play','');play.setAttribute('aria-label','播放日影的地方真太阳时');clock.append(play);
 const conditions=button('条件');conditions.setAttribute('aria-controls',form.id);conditions.setAttribute('aria-expanded','false');
 const inspect=button('看刻度');inspect.className='day-shadow-inspect-action';inspect.hidden=true;
 const actions=node('div','day-shadow-hall-actions');actions.append(conditions,inspect);
 const out=node('output','day-shadow-hall-results'),read=node('span'),scope=node('span');
 out.id='day-shadow-hall-results';out.setAttribute('role','status');out.setAttribute('aria-atomic','true');out.append(read,scope);
 const apply=button('应用');apply.type='submit';
 const footer=node('div','day-shadow-hall-footer');footer.append(out,actions);
 function write(k){const i=fields[k];const v=k==='minutes'?q.timeLabel:String(q.params[k]);if(i.value!==v)i.value=v;dirty.delete(k);}
 function field(k,title,name){
   const l=node('label'),i=node('input');
   if(k==='minutes'){l.className='day-shadow-hall-exact-time';i.type='time';i.min='08:00';i.max='16:00';i.step='60';}
   else{i.type='number';i.inputMode='numeric';[i.min,i.max]=core.LIMITS[k].map(String);i.step='1';}
   i.setAttribute('aria-label',name);i.setAttribute('data-day-shadow-field',k);fields[k]=i;
   i.addEventListener('input',()=>{dirty.add(k);if(issue?.field===k)mark(null);});
   write(k);l.append(node('span','',title),i);return l;
 }
 form.append(field('latitudeDeg','北纬 °','北纬，度'),field('rodCm','杆高 cm','杆高，厘米'),field('minutes','真太阳时','地方真太阳时，整分钟'),apply);
 el.append(clock,footer,form);parent.append(el);
 function paint(){
   const p=q.params,r=evidence.reading(q),timeValue=String(p.minutes);
   if(t.value!==timeValue)t.value=timeValue;
   text(timeText,q.timeLabel);t.setAttribute('aria-valuetext',q.timeLabel);
   for(const [b,m] of shortcuts)b.setAttribute('aria-pressed',String(p.minutes===m));
   conditions.setAttribute('aria-label','条件：北纬 '+p.latitudeDeg+'°，杆高 '+p.rodCm+' 厘米，地方真太阳时 '+q.timeLabel);
   text(read,issue?.message||'影长 '+r.length+' cm · '+r.direction);
   text(scope,issue?'':'太阳高度 '+r.altitude+'° · 春分/秋分');
 }
 function mark(next){
   if(fields[issue?.field]){fields[issue.field].removeAttribute('aria-invalid');fields[issue.field].removeAttribute('aria-describedby');}
   issue=next;
   if(fields[issue?.field]){fields[issue.field].setAttribute('aria-invalid','true');fields[issue.field].setAttribute('aria-describedby',out.id);}
   paint();
 }
 function time(minutes){
   if(playing)onAction('play-stop');
   const v=core.solve({...q.params,minutes});if(!v.ok){mark(v);return;}
   mark(null);if(v.params.minutes!==q.params.minutes)onAction('minutes',v.params.minutes);
 }
 function toggle(open,focus=false){
   if(!open&&focus&&form.contains(d.activeElement))conditions.focus({preventScroll:true});
   for(const k of keys)write(k);
   form.hidden=!open;clock.hidden=open;conditions.setAttribute('aria-expanded',String(open));mark(null);
   if(open&&focus)fields.latitudeDeg.focus({preventScroll:true});
 }
 function syncPlay(){
   const show=looking&&!layoutBlocked;
   play.hidden=!show;play.disabled=!show||!playing&&!playReady;
   clock.classList.toggle('day-shadow-hall-clock-with-play',show);
   text(play,playing?'暂停':'播放');play.setAttribute('aria-pressed',String(playing));
   play.setAttribute('aria-label',playing?'暂停日影，保留最后已呈现时刻':'播放日影的地方真太阳时');
 }
 function setPlayback({available=false,running=false}={}){
   const a=available===true,b=running===true;if(a===playReady&&b===playing)return;playReady=a;playing=b;syncPlay();
 }
 function syncLook(){
   inspect.hidden=!available;
   text(inspect,looking?'回原位':'看刻度');
   inspect.disabled=layoutBlocked;
   inspect.title=layoutBlocked?'当前操作区遮住实验台，收起条件或扩大窗口后再看刻度。':'近看后可按住铜杆上下拖动调高度，拖空白处环看。';
   inspect.setAttribute('aria-label',layoutBlocked?'当前可见区域不足，收起条件或扩大窗口后看刻度':looking?'返回日影台原视角':'近看日影台的实际刻度');
   if(returning||layoutBlocked)inspect.setAttribute('aria-disabled','true');else inspect.removeAttribute('aria-disabled');
   syncPlay();
 }
 function setInspection({available:a,active,blocked=false}){
   const restore=available&&a&&looking&&!active&&!blocked&&returning&&focusFrom===d.activeElement;
   available=a===true;layoutBlocked=available&&blocked===true;looking=active===true&&!layoutBlocked;
   if(!available||!looking){returning=false;focusFrom=null;}
   syncLook();if(restore&&!el.hidden&&!inspect.hidden)inspect.focus({preventScroll:true});
 }
 function backInspection(){
   if(el.hidden||!available||!looking)return false;
   if(returning)return true;
   returning=true;focusFrom=d.activeElement;syncLook();
   if(onAction('inspect',false)===true)return true;
   returning=false;focusFrom=null;syncLook();return false;
 }
 // The rod uses exactly the original action/solver path. Never overwrite an
 // open conditions draft or edit while the near camera is returning.
 function rodReady(){return !el.hidden&&available&&looking&&!returning&&!layoutBlocked&&form.hidden&&!issue;}
 function adjustRod(height){
   if(!rodReady()||!Number.isInteger(height)||height<core.LIMITS.rodCm[0]||height>core.LIMITS.rodCm[1])return false;
   if(q.params.rodCm!==height)onAction('rodCm',height);
   return q.params.rodCm===height;
 }
 inspect.title='近看后可按住铜杆上下拖动调高度，拖空白处环看。';
 inspect.addEventListener('click',()=>{if(el.hidden||!available||layoutBlocked)return;if(looking)backInspection();else onAction('inspect',true);});
 play.addEventListener('click',()=>{if(!play.hidden&&!play.disabled&&rodReady())onAction('play');});
 conditions.addEventListener('click',()=>{if(playing)onAction('play-stop');toggle(form.hidden,true);});
 for(const type of ['input','change'])t.addEventListener(type,()=>time(t.value));
 form.addEventListener('submit',e=>{
   e.preventDefault();const parsed=/^(\d{2}):([0-5]\d)$/.exec(fields.minutes.value),minutes=parsed?Number(parsed[1])*60+Number(parsed[2]):NaN;
   const next=core.solve({...q.params,latitudeDeg:fields.latitudeDeg.value,rodCm:fields.rodCm.value,minutes});
   if(!next.ok){mark(next);fields[next.field]?.focus({preventScroll:true});return;}
   const {latitudeDeg,rodCm,minutes:chosen}=next.params;
   if(keys.some(k=>next.params[k]!==q.params[k]))onAction('conditions',{latitudeDeg,rodCm,minutes:chosen});
   if(keys.some(k=>next.params[k]!==q.params[k])){mark({message:'条件未应用。'});return;}
   toggle(false,true);
 });
 el.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.key!=='Escape')return;
   if(!form.hidden){e.preventDefault();e.stopPropagation();toggle(false,true);}
   else if(backInspection()){e.preventDefault();e.stopPropagation();}
   else if(e.target===t){e.preventDefault();e.stopPropagation();onExitFocus?.();}
 });
 el.addEventListener('focusout',e=>{if(!form.hidden&&e.relatedTarget&&!el.contains(e.relatedTarget))toggle(false);});
 function update(snapshot){
   const next=snapshot?.ok?snapshot:snapshot?.solution;if(!next?.ok)return false;
   const old=q;q=next;for(const k of keys)if(!dirty.has(k)||old.params[k]!==next.params[k])write(k);paint();return true;
 }
 paint();syncLook();
 return {element:el,update,setInspection,backInspection,rodReady,adjustRod,setPlayback,isPlaying:()=>playing,setVisible(v){if(!v){setPlayback();toggle(false);setInspection({available:false,active:false});}el.hidden=!v;}};
}
const api=Object.freeze({build});
if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceDayShadowHallControls=api;
})(globalThis);
