/* Native math-room state. The original FractionCore owns all numbers and
 * FractionEvidence owns every verdict; this adapter only preserves a lesson. */
(function(g){'use strict';
const F=Object.freeze, rails=['a','b'], name=t=>t==='a'?'甲':t==='b'?'乙':'材料盒',limit=12;
function create(core,evidence){
 if(!core?.initial||!core?.analyse||!core?.move||!evidence?.model)throw TypeError('Original FractionCore and FractionEvidence required');
 let board=core.initial(),selected=null,previous=null,checked=null,message='',epoch=0,current;
 const pick=()=>board.pieces.find(p=>p.id===selected);
 function publish(){
   const analysis=core.analyse(board),p=pick();let selection=p?{pieceId:p.id,previous:previous?.id===p.id?previous:null}:null;
   if(checked?.both&&checked.state===board&&rails.every(k=>analysis.tracks[k].through)){
     const half=k=>p?.track===k?p:analysis.tracks[k].pieces.find(v=>v.start===0);
     selection={pieceId:half('a').id,comparePieceId:half('b').id};
   }
   const e=evidence.model(board,analysis,selection,{checked});
   current=F({kind:'fraction',board,analysis,selection:selected,previous,checked,evidence:e,message,epoch});
   return current;
 }
 function closePair(){if(checked?.both)checked=F({track:checked.track,state:checked.state,both:false});}
 const same=id=>board.pieces.find(p=>p.id===id);
 function fail(s){message=s;return publish();}
 function changed(r,success){
   if(!r?.ok)return fail(r?.message||'这里放不下，原位置没有改变。');
   if(r.state!==board){board=r.state;checked=null;}
   message=success;return publish();
 }
 function choose(id,announce=true){
   if(id!==null&&!same(id))return current;
   closePair();if(selected!==id)previous=null;selected=id;const p=pick();
   message=p&&announce?'已选 '+p.id.toUpperCase()+' · '+p.length+' 格。':'';
   return publish();
 }
 function dispatch(type,value){
   if(type==='select')return choose(value===null||value===''?null:value);
   if(type==='configure'){
     const q=core.configure(board,value);
     return changed(q,'整条长度改好了；每块条本身的长度没变。');
   }
   if(type==='move'){
     const p=same(value?.id??selected),track=value?.track,start=value?.start;
     if(!p)return current;
     const before=board,q=core.move(board,p.id,track,start);
     if(!q.ok)return changed(q,'');
     if(selected!==p.id){closePair();selected=p.id;previous=null;}
     if(p.track!==track&&p.track!=='bank')previous=F({id:p.id,state:before,analysis:core.analyse(before)});
     return changed(q,track==='bank'?'已放回材料盒。':'已将 '+p.length+' 格的条放到'+name(track)+'，左端第 '+start+' 格线。');
   }
   if(type==='shift'){
     const p=pick();if(!p||!rails.includes(p.track)||![1,-1].includes(value))return current;
     return dispatch('move',{id:p.id,track:p.track,start:p.start+value});
   }
   if(type==='add'){
     if(board.pieces.length>=limit)return fail('材料盒最多 12 块，先移除一块。');
     const q=core.add(board,value);if(!q.ok)return changed(q,'');
     selected=q.id;previous=null;return changed(q,'新条已放进材料盒。');
   }
   if(type==='replace'){
     const p=pick();
     if(!p||value?.id!==p.id||value?.board!==board||typeof core.replace!=='function')return current;
     const q=core.replace(board,p.id,value.length);
     if(!q.ok)return changed(q,'');
     if(q.state===board)return changed(q,'所选条已经是 '+p.length+' 格。');
     const next=q.state.pieces.find(v=>v.id===q.id);
     if(!next)return current;
     selected=q.id;previous=null;
     return changed(q,'已原位换成 '+next.length+' 格的色条。');
   }
   if(type==='remove'){
     const p=pick();if(!p)return current;
     const q=core.remove(board,p.id);if(!q.ok)return changed(q,'');
     selected=null;previous=null;return changed(q,'已移除这块色条。');
   }
   if(type==='reset'){
     board=core.initial();selected=previous=checked=null;epoch++;
     message='课堂默认：甲 8 格，乙 12 格。';return publish();
   }
   if(type==='check'){
     if(!rails.includes(value))return current;
     checked=F({track:value,state:board,both:checked?.state===board&&(checked.track!==value||!!checked.both)});
     message='检查'+name(value)+'：铺满，而且两份一样长吗？';return publish();
   }
   return current;
 }
 publish();return F({getState:()=>current,dispatch,limit});
}
const api=F({create,limit});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLiveFractionSession=api;
})(globalThis);
