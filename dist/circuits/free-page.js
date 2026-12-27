/* Standalone UI. No global hall or shared DC controller is changed. */
(()=>{
  'use strict';
  const api=window.DCBuilder,$=id=>document.getElementById(id),canvas=$('circuit-physical-canvas');
  const tools=[...document.querySelectorAll('[data-tool]')],history=[];
  let state=api.blank(),solution,stage,locked=false,drag=null;
  const focus={selected:null,armed:null,pin:null,slot:null,moving:false,replacing:false,lift:null};
  const clean=()=>Object.assign(focus,{selected:null,armed:null,pin:null,slot:null,moving:false,replacing:false,lift:null});
  const format=(n,unit)=>Number.isFinite(n)?api.format(n)+' '+unit:'—';
  const pinName=id=>{
    const [part,side]=id.split('.');
    return part+' '+('EVA'.includes(part[0])?(side==='a'?'+':'−'):side.toUpperCase());
  };
  const target=id=>api.get(state,id);
  const pending=()=>focus.lift||focus.armed||focus.pin||focus.moving||focus.replacing||focus.slot!==null;
  const available=()=>!locked&&!document.hidden&&!document.querySelector('dialog[open]');
  function error(message){
    $('hint').textContent=message;$('hint').dataset.alert='true';
  }
  function update(message=''){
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
    $('clear').disabled=$('readings').disabled=locked||!!held||!state.items.length;
    $('menu').disabled=!!held;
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
    else if(armed==='W')text='接线 · 依次点两个接线柱';
    else if(armed)text='点空位放置'+api.names[armed];
    else if(focus.replacing)text='选器材替换 '+p.id+' · 两端接线保留';
    else if(moving)text='点空位移动 '+p.id+'，保留接线';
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
    hint.textContent=message||text;
    stage?.render(held?held.board:state,live,focus);
  }
  function commit(next,id=null,message='',linked=null){
    if(next!==state){
      history.push(state);if(history.length>60)history.shift();state=next;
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
  function move(id,slot){change({kind:'move',id,slot})}
  function place(t,slot){change({kind:'place',t,slot})}
  function tap(t){
    if(!available())return;
    if(focus.lift)return replug(t.kind==='pin'?t.id:null);
    if(focus.replacing)return error('请从下方选择替换器材，或取消');
    if(focus.moving){
      if(t.kind!=='seat'||t.slot===null)return error('请点空位，或取消移动');
      return move(focus.selected,t.slot);
    }
    if(focus.armed&&focus.armed!=='W'){
      if(t.slot===null||state.items.some(p=>p.slot===t.slot))return error('请选择空位放置'+api.names[focus.armed]);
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
      const was=focus.selected!==null||focus.slot===t.slot;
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
    const toggle=focus.armed===t;
    clean();if(!toggle)focus.armed=t;update();
  }
  function dismissDrag(){
    const held=drag;drag=null;
    $('ghost')?.remove();
    if(held&&held.button.hasPointerCapture(held.id))held.button.releasePointerCapture(held.id);
  }
  for(const button of tools){
    const type=button.dataset.tool;
    let dropClick=false;
    button.addEventListener('click',e=>{
      if(dropClick&&e.detail){dropClick=false;return}
      arm(type);
    });

    button.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||!available())return;
      dropClick=false;dismissDrag();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,button,moved:false,slop:e.pointerType==='touch'?13:8};
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId||!available())return;
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>drag.slop){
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
      if(drag?.id!==e.pointerId)return;
      const moved=drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>drag.slop;
      dismissDrag();
      // The browser may suppress click after a small touch motion. Commit
      // once on release over this tool and consume any follow-up click.
      if(!moved&&e.pointerType==='touch'){
        dropClick=true;
        if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))arm(type);
      }else if(moved){
        dropClick=true;
        if(!available())return;
        if(type==='W'){
          const id=stage.dropPin(e.clientX,e.clientY);
          if(id)startWire(id);
          return;
        }
        const slot=stage.dropSlot(e.clientX,e.clientY);
        if(focus.replacing){
          if(slot===target(focus.selected).slot)arm(type);else error('请放在要替换的器材上');
        }else if(slot!==null)place(type,slot);
      }
    });
    for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(drag?.id===e.pointerId)dismissDrag()});
  }
  function undo(){
    if(focus.lift){stage.cancel();return}
    if(!available()||!history.length)return;
    stage.cancel();state=history.pop();solution=api.solve(state);clean();update();
  }
  function cancel(){stage?.cancel();clean();update()}
  $('undo').onclick=undo;$('cancel').onclick=cancel;
  $('clear').onclick=()=>{if(available()&&state.items.length){stage.cancel();commit(api.blank(),null,'已清空 · 可撤销')}};
  $('replace').onclick=()=>{if(available()&&focus.selected){focus.replacing=true;update()}};
  $('move').onclick=()=>{if(available()&&focus.selected){focus.moving=true;update()}};
  $('remove').onclick=()=>change({kind:'remove',id:focus.selected},'已移除 · 可撤销');
  $('switch').onclick=()=>change({kind:'toggle',id:focus.selected});
  $('adjust').onsubmit=e=>{
    e.preventDefault();change({kind:'value',id:focus.selected,value:$('value').valueAsNumber});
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
    menu(false);stage.cancel();commit(api.example(b.dataset.preset));stage.home();
  };
  $('help').onclick=()=>{menu(false);$('info').showModal()};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  $('readings').onclick=()=>{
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
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
    if(e.key==='Delete'&&focus.selected&&!e.repeat)change({kind:'remove',id:focus.selected});
  });
  function retire(){
    dismissDrag();stage?.cancel();
    if(pending()){clean();update()}
  }
  window.addEventListener('blur',retire);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)retire()});
  function lost(on){
    locked=on;$('error').hidden=!on;
    clean();update(on?'实物视图暂停，原接线保留':'');
  }
  solution=api.solve(state);
  try{
    stage=window.DCFreeStage.create(canvas,{tap,move,link:connect,lift,restore,replug,lost});update();
  }catch(e){
    stage=null;lost(true);console.warn('DC physical view unavailable',e);
  }
})();
