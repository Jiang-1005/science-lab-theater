(function(g){
 'use strict';
 function build({parent,onAction,onExitFocus}={}){
  if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A cube bench parent and action callback are required');
  const d=parent.ownerDocument,el=d.createElement('section');el.className='cube-bench-controls';el.hidden=true;el.setAttribute('aria-label','正方体折叠操作');
  const label=d.createElement('label'),value=d.createElement('output'),input=d.createElement('input'),head=d.createElement('div');
  head.className='cube-bench-heading';label.textContent='折叠角';label.setAttribute('for','cube-walk-angle');input.id='cube-walk-angle';input.type='range';input.min='0';input.max='90';input.step='1';input.value='0';input.setAttribute('aria-label','方片折叠角度');
  value.setAttribute('aria-hidden','true');value.setAttribute('aria-live','off');
  const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(text,action,val,aria)=>{const b=make('button',text);b.type='button';if(aria)b.setAttribute('aria-label',aria);b.addEventListener('click',()=>onAction(action,typeof val==='function'?val():val));return b;};
  const play=button('折叠','fold-play',null,'自动折叠正方体');
  play.className='cube-fold-play';play.disabled=true;
  const mode=button('拼摆','mode',()=>current?.mode==='workshop'?'demo':'workshop','自由拼摆与固定演示切换');
  mode.className='cube-workshop-toggle';
  const area=make('div',undefined,'cube-workshop-controls');area.hidden=true;
  const tools=make('div',undefined,'cube-workshop-tools');
  const place=make('button','拼摆'),mark=button('标两面','edit','mark'),reset=button('恢复十字','reset-layout');
  place.type='button';place.addEventListener('click',e=>{
   if(place.disabled||place.hidden||el.hidden||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   if(canSwap()){if(swapIntent())cancelSwap();else{armed={state:current,id:current.tile};update(current);}return;}
   onAction('edit','place');
  });
  const near=button('近看','cube-near',null,'近距离观察闭合的六个面');near.hidden=true;
  tools.append(place,mark,reset,near);
  const note=make('p',undefined,'cube-workshop-note');note.setAttribute('role','status');
  const keyboard=make('details'),ks=make('summary','键盘摆片'),moveRow=make('div',undefined,'cube-workshop-tools');
  const face=d.createElement('select');face.setAttribute('aria-label','选择待移动方片');face.append(make('option','—'));
  face.children[0].value='';for(const id of 'BCDEF'){const opt=make('option',id);opt.value=id;face.append(opt);}
  face.addEventListener('change',e=>{
   const from=swapIntent();if(!from){onAction('tile',face.value||null);return;}
   const to=face.value;
   if(keyboard.open&&!keyboard.hidden&&!face.disabled&&!face.hidden&&!e.defaultPrevented&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&to&&to!==from&&to!=='A')
     onAction('swap',{from,to});
   face.value='';
  });
  function arrow(dx,dy){const f=current?.faces?.find(p=>p.id===current?.tile);return f?{id:f.id,x:f.x+dx,y:f.y+dy}:null;}
  const steps=[[-1,0,'←','方片左移'],[1,0,'→','方片右移'],[0,-1,'↑','方片上移'],[0,1,'↓','方片下移']];
  const dirs=steps.map(([dx,dy,text,aria])=>button(text,'move',()=>arrow(dx,dy),aria));
  moveRow.append(face,...dirs);keyboard.append(ks,moveRow);
  const compare=make('div',undefined,'cube-workshop-tools');compare.hidden=true;
  const select=(aria)=>{const s=d.createElement('select');s.setAttribute('aria-label',aria);const e=make('option','—');e.value='';s.append(e);for(const id of 'ABCDEF'){const o=make('option',id);o.value=id;s.append(o);}return s;};
  const a=select('标记第一面'),b=select('标记第二面');
  function pairs(){const v=[a.value,b.value].filter(Boolean);if(new Set(v).size!==v.length){update(current);return;}onAction('pair',v);}
  a.addEventListener('change',pairs);b.addEventListener('change',pairs);
  const adjacent=button('猜相邻','prediction','adjacent'),opposite=button('猜相对','prediction','opposite');
  compare.append(a,b,adjacent,opposite);
  const checkRow=make('div',undefined,'cube-workshop-tools'),check=button('检查','check'),save=button('存观察','save');
  checkRow.append(check,save);
  const journal=make('details'),jsummary=make('summary','手记 0/6'),list=make('ol',undefined,'cube-workshop-records'),clear=button('清空手记','clear-history');
  journal.append(jsummary,list,clear);
  area.append(tools,note,keyboard,compare,checkRow,journal);
  let angle=0,current=null,historyKey='',nearActive=false,nearReady=false,playAvailable=false,playing=false,playTarget=null,armed=null;
  const setText=(n,s)=>{if(n.textContent!==s)n.textContent=s;};
  function showMessage(text){setText(note,text||'');}
  function canSwap(){return current?.mode==='workshop'&&current.edit==='place'&&current.angleDegrees===0&&!nearActive&&
    typeof current.tile==='string'&&current.tile!=='A'&&current.faces.some(f=>f.id===current.tile);}
  function swapIntent(){return !el.hidden&&canSwap()&&armed?.state===current&&armed.id===current.tile?armed.id:null;}
  function cancelSwap(){if(!armed)return false;armed=null;if(current)update(current);return true;}
  function paintSwap(){
   const from=swapIntent(),eligible=canSwap();
   setText(place,from?'取消换位':eligible?'换位':'拼摆');
   place.setAttribute('aria-label',from?'取消交换 '+from+' 方片':eligible?'交换所选 '+current.tile+' 方片':'拼摆');
   place.setAttribute('aria-pressed',String(from!==null||!eligible&&current?.edit==='place'));
   face.setAttribute('aria-label',from?'选择与 '+from+' 换位的方片':'选择待移动方片');
   for(const o of face.children)o.disabled=!!from&&o.value===from;
   if(from){face.value='';for(const d of dirs)d.disabled=true;showMessage('已选 '+from+'，点另一片换位（A 固定）。');}
  }
  function paintPlay(){
   const workshop=current?.mode==='workshop',unfold=angle===90||angle>0&&playTarget===0;
   if(label.hidden===workshop)label.hidden=!workshop;if(play.hidden!==workshop)play.hidden=workshop;
   const disabled=workshop||!playAvailable;if(play.disabled!==disabled)play.disabled=disabled;
   setText(play,playing?'暂停':unfold?'展开':'折叠');
   const aria=playing?'暂停自动折展':unfold?'自动展开正方体':'自动折叠正方体';
   if(play.getAttribute('aria-label')!==aria)play.setAttribute('aria-label',aria);
   if(play.getAttribute('aria-pressed')!==String(playing))play.setAttribute('aria-pressed',String(playing));
  }
  function setPlayback(available,running,target=null){
   playAvailable=available===true;playing=running===true;playTarget=target;paintPlay();
  }
  function update(s={}){
   const n=s.angleDegrees;if(!Number.isFinite(n))return;
   if(current!==s)armed=null;
   current=s;
   // Keep displayed and native stops matched, while a running fold may still be fractional.
   angle=n>=90?90:Math.max(0,Math.floor(n));
   if(Number(input.value)!==angle)input.value=String(angle);
   const text=angle+'°';if(value.textContent!==text){value.textContent=text;input.setAttribute('aria-valuetext',angle+' 度');}
   const active=s.mode==='workshop';area.hidden=!active;paintPlay();
   // The default demonstration owns just its original slider and one
   // mode entry. A dormant workshop must not add hidden controls/text.
   if(active&&!el.contains(area))el.append(area);
   else if(!active&&el.contains(area))area.remove();
   setText(mode,active?'演示':'拼摆');mode.setAttribute('aria-label',active?'返回固定演示':'自由拼摆');mode.setAttribute('aria-pressed',String(active));
   input.disabled=active&&(!s.analysis?.valid||nearActive);
   mode.disabled=nearActive;
   if(!active)return;
   near.hidden=!nearActive&&!(s.analysis?.valid&&n===90&&s.edit==='mark');
   setText(near,nearActive?'返回':'近看');near.setAttribute('aria-label',nearActive?'返回原折叠台':'近距离观察闭合的六个面');near.setAttribute('aria-pressed',String(nearActive));
   el.toggleAttribute('data-cube-observe',nearActive);
   place.disabled=n!==0||nearActive;reset.disabled=nearActive;mark.disabled=nearActive;
   place.setAttribute('aria-pressed',String(s.edit==='place'));mark.setAttribute('aria-pressed',String(s.edit==='mark'));keyboard.hidden=s.edit!=='place'||n!==0;compare.hidden=s.edit!=='mark';
   face.value=s.tile??'';const p=s.faces.find(f=>f.id===s.tile);
   for(let i=0;i<dirs.length;i++){const [dx,dy]=steps[i];dirs[i].disabled=!p||n!==0||Math.abs(p.x+dx)>3||Math.abs(p.y+dy)>3||s.faces.some(f=>f.x===p.x+dx&&f.y===p.y+dy);}
   a.value=s.selected[0]??'';b.value=s.selected[1]??'';
   a.disabled=b.disabled=nearActive&&!nearReady;
   adjacent.disabled=opposite.disabled=s.selected.length!==2||nearActive&&!nearReady;
   adjacent.setAttribute('aria-pressed',String(s.prediction==='adjacent'));opposite.setAttribute('aria-pressed',String(s.prediction==='opposite'));
   check.disabled=nearActive&&!nearReady;
   save.disabled=!s.checked||s.angleDegrees!==90||s.history.length>=6||nearActive&&!nearReady;
   const warning=s.analysis.valid?'可折为正方体':s.analysis.reason==='overlap'?'面位冲突，先检查':s.analysis.reason==='disconnected'?'方片未连通':s.analysis.reason==='cycle'||s.analysis.reason==='hole'?'平面有闭环或空格':'先检查布局';
   showMessage(s.message||(s.edit==='place'?(s.tile?'已选 '+s.tile+'，点空格。':'拖动方片或点选后点空格。'):s.selected.length===2?'已标 '+s.selected.join('、')+'，先猜相邻或相对。':'点面或选择两个字母。')+' '+warning+'。');
   paintSwap();
   setText(jsummary,'手记 '+s.history.length+'/6');clear.disabled=!s.history.length||nearActive&&!nearReady;
   const key=JSON.stringify(s.history);
   if(key!==historyKey){historyKey=key;list.replaceChildren(...s.history.map(row=>{
      const n=make('li','布局 '+row.layoutNumber+' · '+row.pair.join('、')+'：猜'+(row.prediction==='adjacent'?'相邻':'相对')+'，折后'+(row.verdict==='adjacent'?'相邻':'相对'));
      n.setAttribute('data-cube-layout',row.faces.map(f=>f.id+':'+f.x+','+f.y).join(';'));
      // Show the saved six labelled squares, never the current folded scene.
      const ns='http://www.w3.org/2000/svg',palette=['#f1eadc','#dceddd','#f6e2ce','#dcebed','#ebdfeb','#e4e9f7'],
       l=Math.min(...row.faces.map(f=>f.x)),r=Math.max(...row.faces.map(f=>f.x)),
       t=Math.min(...row.faces.map(f=>f.y)),b=Math.max(...row.faces.map(f=>f.y)),w=r-l+1,h=b-t+1,
       svg=(tag,attrs)=>{const o=d.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))o.setAttribute(k,String(v));return o;};
      const diagram=svg('svg',{'data-net-history-layout':row.layoutNumber,role:'img',
       'aria-label':'保存布局 '+row.layoutNumber+'：'+row.faces.map(f=>f.id+'（'+f.x+'，'+f.y+'）').join('；'),
       viewBox:'0 0 '+(w*32)+' '+(h*32),width:w*30,height:h*30,
       style:'display:block;max-width:100%;height:auto;flex:none;margin:.18em 0'});
      for(const f of row.faces){
       const x=(f.x-l)*32,y=(f.y-t)*32,marked=row.pair.includes(f.id),
        cell=svg('g',{'data-net-history-cell':f.id,'data-x':f.x,'data-y':f.y,'data-marked':marked}),
        ink=svg('text',{x:x+16,y:y+16,'font-family':'Arial,sans-serif','font-size':20,'font-weight':700,
          fill:'#183946','text-anchor':'middle','dominant-baseline':'central'});
       ink.textContent=f.id;
       cell.append(svg('rect',{x:x+1,y:y+1,width:30,height:30,rx:2,fill:palette['ABCDEF'.indexOf(f.id)],
        stroke:marked?'#9f4226':'#8aaebb','stroke-width':marked?2.2:1.2}),ink);diagram.append(cell);
      }
      n.append(diagram);return n;
   }));}
  }
  input.addEventListener('input',()=>{
   const raw=input.value,n=Number(raw);
   if(input.disabled||raw===''||!Number.isInteger(n)||n<0||n>90){input.value=String(angle);return;}
   onAction('angle',n);
  });
  el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&typeof onExitFocus==='function'){e.preventDefault();e.stopPropagation();if(cancelSwap())return;if(playing)onAction('fold-play',null);onExitFocus();}});
  head.append(label,play,value,mode,input);el.append(head);parent.append(el);update({angleDegrees:0});
  function setVisible(v){if(!v)cancelSwap();if(!v&&!el.hidden&&el.contains(d.activeElement)&&typeof onExitFocus==='function')onExitFocus();el.hidden=!v;if(!v)setPlayback(false,false);}
  function setObservation(active,ready=false){if(nearActive===!!active&&nearReady===!!ready)return;nearActive=!!active;nearReady=!!ready;if(current)update(current);}
  return {element:el,update,setVisible,showMessage,setObservation,setPlayback,swapIntent,cancelSwap};
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCubeControls=api;
})(globalThis);
