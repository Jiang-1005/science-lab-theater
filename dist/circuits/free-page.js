/* Standalone UI. No global hall or shared DC controller is changed. */
(()=>{
  'use strict';
  const api=window.DCBuilder,$=id=>document.getElementById(id),canvas=$('circuit-physical-canvas');
  const tools=[...document.querySelectorAll('[data-tool]')],history=[],future=[];
  let state=api.blank(),solution,stage,locked=false,drag=null;
  const focus={selected:null,armed:null,pin:null,slot:null,moving:false,replacing:false,lift:null,copy:null};
  const clean=()=>Object.assign(focus,{selected:null,armed:null,pin:null,slot:null,moving:false,replacing:false,lift:null,copy:null});
  const format=(n,unit)=>Number.isFinite(n)?api.format(n)+' '+unit:'—';
  const pinName=id=>{
    const [part,side]=id.split('.');
    return part+' '+('EVA'.includes(part[0])?(side==='a'?'+':'−'):side.toUpperCase());
  };
  const target=id=>api.get(state,id);
  let normalHint='';
  canvas.setAttribute('aria-describedby','hint');
  canvas.setAttribute('aria-label',canvas.getAttribute('aria-label')+' 在元件架按回车，或从读数选中器材后按移动。左右键选空位、换位器材或接线柱，回车确认，Esc 取消。');
  function keyReady(s){
    return s===state&&redoPageActive&&available()&&!drag&&!focus.lift&&!focus.copy&&
      !focus.replacing&&(focus.moving?swapNeeded():!!focus.armed)&&$('examples').hidden;
  }
  function keyHint(label,blocked=false){
    $('hint').dataset.alert=String(blocked);
    $('hint').textContent=blocked?label:label?label.replaceAll('+','正端').replaceAll('−','负端')+' · 左右键选择 · 回车确认':normalHint;
  }
  const pending=()=>focus.lift||focus.armed||focus.pin||focus.moving||focus.replacing||focus.slot!==null;
  const available=()=>!locked&&!document.hidden&&!document.querySelector('dialog[open]');
  const copyButton=$('copy'),redoButton=$('redo');
  let redoPress=null,redoReady=null,redoPageActive=true;
  function clearRedoPress(){redoPress=null;redoReady=null;}
  function redoVisible(node){
    for(let n=node;n;n=n.parentElement){
      if(n.hidden||n.hasAttribute?.('hidden'))return false;
      const style=window.getComputedStyle?.(n);
      if(style?.display==='none'||style?.visibility==='hidden'||style?.visibility==='collapse'||style?.opacity==='0')return false;
    }
    const r=node?.getBoundingClientRect?.();
    return !!r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>1&&r.height>1;
  }
  function redoContext(){
    if(!future.length||!redoPageActive||!available()||!document.hasFocus()||pending()||drag||
      !stage)return null;
    const p=target(focus.selected);
    if(p?.value!==undefined&&$('value').value!==String(p.value))return null;
    const receipt=stage.redoWitness(state);
    return receipt&&redoVisible(canvas)?{state,next:future.at(-1),receipt,stage,historySize:history.length,futureSize:future.length}:null;
  }
  function refreshRedo(){
    redoButton.hidden=!future.length;
    redoButton.disabled=!redoContext();
    redoButton.title=future.length&&redoButton.disabled?'回到完整电路画面，确认后再重做':'重做上次撤销';
  }
  function redoDrawChanged(){if(future.length)refreshRedo();}
  function redoButtonContext(){
    const ctx=redoContext(),r=redoButton.getBoundingClientRect();
    return ctx&&!redoButton.disabled&&!redoButton.hidden&&redoVisible(redoButton)?
      {...ctx,rect:[r.left,r.top,r.width,r.height]}:null;
  }
  function sameRedo(a,b){
    return !!a&&!!b&&a.state===b.state&&a.next===b.next&&a.receipt===b.receipt&&a.stage===b.stage&&
      a.historySize===b.historySize&&a.futureSize===b.futureSize&&a.rect.every((n,i)=>n===b.rect[i]);
  }
  function redoPacket(owner,e,ending=false){
    try{
      const list=e.getCoalescedEvents?.()??[];
      if(!Array.isArray(list))return false;
      let stamp=owner.stamp;
      for(const s of [...list,e]){
        const terminal=ending&&s.button===0&&s.buttons===0&&s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY;
        if(s.pointerId!==owner.id||s.pointerType!==owner.type||s.isPrimary!==true||s.ctrlKey||s.altKey||s.metaKey||
          ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||
          Math.hypot(s.clientX-owner.x,s.clientY-owner.y)>7||
          !(terminal?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===0||s.button===-1)))return false;
        stamp=s.timeStamp;
      }
      if(ending&&(e.button!==0||e.buttons!==0))return false;
      owner.stamp=stamp;return true;
    }catch(_){return false;}
  }
  // A duplicate carries only the selected, explicitly committed numerical
  // parameter. It is never a copy of terminals, wires or an uncommitted input.
  function copyContext(){
    const p=target(focus.selected);
    if(!available()||pending()||!p||!['E','R','L'].includes(p.t)||p.value===undefined||state.items.length>=api.slots||
       $('value').value!==String(p.value))return null;
    return {state,id:p.id,t:p.t,value:p.value};
  }
  function refreshCopy(){
    const p=target(focus.selected);
    copyButton.hidden=!p||!['E','R','L'].includes(p.t)||p.value===undefined||!!pending();
    copyButton.disabled=!copyContext();
    if(p&&p.value!==undefined){
      copyButton.setAttribute('aria-label','复制 '+p.id+' 的已设参数，不复制导线');
      copyButton.title=$('value').value!==String(p.value)?'先设定或还原参数，再复制':
        state.items.length>=api.slots?'台面已满，请先移除器材':'复制已设参数，不复制导线';
    }
  }
  function error(message){
    $('hint').textContent=message;$('hint').dataset.alert='true';
  }
  function update(message='',stagedRedo=false){
    clearCopyPress();clearRedoPress();
    const {selected,armed,pin,moving,slot}=focus,p=target(selected),m=p&&solution.readings[p.id];
    const held=focus.lift,live=held?held.solution:solution;
    const {source,battery,level}=live;
    $('status').textContent=live.message;$('status').dataset.level=level;
    $('status').dataset.code=live.code;
    const absorption=source&&Number.isFinite(source.w)&&source.w>0;
    const signed=n=>Number.isFinite(n)?(absorption?n:-n):null;
    const row=$('electrical');row.replaceChildren();
    const summary=source?[battery.id+(source.v===null?' 无解':source.i===null?' 分流未定':absorption?' 吸收':' 输出'),format(source.v,'V'),format(signed(source.i),'A'),format(signed(source.w),'W')]:['电源读数','— V','— A','— W'];
    summary.forEach((text,i)=>{const el=document.createElement(i?'span':'small');el.textContent=text;row.append(el)});
    $('undo').disabled=locked||!!held||!history.length;
    $('clear').disabled=locked||!!held;
    $('readings').disabled=$('clear').disabled||!state.items.length;
    $('menu').disabled=!!held;
    $('show-diagram').disabled=$('readings').disabled;
    $('cancel').hidden=!pending();
    for(const b of tools){
      b.setAttribute('aria-pressed',String(armed===b.dataset.tool));b.disabled=locked||!!held||focus.replacing&&b.dataset.tool==='W';
    }
    canvas.dataset.placement=String(!!pending());
    const hint=$('hint');hint.dataset.alert='false';
    $('controls').hidden=!p||!!pending();
    let text;
    if(held)text=held.id+' 已拔出 '+pinName(held.from)+' · 点另一接线柱';
    else if(pin){
      const n=state.wires.filter(w=>w.a===pin||w.b===pin).length;
      text=pinName(pin)+' 已选'+(n?' · 已接 '+n+' 根':'')+' · 点另一接线柱';
    }
    else if(focus.copy){
      const {id,t,value}=focus.copy;
      text='复制 '+id+' · '+String(value)+' '+(t==='E'?'V':'Ω')+' · 点空位放置，不复制导线';
    }
    else if(armed==='W')text='接线 · 依次点两个接线柱';
    else if(armed)text='点空位放置'+api.names[armed];
    else if(focus.replacing)text='选器材替换 '+p.id+' · 两端接线保留';
    else if(moving)text='点空位移动 '+p.id+'；点另一件互换位置，接线随器材';
    else if(slot!==null)text='已选空位 · 点下方器材放置';
    else if(p){
      const isWire=p.t==='W',isSwitch=p.t==='S',value=p.value!==undefined;
      $('remove').textContent=isWire?'拆线':'删除';$('move').hidden=$('replace').hidden=isWire;
      $('switch').hidden=!isSwitch;$('switch').textContent=p.closed?'断开开关':'闭合开关';
      $('adjust').hidden=!value;
      if(value){
        const input=$('value'),[min,max]=api.interval(p.t);
        input.value=String(p.value);input.min=String(min);input.max=String(max);
        $('input-name').textContent=p.t==='E'?'电压':p.t==='L'?'灯阻':'阻值';
        input.setAttribute('aria-label',p.id+' '+$('input-name').textContent);
        $('unit').textContent=p.t==='E'?'V':'Ω';
      }
      const head=isWire?p.id+'  '+pinName(p.a)+' → '+pinName(p.b):p.id+' '+(p.t==='L'?'定阻灯泡':api.names[p.t]);
      const metrics=isWire||p.t==='A'?format(m.i,'A'):p.t==='V'?format(m.v,'V'):
        [format(m.v,'V'),format(m.i,'A'),format(m.w,'W')].join(' · ');
      text=head+(p.t==='E'?'（吸收为正）':'')+'　'+metrics+(isWire?' · 点或拖一端改接':'');
    }else text=state.items.length?'点两接线柱连线 · 点器材修改，点导线拆除':'选元件，点空位放置 · 点两个接线柱连线';
    hint.textContent=normalHint=message||text;
    refreshCopy();
    if(!stagedRedo)stage?.render(held?held.board:state,live,focus);
    refreshRedo();
  }
  function commit(next,id=null,message='',linked=null){
    if(next!==state){
      history.push(state);if(history.length>60)history.shift();future.length=0;state=next;
      solution=api.solve(state);
    }
    clean();focus.selected=id;
    if(solution.level==='danger'&&linked){
      focus.selected=linked;
      message=focus.selected+' 已选 · 可拆线或撤销';
    }
    update(message);
  }
  function change(action,message=''){
    if(!available())return;
    const r=api.edit(state,action);
    if(r.error)return error(r.error);
    commit(r.state,r.id,message);
  }
  function startWire(id){
    clean();focus.pin=id;focus.armed='W';update();
  }
  function connect(a,b){
    if(!available())return;
    if(a===b){error('同一接线柱不能自接，请点另一端');return}
    const r=api.edit(state,{kind:'wire',a,b});
    if(r.error){clean();update();error(r.error);return}
    commit(r.state,null,r.id+' 已连接 · 可继续点两端接线',r.id);
  }
  // Solve the board without the held conductor. The committed graph and
  // undo stack stay untouched until a different real jack accepts the end.
  function lift(from){
    const w=target(focus.selected);
    if(!available()||w?.t!=='W'||(from!==w.a&&from!==w.b))return false;
    const board=api.edit(state,{kind:'remove',id:w.id}).state;
    clean();
    focus.lift={id:w.id,from,fixed:from===w.a?w.b:w.a,board,solution:api.solve(board)};
    update();
    return true;
  }
  function restore(message){
    if(!focus.lift)return;
    const {id}=focus.lift;
    clean();focus.selected=id;update();
    if(message)error(message+'，已恢复 '+id);
  }
  function replug(to){
    if(!focus.lift)return;
    if(!available()||!to)return restore('未落在接线柱');
    const {id,from}=focus.lift;
    if(to===from)return restore();
    const r=api.edit(state,{kind:'replug',id,from,to});
    if(r.error)return restore(r.error);
    commit(r.state,null,id+' 已改接至 '+pinName(to)+' · 可撤销',id);
  }
  function swapNeeded(){
    const p=target(focus.selected);
    return redoPageActive&&available()&&!!focus.moving&&!drag&&!!p&&p.t!=='W'&&
      !focus.pin&&!focus.armed&&!focus.copy&&!focus.replacing&&!focus.lift;
  }
  function replaceNeeded(){
    const p=target(focus.selected);
    return redoPageActive&&available()&&focus.replacing&&!!p&&p.t!=='W'&&
      !focus.pin&&!focus.armed&&!focus.copy&&!focus.moving&&!focus.lift;
  }
  function swap(from,to){
    if(!swapNeeded()||focus.selected!==from||from===to)return;
    const a=target(from),b=target(to);
    if(!a||!b||a.t==='W'||b.t==='W')return;
    const r=api.edit(state,{kind:'swap-position',id:from,with:to});
    if(r.error)return error(r.error);
    commit(r.state,r.id,from+' ↔ '+to+' 已互换位置 · 接线随器材，可撤销');
  }
  function move(id,slot){change({kind:'move',id,slot})}
  function place(t,slot){change({kind:'place',t,slot})}
  function tap(t){
    if(!available())return;
    if(focus.lift)return replug(t.kind==='pin'?t.id:null);
    if(focus.copy){
      const {id, t:type, value}=focus.copy,source=target(id);
      if(!source||source.t!==type||source.value!==value){clean();update();return}
      if(t.kind!=='seat'||t.slot===null||state.items.some(p=>p.slot===t.slot))
        return error('请点未被器材或导线遮挡的空位，或取消复制');
      const placed=api.edit(state,{kind:'place',t:type,slot:t.slot});
      if(placed.error)return error(placed.error);
      const sized=api.edit(placed.state,{kind:'value',id:placed.id,value});
      if(sized.error)return error(sized.error);
      commit(sized.state,placed.id,placed.id+' 已复制参数 · 尚未接线，可撤销');
      return;
    }
    if(focus.replacing)return error('请从下方选择替换器材，或取消');
    if(focus.moving){
      if(t.kind!=='seat'||t.slot===null)return error('请点空位移动；完整台面可点另一件器材本体互换');
      return move(focus.selected,t.slot);
    }
    if(focus.armed&&focus.armed!=='W'){
      if(t.kind!=='seat'||t.slot===null||state.items.some(p=>p.slot===t.slot))return error('请选择未被遮挡的空位放置'+api.names[focus.armed]);
      return place(focus.armed,t.slot);
    }
    if(t.kind==='pin'){
      if(focus.pin)return connect(focus.pin,t.id);
      if(!lift(t.id))startWire(t.id);
      return;
    }
    if(focus.armed==='W'){
      if(t.kind==='seat'){clean();update();return}
      error('请点圆形接线柱，或取消接线');return;
    }
    if(t.kind==='seat'){
      const was=focus.slot===t.slot;
      clean();if(!was&&t.slot!==null&&!state.items.some(p=>p.slot===t.slot))focus.slot=t.slot;
      update();return;
    }
    if(t.kind==='part'&&t.actuator){change({kind:'toggle',id:t.id});return}
    clean();focus.selected=t.id;update();
  }
  function arm(t){
    if(!available())return;
    stage.cancel();
    if(focus.replacing){change({kind:'replace',id:focus.selected,t});return}
    if(focus.slot!==null&&t!=='W'){place(t,focus.slot);return}
    const toggle=focus.armed===t&&!focus.copy;
    clean();if(!toggle)focus.armed=t;update();
  }
  // The native rack keeps its existing tap, touch-release and drop actions.
  // A captured pointer owns exactly one packet stream; rejection cannot be
  // converted into a new rack click by the browser's terminal click.
  const rackClickFence=new WeakMap(),rackRejectedDown=new WeakSet();
  const rackBox=el=>{const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
  const rackBoxOK=r=>r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
  const sameRackBox=(a,b)=>a.every((x,i)=>x===b[i]);
  function rackReady(button){
    return redoPageActive&&available()&&document.hasFocus()&&!!stage&&button.isConnected&&!button.disabled;
  }
  function rackFrame(d){
    return !!d&&rackReady(d.button)&&d.state===state&&d.stage===stage&&
      Object.keys(d.focus).every(k=>d.focus[k]===focus[k])&&d.button.hasPointerCapture(d.id)&&
      sameRackBox(d.box,rackBox(canvas))&&sameRackBox(d.sourceBox,rackBox(d.button));
  }
  function rackPacket(d,e,ending=false){
    try{
      const list=e.getCoalescedEvents?.()??[];
      if(!Array.isArray(list)||!Number.isFinite(e.timeStamp))return false;
      let stamp=d.stamp,far=d.far;
      for(const s of [...list,e]){
        const terminal=ending&&s.button===0&&s.buttons===0&&s.timeStamp===e.timeStamp&&
          s.clientX===e.clientX&&s.clientY===e.clientY;
        if(s.pointerId!==d.id||s.pointerType!==d.type||s.isPrimary!==true||s.ctrlKey||s.altKey||s.metaKey||
          ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||s.timeStamp>e.timeStamp||
          !(terminal?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===0||s.button===-1)))return false;
        if(Math.hypot(s.clientX-d.x,s.clientY-d.y)>d.slop)far=true;
        stamp=s.timeStamp;
      }
      if(ending&&(e.button!==0||e.buttons!==0))return false;
      d.stamp=stamp;d.far=far;return true;
    }catch(_){return false;}
  }
  function dismissDrag(rejected=false){
    const held=drag;drag=null;
    if(held&&rejected)rackClickFence.set(held.button,'rejected');
    $('ghost')?.remove();
    if(held&&held.button.hasPointerCapture(held.id))try{held.button.releasePointerCapture(held.id)}catch(_){}
    if(held&&future.length)refreshRedo();
  }
  document.addEventListener('pointerdown',e=>{
    if(!drag)return;
    rackRejectedDown.add(e);dismissDrag(true);
  },true);
  for(const event of ['scroll','resize','pagehide'])
    window.addEventListener(event,()=>{if(drag)dismissDrag(true)},true);
  for(const button of tools){
    const type=button.dataset.tool;
    button.addEventListener('click',e=>{
      const fence=rackClickFence.get(button);
      if(fence&&(e.detail||e.pointerType)){
        if(fence==='once')rackClickFence.delete(button);
        return;
      }
      if(drag){dismissDrag(true);return}
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const keyboard=e.isTrusted&&e.detail===0&&document.activeElement===button;
      arm(type);
      if(keyboard&&stage&&keyReady(state)){
        canvas.focus({preventScroll:true});
        stage.beginKeys(button);
      }
    });

    button.addEventListener('pointerdown',e=>{
      if(drag||rackRejectedDown.has(e)){
        dismissDrag(true);rackClickFence.set(button,'rejected');return;
      }
      const d={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,stamp:e.timeStamp,button,moved:false,far:false,
        slop:e.pointerType==='touch'?13:8,state,stage,focus:{...focus},box:rackBox(canvas),sourceBox:rackBox(button)};
      if(e.button!==0||!Number.isFinite(d.id)||!['mouse','pen','touch'].includes(d.type)||
        !redoPageActive||!available()||!stage||!button.isConnected||button.disabled||!rackBoxOK(d.box)||!rackBoxOK(d.sourceBox)||
        !button.contains(document.elementFromPoint(e.clientX,e.clientY))||!rackPacket(d,e)){
        rackClickFence.set(button,'rejected');return;
      }
      // Like the existing canvas press, the rack can claim native focus
      // on the first real press from a focused parent catalogue.
      button.focus?.({preventScroll:true});
      if(!rackReady(button)){rackClickFence.set(button,'rejected');return;}
      if(replaceNeeded())d.replaceFrame=stage.replacementWitness(state,focus.selected);
      rackClickFence.delete(button);drag=d;
      try{button.setPointerCapture(e.pointerId)}catch(_){dismissDrag(true);return}
      if(!rackFrame(d)){dismissDrag(true);return}
      if(future.length)refreshRedo();
    });
    // Chromium can start a fling despite touch-action:none, consuming the
    // next toolbar tap. Keep the rack drag and the native Undo click separate.
    button.addEventListener('touchmove',e=>{
      if(e.isTrusted&&e.cancelable&&e.touches.length===1&&drag?.button===button&&
         drag.type==='touch'&&drag.moved&&rackFrame(drag))e.preventDefault();
    },{passive:false});
    button.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId||drag.button!==button)return;
      if(!rackFrame(drag)||!rackPacket(drag,e)){dismissDrag(true);return}
      if(!drag.moved&&drag.far){
        drag.moved=true;
        const tag=document.createElement('div');tag.id='ghost';
        const sample=button.querySelector('.sample');
        if(sample)tag.append(sample.cloneNode(true));
        tag.append(api.names[type]);document.body.append(tag);
        drag.margin=tag.offsetWidth/2+4;drag.top=tag.offsetHeight*1.4+4;
      }
      if(drag.moved){
        const x=Math.max(drag.margin,Math.min(innerWidth-drag.margin,e.clientX));
        Object.assign($('ghost').style,{left:x+'px',top:Math.max(drag.top,e.clientY)+'px'});
      }
    });
    button.addEventListener('pointerup',e=>{
      if(drag?.id!==e.pointerId||drag.button!==button)return;
      if(!rackFrame(drag)||!rackPacket(drag,e,true)){dismissDrag(true);return}
      const moved=drag.moved||drag.far,leaf=document.elementFromPoint(e.clientX,e.clientY),replacementFrame=drag.replaceFrame;
      if(moved?leaf!==canvas:!button.contains(leaf)){dismissDrag(true);return}
      dismissDrag();
      // The browser may suppress click after a small touch motion. Commit
      // once on release over this tool and consume any follow-up click.
      if(!moved&&e.pointerType==='touch'){
        rackClickFence.set(button,'once');arm(type);
      }else if(moved){
        rackClickFence.set(button,'once');
        if(!available())return;
        if(type==='W'){
          const id=stage.dropPin(e.clientX,e.clientY);
          if(id)startWire(id);
          return;
        }
        if(focus.replacing){
          if(stage.dropReplacement(e.clientX,e.clientY,focus.selected,state,replacementFrame))arm(type);
          else error('请放在要替换的器材上，或直接点工具架器材');
        }else{const slot=stage.dropSlot(e.clientX,e.clientY);if(slot!==null)place(type,slot);else error('请放到未被器材或导线遮挡的空位');}
      }
    });
    for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{
      if(drag?.id===e.pointerId&&drag.button===button&&
        (event!=='lostpointercapture'||!button.hasPointerCapture(e.pointerId)))dismissDrag(true);
    });
  }
  function undo(){
    if(focus.lift){stage.cancel();return}
    if(!available()||!history.length)return;
    stage.cancel();future.push(state);if(future.length>60)future.shift();state=history.pop();solution=api.solve(state);clean();update();
  }
  function redo(){
    const ctx=redoContext();if(!ctx)return;
    const before=state,oldSolution=solution,oldFocus={...focus},
      nextFocus={selected:null,armed:null,pin:null,slot:null,moving:false,replacing:false,lift:null,copy:null};
    try{
      const nextSolution=api.solve(ctx.next);
      stage.cancel();stage.render(ctx.next,nextSolution,nextFocus);
      if(stage!==ctx.stage||state!==before||!redoPageActive||!available()||drag||pending()||
        history.length!==ctx.historySize||future.length!==ctx.futureSize||future.at(-1)!==ctx.next||
        !stage.redoWitness(ctx.next))throw Error('redo frame unavailable');
      state=ctx.next;solution=nextSolution;clean();update('已重做 · 可撤销',true);
    }catch(_){
      state=before;solution=oldSolution;Object.assign(focus,oldFocus);
      try{update();}catch(__){}
      error('画面未能恢复，原电路保留。');return;
    }
    future.pop();history.push(before);if(history.length>60)history.shift();
    $('undo').disabled=locked||!history.length;refreshRedo();
  }
  function cancel(){stage?.cancel();clean();update()}
  // The toolbar is right-aligned. Reveal redo on the left so a second
  // tap at the undo position cannot become a different command.
  $('undo').before?.(redoButton);
  $('undo').onclick=e=>{if((e?.detail??0)<=1)undo()};
  $('cancel').onclick=cancel;
  redoButton.addEventListener('pointerdown',e=>{
    clearRedoPress();
    const ctx=redoButtonContext(),owner={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,stamp:e.timeStamp};
    if(ctx&&Number.isFinite(owner.id)&&['mouse','pen','touch'].includes(owner.type)&&e.button===0&&redoPacket(owner,e))redoPress={...owner,ctx};
  });
  redoButton.addEventListener('pointermove',e=>{
    if(redoPress&&(!sameRedo(redoPress.ctx,redoButtonContext())||!redoPacket(redoPress,e)))clearRedoPress();
  });
  redoButton.addEventListener('pointerup',e=>{
    const owner=redoPress;clearRedoPress();
    if(owner&&sameRedo(owner.ctx,redoButtonContext())&&redoPacket(owner,e,true)&&
      redoButton.contains(document.elementFromPoint(e.clientX,e.clientY)))redoReady=owner.ctx;
  });
  for(const k of ['pointercancel','blur'])redoButton.addEventListener(k,clearRedoPress);
  for(const k of ['pointerleave','lostpointercapture'])redoButton.addEventListener(k,()=>{if(redoPress)clearRedoPress();});
  redoButton.addEventListener('click',e=>{
    const ctx=redoButtonContext(),ready=redoReady,held=!!redoPress;clearRedoPress();
    if(!ctx||held||e.ctrlKey||e.altKey||e.metaKey||
      !(e.detail===0?document.activeElement===redoButton:e.detail===1&&sameRedo(ready,ctx)))return;
    redo();
    if(redoButton.hidden)$('undo').focus?.({preventScroll:true});
  });
  $('replace').onclick=()=>{if(available()&&focus.selected){focus.replacing=true;update()}};
  // Bind a physical button press to the actual currently selected source.
  // Keyboard/screen-reader activation has no pointer press and remains native.
  let copyPress=null,copyReady=null;
  const sameCopy=(a,b)=>!!a&&!!b&&a.state===b.state&&a.id===b.id&&a.value===b.value;
  function clearCopyPress(){copyPress=null;copyReady=null}
  $('value').addEventListener('input',()=>{clearCopyPress();clearRedoPress();refreshCopy();refreshRedo()});
  copyButton.addEventListener('pointerdown',e=>{
    clearCopyPress();
    const source=copyContext();
    if(e.isPrimary&&e.button===0&&source)copyPress={...source,pointerId:e.pointerId,pointerType:e.pointerType};
  });
  copyButton.addEventListener('pointerup',e=>{
    const press=copyPress;clearCopyPress();
    if(press&&e.isPrimary&&e.button===0&&e.pointerId===press.pointerId&&e.pointerType===press.pointerType&&
       sameCopy(press,copyContext())&&copyButton.contains(document.elementFromPoint(e.clientX,e.clientY)))copyReady=press;
  });
  copyButton.addEventListener('pointercancel',clearCopyPress);
  copyButton.addEventListener('lostpointercapture',()=>{copyPress=null});
  copyButton.onclick=e=>{
    const source=copyContext(),ready=copyReady,wasPressed=!!copyPress;clearCopyPress();
    if(!source||wasPressed||((e.detail||e.pointerType)&&!sameCopy(ready,source)))return;
    stage.cancel();clean();focus.copy={id:source.id,t:source.t,value:source.value};
    focus.armed=source.t;update();
  };
  $('move').onclick=e=>{
    if(!available()||!focus.selected)return;
    const button=$('move'),keyboard=e.isTrusted&&e.detail===0&&document.activeElement===button;
    focus.moving=true;update();
    if(keyboard&&stage&&keyReady(state)){
      canvas.focus({preventScroll:true});
      stage.beginKeys(button);
    }
  };
  $('remove').onclick=()=>change({kind:'remove',id:focus.selected},'已移除 · 可撤销');
  $('switch').onclick=()=>change({kind:'toggle',id:focus.selected});
  $('adjust').onsubmit=e=>{
    e.preventDefault();
    const input=$('value'),id=focus.selected,value=input.valueAsNumber;
    change({kind:'value',id,value});
    // Unsubmitted edits keep native text history. Enter ends editing.
    if(document.activeElement===input&&available()&&id===focus.selected&&target(id)?.value===value)
      $('adjust').querySelector('button').focus({preventScroll:true});
  };
  $('top').onclick=()=>stage?.home(true);$('home').onclick=()=>stage?.home();
  function menu(open){$('examples').hidden=!open;$('menu').setAttribute('aria-expanded',String(open))}
  // Chromium sometimes omits click for the first touch after a cable drag.
  // Accept a single release on the menu itself, leaving keyboard clicks intact.
  const menuButton=$('menu');
  let menuPress=null,menuHandled=false;
  menuButton.addEventListener('pointerdown',e=>{
    menuHandled=false;
    menuPress=e.isPrimary&&e.pointerType==='touch'?e:null;
  });
  menuButton.addEventListener('pointercancel',()=>{menuPress=null});
  menuButton.addEventListener('pointerup',e=>{
    const start=menuPress;menuPress=null;
    if(start?.pointerId!==e.pointerId||Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>13)return;
    if(!menuButton.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
    menuHandled=true;menu($('examples').hidden);
  });
  menuButton.onclick=e=>{
    if(menuHandled&&e.detail){menuHandled=false;return}
    menu($('examples').hidden);
  };
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('nav'))menu(false)},true);
  for(const b of document.querySelectorAll('[data-preset]'))b.onclick=()=>{
    if(!available())return;
    menu(false);
    const name=b.dataset.preset,blank=name==='blank',empty=!state.items.length;
    stage.cancel();
    commit(blank&&empty?state:api.example(name),null,blank?(empty?'拖器材到空位 · 点两个接线柱连线':'已清空 · 可撤销'):'');
    stage.home();
  };
  // One row per original two-terminal item. Flip rows only to shorten
  // leads. A crossing has a paper gap and never joins two terminals.
  function showDiagram(){
    if(!available()||!stage||drag||focus.lift||!state.items.length)return;
    const svg=$('diagram').querySelector('svg'),pins=new Map(),rows=[];
    svg.replaceChildren();
    const add=(tag,attrs,text)=>{
      const el=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      if(text!==undefined)el.textContent=text;
      svg.append(el);return el;
    };
    const label=(x,y,t)=>add('text',{x,y},t);
    for(const p of state.items){
      const [a,b]=api.pins(p),row={p,cross:0,index:rows.length,load:0};
      let vote=0;
      for(const w of state.wires)for(const id of [a,b]){
        const other=pins.get(id===w.a?w.b:id===w.b?w.a:null);
        if(other)vote+=other.side*(id===a?1:-1);
      }
      row.side=vote>0?1:-1;rows.push(row);
      for(const id of [a,b])pins.set(id,{row,side:id===a?row.side:-row.side,leads:[]});
    }
    const paths=state.wires.map(w=>({w,a:pins.get(w.a),b:pins.get(w.b)}));
    // Each flip removes at least one cross-board run. Never swap pin identities.
    for(let changed=true;changed;){
      changed=false;
      for(const row of rows){
        let score=0;
        for(const {a,b} of paths)if((a.row===row)!==(b.row===row))score+=a.side*b.side;
        if(score>=0)continue;
        row.side*=-1;changed=true;
        for(const id of api.pins(row.p))pins.get(id).side*=-1;
      }
    }
    // Nest long leads outside short ones. At a shared post sort exits
    // by direction and lane so a fan never cuts through its own leads.
    const span=e=>Math.abs(e.a.row.index-e.b.row.index),used={1:0,'-1':0};
    const lane=n=>n.side*(88+10*used[n.side]++);
    for(const {a,b} of paths){
      for(let i=Math.min(a.row.index,b.row.index);i<Math.max(a.row.index,b.row.index);i++)rows[i].load++;
    }
    for(const [i,e] of [...paths].sort((x,y)=>span(x)-span(y)).entries()){
      const {a,b,w}=e,top=a.row.index<=b.row.index?a.row:b.row;
      e.x=lane(a);e.end=a.side===b.side?e.x:lane(b);
      if(e.x!==e.end){
        // Run across the least busy gap between these two rows.
        let row=top;
        for(let j=top.index+1;j<top.index+span(e);j++)if(rows[j].load<row.load)row=rows[j];
        row.load++;e.gap={row,track:row.cross++};
      }
      for(const n of [a,b])n.leads.push({w,order:n.row===top?2*paths.length-i:i});
    }
    for(const n of pins.values())n.leads.sort((a,b)=>a.order-b.order);
    let height=0;
    for(const row of rows){
      row.fan=Math.max(0,Math.max(...api.pins(row.p).map(id=>pins.get(id).leads.length))-4)*4;
      row.y=height+36+row.fan;height+=62+9*row.cross+2*row.fan;
    }
    const width=Math.max(176+10*(used[1]+used[-1]),Math.min(320,Math.ceil(.82*height)));
    svg.setAttribute('viewBox',[-width/2+5*(used[1]-used[-1]),0,width,height].join(' '));
    svg.style.minWidth=width*.875+'px';svg.style.maxWidth=width*1.3+'px';
    const descriptions=[];
    for(const {a,b,w,x,end,gap} of paths){
      const turn=n=>n.row.y+(n.leads.findIndex(e=>e.w===w)-(n.leads.length-1)/2)*8;
      const mid=gap?' V'+(gap.row.y+gap.row.fan+25+9*gap.track)+' H'+end:'';
      const run=a.side*80+' '+turn(a)+' H'+x+mid+' V'+turn(b)+' H'+b.side*80;
      const d='M'+a.side*64+' '+a.row.y+' L'+run+' L'+b.side*64+' '+b.row.y;
      add('path',{d:'M'+run,stroke:'var(--sheet)','stroke-width':6});
      add('path',{d,stroke:'var(--teal)','data-wire':w.id});
      descriptions.push(w.id+' '+pinName(w.a)+' → '+pinName(w.b));
    }
    for(const {p,y,side} of rows){
      const m=solution.readings[p.id],t=p.t;
      const reading=t==='A'?m.i:m.v;
      const value=t==='S'?(p.closed?'闭合':'断开'):
        t==='A'||t==='V'?(Number.isFinite(reading)?format(reading,t):'未定'):
        (t==='E'&&m.v===null?'设定 ':'')+format(p.value,t==='E'?'V':'Ω');
      const symbol={E:'M-64 0H-5M-5-14V14M5-7V7M5 0H64',R:'M-64 0H-18V-7H18V7H-18V0M18 0H64',
        S:'M-64 0H-16L16 '+(p.closed?'0':'-14')+'M16 0H64',L:'M-64 0H-13M13 0H64M-9-9L9 9M-9 9L9-9'};
      add('path',{d:symbol[t]||'M-64 0H-13M13 0H64',transform:'translate(0 '+y+') scale('+(-side)+' 1)','data-part':p.id});
      if('LAV'.includes(t))add('circle',{cx:0,cy:y,r:13});
      if(t==='A'||t==='V')label(0,y+5,t);
      if(t==='S')for(const cx of [-16,16])add('circle',{cx,cy:y,r:3,fill:'var(--sheet)'});
      label(0,y-19,p.id+'  '+value);descriptions.push(p.id+' '+api.names[t]+' '+value);
      for(const id of api.pins(p)){
        const n=pins.get(id);
        add('circle',{cx:n.side*64,cy:y,r:3.5,fill:n.leads.length?'currentColor':'var(--sheet)'});
        const mark=pinName(id).split(' ')[1];
        const terminal=label(n.side*53,y+16,mark);
        if(mark==='+')terminal.style.fill='#a5311c';
      }
    }
    svg.setAttribute('aria-label',descriptions.join('，'));
    $('diagram-status').dataset.level=solution.level;
    $('diagram-status').textContent=solution.message+' · 交叉处不相连';
    menu(false);$('menu').focus();$('diagram').showModal();
    svg.parentElement.scrollTop=svg.parentElement.scrollLeft=0;
  }
  $('show-diagram').onclick=showDiagram;
  $('help').onclick=()=>{menu(false);if(focus.copy)cancel();$('info').showModal()};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  for(const dialog of [$('read-dialog'),$('info'),$('diagram')])dialog.addEventListener('close',refreshRedo);
  $('readings').onclick=()=>{
    if(focus.copy)cancel();
    const rows=$('rows');
    rows.innerHTML='<div class="keys"><b>选中</b><b>电压 V</b><b>电流 A</b><b>功率 W</b></div>';
    for(const p of [...state.items,...state.wires]){
      const row=document.createElement('button'),m=solution.readings[p.id];
      row.dataset.select=p.id;
      for(const text of [p.id+' '+api.names[p.t],api.format(m.v),api.format(m.i),api.format(m.w)]){
        const t=document.createElement('span');t.textContent=text;row.append(t);
      }
      if(p.t==='W'){
        const caption=document.createElement('small');caption.textContent=pinName(p.a)+' → '+pinName(p.b);row.append(caption);
      }
      row.onclick=()=>{$('read-dialog').close();clean();focus.selected=p.id;update()};
      rows.append(row);
    }
    $('read-dialog').showModal();
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('examples').hidden){menu(false);$('menu').focus();return}
    if(!available()||e.target.tagName==='INPUT')return;
    if(e.key==='Escape')cancel();
    if(e.ctrlKey||e.metaKey){
      const key=e.key.toLowerCase(),redoKey=key==='y'||key==='z'&&e.shiftKey;
      if(redoKey){
        if(e.ctrlKey&&e.metaKey||e.altKey||e.repeat||e.isComposing||
          ['TEXTAREA','SELECT'].includes(e.target.tagName)||e.target.isContentEditable)return;
        e.preventDefault();clearRedoPress();redo();
      }else if(key==='z'){e.preventDefault();undo()}
    }
    if(e.key==='Delete'&&focus.selected&&!e.repeat)change({kind:'remove',id:focus.selected});
  });
  function retire(){
    clearCopyPress();
    dismissDrag(true);stage?.cancel();
    if(pending()){clean();update()}
  }
  window.addEventListener('pointerdown',clearRedoPress,true);
  window.addEventListener('scroll',clearRedoPress,true);
  window.addEventListener('resize',clearRedoPress);
  window.addEventListener('focus',refreshRedo);
  window.addEventListener('blur',()=>{clearRedoPress();retire();refreshRedo();});
  window.addEventListener('pagehide',()=>{redoPageActive=false;clearRedoPress();refreshRedo();});
  window.addEventListener('pageshow',()=>{redoPageActive=true;refreshRedo();});
  document.addEventListener('visibilitychange',()=>{clearRedoPress();refreshRedo();});
  window.addEventListener('pagehide',()=>{if(focus.copy||copyPress||copyReady)retire()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)retire()});
  function lost(on){
    clearCopyPress();
    locked=on;$('error').hidden=!on;
    clean();update(on?'实物视图暂停，原接线保留':'');
  }
  solution=api.solve(state);
  try{
    stage=window.DCFreeStage.create(canvas,{tap,keyReady,keyHint,pinName,move,swap,swapNeeded,replaceNeeded,link:connect,lift,restore,replug,lost,redoDrawChanged,redoNeeded:()=>future.length>0&&redoPageActive&&available()&&!pending()&&!drag});update();
  }catch(e){
    stage=null;lost(true);console.warn('DC physical view unavailable',e);
  }
})();
