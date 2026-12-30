/* Compact native fraction dock. Input drafts, actual selection and original
 * model evidence are separate. The room grants check only after its real
 * current physical frame has been submitted. */
(function(g){'use strict';
function build({parent,onAction,onExitFocus}={}){
 if(!parent?.ownerDocument||typeof onAction!=='function')throw TypeError('Fraction dock parent and action required');
 const d=parent.ownerDocument,el=d.createElement('section');el.className='fraction-bench-controls';el.hidden=true;
 el.setAttribute('aria-label','分数条操作');
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const row=()=>make('div',undefined,'fraction-native-row');
 const setText=(o,s)=>{if(o.textContent!==s)o.textContent=s;};
 const number=(name,min,max,defaultValue)=>{const n=d.createElement('input');n.type='number';n.min=String(min);n.max=String(max);n.step='1';n.value=String(defaultValue);n.inputMode='numeric';n.setAttribute('aria-label',name);return n;};
 const option=(text,value)=>{const n=make('option',text);n.value=value;return n;};
 const button=(text,action,arg,aria)=>{const b=make('button',text);b.type='button';if(aria)b.setAttribute('aria-label',aria);b.addEventListener('click',()=>{if(!b.disabled)onAction(action,typeof arg==='function'?arg():arg);});return b;};
 const head=row(),title=make('strong','分数条'),viewButton=button('读尺','read-view',()=>({mode:view.mode==='overview'?'detail':'overview',track:view.track,cell:view.cell,row:view.row,focusPiece:view.mode==='overview'?current?.selection:null}),'在真实板面近距离读尺或看全板');
 const spanButton=button('整条','read-view',()=>{if(view.mode==='span')return {mode:'detail',...(spanOrigin??{track:view.track,cell:view.cell,row:view.row}),focusPiece:null};spanOrigin={track:view.track,cell:view.cell,row:view.row};return {mode:'span',...spanOrigin,focusPiece:current?.selection};},'近看所选实际色条全长与原真实刻度');spanButton.hidden=true;
 const exit=button('返回漫游','exit-view',null,'返回原来漫游位置');head.className='fraction-native-head';head.append(title,viewButton,spanButton,exit);
 const viewTools=row(),vTrack=make('select'),vLeft=button('←','read-view',()=>({...view,mode:'detail',cell:view.cell-1,focusPiece:null}),'读尺左移一格'),
   vRight=button('→','read-view',()=>({...view,mode:'detail',cell:view.cell+1,focusPiece:null}),'读尺右移一格'),
   vUp=button('↑','read-view',()=>({...view,mode:'detail',row:view.row-1,focusPiece:null}),'读尺上一层'),
   vDown=button('↓','read-view',()=>({...view,mode:'detail',row:view.row+1,focusPiece:null}),'读尺下一层');
 vTrack.setAttribute('aria-label','读尺所在整体或材料盒');vTrack.append(option('甲','a'),option('乙','b'),option('材料','bank'));
 vTrack.addEventListener('change',()=>onAction('read-view',{...view,mode:'detail',track:vTrack.value,row:0,focusPiece:null}));
 viewTools.append(vTrack,vLeft,vRight,vUp,vDown);viewTools.hidden=true;
 const whole=row(),a=number('甲整体的格数',2,16,8),b=number('乙整体的格数',2,16,12);
 const wa=make('label','甲 '),wb=make('label','乙 ');wa.append(a);wb.append(b);
 const apply=make('button','应用'),revert=make('button','还原');apply.type=revert.type='button';apply.hidden=revert.hidden=true;whole.append(wa,wb,apply,revert);
 const selection=row(),select=make('select');select.setAttribute('aria-label','选择一块实际分数条');selection.append(select);
 const placement=row(),toA=button('放甲','move',()=>({id:current?.selection,track:'a',start:0})),
   toB=button('放乙','move',()=>({id:current?.selection,track:'b',start:0})),
   bank=make('button','收回'),
   left=button('←','shift',-1,'所选条左移一格'),right=button('→','shift',1,'所选条右移一格');
 placement.append(toA,toB,bank,left,right);placement.hidden=true;
 const checkRow=row(),checkA=button('检查甲','check','a'),checkB=button('检查乙','check','b');
 checkRow.append(checkA,checkB);
 const status=make('p',undefined,'fraction-native-status');status.setAttribute('role','status');
 const readings=make('div',undefined,'fraction-native-evidence');readings.setAttribute('aria-live','polite');
 const material=make('details'),summary=make('summary','材料 4/12'),materialRow=row(),size=number('新增色条的格数',1,16,3),
   add=button('加条','add',()=>size.value),replace=make('button','换所选'),remove=button('移除','remove'),reset=button('重摆','reset');
 replace.type='button';replace.hidden=true;replace.disabled=true;
 replace.setAttribute('aria-label','用输入的格数原位替换所选色条');
 materialRow.append(size,add,replace,remove,reset);material.append(summary,materialRow);
 el.append(head,viewTools,whole,selection,placement,checkRow,status,readings,material);parent.append(el);
 let current=null,dirty=false,lastWhole=a,shrinkDraft=null,presented=false,gesture=false,wholePresented={a:false,b:false},view={mode:'overview',track:'a',cell:3,row:0,minCell:2,maxCell:14,maxRow:0},optionsKey='',spanOrigin=null;
 const sync=()=>{if(current){a.value=String(current.board.a);b.value=String(current.board.b);}};
 const selected=()=>current?.board.pieces.find(p=>p.id===current.selection);
 const asInt=v=>/^[+-]?\d+(?:\.0+)?$/.test(v.trim())&&Number.isSafeInteger(Number(v))?Number(v):null;
 const wholeInt=v=>{const n=asInt(v);return n!==null&&n>=2&&n<=16?n:null;};
 // Corrections belong only to a refused, still-current explicit shrink.
 // Returning a selected conflict never applies the draft or moves another strip.
 const matchesShrink=()=>!!(dirty&&shrinkDraft&&a.value===shrinkDraft.raw.a&&b.value===shrinkDraft.raw.b);
 const conflicts=(p,target)=>!!(p&&(['a','b'].includes(p.track))&&p.start+p.length>target[p.track]);
 const mayReturn=p=>matchesShrink()&&presented&&!gesture&&conflicts(p,shrinkDraft.target);
 function shrinkNotice(){
   if(!matchesShrink())return;
   if(current.board.pieces.some(p=>conflicts(p,shrinkDraft.target)))
     setText(status,'新长度放不下原色条。选中超出长度的条，再点收回。');
   else{shrinkDraft=null;setText(status,'已收回冲突条；现在可以应用整条长度。');}
 }
 bank.type='button';
 bank.addEventListener('click',()=>{
   const p=selected(),corrective=dirty&&mayReturn(p);
   if(bank.disabled||!p||p.track==='bank'||dirty&&!corrective)return;
   const before=current.board,r=onAction('move',{id:p.id,track:'bank',start:null});
   if(corrective&&r===current&&r.board!==before&&r.board.pieces.find(x=>x.id===p.id)?.track==='bank'){
     shrinkNotice();refresh();
   }
 });
 function evidence(s){
   const e=s.evidence,c=e?.comparison,f=e?.feedback,lines=[];
   if(c?.readings?.length)for(const q of c.readings){
     let t=q.id.toUpperCase()+' · '+q.length+' 格';
     if(q.fraction){const r=q.fraction;t+=' · '+(q.track==='a'?'甲':'乙')+q.whole+' 格作 1 · '+r.rawNumerator+'/'+r.rawDenominator+(r.rawNumerator!==r.numerator||r.rawDenominator!==r.denominator?'＝'+r.numerator+'/'+r.denominator:'');}
     else t+=' · 尚未放入整体';
     lines.push(make('p',t));
   }
   if(c?.summary)lines.push(make('p',c.summary,'fraction-native-compare'));
   if(f){const wrap=make('div',undefined,'fraction-native-feedback');wrap.setAttribute('data-fraction-feedback',f.kind);wrap.setAttribute('data-fraction-check-track',f.track);
     if(f.lines?.[0])wrap.append(make('p',f.lines[0]));
     for(const s of (f.lines??[]).slice(1))wrap.append(make('p',s));lines.push(wrap);}
   readings.replaceChildren(...lines);readings.hidden=lines.length===0;
 }
 function refresh(){
   if(!current)return;
   const p=selected(),board=current.board,focus=d.activeElement,
     hideLength=!dirty&&!apply.hidden&&(focus===apply||focus===revert),
     hidePlacement=!p&&!placement.hidden&&placement.contains(focus);
   // Borrow no new mode. An unapplied length and a real selected strip
   // are the only contexts where their original controls have work to do.
   apply.hidden=revert.hidden=!dirty;placement.hidden=!p;
   apply.disabled=revert.disabled=!dirty;
   const can=!!p&&!dirty;
   toA.disabled=toB.disabled=!can;bank.disabled=!p||p.track==='bank'||(!can&&!mayReturn(p));
   left.disabled=!can||p.track==='bank'||p.start<=0;
   right.disabled=!can||p.track==='bank'||p.start+p.length>=board[p.track];
   remove.disabled=!can;add.disabled=dirty||board.pieces.length>=12;reset.disabled=false;
   replace.hidden=!p;replace.disabled=!can||gesture||!presented;
   checkA.disabled=dirty||gesture||!presented||!wholePresented.a;
   checkB.disabled=dirty||gesture||!presented||!wholePresented.b;
   checkA.title=presented&&!wholePresented.a?'先让甲整体完整显示（全板）':'';
   checkB.title=presented&&!wholePresented.b?'先让乙整体完整显示（全板）':'';
   viewButton.disabled=dirty||gesture||!presented;
   spanButton.hidden=!(view.mode!=='overview'&&p&&p.length>view.minCell*2);
   spanButton.disabled=spanButton.hidden||dirty||gesture||!presented;
   setText(spanButton,view.mode==='span'?'逐格':'整条');
   spanButton.setAttribute('aria-pressed',String(view.mode==='span'));
   spanButton.setAttribute('aria-label',view.mode==='span'?'恢复原固定尺度逐格读尺':'近看所选实际色条全长与原真实刻度');
   for(const o of [vTrack,vLeft,vRight,vUp,vDown])o.disabled=dirty||gesture||!presented;
   vLeft.disabled=vLeft.disabled||view.cell<=view.minCell;vRight.disabled=vRight.disabled||view.cell>=view.maxCell;vUp.disabled=vUp.disabled||view.row<=0;vDown.disabled=vDown.disabled||view.row>=view.maxRow;
   el.setAttribute('data-fraction-presented',String(presented));el.setAttribute('data-fraction-gesture',String(gesture));
   if(!el.hidden){if(hideLength)lastWhole.focus({preventScroll:true});else if(hidePlacement)select.focus({preventScroll:true});}
 }
 function update(s){
   if(s?.kind!=='fraction'||!s.board)return;
   if(current!==s)presented=false;
   const old=current;current=s;if(!dirty||old?.epoch!==s.epoch){dirty=false;shrinkDraft=null;sync();}
   const key=JSON.stringify(s.board.pieces);
   if(optionsKey!==key){optionsKey=key;select.replaceChildren(option('选择一块色条',''));
     for(const p of s.board.pieces)select.append(option(p.id.toUpperCase()+' · '+p.length+' 格 · '+(p.track==='bank'?'材料':p.track==='a'?'甲':'乙'),p.id));}
   select.value=s.selection??'';setText(summary,'材料 '+s.board.pieces.length+'/12');setText(status,s.message||'');evidence(s);shrinkNotice();refresh();
 }
 for(const n of [a,b])n.addEventListener('input',()=>{lastWhole=n;dirty=true;shrinkDraft=null;onAction('draft',true);setText(status,'先应用新的整条长度。当前板面仍保留上一次。');refresh();});
 apply.addEventListener('click',()=>{
   if(!dirty)return;
   const raw={a:a.value,b:b.value},target={a:wholeInt(raw.a),b:wholeInt(raw.b)},before=current.board;
   shrinkDraft=null;
   const r=onAction('configure',raw);
   // The model owns failed shrinks and invalid values. Only a real refusal
   // with the exact old board and a valid, protruding strip grants correction.
   if((r?.board??current?.board)?.a===asInt(raw.a)&&(r?.board??current?.board)?.b===asInt(raw.b)){
     dirty=false;sync();onAction('draft',false);
   }else if(r===current&&r.board===before&&target.a!==null&&target.b!==null&&
     before.pieces.some(p=>conflicts(p,target))){
     shrinkDraft={raw,target};shrinkNotice();
   }
   refresh();
 });
 function restoreDraft(){if(!dirty)return false;dirty=false;shrinkDraft=null;sync();onAction('draft',false);setText(status,'未应用的长度已还原。');refresh();return true;}
 revert.addEventListener('click',restoreDraft);
 replace.addEventListener('click',e=>{
   const p=selected();
   if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!material.open||replace.hidden||replace.disabled||
      Number.isFinite(e.button)&&e.button!==0||Number.isFinite(e.buttons)&&e.buttons!==0||dirty||gesture||!presented||!p)return;
   onAction('replace',{id:p.id,board:current.board,length:size.value});
 });
 select.addEventListener('change',()=>onAction('select',select.value||null));
 el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   e.preventDefault();e.stopPropagation();if(!restoreDraft())onExitFocus?.();
 }});
 function setVisible(v){if(!v&&!el.hidden){spanOrigin=null;if(dirty)restoreDraft();gesture=false;presented=false;if(el.contains(d.activeElement))onExitFocus?.();}el.hidden=!v;refresh();}
 function setPresented(v,whole={a:true,b:true}){presented=!!v;wholePresented={a:presented&&whole.a===true,b:presented&&whole.b===true};refresh();}
 function setGesture(v){gesture=!!v;refresh();}
 function setView(v){if(!v||!['overview','detail','span'].includes(v.mode))return;if(view.mode==='span'&&v.mode!=='span')spanOrigin=null;const min=Number.isFinite(v.minCell)?v.minCell:view.minCell,max=Number.isFinite(v.maxCell)?v.maxCell:view.maxCell,maxRow=Number.isFinite(v.maxRow)?v.maxRow:view.maxRow;view={mode:v.mode,track:['a','b','bank'].includes(v.track)?v.track:'a',cell:Math.max(min,Math.min(max,Number.isFinite(v.cell)?v.cell:3)),row:Math.max(0,Math.min(maxRow,Number.isFinite(v.row)?v.row:0)),minCell:min,maxCell:max,maxRow};
   const detail=view.mode!=='overview';setText(viewButton,detail?'全板':'读尺');viewButton.setAttribute('aria-pressed',String(detail));viewTools.hidden=!detail;vTrack.value=view.track;refresh();
 }
 return {element:el,update,setVisible,setPresented,setGesture,setView,canGrab:()=>!el.hidden&&!dirty&&!gesture&&presented,isDraft:()=>dirty};
}
const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFractionControls=api;
})(globalThis);
