(() => {
'use strict';
const $=id=>document.getElementById('hydro-'+id),C=globalThis.PressureBridgeCore,
 D=globalThis.PressureBridgeDiagram,H=globalThis.PressureBridgeHandoff;
const fields=['rho','g','area','thickness','topDepth','lowering'];
const choices=Array.from(document.querySelectorAll('input[name="hydro-guess"]'));
let live=C.solve(C.defaults),raw=Object.fromEntries(fields.map(k=>[k,String(live.params[k])])),choice='',revealed=false,dirty=false,diagramFrame=0,draftReturn=null;
const near=(a,b)=>a===b;
const format=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:5,useGrouping:false});
const fmt=n=>format.format(n);
const didLower=()=>live.params.lowering>0;
const canReveal=()=>!dirty&&(!didLower()||!!choice);
const write=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
const read=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
const changed=()=>fields.some(k=>!near($(k).value,raw[k]));
const make=(tag,v)=>{const n=document.createElement(tag);n.textContent=v;return n;};
let stage=null,section=true;
const views=['orbit','front','area-view','section'];
function labelDepths(solution,dragging=false){
 $('result').style.visibility=dragging?'hidden':'';
 const describe=(s,k)=>{
   const pair=['topDepth','bottomDepth'].map(id=>{
     const v=s[k][id],text=fmt(v),alias=s.params.lowering>0&&fmt(s.before[id])===fmt(s.after[id]);
     return (alias&&k==='after'?'≈':'')+text;
   });
   return '顶 '+pair[0]+' · 底 '+pair[1]+' cm';
 };
 write('first',describe(solution,'before'));write('last',describe(solution,'after'));
 write('guide',dirty?'应用新条件后可拖动物块。':dragging?'预览下移 '+fmt(solution.params.lowering)+' cm，松手应用，Esc 取消。':
   revealed?'橙↓顶面压力，绿紫整根↑底面压力；紫段＝净向上力（浮力）。本组同尺，换条件重定标。方格 1 cm²。':'拖“下移后”物块或橙柄调深度，拖空白环视。顶面每个完整方格为 1 cm²。');
}
function preview(value){
 if(value===null||dirty){labelDepths(live);return null;}
 // Let the exact core decide the last legal tenth. Never round a user's
 // other decimal inputs, including those at the bottom-clearance limit.
 for(let tick=Math.max(0,Math.min(40,Math.round(value*10)));tick>=0;tick--){
   if(value>=live.params.lowering&&tick/10<live.params.lowering)break;
   const q=C.solve({...raw,lowering:String(tick/10)});
   if(q.ok){labelDepths(q,true);return q;}
   if(q.code!=='bottom-clearance')break;
 }
 labelDepths(live);return null;
}
function chooseView(key){
 section=key==='section'||!stage;
 stage?.cancel();
 $('bench').hidden=section;$('diagram').hidden=!section;
 for(const k of views)$(k).setAttribute('aria-pressed',String(k===key));
 if(!section&&stage.orient(key==='area-view'?'area':key,live,!dirty,revealed&&!dirty)===false){
   chooseView('section');return;
 }
 queue();
}
function mount(){
 try{
   stage=globalThis.PressureBridgeStage?.create($('canvas'),{preview,
     onOrbit(){
       for(const k of views)$(k).setAttribute('aria-pressed',String(k==='orbit'));
     },
     onMiss(){chooseView('section');},
     move(q){
     if(!dirty)activate(q,{...raw,lowering:String(q.params.lowering)});
   }});
 }catch(_){stage=null;}
 if(!stage)return;
 for(const k of views)$(k).addEventListener('click',()=>chooseView(k));
 $('tools').hidden=false;
 $('canvas').addEventListener('webglcontextlost',e=>{
   e.preventDefault();chooseView('section');$('tools').hidden=true;
 });
 $('canvas').addEventListener('webglcontextrestored',()=>{$('tools').hidden=false;});
 chooseView('orbit');
}
function draw(){
 diagramFrame=0;
 labelDepths(live);
 if(!section&&stage.update(live,!dirty,revealed&&!dirty)===false){
   chooseView('section');return;
 }
 const view=$('diagram');
 if(D?.render)D.render(view,{solution:live,revealed:revealed&&!dirty,compact:(view.clientWidth||$('bench').clientWidth)<540});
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
   const contents=[[state.topPressurePa,'Pa'],[state.bottomPressurePa,'Pa'],[state.pressureDifferencePa,'Pa'],[state.topForceN,'N'],[state.bottomForceN,'N'],[state.buoyantForceN,'N']];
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
 stage?.cancel();
 live=result;raw=newRaw;draftReturn=null;
 for(const k of fields)$(k).value=raw[k];
 choice='';revealed=false;dirty=false;write('issue','');
 write('notice',didLower()?'选一个预测，再检查上下两个面。':'当前设成了零下移。可直接查看读数，或改用大于 0 的距离核对预测。');
 refresh();
}
for(const k of fields)$(k).addEventListener('input',()=>{
 stage?.cancel();
 const wasDirty=dirty;dirty=changed();
 if(dirty){
   // Keep the prior teacher choice/check only as a bookmark of this exact
   // applied model. All ordinary dirty-state controls and results stay hidden.
   if(!wasDirty)draftReturn={live,raw,choice,revealed,notice:$('notice').textContent};
   choice='';revealed=false;
   write('notice','先应用你修改的条件。');
 }else if(wasDirty){
   const back=draftReturn;draftReturn=null;
   if(back&&back.live===live&&back.raw===raw){choice=back.choice;revealed=back.revealed;write('notice',back.notice);}
   else {choice='';revealed=false;write('notice',didLower()?'选一个预测，再检查上下两个面。':'当前设成了零下移，可以直接查看两次读数。');}
 }
 write('issue',dirty?'新条件尚未应用。示意图仍是上一组设置。':'');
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
mount();
activate(live,raw);
})();
