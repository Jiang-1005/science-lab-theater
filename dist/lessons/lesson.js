'use strict';
(() => {
const lessons=new Set(['optics','mechanics','circuit','chemistry','crystal','molecules']), panels=['predict','experiment','receipt','transfer'];
const $=id=>document.getElementById(id), n=(tag,text)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;return x};
const query=new URLSearchParams(location.search), file=query.get('id')??'optics', guided=query.get('mode')==='guided';
const benchNames={optics:'光具座',mechanics:'自由力学实验台',circuit:'直流电路台',chemistry:'酸碱平衡台',crystal:'晶胞模型',molecules:'分子对照台'};
// Hide only duplicate navigation in the embedded view, never native apparatus controls.
const duplicateNav={
 optics:'.mast, footer a',
 mechanics:'.mast a',
 circuit:'.mast a.back',
 chemistry:'.site-top a, footer a',
 crystal:'.studio-back, .lab-nav',
 molecules:'.workshop-home, .lab-nav'
};
const frame=$('lab'), answerLetters='ABCD', btns=Array.from(document.querySelectorAll('[data-beat]'));
let data,beat=0,guess=null,transferPick=null,loaded=false,loadedDoc=null,busy=false,started=false,history=[],ctrl,epoch=0,loadToken=0,prepared=false,initError='',plainSettled=false;
const hint=m=>{$('exp-status').textContent=m};
function check(condition,message){if(!condition)throw Error(message)}
// Static hosting redirects directory indexes and pretty HTML URLs.
function isLabRoute(actual, expected){
 if(actual.origin!==expected.origin)return false;
 const path=expected.pathname;
 if(actual.pathname===path)return true;
 const index='/index.html';
 if(path.endsWith(index))return actual.pathname===path.slice(0,-'index.html'.length);
 return path.endsWith('.html')&&actual.pathname===path.slice(0,-'.html'.length);
}
function labDoc(){
 const doc=frame.contentDocument, expected=new URL(data.lab,location.href);
 check(doc&&isLabRoute(doc.location,expected),'实验在另一个页面，点「复位实验」回到这堂课。');
 return doc;
}
function ctx(signal){
 const stop=()=>{if(signal.aborted)throw new DOMException('本次实验已经取消','AbortError')};
 function wait(ms){stop();return new Promise((resolve,reject)=>{
  const onAbort=()=>{clearTimeout(t);signal.removeEventListener('abort',onAbort);reject(new DOMException('本次实验已经取消','AbortError'))};
  const t=setTimeout(()=>{signal.removeEventListener('abort',onAbort);resolve()},Math.max(0,ms));
  signal.addEventListener('abort',onAbort,{once:true});
 })}
 async function until(fn,timeout=9000){const end=performance.now()+timeout;let latest;do{stop();latest=fn();if(latest)return latest;await wait(32)}while(performance.now()<end);throw Error('等待实验结果超时。请检查实验页，然后重试本步。')}
 function find(selector){const x=labDoc().querySelector(selector);check(x,'没有找到实验控件 '+selector+'。可点「复位实验」后重试。');return x}
 return {signal,doc:labDoc,wait,until,
  tap(selector){stop();const x=find(selector);check(!x.disabled,'这个实验控件暂时不可用，请完成上一操作。');x.click();return x;},
  number(selector,val){stop();check(Number.isFinite(Number(val)),'请输入有效数值。');const x=find(selector);const W=x.ownerDocument.defaultView;x.value=String(val);x.dispatchEvent(new W.Event('input',{bubbles:true}));if(x.isConnected)x.dispatchEvent(new W.Event('change',{bubbles:true}));return x;},
  text(selector){return find(selector).textContent.trim();}
 };
}
function abortRun(){if(ctrl)ctrl.abort();ctrl=null;busy=false;epoch++;}
function decorate(doc){
 if(doc.getElementById('lesson-compact-style'))return;
 const sheet=n('style');sheet.id='lesson-compact-style';
 sheet.textContent=`
body[data-experiment].stage-compact main{padding-top:6px!important}body[data-experiment] .stage-rail{display:none!important}
.lab-nav, .sandbox-door{display:none!important}
`+(data.focusCSS||'');
 doc.head.append(sheet);doc.documentElement.classList.add('lesson-embedded')
}
frame.addEventListener('load',async()=>{
 if(!data||!started)return;
 if(!guided){
   if(plainSettled)return;
   // The native tool owns all values and controls, without guided presets.
   try{
     const doc=labDoc();
     if(!doc.getElementById('tool-navigation-only')){
       const style=doc.createElement('style');style.id='tool-navigation-only';style.textContent=duplicateNav[file]+'{display:none!important}';
       doc.head.append(style);
     }
     plainSettled=true;$('lab-loading').hidden=true;
   }
   catch(e){if(frame.contentDocument?.location?.href==='about:blank')return;
     plainSettled=true;$('lab-loading').textContent='教具未能在本页打开。';$('openlab').hidden=false;}
   return;
 }
 const current=++loadToken;loaded=false;prepared=false;initError='';
 try{loadedDoc=labDoc();decorate(loadedDoc);loaded=true;renderActions();
   if(data.prepare){const local=new AbortController();await data.prepare(ctx(local.signal));}
   if(loadToken!==current)return;
   prepared=true;hint('实验就绪。先问一个问题，再点第一步。');renderActions();
 }catch(e){if(loadToken===current){initError=e?.message||String(e);hint('实验未准备好：'+initError);renderActions();}}
});
function beginLab(){started=true;hint('正在载入实验引擎…');frame.src=new URL(data.lab,location.href);}
function restore(){abortRun();loaded=false;prepared=false;initError='';history=[];++loadToken;renderActions();if(beat===1)beginLab();else started=false;}
function choose(container,q,value,onChoose,reveal){
 const all=q.options.map((option,i)=>{
  const b=n('button');b.type='button';b.setAttribute('aria-pressed',String(i===value));b.append(n('b',answerLetters[i]),n('span',option));
  if(reveal){if(i===q.correct)b.classList.add('correct');else if(i===value)b.classList.add('incorrect');}
  b.onclick=()=>onChoose(i);return b
 });
 container.replaceChildren(...all)
}
function setGuess(i){guess=i;choose($('predict-options'),data.prediction,guess,setGuess,false);$('vote-status').textContent='预测已记为 '+answerLetters[i]+'。先不判对错，让实验说话。';$('predict-options').children[i]?.focus({preventScroll:true})}
function setTransfer(i){transferPick=i;choose($('transfer-options'),data.transfer,i,setTransfer,$('transfer-key').open);$('transfer-state').textContent=$('transfer-key').open?(i===data.transfer.correct?'判断正确，试着说出依据。':'再比对条件和读数。'):'选择已记为 '+answerLetters[i]+'。请先说理由，再揭晓。';$('transfer-options').children[i]?.focus({preventScroll:true})}
function evidence(){
 const list=$('evidence');
 list.replaceChildren(...data.steps.flatMap((s,i)=>{const result=history[i];if(!result)return [];const li=n('li');li.append(n('strong',s.label),n('span',result));return [li]}));
 if(!list.childNodes.length)list.append(n('li','本次还没有采集读数。回到「做对照」，完成实验后再解释。'));
}
function switchTo(to){
 if(!guided||!data||!Number.isInteger(to)||to<0||to>3)return;
 if(beat===1&&to!==1&&busy)abortRun();
 beat=to;btns.forEach((b,i)=>{if(i===to)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
 panels.forEach((id,i)=>{$(id).hidden=i!==to});
 if(to===1&&!started)beginLab();
 if(to===1)renderActions();
 if(to===2)evidence(); if(to===3)choose($('transfer-options'),data.transfer,transferPick,setTransfer,$('transfer-key').open);
 window.scrollTo({top:0,behavior:'instant'});
}
function renderActions(){
 if(!data)return;
 const box=$('action-list'),currentFocus=document.activeElement?.dataset?.lessonStep;
 const ready=loaded&&prepared&&!initError;
 box.replaceChildren(...data.steps.map((s,i)=>{
  const b=n('button');b.type='button';b.className='action';b.dataset.lessonStep=String(i);b.disabled=!ready||busy||i>0&&!history[i-1];
  b.append(n('strong',(i+1)+'. '+s.label),n('span',history[i]?'已记录。'+s.prompt:s.prompt));
  b.onclick=()=>takeStep(i);return b;
 }));
 if(currentFocus!=null)box.querySelector('[data-lesson-step="'+currentFocus+'"]')?.focus({preventScroll:true});
 $('report').disabled=busy;
}
async function takeStep(i){
 if(!loaded||!prepared||busy)return;
 busy=true; const job=++epoch;ctrl=new AbortController();const s=data.steps[i];hint('正在执行「'+s.label+'」…');renderActions();
 try{
  const r=await s.run(ctx(ctrl.signal));
  if(job!==epoch)return;
  check(typeof r==='string'&&r.trim().length>0,'未取得本轮读数。');
  history.length=i;history[i]=r.trim();hint(r.trim());
 } catch(e){if(job===epoch)hint(e.name==='AbortError'?'已取消。':'这一步没有采集到可用读数：'+e.message)}
 finally{if(job===epoch){busy=false;ctrl=null;renderActions();if(beat===2)evidence();}}
}
function init(){
 data=window.LessonData;
 check(data&&data.id===file&&Array.isArray(data.steps),'找不到这堂课。');
 const route=new URL(data.lab,location.href);check(route.origin===location.origin,'实验路径无效。');
 document.body.dataset.lesson=file;document.title=data.title+' · 科学实验剧场';$('lesson-title').textContent=data.title;
 const backTo={optics:['optics',['focus-observe','focus-transfer']],circuit:['electricity',['circuit-parallel']],chemistry:['solutions',['solution-buffer']]};
 const back=backTo[file];
 if(query.get('from')==='knowledge'&&back){
  const node=back[1].includes(query.get('fromNode'))?query.get('fromNode'):back[1][0];
  const a=$('knowledge-path');
  const target=new URLSearchParams({route:back[0],node});
  const stage=query.get('stage'),subject=query.get('subject');
  let anchor='#route-workbench';
  if(file==='optics'&&node==='focus-observe'&&query.get('k12')==='1'&&query.get('grade')==='8'&&
     (stage===null||stage==='middle')&&(subject===null||subject==='physics')){
   if(stage)target.set('stage',stage);
   if(subject)target.set('subject',subject);
   target.set('grade','8');
   anchor='#route-filter';
   a.textContent='返回年级筛选';
  }
  a.href='../learning/routes.html?'+target+anchor;a.hidden=false;
 }
 $('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').textContent='请按 F11'}};
 document.addEventListener('fullscreenchange',()=>$('full').textContent=document.fullscreenElement?'退出全屏':'全屏');

 $('openlab').href=route.href;
 $('full').hidden=false;
 if(!guided){
   $('micro').textContent=data.subject;
   if(!$('knowledge-path').hidden)$('room-brand').hidden=true;
   document.title=benchNames[file]+' · 科学实验剧场';
   $('experiment-title').textContent=benchNames[file];
   frame.title=benchNames[file]+'：可操作教具';
   $('experiment').hidden=false;
   started=true;frame.src=route;
   return;
 }
 document.body.classList.remove('tool-only');
 $('lab-loading').hidden=true;
 $('micro').textContent=data.subject;$('intro-kicker').textContent=data.subject+' · '+data.duration;
 $('hook').textContent=data.hook;$('predict-q').textContent=data.prediction.q;$('experiment-title').textContent=data.goal;
 $('debrief').textContent=data.debrief;$('predict-answer').textContent=answerLetters[data.prediction.correct]+'：'+data.prediction.why;
 $('transfer-q').textContent=data.transfer.q;$('transfer-answer').textContent=answerLetters[data.transfer.correct]+'：'+data.transfer.why;$('boundary-text').textContent=data.boundary;
 $('start').onclick=()=>switchTo(1);$('back-exp').onclick=()=>switchTo(1);$('report').onclick=()=>switchTo(2);$('transfer-go').onclick=()=>switchTo(3);
 $('reload-lab').onclick=restore;
 $('again').onclick=()=>{guess=null;transferPick=null;restore();$('vote-status').textContent='';$('transfer-state').textContent='';$('answer-key').open=$('transfer-key').open=$('boundary').open=false;choose($('predict-options'),data.prediction,guess,setGuess,false);switchTo(0)};
 $('transfer-key').addEventListener('toggle',()=>{choose($('transfer-options'),data.transfer,transferPick,setTransfer,$('transfer-key').open);if($('transfer-key').open&&transferPick!=null)$('transfer-state').textContent=transferPick===data.transfer.correct?'判断正确，试着说出依据。':'再比对条件和读数。';});
 btns.forEach(b=>b.onclick=()=>switchTo(Number(b.dataset.beat)));
 document.addEventListener('keydown',e=>{if(e.target?.matches('input,select,textarea,button,[contenteditable]'))return;const k=Number(e.key);if(k>=1&&k<=4)switchTo(k-1)});
 choose($('predict-options'),data.prediction,guess,setGuess,false);renderActions();switchTo(0);
 $('beats').hidden=$('full').hidden=$('openlab').hidden=false;
 $('start').disabled=false;
}
function unavailable(title){
 data=null;delete document.body.dataset.lesson;
 document.title=title+' · 科学实验剧场';$('micro').textContent='科学教具';$('lab-loading').hidden=true;
 $('lesson-error-title').textContent=title;$('lesson-error').hidden=false;
 panels.forEach(id=>{$(id).hidden=true});
 $('beats').hidden=$('full').hidden=$('openlab').hidden=$('knowledge-path').hidden=$('room-brand').hidden=true;
 $('start').disabled=true;$('openlab').removeAttribute('href');
}
// A bare classroom URL keeps the original demo; an explicit bad share link does not.
if(!lessons.has(file)){unavailable('找不到这个教具');return;}
const js=n('script');js.src=file+'.js';
js.onload=()=>{try{init()}catch{unavailable('教具未能加载');}};
js.onerror=()=>unavailable('教具未能加载');
document.head.append(js);
})();
