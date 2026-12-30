(() => {
  'use strict';
  const {HeatRailCore:C,HeatRailStage:G,HeatRailEvidence:E}=globalThis;
  const ids='heat-canvas heat-diagram heat-viewport heat-scale heat-note heat-time heat-delta heat-memory-action heat-memory-clear heat-reference heat-reference-status view-tools material-a material-b dist-a dist-b dist-a-value dist-b-value bath bath-value bath-settings bath-summary start-temp start-temp-value arrival-target temp-a temp-b rail-a rail-b crossing-a crossing-b run reset speed view-front view-top view-meters view-probes view-materials zoom-in zoom-out'.split(' ');
  const e=Object.fromEntries([...ids,'swap','swap-label','angles','plate-guide','bath-tip','reading-a','reading-b'].map(id=>[id,document.getElementById(id)]));
  const canvas=e['heat-canvas'],diagram=e['heat-diagram'],viewport=e['heat-viewport'],tools=e['view-tools'],note=e['heat-note'];
  if(!C||!E||!canvas||!viewport||!e.run){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const wrap=r=>((r%(2*Math.PI))+2*Math.PI)%(2*Math.PI),inc=Math.PI/12;
  const front={yaw:-.25,pitch:.49,zoom:1,...G?.FRONT_VIEW};
  const inputs=[['material-a','materialA','change'],['material-b','materialB','change'],['dist-a','distA','input'],['dist-b','distB','input'],['bath','bathC','input'],['start-temp','startC','input']];
  let q=C.solve(C.DEFAULTS),frame=C.sample(q,0),time=0,running=false,rate=10,last=null,next=null;
  let camera={...front},view='front',stage=null,retained=null,shown=false,drag=null,pageAway=false;
  let retryAt=0,retried=false,retryFrame=null,probeFocus=null,clockFocus=null,clockTap=null,railArrival=null;
  const set=(el,v)=>{const s=String(v??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,v)=>{const s=String(v??'');if(el.dataset[k]!==s)el.dataset[k]=s;};
  const ease=(n,d=1)=>Number(n.toFixed(d));
  // A reference is a teacher-marked, presented pair, never a replay prediction.
  let reference=null, goal=null, trial=0, observed=null;
  const referenceHits=new WeakMap(),comparisonViews=new WeakMap();
  const sel=k=>k==='steel'?'不锈钢':C.MATERIALS[k].label;
  function presented(){
    return !document.hidden&&observed?.q===q&&observed.frame===frame&&observed.surface===(stage||diagram)&&
      measurable()&&(stage?shown&&!!stage.presentedRect():!diagram.hidden);
  }
  function mark(sample){observed={q,frame:sample,surface:stage||diagram};return true;}
  function swapKind(){
    return q.params.materialA!==q.params.materialB?'material':
      !q.sameDistance&&q.params.distA!==q.params.distB?'distance':null;
  }
  function swapLabels(ready){
    const same=q.params.materialA===q.params.materialB,kind=swapKind();
    e.swap.disabled=!ready||!kind||running;
    set(e['swap-label'],running?'暂停后互换':kind==='material'?'互换试样':kind==='distance'?'互换测距':'试样相同');
    const tip=kind==='distance'?'仅互换两处探头测距，保留两轨材料与温度条件，从初温重来':'只互换材料，保留两处测距，从初温重来';
    if(e.swap.title!==tip)e.swap.title=tip;
    const move=drag?.exchange;
    set(e['plate-guide'],running?'暂停后可换材':same?'点任一材料牌换材':move?.target?'松开互换 · 测距不变':
      move?.moving?'拖到 '+move.to+' 牌 · 移开取消':'点牌换材 · 拖到另一块牌互换');
    e.reset.hidden=!running&&time===0;
    e['heat-memory-action'].hidden=!reference&&!running&&time===0;
  }
  function memoryLabels(){
    const key=e['heat-memory-action'],out=e['heat-reference'];
    if(!key||!out)return;
    const ready=presented();
    swapLabels(ready);
    key.disabled=!ready||(reference?running||time>=reference.time:time<=0);
    set(key,reference?(goal!==null?'同刻复测中':'跑到参照时刻'):'记作参照');
    key.title=reference?'按当前设置实跑，到参照的模拟时刻自动暂停':'保留屏幕此刻已经显示的双轨读数和实验条件';
    out.hidden=e['heat-memory-clear'].hidden=!reference;
    const status=e['heat-reference-status'];
    if(!reference){set(out,'');set(status,'');return;}
    const r=matchingReference(time),b=r.params,now=q.params;
    set(out,'参照 '+r.clock+' s：A '+sel(b.materialA)+' '+ease(b.distA*100)+' cm · '+r.a+'°C；B '+sel(b.materialB)+' '+ease(b.distB*100)+' cm · '+r.b+'°C。'+
      '\n热端 '+b.bathC+'°C，初温 '+b.startC+'°C，目标 '+b.targetC+'°C。');
    const diff=[];
    for(const [k,n] of [['bathC','热端'],['startC','初温'],['distA','A 测距'],['distB','B 测距']])if(now[k]!==b[k])diff.push(n);
    let msg=trial===r.trial?'本轮取样已保留。':time===r.time?'本次已到同一时刻，当前双表可与参照逐轨对读。':goal!==null?'按当前设置复测，到同一时刻停表。':time>r.time?'已越过参照时刻；重来后可同刻复测。':'当前实验尚未到参照时刻。';
    if(diff.length)msg+=' '+diff.join('、')+'不同，不要把温差只归因于材料。';
    if(now.targetC!==b.targetC)msg+=' 到温目标不同，不宜比较到温时刻。';
    set(status,msg);
  }
  function memoryAction(){
    clockTap=null;
    if(!presented()){if(stage?.stageState.presentationBlocked)render();return;}
    if(!reference){
      if(time<=0)return;
      const z=E.reading(q,frame);
      if(z.a==='—'||z.b==='—')return;
      reference={trial,time,clock:clockText(time),params:{...q.params},a:z.a,b:z.b};
      referenceHits.set(reference,[q.a.hitSec,q.b.hitSec]);
    }else{
      if(running||time>=reference.time)return;
      goal=reference.time;running=true;last=performance.now();again();
    }
    controls();labels();render();
  }
  const targetText=()=>q.thresholdC+'°C';
  function readNote(a,b){
    if(!q.sameDistance)return '探头距离不同，先对齐再比较材料。';
    if(a&&b&&Math.abs(q.a.hitSec-q.b.hitSec)<1e-8)return '两边同一时刻到 '+targetText()+'。';
    if(a||b){
      const winner=a&&(!b||q.a.hitSec<q.b.hitSec)?'A':'B';
      if(time>=q.limitSec&&!(a&&b))return '120 秒内，只有 '+winner+' 到 '+targetText()+'。';
      if(a&&b){
        const gap=Math.abs(q.a.hitSec-q.b.hitSec);
        const elapsed=gap<.1?'不到 0.1':gap.toFixed(1);
        return winner+' 先到 '+targetText()+'，早 '+elapsed+' 秒。';
      }
      return winner+' 先到 '+targetText()+'。';
    }
    if(time>=q.limitSec)return '120 秒内，两边都没到 '+targetText()+'。';
    return '两点同距 '+ease(q.a.dist*100)+' cm，谁先到 '+targetText()+'？';
  }
  function clockText(t,otherHits=[]){
    // Keep the normal tenth unless it would cross either probe's target
    // event or show a reset/finished frame that has not been observed.
    if(t>0&&t<.05)return '＜0.1';
    const matches=(v,hit)=>hit===null||(v>=hit)===(t>=hit);
    let label;
    for(let digits=1;digits<=3;digits++){
      label=t.toFixed(digits);
      const v=Number(label);
      if((v===q.limitSec)===(t===q.limitSec)&&matches(v,q.a.hitSec)&&matches(v,q.b.hitSec)&&
         otherHits.every(hit=>matches(v,hit)))return label;
    }
    return (t<Number(label)?'＜':'＞')+label;
  }
  // The actual reference time is unchanged. At that precise common time
  // both existing displays use one rounding that respects both experiments.
  // Keep the saved observation and its original label, and cache only the
  // optional more precise display copy for this time and crossing context.
  function matchingReference(at){
    if(!reference||at!==reference.time)return reference;
    const clock=clockText(at,referenceHits.get(reference)??[]);
    if(clock===reference.clock)return reference;
    let display=comparisonViews.get(reference);
    if(display?.clock!==clock){display={...reference,clock};comparisonViews.set(reference,display);}
    return display;
  }
  function displayClock(at){return reference&&at===reference.time?matchingReference(at).clock:clockText(at);}
  function labels(){
    const z=E.reading(q,frame),hits=[];
    for(const k of ['a','b']){
      const f=frame[k],record=q[k],el=e['rail-'+k];
      const hit=f.status==='reached'&&record.hitSec!==null;
      hits.push(hit);
      set(e['temp-'+k],z[k]);
      set(e['crossing-'+k],hit?(clockText(record.hitSec)+' 秒到 '+targetText()):time>=q.limitSec?(q.thresholdC===35?'120 秒内未到':'120 秒内未到 '+targetText()):'未到 '+targetText());
      attr(el,'temp',f.tempC);attr(el,'dist',f.xM);attr(el,'status',f.status);attr(el,'hit',hit?record.hitSec:'');
    }
    const delta=e['heat-delta'], gap=frame.a.tempC-frame.b.tempC, magnitude=Math.abs(gap);
    delta.hidden=!q.sameDistance;
    set(delta,q.sameDistance?'同距温差 A−B：'+(gap===0?'0.0':(gap>0?'+':'−')+
      (magnitude<.1?'＜0.1':magnitude.toFixed(1)))+'°C':'');
    set(note,readNote(...hits));attr(note,'mismatch',!q.sameDistance);
    set(e['heat-time'],'模拟 '+displayClock(time)+' / '+q.limitSec+' 秒');
    attr(viewport,'time',time);attr(viewport,'running',running);attr(viewport,'speed',rate);memoryLabels();
  }
  function bathSummary(available=shown&&stage?.stageState?.bathFocusAvailable===true){
    set(e['bath-summary'],'测距与温度 · 热端 '+q.params.bathC+'°C · 初温 '+q.baseC+'°C · '+rate+'×'+(q.thresholdC!==35?' · 目标 '+targetText():''));
    e['bath-tip'].hidden=!available;
  }
  function controls(sync=false){
    if(sync){for(const [id,key] of inputs)e[id].value=String(q.params[key]);e['arrival-target'].value=String(q.thresholdC);}
    for(const k of ['a','b']){
      const cm=ease(q[k].dist*100)+' cm';
      attr(e['rail-'+k],'metal',q.params['material'+k.toUpperCase()]);
      set(e['dist-'+k+'-value'],cm);set(e['reading-'+k],cm);
      e['dist-'+k].setAttribute('aria-valuetext',cm);
    }
    set(e['bath-value'],q.params.bathC+'°C');
    set(e['start-temp-value'],q.baseC+'°C');
    e['start-temp'].setAttribute('aria-valuetext',q.baseC+' 摄氏度');
    bathSummary();
    set(e.speed,rate+'×');e.speed.setAttribute('aria-label','播放速度：'+rate+' 倍');e.speed.setAttribute('aria-pressed',String(rate===10));
    e.run.disabled=time>=q.limitSec;
    set(e.run,time>=q.limitSec?'已完成':running?'暂停':time>0?'继续':'开始');
  }
  function flatten(sample=frame){diagram.innerHTML=E.renderDiagram(q,sample);}
  function measurable(){
    if(document.hidden||pageAway)return false;
    const r=(stage?canvas:diagram).getBoundingClientRect?.(), min=stage?30:2;
    // Match the actual 3D stage cutoff rather than trusting a retained WebGL buffer.
    return !r||(r.width>=min&&r.height>=min);
  }
  function cancelRetry(){if(retryFrame!==null){cancelAnimationFrame(retryFrame);retryFrame=null;}}
  function restoreRetained(){
    if(!retained||retained.hasLostContext?.()||pageAway||document.hidden||performance.now()<retryAt)return false;
    canvas.hidden=false;const r=canvas.getBoundingClientRect?.();
    if(r&&!(r.width>=30&&r.height>=30)){canvas.hidden=true;return false;}
    stage=retained;retained=null;canvas.tabIndex=0;tools.hidden=false;diagram.hidden=true;
    e['heat-scale'].hidden=false;attr(viewport,'renderMode','3d');return true;
  }
  function fallback(keep=false,lostEvent=false){
    dropProbeFocus();dropClockFocus();clockTap=null;
    const old=stage;stage=null;shown=false;endDrag();
    if(old){
      if(keep){
        retained=old;retryAt=performance.now()+120;
        // One immediate retry of a transient dropped frame; after that a
        // visible 2D trial or user/reflow action retries at the short bound.
        if(!lostEvent&&!old.hasLostContext?.()&&!retried&&retryFrame===null){
          retried=true;retryFrame=requestAnimationFrame(()=>{
            retryFrame=null;
            if(retained!==old||stage||pageAway||document.hidden||old.hasLostContext?.())return;
            retryAt=0;render();
          });
        }
      }else try{old.dispose();}catch(_){}
    }
    if(document.activeElement===canvas||tools.contains(document.activeElement))e['material-a'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diagram.hidden=false;e['heat-scale'].hidden=true;
    attr(viewport,'renderMode','2d');bathSummary(false);flatten();if(measurable())mark(frame);else observed=null;memoryLabels();
  }
  function probeTools(info){
    bathSummary(info?.bathFocusAvailable===true);materialTools(info);
    const b=e['view-probes'];if(!b)return;
    // The displayed stage just qualified its existing frame; do not ask
    // the renderer for another surface receipt or rewrite unchanged DOM.
    const active=!!probeFocus,legal=info?.probeFocusAvailable===true,hide=!active&&!legal,disabled=!shown||(!active&&!legal),
      separated=Math.abs(q.params.distA-q.params.distB)>.030000000001,single=legal&&separated,
      pressed=String(active),label=active?(probeFocus.one?'返回双轨全景；当前近测 '+probeFocus.one+'，A/B 键换焦':'返回双轨全景'):
        single?'近看 A 轨测温探头；双轨视图点 B 表面近看 B，A/B 键换焦':'近看双轨测温探头与刻度';
    if(b.hidden!==hide)b.hidden=hide;if(b.disabled!==disabled)b.disabled=disabled;set(b,active?'回双轨':single?'近测A':'近测');
    const tip=single||probeFocus?.one?'远距时点可见的真实 LCD 近测 A 或 B，A/B 键换焦，回双轨返回。':'';
    if((b.getAttribute('title')||'')!==tip)b.setAttribute('title',tip);
    if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
    if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);attr(viewport,'probeFocus',active);
  }
  function materialTools(info){
    const b=e['view-materials'];if(!b)return;
    const active=clockFocus?.kind==='material',show=shown&&info?.materialFocusAvailable===true&&!probeFocus&&(!clockFocus||active);
    if(probeFocus||clockFocus&&!active)e.angles.open=true;
    if(b.hidden===show)b.hidden=!show;if(b.disabled===show)b.disabled=!show;set(b,active?'返回全景':'近看换材');
    const pressed=String(active),label=active?'返回全景':show&&!running?'近看换材，查看两轨材料牌；也可短点裸露金属轨':'近看换材，查看两轨材料牌';
    if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
    if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
    attr(viewport,'materialFocus',active);
  }
  function toggleMaterialFocus(){
    const b=e['view-materials'];if(!b||b.hidden||b.disabled||pageAway||document.hidden||!shown)return;
    if(clockFocus?.kind==='material'){closeClockFocus();return;}
    if(probeFocus||clockFocus)return;
    clockTap=null;endDrag();
    const active=stage,model=q,next=active?.makeMaterialFocus?.();
    if(stage!==active||q!==model||pageAway||document.hidden||!shown)return;
    if(!next){if(measurable())render();return;}
    clockFocus=next;attr(viewport,'clockFocus',true);set(e['view-front'],'回全景');
    render();if(clockFocus)canvas.focus?.({preventScroll:true});
  }
  function dropProbeFocus(){if(!probeFocus)return false;probeFocus=null;attr(viewport,'probeFocus',false);return true;}
  function dropClockFocus(){
    clockTap=null;railArrival=null;
    if(!clockFocus)return false;
    clockFocus=null;attr(viewport,'clockFocus',false);attr(viewport,'materialFocus',false);set(e['view-front'],'回正');return true;
  }
  function closeClockFocus(){
    if(!clockFocus)return false;endDrag();dropClockFocus();
    render();canvas.focus?.({preventScroll:true});return true;
  }
  function sameClockFace(a,b){
    return !!a&&!!b&&a.id===b.id&&a.pose===b.pose&&a.width===b.width&&a.height===b.height;
  }
  function clockRelease(receipt,owner){
    const prior=clockTap;clockTap=null;
    if(!receipt||!stage||!shown||pageAway||document.hidden||probeFocus)return;
    const now=owner.time;
    if(!prior||prior.stage!==stage||prior.model!==q||prior.kind!==owner.kind||
       owner.kind!=='touch'&&prior.pointer!==owner.pointer||!sameClockFace(prior.receipt,receipt)||
       now<=prior.time||now-prior.time>380||Math.hypot(receipt.x-prior.receipt.x,receipt.y-prior.receipt.y)>20){
      clockTap={stage,model:q,kind:owner.kind,pointer:owner.pointer,time:now,receipt};return;
    }
    if(clockFocus){closeClockFocus();return;}
    const next=stage.makeClockFocus?.(receipt);if(!next)return;
    clockFocus=next;attr(viewport,'clockFocus',true);set(e['view-front'],'回全景');
    render();if(clockFocus)canvas.focus?.({preventScroll:true});
  }
  function toggleProbeFocus(){
    clockTap=null;endDrag();if(clockFocus){dropClockFocus();if(!render())return;}
    if(probeFocus){dropProbeFocus();render();e['view-probes']?.focus?.({preventScroll:true});return;}
    if(!shown||pageAway||document.hidden)return;
    const separated=Math.abs(q.params.distA-q.params.distB)>.030000000001;
    const next=stage?.makeProbeFocus?.(q,separated?'A':null);if(!next)return;
    probeFocus=next;render();if(probeFocus)canvas.focus?.({preventScroll:true});
  }
  function focusOne(id){
    clockTap=null;
    if(!shown||pageAway||document.hidden||!stage||Math.abs(q.params.distA-q.params.distB)<=.030000000001)return false;
    if(probeFocus?.one===id)return true;
    if(clockFocus){dropClockFocus();if(!render())return false;}
    const next=stage.makeProbeFocus?.(q,id);if(!next)return false;
    endDrag();probeFocus=next;render();if(probeFocus)canvas.focus?.({preventScroll:true});
    return !!probeFocus;
  }
  function render(sample=frame){
    if(probeFocus&&!stage?.focusUsable?.(probeFocus,q)){dropProbeFocus();endDrag();}
    if(clockFocus&&!stage?.clockFocusUsable?.(clockFocus)){dropClockFocus();endDrag();}

    if(!measurable()){shown=false;observed=null;endDrag();bathSummary(false);memoryLabels();return false;}
    if(!stage&&!restoreRetained()){flatten(sample);mark(sample);if(sample===frame)memoryLabels();return true;}
    try{
      const exchange=drag?.exchange;
      const active=stage,ok=active.render(q,sample,{...camera,allowCrop:camera.zoom>1,clockLabel:displayClock(sample.t),clockRunning:running&&sample.t<q.limitSec&&(goal===null||sample.t<goal),reference:matchingReference(sample.t),probeFocus,clockFocus,
        movingProbe:drag?.moved&&!!drag.probe,
        couponDrag:exchange?.moving&&exchange.focus===clockFocus?{from:drag.material,target:exchange.target}:null});
      if(stage===active){
        if(ok===false)fallback(active.stageState.presentationBlocked===true);
        else{
          // A resize can arrive between the page and stage measurements.
          // The stage accepts a tiny input without submitting a new frame.
          const info=active.stageState;
          if(info.frameTime!==sample.t||!active.presentedRect()){shown=false;observed=null;endDrag();bathSummary(false);memoryLabels();return false;}
          shown=true;retried=false;cancelRetry();
          for(const k of ['yaw','pitch','zoom'])attr(canvas,k,camera[k]);
          if(probeFocus&&info.probeFocused!==true){dropProbeFocus();endDrag();}
          if(clockFocus&&info.clockFocused!==true){dropClockFocus();endDrag();}
          probeTools(info);mark(sample);if(sample===frame)memoryLabels();return true;
        }
      }
    }catch(_){fallback(stage?.hasLostContext?.()===true);}
    // A genuine visible diagram can continue when the 3D stage fails.
    if(stage||!measurable())return false;
    flatten(sample);mark(sample);if(sample===frame)memoryLabels();return true;
  }
  function install(){
    if(stage)return;
    if(retained){retryAt=0;if(restoreRetained())render();return;}
    if(!G?.createStage){fallback();return;}
    canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||G.createStage(canvas,{onError:()=>fallback()});}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=false;diagram.hidden=true;e['heat-scale'].hidden=false;attr(viewport,'renderMode','3d');render();
  }
  function pressed(v){if(drag?.probe||drag?.back||drag?.bath||drag?.clock)endDrag();view=v;e['view-front'].setAttribute('aria-pressed',String(v==='front'));e['view-top'].setAttribute('aria-pressed',String(v==='top'));}
  function fixed(which,keep=true){dropClockFocus();dropProbeFocus();camera={...front,zoom:keep?camera.zoom:front.zoom};if(which==='top')camera.pitch=Math.PI/2;pressed(which);render();}
  function turn(x,y){if(!stage)return;dropClockFocus();dropProbeFocus();camera={...camera,yaw:wrap(camera.yaw+x),pitch:wrap(camera.pitch+y)};pressed('orbit');render();}
  function zoom(x){if(!stage)return;dropClockFocus();dropProbeFocus();endDrag();camera={...camera,zoom:Math.min(1.55,Math.max(.75,Math.round((camera.zoom+x)*100)/100))};render();}
  function advance(stamp){
    if(!measurable()){shown=false;endDrag();last=null;return false;}
    const t=last===null||stamp<last?time:Math.min(goal??q.limitSec,time+(stamp-last)*rate/1000),
      sample=C.sample(q,t);
    // Crossing times and both meters must belong to the presented frame,
    // not a timer that progressed while the teacher could see neither rail.
    if(!render(sample)){last=null;return false;}
    time=t;frame=sample;
    // The delivered terminal frame is also the stopped trial. This includes
    // speed-button advances, which happen before the next animation tick.
    if(time>=q.limitSec||goal!==null&&time===goal)pause();
    else if(last===null||stamp>=last)last=stamp;
    return true;
  }
  function tick(stamp){
    next=null;if(!running)return;
    if(advance(stamp)){
      if(time>=q.limitSec||!running){running=false;last=null;controls();}
      labels();
    }
    again();
  }
  function again(){if(running&&next===null)next=requestAnimationFrame(tick);}
  function pause(){
    // Hold the last shared displayed frame. Catching up to wall time here
    // can cross the target in an instant without a preceding visible sample.
    running=false;goal=null;last=null;if(next!==null){cancelAnimationFrame(next);next=null;}
  }
  function change(nextQ){
    clockTap=null;pause();trial++;q=nextQ;time=0;frame=C.sample(q,0);controls(true);labels();render();
  }
  // One new trial. Only the metal changes lanes. Each thermometer, the
  // common bath and the teacher's saved measurement stay in place.
  function swapMaterials(){
    if(drag||running||!presented())return;
    const {materialA,materialB}=q.params;
    if(materialA===materialB)return;
    const next=C.solve({...q.params,materialA:materialB,materialB:materialA});
    if(!next?.ok)return;
    if(probeFocus&&!stage?.focusUsable?.(probeFocus,next))dropProbeFocus();
    const keyboard=document.activeElement===e.swap;
    change(next);
    if(keyboard)e.swap.focus({preventScroll:true});
    if(presented())set(note,'已互换，A '+sel(materialB)+'、B '+sel(materialA)+'。'+readNote(false,false));
  }
  function swapDistances(){
    if(drag||running||!presented()||swapKind()!=='distance')return;
    const exact=q.paramsExact,next=C.solve({...exact,distA:exact.distB,distB:exact.distA});
    if(!next?.ok)return;
    if(probeFocus&&!stage?.focusUsable?.(probeFocus,next))dropProbeFocus();
    const keyboard=document.activeElement===e.swap;
    change(next);
    if(keyboard)e.swap.focus({preventScroll:true});
    if(presented())set(note,'已互换两处测距，保留试样。'+readNote(false,false));
  }
  // A held old material button must not execute the new distance action,
  // nor a held distance button select material after the conditions change.
  let swapPress=null,swapKey=null;
  e.swap.addEventListener('pointerdown',p=>{swapPress={q,kind:swapKind(),id:p.pointerId,valid:p.button===0&&p.isPrimary===true&&!e.swap.disabled,ended:false};});
  e.swap.addEventListener('pointerup',p=>{if(swapPress)swapPress.ended=swapPress.id===p.pointerId&&p.button===0&&p.isPrimary===true;});
  e.swap.addEventListener('keydown',p=>{if(p.key==='Enter'||p.key===' ')swapKey={q,kind:swapKind(),valid:!p.repeat&&!e.swap.disabled};});
  e.swap.addEventListener('keyup',p=>{if(p.key==='Enter'||p.key===' '){const old=swapKey;setTimeout(()=>{if(swapKey===old)swapKey=null;},0);}});
  const retireSwap=()=>{if(swapPress)swapPress.valid=false;if(swapKey)swapKey.valid=false;};
  e.swap.addEventListener('pointercancel',retireSwap);e.swap.addEventListener('blur',retireSwap);
  globalThis.addEventListener?.('blur',retireSwap);globalThis.addEventListener?.('pagehide',retireSwap);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)retireSwap();});
  e.swap.addEventListener('click',event=>{
    const press=swapPress,key=swapKey,kind=swapKind();swapPress=swapKey=null;
    if(!kind||e.swap.disabled)return;
    if(event.detail>0&&press&&(!press.valid||!press.ended||press.kind!==kind||press.q!==q))return;
    if(event.detail>0&&kind==='distance'&&!press)return;
    if(event.detail===0&&key&&(!key.valid||key.kind!==kind||key.q!==q))return;
    if(kind==='distance')swapDistances();else swapMaterials();
  });
  function toggleRun(){
    clockTap=null;
    if(pageAway)return;
    if(drag?.bath||drag?.clock)endDrag();
    if(running)pause();else if(time<q.limitSec){running=true;last=measurable()?performance.now():null;again();}
    controls();labels();render();
  }
  e.run.addEventListener('click',toggleRun);
  e['heat-memory-action']?.addEventListener('click',()=>{endDrag();memoryAction();});
  e['heat-memory-clear']?.addEventListener('click',()=>{
    clockTap=null;endDrag();if(goal!==null)pause();reference=null;controls();labels();render();
  });
  e.speed.addEventListener('click',()=>{
    clockTap=null;
    if(drag?.bath||drag?.clock)endDrag();
    const painted=running&&advance(performance.now());
    rate=rate===10?1:10;controls();labels();if(!painted)render();
  });
  e.reset.addEventListener('click',()=>{endDrag();change(q);});
  function parameter(k,value){
    clockTap=null;
    const candidate=C.solve({...q.params,[k]:value});
    if(candidate?.ok){if(probeFocus&&!stage?.focusUsable?.(probeFocus,candidate)){dropProbeFocus();endDrag();}change(candidate);}
    else controls(true);
  }
  for(const [id,k,event] of inputs)e[id].addEventListener(event,()=>{
    endDrag();parameter(k,e[id].value);
  });
  e['arrival-target'].addEventListener('change',()=>{
    clockTap=null;
    if(drag?.bath||drag?.clock)endDrag();
    const candidate=C.solve({...q.params,targetC:e['arrival-target'].value});
    if(!candidate?.ok){controls(true);return;}
    if(candidate.thresholdC===q.thresholdC)return;
    q=candidate;frame=C.sample(q,time);controls(true);labels();render();
  });
  e['view-front'].addEventListener('click',()=>{if(!closeClockFocus())fixed('front');});
  e['view-top'].addEventListener('click',()=>fixed('top'));
  function faceMeters(id){
    const fromClock=dropClockFocus(),was=dropProbeFocus();endDrag();
    // R retains its original meaning after returning from the local lens.
    // Turn toward the freshly restored overview, not the retired near eye.
    if((was||fromClock)&&!render())return;
    if(inputBox()&&stage?.turnMetersToEye?.(id))render();
  }
  e['view-meters']?.addEventListener('click',()=>faceMeters(null));
  e['view-probes']?.addEventListener('click',toggleProbeFocus);
  e['view-materials']?.addEventListener('click',toggleMaterialFocus);
  e['view-probes']?.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&probeFocus&&!ev.defaultPrevented){ev.preventDefault();toggleProbeFocus();}});
  e['zoom-in'].addEventListener('click',()=>zoom(.15));e['zoom-out'].addEventListener('click',()=>zoom(-.15));
  const inputBox=()=>{
    if(document.hidden||!stage||!shown)return null;
    const r=stage.presentedRect();
    if(!r||![r.left,r.top,r.width,r.height].every(Number.isFinite))return null;
    return [r.left,r.top,r.width,r.height];
  };
  canvas.addEventListener('pointerdown',p=>{
    if((drag?.clock||drag?.probe||drag?.clockFace||drag?.bath||drag?.railFocus)&&drag.id!==p.pointerId){clockTap=null;endDrag();return;}
    if(drag||!p.isPrimary||p.button!==0)return;
    const box=inputBox();
    // If the box collapsed and recovered before observation, refresh it; this
    // press still belongs to an unconfirmed image, not a new probe grab.
    if(!box){if(stage&&measurable())render();return;}
    const hit=stage.pickControls?stage.pickControls(p.clientX,p.clientY):{probe:stage.grabProbe(p.clientX,p.clientY),back:null};
    // Do not let the second press of a same-position double tap, after
    // the new lens has moved, turn an unrelated coupon into a material edit.
    const arrival=railArrival;
    if(arrival&&arrival.stage===stage&&arrival.model===q&&arrival.focus===clockFocus&&
       p.isTrusted===true&&p.pointerType===arrival.kind&&Number.isFinite(p.timeStamp)&&
       p.timeStamp>=arrival.time&&p.timeStamp-arrival.time<=380&&
       Math.hypot(p.clientX-arrival.x,p.clientY-arrival.y)<8)return;
    railArrival=null;
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:false,box,...hit};
    const face=!probeFocus&&!hit.clock&&!hit.lap&&!hit.material&&!hit.probe&&!hit.back&&!hit.bath&&
      p.isPrimary===true&&p.buttons===1&&Number.isFinite(p.pointerId)&&Number.isFinite(p.timeStamp)&&
      ['mouse','touch','pen'].includes(p.pointerType)&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!p.shiftKey&&
      stage.clockFaceAt?.(p.clientX,p.clientY);
    if(face)drag.clockFace={receipt:face,kind:p.pointerType,time:p.timeStamp,pointer:p.pointerId,stage,model:q};
    else clockTap=null;
    if(hit.railTap&&!probeFocus&&!clockFocus&&!running&&p.isTrusted===true&&p.isPrimary===true&&p.buttons===1&&
       Number.isFinite(p.pointerId)&&Number.isFinite(p.timeStamp)&&['mouse','touch','pen'].includes(p.pointerType)&&
       !p.ctrlKey&&!p.metaKey&&!p.altKey&&!p.shiftKey&&document.elementFromPoint(p.clientX,p.clientY)===canvas)
      drag.railFocus={receipt:hit.railTap,kind:p.pointerType,time:p.timeStamp,start:p.timeStamp,stage,model:q};
    if(hit.focus){drag.focusModel=q;if(p.ctrlKey||p.metaKey||p.altKey||p.shiftKey)drag.focus=null;}
    if(hit.clock||hit.lap||hit.material){
      if(hit.material&&(running||p.ctrlKey||p.metaKey||p.altKey||p.shiftKey)){endDrag();return;}
      if(Number.isFinite(p.buttons)&&p.buttons!==1){endDrag();return;}
      drag.clock={stage,model:q,running,kind:p.pointerType,time:p.timeStamp,lap:hit.lap===true,material:hit.material??null,reference};
      // A distinct drag is available only on the two optically qualified
      // material keys. The overview keeps its stationary tap semantics.
      if(hit.material&&clockFocus?.kind==='material'&&q.params.materialA!==q.params.materialB&&
         p.isTrusted&&p.buttons===1&&Number.isFinite(p.timeStamp)&&['mouse','touch','pen'].includes(p.pointerType)&&presented()){
        drag.exchange={focus:clockFocus,to:hit.material==='A'?'B':'A',moving:false,target:null};
      }
    }
    if(hit.probe){
      if(p.isPrimary!==true||p.buttons!==1||p.ctrlKey||p.altKey||p.metaKey||!Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp)){endDrag();return;}
      drag.probeLease={kind:p.pointerType,time:p.timeStamp};
    }
    if(hit.bath){
      if(p.isPrimary!==true||p.buttons!==1||!Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp)||
         !['mouse','touch','pen'].includes(p.pointerType)){endDrag();return;}
      const b=hit.bath;
      drag.bath={...b,previous:b.first,setting:q.params.bathC,model:q,owner:{kind:p.pointerType,time:p.timeStamp},lease:time===0&&!running?b.dial.start():null};
    }
    try{canvas.setPointerCapture(p.pointerId);}catch(_){if(drag?.clock||drag?.probe||drag?.bath||drag?.clockFace||drag?.railFocus){clockTap=null;endDrag();}}
    if(drag?.clock&&canvas.hasPointerCapture&&!canvas.hasPointerCapture(p.pointerId)||(drag?.probe||drag?.bath||drag?.clockFace||drag?.railFocus)&&!canvas.hasPointerCapture?.(p.pointerId)){clockTap=null;endDrag();}
  });
  function probePacket(p,owner){
    if(!owner||!canvas.hasPointerCapture?.(p.pointerId))return null;
    const up=p.type==='pointerup',owned=e=>!!e&&e.pointerId===p.pointerId&&e.pointerType===owner.kind&&
      e.isPrimary===true&&Number.isFinite(e.timeStamp)&&e.timeStamp>=owner.time&&e.timeStamp<=p.timeStamp,
      buttons=(e,terminal=false)=>terminal?e.button===0&&e.buttons===0:e.buttons===1&&[-1,0].includes(e.button),
      coordinates=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY),
      modified=e=>e.ctrlKey||e.altKey||e.metaKey;
    if(!owned(p)||!coordinates(p)||modified(p)||!buttons(p,up))return null;
    // A probe moves the actual measurement and resets a heat trial. Every
    // sample must own that displacement. A foreign historical sample may
    // still be ignored for the existing separate, non-moving face tap.
    let history;
    try{history=typeof p.getCoalescedEvents==='function'?p.getCoalescedEvents():[];}catch(_){return null;}
    if(!Array.isArray(history))return null;
    let previous=owner.time,complete=true;
    for(let i=0;i<history.length;i++){
      const e=history[i],end=up&&i===history.length-1&&e?.timeStamp===p.timeStamp&&
        e.clientX===p.clientX&&e.clientY===p.clientY&&e.button===0&&e.buttons===0;
      if(!e||!coordinates(e)||!Number.isFinite(e.timeStamp)||!buttons(e,end))return null;
      if(!owned(e)){complete=false;continue;}
      if(modified(e)||e.timeStamp<previous)return null;
      previous=e.timeStamp;
    }
    return {history,complete};
  }
  // A short rail touch is only a camera invitation. Any sweep, foreign
  // packet, change of experiment or focus loses that invitation; the
  // existing ordinary rail/empty-space drag can still orbit the scene.
  function railTapPacket(p,f){
    const packet=probePacket(p,f),swept=e=>e.shiftKey||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=4;
    return !!packet?.complete&&p.isTrusted===true&&!running&&!clockFocus&&!probeFocus&&
      !pageAway&&!document.hidden&&f.stage===stage&&f.model===q&&p.timeStamp-f.start<450&&
      !swept(p)&&!packet.history.some(swept);
  }
  function moveCoupon(p){
    const c=drag.clock,s=drag.exchange;
    const packet=probePacket(p,c);
    if(!packet?.complete||!p.isTrusted||p.shiftKey||packet.history.some(v=>v.shiftKey)||
       c.stage!==stage||c.model!==q||c.reference!==reference||s.focus!==clockFocus||running||!presented()){
      endDrag();return true;
    }
    const swept=v=>Math.hypot(v.clientX-drag.x,v.clientY-drag.y)>=4;
    if(!s.moving&&!swept(p)&&!packet.history.some(swept))return false;
    // Require actual travel while held. A displaced release alone is
    // neither a tap nor an exchange. Check the first visible mesh again.
    if(!s.moving&&p.type==='pointerup'){endDrag();return true;}
    c.time=p.timeStamp;
    const over=document.elementFromPoint(p.clientX,p.clientY)===canvas&&
      stage.pickControls(p.clientX,p.clientY).material===s.to?s.to:null;
    const changed=!s.moving||over!==s.target;
    s.moving=true;s.target=over;
    if(changed&&p.type==='pointermove')render();
    return true;
  }
  function move(p){
    if(drag?.id!==p.pointerId)return;
    const box=inputBox();
    if(!box||box.some((v,i)=>v!==drag.box[i])){clockTap=null;endDrag();return;}
    const x=p.clientX-drag.x,y=p.clientY-drag.y,probe=drag.probe;
    if(!Number.isFinite(x+y)){if(drag.bath||probe||drag.exchange||drag.railFocus)endDrag();return;}
    if(drag.exchange&&moveCoupon(p))return;
    if(drag.railFocus){
      if(!railTapPacket(p,drag.railFocus))drag.railFocus=null;
      else drag.railFocus.time=p.timeStamp;
    }
    const packet=probe?probePacket(p,drag.probeLease):null,probeHistory=packet?.history;
    let probeValue=null,probeIntent=false;
    if(probe){
      if(!packet){endDrag();return;}
      const delta=probe.delta(x,y),[min,max]=C.LIMITS[probe.key];
      if(!Number.isFinite(delta)){endDrag();return;}
      probeIntent=drag.moved||Math.hypot(x,y)>=4||Math.abs(delta)>=.004;
      // Snap absolute displacement, not each event, to the slider's 0.5 cm grid.
      probeValue=Math.max(min,Math.min(max,Math.round((probe.start+delta)*200)/200));
      if(!packet.complete)drag.probeRetired=true;
      // The old harmless back/near tap can survive unrelated history. It
      // must never regain distance authority on a subsequent movement.
      if(drag.probeRetired&&(drag.moved||(!drag.back&&!drag.focus)||
        probeIntent&&probeValue!==q.params[probe.key])){endDrag();return;}
    }
    if(drag.clockFace){
      const f=drag.clockFace;if(p.pointerType!==f.kind||Number.isFinite(p.timeStamp)&&p.timeStamp<f.time)return;
      const previous=f.time,own=e=>e.pointerId===p.pointerId&&e.pointerType===p.pointerType&&e.isPrimary===true&&Number.isFinite(e.timeStamp)&&e.timeStamp>=previous&&e.timeStamp<=p.timeStamp;
      const chord=e=>e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.buttons!==1||![-1,0].includes(e.button);
      const swept=e=>Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=4;
      if(p.isPrimary!==true||!Number.isFinite(p.timeStamp)||f.stage!==stage||f.model!==q||!canvas.hasPointerCapture?.(p.pointerId)||
         chord(p)||p.getCoalescedEvents?.().some(e=>own(e)&&chord(e))){clockTap=null;endDrag();return;}
      f.time=p.timeStamp;
      if(swept(p)||p.getCoalescedEvents?.().some(e=>own(e)&&swept(e))){
        drag.clockFace=null;clockTap=null;
      }else return;
    }
    if(drag.clock){
      const c=drag.clock;
      if(c.kind!=null&&p.pointerType!=null&&c.kind!==p.pointerType||Number.isFinite(c.time)&&Number.isFinite(p.timeStamp)&&p.timeStamp<c.time)return;
      // The switch is a stationary primary tap, not a scrub. Coalescing
      // must not erase a real excursion from the original 4px hit or a
      // secondary mouse/stylus button that was used before returning.
      const invalidTapSample=e=>e.isPrimary===false||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||
        Number.isFinite(e.buttons)&&e.buttons!==1||Number.isFinite(e.button)&&e.button>0||
        !Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=4;
      if(c.stage!==stage||c.model!==q||c.running!==running||(c.material?running:c.lap?c.reference!==reference:time>=q.limitSec)||
        p.isPrimary===false||p.ctrlKey||p.metaKey||p.shiftKey||p.altKey||
        canvas.hasPointerCapture&&!canvas.hasPointerCapture(p.pointerId)||
        p.type==='pointermove'&&(invalidTapSample(p)||p.getCoalescedEvents?.().some(invalidTapSample))||Math.hypot(x,y)>=4){endDrag();return;}
      if(Number.isFinite(p.timeStamp))c.time=p.timeStamp;
      return;
    }
    if(drag.bath){
      const b=drag.bath;
      if(!b.lease)return;
      const owner=b.owner,up=p.type==='pointerup',invalidMove=e=>e.buttons!==1||![-1,0].includes(e.button);
      // The visible knob's preview owns the temperature only while the same
      // primary hand owns its captured press. A dial token alone cannot
      // authorize a delayed or unrelated release to change the experiment.
      if(!owner||p.pointerType!==owner.kind||p.isPrimary!==true||!Number.isFinite(p.timeStamp)||p.timeStamp<owner.time||
         !canvas.hasPointerCapture?.(p.pointerId)||(up?p.button!==0||p.buttons!==0:invalidMove(p))){endDrag();return;}
      if(b.model!==q||time!==0||running||!b.dial.owns(b.lease)){endDrag();return;}
      // Integrate the actual angular path, not only its delivered endpoint.
      // The original mechanical stop is applied at every legal segment.
      // Paint one final preview only after the whole packet is qualified.
      let history;try{history=p.getCoalescedEvents?.()??[];}catch(_){endDrag();return;}
      if(!Array.isArray(history)){endDrag();return;}
      let stamp=-Infinity;
      const path=[];
      for(const s of history){
        if(!s||s.pointerId!==p.pointerId||s.pointerType!==owner.kind||s.isPrimary!==true||invalidMove(s)||
           ![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||s.timeStamp<stamp||s.timeStamp>p.timeStamp){endDrag();return;}
        stamp=s.timeStamp;
        if(stamp>=owner.time)path.push(s);
      }
      path.push(p);
      let previous=b.previous,setting=b.setting;
      for(const s of path){
        const a=b.angle(s.clientX,s.clientY);
        if(!Number.isFinite(a)){endDrag();return;}
        const delta=Math.atan2(Math.sin(a-previous),Math.cos(a-previous));
        if(Math.abs(delta)>1.68){endDrag();return;}
        previous=a;setting=Math.max(40,Math.min(80,setting+delta*30/Math.PI));
      }
      owner.time=p.timeStamp;b.previous=previous;b.setting=setting;
      if(!b.dial.aim(b.lease,Math.round(b.setting))){endDrag();return;}
      render();return;
    }
    // A brush is never a delayed tap, even if the final point returns.
    // Coalesced movement from this same hand still owns its real excursion.
    const someSample=f=>probe?probeHistory.some(f):p.getCoalescedEvents?.().some(f);
    if(drag.back&&(Math.hypot(x,y)>=4||(p.type==='pointermove'||probe)&&someSample(e=>
      e.pointerId===p.pointerId&&e.pointerType===p.pointerType&&e.isPrimary===true&&
      Number.isFinite(e.timeStamp)&&e.timeStamp<=p.timeStamp&&(!drag.probeLease||e.timeStamp>=drag.probeLease.time)&&
      Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=4)))drag.back=null;
    if(drag.focus&&(p.ctrlKey||p.metaKey||p.altKey||p.shiftKey||Math.hypot(x,y)>=4||
      someSample(e=>e.pointerId===p.pointerId&&e.pointerType===p.pointerType&&e.isPrimary===true&&
        Number.isFinite(e.timeStamp)&&e.timeStamp<=p.timeStamp&&(!drag.probeLease||e.timeStamp>=drag.probeLease.time)&&
        Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=4)))drag.focus=null;
    if(probe){
      drag.probeLease.time=p.timeStamp;
      if(!probeIntent)return;
      if(probeValue!==q.params[probe.key]){drag.moved=true;parameter(probe.key,probeValue);}
      return;
    }
    if(!drag.moved&&Math.hypot(x,y)<4)return;
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:true,box};turn(-x*Math.PI/300,y*Math.PI/300);
  }
  function endDrag(){
    if(!drag)return;
    const {id,bath,exchange}=drag;drag=null;
    if(exchange?.moving&&shown&&clockFocus&&!document.hidden)render();
    if(bath?.lease){bath.dial.close(bath.lease);if(shown&&!document.hidden)render();}
    try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  canvas.addEventListener('pointermove',move);
  // Avoid a native fling swallowing the next tap on Start. Only consume
  // travel that the material drag already owns, never taps or page scroll.
  canvas.addEventListener('touchmove',ev=>{
    if(drag?.exchange?.moving&&ev.touches.length===1&&ev.cancelable)ev.preventDefault();
  },{passive:false});
  // A touch can capture the canvas without moving keyboard focus to it.
  document.addEventListener('keydown',ev=>{
    if(drag?.exchange&&ev.key==='Escape'&&!ev.isComposing&&!ev.defaultPrevented){ev.preventDefault();endDrag();}
  },true);
  document.addEventListener('pointerdown',ev=>{
    if((drag?.exchange||drag?.railFocus)&&ev.target!==canvas&&ev.pointerId!==drag.id)endDrag();
  },true);
  canvas.addEventListener('blur',()=>{clockTap=null;railArrival=null;endDrag();});
  globalThis.addEventListener?.('blur',()=>{clockTap=null;railArrival=null;if(drag?.probe||drag?.bath||drag?.clock?.lap||drag?.clock?.material||drag?.clockFace||drag?.railFocus)endDrag();});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,p=>{
    if(drag?.id!==p.pointerId)return;
    if(drag.railFocus){
      const f=drag.railFocus,box=inputBox();
      const valid=name==='pointerup'&&box&&box.every((v,i)=>v===drag.box[i])&&railTapPacket(p,f)&&
        document.elementFromPoint(p.clientX,p.clientY)===canvas&&stage.verifyRailTap?.(f.receipt,p.clientX,p.clientY);
      endDrag();if(valid){
        toggleMaterialFocus();
        if(clockFocus?.kind==='material')railArrival={stage,model:q,focus:clockFocus,kind:p.pointerType,time:p.timeStamp,x:p.clientX,y:p.clientY};
      }return;
    }
    if(drag.clockFace){
      const f=drag.clockFace;
      if(Number.isFinite(p.timeStamp)&&p.timeStamp<f.time||p.pointerType&&p.pointerType!==f.kind)return;
      if(name!=='pointerup'){
        if(name==='lostpointercapture'&&canvas.hasPointerCapture?.(p.pointerId))return;
        clockTap=null;endDrag();return;
      }
      const bathSwept=f.receipt.id==='bath-ring'&&(p.getCoalescedEvents?.()??[]).some(n=>
        !Number.isFinite(n.clientX)||!Number.isFinite(n.clientY)||Math.hypot(n.clientX-drag.x,n.clientY-drag.y)>=4||
        n.ctrlKey||n.metaKey||n.altKey||n.shiftKey||(Number.isFinite(n.buttons)&&![0,1].includes(n.buttons))||
        (n.pointerId!==undefined&&n.pointerId!==p.pointerId)||(n.pointerType!==undefined&&n.pointerType!==p.pointerType)||n.isPrimary===false);
      const box=inputBox(),receipt=!bathSwept&&box&&box.every((v,i)=>v===drag.box[i])&&
        p.pointerType===f.kind&&p.isPrimary===true&&p.button===0&&p.buttons===0&&Number.isFinite(p.timeStamp)&&
        !p.ctrlKey&&!p.metaKey&&!p.altKey&&!p.shiftKey&&f.stage===stage&&f.model===q&&
        canvas.hasPointerCapture?.(p.pointerId)&&Math.hypot(p.clientX-drag.x,p.clientY-drag.y)<4&&stage.clockFaceAt?.(p.clientX,p.clientY);
      const valid=sameClockFace(receipt,f.receipt);
      endDrag();if(valid)clockRelease(receipt,{...f,time:p.timeStamp});else clockTap=null;return;
    }
    if(drag.clock){
      const c=drag.clock;
      if(Number.isFinite(c.time)&&Number.isFinite(p.timeStamp)&&p.timeStamp<c.time)return;
      if(name!=='pointerup'){
        if(name==='lostpointercapture'&&canvas.hasPointerCapture?.(p.pointerId))return;
        endDrag();return;
      }
      if(c.kind!=null&&p.pointerType!=null&&c.kind!==p.pointerType)return;
      move(p);
      if(drag?.exchange?.moving){
        const matched=drag.exchange.target;
        if(matched)drag.exchange.moving=false; // change() paints both final coupons together.
        endDrag();if(matched)swapMaterials();return;
      }
      const commit=name==='pointerup'&&drag?.clock&&
        (p.button===0||p.button==null)&&(!Number.isFinite(p.buttons)||p.buttons===0)&&
        (c.material?stage?.pickControls?.(p.clientX,p.clientY)?.material===c.material:stage?.pickControls?.(p.clientX,p.clientY)[c.lap?'lap':'clock']);
      endDrag();if(commit){
        if(c.material){
          // Same transaction as the native select. A new metal starts a
          // new trial at the common initial temperature; do not relabel
          // an already heated rail. Retain previously marked reference.
          const key='material'+c.material,cycle=['copper','aluminum','steel'];
          parameter(key,cycle[(cycle.indexOf(q.params[key])+1)%cycle.length]);
        }else if(c.lap)memoryAction();else toggleRun();
      }return;
    }
    if(name==='pointerup'&&(drag.probe||drag.back||drag.bath))move(p);
    const setting=name==='pointerup'&&drag?.bath?.lease?Math.round(drag.bath.setting):null;
    const back=name==='pointerup'&&drag&&!drag.moved&&drag.back;
    const at=back&&inputBox()&&stage?.pickControls?.(p.clientX,p.clientY).back;
    const focus=name==='pointerup'&&drag&&!drag.moved&&drag.focus&&drag.focusModel===q&&inputBox()&&
      stage?.pickControls?.(p.clientX,p.clientY).focus===drag.focus?drag.focus:null;
    endDrag();
    if(back&&back===at)faceMeters(back);
    if(focus)focusOne(focus);
    if(setting!==null&&setting!==q.params.bathC)parameter('bathC',setting);
  });
  canvas.addEventListener('keydown',ev=>{
    if(ev.defaultPrevented||ev.isComposing||ev.altKey||ev.ctrlKey||ev.metaKey)return;
    if(ev.key==='Escape'&&(drag?.clock||drag?.bath?.lease||drag?.clockFace||drag?.railFocus)){clockTap=null;ev.preventDefault();endDrag();return;}
    if((ev.key==='Escape'||ev.key==='Home')&&clockFocus){ev.preventDefault();closeClockFocus();return;}
    if(ev.key==='Escape'&&probeFocus){ev.preventDefault();endDrag();dropProbeFocus();render();e['view-probes']?.focus?.({preventScroll:true});return;}
    if(['A','B'].includes(ev.key?.toUpperCase())&&focusOne(ev.key.toUpperCase())){ev.preventDefault();return;}
    if(!stage)return;const m={ArrowLeft:[-inc,0],ArrowRight:[inc,0],ArrowUp:[0,inc],ArrowDown:[0,-inc]};
    if(ev.key==='Home'){ev.preventDefault();fixed('front',false);}
    else if(m[ev.key]){ev.preventDefault();turn(...m[ev.key]);}
    else if(!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&(ev.key==='r'||ev.key==='R')){ev.preventDefault();faceMeters(null);}
    else if(['+','=','-'].includes(ev.key)){ev.preventDefault();zoom(ev.key==='-'?-.15:.15);}
  });
  canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();cancelRetry();fallback(true,true);});
  canvas.addEventListener('webglcontextrestored',()=>{
    // Let Three and the scene finish processing the native event first.
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(install);else setTimeout(install,0);
  });
  // A retained history entry can stop its frame callbacks at pagehide
  // before a visibility notification. Never advance a concealed heat trial
  // or retain a physical grip across that interval. Repaint the same sample
  // on return; continuation is the teacher's existing explicit action.
  globalThis.addEventListener?.('pagehide',()=>{
    pageAway=true;observed=null;shown=false;dropClockFocus();dropProbeFocus();endDrag();cancelRetry();
    if(running)pause();controls();labels();
  });
  globalThis.addEventListener?.('pageshow',()=>{
    pageAway=false;if(!document.hidden)render();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){observed=null;clockTap=null;endDrag();memoryLabels();}
    if(document.hidden&&running){pause();controls();labels();render();}
    else if(!document.hidden)render();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
    clockTap=null;endDrag();if(!measurable())last=null;render();
  }).observe(viewport);
  const viewGuide=canvas.getAttribute('aria-label');
  if(viewGuide)canvas.setAttribute('aria-label',viewGuide+' 双击秒表或参照屏近看；若热端栏显示提示，双点刻度环近看，再双点或回全景返回。');
  if(typeof E.thermalColor==='function')e['heat-scale'].style.setProperty('--thermal-scale','linear-gradient(90deg,'+Array.from({length:7},(_,i)=>E.thermalColor(20+i*10)).join(',')+')');
  controls(true);labels();install();
})();
