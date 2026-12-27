(() => {
  'use strict';
  const C=globalThis.MeterCore,O=globalThis.BuoyancyOrbit,Z=globalThis.OpticsOrbit,D=globalThis.MeterDial;
  const id=k=>document.getElementById('meter-'+k);
  const experiment=id('experiment'), viewport=id('viewport'), canvas=id('canvas'), svg=id('topo');
  const say=(k,v)=>{const n=id(k);if(n.textContent!==v)n.textContent=v;};
  if(!C){say('report','接线台未加载完整，请刷新本页。');return;}

  const ports=Object.freeze({
    BP:'电源正极',BM:'电源负极',RP:'电阻左端',RM:'电阻右端',
    AC:'电流表 COM',A06:'电流表 0.6 A',A3:'电流表 3 A',VC:'电压表 COM',V3:'电压表 3 V',V15:'电压表 15 V'
  });
  const btns=[...document.querySelectorAll('button[data-port]')];
  const START={azimuth:350,elevation:55,zoom:1};
  const colours=['#cb552d','#177e80','#6854a3','#c08232','#256ba8','#a9476b','#577248','#b85531'];
  const statuses={off:'开关断开',unwired:'未接成回路',reading:'观察指针',reversed:'极性反了',overload:'超过量程',conflict:'量程插孔冲突',blocked:'保护已断电'};
  const centre={
    BP:[174,292],BM:[257,292],RP:[572,292],RM:[659,292],AC:[142,148],A06:[208,148],A3:[273,148],
    VC:[552,148],V3:[619,148],V15:[684,148]
  };
  let wires=[], selected=null,powered=false,volts=3,resistance=10,reveal=false,scene=null,view='orbit',camera={...START};
  let returnView='orbit';
  const readingFace=()=>view==='dialA'||view==='dialV';
  let solution=C.solve({wires,closed:powered,volts,resistance}), needsWires=true, lastSummary='',frame=0,pointer=null,pageActive=true;
  try{if(O&&Z)scene=globalThis.MeterStage?.create(canvas)??null;}catch(_){}
  if(!scene)view='top';
  const isPort=k=>typeof k==='string'&&Object.hasOwn(ports,k);
  const load=(kind)=>solution?.devices?.[kind]??{status:'unwired',range:null,value:null};
  const hazard=()=>['short','ammeter-across','conflict'].includes(solution.safety);
  function message(){
    if(!powered)return '开关断开，可以接线。';
    if(solution.safety==='short')return '保护已断电：电源两端被导线直接接在了一起。先断开开关再改线。';
    if(solution.safety==='ammeter-across')return '保护已断电：电流表直接跨接了电源两端。先断开开关再改线。';
    if(solution.safety==='conflict')return '保护已断电：同一只表接了两个量程孔。先断开开关，保留一个量程。';
    const a=load('A'),v=load('V');
    if([a,v].some(d=>d.status==='reversed'))return '电表极性反了。断开开关后，检查 COM 接到了哪一侧。';
    if([a,v].some(d=>d.status==='overload'))return '电表超过了量程。断开开关后，换到较大的量程再试。';
    if(solution.valid)return '接线通过。先按所用量程读两只表，再点「核对读数」。';
    if(!solution.load?.connected){
      const zero=[['电流表',a],['电压表',v]].filter(([,d])=>d.status==='reading'&&d.value===0).map(([name])=>name);
      if(solution.source?.current>1e-10)return '电阻未通电，表支路仍有微小电流。'+(zero.length?zero.join('、')+'为零。':'');
      if(zero.length)return '主回路断开。'+zero.join('、')+'接线完整且有电源参考，零是有效读数；松线或悬浮仍无读数。';
    }
    if(!wires.length||!solution.load?.connected)
      return '还没有形成流经电阻的闭合通路。先断开开关，沿导线走一圈找断点。';
    if(a.status==='reading'&&a.placement&&a.placement!=='series')
      return '电流表有读数，但还不是电阻所在支路的电流。检查它是否串入这条通路。';
    if (v.placement==='series')return '电压表串进了通路，电流会变得很小。先断开开关，再把电压表接到电阻的两端。';
    if (v.floating)return '电压表的两条线接到了一段与电源隔开的电路，不能读数。';
    if(v.status==='reading'&&v.placement&&v.placement!=='parallel')
      return '电压表有读数，但还不是电阻两端的电压。看两根表笔落在哪两个节点。';
    return '还有电表没有用于测量这个电阻。先断开开关再调整接线。';
  }
  function wireList(){
    if(!needsWires)return;needsWires=false;
    const list=id('wire-list');list.replaceChildren();
    wires.forEach(([a,b],i)=>{
      const li=document.createElement('li'),label=document.createElement('span'),button=document.createElement('button');
      label.textContent=ports[a]+' ↔ '+ports[b];label.style.borderInlineStart='3px solid '+colours[i%colours.length];label.style.paddingInlineStart='.32rem';
      button.type='button';button.textContent='拆这根';button.disabled=powered;
      button.setAttribute('aria-label','拆除 '+label.textContent);
      button.addEventListener('click',()=>{
        if(powered)return;
        cancelPointer(); // this new topology cannot inherit a pressed terminal
        wires.splice(i,1);needsWires=true;selected=null;say('wiring-feedback','已拆除 '+label.textContent+'。');
        commit();
        const next=id('wire-list').querySelectorAll('button');
        (next[Math.min(i,next.length-1)]||id('wires-details').querySelector('summary'))?.focus();
      });
      li.append(label,button);list.append(li);
    });
  }
  function dialCheck(d,k){
    const step=d.range/30;
    const digits=step<.099?2:step<.999?1:0;
    const rounded=Math.round((Math.abs(d.value)+1e-9)/step)*step;
    if(rounded===0&&Math.abs(d.value)>1e-8){
      const why='偏转不足半格，不代表没有'+(k==='A'?'电流':'电压')+'。';
      if(!solution.valid)return why+'先检查接线。';
      return why+(d.range>(k==='A'?.6:3)?'断开开关后，可换到合适的小量程。':'这只表的最小量程也不足以细读。');
    }
    const model=d.value>0&&d.value<.001?'＜0.001':d.value.toFixed(3);
    return '就近读 '+rounded.toFixed(digits)+' '+k+' · 每小格 '+step.toFixed(digits)+' '+k+
      (solution.valid?' · 模型值 '+model+' '+k:'');
  }
  function updatePanel(){
    const canReveal=powered&&!hazard()&&['A','V'].some(k=>load(k).status==='reading');
    const signal=powered+'|'+reveal+'|'+JSON.stringify(solution.devices);
    for(const b of btns){b.setAttribute('aria-pressed',String(b.dataset.port===selected));b.setAttribute('aria-disabled',String(powered));}
    wireList();say('wire-count',String(wires.length));
    id('clear').disabled=powered||!wires.length;id('undo').disabled=powered||!wires.length;id('unselect').disabled=!selected;
    id('volts').disabled=id('load').disabled=powered;
    id('switch').setAttribute('aria-pressed',String(powered));say('switch',powered?'断开开关':'合上开关');
    say('report',message());id('report').dataset.hazard=String(hazard());
    id('reveal').disabled=!canReveal;id('reveal').setAttribute('aria-expanded',String(reveal&&canReveal));say('reveal',reveal&&canReveal?'隐藏核对读数':'核对读数');
    for(const k of ['A','V']){
      const d=load(k),lower=k.toLowerCase(),shown=canReveal&&reveal&&d.status==='reading'&&Number.isFinite(d.value);
      say(lower+'-state',statuses[d.status]??'未测量');id(lower+'-value').hidden=!shown;
      if(shown)say(lower+'-value',dialCheck(d,k));
      if(signal!==lastSummary&&D)D.render(id(lower),{kind:k,status:d.status,range:d.range,value:d.value});
    }
    lastSummary=signal;
  }
  function commit(){solution=C.solve({wires,closed:powered,volts,resistance});updatePanel();queue();}
  function wire(k){
    if(!isPort(k))return;
    // A new explicit terminal choice owns the connection. A still-held
    // tap cannot complete that newer choice on release.
    cancelPointer();
    if(powered){say('wiring-feedback','先断开开关，再改变接线。');return;}
    if(selected===k){selected=null;say('wiring-feedback','已取消选中。');updatePanel();queue();return;}
    if(!selected){selected=k;say('wiring-feedback','已选 '+ports[k]+'。再选另一端。');updatePanel();queue();return;}
    const a=selected;selected=null;
    if(wires.some(([l,r])=>(l===a&&r===k)||(l===k&&r===a))){
      say('wiring-feedback','这两个接线柱已经有一根导线相连。');updatePanel();queue();return;
    }
    if(wires.length>=12){say('wiring-feedback','最多放 12 根导线。可以先拆掉不用的线。');updatePanel();queue();return;}
    wires.push([a,k]);needsWires=true;say('wiring-feedback','已连接 '+ports[a]+' 与 '+ports[k]+'。');commit();
  }
  function fallback(){
    const panel=(x,y,width,label,colour)=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="98" rx="15" fill="'+colour+'" stroke="#aac3cc" stroke-width="2"/><text x="'+(x+width/2)+'" y="'+(y+35)+'" font-size="20" text-anchor="middle" font-weight="700" fill="#2b5c6d">'+label+'</text>';
    const cards=panel(96,67,220,'电流表 · A','#d3e9ee')+panel(511,67,220,'电压表 · V','#dce8f9')+panel(137,271,162,'低压电池 '+volts+' V','#e8d9be').replace('y="306"','y="350"')+panel(528,271,175,'电阻 '+resistance+' Ω','#e1eaeb').replace('y="306"','y="350"');
    const lines=wires.map(([a,b],i)=>{
      const p=centre[a],q=centre[b],bend=p[1]===q[1]?(p[1]<210?52+i*4:-45-i*4):0;
      const c1=p[1]+(q[1]-p[1])*.42+bend,c2=q[1]+(p[1]-q[1])*.38+bend;
      const d='M'+p.join(' ')+'C'+p[0]+' '+c1+' '+q[0]+' '+c2+' '+q.join(' ');
      return '<path d="'+d+'" fill="none" stroke="#f6fcfc" stroke-width="9" stroke-linecap="round"/>'+
        '<path d="'+d+'" fill="none" stroke="'+colours[i%colours.length]+'" stroke-width="5" stroke-linecap="round"/>';
    }).join('');
    const labels={BP:'＋',BM:'−',RP:'左',RM:'右',AC:'COM',A06:'0.6 A',A3:'3 A',VC:'COM',V3:'3 V',V15:'15 V'};
    const buttons=Object.entries(centre).map(([k,[x,y]])=>'<g data-board-port="'+k+'" style="cursor:pointer"><circle cx="'+x+'" cy="'+y+'" r="22" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="11" fill="'+(k.endsWith('C')||k==='BM'?'#354f5c':'#b85b3a')+'" stroke="'+(selected===k?'#17a37e':'#f3f9f9')+'" stroke-width="'+(selected===k?6:3)+'"/><text x="'+x+'" y="'+(y-18)+'" font-size="15" text-anchor="middle" font-weight="700" fill="#335565">'+labels[k]+'</text></g>').join('');
    svg.innerHTML='<defs><pattern id="meter-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 30V0h30" fill="none" stroke="#d5e8ec"/></pattern></defs><rect width="830" height="430" fill="#eaf5f6"/><rect width="830" height="430" fill="url(#meter-grid)"/>'+cards+lines+buttons;
    svg.setAttribute('aria-label','俯视接线板。'+wires.length+' 根导线。'+(selected?'已选 '+ports[selected]+'。':''));
  }
  function dialFeedback(shown){
    for(const v of ['dialA','dialV']){
      id(v).disabled=!scene;id(v).setAttribute('aria-pressed',String(shown&&view===v));
    }
    if(!readingFace())return;
    say('angle',shown?'正对表盘':'等待表盘画面');
    say('stage-note',shown?'再次点读表或按 Esc 返回':'按 Esc 返回原视角');
  }
  function draw(){
    frame=0;
    canvas.hidden=!scene;svg.toggleAttribute('hidden',!!scene);
    id('orbit').disabled=id('view-reset').disabled=!scene;

    id('orbit').setAttribute('aria-pressed',String(view==='orbit'));id('top').setAttribute('aria-pressed',String(view==='top'));
    if(!readingFace()){
      say('stage-note',scene?(view==='top'?'点两个接线柱连线':'点两个接线柱连线 · 拖空白转视角'):'设备使用俯视接线板，仍可做实验');
      const sight=O?.angles(camera);
      say('angle',scene?(view==='top'?'俯视':Math.round(sight.azimuth)%360+'° · 俯仰 '+Math.round(sight.elevation)+'°'):'');
    }
    let shown=false;
    if(scene){try{shown=scene.render({wires,selected,result:solution,camera,view,powered,volts,resistance})===true;}
      catch(_){cancelPointer();try{scene.destroy();}catch(__){}scene=null;view='top';queue();}}
    else fallback();
    dialFeedback(pageActive&&!document.hidden&&shown);
  }
  function queue(){scene?.revokeControl?.();if(readingFace())dialFeedback(false);if(!frame)frame=requestAnimationFrame(draw);}
  function viewTo(v){cancelPointer();view=scene?v:'top';queue();}
  function pointerSize(){
    const r=viewport.getBoundingClientRect?.();
    return r?[r.width,r.height]:null;
  }
  function cancelResizedPointer(){
    if(!pointer?.size)return false;
    const size=pointerSize();
    if(!size||(size[0]===pointer.size[0]&&size[1]===pointer.size[1]))return false;
    cancelPointer();
    return true;
  }
  function cancelPointer(){
    if(!pointer)return;
    const {id:pid}=pointer;
    pointerStop();
    try{if(viewport.hasPointerCapture?.(pid))viewport.releasePointerCapture?.(pid);}catch(_){}
  }
  function controlLive(){return pageActive&&!frame&&!document.hidden&&document.hasFocus?.()!==false;}
  function ownsControl(e,input){
    return e.pointerId===input.id&&e.pointerType===input.kind&&e.isPrimary!==false;
  }
  function pressedControl(e,input){
    return ownsControl(e,input)&&e.buttons===1&&(e.button===0||e.button===-1)&&
      Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  }
  function controlSamples(e){
    try{return [...(e.getCoalescedEvents?.()||[]),e];}catch(_){return [e];}
  }
  function pointerStart(e){
    if(readingFace())return;
    if(pointer){
      if(pointer.control&&((e.pointerId===pointer.id&&e.pointerType===pointer.kind&&(e.button!==0||e.buttons!==1))||
        (pointer.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==pointer.id)))cancelPointer();
      return;
    }
    if(e.button!==0)return;
    const control=controlLive()?scene?.pickControl?.(e.clientX,e.clientY):null;
    if(control){
      if(!['mouse','touch','pen'].includes(e.pointerType)||e.isPrimary===false||e.buttons!==1)return;
      const input={id:e.pointerId,kind:e.pointerType,port:null,control,origin:[e.clientX,e.clientY],last:[e.clientX,e.clientY],size:pointerSize(),moving:false};
      pointer=input;
      try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);if(!viewport.hasPointerCapture?.(e.pointerId))cancelPointer();}
      catch(_){cancelPointer();}
      e.preventDefault();return;
    }
    const port=scene?scene.pick?.(e.clientX,e.clientY):e.target.closest?.('[data-board-port]')?.dataset.boardPort;
    if(!port&&view!=='orbit')return;
    pointer={id:e.pointerId,port,origin:[e.clientX,e.clientY],last:[e.clientX,e.clientY],size:pointerSize(),moving:false};
    try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);}catch(_){}
    e.preventDefault();
  }
  function pointerMove(e){
    if(pointer?.id!==e.pointerId||cancelResizedPointer())return;
    const p=[e.clientX,e.clientY],o=pointer.origin;
    if(pointer.control){
      if(!ownsControl(e,pointer))return;
      const samples=controlSamples(e);
      if(!controlLive()||document.activeElement!==viewport||!viewport.hasPointerCapture?.(e.pointerId)||!samples.every(s=>pressedControl(s,pointer))){
        cancelPointer();return;
      }
      if(samples.every(s=>Math.hypot(s.clientX-o[0],s.clientY-o[1])<7)){e.preventDefault();return;}
      // A clean real drag from the rocker remains an orbit gesture, never
      // a tap on either half when that gesture comes back to its start.
      pointer.control=null;pointer.moving=true;
    }
    if(!pointer.moving){if(Math.hypot(p[0]-o[0],p[1]-o[1])<7)return;pointer.moving=true;}
    if(!pointer.port&&view==='orbit'){
      viewport.classList.add('active');camera=O.turn(camera,(p[0]-pointer.last[0])*.5,(pointer.last[1]-p[1])*.35);queue();
    }
    pointer.last=p;e.preventDefault();
  }
  function pointerStop(e){
    if((e&&pointer?.id!==e.pointerId)||!pointer||(e?.type==='pointerup'&&cancelResizedPointer()))return;
    if(e&&pointer.control&&e.pointerType&&e.pointerType!==pointer.kind)return;
    const input=pointer;pointer=null;viewport.classList.remove('active');
    if(input.control){
      if(e?.type==='pointerup'&&ownsControl(e,input)&&e.button===0&&e.buttons===0&&controlLive()&&
        document.activeElement===viewport&&viewport.hasPointerCapture?.(e.pointerId)&&Math.hypot(e.clientX-input.origin[0],e.clientY-input.origin[1])<7){
        const next=scene?.pickControl?.(e.clientX,e.clientY);
        if(next&&next.receipt===input.control.receipt&&next.on===input.control.on)setPower(next.on);
      }
      return;
    }
    if(e?.type==='pointerup'&&input.port&&!input.moving&&Math.hypot(e.clientX-input.origin[0],e.clientY-input.origin[1])<7
      // Pointer capture retargets release to the viewport. Hit-test the visible SVG terminal too.
      &&(scene?scene.pick?.(e.clientX,e.clientY):
        document.elementFromPoint?.(e.clientX,e.clientY)?.closest?.('[data-board-port]')?.dataset.boardPort)===input.port)wire(input.port);
  }
  for(const b of btns)b.addEventListener('click',()=>wire(b.dataset.port));
  function setPower(next){
    if(next===powered)return;
    cancelPointer();powered=next;reveal=false;selected=null;needsWires=true;
    say('wiring-feedback',powered?'观察接好的电路。改线前先断开开关。':'开关已断开，可以调整导线。');commit();
  }
  id('switch').addEventListener('click',()=>setPower(!powered));
  for(const [key,set] of [['volts',n=>volts=n],['load',n=>resistance=n]])id(key).addEventListener('change',e=>{if(!powered){const n=Number(e.target.value);if(Number.isFinite(n)){cancelPointer();set(n);commit();}}});
  id('unselect').addEventListener('click',()=>{cancelPointer();selected=null;say('wiring-feedback','已取消选中。');updatePanel();queue();});
  id('undo').addEventListener('click',()=>{if(!powered&&wires.length){cancelPointer();wires.pop();selected=null;needsWires=true;say('wiring-feedback','已撤销最后一根导线。');commit();}});
  id('clear').addEventListener('click',()=>{if(!powered){cancelPointer();wires=[];selected=null;needsWires=true;say('wiring-feedback','接线已清空，重新选择两个接线柱。');commit();}});
  id('reveal').addEventListener('click',()=>{if(!id('reveal').disabled){reveal=!reveal;updatePanel();}});
  id('orbit').addEventListener('click',()=>viewTo('orbit'));id('top').addEventListener('click',()=>viewTo('top'));
  for(const v of ['dialA','dialV'])id(v).addEventListener('click',()=>{
    if(!scene)return;
    if(!readingFace())returnView=view;
    viewTo(view===v?returnView:v);
  });
  experiment.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&readingFace()&&!e.defaultPrevented){viewTo(returnView);e.preventDefault();}
  },true);
  id('view-reset').addEventListener('click',()=>{camera={...START};viewTo('orbit');});
  id('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await experiment.requestFullscreen();}catch(_){say('wiring-feedback','当前浏览器不允许页面全屏。');}});
  id('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{id('exit-full').hidden=!document.fullscreenElement;queue();});
  viewport.addEventListener('pointerdown',pointerStart);viewport.addEventListener('pointermove',pointerMove);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(event,pointerStop);
  window.addEventListener('blur',()=>{cancelPointer();scene?.revokeControl?.();dialFeedback(false);});
  window.addEventListener('focus',queue);
  window.addEventListener('pagehide',()=>{pageActive=false;cancelPointer();scene?.revokeControl?.();dialFeedback(false);});
  window.addEventListener('pageshow',()=>{pageActive=true;cancelPointer();queue();});
  document.addEventListener('visibilitychange',()=>{cancelPointer();scene?.revokeControl?.();dialFeedback(false);if(!document.hidden)queue();});
  viewport.addEventListener('keydown',e=>{
    if(e.defaultPrevented)return;
    if(e.key==='Escape'&&selected){cancelPointer();selected=null;say('wiring-feedback','已取消选中。');updatePanel();queue();return;}
    if(view!=='orbit'||!scene||e.ctrlKey||e.altKey||e.metaKey)return;
    const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,9],ArrowDown:[0,-9]}[e.key];
    if(d){cancelPointer();camera=O.turn(camera,...d);queue();e.preventDefault();}
    else if(e.key==='+'||e.key==='-'){cancelPointer();camera=Z.magnify(camera,e.key==='+'?1.18:1/1.18);queue();e.preventDefault();}
  });
  viewport.addEventListener('wheel',e=>{if(document.activeElement!==viewport||!scene||view!=='orbit'||e.ctrlKey)return;e.preventDefault();cancelPointer();camera=Z.magnify(camera,Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.002));queue();},{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelPointer();try{scene?.destroy();}catch(_){}scene=null;view='top';queue();});
  // Scrolling can move the rocker without resizing its canvas. Only a new
  // submitted frame can accept a fresh press at the new screen position.
  document.addEventListener('scroll',e=>{
    if(!scene||readingFace()||!pageActive||document.hidden||!e.target?.contains?.(canvas))return;
    if(pointer?.control)cancelPointer();
    const r=canvas.getBoundingClientRect();
    if(r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth)queue();
    else scene.revokeControl?.();
  },{capture:true,passive:true});
  new ResizeObserver(()=>{cancelResizedPointer();queue();}).observe(viewport);
  updatePanel();queue();
})();
