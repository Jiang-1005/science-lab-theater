(()=>{
  'use strict';
  const $=id=>document.getElementById('fraction-'+id), C=globalThis.FractionCore, B=globalThis.FractionBoard, E=globalThis.FractionEvidence;
  if(!C||!B)return;
  const svg=$('board'), select=$('piece-select'), replaceButton=$('replace');
  const label=t=>t==='a'?'甲':t==='b'?'乙':'材料盒';
  const keys=['a','b'];
  let spatial=null, shrinkDraft=null,flatWide=false;
  let state=C.initial(), paintedState=null, edit=false, selected=null, ghost=null, gesture=null, checked=false, previous=null, lastSelect='', q=0;
  let replaceTicket=null,replacePress=null,exchangeAway=false,batchOffer=null,batchPress=null;
  const what=id=>state.pieces.find(p=>p.id===id);
  // A contextual exchange acts on the exact selected piece of the painted
  // board, never on a later selection or an unfinished move.
  const mayExchange=()=>!!what(selected)&&!edit&&!ghost&&!gesture&&!spatial?.owns()&&!document.hidden&&!exchangeAway&&document.hasFocus?.()!==false&&paintedState===state;
  const sameExchange=t=>!!t&&mayExchange()&&t.board===state&&t.id===selected;
  const plainExchange=e=>!e.defaultPrevented&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.isComposing;
  const say=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s;};
  const text=(p)=>p.id.toUpperCase()+'号 · '+label(p.track)+' · '+p.length+' 格'+(p.track==='bank'?'':'，左端在 '+p.start+' 格');
  const repaint=()=>{if(!q)q=requestAnimationFrame(render);};
  // Projection may limit the original flat board by height. Keep its
  // overview as the default; the teacher may explicitly use its full width.
  const flatSurface=()=>svg.getAttribute('hidden')===null&&$('spatial').hidden;
  const ownProjection=()=>document.fullscreenElement===$('lab');
  function flatCompression(){
    const v=svg.getAttribute('viewBox')?.split(/\s+/).map(Number),r=svg.getBoundingClientRect(),a=$('board-area').getBoundingClientRect();
    return v?.length===4&&v[2]>0&&v[3]>0&&[v[2],v[3],r.height,a.width].every(Number.isFinite)&&r.height>1&&a.width>1&&
      a.width*v[3]/v[2]>r.height*1.25;
  }
  function changeFlatWidth(wide){
    if(flatWide===wide)return;
    abortDrag();flatWide=wide;
    $('board-area').toggleAttribute('data-fraction-flat-wide',wide);
  }
  function flatFraming(){
    syncBatch();
    if(!flatSurface()||!ownProjection()){
      changeFlatWidth(false);
      if(flatSurface())$('front').hidden=true;
      return;
    }
    const front=$('front');front.hidden=!(flatWide||flatCompression());
    say('front',flatWide?'看全板':'同尺放大');
  }
  function formStatus(s,bad=false){$('form-status').dataset.error=String(bad);say('form-status',s);}
  function showBoard(){
    const area=$('board-area');
    if(area.getBoundingClientRect().top<0){
      ($('spatial').hidden?$('check'):$('spatial')).focus({preventScroll:true});
      area.parentElement.scrollIntoView({block:'start'});
    }
  }
  function sync(){for(const k of keys)$(k).value=String(state[k]);}
  const wholeDraft=()=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
  // Only an explicit failed shrink may offer a single corrective move.
  // The typed dimensions stay a draft; closing the editor is not required.
  const sameShrinkDraft=()=>!!shrinkDraft&&keys.every(k=>$(k).value===shrinkDraft[k]);
  function mayReturnForShrink(p){return !!(edit&&sameShrinkDraft()&&p&&p.track!=='bank'&&p.start+p.length>Number(shrinkDraft[p.track]));}
  function shrinkHint(){const p=state.pieces.find(mayReturnForShrink);if(p)
    formStatus(label(p.track)+'的新长度装不下 '+p.id.toUpperCase()+'号条。选中后点「收回」，再应用。',true);}
  function batchPlan(){
    if(!sameShrinkDraft()||!edit||ghost||gesture||spatial?.owns()||paintedState!==state||
       document.hidden||document.visibilityState==='hidden'||exchangeAway||document.hasFocus?.()===false)return null;
    const surface=flatSurface()?svg:spatial?.active()&&!$('spatial').hidden?$('spatial'):null;
    const rect=surface?.getBoundingClientRect(),css=surface&&window.getComputedStyle?.(surface);
    if(!rect||![rect.width,rect.height].every(x=>Number.isFinite(x)&&x>1)||
       css?.display==='none'||css?.visibility==='hidden'||css?.visibility==='collapse'||css?.opacity==='0'||
       C.configure(state,shrinkDraft).code!=='shrink-out-of-track')return null;
    const ids=state.pieces.filter(mayReturnForShrink).map(p=>p.id);
    if(ids.length<2)return null;
    if(surface===svg){
      const nodes=[...svg.querySelectorAll('[data-piece]')];
      if(ids.some(id=>!nodes.some(n=>n.getAttribute('data-piece')===id)))return null;
    }
    return {board:state,draft:shrinkDraft,ids,surface,selection:selected};
  }
  function sameBatch(offer,plan=batchPlan()){
    return !!offer&&!!plan&&offer.board===plan.board&&offer.draft===plan.draft&&offer.surface===plan.surface&&offer.selection===plan.selection&&
      offer.ids.length===plan.ids.length&&offer.ids.every((id,i)=>id===plan.ids[i]);
  }
  function syncBatch(){
    const slot=$('shrink-batch'),plan=batchPlan();
    if(!plan){
      if(batchOffer){slot.innerHTML='';batchOffer=batchPress=null;}
      slot.hidden=true;return;
    }
    if(sameBatch(batchOffer,plan)&&slot.contains(batchOffer.button))return;
    const count=plan.ids.length,ids=plan.ids.map(x=>x.toUpperCase()).join('、');
    slot.innerHTML='<button type="button" data-fraction-batch="true" style="min-height:44px">收回 '+count+' 条并应用</button>';
    const button=slot.querySelector('[data-fraction-batch]'),
      description='将越界的 '+ids+' 号条收回材料盒（不删除）；保留其他条的位置，然后应用已填长度。';
    button.setAttribute('title',description);button.setAttribute('aria-label','收回 '+count+' 条并应用。'+description);
    slot.hidden=false;batchOffer={...plan,button};batchPress=null;
  }
  function render(){
    q=0;const analysis=C.analyse(state),p=what(selected), active=!!p;
    B.render(svg,{state,analysis,selection:selected,ghost});paintedState=state;spatial?.update();
    let pick=selected?{pieceId:selected,previous:previous?.id===selected?previous:null}:null;
    // Compare the actual halves only after the teacher has checked both
    // rails on this unchanged board. Keep the selection and both strips put.
    if(checked?.both&&checked.state===state&&keys.every(k=>analysis.tracks[k].through)){
      const half=k=>p?.track===k?p:analysis.tracks[k].pieces.find(v=>v.start===0);
      pick={pieceId:half('a').id,comparePieceId:half('b').id};
    }
    E?.render($('evidence'),{state,analysis,checked,selection:pick});
    if(checked?.announce){
      checked.announce=false;
      const line=$('evidence').querySelector('[data-fraction-line="2"]');
      const fact=line&&line.getBoundingClientRect().bottom>innerHeight&&line.textContent;
      say('board-status','检查'+label(checked.track)+'：'+(fact||'是不是铺满了，且每一份一样长？'));
    }
    const signature=JSON.stringify(state.pieces);
    if(signature!==lastSelect){
      lastSelect=signature;select.replaceChildren();
      const ph=document.createElement('option');ph.value='';ph.textContent='先选择一块条';select.append(ph);
      for(const item of state.pieces){
        const op=document.createElement('option');op.value=item.id;op.textContent=text(item);select.append(op);
      }
    }
    select.value=selected??'';
    $('apply').disabled=!edit;$('revert').disabled=!edit;
    $('check').disabled=$('check-b').disabled=edit||!!ghost||!!gesture||!!spatial?.owns();
    $('to-a').disabled=!active||edit;
    $('to-b').disabled=!active||edit;
    $('to-bank').disabled=!active||p?.track==='bank'||edit&&!mayReturnForShrink(p);
    $('left').disabled=!active||edit||p?.track==='bank'||p.start<=0;
    $('right').disabled=!active||edit||p?.track==='bank'||p.start+p.length>=state[p.track];
    $('remove').disabled=!active||edit;
    $('add').disabled=edit||state.pieces.length>=12;
    replaceButton.hidden=!active;replaceButton.disabled=!mayExchange();
    $('add-form').toggleAttribute('data-fraction-exchange',active);
    replaceTicket=replaceButton.disabled?null:{board:state,id:selected};
    if(active)replaceButton.setAttribute('aria-label','用输入格数原位替换 '+p.id.toUpperCase()+' 号色条');
    else replaceButton.removeAttribute('aria-label');
    if(replacePress&&!sameExchange(replacePress.ticket))replacePress=null;
    if((replaceButton.hidden||replaceButton.disabled)&&document.hasFocus?.()!==false&&document.activeElement===replaceButton)select.focus({preventScroll:true});
    flatFraming();
  }
  function closePair(){
    if(checked?.both)checked={track:checked.track,state:checked.state};
  }
  function choose(id,makeAnnouncement=true){
    if(!what(id))return false;
    closePair();abortDrag();
    if(selected!==id){previous=null;replaceTicket=replacePress=null;}selected=id;ghost=null;
    if(makeAnnouncement)say('board-status','已选 '+text(what(id))+'。可以移到另一个整体。');
    repaint();return true;
  }
  function applyResult(answer,success,keepEdit=false){
    // An explicit control takes the board even when its requested placement
    // does not fit. Retire a keyboard trial too, before reporting failure.
    // Ordinary drag release has already cleared its own grab.
    abortDrag();ghost=null;
    if(!answer?.ok){say('board-status',answer?.message||'这里放不下，原位置没有改变。');repaint();return false;}
    const modified=answer.state!==state;state=answer.state;ghost=null;
    if(modified)checked=false;
    if(!keepEdit)edit=false;
    if(success)say('board-status',success);
    repaint();return true;
  }
  function place(track,start,p=what(selected)){
    if(!p||edit)return false;
    const before=state, answer=C.move(state,p.id,track,start);
    // The materials box has no ratio. Retain the last real whole only
    // while this same strip stays selected, for a continuous comparison.
    if(answer.ok&&p.track!==track&&p.track!=='bank')previous={id:p.id,state:before,analysis:C.analyse(before)};
    return applyResult(answer,track==='bank'?'已放回材料盒。':('已将 '+p.length+' 格的条放到'+label(track)+'，左端在第 '+start+' 格线。'));
  }
  function focus(id,fallback){
    if(spatial?.active()&&document.activeElement===$('spatial'))return;
    const origin=document.activeElement,originPiece=svg.contains(origin)?origin?.getAttribute('data-piece'):null;
    requestAnimationFrame(()=>{
      // Board.render may replace a focused SVG piece, but a newer focus
      // on another piece or control owns the next keyboard action.
      const active=document.activeElement;
      if(active!==origin&&(!originPiece||!svg.contains(active)||active?.getAttribute('data-piece')!==originPiece))return;
      const targets=svg.querySelectorAll('[data-piece]');
      [...targets].find(el=>el.getAttribute('data-piece')===id)?.focus?.({preventScroll:true});
      if(fallback&&!what(id))select.focus({preventScroll:true});
    });
  }
  function keyboard(key){
    const p=what(selected);
    if(!p||edit)return false;
    const current=ghost&&ghost.id===p.id?ghost:(p.track==='bank'?{track:'a',start:0}:p);
    let track=current.track,start=current.start;
    if(key==='Escape'){
      if(!ghost)return false;
      ghost=null;say('board-status','试摆已取消，原位置不变。');repaint();return true;
    }
    if(key==='Enter'||key===' '){
      if(!ghost)return false;
      if(ghost.valid===false){say('board-status','这个试摆位置越界，原位置不变。');ghost=null;repaint();return true;}
      place(track,start,p);focus(p.id,true);return true;
    }
    switch(key){
      case 'ArrowUp':track='a';break;
      case 'ArrowDown':track='b';break;
      case 'ArrowLeft':start--;break;
      case 'ArrowRight':if(p.track!=='bank'||ghost)start++;break;
      case 'Home':start=0;break;
      default:return false;
    }
    const valid=C.move(state,p.id,track,start).ok;
    ghost={id:p.id,track,start,valid};
    say('board-status',valid?(label(track)+'左端 '+start+' 格，试摆未放下。回车放下。'):'这处放不下，仍保留上一位置。');
    repaint();focus(p.id,true);return true;
  }
  const boardKeys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','Enter',' ','Escape']);
  svg.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||gesture||!boardKeys.has(e.key))return;
    // Focus traversal is not selection. Escape cancels the existing trial,
    // even if Tab has since moved focus to another piece.
    if(e.key==='Escape'){if(keyboard(e.key))e.preventDefault();return;}
    const id=e.target.closest?.('[data-piece]')?.getAttribute('data-piece');
    if(id&&(e.key===' '||e.key==='Enter')&&(!ghost||id!==selected)){if(choose(id))e.preventDefault();return;}
    if(id&&id!==selected)choose(id,false);
    if(keyboard(e.key))e.preventDefault();
  });
  select.addEventListener('change',()=>{if(!select.value){closePair();abortDrag();replaceTicket=replacePress=null;selected=null;ghost=null;repaint();}else choose(select.value);});
  select.addEventListener('keydown',e=>{if(e.key==='Escape'&&keyboard(e.key))e.preventDefault();});
  // A grab owns the drawn coordinate system, not a fixed screen pixel.
  // A scroll, responsive reflow or SVG transform can otherwise retarget
  // a stationary release to the other whole and silently change its ratio.
  // Sample the real inverse SVG map in two independent directions; this
  // also detects CTM changes whose bounding rectangle stays unchanged.
  function boardMapping(x,y){
    const points=[[x,y],[x+64,y],[x,y+64]].map(([u,v])=>B.clientPoint(svg,u,v));
    if(points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
    return points;
  }
  function currentGrabMapping(){
    if(!gesture)return true;
    const base=gesture.mapping,now=boardMapping(gesture.x,gesture.y);
    if(!base||!now)return false;
    const scale=Math.min(...base.slice(1).map(p=>Math.hypot(p.x-base[0].x,p.y-base[0].y)))/64;
    // Ignore sub-quarter-pixel layout noise, not a whole new coordinate frame.
    const tolerance=Math.max(1e-7,scale*.25);
    return now.every((p,i)=>Math.hypot(p.x-base[i].x,p.y-base[i].y)<=tolerance);
  }
  function guardGrab(e){
    if(!gesture)return true;
    // A pending grab must still be owned by the original visible board.
    // Lost or refused capture, or a reused pointer, cannot authorize a drop.
    const owns=svg.hasPointerCapture?.(gesture.pointer)===true&&!document.hidden&&
      (!e||e.pointerType===undefined||e.pointerType===gesture.kind)&&(!e||e.isPrimary!==false);
    if(!owns){abortDrag();say('board-status','拖动已结束，色条留在原位，请重新拖动。');repaint();return false;}
    if(currentGrabMapping())return true;
    abortDrag();say('board-status','板面位置已变化，色条留在原位，请重新拖动。');repaint();return false;
  }
  const buttonPointer=e=>e.pointerType==='mouse'||e.pointerType==='pen';
  const changedGrip=e=>Number.isInteger(e.buttons)&&e.buttons!==1||Number.isInteger(e.button)&&e.button>0;
  function abortButtonGrip(){abortDrag();say('board-status','拖动按键已变化，色条留在原位。');repaint();}
  svg.addEventListener('pointerdown',e=>{
    // A second touch on this flat board is not a continuation of the
    // original single-strip grab. Retire its preview and capture even if
    // the second touch leaves first; a fresh primary press may drag again.
    if(gesture){
      if(gesture.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==gesture.pointer){
        abortDrag();say('board-status','已取消拖动，色条留在原位。');repaint();
      }
      return;
    }
    if(edit||document.hidden||e.isPrimary===false||(buttonPointer(e)&&(e.button!==0||changedGrip(e))))return;
    const face=e.target.closest?.('[data-piece]'),hit=face?.getAttribute('data-piece');
    if(!hit||!svg.contains(face))return;
    // An explicit move or a new whole can already be committed while
    // the preceding SVG still shows the old strip. Its actual hit face
    // and the model used to calculate the grab offset must be one board.
    // Don't turn a press on a departing board into a drop on the next one.
    if(paintedState!==state){say('board-status','板面刚更新，请从色条的新位置重新拖动。');return;}
    const id=B.visiblePieceAt?.(svg,e.clientX,e.clientY,hit)??hit,p=what(id);
    if(!p||!choose(id,false))return;
    const mapping=boardMapping(e.clientX,e.clientY);
    if(!mapping)return;
    gesture={id,pointer:e.pointerId,kind:e.pointerType,buttonOnly:buttonPointer(e),x:e.clientX,y:e.clientY,moved:false,mapping,
      offset:B.grabOffset?.(svg,e.clientX,e.clientY,{state,piece:p})??p.length/2,where:null};
    try{svg.setPointerCapture(e.pointerId);}catch(_){}
    guardGrab(e);
    e.preventDefault();
  });
  // A second contact outside the SVG never reaches its local down handler.
  // Retire only the held single touch, without taking the other target's event.
  window.addEventListener('pointerdown',e=>{
    if(gesture?.kind==='touch'&&e.pointerType==='touch'&&e.pointerId!==gesture.pointer&&!svg.contains(e.target)){
      abortDrag();say('board-status','已取消拖动，色条留在原位。');repaint();
    }
  },true);
  svg.addEventListener('pointermove',e=>{
    if(!gesture||e.pointerId!==gesture.pointer)return;
    if(gesture.buttonOnly&&(changedGrip(e)||e.getCoalescedEvents?.().some(changedGrip))){abortButtonGrip();e.preventDefault();return;}
    if(!guardGrab(e)){e.preventDefault();return;}
    if(!gesture.moved&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5)return;
    gesture.moved=true;const p=what(gesture.id);
    const where=B.locate(svg,e.clientX,e.clientY,{state,piece:p,offset:gesture.offset,origin:gesture.mapping[0]});
    gesture.where=where&&C.move(state,p.id,where.track,where.start).ok?where:null;
    ghost=gesture.where?{id:p.id,...gesture.where,valid:true}:null;repaint();
  });
  function release(e,finished){
    if(!gesture||e.pointerId!==gesture.pointer)return;
    if(finished&&gesture.buttonOnly&&(Number.isInteger(e.button)&&e.button!==0||Number.isInteger(e.buttons)&&e.buttons!==0)){abortButtonGrip();return;}
    if(finished&&!guardGrab(e))return;
    const d=gesture,p=what(d.id);gesture=null;ghost=null;
    // A short gesture may deliver only its first and last pointer samples.
    // Judge an actual terminal displacement by the same five-pixel threshold
    // as pointermove, then use the original grab offset and legal grid site.
    // A cancellation/lost capture never promotes a terminal sample to a drop.
    const moved=d.moved||(finished&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
      Math.hypot(e.clientX-d.x,e.clientY-d.y)>=5);
    if(!finished&&d.moved){say('board-status','已取消拖动，色条留在原位。');}
    else if(moved&&finished){
      const target=B.locate(svg,e.clientX,e.clientY,{state,piece:p,offset:d.offset,origin:d.mapping[0]});
      if(target)place(target.track,target.start,p);
      else say('board-status','没有放在可用格线上，色条留在原位。');
    }else if(finished&&p)say('board-status','已选 '+text(p)+'。');
    repaint();if(finished&&p)focus(p.id,true);
  }
  svg.addEventListener('pointerup',e=>release(e,true));
  for(const e of ['pointercancel','lostpointercapture'])svg.addEventListener(e,event=>release(event,false));
  function abortDrag(){
    const stopped3d=spatial?.cancel()||false;
    if(!gesture)return stopped3d;
    const pointerId=gesture.pointer;
    release({pointerId},false);
    // Escape/blur do not themselves end a captured pointer. Retire it
    // here, so a late up cannot turn a canceled preview into a placement.
    if(svg.hasPointerCapture?.(pointerId))svg.releasePointerCapture(pointerId);
    return true;
  }
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if(abortDrag()){e.preventDefault();return;}
    // A keyboard trial can outlive focus leaving the board. Let its own
    // existing movement buttons cancel that trial, without taking Escape
    // away from a number field, native chooser or unrelated control.
    const focused=document.activeElement;
    if(!e.defaultPrevented&&!e.shiftKey&&ghost&&e.target===focused&&
      ['to-a','to-b','to-bank','left','right'].some(id=>focused===$(id)&&!focused.disabled)&&keyboard('Escape'))e.preventDefault();
  },true);
  window.addEventListener('blur',abortDrag);
  window.addEventListener('pagehide',abortDrag);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)abortDrag();});
  window.addEventListener('scroll',guardGrab,{passive:true});
  document.addEventListener('scroll',guardGrab,{capture:true,passive:true});
  function shift(dir){const p=what(selected);if(p&&p.track!=='bank')place(p.track,p.start+dir,p);}
  for(const k of keys)$('to-'+k).addEventListener('click',()=>{const p=what(selected);if(p)place(k,0,p);});
  $('to-bank').addEventListener('click',()=>{
    const p=what(selected);
    if(edit&&shrinkDraft&&!sameShrinkDraft()){shrinkDraft=null;formStatus('先应用新的整条长度。当前板面仍保留上一次。');repaint();return;}
    if(!mayReturnForShrink(p)){place('bank',null);return;}
    const before=state,restoreFocus=document.activeElement===$('to-bank'),answer=C.move(state,p.id,'bank',null);
    if(answer.ok)previous={id:p.id,state:before,analysis:C.analyse(before)};
    if(!applyResult(answer,'已放回材料盒。',true))return;
    if(restoreFocus&&document.activeElement===$('to-bank'))select.focus({preventScroll:true});
    const remaining=C.configure(state,shrinkDraft);
    if(remaining.code==='shrink-out-of-track')shrinkHint();
    else{shrinkDraft=null;formStatus(remaining.ok?'已收回冲突条；现在可以应用整条长度。':remaining.message,!remaining.ok);}
  });
  $('left').addEventListener('click',()=>shift(-1));$('right').addEventListener('click',()=>shift(1));
  for(const k of keys)$(k).addEventListener('input',()=>{
    abortDrag();shrinkDraft=null;ghost=null;replaceTicket=replacePress=null;$(k).removeAttribute('aria-invalid');
    // Restoring both original integer spellings is not a new application.
    // Reopen the same already committed board; any other draft stays locked.
    edit=keys.some(name=>$(name).value!==String(state[name]));
    if(!edit)for(const name of keys)$(name).removeAttribute('aria-invalid');
    formStatus(edit?'先应用新的整条长度。当前板面仍保留上一次。':'');repaint();
  });
  $('form').addEventListener('submit',e=>{
    e.preventDefault();if(!edit)return;
    const row=wholeDraft(),r=C.configure(state,row);
    shrinkDraft=r.code==='shrink-out-of-track'?Object.freeze(row):null;
    if(!r.ok){if(shrinkDraft)shrinkHint();else formStatus(r.message??'请检查整体长度。',true);repaint();
      for(const k of keys)if(!/^[+]?\d+(?:\.0+)?$/.test(row[k].trim())||Number(row[k])<2||Number(row[k])>16)$(k).setAttribute('aria-invalid','true');
      return;}
    // Preserve the last actual change to the selected strip's whole, even
    // if it was placed directly from the materials tray and never crossed rails.
    const p=what(selected);
    if(p&&p.track!=='bank'&&state[p.track]!==r.state[p.track])
      previous={id:p.id,state,analysis:C.analyse(state)};
    applyResult(r,'整条长度改好了，每块条本身的长度没变。');
    for(const k of keys)$(k).removeAttribute('aria-invalid');sync();formStatus('');showBoard();
  });
  const batchSlot=$('shrink-batch');
  batchSlot.addEventListener('pointerdown',e=>{
    batchPress=null;const offer=batchOffer;
    if(!offer||e.target!==offer.button||batchSlot.hidden||!plainExchange(e)||!sameBatch(offer)||
       !['mouse','pen','touch'].includes(e.pointerType)||e.isPrimary!==true||e.button!==0||e.buttons!==1||
       !Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp))return;
    batchPress={offer,id:e.pointerId,type:e.pointerType,time:e.timeStamp,ended:false};
  });
  batchSlot.addEventListener('pointerup',e=>{
    const p=batchPress;
    if(!p||p.id!==e.pointerId)return;
    if(e.target!==p.offer.button||!plainExchange(e)||!sameBatch(p.offer)||e.pointerType!==p.type||
       e.isPrimary!==true||e.button!==0||e.buttons!==0||!Number.isFinite(e.timeStamp)||e.timeStamp<p.time){batchPress=null;return;}
    p.ended=true;p.end=e.timeStamp;
  });
  batchSlot.addEventListener('pointercancel',e=>{if(batchPress?.id===e.pointerId)batchPress=null;});
  window.addEventListener('pointerdown',e=>{if(batchPress&&(e.target!==batchPress.offer.button||e.pointerId!==batchPress.id))batchPress=null;},true);
  window.addEventListener('blur',()=>{batchPress=null;});
  window.addEventListener('pagehide',()=>{batchPress=batchOffer=null;batchSlot.innerHTML='';batchSlot.hidden=true;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){batchPress=batchOffer=null;batchSlot.innerHTML='';batchSlot.hidden=true;}else repaint();});
  batchSlot.addEventListener('click',e=>{
    const press=batchPress;batchPress=null;
    const offer=e.detail===0?batchOffer:press?.ended?press.offer:null,plan=batchPlan();
    if(!offer||e.target!==offer.button||batchSlot.hidden||!batchSlot.contains(offer.button)||
       !plainExchange(e)||e.detail>1||e.detail<0||!sameBatch(offer,plan)||
       Number.isFinite(e.button)&&e.button!==0||Number.isFinite(e.buttons)&&e.buttons!==0)return;
    if(e.detail===0){
      if(e.pointerType||document.activeElement!==offer.button&&e.isTrusted!==true)return;
    }else if(!press||!press.ended||e.isPrimary===false||
       e.pointerType&&e.pointerType!==press.type||Number.isFinite(e.pointerId)&&e.pointerId!==press.id||
       !Number.isFinite(e.timeStamp)||e.timeStamp<press.end)return;
    // Build only temporary Core snapshots. No visible placements change
    // unless the entire explicitly chosen return-and-apply succeeds.
    let next=state;
    for(const id of plan.ids){
      const r=C.move(next,id,'bank',null);
      if(!r.ok){formStatus('未应用；原色条与整体均保留。',true);return;}
      next=r.state;
    }
    const answer=C.configure(next,plan.draft);
    if(!answer.ok){formStatus('未应用；原色条与整体均保留。',true);return;}
    const selectedPiece=what(selected),focused=document.activeElement===offer.button,count=plan.ids.length;
    if(selectedPiece?.track!=='bank'&&selectedPiece&&
       (plan.ids.includes(selected)||state[selectedPiece.track]!==answer.state[selectedPiece.track]))
      previous={id:selected,state,analysis:C.analyse(state)};
    shrinkDraft=null;
    if(applyResult(answer,'已将 '+count+' 条越界色条收回材料盒并应用新长度，其他位置不变。')){
      for(const k of keys)$(k).removeAttribute('aria-invalid');
      sync();formStatus('已应用；所有色条仍在，未删除。');
      if(focused)select.focus({preventScroll:true});
    }
  });
  $('revert').addEventListener('click',()=>{shrinkDraft=null;edit=false;sync();for(const k of keys)$(k).removeAttribute('aria-invalid');formStatus('已还原未应用的输入。');repaint();});
  $('add-form').addEventListener('submit',e=>{
    e.preventDefault();if(edit||state.pieces.length>=12)return;
    const r=C.add(state,$('size').value);
    if(applyResult(r,r.ok?'新条已放进材料盒。':''))choose(r.id,false);
  });
  // A pointer click belongs to the original short press on this visible
  // button. Keyboard/assistive activation uses the current rendered ticket.
  replaceButton.addEventListener('pointerdown',e=>{
    replacePress=null;
    if(!plainExchange(e)||!sameExchange(replaceTicket)||replaceButton.hidden||replaceButton.disabled||
      !['mouse','pen','touch'].includes(e.pointerType)||e.isPrimary!==true||e.button!==0||e.buttons!==1||
      !Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp))return;
    replacePress={ticket:replaceTicket,length:$('size').value,id:e.pointerId,type:e.pointerType,time:e.timeStamp,ended:false};
  });
  replaceButton.addEventListener('pointerup',e=>{
    const p=replacePress;
    if(!p||p.id!==e.pointerId)return;
    if(!plainExchange(e)||!sameExchange(p.ticket)||p.type!==e.pointerType||e.isPrimary!==true||e.button!==0||e.buttons!==0||
      !Number.isFinite(e.timeStamp)||e.timeStamp<p.time||$('size').value!==p.length){replacePress=null;return;}
    p.ended=true;
  });
  replaceButton.addEventListener('pointercancel',e=>{if(replacePress?.id===e.pointerId)replacePress=null;});
  window.addEventListener('pointerdown',e=>{if(replacePress&&(e.target!==replaceButton||e.pointerId!==replacePress.id))replacePress=null;},true);
  $('size').addEventListener('input',()=>{replacePress=null;});
  window.addEventListener('blur',()=>{replacePress=null;});
  window.addEventListener('pagehide',()=>{exchangeAway=true;replaceTicket=replacePress=null;});
  window.addEventListener('pageshow',()=>{exchangeAway=false;repaint();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)replaceTicket=replacePress=null;else repaint();});
  replaceButton.addEventListener('click',e=>{
    const p=replacePress;replacePress=null;
    const t=e.detail===0?replaceTicket:p?.ended&&p.length===$('size').value?p.ticket:null;
    if(!plainExchange(e)||replaceButton.hidden||replaceButton.disabled||!sameExchange(t))return;
    const old=what(t.id),r=C.replace(state,old.id,$('size').value);
    if(!r.ok){applyResult(r,'');return;}
    if(r.state===state){say('board-status','这块色条已经是这个长度，原位置不变。');return;}
    if(applyResult(r,'已原位换成 '+r.state.pieces.find(v=>v.id===r.id).length+' 格色条。'))choose(r.id,false);
  });
  $('remove').addEventListener('click',()=>{
    if(!selected||edit)return;
    const active=document.activeElement,needsFocus=active===$('remove')||(svg.contains(active)&&active?.getAttribute('data-piece')===selected);
    if(applyResult(C.remove(state,selected),'已移除这块色条。')){
      selected=null;
      // Give focus to the existing chooser before the active piece is removed
      // or the remove button becomes disabled; do not steal a newer focus.
      if(needsFocus&&document.activeElement===active)select.focus({preventScroll:true});
    }
  });
  $('reset').addEventListener('click',()=>{
    abortDrag();shrinkDraft=null;state=C.initial();checked=edit=false;ghost=selected=previous=null;sync();
    for(const k of keys)$(k).removeAttribute('aria-invalid');formStatus('');
    say('board-status','课堂默认已恢复：甲 8 格，乙 12 格。');repaint();showBoard();
  });
  for(const [id,track] of [['check','a'],['check-b','b']])$(id).addEventListener('click',()=>{
    if(edit||ghost||gesture||spatial?.owns())return;
    const both=checked?.state===state&&(checked.track!==track||!!checked.both);
    checked={track,state,both,announce:true};if(both)spatial?.compare();repaint();
  });
  $('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch(_){say('board-status','当前浏览器不允许投屏全屏。');}});
  $('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  $('front').addEventListener('click',()=>{
    if(!flatSurface()||!ownProjection()||document.hidden||$('front').hidden||!flatWide&&!flatCompression())return;
    changeFlatWidth(!flatWide);flatFraming();repaint();
  });
  document.addEventListener('fullscreenchange',()=>{guardGrab();$('exit-full').hidden=!document.fullscreenElement;flatFraming();repaint();});
  const resizeBoard=()=>{guardGrab();repaint();};
  if(typeof ResizeObserver==='function')new ResizeObserver(resizeBoard).observe(svg);
  else window.addEventListener('resize',resizeBoard);
  spatial=globalThis.FractionSpatial?.mount({T:globalThis.THREE,core:C,donor:globalThis.ScienceLiveFractionStage,
    canvas:$('spatial'),svg,area:$('board-area'),home:$('front'),toggle:$('view'),help:$('board-help'),picker:select,
    read:()=>({board:state,selected,ghost,editing:edit}),select:choose,
    commit:(id,track,start)=>selected===id&&place(track,start,what(id)),
    onKey:key=>boardKeys.has(key)&&keyboard(key),
    cycle:direction=>{if(edit||!state.pieces.length)return false;const at=state.pieces.findIndex(p=>p.id===selected),n=state.pieces.length;return choose(state.pieces[(at<0?(direction>0?0:n-1):(at+direction+n)%n)].id);},
    notify:message=>say('board-status',message),repaint,flatFraming});
  sync();render();
})();
