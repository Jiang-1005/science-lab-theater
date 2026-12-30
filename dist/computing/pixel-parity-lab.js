(() => {
'use strict';
const $=id=>document.getElementById('px-'+id),C=globalThis.PixelParityCore,B=globalThis.PixelParityBoard,E=globalThis.PixelParityEvidence;
const radios=[...document.querySelectorAll('input[name="px-guess"]')],rule={even:'偶校验',odd:'奇校验'};
let draft=[0,1,0,1,1,1,0,1,0],mode='even',sent=null,received=null,round=0,highlight=null,lastReceiveFlip=null,guess='',checked=false,full=false;
const write=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
const element=(tag,text)=>{const o=document.createElement(tag);if(text!==undefined)o.textContent=text;return o;};
const formBits={draft:[],receive:[]};
for(const key of ['draft','receive'])for(let i=0;i<10;i++){
 const interactive=key==='receive',readable=key==='draft'&&i<9,n=element(interactive||readable?'button':'div'),value=element('strong','—'),name=element('small',i===9?'校验':String(i+1));
 if(interactive){n.type='button';n.addEventListener('click',()=>flip(i));}
 if(readable){n.type='button';n.setAttribute('aria-controls','px-send-board');n.addEventListener('click',()=>inspectDraft(i));}
 n.className='bit';n.dataset.index=String(i);n.dataset.parity=String(i===9);n.append(value,name);
 formBits[key].push({n,value,name});$(key+'-bits').append(n);
}
function renderBits(which,bits){
 for(const [i,{n,value}] of formBits[which].entries()){
   if(which==='receive'){
     n.disabled=!bits;
     if(bits)n.setAttribute('aria-pressed',String(bits[i]===1));else n.removeAttribute('aria-pressed');
     // The witness is the last explicit simulated flip, never a claim that
     // the receiver has detected a transmission error or located a bad bit.
     const active=!!bits&&i===lastReceiveFlip;n.dataset.active=String(active);
     if(active)n.setAttribute('aria-current','true');else n.removeAttribute('aria-current');
   }
   n.classList.toggle('empty',!bits);
   if(which==='draft'){
     const active=i===highlight&&i<9;
     n.dataset.active=String(active);
     if(active)n.setAttribute('aria-current','step');else n.removeAttribute('aria-current');
   }
   const number=bits?String(bits[i]):'—';if(value.textContent!==number)value.textContent=number;
   n.setAttribute('aria-label',(i===9?'第 10 校验位':'第 '+(i+1)+' 图像位')+(bits?'：'+bits[i]+(which==='receive'?('，点选翻转'+(i===lastReceiveFlip?'，刚翻转':'')):i<9?'，定位原图对应格，不改变位值':''):'，未收到'));
 }
}
const refreshGuess=()=>{guess='';checked=false;$('method').checked=false;};
function flip(i){
 if(!received)return;
 const v=C.flip(received,[i]);if(!v.ok)return;
 received=v.bits;lastReceiveFlip=i;refreshGuess();
 write('receive-note',i===9?'已翻转第 10 校验位，九格图像不变。先猜校验会不会报告。':
   '已翻转第 '+(i+1)+' 位，接收图第 '+(i+1)+' 格同步变化。先猜校验会不会报告。');refresh();
}
// Observation uses the same real reading index as the original step.
// It changes neither draft data nor the sent/received or revealed frame.
function inspectDraft(i){
 if(!Number.isInteger(i)||i<0||i>=9)return;
 highlight=i;write('sent-note','现在读第 '+(i+1)+' 格：'+draft[i]+'。按从左到右、从上到下的顺序。');refresh();
}
function updateDraft(i){
 if(!Number.isInteger(i)||i<0||i>=9)return;
 draft=draft.map((v,k)=>k===i?1-v:v);highlight=i;
 // The read-step note and its highlighted pixel share the actual draft.
 // Editing a pixel replaces the previous read receipt, even before sending.
 const changed='草稿第 '+(i+1)+' 格已改为 '+draft[i]+'。';
 write('sent-note',changed+(sent?'草稿改动不会更改已发送的第 '+round+' 帧。':''));
 refresh();
}
function refresh(){
 const encoding=C.encode(draft,mode),dec=received?C.decode(received):null;
 $('mode').value=mode;$('restore').disabled=!sent;$('guess-area').disabled=!received;$('check').disabled=!received||!guess;
 $('method-label').hidden=!checked;for(const e of radios){e.checked=e.value===guess;e.disabled=!received;}
 B?.render?.($('send-board'),{bits:draft,editable:true,label:'发送者画板',highlight,onToggle:updateDraft});
 B?.render?.($('receive-board'),{bits:dec?.ok?dec.imageBits:null,editable:!!dec?.ok,label:dec?.ok?'接收者译码图，点图格模拟对应传输位翻转':'接收者译码图',highlight:lastReceiveFlip,onToggle:flip});
 renderBits('draft',encoding.ok?encoding.bits:null);renderBits('receive',received);
 write('rule-badge',sent?'第 '+round+' 帧 · '+rule[sent.mode]:'尚未发送');
 const analysis=checked&&received?{verification:C.verify(received,sent.mode),comparison:C.compare(sent.bits,received)}:null;
 const verified=analysis?.verification;
 if(!received)write('status','先发送一张小图。');
 else if(!checked)write('status',guess?'已选判断。点核对看校验能不能发现。':'先猜校验会不会报告异常。');
 else if(verified?.ok)write('status',(guess===(verified.pass?'missed':'detected')?'你的判断与核对一致。':'核对结果与你的判断不同。')+(verified.pass?'接收方校验通过。':'接收方校验报告异常。'));
 E?.render?.($('evidence'),{state:{mode:sent?.mode??null,sentBits:sent?.bits??null,receivedBits:received},analysis,prediction:guess,checked,showMethod:$('method').checked});
}
$('mode').addEventListener('change',e=>{if(e.target.value!=='odd'&&e.target.value!=='even')return;mode=e.target.value;if(sent)write('sent-note','这只更改草稿的校验规则。已发帧仍按 '+rule[sent.mode]+' 核对。');refresh();});
$('clear').addEventListener('click',()=>{draft=Array(9).fill(0);highlight=null;write('sent-note',sent?'草稿已清空，已发帧保持原状。':'画板已清空，尚未发送。');refresh();});
$('step').addEventListener('click',()=>inspectDraft(highlight===null?0:(highlight+1)%9));
$('send').addEventListener('click',()=>{
 const q=C.encode(draft,mode);if(!q.ok){write('sent-note','请检查画板与规则。');return;}
 sent=q;received=sent.bits;lastReceiveFlip=null;round++;refreshGuess();
 write('sent-note','已发送第 '+round+' 帧。收到的图按前九位译码。');
 write('receive-note','点接收图格或下方数字位，模拟线路对应位翻转。');
 refresh();
});
$('restore').addEventListener('click',()=>{if(!sent)return;received=sent.bits;lastReceiveFlip=null;refreshGuess();write('receive-note','已恢复第 '+round+' 帧刚发送时的内容。');refresh();});
for(const e of radios)e.addEventListener('change',()=>{if(received&&e.checked){guess=e.value;checked=false;$('method').checked=false;refresh();}});
$('check').addEventListener('click',()=>{if(received&&guess){checked=true;refresh();}});
$('method').addEventListener('change',refresh);
$('full').addEventListener('click',async()=>{write('full-note','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch{write('full-note','当前浏览器不允许全屏，可以直接投屏或放大。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{const active=document.fullscreenElement===$('lab');$('exit-full').hidden=!active;if(active){full=true;$('exit-full').focus();}else if(full){full=false;$('full').focus();}});
refresh();
})();
