(() => {
  'use strict';
  const C=globalThis.MeterCustom,O=globalThis.BuoyancyOrbit,Z=globalThis.OpticsOrbit,D=globalThis.MeterDial,E=globalThis.MeterCustomEvidence;
  const id=k=>document.getElementById('meter-'+k);
  const experiment=id('experiment'), viewport=id('viewport'), canvas=id('canvas'), svg=id('topo');
  const say=(k,v)=>{const n=id(k);if(n.textContent!==v)n.textContent=v;};
  if(!C||!O||!Z||!D){say('report','接线台未加载完整，请刷新本页。');return;}

  const ports=Object.freeze({
    BP:'电源正极',BM:'电源负极',RP:'电阻左端',RM:'电阻右端',
    AC:'电流表 COM',A06:'电流表 0.6 A',A3:'电流表 3 A',VC:'电压表 COM',V3:'电压表 3 V',V15:'电压表 15 V'
  });
  const btns=[...document.querySelectorAll('button[data-port]')];
  const START={...Z.DEFAULT,azimuth:350,elevation:55,zoom:1};
  function turn(cam,dx,dy){return O.turn(cam,dx,dy);}
  const colours=['#cb552d','#177e80','#6854a3','#c08232','#256ba8','#a9476b','#577248','#b85531'];
  const statuses={off:'开关断开',unwired:'未接成回路',reading:'观察指针',reversed:'极性反了',overload:'超过量程',conflict:'量程插孔冲突',blocked:'保护已断电'};
  const centre={
    BP:[174,292],BM:[257,292],RP:[572,292],RM:[659,292],AC:[142,148],A06:[208,148],A3:[273,148],
    VC:[552,148],V3:[619,148],V15:[684,148]
  };
  const params=[['volts','volts'],['resistance','load'],['internal','internal']];
  let book=C.initial({params:C.defaults,wires:[]}), wires=[], selected=null,powered=false,volts=3,resistance=10,internal=.2,reveal=false,scene=null,parkedScene=null,contextEpoch=0,view='orbit',camera={...START};
  let solution=book.solution, needsWires=true, lastSummary='',frame=0,pointer=null,dirty=false,records=[];
  let paintedBoard=null,meterReturn=null,pageActive=true,dialPresented=false;
  let rangeEpoch=0,rangeButtons=[];
  const meterView=v=>v==='meter-A'||v==='meter-V';
  const meterName=v=>v==='meter-A'?'电流表':'电压表';
  function number(v,u,digits=4){
    if(!Number.isFinite(v))return '—';
    const unit=10**-digits;
    return (v>0&&v<unit?'＜'+unit.toFixed(digits):v.toFixed(digits).replace(/0+$/,'').replace(/\.$/,''))+' '+u;
  }
  function adopt(result){
    if(!result.ok)return false;
    const next=result.state;
    book=next;wires=next.wires.map(pair=>[...pair]);powered=next.closed;
    volts=next.params.volts;resistance=next.params.resistance;internal=next.params.internal;solution=next.solution;return true;
  }
  try{scene=globalThis.MeterStage?.create(canvas)??null;}catch(_){}
  const isPort=k=>typeof k==='string'&&Object.hasOwn(ports,k);
  const load=(kind)=>solution?.devices?.[kind]??{status:'unwired',range:null,value:null};
  const floating=d=>d.status==='unwired'&&d.wired===true&&d.floating===true;
  const hazard=()=>!!book.trip||['short','ammeter-across','conflict','overload'].includes(solution.safety);
  function message(){
    if(!powered)return dirty?'参数未应用，不能合闸。':'开关断开。';
    if(solution.safety==='short')return '保护已断电：电源两端被导线直接接在了一起。先断开开关再改线。';
    if(solution.safety==='ammeter-across')return '保护已断电：电流表直接跨接了电源两端。先断开开关再改线。';
    if(solution.safety==='conflict')return '保护已断电：同一只表接了两个量程孔。先断开开关，保留一个量程。';
    const a=load('A'),v=load('V');
    if(book.trip==='overload'||solution.safety==='overload')return '保护已断电：至少一只表超过量程。先断开开关，再换量程。';
    if([a,v].some(d=>d.status==='reversed'))return '电表极性反了。断开开关后，检查 COM 接到了哪一侧。';
    if([a,v].some(d=>d.status==='overload'))return '电表超过了量程。断开开关后，换到较大的量程再试。';
    if(solution.valid)return '电流表与电压表均可读数。';
    if(!solution.load?.connected){
      const zero=[['电流表',a],['电压表',v]].filter(([,d])=>d.status==='reading'&&d.value===0).map(([name])=>name);
      // An open load does not open the finite-resistance voltmeter path.
      if(solution.source?.current>1e-10)return '电阻未通电，电表支路仍有微小电流。'+
        (zero.length?zero.join('、')+'所在支路无电流，零是有效读数。':'');
      if(zero.length)return '主回路断开。'+zero.join('、')+'接线完整且有电源参考，零是有效读数；松线或悬浮仍无读数。';
    }
    if(floating(v))return '伏表两根线都接着，但这一段与电源隔开，没有读数。';
    if(!wires.length||!solution.load?.connected)
      return '回路未闭合，电阻未通电。';
    if(a.status==='reading'&&a.placement&&a.placement!=='series')
      return '电流表有读数，但还不是电阻所在支路的电流。检查它是否串入这条通路。';
    if (v.placement==='series')return '电压表串进了通路，电流会变得很小。先断开开关，再把电压表接到电阻的两端。';
    if(v.status==='reading'&&v.placement&&v.placement!=='parallel')
      return '电压表有读数，但还不是电阻两端的电压。看两根表笔落在哪两个节点。';
    return '还有电表没有用于测量这个电阻。先断开开关再调整接线。';
  }
  // Move one existing virtual lead between the two ranges of the same
  // instrument. Do not delete/reappend it (that shifts every jacket color).
  const rangeAlternate=Object.freeze({A06:'A3',A3:'A06',V3:'V15',V15:'V3'});
  const rangeCaption=Object.freeze({A06:'0.6 A',A3:'3 A',V3:'3 V',V15:'15 V'});
  function rangeOffer(index){
    const pair=wires[index],stored=book.wires[index];
    if(!pair||!stored||pair[0]!==stored[0]||pair[1]!==stored[1])return null;
    const slots=pair.map((k,i)=>Object.hasOwn(rangeAlternate,k)?i:-1).filter(i=>i>=0);
    if(slots.length!==1)return null;
    const side=slots[0],from=pair[side],to=rangeAlternate[from],peer=pair[1-side];
    const occurrences=port=>wires.reduce((count,wire)=>count+wire.filter(x=>x===port).length,0);
    if(occurrences(from)!==1||occurrences(to)!==0)return null;
    const instrument=load(from[0]);
    // No shortcut on ambiguous, floating, bypassed or incorrectly placed
    // instruments. Teachers may still use the original manual wiring paths.
    if(!instrument.wired||!instrument.connected||!instrument.correctPlacement||instrument.floating||instrument.bypassed)return null;
    return {index,side,from,to,peer};
  }
  const sameRange=(a,b)=>!!a&&!!b&&a.index===b.index&&a.side===b.side&&a.from===b.from&&a.to===b.to&&a.peer===b.peer;
  const rangeReady=offer=>!!offer&&!powered&&!book.closed&&!dirty&&!selected&&pageActive&&!document.hidden&&sameRange(offer,rangeOffer(offer.index));
  function moveRange(offer,button){
    if(!rangeReady(offer)||pointer||document.hasFocus?.()===false||!id('wires-details').open||
       !id('wire-list').contains(button)||button.disabled)return;
    const next=wires.map(pair=>[...pair]);next[offer.index][offer.side]=offer.to;
    const result=C.setWires(book,next);
    if(!adopt(result)){say('wiring-feedback',result.message??'未改变量程。');updatePanel();return;}
    // The solver still computes the different finite meter resistances. This
    // action remains off and does not reveal readings or write observations.
    reveal=false;needsWires=true;
    say('wiring-feedback','已将同一根线改接到 '+ports[offer.to]+'；另一端及线色不变，开关仍断开。');
    updatePanel();queue();
    const row=id('wire-list').children[offer.index];
    (row?.querySelector('button[data-meter-range]')||row?.querySelector('button[data-meter-remove]'))?.focus();
  }
  function rangeButton(offer){
    const button=document.createElement('button');button.type='button';button.className='meter-change-range';
    button.dataset.meterRange=String(offer.index);button.textContent='改接 '+rangeCaption[offer.to];
    button.setAttribute('aria-label','将 '+ports[offer.from]+' 这根导线改接到 '+ports[offer.to]+'，另一端 '+ports[offer.peer]+' 保留');
    let press=null,key=null;
    const token=()=>({owner:book,epoch:rangeEpoch,view,scene,ready:rangeReady(offer)&&!pointer&&!button.disabled&&id('wires-details').open});
    const matches=(a,b)=>!!a&&a.ready&&b.ready&&a.owner===b.owner&&a.epoch===b.epoch&&a.view===b.view&&a.scene===b.scene;
    const clean=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
    const retire=()=>{if(press)press.valid=false;if(key)key.valid=false;};
    button.addEventListener('pointerdown',e=>{
      key=null;press={...token(),id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,ended:false,
        valid:e.isPrimary===true&&e.button===0&&e.buttons===1&&Number.isFinite(e.timeStamp)&&clean(e)};
    });
    button.addEventListener('pointerup',e=>{
      if(!press)return;
      press.ended=press.id===e.pointerId&&press.kind===e.pointerType&&e.isPrimary===true&&e.button===0&&e.buttons===0&&
        Number.isFinite(e.timeStamp)&&e.timeStamp>=press.stamp&&clean(e)&&button.contains(document.elementFromPoint?.(e.clientX,e.clientY));
    });
    button.addEventListener('pointercancel',retire);button.addEventListener('blur',retire);
    button.addEventListener('pointerleave',()=>{if(!press?.ended)retire();});
    button.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;press=null;key={...token(),valid:!e.repeat&&clean(e)};if(!key.valid)e.preventDefault();});
    button.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' '){const old=key;setTimeout(()=>{if(key===old)key=null;},0);}});
    button.addEventListener('click',e=>{
      const current=token(),p=press,k=key,physical=(e.detail??0)>0||!!e.pointerType;
      press=key=null;
      if(!current.ready||!clean(e)||(e.detail??0)>1||
         (physical&&(!p?.valid||!p.ended||!matches(p,current)))||
         (!physical&&k&&(!k.valid||!matches(k,current)))||
         (!physical&&p&&(!p.valid||!p.ended||!matches(p,current))))return;
      moveRange(offer,button);
    });
    rangeButtons.push({offer,button});return button;
  }
  function wireList(){
    if(!needsWires)return;needsWires=false;
    const list=id('wire-list');list.replaceChildren();rangeButtons=[];
    wires.forEach(([a,b],i)=>{
      const li=document.createElement('li'),label=document.createElement('span'),button=document.createElement('button');
      label.textContent=ports[a]+' ↔ '+ports[b];label.style.borderInlineStart='3px solid '+colours[i%colours.length];label.style.paddingInlineStart='.32rem';
      button.type='button';button.dataset.meterRemove=String(i);button.textContent='拆这根';button.disabled=powered;
      button.setAttribute('aria-label','拆除 '+label.textContent);
      button.addEventListener('click',()=>{
        if(powered)return;
        pointerStop();
        wires.splice(i,1);needsWires=true;selected=null;say('wiring-feedback','已拆除 '+label.textContent+'。');
        commit();
        const next=id('wire-list').querySelectorAll('button[data-meter-remove]');
        (next[Math.min(i,next.length-1)]||id('wires-details').querySelector('summary'))?.focus();
      });
      const offer=rangeOffer(i);
      if(offer){
        const actions=document.createElement('span');actions.className='meter-wire-actions';
        actions.append(button,rangeButton(offer));li.append(label,actions);
      }else li.append(label,button);
      list.append(li);
    });
  }
  function dialCheck(d,k){
    const step=d.range/30;
    const digits=step<.099?2:step<.999?1:0;
    const rounded=(Number.isInteger(solution.precision?.dial?.[k]?.nearestTick)?solution.precision.dial[k].nearestTick:Math.round(Math.abs(d.value)/step))*step;
    if(rounded===0&&Math.abs(d.value)>1e-8){
      const why='偏转不足半格，不代表没有'+(k==='A'?'电流':'电压')+'。';
      if(!solution.valid)return why+'先检查接线。';
      return why+(d.range>(k==='A'?.6:3)?'断开开关后，可换到合适的小量程。':'这只表的最小量程也不足以细读。');
    }
    return [rounded.toFixed(digits)+' '+k,step.toFixed(digits)+' '+k];
  }
  function showDialCheck(key,reading){
    if(typeof reading==='string'){say(key,reading);return;}
    const target=id(key),labels=['就近读 ','每小格 '];
    if(target.textContent===labels[0]+reading[0]+' · '+labels[1]+reading[1])return;
    const rows=reading.map((amount,j)=>{
      const row=document.createElement('span'),value=document.createElement('span');
      row.className='meter-reference-row';row.dataset.reading=j===0?'value':'division';
      value.className='meter-reference-amount';value.textContent=amount;
      row.append(document.createTextNode(labels[j]),value);return row;
    });
    // Keep the spoken separator and original units, without printing an
    // extra bullet between the two independent reading lines.
    const separator=document.createElement('span');
    separator.className='meter-sr';separator.textContent=' · ';
    target.replaceChildren(rows[0],separator,rows[1]);
  }
  function updatePanel(){
    const canReveal=book.energized&&!hazard()&&['A','V'].some(k=>load(k).status==='reading');
    const signal=powered+'|'+reveal+'|'+JSON.stringify(solution.devices);
    for(const b of btns){b.setAttribute('aria-pressed',String(b.dataset.port===selected));b.setAttribute('aria-disabled',String(powered));}
    rangeEpoch++;wireList();for(const {offer,button} of rangeButtons)button.disabled=!rangeReady(offer);say('wire-count',String(wires.length));
    id('clear').disabled=powered||!wires.length;id('undo').disabled=powered||!wires.length;id('unselect').disabled=!selected;
    for(const [,k] of params)id(k).disabled=powered;
    id('custom-apply').disabled=id('custom-reset').disabled=powered;id('switch').disabled=!powered&&dirty;
    id('switch').setAttribute('aria-pressed',String(powered));say('switch',powered?'断开开关':'合上开关');
    say('report',message());id('report').dataset.hazard=String(hazard());id('report').dataset.quiet=String(!powered&&!dirty&&!hazard());
    id('reveal').disabled=!canReveal;id('reveal').setAttribute('aria-expanded',String(reveal&&canReveal));say('reveal',reveal&&canReveal?'隐藏核对读数':'核对读数');
    for(const k of ['A','V']){
      const d=load(k),lower=k.toLowerCase(),shown=canReveal&&reveal&&d.status==='reading'&&Number.isFinite(d.value);
      say(lower+'-state',floating(d)?'浮空 · 无读数':(statuses[d.status]??'未测量'));id(lower+'-value').hidden=!shown;
      if(shown)showDialCheck(lower+'-value',dialCheck(d,k));
      if(signal!==lastSummary&&D)D.render(id(lower),{kind:k,...d,energized:book.energized,trip:book.trip,accessibleTicks:true});
    }
    id('save').disabled=!(canReveal&&reveal&&solution.valid);
    id('extra').hidden=!(canReveal&&reveal);
    if(canReveal&&reveal){
      const u=solution.source?.voltage, digits=Math.max(4,E?.sourceDigits?.(volts,u)??4);
      say('e-read',number(volts,'V',digits));say('u-label',solution.load?.connected?'带负载端电压':'主负载未接入时的端电压');
      say('u-read',number(u,'V',digits));say('drop-read',number(Number.isFinite(u)?Math.max(0,volts-u):null,'V',digits));
      if(E&&signal!==lastSummary)E.render(id('evidence'),{solution,showResults:true,energized:book.energized,trip:book.trip});
    }
    lastSummary=signal;
  }
  function commit(){
    const old=book, result=C.setWires(book,wires);
    if(!adopt(result)){wires=old.wires.map(p=>[...p]);needsWires=true;say('wiring-feedback',result.message??'没有改变接线。');}
    updatePanel();queue();
  }
  function configFeedback(text,bad=false){const p=id('custom-feedback');p.hidden=!text;p.dataset.tone=bad?'error':'ready';say('custom-feedback',text);}
  function configure(input,reset=false){
    pointerStop();if(powered)return;
    const r=C.configure(book,input);
    for(const [,key] of params)id(key).removeAttribute('aria-invalid');
    if(!adopt(r)){
      const which=params.find(([k])=>k===r.field)?.[1];if(which)id(which).setAttribute('aria-invalid','true');
      dirty=true;configFeedback((r.message??'请检查电路参数。')+' 未应用，原接线与参数保持。',true);updatePanel();return;
    }
    if(reset)for(const [f,k] of params)id(k).value=String(book.params[f]);
    dirty=false;reveal=false;configFeedback('');updatePanel();queue();
  }
  function journal(){
    const list=id('records');list.replaceChildren();
    for(const row of records){
      const legacy=Array.isArray(row),values=legacy?row:row.values;
      const tr=document.createElement('tr');
      values.forEach((text,i)=>{
        const td=document.createElement('td'),setting=!legacy?row.settings?.[i]:null;
        td.textContent=setting?.shown??text;
        if(setting&&setting.shown!==setting.exact){
          td.title=setting.exact;td.setAttribute('aria-label',setting.exact);
        }
        const kind=i===2?'A':i===3?'V':null, range=kind&&!legacy?row.ranges[kind]:null;
        if(Number.isFinite(range)){
          const scale=document.createElement('small');
          scale.className='meter-record-range';
          scale.dataset.range=String(range);
          scale.textContent='量程 '+range+' '+kind;td.append(scale);
          const input=row.dials?.[kind];
          if(input?.caption){
            const mark=document.createElement('span');
            mark.className='meter-record-range';
            if(Number.isInteger(input.tick))mark.dataset.dialTick=String(input.tick);
            mark.textContent=input.caption;td.append(mark);
          }
        }
        tr.append(td);
      });
      list.append(tr);
    }
    id('journal').hidden=!records.length;
  }
  function save(){
    if(id('save').disabled)return;
    const a=load('A'),v=load('V'),ranges={A:a.range,V:v.range};
    const values=[number(volts,'V'),number(resistance,'Ω')+' · '+number(internal,'Ω'),number(a.value,'A'),number(v.value,'V'),number(solution.source?.voltage,'V')];
    const conditions=C.recordedConditions?.(book);
    const conditionKey=conditions?JSON.stringify(conditions):null;
    const parameter=(k,unit)=>{
      const text=conditions[k],exact=text+' '+unit;
      return {exact,shown:text.length<=14?exact:'≈'+number(book.params[k],unit,10)};
    };
    const pair=conditions?['resistance','internal'].map(k=>parameter(k,'Ω')):null;
    const settings=conditions?[parameter('volts','V'),{
      exact:pair.map(x=>x.exact).join(' · '),shown:pair.map(x=>x.shown).join(' · ')
    }]:null;
    const dials=Object.fromEntries([['A',a],['V',v]].map(([kind,d],i)=>{
      const check=dialCheck(d,kind),tick=solution.precision?.dial?.[kind]?.nearestTick??null;
      const caption=Array.isArray(check)?(Number.parseFloat(check[0])===Number.parseFloat(values[i+2])?'':'就近读 '+check[0]):'偏转不足半格';
      return [kind,{tick,caption}];
    }));
    // Display rounding can collapse two valid settings on different sides of
    // half a division. Compare the actual conditions and observed scale marks.
    if(records.some(row=>!Array.isArray(row)&&row.ranges.A===ranges.A&&row.ranges.V===ranges.V&&
      row.conditionKey===conditionKey&&row.dials?.A?.tick===dials.A.tick&&row.dials?.V?.tick===dials.V.tick&&
      row.values.every((text,i)=>text===values[i]))){
      say('wiring-feedback','同一组读数和量程已记录，没有重复添加。');return;
    }
    records.push({values,ranges,conditionKey,settings,dials});
    if(records.length>12)records.shift();journal();say('wiring-feedback','已记录这一组读数和量程。');
  }
  function wire(k){
    if(!isPort(k))return;
    pointerStop();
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
    const cards=panel(96,67,220,'电流表 · A','#d3e9ee')+panel(511,67,220,'电压表 · V','#dce8f9')+panel(137,271,162,'电池电动势 '+volts+' V','#e8d9be').replace('y="306"','y="350"')+panel(528,271,175,'电阻 '+resistance+' Ω','#e1eaeb').replace('y="306"','y="350"');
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
  function boardRect(){
    const r=canvas.getBoundingClientRect();
    return r.width>0&&r.height>0&&[r.width,r.height,r.left,r.top].every(Number.isFinite)
      ?[r.width,r.height,r.left,r.top]:null;
  }
  // Accept the original tap tolerance only within the same physical
  // projection. A null ray in a resized canvas is not the old socket.
  const sameRect=(a,b,size=4)=>!!(a&&b&&a.slice(0,size).every((n,i)=>Math.abs(n-b[i])<=.25));
  const drawnOn=rect=>paintedBoard?.owner===scene&&sameRect(paintedBoard.rect,rect,2)&&(!meterView(view)||(paintedBoard.view===view&&paintedBoard.book===book));
  function currentPointer(input){
    if(!input.owner)return true; // SVG uses the original DOM-target path.
    if(input.owner!==scene)return false;
    const rect=boardRect();
    return drawnOn(rect)&&sameRect(rect,input.rect);
  }
  function retireShiftedPointer(){
    if(pointer&&!currentPointer(pointer))pointerStop();
  }
  function draw(){
    frame=0;dialPresented=false;
    const focus=document.activeElement,actualView=scene?view:'top';
    canvas.hidden=!scene;svg.toggleAttribute('hidden',!!scene);
    id('orbit').disabled=id('view-reset').disabled=id('knob').disabled=id('scope').disabled=!scene;
    say('scope',actualView==='meter-A'?'看电压表':actualView==='meter-V'?'返回原视角':'看电流表');
    id('orbit').setAttribute('aria-pressed',String(actualView==='orbit'));id('top').setAttribute('aria-pressed',String(actualView==='top'));
    id('knob').setAttribute('aria-pressed',String(actualView==='knob'));
    if(!scene&&(focus===id('orbit')||focus===id('view-reset')||focus===id('knob')||focus===id('scope')))viewport.focus?.({preventScroll:true});
    id('angle').dataset.notice=String(!scene&&view==='orbit');
    say('stage-note',scene?(meterView(view)?meterName(view)+'原实体表盘；再按查看另一表或返回原视角。':view==='knob'?'断电后转旋钮，顺时针增大电动势；也可输入精确参数。':view==='top'?'点两端，或从裸接线柱拖接':'点两端，或从裸接线柱拖接 · 拖空白转视角'):'设备使用俯视接线板，仍可做实验');
    const a=O.angles(camera);
    say('angle',scene?(meterView(view)?'等待表盘画面':view==='knob'?'电源旋钮近看':view==='top'?'固定俯视':Math.round(a.azimuth)%360+'° · 俯仰 '+Math.round(a.elevation)+'°'):view==='orbit'?'暂用 2D 俯视':'2D 俯视');
    retireShiftedPointer();
    if(scene){
      const rect=boardRect();
      try{
        const shown=scene.render({wires,selected:pointer?.wireDrag&&pointer.moving?pointer.port:selected,result:solution,camera,view,wireProof:wireMode(),powered,energized:book.energized,trip:book.trip,state:book,showResults:reveal,volts,resistance,internal});
        // The stage itself checks the actual native knob projection/receipt.
        dialPresented=pageActive&&!document.hidden&&document.hasFocus?.()!==false;
        if(pointer?.wireDrag&&!scene.wireCurrent?.(book,view,camera))stopWire();
        if(!meterView(view)||shown===true){
          paintedBoard={owner:scene,rect,view,book};
          if(meterView(view)){
            const k=view==='meter-A'?'A':'V',d=solution.devices?.[k],range=d?.status==='conflict'?null:d?.range;
            say('angle',meterName(view)+'近看'+(range?' · '+range+' '+k+' 档':''));
          }
        }else {paintedBoard=null;pointerStop();}
      }catch(_){try{scene.destroy();}catch(__){}scene=null;paintedBoard=null;pointerStop();queue();}
    }else{paintedBoard=null;fallback();}
  }
  function queue(){if(!frame)frame=requestAnimationFrame(draw);}
  function cancelHalfLead(){
    pointerStop();
    if(!selected)return;
    selected=null;say('wiring-feedback','已取消选中。');updatePanel();
  }
  function viewTo(v,reset=false){rangeEpoch++;if(view!==v||reset)cancelHalfLead();else pointerStop();if(meterView(v)||meterView(view))paintedBoard=null;if(!meterView(v))meterReturn=null;view=v;queue();}
  function meterScope(){
    if(!scene)return;
    if(view==='meter-V'){
      const prev=meterReturn;if(!prev)return;
      camera={...prev.camera};viewTo(prev.view);return;
    }
    if(view==='meter-A'){viewTo('meter-V');return;}
    // An explicit entry stores exactly the original ordinary/top/source view
    // and camera. No recomputed Home pose when the teacher finishes reading.
    meterReturn={view,camera:{...camera}};viewTo('meter-A');
  }
  const wireMode=()=>!!scene&&pageActive&&!document.hidden&&document.hasFocus?.()!==false&&
    !powered&&!book.closed&&!dirty&&!selected&&(view==='top'||view==='orbit');
  function wireOwner(e,d){
    return e.pointerId===d.id&&e.pointerType===d.kind&&Number.isFinite(e.timeStamp)&&e.timeStamp>=d.stamp;
  }
  function wirePacket(e,d,terminal){
    const sample=(s,end)=>!!s&&s.pointerId===d.id&&s.pointerType===d.kind&&s.isPrimary===true&&
      Number.isFinite(s.pointerId)&&[s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)&&
      !s.ctrlKey&&!s.altKey&&!s.metaKey&&!s.shiftKey&&
      (end?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===0||s.button===-1));
    if(!wireOwner(e,d)||!sample(e,terminal))return null;
    let batch;try{batch=e.getCoalescedEvents?.()??[];}catch(_){return null;}
    if(!Array.isArray(batch))return null;
    let previous=d.stamp;
    for(const v of batch){
      const end=terminal&&v?.button===0&&v.buttons===0&&v.timeStamp===e.timeStamp&&v.clientX===e.clientX&&v.clientY===e.clientY;
      if(!sample(v,end)||v.timeStamp<previous||v.timeStamp>e.timeStamp)return null;
      previous=v.timeStamp;
    }
    return [...batch,e];
  }
  function currentWire(d){
    return !!d&&wireMode()&&pointer===d&&book===d.lease&&scene===d.owner&&camera===d.pose&&view===d.eye&&
      paintedBoard?.book===book&&paintedBoard.view===view&&currentPointer(d)&&
      viewport.hasPointerCapture?.(d.id)===true&&document.activeElement===viewport&&!!scene.wireCurrent?.(book,view,camera);
  }
  function wireTravel(e,d,terminal=false){
    if(!wireOwner(e,d)){if(e.pointerId===d.id&&(!Number.isFinite(e.timeStamp)||e.timeStamp>=d.stamp))stopWire();return null;}
    const batch=wirePacket(e,d,terminal);
    if(!currentWire(d)||!batch){pointerStop();return null;}
    const distance=Math.max(d.travel,...batch.map(v=>Math.hypot(v.clientX-d.origin[0],v.clientY-d.origin[1])));
    d.stamp=e.timeStamp;d.travel=distance;
    if(!d.moving&&distance>=7){d.moving=true;say('wiring-feedback','拖到另一接线柱松开；空处取消。');if(!terminal)queue();}
    e.preventDefault();
    return d;
  }
  function connectWire(d,target){
    if(!isPort(target)||target===d.port||wires.some(([a,b])=>a===d.port&&b===target||b===d.port&&a===target)||wires.length>=12){
      say('wiring-feedback',wires.length>=12?'最多放 12 根导线。':'未接线，另选一个尚未连接的端子。');queue();return;
    }
    if(pointer||!wireMode()||book!==d.lease||scene!==d.owner||camera!==d.pose||view!==d.eye)return;
    const next=C.setWires(book,[...wires,[d.port,target]]);
    if(!next.ok){say('wiring-feedback',next.message??'未改变接线。');queue();return;}
    const prior=book,owner=scene,rect=boardRect(),paint=s=>owner.render({wires:s.wires,selected:null,result:s.solution,camera,view,wireProof:true,powered:false,energized:false,trip:s.trip,state:s,showResults:false,volts:s.params.volts,resistance:s.params.resistance,internal:s.params.internal});
    let shown=false;
    try{paint(next.state);shown=!pointer&&scene===owner&&book===prior&&wireMode()&&sameRect(rect,boardRect())&&owner.wiringPresented?.(next.state,view,camera,wires.length)===true;}catch(_){}
    if(!shown){
      try{if(scene===owner)paint(prior);}catch(_){}
      paintedBoard=null;dialPresented=false;queue();say('wiring-feedback','新导线画面未确认，原接线保留。');return;
    }
    if(!adopt(next)){try{paint(prior);}catch(_){}paintedBoard=null;dialPresented=false;queue();return;}
    paintedBoard={owner,rect,view,book};reveal=false;needsWires=true;
    say('wiring-feedback','已连接 '+ports[d.port]+' 与 '+ports[target]+'，开关仍断开。');updatePanel();queue();
  }
  function stopWire(e){
    const d=pointer;if(!d?.wireDrag)return;
    if(e){
      if(e.pointerId!==d.id||Number.isFinite(e.timeStamp)&&e.timeStamp<d.stamp)return;
      if(e.pointerType&&e.pointerType!==d.kind){stopWire();return;}
      if(e.type==='lostpointercapture'&&viewport.hasPointerCapture?.(d.id))return;
    }
    let complete=false,target=null,oldTap=false;
    if(e?.type==='pointerup'&&wireTravel(e,d,true)===d&&pointer===d){
      complete=true;
      if(d.moving)target=scene.wiringContact?.(book,view,camera,e.clientX,e.clientY);
      else if(Math.hypot(e.clientX-d.origin[0],e.clientY-d.origin[1])<7){
        const end=scene.pick?.(e.clientX,e.clientY);oldTap=!end||end===d.port;
      }
    }
    if(pointer!==d)return;
    pointer=null;viewport.classList.remove('active');
    try{if(viewport.hasPointerCapture?.(d.id))viewport.releasePointerCapture(d.id);}catch(_){}
    if(complete&&oldTap){wire(d.port);return;}
    if(complete&&d.moving&&target){connectWire(d,target);return;}
    if(d.moving)say('wiring-feedback','未接线。');queue();
  }
  function pointerStart(e){
    if(pointer?.wireDrag){
      if(Number.isFinite(e.timeStamp)&&e.timeStamp>=pointer.stamp)stopWire();return;
    }
    if(pointer?.dial||pointer?.control){
      const d=pointer;
      // A newly reported second touch or a primary-contact mouse chord
      // retires this physical control; a foreign/late device cannot hijack it.
      if(Number.isFinite(e.timeStamp)&&e.timeStamp>=d.stamp&&e.pointerType===d.kind&&
        (e.pointerId===d.id&&(e.button!==0||e.buttons!==1)||
         e.pointerId!==d.id&&d.kind==='touch'))pointerStop();
      return;
    }
    if(e.button!==0||pointer)return;
    const owner=scene,rect=owner?boardRect():null;
    if(owner&&!drawnOn(rect))return;
    const port=owner?owner.pick?.(e.clientX,e.clientY):e.target.closest?.('[data-board-port]')?.dataset.boardPort;
    const physical=owner&&!port&&pageActive&&dialPresented&&!document.hidden&&
      document.hasFocus?.()!==false&&['mouse','touch','pen'].includes(e.pointerType)&&
      [e.pointerId,e.timeStamp,e.clientX,e.clientY].every(Number.isFinite)&&
      e.isPrimary!==false&&e.buttons===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
    const control=physical&&(powered||!dirty)?owner.pickControl?.(book,view,camera,e.clientX,e.clientY):null;
    const clean=physical&&!control&&!powered&&!dirty&&!selected;
    const dial=clean?owner.gripKnob?.(book,view,camera,e.clientX,e.clientY):null;
    const wireIntent=wireMode()&&!!port;
    const wireStart=wireIntent&&owner?.wiringContact?.(book,view,camera,e.clientX,e.clientY,true)===port;
    if(wireStart&&(!['mouse','touch','pen'].includes(e.pointerType)||e.button!==0||e.buttons!==1||e.isPrimary!==true||
      ![e.pointerId,e.timeStamp,e.clientX,e.clientY].every(Number.isFinite)||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey))return;
    if(!control&&!dial&&!port&&(!owner||view!=='orbit'))return;
    pointer={id:e.pointerId,port,owner,rect,origin:[e.clientX,e.clientY],last:[e.clientX,e.clientY],moving:false};
    if(wireIntent&&!wireStart)pointer.blockWireDrag=true;
    if(wireStart)Object.assign(pointer,{wireDrag:true,lease:book,stamp:e.timeStamp,kind:e.pointerType,eye:view,pose:camera,travel:0});
    if(dial)Object.assign(pointer,{dial,initialE:C.recordedConditions(book).volts,
      raw:volts,seed:volts,lease:book,stamp:e.timeStamp,kind:e.pointerType});
    if(control)Object.assign(pointer,{control,lease:book,stamp:e.timeStamp,kind:e.pointerType,travel:0});
    try{viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId);}catch(_){if(dial||control){pointerStop();return;}}
    if(wireStart&&(!currentWire(pointer)||!wirePacket(e,pointer,false))){stopWire();return;}
    // The existing dial and physical I/O press have one captured contact.
    if((dial||control)&&(!viewport.hasPointerCapture?.(e.pointerId)||document.activeElement!==viewport||!dialPresented||
       document.hasFocus?.()===false||book!==pointer.lease||scene!==owner)){pointerStop();return;}
    e.preventDefault();
  }
  function dialOwner(e,d){
    return e.pointerId===d.id&&e.pointerType===d.kind&&Number.isFinite(e.timeStamp)&&e.timeStamp>=d.stamp;
  }
  function dialPacket(e,d,released=false){
    return dialOwner(e,d)&&[e.clientX,e.clientY].every(Number.isFinite)&&e.isPrimary!==false&&
      !e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&
      (released?e.button===0&&e.buttons===0:(e.button===0||e.button===-1)&&e.buttons===1);
  }
  function moveDial(e,d,released=false){
    if(!dialOwner(e,d))return;
    let samples=[];
    try{samples=e.getCoalescedEvents?.()||[];}catch(_){pointerStop();return;}
    if(!pageActive||!dialPresented||powered||dirty||document.hidden||document.hasFocus?.()===false||
      document.activeElement!==viewport||book!==d.lease||d.owner!==scene||!currentPointer(d)||
      !viewport.hasPointerCapture?.(d.id)||!dialPacket(e,d,released)||
      !samples.filter(v=>!Number.isFinite(v.timeStamp)||v.timeStamp>=d.stamp).every(v=>dialPacket(v,d))){
      pointerStop();return;
    }
    const p=[e.clientX,e.clientY],o=d.origin;
    // A quiet press must retain even a sub-binary64 exact form setting.
    if(!d.moving&&Math.hypot(p[0]-o[0],p[1]-o[1])<2.25)return;
    // Both move and the terminal point use the same real stage arc. No
    // angular guess, second geometry or new controller is introduced.
    const step=d.dial.next(...p);if(step===null){pointerStop();return;}
    d.raw=Math.max(1.5,Math.min(6,d.raw+step));d.moving=true;d.stamp=e.timeStamp;
    const value=Math.abs(d.raw-d.seed)<1e-8?d.initialE:String(Math.round(d.raw*20)/20);
    if(value!==C.recordedConditions(book).volts){
      if(!adopt(C.configure(book,{volts:value}))){pointerStop();return;}
      d.lease=book;id('volts').value=value;reveal=false;configFeedback('');updatePanel();queue();
    }
    e.preventDefault();
  }
  function moveControl(e,d,released=false){
    if(!dialOwner(e,d))return null;
    let samples=[];
    try{samples=e.getCoalescedEvents?.()||[];}catch(_){pointerStop();return null;}
    const current=samples.filter(v=>!Number.isFinite(v.timeStamp)||v.timeStamp>=d.stamp);
    if(!pageActive||!dialPresented||(!powered&&dirty)||document.hidden||document.hasFocus?.()===false||
       document.activeElement!==viewport||book!==d.lease||d.owner!==scene||!currentPointer(d)||
       !viewport.hasPointerCapture?.(d.id)||!dialPacket(e,d,released)||!current.every(v=>dialPacket(v,d))||
       d.owner.currentControl?.(book,view,camera)!==d.control.receipt){pointerStop();return null;}
    d.travel=Math.max(d.travel,...[...current,e].map(v=>Math.hypot(v.clientX-d.origin[0],v.clientY-d.origin[1])));
    if(d.travel>=7){pointerStop();return null;}
    d.stamp=e.timeStamp;e.preventDefault();
    if(!released)return null;
    const hit=d.owner.pickControl?.(book,view,camera,e.clientX,e.clientY);
    return hit?.receipt===d.control.receipt&&hit.on===d.control.on?hit.on:null;
  }
  function pointerMove(e){
    if(pointer?.wireDrag){if(pointer.id===e.pointerId)wireTravel(e,pointer);else if(e.buttons>0&&e.timeStamp>=pointer.stamp)stopWire();return;}
    if(pointer?.id!==e.pointerId)return;
    if(pointer.dial){moveDial(e,pointer);return;}
    if(pointer.control){moveControl(e,pointer);return;}
    if(!currentPointer(pointer)){pointerStop();return;}
    const p=[e.clientX,e.clientY],o=pointer.origin;
    if(!pointer.moving){if(Math.hypot(p[0]-o[0],p[1]-o[1])<7)return;pointer.moving=true;}
    if(pointer.blockWireDrag){pointer.last=p;e.preventDefault();return;}
    if(scene&&view==='orbit'){
      viewport.classList.add('active');camera=turn(camera,(p[0]-pointer.last[0])*.5,(pointer.last[1]-p[1])*.35);queue();
    }
    pointer.last=p;e.preventDefault();
  }
  function pointerStop(e){
    if(pointer?.wireDrag){stopWire(e);return;}
    if((e&&pointer?.id!==e.pointerId)||!pointer)return;
    let requested=null;
    if((pointer.dial||pointer.control)&&e){
      const d=pointer;
      if(e.pointerType&&e.pointerType!==d.kind||Number.isFinite(e.timeStamp)&&e.timeStamp<d.stamp)return;
      if(e.type==='lostpointercapture'&&viewport.hasPointerCapture?.(d.id))return;
      if(e.type==='pointerup'){
        if(d.dial)moveDial(e,d,true);
        else requested=moveControl(e,d,true);
      }
      if(pointer!==d)return;
    }
    const input=pointer;pointer=null;viewport.classList.remove('active');
    if(e?.type!=='lostpointercapture')try{if(viewport.hasPointerCapture?.(input.id))viewport.releasePointerCapture(input.id);}catch(_){}
    if(input.control){
      if(typeof requested==='boolean')setPower(requested);
      return;
    }
    if(e?.type==='pointerup'&&input.port&&!input.moving&&currentPointer(input)&&Math.hypot(e.clientX-input.origin[0],e.clientY-input.origin[1])<7){
      const end=scene?.pick?.(e.clientX,e.clientY);
      if(!end||end===input.port)wire(input.port);
    }
  }
  for(const b of btns)b.addEventListener('click',()=>wire(b.dataset.port));
  function setPower(wanted){
    pointerStop();
    if(wanted===powered||!powered&&dirty)return;
    const r=C.setPower(book,wanted);
    if(!adopt(r)){say('wiring-feedback',r.message??'未改变开关状态。');updatePanel();return;}
    reveal=false;selected=null;needsWires=true;
    say('wiring-feedback',powered?'观察接好的电路。改线前先断开开关。':'开关已断开，可以调整导线。');updatePanel();queue();
  }
  id('switch').addEventListener('click',()=>setPower(!powered));
  id('custom-form').addEventListener('submit',e=>{e.preventDefault();configure(Object.fromEntries(params.map(([k,f])=>[k,id(f).value.trim()])));});
  id('custom-reset').addEventListener('click',()=>configure(C.defaults,true));
  for(const [,f] of params)id(f).addEventListener('input',e=>{pointerStop();e.target.removeAttribute('aria-invalid');dirty=true;configFeedback('改动尚未应用。');updatePanel();});
  id('save').addEventListener('click',save);
  id('reset-records').addEventListener('click',()=>{records=[];journal();const next=!id('save').disabled?id('save'):!id('switch').disabled?id('switch'):id('parameters')?.querySelector?.('summary');(next||viewport).focus?.({preventScroll:true});});
  id('unselect').addEventListener('click',()=>{pointerStop();selected=null;say('wiring-feedback','已取消选中。');updatePanel();queue();});
  id('undo').addEventListener('click',()=>{pointerStop();if(!powered&&wires.length){wires.pop();selected=null;needsWires=true;say('wiring-feedback','已撤销最后一根导线。');commit();}});
  id('clear').addEventListener('click',()=>{pointerStop();if(!powered){wires=[];selected=null;needsWires=true;say('wiring-feedback','接线已清空，重新选择两个接线柱。');commit();}});
  id('reveal').addEventListener('click',()=>{if(!id('reveal').disabled){reveal=!reveal;updatePanel();queue();}});
  id('knob').addEventListener('click',()=>{if(scene)viewTo('knob');});
  id('scope').addEventListener('click',meterScope);
  id('orbit').addEventListener('click',()=>viewTo('orbit'));id('top').addEventListener('click',()=>viewTo('top'));
  id('view-reset').addEventListener('click',()=>{camera={...START};viewTo('orbit',true);});
  id('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await experiment.requestFullscreen();}catch(_){say('wiring-feedback','当前浏览器不允许页面全屏。');}});
  id('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{rangeEpoch++;cancelHalfLead();id('exit-full').hidden=!document.fullscreenElement;queue();});
  viewport.addEventListener('pointerdown',pointerStart);viewport.addEventListener('pointermove',pointerMove);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(event,pointerStop);
  id('wires-details').addEventListener('toggle',()=>{rangeEpoch++;});
  document.addEventListener('pointerdown',e=>{rangeEpoch++;if(pointer?.wireDrag&&e.pointerId!==pointer.id&&e.timeStamp>=pointer.stamp)stopWire();},true);
  window.addEventListener('blur',()=>{rangeEpoch++;dialPresented=false;scene?.revokeControl?.();pointerStop();});
  window.addEventListener('focus',()=>{rangeEpoch++;dialPresented=false;scene?.revokeControl?.();queue();});
  window.addEventListener('pagehide',()=>{rangeEpoch++;pageActive=false;dialPresented=false;scene?.revokeControl?.();if(pointer?.dial||pointer?.control||pointer?.wireDrag)pointerStop();});
  window.addEventListener('pageshow',()=>{rangeEpoch++;pageActive=true;dialPresented=false;scene?.revokeControl?.();if(pointer?.dial||pointer?.control||pointer?.wireDrag)pointerStop();queue();});
  document.addEventListener('visibilitychange',()=>{rangeEpoch++;dialPresented=false;scene?.revokeControl?.();if(document.hidden&&(pointer?.dial||pointer?.control||pointer?.wireDrag))pointerStop();if(!document.hidden)queue();});
  window.addEventListener('scroll',()=>{
    if(pointer?.wireDrag)stopWire();
    if(!wireMode())return;
    // A page scroll moves the canvas without resizing it. Repaint at the
    // new client position before accepting a fresh drag on a bare terminal.
    const prev=paintedBoard?.rect,now=boardRect();
    if(prev&&now&&(prev[2]!==now[2]||prev[3]!==now[3]))queue();
  },true);
  viewport.addEventListener('blur',()=>pointerStop());
  viewport.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&(selected||pointer)){pointerStop();selected=null;say('wiring-feedback','已取消选中。');updatePanel();queue();e.preventDefault();return;}
    if(e.key==='Escape'&&meterView(view)&&scene&&meterReturn){const prev=meterReturn;camera={...prev.camera};viewTo(prev.view);e.preventDefault();return;}
    if(view!=='orbit'||!scene||e.ctrlKey||e.altKey||e.metaKey)return;
    const d={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,9],ArrowDown:[0,-9]}[e.key];
    if(d){pointerStop();camera=turn(camera,...d);queue();e.preventDefault();}
    else if(e.key==='+'||e.key==='-'){pointerStop();camera=Z.magnify(camera,e.key==='+'?1.18:1/1.18);queue();e.preventDefault();}
  });
  viewport.addEventListener('wheel',e=>{if(document.activeElement!==viewport||!scene||view!=='orbit'||e.ctrlKey)return;e.preventDefault();pointerStop();camera=Z.magnify(camera,Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.002));queue();},{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();rangeEpoch++;contextEpoch++;pointerStop();paintedBoard=null;
    if(scene)parkedScene=scene;
    scene=null;queue();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    const ticket=contextEpoch;
    requestAnimationFrame(()=>{
      if(ticket!==contextEpoch||!parkedScene)return;
      rangeEpoch++;pointerStop();scene=parkedScene;parkedScene=null;queue();
    });
  });
  new ResizeObserver(()=>{rangeEpoch++;if(pointer?.wireDrag)stopWire();retireShiftedPointer();queue();}).observe(viewport);
  updatePanel();queue();
})();
