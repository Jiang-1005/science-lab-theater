(() => {
  'use strict';
  const {PendulumPeriodCore:C,PendulumPeriodEvidence:E,PendulumPeriodStage:G}=globalThis;
  const ids='pendulum-canvas pendulum-viewport pendulum-diagram view-tools length-a length-b mass-a mass-b length-a-value length-b-value mass-a-value mass-b-value clock-a clock-b laps-a laps-b period-a period-b meter-a meter-b pendulum-note run reset speed view-front view-top zoom-out zoom-in other-conditions swap-bobs release-angle finite-release angle-a-label angle-a angle-a-value angle-b-label angle-b angle-b-value'.split(' ');
  const e=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const canvas=e['pendulum-canvas'],viewport=e['pendulum-viewport'],diagram=e['pendulum-diagram'],tools=e['view-tools'],note=e['pendulum-note'];
  if(!C||!E||!canvas||!viewport||!e.run){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const tau=Math.PI*2,wrap=a=>((a%tau)+tau)%tau,inc=Math.PI/12;
  const front={yaw:-.18,pitch:.27,zoom:1,...G?.FRONT_VIEW};
  const inputs=[['length-a','lengthA','m'],['length-b','lengthB','m'],['mass-a','massA','kg'],['mass-b','massB','kg']];
  const title='同向经过最低点，才算一次完整摆动。';
  const finite=()=>solution.model.kind==='ideal-finite-angle';
  const solveFor=(params,prior=solution,angleB=prior.b.angleDeg)=>prior.model.kind==='ideal-finite-angle'?
    C.solveIndependent(params,prior.a.angleDeg,angleB):C.solve(params);
  let camera={...front},view='front',solution=C.solve(C.DEFAULTS),frame=C.sample(solution,0),stage=null,retained=null,drag=null;
  let simTime=0,speed=1,running=false,next=null,last=null,presented=false,pageAway=false;
  let contextEpoch=0,restoreWanted=false,angleDetail=false,angleStation='B',angleReturn=null;
  let nativePending=false,nativeRetry=null,nativeBudget=0;
  const angleView=document.getElementById('view-b-angle'),angleViewA=document.getElementById('view-a-angle'),signedA=document.getElementById('pendulum-a-signed'),signedReading=document.getElementById('pendulum-b-signed');
  function presentAngle(f){
    // Use the same presented bob displacements as the rods, never the settings.
    for(const [el,bob] of [[signedA,f?.a],[signedReading,f?.b]]){
      if(!el||!bob||!Number.isFinite(bob.xM)||!Number.isFinite(bob.downM)||!(bob.downM>0))continue;
      const ticks=Math.atan2(bob.xM,bob.downM)*1800/Math.PI,d=Math.round(ticks)/10;
      // The signed readout keeps the actual side of the lowest point even
      // when its magnitude rounds to zero at a tenth of a degree. A true
      // zero remains 0.0°, including the exact counted gate.
      const nearZero=ticks!==0&&Math.abs(ticks)<.5;
      set(el,nearZero?(ticks>0?'+':'−')+'＜0.05°':ticks===-.5?'−0.05°':(d>0?'+':d<0?'−':'')+Math.abs(d).toFixed(1)+'°');
    }
  }
  const set=(el,s)=>{s=String(s??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,s)=>{s=String(s??'');if(el.dataset[k]!==s)el.dataset[k]=s;};

  let releaseHold=null,lengthHold=null,swapReceipt=null,swapPress=null;
  const swap=e['swap-bobs'],swapFold=e['other-conditions'];
  function swapKind(){
    if(solution.params.massA!==solution.params.massB)return 'mass';
    if(solution.paramsExact.massA===solution.paramsExact.massB&&solution.params.lengthA!==solution.params.lengthB&&
      (!finite()||solution.a.angleDeg===solution.b.angleDeg))return 'length';
    return null;
  }
  function swapOffered(){
    return !running&&!pageAway&&!document.hidden&&document.hasFocus?.()!==false&&!lengthHold&&!releaseHold&&!drag&&
      Boolean(swapKind())&&(!stage||!angleDetail&&camera.zoom<=1);
  }
  function swapReady(){
    const t=swapReceipt;if(!swapOffered()||!swapFold.open||!t||t.solution!==solution||t.frame!==frame||
      t.stage!==stage||t.camera!==camera||t.view!==view||t.kind!==swapKind()||!drawable())return false;
    const surface=stage?canvas:diagram,b=surface.getBoundingClientRect(),css=globalThis.getComputedStyle?.(surface);
    if(t.surface!==surface||[b.left,b.top,b.width,b.height].some((x,i)=>!Number.isFinite(x)||x!==t.box[i])||
      css?.display==='none'||['hidden','collapse'].includes(css?.visibility??surface.style.visibility)||Number(css?.opacity??1)===0)return false;
    if(stage){const s=stage.stageState;return presented&&!nativePending&&s?.ready===true&&s.frameTime===frame.t&&
      stage.project('A')?.visible===true&&stage.project('B')?.visible===true;}
    return viewport.dataset.renderMode==='2d'&&!diagram.hidden&&diagram.innerHTML.includes('data-pendulum-evidence="ready"');
  }
  function syncSwap(){
    if(!swap)return;
    const hidden=!swapOffered(),disabled=hidden||!swapReady();
    if(swap.hidden!==hidden)swap.hidden=hidden;if(swap.disabled!==disabled)swap.disabled=disabled;
    const length=swapKind()==='length',reset=simTime>0;
    const explanation=length?'互换 A/B 摆长，保留摆球质量和释放角':'互换 A/B 摆球质量，保留摆长和释放角';
    const label=reset?explanation+'，当前计时归零，不自动开始':explanation;
    const title=length?'两球完整入镜时互换两个摆长；保留摆球质量和释放角，新一轮计时从零开始':'只互换两个摆球的质量；保留摆长和释放角，新一轮计时从零开始';
    set(swap,(length?'互换摆长':'互换摆球')+(reset?' · 计时归零':''));
    if(swap.getAttribute('aria-label')!==label)swap.setAttribute('aria-label',label);
    if(swap.getAttribute('title')!==title)swap.setAttribute('title',title);
  }
  function stampSwap(){
    if(running||pageAway||document.hidden||!swapKind()){swapReceipt=null;syncSwap();return;}
    const surface=stage?canvas:diagram,b=surface.getBoundingClientRect();
    swapReceipt={solution,frame,stage,camera,view,kind:swapKind(),surface,box:[b.left,b.top,b.width,b.height]};syncSwap();
  }
  function abortLength(redraw=false){
    const a=lengthHold;if(!a)return;
    lengthHold=null;if(a.raf!=null)cancelAnimationFrame(a.raf);
    try{if(canvas.hasPointerCapture?.(a.id))canvas.releasePointerCapture(a.id);}catch(_){}
    updateControls(true);labels();if(redraw)render();
  }
  function beginLength(p){
    if(lengthHold){if(lengthHold.id!==p.pointerId)abortLength(true);return true;}
    if(releaseHold)return false;
    if(running||simTime!==0||p.isPrimary!==true||p.buttons!==1||p.button!==0||p.ctrlKey||p.altKey||p.metaKey||
      !Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp))return false;
    const pick=stage.openLengthSlide?.(solution,p.clientX,p.clientY);if(!pick)return false;
    try{canvas.setPointerCapture(p.pointerId);if(!canvas.hasPointerCapture(p.pointerId))return false;}catch(_){return false;}
    lengthHold={id:p.pointerId,kind:p.pointerType,start:solution,preview:solution,frame,track:pick,t:p.timeStamp,
      x:p.clientX,y:p.clientY,want:pick.first,stage,raf:null,moved:false};
    canvas.focus?.({preventScroll:true});p.preventDefault();return true;
  }
  function previewLength(a){
    if(lengthHold!==a||a.preview.params[a.track.key]===a.want)return;
    const next=a.want===a.track.first?a.start:solveFor({...a.start.paramsExact,[a.track.key]:a.want},a.start);
    if(!next.ok){abortLength(true);return;}
    a.preview=next;a.frame=C.sample(next,0);updateControls(true);
    if(!render()||a.track.lengthAt(a.x,a.y)===null){abortLength(true);return;}
    for(const k of ['a','b']){
      attr(e['meter-'+k],'x',a.frame[k].xM);attr(e['meter-'+k],'down',a.frame[k].downM);
    }
    set(note,a.track.id+' 摆长 '+a.want.toFixed(2)+' m；松开设定，点开始计时。');
  }
  function validSetupPacket(a,p,up){
    const valid=(s,terminal)=>s&&s.pointerId===a.id&&s.pointerType===a.kind&&s.isPrimary===true&&
      Number.isFinite(s.timeStamp)&&s.timeStamp>=a.t&&s.timeStamp<=p.timeStamp&&
      Number.isFinite(s.clientX)&&Number.isFinite(s.clientY)&&!s.ctrlKey&&!s.altKey&&!s.metaKey&&
      (terminal?s.buttons===0&&s.button===0:s.buttons===1&&[-1,0].includes(s.button));
    if(!valid(p,up))return false;
    let history;
    try{history=typeof p.getCoalescedEvents==='function'?p.getCoalescedEvents():[];}catch(_){return false;}
    if(!Array.isArray(history))return false;
    let stamp=a.t;
    for(let i=0;i<history.length;i++){
      const s=history[i],terminal=up&&i===history.length-1&&s?.timeStamp===p.timeStamp&&
        s.clientX===p.clientX&&s.clientY===p.clientY&&s.button===0&&s.buttons===0;
      if(!valid(s,terminal)||s.timeStamp<stamp)return false;
      stamp=s.timeStamp;
    }
    return true;
  }
  function moveLength(p,up){
    const a=lengthHold;if(!a||a.id!==p.pointerId)return;
    if(a.stage!==stage||a.start!==solution||!presented||!drawable()||simTime!==0||running||
      !canvas.hasPointerCapture?.(a.id)||!validSetupPacket(a,p,up)){abortLength(true);return;}
    const seen=a.preview.params[a.track.key],heldStop=a.moved&&a.want===seen&&(seen===.2||seen===1.2)?seen:null;
    const length=a.track.lengthAt(p.clientX,p.clientY,heldStop);if(length===null){abortLength(true);return;}
    a.t=p.timeStamp;
    const travel=Math.hypot(p.clientX-a.x,p.clientY-a.y);
    if(a.moved||(length!==a.track.first&&travel>=(a.kind==='touch'?1:.6))){a.moved=true;a.want=length;}
    p.preventDefault();
    if(up){
      if(a.raf!=null)cancelAnimationFrame(a.raf);a.raf=null;previewLength(a);if(lengthHold!==a)return;
      const next=a.preview,pose=a.frame;abortLength();if(next!==solution)angleReturn=null;solution=next;frame=pose;updateControls(true);labels();render();
    }else if(a.raf==null&&a.preview.params[a.track.key]!==a.want){
      a.raf=requestAnimationFrame(()=>{a.raf=null;if(lengthHold===a){if(a.track.lengthAt(p.clientX,p.clientY)===null)abortLength(true);else previewLength(a);}});
    }
  }
  function abortRelease(redraw=false){
    abortLength(redraw);
    const a=releaseHold;if(!a)return;
    releaseHold=null;if(a.raf!=null)cancelAnimationFrame(a.raf);
    try{if(canvas.hasPointerCapture?.(a.id))canvas.releasePointerCapture(a.id);}catch(_){}
    e['angle-'+a.key].value=String(solution[a.key].angleDeg??a.start[a.key].angleDeg);updateControls(false);labels();if(redraw)render();
  }
  function beginRelease(p){
    if(releaseHold){if(releaseHold.id!==p.pointerId)abortRelease(true);return true;}
    if(running||simTime!==0||!finite()||p.isPrimary!==true||p.buttons!==1||p.button!==0||
      p.ctrlKey||p.altKey||p.metaKey||!Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp))return false;
    const pick=stage.openBobRelease?.(solution,p.clientX,p.clientY,p.pointerType==='touch');if(!pick)return false;
    try{canvas.setPointerCapture(p.pointerId);if(!canvas.hasPointerCapture(p.pointerId))return false;}catch(_){return false;}
    const key=pick.id==='A'?'a':'b';
    releaseHold={id:p.pointerId,kind:p.pointerType,start:solution,preview:solution,frame,track:pick,t:p.timeStamp,key,
      x:p.clientX,y:p.clientY,want:solution[key].angleDeg,stage,raf:null,moved:false};
    canvas.focus?.({preventScroll:true});p.preventDefault();return true;
  }
  function previewRelease(a){
    if(releaseHold!==a||a.preview[a.key].angleDeg===a.want)return;
    const next=a.want===a.start[a.key].angleDeg?a.start:a.key==='a'?
      C.solveIndependent(a.start.paramsExact,a.want,a.start.b.angleDeg):solveFor(a.start.paramsExact,a.start,a.want);
    if(!next.ok){abortRelease(true);return;}
    a.preview=next;a.frame=C.sample(next,0);e['angle-'+a.key].value=String(a.want);updateControls(false);
    if(!render()||a.track.angleAt(a.x,a.y)===null){abortRelease(true);return;}
    attr(e['meter-'+a.key],'x',a.frame[a.key].xM);attr(e['meter-'+a.key],'down',a.frame[a.key].downM);
    set(note,'A '+next.a.angleDeg+'°、B '+next.b.angleDeg+'°；松开设定，点开始计时。');
  }
  function moveRelease(p,up){
    const a=releaseHold;if(!a||a.id!==p.pointerId)return;
    if(a.stage!==stage||a.start!==solution||!presented||!drawable()||simTime!==0||running||
      !canvas.hasPointerCapture?.(a.id)||!validSetupPacket(a,p,up)){abortRelease(true);return;}
    const theta=a.track.angleAt(p.clientX,p.clientY);if(theta===null){abortRelease(true);return;}
    a.t=p.timeStamp;
    const travel=Math.hypot(p.clientX-a.x,p.clientY-a.y);
    // The real close-up pointer moves about two CSS pixels per division on
    // the narrow stage. Use its angular detent too; don't lower the ball's slop.
    const intentional=a.track.dialHandle?travel>=.85&&Math.abs(theta-a.track.first)>=.55:travel>=(a.kind==='touch'?2.5:1.25);
    if(a.moved||intentional){
      a.moved=true;a.want=Math.min(15,Math.max(5,Math.round(a.start[a.key].angleDeg+theta-a.track.first)));
    }
    p.preventDefault();
    if(up){
      if(a.raf!=null)cancelAnimationFrame(a.raf);a.raf=null;previewRelease(a);if(releaseHold!==a)return;
      const next=a.preview,pose=a.frame;abortRelease();if(next!==solution)angleReturn=null;solution=next;frame=pose;updateControls(true);labels();render();
    }else if(a.raf==null&&a.preview[a.key].angleDeg!==a.want){
      a.raf=requestAnimationFrame(()=>{a.raf=null;if(releaseHold===a){if(a.track.angleAt(p.clientX,p.clientY)===null)abortRelease(true);else previewRelease(a);}});
    }
  }
  function updateControls(entered){
    for(const [id,key,u] of inputs){
      const x=(lengthHold?.preview||solution).params[key];
      if(entered)e[id].value=String(x);
      set(e[id+'-value'],x.toFixed(2)+' '+u);
      e[id].setAttribute('aria-valuetext',x.toFixed(2)+(u==='m'?' 米':' 千克'));
    }
    if(entered)e['release-angle'].value=finite()?'finite':'small';
    if(angleViewA)angleViewA.hidden=!finite();tools.dataset.finite=String(finite());
    const angleA=finite()?(releaseHold?.preview||solution).a.angleDeg:e['angle-a'].valueAsNumber,
      degrees=finite()?(releaseHold?.preview||solution).b.angleDeg:e['angle-b'].valueAsNumber;
    for(const [k,n] of [['a',angleA],['b',degrees]]){
      if(entered&&finite())e['angle-'+k].value=String(n);
      e['angle-'+k+'-label'].hidden=e['angle-'+k].hidden=!finite();
      set(e['angle-'+k+'-value'],n+'°');e['angle-'+k].setAttribute('aria-valuetext',n+' 度');
    }
    set(e['finite-release'],'A '+angleA+'° / B '+degrees+'°（有限角度）');
    set(e.run,running?'暂停':simTime?'继续':'开始计时');
    set(e.speed,speed+'×');
    e.speed.setAttribute('aria-pressed',String(speed===4));
    e.speed.setAttribute('aria-label','播放速度：'+speed+' 倍');
    attr(viewport,'running',running);attr(viewport,'speed',speed);syncSwap();
  }
  function labels(){
    const values=E.reading(solution,frame);
    for(const k of ['a','b']){
      const f=frame[k],m=e['meter-'+k];
      set(e['clock-'+k],values[k]);set(e['laps-'+k],f.count+'/10');
      // Report the completed ten-swing measurement, never a predicted period before timing.
      const mean=e['period-'+k],ready=f.done&&values[k]!=='—';
      set(mean,ready?'周期 '+(f.elapsedSec/f.count).toFixed(3)+' 秒':'');
      if(mean.hidden===ready)mean.hidden=!ready;
      for(const [key,v] of Object.entries({started:f.started,done:f.done,count:f.count,elapsed:f.elapsedSec,x:f.xM,down:f.downM}))attr(m,key,v);
    }
    attr(viewport,'time',simTime);
    const both=frame.a.done&&frame.b.done;
    if(both){
      const observed=frame.b.elapsedSec/frame.a.elapsedSec;
      const tilted=finite()&&solution.b.angleDeg!==solution.a.angleDeg;
      if(tilted&&solution.a.length===solution.b.length){
        // Compare exactly what the class can read on the two 0.01 s timers.
        const gap=Math.round(Number(values.b)*100)-Math.round(Number(values.a)*100);
        set(note,gap?'等摆长，'+(gap>0?'B 的十次计时读数比 A 多 ':'A 的十次计时读数比 B 多 ')+(Math.abs(gap)/100).toFixed(2)+' 秒。':'两表读数相同，实际模拟差值小于 0.01 秒。');
      }
      else if(tilted)set(note,'摆长和释放角都不同，不能只归因于释放角。');
      else if(Math.abs(observed-1)<1e-10)set(note,'同摆长，十次计时相同。');
      else if(Number(observed.toFixed(2))===1){
        const gap=Math.round(Number(values.b)*100)-Math.round(Number(values.a)*100);
        set(note,gap?'两表相差 '+(Math.abs(gap)/100).toFixed(2)+' 秒，'+(gap>0?'B':'A')+' 的十次用时较长。':
          '两表读数相同，实际模拟差值小于 0.01 秒。');
      }
      else set(note,'B 的十次用时约为 A 的 '+Number(observed.toFixed(2))+' 倍。');
    } else if(simTime>0&&!frame.a.started&&!frame.b.started)set(note,'等第一次同向过线，计时从零开始。');
    else set(note,finite()&&solution.b.angleDeg!==solution.a.angleDeg?'A '+solution.a.angleDeg+'°、B '+solution.b.angleDeg+'°；比较振幅时，先设相同摆长。':title);
  }
  function flatten(){
    const html=E.renderDiagram(solution,frame);diagram.innerHTML=html;
    const b=diagram.getBoundingClientRect(),css=globalThis.getComputedStyle?.(diagram),visibility=css?.visibility??diagram.style.visibility;
    return html.includes('data-pendulum-evidence="ready"')&&!document.hidden&&!diagram.hidden&&
      visibility!=='hidden'&&visibility!=='collapse'&&css?.display!=='none'&&css?.opacity!=='0'&&
      Number.isFinite(b.width)&&Number.isFinite(b.height)&&b.width>0&&b.height>0;
  }
  function cancelNativeRetry(){if(nativeRetry!==null){cancelAnimationFrame(nativeRetry);nativeRetry=null;}}
  function retryNative(){
    // The running clock already requests its next frame. A paused setup
    // also deserves a short recovery opportunity, never a permanent loop.
    if(!nativePending||!stage||running||pageAway||document.hidden||nativeRetry!==null||nativeBudget<=0)return;
    nativeRetry=requestAnimationFrame(()=>{
      nativeRetry=null;if(!nativePending||!stage||running||pageAway||document.hidden)return;
      nativeBudget--;render();
    });
  }
  function clearNativePending(){nativePending=false;nativeBudget=0;cancelNativeRetry();canvas.style.visibility='';}
  function pendingDiagram(){
    // Never leave a stale native bob under newly advancing readouts. The
    // original current SVG can count only if its actual surface is visible.
    presented=false;swapReceipt=null;angleReturn=null;abortRelease();if(drag)releaseOrbitPointer(drag.id);syncSwap();
    if(!nativePending){nativePending=true;nativeBudget=8;}
    if(document.activeElement===canvas||tools.contains(document.activeElement))e.run.focus();
    canvas.style.visibility='hidden';canvas.tabIndex=-1;tools.hidden=true;diagram.hidden=false;
    if(!flatten()){
      diagram.hidden=true;attr(viewport,'renderMode','pending');last=null;retryNative();return false;
    }
    attr(viewport,'renderMode','2d');presentAngle(frame);retryNative();return true;
  }
  function drawable(){
    const surface=stage?canvas:diagram;
    if(pageAway||document.hidden||surface.hidden)return false;
    // Use CSS size, not a possibly stale drawing buffer. The Three stage
    // deliberately skips dimensions below 30px without losing its context.
    const b=surface.getBoundingClientRect();
    if(!Number.isFinite(b.width)||!Number.isFinite(b.height))return false;
    return stage?b.width>=30&&b.height>=30:b.width>0&&b.height>0;
  }
  function losePresentation(){
    last=null;presented=false;swapReceipt=null;angleReturn=null;cancelNativeRetry();abortRelease();
    if(drag)releaseOrbitPointer(drag.id);syncSwap();
  }
  function fallback(keep=false){
    const old=stage;stage=null;presented=false;angleReturn=null;clearNativePending();abortRelease();
    if(drag)releaseOrbitPointer(drag.id);
    if(old){if(keep)retained=old;else try{old.dispose();}catch(_){}}
    if(document.activeElement===canvas||tools.contains(document.activeElement))e.run.focus();
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diagram.hidden=false;
    attr(viewport,'renderMode','2d');return render();
  }
  function render(bookmark=false){
    swapReceipt=null;
    if(!drawable()){losePresentation();return false;}
    if(!stage){if(!flatten()){syncSwap();return false;}presentAngle(frame);stampSwap();return true;}
    try{
      const active=stage,ok=active.render(lengthHold?.preview||releaseHold?.preview||solution,lengthHold?.frame||releaseHold?.frame||frame,{...camera,allowCrop:camera.zoom>1,angleDetail,...(bookmark===true?{bookmarkProbe:true}:{}),...(angleDetail&&angleStation==='A'?{angleStation:'A'}:{})});
      if(stage!==active)return !stage&&drawable();
      if(ok===false)return fallback();
      if(ok!==true)return pendingDiagram();
      if(nativePending){clearNativePending();canvas.tabIndex=0;diagram.hidden=true;tools.hidden=false;attr(viewport,'renderMode','3d');}
      presented=true;presentAngle(lengthHold?.frame||releaseHold?.frame||frame);
      for(const k of ['yaw','pitch','zoom'])attr(canvas,k,camera[k]);
      stampSwap();return true;
    }catch(_){return fallback();}
  }
  function install(){
    if(!G?.createStage){fallback();return;}
    canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||G.createStage(canvas,{onError:()=>fallback()});}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=false;diagram.hidden=true;attr(viewport,'renderMode','3d');render();
  }
  function fixed(next,zoom=true,keepBookmark=false){
    if(!keepBookmark)angleReturn=null;
    abortRelease();
    // Home or a named view is a new camera transaction. A finger held
    // during that choice must not drag the newly selected view on its
    // delayed move/release; a fresh pointerdown still owns ordinary orbit.
    if(drag)releaseOrbitPointer(drag.id);
    camera={...front,zoom:zoom?camera.zoom:front.zoom};
    angleDetail=next==='angle'||next==='angle-a';angleStation=next==='angle-a'?'A':'B';
    if(angleDetail)camera={yaw:0,pitch:0,zoom:1};
    if(next==='top')camera.pitch=Math.PI/2;
    pressed(next);render();
  }
  const bookmarkSurface=()=>{const b=canvas.getBoundingClientRect();return [b.left,b.top,b.width,b.height];};
  const sameBookmarkSurface=back=>{const box=bookmarkSurface();return back.box.every((n,i)=>Number.isFinite(n)&&n===box[i]);};
  function visibleBookmarkPair(owner){try{return owner?.bookmarkPairVisible?.(solution,frame)===true;}catch(_){return false;}}
  function rememberAngleReturn(){
    if(angleDetail||!stage||!presented||nativePending||!drawable()||camera.zoom>1||lengthHold||releaseHold||drag)return null;
    const back={stage,solution,view,pose:{...camera},box:bookmarkSurface()},oldFrame=frame,oldCamera=camera;
    // One fresh real submission of the original whole pose, without
    // advancing the clock or granting any new measurement/grip authority.
    return render(true)&&stage===back.stage&&solution===back.solution&&frame===oldFrame&&camera===oldCamera&&view===back.view&&!angleDetail&&presented&&drawable()&&
      !nativePending&&sameBookmarkSurface(back)&&visibleBookmarkPair(stage)?back:null;
  }
  function leaveAngle(){
    const back=angleReturn;angleReturn=null;
    if(!back||back.stage!==stage||back.solution!==solution||!presented||nativePending||!drawable()||
      !sameBookmarkSurface(back)||lengthHold||releaseHold||drag){fixed('front',false);return;}
    abortRelease();camera={...back.pose};angleDetail=false;angleStation='B';pressed(back.view);
    // The old camera is just a bookmark. Validate the actual CURRENT pair
    // in that pose, including if its clock ran during the close view.
    if(!render(true)||stage!==back.stage||!presented||nativePending||!visibleBookmarkPair(stage))fixed('front',false);
  }
  function angleViewTo(next){
    if(angleDetail&&(next==='angle-a')===(angleStation==='A')){leaveAngle();return;}
    if(!angleDetail){
      const owner=stage,old=solution,pose=camera,name=view;
      angleReturn=rememberAngleReturn();
      if(stage!==owner||solution!==old||camera!==pose||view!==name||pageAway||document.hidden)return;
    }
    fixed(next,false,true);
  }
  function pressed(v){view=v;angleView?.setAttribute('aria-pressed',String(angleDetail&&angleStation==='B'));angleViewA?.setAttribute('aria-pressed',String(angleDetail&&angleStation==='A'));e['view-front'].setAttribute('aria-pressed',String(v==='front'));e['view-top'].setAttribute('aria-pressed',String(v==='top'));}
  function orbit(x,y){if(!stage)return;abortRelease();camera={...camera,yaw:wrap(camera.yaw+x),pitch:wrap(camera.pitch+y)};pressed(angleDetail?(angleStation==='A'?'angle-a':'angle'):'orbit');render();}
  function zoom(n){if(!stage)return;abortRelease();camera={...camera,zoom:Math.min(1.55,Math.max(.7,Math.round((camera.zoom+n)*100)/100))};render();}
  // Absolute elapsed simulation time resides here, independent of the draw count.
  // A drawable interval consumes time once; speed changes apply only to the remaining elapsed time.
  function advance(stamp){
    if(last!==null&&stamp>=last)simTime+=(stamp-last)*speed/1000;
    if(last===null||stamp>=last)last=stamp;
    frame=C.sample(solution,simTime);
  }
  function observe(stamp){
    if(!drawable()){losePresentation();return false;}
    const time=simTime,previous=frame;
    advance(stamp);
    // Do not admit a timer sample if neither the native nor fallback
    // apparatus could present it. The next valid frame restarts the clock
    // from this exact displayed pair, without spending hidden wall time.
    if(render())return true;
    simTime=time;frame=previous;last=null;return false;
  }
  function tick(stamp){
    next=null;if(!running)return;
    if(observe(stamp))labels();
    queue();
  }
  function queue(){if(running&&next===null)next=requestAnimationFrame(tick);}
  function halt(){
    // Hold the last presented pair; no unseen gate crossing on pause.
    running=false;last=null;if(next!==null){cancelAnimationFrame(next);next=null;}
  }
  function start(){running=true;last=drawable()?performance.now():null;queue();}
  e.run.addEventListener('click',()=>{
    if(pageAway||document.hidden)return;
    abortRelease();
    if(running)halt();else start();updateControls(false);labels();render();
  });
  e.speed.addEventListener('click',()=>{
    if(pageAway||document.hidden)return;
    abortRelease();
    if(running)observe(performance.now());else render();
    speed=speed===1?4:1;updateControls(false);labels();
  });
  for(const [id,key] of inputs)e[id].addEventListener('input',()=>{
    const entered=e[id].value;abortRelease();const v=solveFor({...solution.params,[key]:entered});
    if(!v.ok){e[id].value=String(solution.params[key]);return;}
    angleReturn=null;halt();solution=v;simTime=0;frame=C.sample(solution,0);
    // Editing creates a new unmeasured setup; a model never joins data across setups.
    updateControls(true);labels();render();
  });
  // Exchange one actual setup variable in one solve and one new presented
  // pair. Identical masses and release angles allow the length/location
  // control comparison. Different masses keep the existing bob exchange.
  // No old timing is retained as if it belonged to the new setup.
  function exchangeBobs(){
    if(!swapReady())return false;
    const kind=swapKind(),old={solution,frame,simTime,stage},p=solution.paramsExact;
    const q=solveFor(kind==='length'?{...p,lengthA:p.lengthB,lengthB:p.lengthA}:{...p,massA:p.massB,massB:p.massA},solution);
    if(!q.ok)return false;
    // The new length action requires the existing view-only proof of both
    // real bobs in the same native scene, before and after the setup change.
    // A genuinely visible flat diagram still uses its original surface gate.
    const checkPair=kind==='length'&&Boolean(old.stage),pose=camera,station=view;
    if(checkPair&&(!render(true)||stage!==old.stage||solution!==old.solution||frame!==old.frame||
      camera!==pose||view!==station||!swapReady()||!visibleBookmarkPair(stage))){
      // Preserve the original setup, recovering its ordinary image once if
      // this actual preflight was incomplete. Never retry the exchange.
      if(stage===old.stage&&solution===old.solution&&frame===old.frame&&camera===pose&&view===station)render();
      return false;
    }
    angleReturn=null;halt();solution=q;simTime=0;frame=C.sample(q,0);
    if(!render(checkPair)||stage!==old.stage||swapKind()!==kind||!swapReady()||
      checkPair&&(camera!==pose||view!==station||!visibleBookmarkPair(stage))){
      solution=old.solution;frame=old.frame;simTime=old.simTime;
      updateControls(true);labels();render();return false;
    }
    updateControls(true);labels();return true;
  }
  const retireSwap=()=>{swapPress=null;};
  swapFold.addEventListener('toggle',()=>{retireSwap();syncSwap();});
  swap.addEventListener('pointerdown',p=>{
    retireSwap();if(!swapReady()||p.isPrimary!==true||p.buttons!==1||p.button!==0||p.ctrlKey||p.altKey||p.metaKey||
      !Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp)||!Number.isFinite(p.clientX)||!Number.isFinite(p.clientY))return;
    swapPress={via:'pointer',receipt:swapReceipt,id:p.pointerId,kind:p.pointerType,t:p.timeStamp,up:false};
  });
  function swapPacket(p,up){
    const a=swapPress;if(a?.via!=='pointer')return;
    if(!swapReady()||a.receipt!==swapReceipt||!validSetupPacket(a,p,up)){retireSwap();return;}
    a.t=p.timeStamp;a.up=up;
  }
  swap.addEventListener('pointermove',p=>swapPacket(p,false));
  swap.addEventListener('pointerup',p=>swapPacket(p,true));
  for(const k of ['pointercancel','blur'])swap.addEventListener(k,retireSwap);
  for(const k of ['pointerleave','lostpointercapture'])swap.addEventListener(k,()=>{if(!swapPress?.up)retireSwap();});
  document.addEventListener('pointerdown',p=>{if(swapPress?.via==='pointer'&&p.pointerId!==swapPress.id)retireSwap();},true);
  swap.addEventListener('keydown',ev=>{
    if(ev.key!=='Enter'&&ev.key!==' ')return;
    if(ev.repeat||ev.ctrlKey||ev.altKey||ev.metaKey){retireSwap();ev.preventDefault();return;}
    swapPress=swapReady()?{via:'key',receipt:swapReceipt}:null;
  });
  swap.addEventListener('click',ev=>{
    const a=swapPress;retireSwap();
    if(ev.ctrlKey||ev.altKey||ev.metaKey||!swapReady()||a&&a.receipt!==swapReceipt)return;
    if(a?.via==='pointer'&&!a.up||(ev.detail??0)>0&&(!a||a.via!=='pointer'||ev.detail!==1))return;
    exchangeBobs();
  });
  function setAngles(event){
    const enabled=e['release-angle'].value==='finite',
      angleA=releaseHold&&event?.target!==e['angle-a']?solution.a.angleDeg:e['angle-a'].valueAsNumber,
      angleB=releaseHold&&event?.target!==e['angle-b']?solution.b.angleDeg:e['angle-b'].valueAsNumber;abortRelease();
    const v=enabled?C.solveIndependent({...solution.params},angleA,angleB):C.solve({...solution.params});
    if(!v.ok){e['angle-a'].value=String(solution.a.angleDeg??5);e['angle-b'].value=String(solution.b.angleDeg??15);updateControls(true);return;}
    angleReturn=null;halt();solution=v;simTime=0;frame=C.sample(solution,0);
    updateControls(true);labels();
    if(!enabled&&angleDetail&&angleStation==='A'){fixed('front',false);return;}
    render();
  }
  e['release-angle'].addEventListener('change',setAngles);
  for(const k of ['a','b'])e['angle-'+k].addEventListener('input',event=>{if(finite())setAngles(event);});
  e.reset.addEventListener('click',()=>{
    abortRelease();
    // A drag from the previous trial no longer owns the reset view.
    if(drag)releaseOrbitPointer(drag.id);
    e['angle-a'].value='5';e['angle-b'].value='15';
    halt();solution=C.solve(C.DEFAULTS);simTime=0;speed=1;frame=C.sample(solution,0);
    e['other-conditions'].open=false;updateControls(true);labels();fixed('front',false);
  });
  angleView?.addEventListener('click',()=>angleViewTo('angle'));
  angleViewA?.addEventListener('click',()=>{if(finite())angleViewTo('angle-a');});
  e['view-front'].addEventListener('click',()=>fixed('front',false));
  e['view-top'].addEventListener('click',()=>fixed('top'));
  e['zoom-in'].addEventListener('click',()=>zoom(.15));e['zoom-out'].addEventListener('click',()=>zoom(-.15));
  // The small-angle ball can reveal its existing mass control. Ordinary
  // drag ownership and the finite-angle/length transactions take priority.
  function massReady(){
    const css=globalThis.getComputedStyle?.(canvas);
    return !!stage&&presented&&!nativePending&&!running&&simTime===0&&!finite()&&!angleDetail&&
      !lengthHold&&!releaseHold&&!pageAway&&!document.hidden&&document.hasFocus?.()!==false&&drawable()&&
      css?.display!=='none'&&!['hidden','collapse'].includes(css?.visibility??canvas.style.visibility)&&Number(css?.opacity??1)!==0;
  }
  function massLease(p){
    if(!massReady()||p.isPrimary!==true||p.buttons!==1||p.button!==0||
      !['mouse','pen','touch'].includes(p.pointerType)||p.ctrlKey||p.metaKey||p.altKey||p.shiftKey||
      ![p.pointerId,p.timeStamp,p.clientX,p.clientY].every(Number.isFinite)||
      document.elementFromPoint?.(p.clientX,p.clientY)!==canvas)return null;
    const owner=stage,start=solution,before=frame,eye=camera,mode=view,x=p.clientX,y=p.clientY;
    const hit=owner.bobMassTargetAt?.(start,before,x,y);
    if(!hit||!render(true)||!massReady()||stage!==owner||solution!==start||frame!==before||camera!==eye||view!==mode||
      owner.bobMassTargetAt?.(start,before,x,y,true)!==hit)return null;
    return {owner,start,before,eye,mode,hit,id:p.pointerId,kind:p.pointerType,t:p.timeStamp,first:p.timeStamp,x,y};
  }
  function massSample(a,p,up){
    if(!a||!massReady()||a.owner!==stage||a.start!==solution||a.before!==frame||a.eye!==camera||a.mode!==view||
      p.timeStamp-a.first>450||!canvas.hasPointerCapture?.(a.id)||!validSetupPacket(a,p,up))return false;
    let samples;
    try{samples=p.getCoalescedEvents?.()??[];}catch(_){return false;}
    if(!Array.isArray(samples)||[...samples,p].some(s=>!s||s.shiftKey||!Number.isFinite(s.clientX)||!Number.isFinite(s.clientY)||
      Math.hypot(s.clientX-a.x,s.clientY-a.y)>=4))return false;
    a.t=p.timeStamp;return true;
  }
  function selectedMassControl(p){
    const a=drag?.mass;
    if(!a||drag.moved||!massSample(a,p,true)||document.elementFromPoint?.(p.clientX,p.clientY)!==canvas||
      a.owner.bobMassTargetAt?.(a.start,a.before,p.clientX,p.clientY,true)!==a.hit)return null;
    return e['mass-'+a.hit.toLowerCase()];
  }
  function retireMassTap(){if(drag)drag.mass=null;}
  document.addEventListener('pointerdown',p=>{if(drag?.mass&&p.pointerId!==drag.id)retireMassTap();},true);
  canvas.addEventListener('pointerdown',p=>{
    if(drag){if(p.pointerId!==drag.id)retireMassTap();return;}
    if(!stage||!presented||!drawable())return;
    if(beginLength(p)||beginRelease(p)){syncSwap();return;}
    if(!p.isPrimary||p.button!==0)return;
    const mass=massLease(p);
    if(!stage||!presented||!drawable())return;
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:false,mass};syncSwap();
    try{canvas.setPointerCapture(p.pointerId);if(!canvas.hasPointerCapture?.(p.pointerId))retireMassTap();}catch(_){retireMassTap();}
  });
  function releaseOrbitPointer(id){
    if(drag?.id!==id)return;
    drag=null;syncSwap();
    try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  canvas.addEventListener('pointermove',p=>{
    if(lengthHold){moveLength(p,false);return;}
    if(releaseHold){moveRelease(p,false);return;}
    if(drag?.id!==p.pointerId)return;
    if(!drawable()){losePresentation();return;}
    // A secondary mouse button can keep the pointer active after the left
    // button has been released. Its movement no longer owns the orbit.
    if(p.pointerType==='mouse'&&Number.isFinite(p.buttons)&&!(p.buttons&1)){
      releaseOrbitPointer(p.pointerId);return;
    }
    if(drag.mass&&!massSample(drag.mass,p,false))retireMassTap();
    const x=p.clientX-drag.x,y=p.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<4)return;
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:true};
    orbit(-x*Math.PI/300,y*Math.PI/300);
  });
  for(const k of ['pointerup','pointercancel','lostpointercapture'])
    canvas.addEventListener(k,p=>{
      if(lengthHold?.id===p.pointerId){if(k==='pointerup')moveLength(p,true);else if(k!=='lostpointercapture'||!canvas.hasPointerCapture(p.pointerId))abortLength(true);}
      if(releaseHold?.id===p.pointerId){if(k==='pointerup')moveRelease(p,true);else if(k!=='lostpointercapture'||!canvas.hasPointerCapture(p.pointerId))abortRelease(true);}
      const input=k==='pointerup'?selectedMassControl(p):null;
      releaseOrbitPointer(p.pointerId);
      if(input){swapFold.open=true;syncSwap();input.focus();}
    });
  canvas.addEventListener('keydown',ev=>{
    if(ev.defaultPrevented||ev.isComposing||ev.altKey||ev.ctrlKey||ev.metaKey)return;
    if(!stage)return;
    retireMassTap();
    if((releaseHold||lengthHold)&&ev.key==='Escape'){abortRelease(true);ev.preventDefault();return;}
    const m={ArrowLeft:[-inc,0],ArrowRight:[inc,0],ArrowUp:[0,inc],ArrowDown:[0,-inc]};
    if(ev.key==='Escape'&&angleDetail){ev.preventDefault();leaveAngle();}
    else if(ev.key==='Home'){ev.preventDefault();fixed('front',false);}
    else if(m[ev.key]){ev.preventDefault();orbit(...m[ev.key]);}
    else if(['+','=','-'].includes(ev.key)){ev.preventDefault();zoom(ev.key==='-'?-.15:.15);}
  });
  canvas.addEventListener('webglcontextlost',ev=>{
    ev.preventDefault();contextEpoch++;restoreWanted=true;fallback(true);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!restoreWanted)return;
    restoreWanted=false;
    const epoch=contextEpoch;
    // Wait for Three's own restore listeners. A newer loss invalidates this
    // queued draw so it cannot discard or duplicate the retained scene.
    const resume=()=>{if(epoch===contextEpoch&&!stage)install();};
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(resume);else setTimeout(resume,0);
  });
  globalThis.addEventListener?.('blur',()=>{retireMassTap();retireSwap();abortRelease(true);syncSwap();});
  globalThis.addEventListener?.('focus',()=>syncSwap());
  // Scrolling moves the projected ruler without resizing the canvas. Retire
  // any grip in the old coordinates and submit the same pair at its new
  // position. Only the running clock may advance the measured frame.
  globalThis.addEventListener?.('scroll',()=>{
    if(pageAway||document.hidden)return;
    // Keep a held Space key tied to its old receipt until click rejects it.
    abortRelease();
    if(drag)releaseOrbitPointer(drag.id);
    if(angleReturn&&!sameBookmarkSurface(angleReturn))angleReturn=null;
    if(!running)render();
  },{passive:true});
  // Page navigation can precede a visibilitychange. Retire the current
  // measurement lease now, so an old timestamp cannot pay for the time
  // spent away (or a late callback before pageshow).
  globalThis.addEventListener?.('pagehide',()=>{
    pageAway=true;retireSwap();halt();losePresentation();updateControls(false);labels();
  });
  globalThis.addEventListener?.('pageshow',()=>{
    if(!pageAway)return;
    pageAway=false;render(); // The teacher explicitly chooses Continue.
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){retireMassTap();retireSwap();abortRelease();}
    if(document.hidden&&running){halt();updateControls(false);labels();}
    render();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(angleReturn&&!sameBookmarkSurface(angleReturn))angleReturn=null;render();}).observe(viewport);
  updateControls(true);labels();install();
})();
