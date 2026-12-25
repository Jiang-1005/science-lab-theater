(() => {
'use strict';
const $=id=>document.getElementById('hydro-'+id),C=globalThis.PressureBridgeCore,
 D=globalThis.PressureBridgeDiagram,H=globalThis.PressureBridgeHandoff;
const fields=['rho','g','area','thickness','topDepth','lowering'];
const choices=Array.from(document.querySelectorAll('input[name="hydro-guess"]'));
let live=C.solve(C.defaults),raw=Object.fromEntries(fields.map(k=>[k,String(live.params[k])])),choice='',revealed=false,dirty=false,diagramFrame=0;
const near=(a,b)=>a===b;
const format=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:5,useGrouping:false});
const fmt=n=>format.format(n);
const didLower=()=>live.params.lowering>0;
const canReveal=()=>!dirty&&(!didLower()||!!choice);
const write=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
const read=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
const changed=()=>fields.some(k=>!near($(k).value,raw[k]));
const make=(tag,v)=>{const n=document.createElement(tag);n.textContent=v;return n;};
function draw(){
 diagramFrame=0;
 const view=$('diagram');
 if(D?.render)D.render(view,{solution:live,revealed:revealed&&!dirty,compact:view.clientWidth<540});
 else{
   const r=live.params;
   view.replaceChildren(make('p','顶面深度 '+fmt(live.before.topDepth)+' cm / '+fmt(live.after.topDepth)+' cm；底面深度 '+fmt(live.before.bottomDepth)+' cm / '+fmt(live.after.bottomDepth)+' cm。'));
 }
}
const queue=()=>{if(!diagramFrame)diagramFrame=requestAnimationFrame(draw);};
function table(){
 const body=$('table');body.replaceChildren();
 if(!revealed||dirty)return;
 for(const [title,state] of [['下移前',live.before],['下移后',live.after]]){
   const t=make('tr',''),rowHead=make('th',title);rowHead.scope='row';t.append(rowHead);
   const contents=[[state.topPressurePa,'Pa'],[state.bottomPressurePa,'Pa'],[state.pressureDifferencePa,'Pa'],[state.buoyantForceN,'N']];
   for(const [n,u] of contents)t.append(make('td',fmt(n)+' '+u));
   body.append(t);
 }
 if(!didLower()){
   write('result-line','下移距离设成了 0，两次位置其实相同；这不能用来验证改变深度后的情况。');
   return;
 }
 const comp=live.comparison,answer=choice==='same'?'你的预测符合这两次计算。':'这次计算和预测不同。';
 const tiny=comp.pressureIncreasePa>0&&comp.pressureIncreasePa<.00001;
 const rise=tiny?'，增加量不到 0.00001 Pa（非零，表格末位可能相同）':' '+fmt(comp.pressureIncreasePa)+' Pa';
 const reasoning='上下两处表压都增加'+rise+'，表压差仍是 '+fmt(comp.pressureDifferencePa)+' Pa，净向上力仍是 '+fmt(comp.buoyantForceN)+' N。';
 write('result-line',answer+reasoning);
}
function refresh(){
 $('apply').disabled=!dirty;
 $('reveal').disabled=!canReveal();
 write('reveal',didLower()?'核对预测':'查看两次读数');
 $('result').hidden=!revealed||dirty;
 for(const e of choices){e.checked=e.value===choice;e.disabled=dirty;}
 if(!revealed)write('result-line','');
 table();queue();
 if(H?.render)H.render($('handoff'),{showResults:revealed&&!dirty&&fields.every(k=>live.params[k]===C.defaults[k])});
}
function activate(result,newRaw){
 live=result;raw=newRaw;
 for(const k of fields)$(k).value=raw[k];
 choice='';revealed=false;dirty=false;write('issue','');
 write('notice',didLower()?'选一个预测，再检查上下两个面。':'当前设成了零下移。可直接查看读数，或改用大于 0 的距离核对预测。');
 refresh();
}
for(const k of fields)$(k).addEventListener('input',()=>{
 dirty=changed();choice='';revealed=false;
 write('issue',dirty?'新条件尚未应用。示意图仍是上一组设置。':'');
 write('notice',dirty?'先应用你修改的条件。':didLower()?'选一个预测，再检查上下两个面。':'当前设成了零下移，可以直接查看两次读数。');
 refresh();
});
$('form').addEventListener('submit',e=>{
 e.preventDefault();
 if(!dirty)return;
 const next=read(),sol=C.solve(next);
 if(!sol.ok){
   write('issue',sol.message??'请核对这组条件。');
   if(sol.field&&fields.includes(sol.field)){
     if(sol.field!=='lowering')$('advanced').open=true;
     $(sol.field).focus();
   }
   return;
 }
 activate(sol,next);
});
$('reset').addEventListener('click',()=>activate(C.solve(C.defaults),Object.fromEntries(fields.map(k=>[k,String(C.defaults[k])]))));
for(const e of choices)e.addEventListener('change',()=>{
 if(!e.checked||dirty)return;
 choice=e.value;revealed=false;write('notice',didLower()?'现在可以核对预测。':'现在可以查看两次读数；本轮不判定预测。');refresh();
});
$('reveal').addEventListener('click',()=>{
 if(!canReveal())return;
 revealed=true;
 const force=fmt(live.comparison.buoyantForceN)+' N';
 write('notice',didLower()?'两次浮力都是 '+force:'没有下移，浮力 '+force+'；本轮不判定预测。');
 refresh();
});
if(typeof ResizeObserver==='function')new ResizeObserver(queue).observe($('diagram'));else window.addEventListener('resize',queue);
activate(live,raw);
})();
