(()=>{'use strict';
const $=s=>document.querySelector(s), page=document.body.dataset.experiment;if(!page)return;
const btn=(id)=>document.getElementById(id), click=id=>btn(id)?.click();
const label=id=>btn(id)?.textContent?.trim()||'—';
const pressed=id=>btn(id)?.getAttribute('aria-pressed')==='true';
const ensure=(id,wanted=true)=>{if(pressed(id)!==wanted)click(id)};
const phases=i=>document.querySelectorAll('#steps button')[i]?.click();
let timer=0,phase='按原始条件观察',pageMode=false;
let moleculePhaseSignature=null;
const moleculeCondition=()=>JSON.stringify([label('headA'),label('headB'),btn('pickA')?.value,btn('pickB')?.value,pressed('pairs'),pressed('domains'),pressed('challenge')]);
function cancel(){if(timer){clearTimeout(timer);timer=0}}
const inclineState=()=>window.InclineLab?.getState?.();
function inclineLabel(){
 const x=inclineState(),angle=x?.conf?.angle??x?.angle;
 if(!Number.isFinite(angle))return null;
 return angle+'°：'+({ready:'等待松手',run:'木箱开始下滑',rest:'木箱保持静止',paused:'下滑暂停',end:'到达 2 m · 对照末帧'}[x.stage]??'看松手后的变化');
}
function inclineCondition(){
 const x=inclineState();
 return x?JSON.stringify(x.paramsExact??x.solution?.paramsExact??x.conf??{angle:x.angle}):null;
}
function inclineAt(high){
 click(high?'high':'low');
 if(inclineState()?.stage!=='ready')window.InclineLab?.reset?.();
 if(inclineState()?.stage==='ready')click('run');
 phase=inclineLabel()??'按原始条件观察';
}
function inclineCompare(){
 inclineAt(false);
 const baseline=inclineCondition();
 if(!baseline)return;
 timer=setTimeout(()=>{
  timer=0;
  if(inclineCondition()===baseline)inclineAt(true);
  render();
 },2200);
}
const opticsBlocked='先应用自由参数，或恢复课堂起点，再使用对照。';
function opticsAt(id,comparison){
 const target=btn(id);
 if(!target||target.disabled){phase=opticsBlocked;return;}
 click(id);ensure('compare',comparison);click('white');
}
const crystalBlocked='先切回 NaCl 讲解。';
const crystalPlain='按原始条件观察';
const crystalCopy=['只亮本晶胞，其他七块半透明','同一个面，被正反两侧晶胞共享','从共享份额还原一整个晶胞'];
const crystalClassic=()=>String(btn('crystal-kind')?.dataset.committedKind||'nacl').toLowerCase()==='nacl';
let crystalPhaseSignature=null;
const crystalCondition=()=>JSON.stringify([crystalClassic(),
 // Inspection mode is a distinct displayed instrument, even when the lesson
 // step and classic whole/cut/share switches otherwise stay exactly the same.
 document.body.dataset.crystalInspection??'',
 [...document.querySelectorAll('#steps button')].findIndex(b=>b.getAttribute('aria-current')==='step'),
 pressed('whole'),pressed('cut'),pressed('share'),btn('shareStrip')?.hidden,btn('error')?.hidden]);
function crystalAt(n){
 if(!crystalClassic()){phase=crystalBlocked;return;}
 const step=document.querySelectorAll('#steps button')[n];
 if(!step||step.disabled){phase='当前步骤不可用，先恢复 NaCl 讲解。';return;}
 step.click();
 if(n===5)return;
 const error=btn('error'),share=btn('share');
 if(error&&!error.hidden){phase='三维画面未启动，仍可按计数表读份额。';return;}
 if(!share||share.disabled){phase='共享画面暂不可用，先读本晶胞计数。';return;}
 ensure('share');ensure('separation');
}
function crystalRead(){
 const classic=crystalClassic();
 if(classic&&phase===crystalBlocked||!classic&&crystalCopy.includes(phase)||
    crystalCopy.includes(phase)&&crystalPhaseSignature!==null&&crystalCondition()!==crystalPhaseSignature){
  phase=crystalPlain;crystalPhaseSignature=null;
 }
 const t=document.querySelector('#ledger .total');
 return [['这一步',label('kicker')],['晶胞累计',t?.textContent.trim().replace(/^本晶胞(?:累计|合计)[　\s]+/,'')||(classic?'先放大共享角':'查看当前结构的份额')]];
}
const config={
 incline:{group:'力学 / 斜面',hint:'同一木箱，只改变坡度。',observed:['#diagPar','#diagMax','#liveV','#liveX','#dresult','#state'],read:()=>[['驱动力',label('diagPar')+' N'],['静摩擦上限',label('diagMax')+' N'],['速度',label('liveV')],['位移',label('liveX')]],actions:[
  ['20° 放手','比较沿斜面驱动力和静摩擦上限',()=>inclineAt(false)],
  ['35° 放手','保持其他参数，用当前条件重新观察',()=>inclineAt(true)],
  ['连续对照','先看 20°，再自动切到 35°',inclineCompare]
 ]},
 optics:{group:'光学 / 色散',hint:'比较两次折射和红紫落点；自由参数可调整材料与屏位置。',observed:['#gapmm','#gapdeg','#angleval','#form-status'],read:()=>[['入射角',label('angleval')],['红紫屏上间距',label('gapmm')],['红紫偏向差',label('gapdeg')]],actions:[
  ['57° 基准','在当前材料与屏位置下，记录 57° 的读数。',()=>opticsAt('baseline',false)],
  ['65° 叠加 57°','用同一组材料与屏位置叠加 57° 与 65°。两束都落屏才能比较屏距。',()=>opticsAt('changed',true)],
  ['追踪法线','沿两次折射检查路径。',()=>{ensure('front');ensure('normals');click('pair')}]
 ]},
 molecules:{group:'化学 / 分子构型',hint:'先数中心原子的电子域，再只看原子排布。',observed:['#headA','#headB','#table','#challenge'],read:()=>{const ss=[...document.querySelectorAll('#pair .angle-readout, #pair .theta-wrap')];return [['左：'+label('headA'),ss[0]?.textContent.match(/[0-9.]+°/)?.[0]||'看模型'],['右：'+label('headB'),ss[1]?.textContent.match(/[0-9.]+°/)?.[0]||'看模型']]},actions:[
  ['水 vs 二氧化碳','成键方向同为两个，孤电子对不同',()=>{click('presetWater');click('face')}],
  ['显影电子域','打开骨架，看孤电子对占据的方向',()=>{ensure('pairs');ensure('domains')}],
  ['氨 vs 甲烷','换一组四电子域，再判分子构型',()=>{click('presetTetra');click('face');ensure('domains')}]
 ]},
 crystals:{group:'化学 / 晶胞',hint:'先看共享，再读当前选中晶胞。三个快捷动作只用于 NaCl。',observed:['#math','#ledger','#shareInfo','#question'],read:crystalRead,actions:[
  ['拆角：只算 1/8',crystalCopy[0],()=>crystalAt(1)],
  ['看面：只算 1/2',crystalCopy[1],()=>crystalAt(3)],
  ['核对 4 : 4',crystalCopy[2],()=>crystalAt(5)]
 ]}
};
const c=config[page];if(!c)return;
const rail=document.createElement('section');rail.className='stage-rail';rail.setAttribute('aria-label','演示台');
rail.innerHTML='<div class="stage-top"><a href="../index.html" class="stage-back">实验剧场</a><span class="stage-name"></span><div class="stage-mode"><button class="stage-focus" type="button" aria-pressed="false">专注演示</button><button class="stage-full" type="button">全屏</button></div></div><div class="stage-content"><div class="stage-controls"><div class="stage-quick"></div><p class="stage-hint"></p></div><dl class="stage-live" aria-label="实时证据"></dl></div>';
document.body.prepend(rail);rail.querySelector('.stage-name').textContent=c.group;
const q=new URLSearchParams(location.search), focus=rail.querySelector('.stage-focus'), full=rail.querySelector('.stage-full');
function setMode(value){pageMode=value;document.body.classList.toggle('stage-compact',value);focus.setAttribute('aria-pressed',String(value));focus.textContent=value?'完整讲解':'专注演示'}
focus.onclick=()=>setMode(!pageMode);
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){phase='浏览器不支持网页全屏，可按 F11。';render()}};
document.addEventListener('fullscreenchange',()=>{full.textContent=document.fullscreenElement?'退出全屏':'全屏'});
const out=rail.querySelector('.stage-live'),hint=rail.querySelector('.stage-hint');
if(page==='optics'||page==='crystals')hint.setAttribute('role','status');
function render(){
 // A teaching cue belongs only to the actual comparison which produced it.
 if(page==='molecules'&&moleculePhaseSignature!==null&&moleculeCondition()!==moleculePhaseSignature){
  phase='按原始条件观察';moleculePhaseSignature=null;
 }
 if(page==='optics'&&phase===opticsBlocked&&!btn('changed')?.disabled)phase='按原始条件观察';
 const livedata=c.read().map(([k,v])=>[k,v?.replace(/(\d)(mm|m\/s|m)$/,'$1 $2')]);
 const summary=page==='incline'?(inclineLabel()??c.hint):phase==='按原始条件观察'?c.hint:phase;
 if(hint.textContent!==summary)hint.textContent=summary;
 const signature=JSON.stringify(livedata);
 if(out.dataset.signature!==signature){out.dataset.signature=signature;out.replaceChildren(...livedata.map(([k,v])=>{const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);return d}))}
}
function execute(a){cancel();phase=a[1];a[2]();
 if(page==='molecules')moleculePhaseSignature=moleculeCondition();
 if(page==='crystals')crystalPhaseSignature=crystalCopy.includes(phase)?crystalCondition():null;
 render()}
for(const a of c.actions){const b=document.createElement('button');b.type='button';b.textContent=a[0];b.onclick=()=>execute(a);rail.querySelector('.stage-quick').append(b)}
document.addEventListener('pointerdown',e=>{if(!rail.contains(e.target))cancel()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()});
if(page==='incline'){
 const manual=e=>{if(e.target&&!rail.contains(e.target))cancel()};
 for(const name of ['input','change','submit','click'])document.addEventListener(name,manual,true);
}
let pending=false;
const ob=new MutationObserver(()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;render()})}});
for(const t of c.observed){const el=$(t);if(el)ob.observe(el,{subtree:true,childList:true,characterData:true})}
if(page==='crystals'){
 const kind=btn('crystal-kind');
 if(kind)ob.observe(kind,{attributes:true,attributeFilter:['data-committed-kind']});
 ob.observe(document.body,{attributes:true,attributeFilter:['data-crystal-inspection']});
}
setMode(q.get('show')==='1');
if(page==='optics'&&q.get('cue')==='compare')execute(c.actions[1]);
if(page==='crystals'&&q.get('cue')==='corner')execute(c.actions[0]);
render();
})();
