(() => {
  'use strict';
  const C=globalThis.MoleculeBuilderCore,S=globalThis.MoleculeBuilderStage,E=globalThis.MoleculeBuilderEvidence,O=globalThis.ReactionRateOrbit;
  const I=id=>document.getElementById('mb-'+id),work=I('lab'),canvas=I('canvas'),viewport=I('viewport'),views=['orbit','front','top','plane'],cameraButtons=['yaw','pitch','view-reset'];
  const angles={azimuth:344,elevation:22,zoom:1,allowCrop:false},deg=x=>((Math.round(x)%360)+360)%360;
  const elements={H:'氢',C:'碳',N:'氮',O:'氧'};
  const orderNames=['','单键','双键','三键'],sub='₀₁₂₃₄₅₆₇₈₉';
  const numberText=x=>String(x).replace(/[0-9]/g,s=>sub[Number(s)]);
  let state=C?.initial?.(),answer=state&&C.analyze(state),stage=null,orb=null,camera={...angles},view='orbit',raf=0,focusBefore=null,renderedState=null;
  let selected=[],records=[],guess=null,checked=false,domains=false,gesture=null,history=[],atomButtons=new Map(),bondButtons=new Map(),replaceDraft=null,palettePress=null;
  let retainedStage=null,recoveryFrame=0,contextEpoch=0,returnFocus=null;
  // Save the actual immutable builder state, not a new reference specimen.
  const savedGraphs=new Map();
  let measuring=false,angleGraph=null,angleIndex=0;
  function syncRuler(){
    const angles=answer.model?.angles;
    if(angleGraph!==state){
      angleGraph=state;angleIndex=0;
      I('pair').replaceChildren(...(angles||[]).map(({a,center,b},i)=>{
        const option=document.createElement('option');option.value=String(i);
        option.textContent=[a,center,b].map(id=>label(atom(id))).join('–');
        return option;
      }));
    }
    const available=!!stage&&!!angles?.length;
    if(!available)measuring=false;
    if(!measuring&&view==='plane'){view='orbit';viewControls(!!stage);}
    I('measure').hidden=!available;
    I('measure').setAttribute('aria-pressed',String(measuring));
    I('ruler').hidden=!measuring;
    I('pair').disabled=angles?.length===1;
    note('reading','');
    I('plane').setAttribute('aria-pressed',String(view==='plane'));
  }
  I('measure').addEventListener('click',()=>{
    measuring=!measuring;gesture=null;syncRuler();later();
  });
  I('pair').addEventListener('change',()=>{
    angleIndex=I('pair').selectedIndex;gesture=null;note('reading','');later();
  });
  function canStore(){
    if(document.hidden||answer.status!=='matched'||renderedState!==state)return false;
    if(stage&&!stage.hasPresented()){
      note('reading','');renderedState=null;return false;
    }
    const visible=stage?canvas:I('fallback');
    const box=visible.getBoundingClientRect();
    return !visible.hidden&&box.width>0&&box.height>0;
  }
  function syncStore(){I('store').disabled=!canStore();}
  const note=(id,text)=>{const el=I(id);if(el.textContent!==text)el.textContent=text;};
  function viewControls(active){
    for(const id of views){I(id).disabled=!active;I(id).setAttribute('aria-pressed',String(view===id));}
    for(const id of cameraButtons)I(id).disabled=!active||view!=='orbit';
  }
  function fallback(recoverable=false){
    const previous=stage,notice=I('fallback'),active=document.activeElement;
    const relocate=previous&&(active===canvas||[...views,...cameraButtons].some(id=>I(id)===active));
    contextEpoch++;
    if(recoveryFrame){cancelAnimationFrame(recoveryFrame);recoveryFrame=0;}
    // Pause DOM-to-3D projection without discarding the original Three
    // context listeners and objects. A render/create error is not recoverable.
    stage=null;renderedState=null;gesture=null;orb?.cancel?.();if(replaceDraft){replaceDraft=null;paintSelection();}
    if(recoverable){if(previous)retainedStage=previous;}
    else{
      (previous??retainedStage)?.destroy?.();retainedStage=null;returnFocus=null;
    }
    canvas.style.visibility='';canvas.hidden=true;notice.hidden=false;I('empty').hidden=true;note('angle','');
    viewControls(false);syncRuler();
    if(raf){cancelAnimationFrame(raf);raf=0;}
    paintFallback();currentReference();syncStore();
    if(relocate){
      if(recoverable)returnFocus=active;
      notice.tabIndex=-1;notice.focus({preventScroll:true});
    }
  }
  if(!answer?.ok){
    I('empty').hidden=true;I('fallback').hidden=false;note('diagram','未能载入模型，重新打开此页后再试。');
    for(const el of work.querySelectorAll('button,select,input'))el.disabled=true;
    return;
  }
  try{stage=S?.create?.(canvas)||null;}catch(e){console.warn('Could not initialize the molecule stage.',e);}
  if(stage&&O?.mount)orb=O.mount(canvas,{getCamera:()=>camera,onCamera(n){
    camera=n;
    // The shared camera may start a mouse orbit before the general tap slop.
    // Its accepted motion must rule out picking, even on a final pointerup.
    if(gesture)gesture.moved=true;
    later();
  },enabled:()=>!!stage&&view==='orbit'});
  else fallback();

  function paintFallback(){
    if(!stage&&answer?.ok&&E?.renderDiagram){
      renderedState=E.renderDiagram(I('diagram'),{solution:answer,graph:state,showDomains:domains,selected,referenceExternal:true})?state:null;
    }
  }
  function currentReference(){E?.renderReference?.(I('model'),{solution:answer,shown:!stage||renderedState===state});}
  function draw(){
    raf=0;if(!stage||document.hidden)return;
    try{
      const target=stage;
      if(target.render({graph:state,layout:answer.positions,result:answer,selected,camera,view,showLonePairs:domains,angleIndex:measuring?angleIndex:null})===false){fallback();return;}
      if(stage!==target)return;
      if(raf||!stage.hasPresented()){
        canvas.style.visibility='hidden';invalidate();currentReference();return;
      }
      canvas.style.visibility='';
      renderedState=state;currentReference();syncStore();
      const read=stage.angleReading?.();
      if(read)note('reading','空间 '+read.degrees.toFixed(1)+'° · 投影 '+
        (read.projected===null?'沿键观察，无法读角':read.projected.toFixed(1)+'°'));
      note('angle',view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'');
    }catch(e){console.warn('Could not draw the molecule stage.',e);fallback();}
  }
  function invalidate(){
    renderedState=null;note('reading','');note('angle','');syncStore();
  }
  function later(){
    if(!stage)return;
    invalidate();
    if(!raf)raf=requestAnimationFrame(draw);
  }
  function label(atom){return atom?atom.element+numberText(atom.id.replace(/^a/,'')):'?';}
  function atom(id){return state.atoms.find(a=>a.id===id);}
  function findBond(a,b){return state.bonds.find(x=>(x.a===a&&x.b===b)||(x.a===b&&x.b===a));}
  function selectedBond(){return selected.length===2?findBond(...selected):null;}
  function error(text=''){I('error').hidden=!text;note('error',text);}
  function clearEvidenceFeedback(){checked=false;note('evidence-status','');}
  function ev(){
    E?.render?.(I('evidence'),{solution:answer,graph:state,records,prediction:guess,checked,showDomains:domains,selected,referenceExternal:true,recallRecords:true});
    paintFallback();currentReference();
  }
  function selectAtom(id){
    if(!atom(id))return;
    // An explicit valid atom choice supersedes a pending older canvas tap.
    // A completed canvas tap already clears its own gesture before here.
    gesture=null;replaceDraft=null;
    error();
    selected=selected.includes(id)?selected.filter(x=>x!==id):selected.length>=2?[id]:[...selected,id];
    const b=selectedBond();
    if(b)I('order').value=String(b.order);
    else if(selected.length===2)I('order').value='1';
    paintSelection();ev();later();
  }
  function paintAtoms(){
    const active=document.activeElement;
    const focusId=active?.dataset?.atomId;
    const container=I('atoms');
    for(const [id,b] of atomButtons)if(!state.atoms.some(x=>x.id===id)){b.remove();atomButtons.delete(id);}
    const placeholder=container.querySelector('.hint');
    if(state.atoms.length)placeholder?.remove();
    else if(!placeholder){const span=document.createElement('span');span.className='hint';span.textContent='这里会列出已取的原子。';container.append(span);}
    for(const a of state.atoms){
      const retained=atomButtons.get(a.id);
      if(retained){
        if(retained.dataset.element!==a.element){
          retained.dataset.element=a.element;retained.textContent=label(a);
          retained.setAttribute('aria-label',elements[a.element]+' '+label(a));
        }
        continue;
      }
      const b=document.createElement('button');b.type='button';b.dataset.atomId=a.id;b.dataset.element=a.element;b.textContent=label(a);
      b.setAttribute('aria-label',elements[a.element]+' '+label(a));b.setAttribute('aria-pressed','false');
      b.addEventListener('click',()=>selectAtom(a.id));atomButtons.set(a.id,b);container.append(b);
    }
    if(focusId&&!atomButtons.has(focusId)){
      (atomButtons.values().next().value||document.querySelector('[data-add=H]'))?.focus();
    }
    paintBonds(active?.dataset?.bondId);
  }
  // The existing list already identifies each physical connection. Make
  // that row a direct way to select its two real endpoints; never create,
  // change, remove, or certify a bond here.
  function selectBond(id,button){
    const edge=state.bonds.find(b=>b.id===id),entry=bondButtons.get(id);
    if(document.hidden||!edge||entry?.button!==button||button.disabled||!I('bond-list').contains(button))return;
    gesture=null;replaceDraft=null; // keep palettePress so a stale replacement click is still rejected
    error();selected=[edge.a,edge.b];I('order').value=String(edge.order);
    paintSelection();ev();later();
  }
  function paintBonds(focusId){
    const list=I('bond-list');
    for(const [id,entry] of bondButtons)if(!state.bonds.some(b=>b.id===id)){
      entry.li.remove();bondButtons.delete(id);
    }
    state.bonds.forEach((b,i)=>{
      let entry=bondButtons.get(b.id);
      if(!entry){
        const li=document.createElement('li'),button=document.createElement('button');
        button.type='button';button.dataset.bondId=b.id;button.setAttribute('aria-pressed','false');
        button.addEventListener('click',()=>selectBond(b.id,button));
        li.append(button);entry={li,button};bondButtons.set(b.id,entry);
      }
      const caption=label(atom(b.a))+' — '+label(atom(b.b))+' · '+orderNames[b.order];
      if(entry.button.textContent!==caption){
        entry.button.textContent=caption;entry.button.setAttribute('aria-label','选择 '+caption);
      }
      // Keep real focus on a retained row, even when its order or atom's
      // label changes. Do not rebuild every row when only selection changes.
      if(list.children[i]!==entry.li)list.insertBefore(entry.li,list.children[i]??null);
    });
    if(focusId){
      const retained=bondButtons.get(focusId)?.button;
      if(retained){if(document.activeElement!==retained)retained.focus();}
      else (bondButtons.values().next().value?.button||atomButtons.get(selected[0])||
        atomButtons.values().next().value||document.querySelector('[data-add=H]'))?.focus();
    }
  }
  function replaceValid(){
    return !!replaceDraft&&replaceDraft.state===state&&selected.length===1&&selected[0]===replaceDraft.id&&atom(replaceDraft.id)===replaceDraft.atom;
  }
  function paintSelection(){
    if(!replaceValid())replaceDraft=null;
    const one=selected.length===1&&!!atom(selected[0]),replacing=!!replaceDraft,swap=I('replace-atom');
    swap.hidden=!one;swap.disabled=!one;swap.setAttribute('aria-pressed',String(replacing));note('replace-atom',replacing?'取消换原子':'换原子');
    const palette=work.querySelector('.atom-palette');
    if(palette)palette.setAttribute('aria-label',replacing?'替换所选原子（虚拟结构编辑）':'添加原子');
    for(const btn of document.querySelectorAll('[data-add]')){
      const k=btn.dataset.add,caption=btn.querySelector('span'),text=replacing?'换为'+elements[k]:elements[k],aria=(replacing?'替换为':'添加')+elements[k]+' '+k;
      if(caption&&caption.textContent!==text)caption.textContent=text;
      if(btn.getAttribute('aria-label')!==aria)btn.setAttribute('aria-label',aria);
      btn.disabled=!replacing&&state.atoms.length>=8;
    }
    for(const [id,b] of atomButtons)b.setAttribute('aria-pressed',String(selected.includes(id)));
    const b=selectedBond();
    for(const [id,entry] of bondButtons)entry.button.setAttribute('aria-pressed',String(b?.id===id));
    note('selection',replacing?'换 '+label(replaceDraft.atom)+'：点上方元素，保留原键':selected.length?'已选 '+selected.map(x=>label(atom(x))).join('、'):'选两个原子可以连键。');
    I('rem-atom').disabled=selected.length!==1;
    I('rem-bond').disabled=!b;
    I('bond').disabled=selected.length!==2;
    note('bond',b?'更改键级':'连接所选');
  }
  function syncOrder(){I('order').value=String(selectedBond()?.order??1);}
  function paint(){
    const active=document.activeElement;
    I('empty').hidden=state.atoms.length>0||!stage;
    I('undo').disabled=!history.length;I('clear').disabled=!state.atoms.length;
     I('domains').disabled=!answer.model?.centers?.some?.(x=>x.lonePairs>0);
    if(I('domains').disabled)domains=false;
    I('domains').setAttribute('aria-pressed',String(domains));
    syncStore();
    I('erase').disabled=!records.length;I('check').disabled=!guess||!E?.canCheck||answer.model?.diatomic===true;
    syncRuler();paintAtoms();paintSelection();ev();syncStore();later();
    if(active?.disabled&&work.contains(active)){
      const near=atomButtons.get(selected[0])||atomButtons.values().next().value||document.querySelector('[data-add=H]');
      near?.focus();
    }
  }
  function accept(next,message,keepChecked=false){
    if(!next?.ok){error(next?.message||'这次不能连接，原有结构未变。');return false;}
    if(next.state===state){error();return true;}
    history=[...history.slice(-95),state];
    gesture=null;replaceDraft=null;
    state=next.state;answer=C.analyze(state);selected=selected.filter(x=>!!atom(x));syncOrder();error();if(!keepChecked)clearEvidenceFeedback();note('notice',message);paint();return true;
  }
  I('replace-atom').addEventListener('click',()=>{
    if(document.hidden||selected.length!==1||!atom(selected[0]))return;
    gesture=null;error();
    replaceDraft=replaceValid()?null:{state,id:selected[0],atom:atom(selected[0])};paintSelection();
  });
  for(const b of document.querySelectorAll('[data-add]')){
    b.addEventListener('pointerdown',e=>{
      palettePress={button:b,draft:replaceDraft,state,id:e.pointerId,valid:e.isPrimary!==false&&e.button===0};
    });
    b.addEventListener('pointercancel',e=>{
      if(palettePress?.button===b&&palettePress.id===e.pointerId)palettePress.valid=false;
    });
    b.addEventListener('click',e=>{
    const oldPress=palettePress;palettePress=null;
    if(document.hidden)return;
    // Explicit native pointer clicks keep the action that was visible at
    // pointerdown; an expired substitution must never become a normal add.
    // Keyboard/assistive clicks choose the presently labelled action.
    if(oldPress&&(oldPress.draft||replaceDraft)&&(e.detail>0||['mouse','pen','touch'].includes(e.pointerType))&&
      (oldPress.button!==b||!oldPress.valid||oldPress.draft!==replaceDraft||oldPress.state!==state||
       Number.isFinite(e.pointerId)&&oldPress.id!==e.pointerId))return;
    const x=b.dataset.add;
    if(replaceDraft){
      if(document.hidden||!replaceValid()){replaceDraft=null;paintSelection();return;}
      const old=state,result=C.replaceAtom(state,replaceDraft.id,x);
      if(accept(result,'已将所选原子换为'+elements[x]+'，保留原有连接。')&&state===old){replaceDraft=null;note('notice','元素未变。');paintSelection();}
      return;
    }
    const result=C.addAtom(state,x);
    if(accept(result,'已添加'+elements[x]+'原子。')&&result.id){
      selected=[result.id];paintSelection();ev();later();
    }
    });
  }
  I('rem-atom').addEventListener('click',()=>{if(selected.length===1)accept(C.removeAtom(state,selected[0]),'已删除原子及与它相连的键。');});
  I('bond').addEventListener('click',()=>{
    if(selected.length!==2)return;
    const [a,b]=selected,k=Number(I('order').value),bond=selectedBond();
    accept(bond?C.setBond(state,a,b,k):C.addBond(state,a,b,k),bond?'已更改键级。':'已连接'+orderNames[k]+'。');
  });
  I('rem-bond').addEventListener('click',()=>{if(selectedBond())accept(C.removeBond(state,...selected),'已断开这根键。');});
  I('undo').addEventListener('click',()=>{
    if(!history.length)return;
    gesture=null;
    const previous=state;
    state=history.at(-1);history=history.slice(0,-1);answer=C.analyze(state);selected=selected.filter(x=>{const before=previous.atoms.find(a=>a.id===x);return !!before&&before===atom(x);});syncOrder();error();clearEvidenceFeedback();note('notice','已撤回一步。');paint();
  });
  I('clear').addEventListener('click',()=>{
    selected=[];accept({ok:true,state:C.initial()},'搭建台已清空。手记仍保留，可撤回。');
  });
  I('domains').addEventListener('click',()=>{domains=!domains;I('domains').setAttribute('aria-pressed',String(domains));ev();later();});
  I('store').addEventListener('click',()=>{
    if(!canStore()){syncStore();return;}
    if(records.some(x=>x.matched===answer.matched)){note('evidence-status','这种结构已经记录过。');return;}
    savedGraphs.set(answer.matched,state);
    records=[...records,answer];note('evidence-status','已存本次实际搭建的结构。');paint();
  });
  I('erase').addEventListener('click',()=>{records=[];savedGraphs.clear();checked=false;note('evidence-status','已清空手记。');paint();});
  I('evidence').addEventListener('click',e=>{
    const btn=e.target.closest?.('[data-molecule-recall]');
    if(!btn||document.hidden||!I('evidence').contains(btn))return;
    const id=btn.getAttribute('data-molecule-recall'),saved=savedGraphs.get(id);
    if(!saved||!records.some(r=>r.matched===id))return;
    // Old atom IDs may recur in another molecule. Never carry a selection
    // across graphs; recall itself is one ordinary undoable edit.
    if(saved===state){note('notice','当前就是这份手记。');return;}
    selected=[];
    accept({ok:true,state:saved},'已复看手记，可继续编辑或撤回。',checked&&!!E?.canCheck?.(C.analyze(saved),records));
  });
  for(const r of document.querySelectorAll('[name=mb-prediction]'))r.addEventListener('change',()=>{guess=r.value;clearEvidenceFeedback();paint();});
  I('check').addEventListener('click',()=>{
    if(!guess||answer.model?.diatomic===true)return;
    checked=!!E?.canCheck?.(answer,records);
    note('evidence-status',checked?'已核对。用两组的中心角和键方向解释。':'请先从空白分别搭出水和二氧化碳，把两种结构存下来。');ev();
  });

  canvas.addEventListener('pointerdown',e=>{
    // A second contact consumes the possible tap even if the first finger
    // never moves or the pinch is already at the zoom limit.
    if(gesture&&gesture.id!==e.pointerId){gesture=null;return;}
    const buttonOnly=e.pointerType==='mouse'||e.pointerType==='pen';
    if(e.isPrimary!==false&&e.button===0&&!e.ctrlKey&&(!buttonOnly||!Number.isInteger(e.buttons)||e.buttons===1)){
      const fromState=renderedState===state?state:null;
      const fromAtom=fromState?stage?.pick?.(e.clientX,e.clientY):null;
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,fromState,fromAtom,buttonOnly};
    }
  });
  const chorded=p=>p.button>0||(Number.isInteger(p.buttons)&&p.buttons!==1);
  canvas.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId)return;
    // An auxiliary button can come and go in one coalesced pointermove.
    // It ends atom-pick eligibility, even if the primary button ends last.
    const samples=e.getCoalescedEvents?.()??[];
    if(gesture.buttonOnly&&(chorded(e)||samples.some(chorded))){gesture=null;return;}
    const outside=p=>Math.hypot(p.clientX-gesture.x,p.clientY-gesture.y)>5;
    if(outside(e)||samples.some(outside))gesture.moved=true;
  });
  canvas.addEventListener('pointerup',e=>{
    const a=gesture;
    if(a?.id!==e.pointerId)return;
    gesture=null;
    if(a.buttonOnly&&(e.button!==0||(Number.isInteger(e.buttons)&&e.buttons!==0)))return;
    if(a.moved||Math.hypot(e.clientX-a.x,e.clientY-a.y)>5)return;
    // A short contact can straddle two real silhouettes. Do not retarget
    // it to the neighbor, a rod or a repainted graph with a reused ID.
    if(renderedState!==state||a.fromState!==state||typeof a.fromAtom!=='string')return;
    const id=stage?.pick?.(e.clientX,e.clientY);
    if(id===a.fromAtom)selectAtom(id);
  });
  const cancelPick=e=>{if(gesture?.id===e.pointerId)gesture=null;};
  canvas.addEventListener('pointercancel',cancelPick);
  canvas.addEventListener('lostpointercapture',cancelPick);
  for(const id of views)I(id).addEventListener('click',()=>{
    if(!stage)return;gesture=null;orb?.cancel?.();view=id;
    viewControls(true);
    later();
  });
  I('yaw').addEventListener('click',()=>orb?.turn(30,0));
  I('pitch').addEventListener('click',()=>orb?.turn(0,30));
  I('view-reset').addEventListener('click',()=>{gesture=null;orb?.cancel?.();camera={...angles};later();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(true);});
  canvas.addEventListener('webglcontextrestored',e=>{
    if(e.isTrusted!==true||!retainedStage||recoveryFrame)return;
    const ticket=contextEpoch;
    // Three's listener was registered before ours. Prepare and draw the
    // latest edited graph before a camera tap can select a visible sphere.
    recoveryFrame=requestAnimationFrame(()=>{
      recoveryFrame=0;
      if(ticket!==contextEpoch||!retainedStage)return;
      stage=retainedStage;retainedStage=null;
      const notice=I('fallback'),target=returnFocus,restoreFocus=target&&document.activeElement===notice;
      returnFocus=null;canvas.hidden=false;notice.hidden=true;viewControls(true);syncRuler();
      I('empty').hidden=state.atoms.length>0;
      draw();
      if(stage&&restoreFocus&&!target.disabled)target.focus({preventScroll:true});
    });
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(replaceDraft){replaceDraft=null;paintSelection();}invalidate();return;}
    if(stage)later();else{paintFallback();currentReference();}
    syncStore();
  });
  // A fallback can become visible again without a document visibility event.
  // Revalidate the actual display area on the same resize notification.
  function resizeDisplay(){if(stage)renderedState=null;syncStore();if(stage)later();}
  if(typeof ResizeObserver==='function')new ResizeObserver(resizeDisplay).observe(viewport);else window.addEventListener('resize',resizeDisplay);
  I('full').addEventListener('click',async()=>{try{focusBefore=I('full');await work.requestFullscreen();}
    catch(_){focusBefore=null;note('full-status','当前窗口不能全屏，可直接投屏使用。');}});
  function presentation(hide){
    work.dataset.presentation=String(hide);
    const toggle=I('full-tools');
    toggle.setAttribute('aria-pressed',String(!hide));
    note('full-tools',hide?'显示搭建控件':'隐藏搭建控件');
    later();
  }
  I('full-tools').addEventListener('click',()=>presentation(work.dataset.presentation!=='true'));
  I('exit').addEventListener('click',()=>{if(document.fullscreenElement===work)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    const on=document.fullscreenElement===work;I('exit').hidden=!on;I('full-tools').hidden=!on;
    presentation(on&&state.atoms.length>0);
    if(on)(stage?canvas:I('exit')).focus();else{focusBefore?.focus();focusBefore=null;}
    later();
  });
  // Presentation only. Let the actual page scroll and its real stage
  // remain together while native focus walks down the existing editor.
  const bench=work.querySelector('.molecule-workbench'),rack=work.querySelector('.theater'),
    editor=work.querySelector('.panel'),actions=work.querySelector('.molecule-edit-actions');
  if(bench&&rack&&editor&&actions){
    const portrait=window.matchMedia?.('(min-width:330px) and (max-width:480px) and (min-height:600px) and (orientation:portrait)');
    const active=()=>portrait?.matches===true&&document.fullscreenElement!==work&&!document.hidden&&!canvas.hidden;
    const visual=()=>window.visualViewport;
    const available=()=>{
      const h=visual()?.height;
      return Number.isFinite(h)&&h>0?Math.min(window.innerHeight,h):window.innerHeight;
    };
    const style=document.documentElement.style;
    function syncRackSpace(){
      if(!active()){
        bench.removeAttribute('data-mb-rack-overfull');
        style.removeProperty('--mb-pinned-stage-height');
        style.removeProperty('--mb-pinned-rack-height');return;
      }
      const h=rack.getBoundingClientRect().height,b=actions.getBoundingClientRect().height,
        // Both pinned and ordinary rows keep the same layout height.
        // A small scroll margin is separate from that measured height.
        stageHeight=Math.ceil(h+4),reserve=Math.ceil(stageHeight+b+8),room=available(),
        zoom=visual()?.scale;
      const tooTall=!Number.isFinite(h)||h<=0||!Number.isFinite(b)||!Number.isFinite(room)||
        room-reserve<148||Number.isFinite(zoom)&&zoom>1.05;
      bench.toggleAttribute('data-mb-rack-overfull',tooTall);
      if(tooTall){style.removeProperty('--mb-pinned-stage-height');style.removeProperty('--mb-pinned-rack-height');}
      else{style.setProperty('--mb-pinned-stage-height',stageHeight+'px');style.setProperty('--mb-pinned-rack-height',reserve+'px');}
    }
    if(typeof ResizeObserver==='function'){
      const r=new ResizeObserver(syncRackSpace);r.observe(rack);r.observe(actions);
    }
    portrait?.addEventListener?.('change',syncRackSpace);
    window.addEventListener('resize',syncRackSpace,{passive:true});
    visual()?.addEventListener?.('resize',syncRackSpace,{passive:true});
    document.addEventListener('fullscreenchange',syncRackSpace);
    let focusFrame=0;
    editor.addEventListener('focusin',()=>{
      // Native select/focus scrolling can otherwise settle behind a
      // sticky stage. Only repair a genuine newly focused editor control;
      // scrolling the page manually must never jump back to old focus.
      if(focusFrame)cancelAnimationFrame(focusFrame);
      focusFrame=requestAnimationFrame(()=>{
        focusFrame=0;
        if(!active()||bench.hasAttribute('data-mb-rack-overfull'))return;
        const target=document.activeElement;
        if(!target||!editor.contains(target)||actions.contains(target))return;
        const t=target.getBoundingClientRect(),r=rack.getBoundingClientRect(),a=actions.getBoundingClientRect(),
          offset=Number.isFinite(visual()?.offsetTop)?visual().offsetTop:0,
          ceiling=Math.max(offset,r.bottom,a.top<=r.bottom+8&&a.bottom>r.bottom?a.bottom:r.bottom)+6,
          floor=offset+available()-6;
        if(![t.top,t.bottom,ceiling,floor].every(Number.isFinite)||t.bottom-t.top>floor-ceiling)return;
        const delta=t.top<ceiling?t.top-ceiling:t.bottom>floor?t.bottom-floor:0;
        if(Math.abs(delta)>.5)window.scrollBy?.({top:delta,left:0,behavior:'auto'});
      });
    });
    syncRackSpace();
  }
  paint();
})();
