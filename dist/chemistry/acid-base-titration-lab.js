(() => {
  'use strict';
  const C=globalThis.TitrationCore, Clock=globalThis.ReactionRateClock, S=globalThis.TitrationStage, E=globalThis.TitrationEvidence;
  const Orbit=globalThis.ReactionRateOrbit, g=id=>document.getElementById('at-'+id);
  const canvas=g('canvas'),viewport=g('viewport'),lab=g('lab');
  const fields={ 'acid-volume':'acidVolume','acid-conc':'acidConcentration','base-conc':'baseConcentration' };
  const views=['orbit','front','meniscus','top'],turns=['pitch','yaw','view-reset'].map(g);
  const home=Object.freeze({azimuth:345,elevation:22,zoom:1,allowCrop:false});
  const pFormat=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,minimumFractionDigits:2,useGrouping:false});
  const nFormat=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:5,useGrouping:false});
  const fmt=x=>x>0&&x<.00001?'<0.00001':nFormat.format(x);
  const reaction={'acid-excess':'酸过量',equivalence:'恰好等量','base-excess':'碱过量'};
  const colors={off:'未加指示剂',colorless:'无色',transition:'浅粉过渡',pink:'粉色'};
  let q=C?.solve(),params=q&&toConfig(q),series=q?.ok?C.series(params):null;
  let stage=null,stageRenderer=null,parked=null,lostGL=null,contextEpoch=0,restoreEpoch=null,restoreAttempt=0,
    camera={...home},view='orbit',frame=0,fullFrom=null;
  let pendingSample=null,panelPending=false,presented=null,paramNoticePending=false,unseenFrom=null,frameReceipt=null;
  let editingVolume=false, valveLease=null, valveRevision=0, eqPageAway=false;
  const valvePointers=new Set(),transportSamples=new WeakSet();
  let returnView='orbit',pairCamera={...home},lastPairSample=null,lastPairDye=null;
  function pairDye(sample){if(lastPairSample!==sample){lastPairSample=sample;lastPairDye=C.parallelDye(sample);}return lastPairDye;}
  const canOrbit=()=>view==='orbit'||view==='pair';
  function pairCaption(sample){
    const active=view==='pair';g('pair-captions').hidden=!active;
    if(active){
      const dye=pairDye(sample);
      const word=dye.phase==='transition'?(dye.level===0?'变色起点':'变色过渡'):colors[dye.phase];
      const node=g('pair-color');if(node.textContent!==word)node.textContent=word;
    }
    const title=active?'原样指示剂':'指示剂';
    if(cards[2].nameEl.textContent!==title)cards[2].nameEl.textContent=title;
  }
  let shownDose=null,shownDoseExact=null;
  const exact=g('volume-exact');
  const numericDose=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:3,maximumFractionDigits:5,useGrouping:false});
  function doseValue(n){
    if(n>0&&n<.00001)return '<0.00001';
    return numericDose.format(n);
  }
  function levels(sample=q){
    const atEnd=sample.addedVolumeExact==='60', left=60-sample.addedVolume;
    return [atEnd?'0.000':left<=0?'<0.00001':doseValue(left),doseValue(sample.totalVolume)];
  }
  function syncExact(){
    if(editingVolume)return;
    const v=q.addedVolumeExact;
    // A field which can be submitted must retain the exact value. Never
    // feed rounded readout text back into the chemistry engine.
    const fixed=/^\d+(?:\.\d{1,3})?$/u.test(v);
    // Program-generated samples and arithmetic on those samples keep a
    // compact editor, even if the exact solver object is recreated by seek.
    // Explicit typed decimals/fractions retain their authored precision.
    const sampled=transportSamples.has(q), amount=q.addedVolume;
    let display=sampled
      ?amount>0&&amount<.00001?amount.toExponential(4):numericDose.format(amount)
      :fixed?Number(v).toFixed(3):v;
    // A rounded transport sample just below capacity is still unfinished.
    // Keep the compact value below the endpoint; title and submit retain v.
    if(sampled&&display==='60.000'&&v!=='60')display='59.99999';
    shownDose=display;
    shownDoseExact=v;exact.value=shownDose;exact.title=v+' mL';
  }
  function fallbackDiagram(note,sample=q){
    if(!sample?.ok||!S?.flaskHeightAt){g('fallback').textContent=note;return;}
    const [left,total]=levels(sample), empty=sample.addedVolumeExact==='60',
      h=S.flaskHeightAt(sample.totalVolume), radius=S.flaskRadiusAt(h),
      color=S.flaskSchematicTint?.(sample.indicator)??'#cbe8e7',
      bottom=154, y=bottom-16*(h-S.flaskBottom), r=radius*16, ty=18+sample.addedVolume*1.88;
    if(view==='pair'){
      // Even without WebGL, the two profiles use the identical real height
      // and radius already derived above. They are a diagram, not two records.
      const dye=pairDye(sample),tints=[S.flaskSchematicTint(null),S.flaskSchematicTint(dye)];
      g('fallback').innerHTML='<svg viewBox="0 0 320 176" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="两份同量的平行样液位示意">'+
        tints.map((t,i)=>'<g transform="translate('+(i?238:80)+' 0)"><path d="M-21 30V53.7L-60.16 154H60.16L21 53.7V30" fill="none" stroke="#375c68" stroke-width="2"/>'+
          '<path data-parallel-flask="'+i+'" d="M-60.16 154L'+(-r)+' '+y+'H'+r+'L60.16 154Z" fill="'+t+'"/></g>').join('')+'</svg>';
      const status=document.createElement('span');status.textContent=note;g('fallback').append(status);
      pairCaption(sample);return;
    }
    // Same cross sections as the WebGL scene, with a separate magnification
    // for each instrument. It remains a schematic, not a second model.
    g('fallback').innerHTML='<svg viewBox="0 0 320 194" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="正面液位示意">'+
      '<g stroke="#375c68" stroke-width="2" fill="none">'+
      '<path d="M40 130.8H59V131.2L49.88 139.1V149.9H49.12V139.1L40 131.2Z" fill="#93d2d8" stroke="none"/>'+
      '<path d="M38 11V132L48 139V151H51V139L61 132V11"/>'+
      (empty?'':'<rect x="40" y="'+ty+'" width="19" height="'+(131-ty)+'" fill="#93d2d8" stroke="none"/>')+
      '<path d="M70 18H90M70 55.6H90M70 93.2H90M70 130.8H90"/>'+
      '<path d="M196 30V53.7L156.84 154H277.16L238 53.7V30"/>'+
      '<path d="M156.84 154L'+(217-r)+' '+y+'H'+(217+r)+'L277.16 154Z" fill="'+color+'" data-titration-fallback-liquid="true" stroke="none"/></g>'+
      '<g fill="#163d45" font-size="13"><text x="94" y="23">0</text><text x="94" y="60">20</text><text x="94" y="98">40</text><text x="94" y="135">60</text>'+
      '<text x="65" y="181" text-anchor="middle">管余 '+left.replace('<','＜')+' mL</text>'+
      '<text x="217" y="181" text-anchor="middle">瓶内 '+total+' mL</text></g></svg>';
    const status=document.createElement('span');status.textContent=note;g('fallback').append(status);
  }
  let playbackSpeed=4, retainingPausedSample=false;
  let dirty=false,running=false,dropEpoch=0,dropOrigin=null,prediction=null,checked=false;
  const journal=E?.create?.(), coloredSamples=new Set();
  function toConfig(m){
    const {addedVolume,indicator,...fixed}=m.paramsExact;
    return {...fixed,indicator:m.params.indicator};
  }
  function noStage(note='3D 不可用，已切到正面示意。'){
    frameReceipt=null;forgetValve();
    const controls=[...views.map(g),...turns,g('drops')],focused=document.activeElement;
    stage?.destroy?.();stage=null;canvas.hidden=true;g('lenses').hidden=true;g('fallback').hidden=false;
    fallbackDiagram(note,presented||q);
    if(focused===canvas||controls.includes(focused))g('fallback').focus({preventScroll:true});
    controls.forEach(b=>{b.disabled=true;});views.map(g).forEach(b=>{b.hidden=true;});g('angle').textContent='';
  }
  if(!q?.ok||!Clock){noStage('未能载入滴定模型。请重新加载页面。');for(const el of lab.querySelectorAll('input,select,button'))el.disabled=true;return;}
  try{
    // The standalone stage already accepts a local Three namespace. Capture
    // its renderer without replacing Three globally or changing hall geometry.
    const T=globalThis.THREE,Base=T?.WebGLRenderer;
    const local=typeof Base==='function'?Object.create(T,{WebGLRenderer:{value:class extends Base{
      constructor(...args){super(...args);stageRenderer=this;}
    }}}):T;
    stage=S?.create?.(canvas,{T:local})||null;
  }catch(err){console.warn('Titration stage initialization failed.',err);}
  if(!stage)noStage();
  const cards=['pH','酸碱关系','指示剂','初始与加入量'].map((name,i)=>{
    const card=document.createElement('article'),nameEl=document.createElement('strong'),value=document.createElement('span'),detail=document.createElement('small');
    nameEl.textContent=name;value.className='local-time';card.append(nameEl,value);
    if(i===3){card.append(detail);g('balance').append(card);}
    else{g('overview').append(card);g('balance').append(detail);}
    return {card,nameEl,value,detail};
  });

  function paintStage(now){
    if(!stage||document.hidden)return false;
    const owner=stage,epoch=contextEpoch;
    try{
      if(parkLostStage(owner))return false;
      const drops=running&&g('drops').checked&&q.addedVolume>0&&q.addedVolume<60;
      // Use the first presented drop of this run, not the page uptime.
      // Starting mid-cycle would paint a contact before any visible fall.
      if(!drops)dropOrigin=null;
      else if(dropOrigin===null||now<dropOrigin)dropOrigin=now;
      const elapsedMs=drops?(now-dropOrigin)*playbackSpeed/4:undefined;
      const comparing=view==='pair';
      const accepted=owner.render({solution:q,camera:comparing?pairCamera:camera,view,parallelDye:comparing?pairDye(q):undefined,valveOpen:running,showDrops:drops,elapsedMs,dropEpoch,instrumentOnly:true,
        liveLenses:view==='orbit'||view==='front'});
      if(stage!==owner||contextEpoch!==epoch)return false;
      if(parkLostStage(owner))return false;
      if(accepted===false){noStage();return false;}
      const split=owner.lensesActive?.()===true,lenses=g('lenses'),presentation=split?'split':'rail';
      // Both views use the same two accepted readings. The lenses retain
      // their original captions; a single view seats them below the canvas.
      if(lenses.dataset.presentation!==presentation){
        lenses.dataset.presentation=presentation;
        lenses.setAttribute('aria-label',split?'虚拟液位放大':'液位读数');
        g('receiver-title').textContent=split?'液体剖面':'瓶内';
      }
      lenses.hidden=comparing;pairCaption(q);
      if(comparing){
        canvas.setAttribute('aria-label','同量平行样：左边不加指示剂，右边加酚酞。拖动或用方向键同步旋转。');
        const deg=n=>Math.round((n+360)%360)%360;
        g('angle').textContent='机位 · 横 '+deg(pairCamera.azimuth)+'° · 竖 '+deg(pairCamera.elevation)+'°';return accepted===true;
      }
      const description=view==='orbit'?'拖动或用方向键旋转全台。':
        view==='meniscus'?'滴定管平视刻度，读数向下增大。':view==='front'?'正面全台。':'滴定装置俯视图。';
      const keyHint=view==='meniscus'?'':'点黄铜旋塞开、停；也可用开始或暂停按钮。';
      canvas.setAttribute('aria-label',description+keyHint+(split?'右侧为滴定管液面放大与锥形瓶液体剖面。':''));
      const deg=n=>Math.round((n+360)%360)%360;
      g('angle').textContent=view==='orbit'?'机位 · 横 '+deg(camera.azimuth)+'° · 竖 '+deg(camera.elevation)+'°':'';
      return accepted===true;
    }catch(err){
      if(stage===owner&&contextEpoch===epoch&&!parkLostStage(owner)){
        console.warn('Titration stage render failed.',err);noStage();
      }
      return false;
    }
  }
  function ownedGL(){
    try{
      const r=stageRenderer,gl=r?.getContext?.();
      return r?.domElement===canvas&&gl?.canvas===canvas?gl:null;
    }catch(_){return null;}
  }
  function parkLostStage(owner){
    if(stage!==owner)return false;
    const gl=ownedGL();
    let lost=false;
    try{lost=gl?.isContextLost?.()===true;}catch(_){}
    if(!lost)return false;
    // GPU loss can precede its DOM event, or interrupt a three-pane draw.
    // A teacher's explicit input is still valid in the 2D diagram; an
    // automatic dose never seen in all panes is not an observation.
    parked=owner;lostGL=gl;stage=null;
    freezeLostDose();orbit?.cancel();noStage();
    return true;
  }
  function drawStamp(expectedGL){
    try{
      const r=stageRenderer,gl=ownedGL(),draw=r?.info?.render;
      if(!gl||(expectedGL&&gl!==expectedGL)||gl.isContextLost?.()!==false||
         r.getRenderTarget?.()!==null||r.info?.autoReset!==true||!Number.isSafeInteger(draw?.frame))return null;
      return {gl,draw,frame:draw.frame};
    }catch(_){return null;}
  }
  function restoreStamp(){return lostGL?drawStamp(lostGL):null;}
  const observationKeys=['left','top','width','height'];
  function observationRect(){
    const box=canvas.getBoundingClientRect();
    return canvas.clientWidth>0&&canvas.clientHeight>0&&box.width>0&&box.height>0&&observationKeys.every(k=>Number.isFinite(box[k]))
      ?Object.fromEntries(observationKeys.map(k=>[k,box[k]])):null;
  }
  function sameRect(a,b){return !!a&&!!b&&observationKeys.every(k=>Math.abs(a[k]-b[k])<.51);}
  function selectedCamera(){return view==='pair'?pairCamera:camera;}
  function observedFrame(){
    const p=frameReceipt,s=drawStamp(p?.gl);
    if(p&&p.owner===stage&&p.epoch===contextEpoch&&p.sample===presented&&p.view===view&&p.camera===selectedCamera()&&
       !document.hidden&&!canvas.hidden&&s?.gl===p.gl&&s.draw===p.draw&&s.frame===p.frame&&sameRect(p.box,observationRect())&&
       s.gl.drawingBufferWidth===p.width&&s.gl.drawingBufferHeight===p.height)return true;
    frameReceipt=null;return false;
  }
  function proveRestoredDraw(now,owner,before,epoch,stamp=restoreStamp){
    frameReceipt=null;
    const r=stageRenderer,key='renderBufferDirect',direct=r?.[key],sample=q,selected=view,selectedCam=selectedCamera(),box=observationRect();
    if(!box)return false;
    if(typeof direct!=='function')return false;
    const previous=Object.getOwnPropertyDescriptor(r,key);
    if(previous&&(!previous.configurable||!('value' in previous)))return false;
    const views=new Map();
    let contested=false,installed=false,returned=false,painted=false;
    const same=s=>r===stageRenderer&&s?.gl===before.gl&&s.draw===before.draw;
    function observe(eye,scene,geometry,material,node){
      let pin=null;
      if(this===r){
        const s=stamp(),name=eye?.name;
        if(same(s)&&s.frame>before.frame&&s.frame<=before.frame+3&&scene?.isScene&&eye?.isOrthographicCamera&&
           node?.isMesh&&node.geometry===geometry&&scene.userData?.doseMl===sample.addedVolume&&
           scene.userData?.receiverMl===sample.totalVolume){
          const old=views.get(s.frame);
          if(old)contested||=old.scene!==scene||old.eye!==eye||old.name!==name;
          else{
            let parent=node;while(parent&&parent!==scene)parent=parent.parent;
            if(parent===scene&&Number.isFinite(s.draw.calls)&&Number.isFinite(s.draw.triangles))
              pin={frame:s.frame,calls:s.draw.calls,triangles:s.draw.triangles,name};
          }
        }
      }
      const value=direct.apply(this,arguments);
      if(pin){
        const s=stamp();
        if(same(s)&&s.frame===pin.frame&&eye.name===pin.name&&s.draw.calls>pin.calls&&s.draw.triangles>pin.triangles)
          views.set(pin.frame,{scene,eye,name:pin.name});
      }
      return value;
    }
    try{
      Object.defineProperty(r,key,previous?{...previous,value:observe}:{value:observe,writable:true,configurable:true});
      installed=true;
      painted=paintStage(now);
    }catch(_){}
    finally{
      if(installed&&Object.getOwnPropertyDescriptor(r,key)?.value===observe){
        try{
          if(previous)Object.defineProperty(r,key,previous);
          else delete r[key];
          returned=r[key]===direct;
        }catch(_){}
      }
    }
    if(!painted||!returned||contested||stage!==owner||epoch!==contextEpoch||q!==sample||view!==selected||selectedCamera()!==selectedCam||document.hidden||!sameRect(box,observationRect()))return false;
    const after=stamp(),order=selected==='pair'?['parallel-blank','parallel-indicator']:owner.lensesActive?.()===true?['meniscus-detail','receiver-detail','']:[''];
    const first=views.get(before.frame+1);
    // The frame counter and last window's totals cannot speak for the two
    // magnifiers. Each original viewport must submit its own instrument mesh.
    const complete=same(after)&&after.frame===before.frame+order.length&&views.size===order.length&&
      after.gl.drawingBufferWidth>0&&after.gl.drawingBufferHeight>0&&order.every((name,i)=>{
        const got=views.get(before.frame+i+1);return !!got&&got.name===name&&got.scene===first?.scene;
      });
    if(complete)frameReceipt={owner,epoch,sample,view:selected,camera:selectedCam,...after,box,
      width:after.gl.drawingBufferWidth,height:after.gl.drawingBufferHeight};
    return complete;
  }
  function paintOrdinary(now){
    if(!stage||document.hidden)return false;
    const owner=stage,epoch=contextEpoch,before=drawStamp();
    if(before&&proveRestoredDraw(now,owner,before,epoch,()=>drawStamp(before.gl)))return true;
    // A clear or a partial submission is not an instrument observation. Use
    // the existing visible schematic until a complete draw proves otherwise.
    // Preserve a deliberate seek, but retire any unseen transport advance.
    frameReceipt=null;
    if(stage===owner&&contextEpoch===epoch&&!parkLostStage(owner)){
      const gl=ownedGL();
      if(gl){parked=owner;lostGL=gl;stage=null;}
      freezeLostDose();orbit?.cancel();noStage();
      if(gl?.isContextLost?.()===false){restoreEpoch=epoch;restoreAttempt=0;stageSoon();}
    }else if(contextEpoch===epoch&&!stage&&unseenFrom)freezeLostDose();
    return false;
  }
  function paintRestoration(now){
    const owner=parked,epoch=contextEpoch,before=restoreStamp();
    restoreEpoch=null;
    if(!owner||!before)return;
    orbit?.cancel();stage=owner;parked=null;
    // Give the original renderer its normal CSS size, but keep the old 2D
    // picture and disabled controls in force until this same turn draws.
    const visibility=canvas.style.visibility;
    canvas.style.visibility='hidden';canvas.hidden=false;
    let credited=false;
    try{
      // The buffer can retain its old pixel size while an ancestor has no
      // layout. Don't enlarge it from stale pixels or move keyboard focus to
      // an invisible canvas. A later resize/visibility wake retries once
      // there is an actual display area; there is no polling loop.
      const rect=canvas.getBoundingClientRect();
      if(!(rect.width>0&&rect.height>0&&canvas.clientWidth>0&&canvas.clientHeight>0)){
        parked=owner;stage=null;canvas.hidden=true;restoreEpoch=epoch;
        return;
      }
      credited=proveRestoredDraw(now,owner,before,epoch);
    }
    finally{canvas.style.visibility=visibility??'';}
    if(!credited){
      if(stage===owner&&epoch===contextEpoch){
        parked=owner;stage=null;noStage();
        // A missed first draw gets at most one more opportunity; never
        // announce 3D merely because a no-op returned without throwing.
        if(restoreAttempt++===0){restoreEpoch=epoch;stageSoon();}
      }
      return;
    }
    const fallback=g('fallback'),focused=document.activeElement===fallback;
    lostGL=null;fallback.hidden=true;
    for(const b of views.map(g)){b.hidden=false;b.disabled=false;}g('drops').disabled=false;
    turns.forEach(n=>{n.disabled=!canOrbit();});
    if(focused)canvas.focus({preventScroll:true});
  }
  function stageSoon(){
    if(frame)return;
    frame=requestAnimationFrame(now=>{
      frame=0;
      if(document.hidden&&stage)return;
      // A clock callback may run after this frame has been painted. Keep its
      // solution queued until its glass, DOM quantities and graph can all
      // present together, without a second complete draw in this frame.
      unseenFrom=pendingSample?presented:null;
      if(pendingSample){q=pendingSample;pendingSample=null;locks();panelPending=true;}
      try{
        if(!document.hidden&&restoreEpoch===contextEpoch&&parked)paintRestoration(now);
        else paintOrdinary(now);
        // Do not expose a new card, handout record or success notice until
        // the matching scene has drawn, or the real 2D fallback owns it.
        if(panelPending){panelPending=false;paintPanel();}
        syncEqSeek();
      }finally{unseenFrom=null;}
    });
  }
  function configKey(sample=q){
    return [sample.paramsExact.acidVolume,sample.paramsExact.acidConcentration,sample.paramsExact.baseConcentration,sample.params.indicator].join('|');
  }
  function currentColored(sample=q){return sample.status==='base-excess'&&sample.indicator.enabled&&sample.indicator.level>0;}
  function hasColorEvidence(sample=presented||q){return currentColored(sample)||coloredSamples.has(configKey(sample));}
  let reviewedSet=null,replay=null;
  function syncNotebook(){
    // The notebook is opt-in after checking the prediction. Neither the
    // theoretical transition nor an unsaved/other-condition sample is used.
    const host=g('review-bracket'),a=g('review-clear'),b=g('review-pink');
    const sample=presented;
    if(!checked||dirty||!sample||sample.params.indicator!==true||configKey(sample)!==configKey(q)){
      replay=null;reviewedSet=null;
    }else{
      const key=configKey(sample),rows=journal?.getRecords?.()||[],last=rows.at(-1);
      if(!reviewedSet||reviewedSet.key!==key||reviewedSet.last!==last||reviewedSet.size!==rows.length){
        reviewedSet={key,last,size:rows.length};replay=E?.observedColorBracket?.(sample,rows)||null;
      }
    }
    host.hidden=!replay;a.disabled=b.disabled=!replay;
    if(!replay){for(const btn of [a,b])btn.removeAttribute('aria-current');return;}
    const labels=['未显粉 · '+replay.low,'已显粉 · '+replay.high];
    [a,b].forEach((button,i)=>{
      if(button.textContent!==labels[i])button.textContent=labels[i];
      const dose=replay[i===0?'clear':'pink'].v.exact.text, matching=sample.addedVolumeExact===dose;
      const title='原手记虚拟加入量：'+dose+' mL';
      if(button.title!==title)button.title=title;
      if(matching&&button.getAttribute('aria-current')!=='true')button.setAttribute('aria-current','true');
      else if(!matching&&button.getAttribute('aria-current')!==null)button.removeAttribute('aria-current');
    });
  }
  for(const k of ['clear','pink'])g('review-'+k).addEventListener('click',()=>{
    // A queued sample, an unfinished formula or a hidden page cannot turn a
    // late press into a new observation. A deliberate recall uses the original
    // virtual seek path (and pauses transport); never appends a hand record.
    if(document.hidden||dirty||!checked||!presented||panelPending||configKey(presented)!==configKey(q))return;
    syncNotebook();const s=replay?.[k];if(!s)return;
    seek(s.v.exact.text);
  });
  function updateFeedback(){
    if(!checked)return;
    const line=hasColorEvidence()?'已核对：显粉时已碱过量。一条粉色读数不是变色起点。':'还没在同一配方下观察到显粉，先记录一次再核对。';
    if(g('evidence-status').textContent!==line)g('evidence-status').textContent=line;
  }
  function canZoom(sample=presented||q){return (g('theory').checked||(checked&&hasColorEvidence(sample)))&&sample.equivalence.inWindow;}
  function syncReviewControls(){
    const sample=presented||q,same=!!presented&&!paramNoticePending&&configKey(sample)===configKey(q);
    g('check').disabled=dirty||!same||!prediction||!sample.indicator.enabled||!sample.equivalence.inWindow;
    const zoomable=canZoom(sample);
    if(!zoomable)g('zoom').checked=false;
    g('zoom').disabled=dirty||!same||!zoomable;
  }
  function eqSeekControl(){return g('evidence').querySelector('button[data-titration-eq-seek]');}
  function canEqSeek(){
    return !eqPageAway&&!document.hidden&&g('history').open&&g('theory').checked&&
      !dirty&&!running&&!editingVolume&&!paramNoticePending&&!panelPending&&!valveLease&&!valvePointers.size&&
      q===presented&&q.equivalence.inWindow&&q.status!=='equivalence'&&
      (stage?observedFrame():!g('fallback').hidden&&!!g('fallback').querySelector('svg'));
  }
  function syncEqSeek(){
    const b=eqSeekControl();if(b)b.disabled=!canEqSeek();
  }
  g('evidence').addEventListener('click',event=>{
    const button=event.target?.closest?.('button[data-titration-eq-seek]');
    if(!button||button!==eqSeekControl()||button.hidden||button.disabled||event.defaultPrevented||
       event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||event.button!==undefined&&event.button!==0||!canEqSeek())return;
    const target=q.equivalence.exact;
    if(button.getAttribute('data-titration-eq-seek')!==target)return;
    const next=C.solve({...params,addedVolume:target});
    if(!next.ok||next.status!=='equivalence'||next.pH!==7||next.addedVolumeExact!==target)return;
    if(seek(target))syncEqSeek();
  });
  g('history').addEventListener('toggle',syncEqSeek);
  window.addEventListener('pagehide',()=>{eqPageAway=true;syncEqSeek();});
  window.addEventListener('pageshow',()=>{eqPageAway=false;syncEqSeek();});
  document.addEventListener('visibilitychange',syncEqSeek);
  function evidence(){
    // A manual control can run before the scheduled paint. Do not put the
    // new graph below the previous meter card or glass in that interval.
    if(panelPending)return;
    E?.render?.(g('evidence'),{solution:q,series,prediction,checked,showTheory:g('theory').checked,
      records:journal?.getRecords?.()||[],zoom:canZoom()&&g('zoom').checked,eqSeek:true});
    syncEqSeek();
  }
  function liveLabel(){
    const s=pFormat.format(q.pH);
    if(s===pFormat.format(7)&&q.status!=='equivalence')return (q.status==='acid-excess'?'略低于 ':'略高于 ')+s;
    return s;
  }
  function syncRunLabel(){
    const button=g('run');
    const label=running?'暂停加入':q.addedVolumeExact==='60'?'重开一轮':'开始加入';
    if(button.textContent!==label)button.textContent=label;
  }
  function paintPanel(){
    syncRunLabel();pairCaption(q);
    const av=doseValue(q.addedVolume), text=av==='60.000'&&q.addedVolumeExact!=='60'?'接近 60 mL':av+' mL';
    const [left,total]=levels();
    g('remaining').textContent=left+' mL';g('total').textContent=total+' mL';
    syncExact();
    if(!dirty&&q.addedVolume>0&&g('param-status').textContent)g('param-status').textContent='';
    if(!stage)fallbackDiagram('3D 不可用，已切到正面示意。');
    const bar=g('volume'),out=g('now');
    out.value=text;out.textContent=text;out.dataset.exactVolume=q.addedVolumeExact;
    bar.value=String(q.addedVolume);bar.setAttribute('aria-valuetext',text);
    const [p,state,color,amount]=cards;
    p.card.dataset.reaction=q.status;p.value.textContent=liveLabel();p.detail.textContent='25 °C · 理想模型';
    state.card.dataset.reaction=q.status;state.value.textContent=reaction[q.status];
    const d=Math.abs(q.acidMmol-q.baseMmol);
    state.detail.textContent=q.status==='equivalence'?'酸、碱物质的量相同。':
      (d===0?'<0.00001':fmt(d))+' mmol 过量';
    // The exact start of the model's transition has zero dye intensity.
    // Agree with the clear receiver, same-dose comparison and hand record;
    // a transition phase alone does not mean pink has appeared.
    const atColorStart=q.indicator.enabled&&q.indicator.phase==='transition'&&q.indicator.level===0;
    color.card.dataset.phase=q.indicator.phase;color.card.dataset.colorActive=String(q.indicator.enabled&&q.indicator.level>0);
    color.value.textContent=atColorStart?'变色起点':colors[q.indicator.phase];
    color.detail.textContent=atColorStart?'模型色变起始，尚无粉色。':q.indicator.enabled?'酚酞 8.2–10.0 的模型变色区间':'仍可用 pH 与物质的量读数';
    amount.value.textContent='酸 '+fmt(q.acidMmol)+' mmol';amount.detail.textContent='已加碱 '+fmt(q.baseMmol)+' mmol';
    const committedParameters=paramNoticePending;paramNoticePending=false;
    presented=q;syncReviewControls();updateFeedback();evidence();syncNotebook();
    if(committedParameters){
      if(!dirty)g('param-status').textContent=q.addedVolumeExact==='0'?'已应用，从 0 mL 开始。':'';
    }
  }
  function draw(){
    // An exact seek/configuration supersedes any queued transport sample.
    pendingSample=null;
    if(stage){panelPending=true;stageSoon();}
    else{panelPending=false;paintPanel();}
  }
  function resetDropCue(){dropEpoch++;dropOrigin=null;}
  const clock=Clock.create({
    onTime(t){
      if(retainingPausedSample)return;
      const next=C.solve({...params,addedVolume:String(t*.5)});
      if(!next.ok)return;
      transportSamples.add(next);
      if(stage){pendingSample=next;stageSoon();}
      else{q=next;locks();draw();}
    },
    onStatus(s){
      if(running!==s.running){forgetValve();resetDropCue();}
      running=s.running;syncRunLabel();syncEqSeek();stageSoon();
    }
  });
  g('fine-controls').addEventListener('toggle',()=>{
    const fold=g('fine-controls'),summary=fold.querySelector('summary');
    if(!fold.open&&fold.contains(document.activeElement)&&document.activeElement!==summary)summary?.focus({preventScroll:true});
  });
  g('observation-speed').addEventListener('change',e=>{
    if(!g('fine-controls').open){e.currentTarget.value=String(playbackSpeed);return;}
    const speed=Number(e.currentTarget.value);
    if((speed!==1&&speed!==4)||speed===playbackSpeed)return;
    // Rebase the visual clock at the same wall instant, preserving its phase.
    const now=performance.now();
    if(dropOrigin!==null)dropOrigin=now-Math.max(0,now-dropOrigin)*playbackSpeed/speed;
    playbackSpeed=speed;
    // A paused user may have entered an exact volume the transport's binary
    // time cannot represent; a preference change must not republish it.
    retainingPausedSample=!running;
    try{clock.setSpeed(speed);}finally{retainingPausedSample=false;}
    stageSoon();
  });
  function locks(){
    for(const id of ['run','step1','step01','step001','step-micro','back-micro','zero','seek','volume','volume-exact','observation-speed'])g(id).disabled=dirty;
    g('store').disabled=dirty||!journal;
    syncReviewControls();
    g('clear').disabled=!journal?.getRecords?.().length;syncNotebook();syncEqSeek();
  }
  function err(el,text,mark){
    el.hidden=!text;el.textContent=text||'';
    if(mark)mark.setAttribute('aria-invalid','true');
  }
  function clearIssue(){
    err(g('error'),'');
    for(const id of Object.keys(fields))g(id).removeAttribute('aria-invalid');
  }
  function clearSeek(){err(g('seek-error'),'');g('volume-exact').removeAttribute('aria-invalid');}
  function doneForm(){
    for(const k of Object.keys(fields))g(k).value=q.paramsExact[fields[k]];
    g('indicator').value=q.params.indicator?'phenolphthalein':'none';
  }
  function config(opt){
    forgetValve();clock.pause();
    const next=C.solve({...opt,addedVolume:'0'});
    if(!next.ok){const id=Object.keys(fields).find(k=>fields[k]===next.field);
      const el=id?g(id):null;err(g('error'),next.message,el);el?.focus();return false;}
    params=toConfig(next);series=C.series(params);
    editingVolume=false;clock.seek(0);q=next;dirty=false;checked=false;paramNoticePending=true;
    clearIssue();clearSeek();doneForm();locks();
    // A new formula may wait for the actual frame. Until then the glass,
    // pH / color cards and graph still show the previously presented formula.
    g('evidence-status').textContent='';g('param-status').textContent=stage?'正在切换；仍显示上一轮读数。':'';
    draw();
    return true;
  }
  function seek(raw,transportDerived=false){
    forgetValve();const next=C.solve({...params,addedVolume:raw});
    if(!next.ok){err(g('seek-error'),next.message,g('volume-exact'));return false;}
    if(transportDerived)transportSamples.add(next);
    clearSeek();editingVolume=false;clock.pause();clock.seek(next.addedVolume/.5);q=next;locks();draw();return true;
  }
  for(const id of [...Object.keys(fields),'indicator'])g(id).addEventListener(id==='indicator'?'change':'input',()=>{
    forgetValve();clock.pause();dirty=true;clearIssue();g('param-status').textContent='条件还没应用；保留上一轮。';locks();
  });
  g('form').addEventListener('submit',e=>{
    e.preventDefault();const p=Object.fromEntries(Object.entries(fields).map(([id,k])=>[k,g(id).value]));
    config({...p,indicator:g('indicator').value==='phenolphthalein'});
  });
  g('home').addEventListener('click',()=>config(C.defaults));
  g('volume').addEventListener('input',e=>seek(e.target.value));
  exact.addEventListener('focus',()=>{clock.pause();exact.select?.();});
  exact.addEventListener('input',()=>{editingVolume=true;clock.pause();clearSeek();syncEqSeek();});
  exact.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();editingVolume=false;clearSeek();syncExact();exact.select?.();syncEqSeek();}
  });
  g('seek-form').addEventListener('submit',e=>{
    e.preventDefault();if(dirty)return;
    const unchanged=!editingVolume&&exact.value===shownDose;
    seek(unchanged?shownDoseExact:exact.value,unchanged&&transportSamples.has(q));
  });
  g('zero').addEventListener('click',()=>seek('0'));
  const rational=s=>{
    const [n,d]=s.split('/');
    if(d!==undefined)return [BigInt(n),BigInt(d)];
    const frac=n.split('.')[1]||'';
    return [BigInt(n.replace('.','')),10n**BigInt(frac.length)];
  };
  for(const [btn,size] of [['step1','1'],['step01','.1'],['step001','.01'],['step-micro','.001'],['back-micro','-.001']])g(btn).addEventListener('click',()=>{
    if(!g('fine-controls').open)return;
    const [a,b]=rational(q.addedVolumeExact),[c,d]=rational(size);
    const up=a*d+c*b,down=b*d;
    let m=up,n=down;
    while(n){const t=m%n;m=n;n=t;}
    const gcd=m<0n?-m:m;
    seek(up<=0n?'0':up>=60n*down?'60':String(up/gcd)+'/'+String(down/gcd),transportSamples.has(q));
  });
  g('run').addEventListener('click',()=>{
    if(running){clock.pause();return;}
    // Do not use an unpainted final sample to interpret the still-visible
    // “start” action as “restart”, or expose that sample in the editor early.
    if(q.addedVolumeExact==='60'&&presented?.addedVolumeExact!=='60')return;
    editingVolume=false;clearSeek();syncExact();
    if(clock.getState().time===120){
      if(q.addedVolumeExact!=='60'){seek('60');return;}
      seek('0');
    }
    clock.start();
  });
  function freezeLostDose(){
    forgetValve();valvePointers.clear();
    const previous=unseenFrom;unseenFrom=null;
    if(previous){q=previous;locks();}
    suspendUnseenDose(!!previous);
  }
  function suspendUnseenDose(force=false){
    if(!force&&!running&&pendingSample===null)return;
    // Involuntary interruption cannot credit unseen wall time or a queued
    // clock sample. A deliberate seek already replaces q and clears its queue.
    clock.suspend();pendingSample=null;
    retainingPausedSample=true;
    try{clock.seek(q.addedVolume/.5);}finally{retainingPausedSample=false;}
  }
  function interrupt(){forgetValve();valvePointers.clear();suspendUnseenDose();orbit?.cancel();stageSoon();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();else stageSoon();});
  window.addEventListener('blur',interrupt);
  window.addEventListener('pagehide',interrupt);

  // A tap turns only the hard part the teacher can actually see. Drag and
  // pinch still belong to the existing camera. The button is the keyboard
  // equivalent and the only transport authority: no second dose or clock.
  function forgetValve(){
    valveRevision++;const p=valveLease;valveLease=null;
    if(canvas?.style)canvas.style.cursor='';
    if(p?.ownCapture){try{if(canvas.hasPointerCapture?.(p.id))canvas.releasePointerCapture(p.id);}catch(_){}}
  }
  function canTurnValve(){
    // A valve is not a refill button. At the end only the labelled restart
    // control can take the room back to 0 mL.
    return !!stage?.hitStopcock&&!document.hidden&&!canvas.hidden&&!dirty&&presented&&observedFrame()&&
      presented.addedVolumeExact!=='60'&&q.addedVolumeExact!=='60'&&
      (running||q===presented&&clock.getState().time<120);
  }
  function onKey(e){return canTurnValve()&&stage.hitStopcock(e.clientX,e.clientY,view,running,
    e.pointerType==='touch'?Math.min(10,Math.max(7,(Number(e.width)||16)*.5)):0);}
  const modified=e=>e.ctrlKey||e.altKey||e.metaKey||e.shiftKey;
  // Retire the whole tap if any real sample left the original slop.
  // A coalesced drag may return to the key before the dispatched endpoint.
  const valveMoved=(p,e)=>!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||Math.hypot(e.clientX-p.x,e.clientY-p.y)>=p.slop;
  const valveExcursion=(p,e)=>valveMoved(p,e)||(e.getCoalescedEvents?.()??[]).some(n=>valveMoved(p,n));
  canvas.addEventListener('pointerdown',e=>{
    if(!Number.isFinite(e.pointerId))return;
    const multi=valvePointers.size&&!valvePointers.has(e.pointerId);valvePointers.add(e.pointerId);
    if(multi||e.isPrimary===false||e.button!==0||modified(e)){forgetValve();return;}
    if(!onKey(e))return;
    const ownCapture=view!=='orbit';
    if(ownCapture){try{canvas.setPointerCapture(e.pointerId);if(canvas.hasPointerCapture?.(e.pointerId)===false)return;}catch(_){return;}}
    valveLease={id:e.pointerId,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?5:3,rev:valveRevision,
      owner:stage,cam:camera,view,open:running,ownCapture,box:canvas.getBoundingClientRect()};
    if(ownCapture){canvas.focus?.({preventScroll:true});e.preventDefault?.();}
  });
  canvas.addEventListener('pointermove',e=>{
    const p=valveLease;
    if(p&&p.id===e.pointerId){
      if(valveExcursion(p,e))forgetValve();
    }else if(!valvePointers.size&&e.pointerType==='mouse'&&!e.buttons)canvas.style.cursor=onKey(e)?'pointer':'';
  });
  canvas.addEventListener('pointerup',e=>{
    valvePointers.delete(e.pointerId);const p=valveLease;
    if(!p||p.id!==e.pointerId)return;
    const now=canvas.getBoundingClientRect(),sameFrame=['left','top','width','height'].every(k=>Math.abs(now[k]-p.box[k])<.51);
    const confirmed=sameFrame&&canvas.hasPointerCapture?.(e.pointerId)===true&&!modified(e)&&p.rev===valveRevision&&p.owner===stage&&p.cam===camera&&p.view===view&&p.open===running&&
      !valveExcursion(p,e)&&onKey(e);
    forgetValve();if(confirmed){e.preventDefault?.();g('run').click();}
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    valvePointers.delete(e.pointerId);if(valveLease?.id===e.pointerId)forgetValve();
  });
  canvas.addEventListener('pointerleave',()=>{if(!valveLease)canvas.style.cursor='';});
  for(const type of ['pointerup','pointercancel'])window.addEventListener?.(type,e=>{
    valvePointers.delete(e.pointerId);if(valveLease?.id===e.pointerId)forgetValve();
  });
  for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,syncEqSeek);
  for(const type of ['pointerup','pointercancel'])window.addEventListener?.(type,syncEqSeek);
  const orbit=stage&&Orbit?.mount(canvas,{getCamera:()=>view==='pair'?pairCamera:camera,onCamera(n){
    forgetValve();if(view==='pair')pairCamera=n;else camera=n;stageSoon();
  },enabled:()=>!!stage&&canOrbit()});
  g('pair').addEventListener('click',()=>{
    forgetValve();orbit?.cancel();
    if(view==='pair')view=returnView;
    else{
      // Freeze at the last observed transport frame. No extra simulated
      // dose, no change of reagent settings and no manual record.
      suspendUnseenDose();returnView=view;view='pair';pairCamera={...home,azimuth:0,elevation:12};
    }
    const active=view==='pair';g('pair').setAttribute('aria-pressed',String(active));
    views.forEach(k=>g(k).setAttribute('aria-pressed',String(k===view)));
    turns.forEach(n=>{n.disabled=!stage||!canOrbit();});
    g('store').textContent=active?'存原样读数':'存当前读数';
    g('pair').title=active?'回到原滴定台和原机位':'同一加量、同一 pH 的虚拟平行样';
    if(stage)stageSoon();
    else{pairCaption(q);fallbackDiagram('3D 不可用，已切到正面示意。');}
  });
  for(const id of views)g(id).addEventListener('click',()=>{
    forgetValve();orbit?.cancel();view=id;g('pair').setAttribute('aria-pressed','false');g('pair').title='同一加量、同一 pH 的虚拟平行样';
    g('store').textContent='存当前读数';views.forEach(k=>g(k).setAttribute('aria-pressed',String(k===view)));
    turns.forEach(n=>{n.disabled=!canOrbit();});stageSoon();
  });
  g('pitch').addEventListener('click',()=>orbit?.turn(0,30));g('yaw').addEventListener('click',()=>orbit?.turn(30,0));
  g('view-reset').addEventListener('click',()=>{forgetValve();orbit?.cancel();if(view==='pair')pairCamera={...home,azimuth:0,elevation:12};else camera={...home};stageSoon();});
  g('drops').addEventListener('change',()=>{resetDropCue();stageSoon();});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextEpoch++;restoreEpoch=null;
    freezeLostDose();
    orbit?.cancel();stageSoon();
    if(stage){parked=stage;lostGL=ownedGL();}
    stage=null;noStage();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!parked||restoreEpoch===contextEpoch)return;
    restoreEpoch=contextEpoch;restoreAttempt=0;stageSoon();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(stageSoon).observe(viewport);else window.addEventListener('resize',stageSoon);
  for(const input of document.querySelectorAll('[name=at-prediction]'))input.addEventListener('change',()=>{
    prediction=input.value;checked=false;locks();evidence();g('evidence-status').textContent='';
  });
  g('check').addEventListener('click',()=>{
    if(document.hidden||dirty||paramNoticePending||!presented||(stage&&!observedFrame())||configKey(presented)!==configKey(q)||!prediction||!presented.indicator.enabled||!presented.equivalence.inWindow)return;
    checked=true;locks();updateFeedback();evidence();
  });
  g('theory').addEventListener('change',()=>{locks();evidence();});
  g('zoom').addEventListener('change',evidence);
  g('store').addEventListener('click',()=>{
    if(document.hidden||dirty||!presented||(stage&&!observedFrame()))return;
    const r=journal?.record(presented);
    if(r?.ok&&currentColored(presented))coloredSamples.add(configKey(presented));
    g('evidence-status').textContent=r?.ok?'已存为手记第 '+journal.getRecords().length+' 条。':'没有新增记录，可能已存过或已满。';
    locks();evidence();
  });
  g('clear').addEventListener('click',()=>{journal?.clear?.();coloredSamples.clear();locks();evidence();g('evidence-status').textContent='已清空手记。';});
  g('full').addEventListener('click',async()=>{try{fullFrom=g('full');await lab.requestFullscreen();}
    catch(_){g('full-status').textContent='当前窗口不能全屏，仍可直接投屏使用。';}});
  g('exit').addEventListener('click',()=>{if(document.fullscreenElement===lab)document.exitFullscreen?.().catch(()=>{});});
  document.addEventListener('fullscreenchange',()=>{
    forgetValve();const active=document.fullscreenElement===lab;g('exit').hidden=!active;
    if(active)(stage?canvas:g('exit')).focus();else{fullFrom?.focus();fullFrom=null;}stageSoon();
  });
  doneForm();locks();draw();
})();
