'use strict';
(() => {
const $ = id => document.getElementById(id);
const catalog = window.SciencePlazaCatalog;
const content = $('results');
if (!catalog || !Array.isArray(catalog.items)) {
  content.textContent = '实验目录暂未载入。仍可从原教具首页进入。';
  $('map-hint').textContent='原教具首页仍可用';
  return;
}
const labels = {primary:'小学',middle:'初中',high:'高中',physics:'物理',chemistry:'化学',biology:'生物',science:'科学',math:'数学',technology:'技术',earth:'地球与空间',astronomy:'天文',geography:'地理',information:'信息科技'};
const gradeNames = ['','一年级','二年级','三年级','四年级','五年级','六年级','七年级','八年级','九年级','高一','高二','高三'];
const ranges = {primary:[1,2,3,4,5,6],middle:[7,8,9],high:[10,11,12]};
const typeNames = {experiment:'实验',workshop:'工作台',transfer:'应用练习',demonstration:'互动演示','guided-activity':'引导演练'};
const values = xs=>Array.isArray(xs)?xs:Object.entries(xs||{}).map(([id,x])=>typeof x==='string'?{id,label:x}:{id,...x});
const named = r => r?.label || r?.name || r?.title || labels[r?.id] || r?.id;
const idOf = r => typeof r==='string'?r:r?.id??r?.key;
const filterStage = s=>s==='junior'?'middle':s==='senior'?'high':s;
const subjects = values(catalog.subjects).map(x=>({id:idOf(x),label:typeof x==='string'?(labels[x]||x):named(x)})).filter(x=>x.id&&x.label);
const stages = ['primary','middle','high'];
const entries = catalog.items.filter(x=>x?.id&&x?.title&&typeof x.href==='string'&&/^\/(?!\/)/.test(x.href)&&!/^\/plaza(?:\/|$)/.test(x.href));
const byId = new Map(entries.map(x=>[x.id,x]));
const subjLabels = new Map(subjects.map(x=>[x.id,x.label]));
const readLabel = key=>subjLabels.get(key)||labels[key]||key||'跨学科';
const placementList=x=>Array.isArray(x.placements)&&x.placements.length?x.placements:[x];
const allSubjects = x=>[...new Set([x.subject,...(x.subjects||[]),...placementList(x).map(p=>p.subject)].map(idOf).filter(Boolean))];
const stageSet = x=>[...new Set([x.stage,...(x.stages||[]),...placementList(x).flatMap(p=>[p.stage,...(p.stages||[])])].flat().map(idOf).map(filterStage).filter(Boolean))];
const gradesFor = x=>[...new Set((x.grades||[]).map(Number).filter(g=>g>=1&&g<=12))].sort((a,b)=>a-b);
const placementMatch=(p,u)=>{
  const ps=[p.stage,...(p.stages||[])].map(idOf).map(filterStage).filter(Boolean);
  const pg=gradesFor(p);
  if(u.stage&&!(ps.includes(u.stage)||pg.some(g=>ranges[u.stage]?.includes(g))))return false;
  if(u.grade&&!(pg.includes(u.grade)||(!pg.length&&ps.includes(u.stage))))return false;
  return true;
};
const searchLower=value=>value.toLocaleLowerCase('zh-CN');
const searchWords=value=>{const q=searchLower(value.trim());return q?q.split(/\s+/):[];};
const curricularWords=new Set([...subjects.map(s=>s.label),...stages.map(s=>labels[s]),...gradeNames.slice(1)].map(searchLower));
function matchedTextPlacement(x,words,scope){
  const topic=searchLower([x.title,x.description,x.summary,x.keywords,x.tags,x.aliases].flat().filter(Boolean).join(' '));
  return placementList(x).find(p=>{
    if((scope.subject&&idOf(p.subject)!==scope.subject)||!placementMatch(p,scope))return false;
    const pg=gradesFor(p), ps=[p.stage,...(p.stages||[]),...pg.map(gradeScope)].map(idOf).map(filterStage);
    const terms=[readLabel(idOf(p.subject)),...ps.map(s=>labels[s]),...pg.filter(g=>!scope.grade||g===scope.grade).map(g=>gradeNames[g])].filter(Boolean).map(searchLower);
    const haystack=[topic,...terms].join(' ');
    // Every curricular term must come from this same eligible placement, not an alias or another school.
    return words.every(w=>curricularWords.has(w)?terms.includes(w):haystack.includes(w));
  });
}
const state={stage:'',grade:0,subject:'',q:'',lab:''};
let searchCache=null;
// Use the same authored placement and natural-language search as the
// in-hall directory. The plaza's independent academic-stage filter is
// an additional restriction, not a new textbook-year assertion.
function sharedSearch(){
 const api=window.ScienceWalkCatalog;
 if(typeof api?.findWithPlacements!=='function')return null;
 const key=JSON.stringify([state.stage,state.grade,state.subject,state.q]);
 if(searchCache?.key===key)return searchCache;
 const items=entries.map(item=>({...item,placements:placementList(item).filter(p=>placementMatch(p,{stage:state.stage,grade:0}))})).filter(item=>item.placements.length);
 const rows=api.findWithPlacements({...catalog,items},state.subject,state.grade,state.q).map(r=>({item:byId.get(r.item.id),placement:r.placement})).filter(r=>r.item);
 return searchCache={key,rows,byId:new Map(rows.map(r=>[r.item.id,r.placement]))};
}
function resultEntries(){
 const found=sharedSearch();
 return found?found.rows.map(r=>r.item):entries.filter(matching);
}
let widget=null,lastTrigger=null,lastTriggerId='', frame=null,currentFrameId='', frameToken=0,lastMapKey=null;
const dialog=$('lab'), wrap=$('lab-wrap'), pendingLabCloses=[];
let modalOpening=null;
function noteLabClose(){
 if(!modalOpening||modalOpening.closing)return;
 modalOpening.closing=true;pendingLabCloses.push(modalOpening);
}
function node(tag,cls,value){const o=document.createElement(tag);if(cls)o.className=cls;if(value!=null)o.textContent=value;return o;}
function opts(sel,rows,current){sel.replaceChildren(...rows.map(([v,t])=>{const o=node('option','',t);o.value=v;return o;}));sel.value=String(current);}
function gradeScope(g){return g<=6?'primary':g<=9?'middle':'high';}
function urlState(){
  const p=new URLSearchParams(location.search);
  let s=filterStage(p.get('stage')),g=Number(p.get('grade'));
  if(!Number.isInteger(g)||g<1||g>12)g=0;
  if(g)s=gradeScope(g);
  return {stage:stages.includes(s)?s:'',grade:g,subject:subjects.some(x=>x.id===p.get('subject'))?p.get('subject'):'',q:(p.get('q')||'').slice(0,120),lab:byId.has(p.get('lab'))?p.get('lab'):''};
}
function urlFor(lab=state.lab){
 const url=new URL(location.href);url.search='';
 for(const [key,value] of Object.entries({...state,lab}))if(value)url.searchParams.set(key,value);
 return url.pathname+url.search;
}
function canonicalPath(pathname){
 const clean=pathname.replace(/\/+$/,'');
 return clean.replace(/\/index(?:\.html)?$/,'').replace(/\.html$/,'')||'/';
}
function update(next){
 Object.assign(state,next);if(state.grade)state.stage=gradeScope(state.grade);
 history.replaceState(history.state,'',urlFor());render(true);
}
function cardMeta(x,primaryOnly=false){
 const placements=placementList(x),base=primaryOnly?placements[0]:x;
 const ps=stageSet(base),gs=gradesFor(base),kind=x.kindLabel||typeNames[x.kind]||'互动教具';
 const words=primaryOnly?[]:searchWords(state.q);
 const current=primaryOnly?base:sharedSearch()?.byId.get(x.id)??(words.length?matchedTextPlacement(x,words,state):
   placements.find(p=>(!state.subject||idOf(p.subject)===state.subject)&&placementMatch(p,state)));
 const display=current?.gradeLabel||(gs.length?(gs.length>3?ps.map(x=>labels[x]).filter(Boolean).join(' · '):gs.map(g=>gradeNames[g]).join('、')):ps.map(s=>labels[s]).filter(Boolean).join(' · '));
 return [readLabel(idOf(current?.subject)||idOf(x.subject)),display,kind].filter(Boolean).join(' · ');
}
function matching(x){
 const found=sharedSearch();if(found)return found.byId.has(x.id);
 if(state.subject&&!allSubjects(x).includes(state.subject))return false;
 if(state.stage||state.grade){
  const ps=placementList(x);
  const scoped=state.subject?ps.filter(p=>idOf(p.subject)===state.subject):ps;
  const checked=scoped.length?scoped:ps;
  if(!checked.some(p=>placementMatch(p,state)))return false;
 }
 const words=searchWords(state.q);
 return !words.length||!!matchedTextPlacement(x,words,state);
}
function filterButton(str,active,fn,wrap){
 const b=node('button','',str);b.type='button';b.setAttribute('aria-pressed',String(active));b.onclick=fn;wrap.append(b);return b;
}
function chooseMap(target){
 if(!target)return;
 if(target.type==='stage')update({stage:filterStage(target.id),grade:0,subject:'',q:''});
 if(target.type==='subject')update({subject:target.id,q:''});
 $('directory-title').focus({preventScroll:true});
 if(matchMedia('(max-width:800px)').matches)$('directory-title').scrollIntoView({block:'start'});
}
function render(resetList=false){
 const list=resultEntries();
 opts($('stage-filter'),[['','全部学段'],...stages.map(x=>[x,labels[x]])],state.stage);
 const grades=state.stage?ranges[state.stage]:gradeNames.map((_,i)=>i).slice(1);
 opts($('grade-filter'),[[0,'全部年级'],...grades.map(g=>[g,gradeNames[g]])],state.grade);
 if($('query').value!==state.q)$('query').value=state.q;
 $('clear').hidden=!state.q;$('grade-note').hidden=!state.grade;
 const group=$('subject-filter'), oldFocus=group.contains(document.activeElement)?document.activeElement?.textContent:null;
 group.replaceChildren();
 filterButton('全部学科',!state.subject,()=>update({subject:''}),group);
 for(const x of subjects.filter(s=>entries.some(e=>allSubjects(e).includes(s.id))))
   filterButton(x.label,state.subject===x.id,()=>update({subject:x.id}),group);
 if(oldFocus)[...group.children].find(b=>b.textContent===oldFocus)?.focus({preventScroll:true});
 const roads=$('map-stages'), roadFocus=roads.contains(document.activeElement)?document.activeElement?.textContent:null;
 roads.replaceChildren();
 for(const id of stages)filterButton(labels[id],state.stage===id,()=>chooseMap({type:'stage',id}),roads);
 if(roadFocus)[...roads.children].find(b=>b.textContent===roadFocus)?.focus({preventScroll:true});
 $('result-count').textContent=list.length+' 项';
 const frag=document.createDocumentFragment();
 if(!list.length){
   const msg=node('p','empty','这个组合下没有匹配的教具。试试换一个学科，或清掉筛选。');
   const btn=node('button','', '清除筛选');btn.type='button';btn.onclick=()=>{update({stage:'',grade:0,subject:'',q:''});$('directory-title').focus({preventScroll:true});};msg.append(' ',btn);frag.append(msg);
 }
 for(const x of list){
  const item=node('article','experiment');const left=node('div');
  left.append(node('div','experiment-title',x.title),node('div','experiment-meta',cardMeta(x)));
  const enter=node('button','','进入');enter.type='button';enter.dataset.labId=x.id;enter.setAttribute('aria-label','进入'+x.title);enter.addEventListener('click',()=>openLab(x,enter,true));item.append(left,enter);frag.append(item);
 }
 content.replaceChildren(frag);if(resetList)content.scrollTop=0;
 syncMap();
}
function syncMap(){
 const type=state.subject?'subject':state.stage?'stage':'all',id=state.subject||state.stage;
 const key=type+':'+id;
 if(!widget||key===lastMapKey)return;
 lastMapKey=key;
 if(id)widget.focus?.({type,id});
 else widget.reset?.();
}
function openLab(x,trigger,change,keepSwitcher=false){
 if(!x)return;
 if(trigger){lastTrigger=trigger;lastTriggerId=x.id;}
 state.lab=x.id;
 if(change){
   const base=urlFor(''),entry={plazaLab:true,plazaBase:base};
   if(history.state?.plazaReusable&&history.state.plazaBase===base)history.replaceState(entry,'',urlFor());
   else history.pushState(entry,'',urlFor());
 }
 const group=resultEntries();
 const inGroup=group.includes(x);
 $('lab-title').textContent=x.title;$('lab-path').textContent=cardMeta(x,!inGroup);$('direct-lab').href=x.href;
 opts($('lab-switch'),[[x.id,'同组实验'],...(inGroup?group.filter(item=>item.id!==x.id).map(item=>[item.id,item.title]):[])],x.id);
 $('lab-switch').hidden=!inGroup||group.length<2;
 let changedChild=false;
 if(frame&&currentFrameId===x.id){
   try{const actual=frame.contentWindow.location;const expected=new URL(x.href,location.origin);if(actual.href!=='about:blank')changedChild=actual.origin!==expected.origin||canonicalPath(actual.pathname)!==canonicalPath(expected.pathname)||actual.search!==expected.search;}catch(_){changedChild=true;}
 }
 if(!frame||currentFrameId!==x.id||changedChild){
   frameToken++;const ticket=frameToken;
   const hint=node('p','frame-note','正在打开原教具…');hint.setAttribute('role','status');
   frame=node('iframe');frame.title=x.title;frame.allow='fullscreen';frame.referrerPolicy='same-origin';frame.src=x.href;
   frame.addEventListener('load',()=>{
     if(ticket!==frameToken)return;
     hint.remove();
     const doc=frame.contentDocument;
     if(!doc)return;
     doc.addEventListener('click',event=>{
       if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
       const link=event.target?.closest?.('a[href]');
       if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
       const target=new URL(link.href), here=new URL(doc.URL);
       if(!['http:','https:'].includes(target.protocol))return;
       if(target.origin===here.origin&&canonicalPath(target.pathname)===canonicalPath(here.pathname)&&target.search===here.search)return;
       const next=target.origin===location.origin&&entries.find(item=>{
         const entry=new URL(item.href,location.origin);
         return canonicalPath(entry.pathname)===canonicalPath(target.pathname)&&entry.search===target.search;
       });
       if(next){
         event.preventDefault();
         state.lab=next.id;
         history.replaceState(history.state,'',urlFor());
         openLab(next,null,false);
       }else{
         link.target='_blank';link.rel='noopener noreferrer';
       }
     });
   });wrap.replaceChildren(hint,frame);
   currentFrameId=x.id;
 }
 const wasOpen=dialog.open;
 if(!wasOpen){
   noteLabClose(); // An earlier native close may still be queued on this same dialog.
   dialog.showModal();modalOpening={closing:false};
 }
 widget?.setActive?.(false);
 if(keepSwitcher&&wasOpen&&!$('lab-switch').hidden)$('lab-switch').focus({preventScroll:true});
 else $('close-lab').focus({preventScroll:true});
}
function hideLab(){
 // Stop audio through the instrument's existing stop control; retain its settings and the live frame.
 try{
   if(frame&&canonicalPath(frame.contentWindow.location.pathname)==='/acoustics/sound-wave-lab'){
     const stop=frame.contentDocument.getElementById('sw-stop');
     if(stop&&!stop.disabled)stop.click();
   }
 }catch(_){}
 if(dialog.open){noteLabClose();dialog.close();}
 widget?.setActive?.(true);
 const fallbackTrigger=lastTriggerId?[...content.querySelectorAll('button[data-lab-id]')].find(b=>b.dataset.labId===lastTriggerId):null;
 (lastTrigger?.isConnected?lastTrigger:fallbackTrigger||$('directory-title')).focus({preventScroll:true});
}
function exitLab(){
 if(!state.lab)return;
 const base=history.state?.plazaBase;
 state.lab='';history.replaceState(base?{plazaReusable:true,plazaBase:base}:null,'',urlFor());hideLab();
}
$('close-lab').onclick=exitLab;
$('lab-switch').onchange=e=>{
 const x=byId.get(e.target.value);if(!x||x.id===state.lab)return;
 state.lab=x.id;history.replaceState(history.state,'',urlFor());openLab(x,null,false,true);
};
dialog.addEventListener('cancel',e=>{e.preventDefault();exitLab();});
dialog.addEventListener('close',()=>{
 // The event names the retained dialog, not the opening that produced it.
 if(!dialog.open)noteLabClose();
 const closed=pendingLabCloses.shift();
 if(!closed||closed!==modalOpening||dialog.open)return;
 modalOpening=null;
 if(state.lab)exitLab();
});
addEventListener('popstate',()=>{Object.assign(state,urlState());render();if(state.lab)openLab(byId.get(state.lab),null,false);else hideLab();});
$('query').oninput=e=>update({q:e.target.value.slice(0,120)});
$('clear').onclick=()=>{update({q:''});$('query').focus();};
$('stage-filter').onchange=e=>update({stage:e.target.value,grade:0});
$('grade-filter').onchange=e=>update({grade:Number(e.target.value)});
$('reset-view').onclick=()=>widget?.reset?.();
function fallback(){
 $('campus-canvas').style.visibility='hidden';$('map-fallback').hidden=false;$('reset-view').hidden=true;
 $('map-hint').textContent='点学科馆进入';
 const w=$('map-fallback');w.replaceChildren();
 for(const x of subjects.filter(s=>entries.some(e=>allSubjects(e).includes(s.id))))
   filterButton(x.label,false,()=>chooseMap({type:'subject',id:x.id}),w);
}
Object.assign(state,urlState());render();
try{
 const ids=subjects.filter(s=>entries.some(e=>allSubjects(e).includes(s.id))).map(s=>s.id);
 widget=window.SciencePlazaStage?.create($('campus-canvas'),{subjectIds:ids,stageIds:stages,document,touchAction:'pan-y',labels:Object.fromEntries([...Object.entries(labels),...subjLabels]),onSelect:chooseMap,onReady:()=>{$('campus-canvas').style.visibility='';$('map-fallback').hidden=true;$('map-hint').textContent='拖动转视角，点馆找实验';$('reset-view').hidden=false;},onError:fallback})||null;
 if(!widget||widget.available===false)fallback();else syncMap();
}catch(_){fallback();}
if(state.lab)openLab(byId.get(state.lab),null,false);
})();
