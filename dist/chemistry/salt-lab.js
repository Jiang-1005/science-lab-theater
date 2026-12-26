(() => {
  'use strict';
  const C=globalThis.SaltCore,O=globalThis.OpticsOrbit,orbit=globalThis.BuoyancyOrbit;
  const id=k=>document.getElementById('salt-'+k);
  const lab=id('experiment'),vp=id('viewport'),canvas=id('canvas'),fallback=id('fallback');
  const text=(k,v)=>{const n=id(k);if(n.textContent!==v)n.textContent=v;};
  if(!C||!O){text('status','实验台未加载完整，请刷新本页。');return;}
  const START={...O.DEFAULT,azimuth:346,elevation:28,zoom:1};
  const defaultDraft=C.defaults??{salt:10,water:90};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  // Only the readouts round; use the same half-up rule for the contents
  // and the poured sample. All native input steps are multiples of 0.25 g,
  // so non-ties are at least 1/3200 of a printed tick from a rounding edge.
  function printed(value,unit){
    if(!Number.isFinite(value))return '—';
    const ticks=value*(unit==='%'?10000:100);
    const half=Math.round(ticks*2)/2;
    const exact=Math.abs(ticks-half)<1e-8?half:ticks;
    const rounded=Math.round(exact);
    if(unit===' g'&&value>0&&rounded===0)return '＜0.01 g';
    return (rounded/100).toFixed(exact%10===0?1:2)+unit;
  }
  const g=n=>printed(n,' g');
  const ratio=q=>printed(q?.fraction,'%');
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const STAGE_CAP_A=180;
  let draft={...defaultDraft},weighItem='salt',stock=null,a=null,b=null,phase='weigh',effect=null;
  let amtA=25,amtB=25,scene=null,view='orbit',camera={...START},frame=0,skipDetail=false;
  let note='先称盐和水，想一想混合后的总质量。';const touches=new Map();
  try{scene=globalThis.SaltStage?.create(canvas)??null;}catch(_){}
  if(!scene)view='side';
  const samples=globalThis.SaltSamples?.controls(lab,()=>{release();sync();queue();});

  function state(){return {stock,a,b};}
  // Name only the committed source; a new scale setting is not a solution,
  // and removing the last liquid leaves an empty B cup, not pure water.
  const pureStock=()=>stock?.salt===0&&stock.water>0;
  const liquidName=()=>pureStock()?'水':'盐水';
  const bCaption=()=>b?.mass===0?'空杯':'倒出'+liquidName();
  function drain(s=stock,remaining=b){
    if(!s||!remaining)return null;
    return C.measure(Math.max(0,s.salt*.5-remaining.salt),Math.max(0,s.water*.5-remaining.water));
  }
  // The bookkeeping identity uses unrounded masses. Printed quantities
  // need an approximate sign when their independently rounded sums differ.
  function balanceSign(left,right){
    const cent=n=>{const label=g(n);return label.startsWith('＜')?null:Math.round(parseFloat(label)*100);};
    const l=left.map(cent),r=right.map(cent);
    return [...l,...r].every(Number.isFinite)&&l.reduce((a,b)=>a+b,0)===r.reduce((a,b)=>a+b,0)?' ＝ ':' ≈ ';
  }
  function balance(){
    const on=phase==='compare'&&stock&&a&&b;id('balance').hidden=!on;if(!on)return;
    const discarded=drain(),added=Math.max(0,a.water-stock.water*.5),loss=' 随'+liquidName()+'倒出';
    text('balance-mass',g(stock.mass)+' 原液 ＋ '+g(added)+' 加入的水'+balanceSign([stock.mass,added],[a.mass+b.mass,discarded?.mass])+g(a.mass+b.mass)+' 两杯剩余 ＋ '+g(discarded?.mass)+' 已倒出');
    text('balance-salt',g(stock.salt)+' 初始'+balanceSign([stock.salt],[a.salt+b.salt,discarded?.salt])+g(a.salt+b.salt)+' 留在杯里 ＋ '+g(discarded?.salt)+loss);
    text('balance-water',g(stock.water)+' 初始 ＋ '+g(added)+' 加入'+balanceSign([stock.water,added],[a.water+b.water,discarded?.water])+g(a.water+b.water)+' 留在杯里 ＋ '+g(discarded?.water)+loss);
  }
  function maxA(){return a?Math.max(0,Math.min(90,Math.floor((STAGE_CAP_A-a.mass)*2+1e-8)/2)):90;}
  function renderResult(k,q,on){
    id(k+'-card').hidden=!on;
    if(!on)return;
    text(k+'-salt',g(q?.salt));text(k+'-water',g(q?.water));
    text(k+'-mass',g(q?.mass));text(k+'-fraction',ratio(q));
    id(k+'-fraction').setAttribute('aria-label','盐的质量分数 '+ratio(q));
  }
  function sync(){
    const busy=!!effect,inCompare=phase==='compare',prepared=phase==='prepared';
    text('phase',effect?{mix:'混合中',split:'等质量分装',water:'正在加水',decant:'正在倒出'}[effect.kind]:phase==='weigh'?'称量':prepared?'已搅匀':'两杯对照');
    id('weigh').hidden=phase!=='weigh';id('prepared').hidden=!prepared;id('controls-ab').hidden=!inCompare;
    for(const key of ['salt','water']){
      id('draft-'+key).value=String(draft[key]);id('draft-'+key).disabled=busy;
      id('draft-'+key).setAttribute('aria-valuetext',g(draft[key]));
      text('draft-'+key+'-label',g(draft[key]));
    }
    const ready=C.prepare(draft.salt,draft.water);
    id('mix').disabled=!ready||busy;
    id('split').disabled=busy||!stock;
    if(prepared&&stock){
      text('stock-title',pureStock()?'称出的纯水':'混合后的盐水');
      text('split','把'+liquidName()+'等质量分成两杯');
      text('prepared-note',g(stock.mass)+(stock.salt>0?' 盐水':' 纯水')+'，盐的质量分数 '+ratio(stock)+'。'+(Math.abs(stock.mass-100)<1e-7&&Math.abs(stock.fraction-.1)<1e-7?'已达到目标。':'与目标不同，也可以等分后作对照。'));
    }
    if(inCompare){
      const max=maxA(),maxB=b?.mass??0;
      amtA=clamp(amtA,0,max);amtB=clamp(amtB,0,maxB);
      const aa=id('amount-a'),bb=id('amount-b');
      aa.min=String(max>=.5?.5:0);aa.max=String(max);aa.value=String(amtA);aa.disabled=busy||max<.5;
      bb.min=String(maxB>=.25?.25:0);bb.max=String(maxB);bb.value=String(amtB);bb.disabled=busy||maxB<.001;
      aa.setAttribute('aria-valuetext',g(amtA));bb.setAttribute('aria-valuetext',g(amtB));
      text('amount-a-label',g(amtA));text('amount-b-label',g(amtB));
      id('add').disabled=busy||max<.5||amtA<=0;id('decant').disabled=busy||amtB<=0;id('compare-reset').disabled=busy;
      text('decant','倒出'+liquidName());
      text('b-card-title','B 杯 · '+bCaption());
    }
    text('status',effect?'正在操作。等液面稳定后，再对照读数。':(!ready&&phase==='weigh')?(draft.water<=0?'需要先称出水。':'盐与水的配比超出本教具的配制范围，减少盐或增加水。'):note);
    renderResult('stock',stock,prepared);
    renderResult('a',a,inCompare); renderResult('b',b,inCompare);balance();
    id('orbit').disabled=id('view-reset').disabled=!scene;
    for(const k of ['orbit','side'])id(k).setAttribute('aria-pressed',String(k===view));
    const bearing=orbit?.angles(camera)??camera;
    text('angle',scene?(view==='orbit'?Math.round(bearing.azimuth)%360+'° · 俯仰 '+Math.round(bearing.elevation)+'°':'正侧'):'');
    text('stage-hint',scene?(view==='orbit'?'拖动空白处转视角':'正侧看容器内外'):'当前设备用示意图，仍可完成配制');
    // In this lesson only A can be diluted. Decanting a homogeneous B
    // leaves its concentration unchanged, including after many small pours.
    const order=a?.salt>0&&a.mass>stock.mass/2&&b?.mass>0?'<':null;
    samples?.update(!!scene&&inCompare&&!busy&&view==='orbit',a,b,order);
    canvas.hidden=!scene;fallback.toggleAttribute('hidden',!!scene);
  }

  function cupSvg(cx,cy,q,k){
    const r=67,h=161,level=clamp((q?.mass??0)*(h-13)/200,0,h-13);
    const tone=k==='A'?'#3c857c':k==='B'?'#ad772c':'#507b86';
    const label=k==='A'?'A · 加水':k==='B'?'B · '+bCaption():!q?'混合杯':pureStock()?'称出的纯水':'配好的盐水';
    const shape='M'+(cx-r)+' '+(cy-h)+'L'+(cx-r+10)+' '+(cy-12)+'Q'+(cx-r+10)+' '+cy+' '+(cx-r+24)+' '+cy+'H'+(cx+r-24)+'Q'+(cx+r-10)+' '+cy+' '+(cx+r-10)+' '+(cy-12)+'L'+(cx+r)+' '+(cy-h);
    // Retain the old deep liquid outline. At shallow levels the fixed
    // nine-unit meniscus used to pass below its own rounded floor,
    // turning less remaining liquid into a larger inverted patch.
    const liquidOutline=depth=>'M'+(cx-r+11)+' '+(cy-depth-5)+'Q'+cx+' '+(cy-depth+4)+' '+(cx+r-11)+' '+(cy-depth-5)+'L'+(cx+r-13)+' '+(cy-11)+'Q'+(cx+r-13)+' '+(cy-5)+' '+(cx+r-24)+' '+(cy-5)+'H'+(cx-r+24)+'Q'+(cx-r+13)+' '+(cy-5)+' '+(cx-r+13)+' '+(cy-11)+'Z';
    let fill='';
    if(level>=9)fill='<path d="'+liquidOutline(level)+'" fill="#bddfe6" fill-opacity=".58"/>';
    else if(level>0){
      // Clip the shrinking surface to that SAME original rounded inner
      // floor and shoulders. At nine units it meets the deeper outline
      // exactly. Curve sag shrinks with the actual layer, not a minimum
      // displayed volume. A zero mass never produces a colored patch.
      const clip='salt-shallow-'+k,top=cy-5-level,base=cy-5;
      const wet='M'+(cx-r+11)+' '+top+'Q'+cx+' '+base+' '+(cx+r-11)+' '+top+'V'+base+'H'+(cx-r+11)+'Z';
      fill='<defs><clipPath id="'+clip+'" clipPathUnits="userSpaceOnUse"><path d="'+liquidOutline(9)+'"/></clipPath></defs>'+
        '<path d="'+wet+'" fill="#bddfe6" fill-opacity=".58" clip-path="url(#'+clip+')"/>';
    }
    const ticks=[.24,.42,.61,.80].map(y=>'<path d="M'+(cx+r-14)+' '+(cy-y*h)+'h-12" stroke="#93bbc2" stroke-width="2"/>').join('');
    return '<ellipse cx="'+cx+'" cy="'+(cy+3)+'" rx="90" ry="17" fill="#a4cad2" opacity=".24"/>'+fill+'<path d="'+shape+'" fill="#f6ffff" fill-opacity=".22" stroke="#69abb6" stroke-width="3"/><ellipse cx="'+cx+'" cy="'+(cy-h)+'" rx="'+r+'" ry="10" fill="none" stroke="#84bfc9" stroke-width="2"/>'+ticks+
      '<text x="'+cx+'" y="'+(cy+49)+'" fill="'+tone+'" font-size="21" text-anchor="middle" font-weight="700">'+label+'</text>';
  }
  function diagram(){
    const backdrop='<rect width="760" height="440" fill="#eaf4f8"/><path d="M0 340H760" stroke="#cbdfe6" stroke-width="2"/>';
    let content='';
    if(phase==='compare'){
      content=cupSvg(225,323,a,'A')+cupSvg(535,323,b,'B')+'<text x="380" y="113" text-anchor="middle" fill="#496c75" font-size="24" font-weight="700">同一份'+liquidName()+'分成两杯</text>';
    }else if(phase==='prepared'){
      content=cupSvg(380,332,stock,'stock');
    }else{
      const weight=weighItem==='salt'?draft.salt:draft.water;
      content='<ellipse cx="240" cy="313" rx="137" ry="21" fill="#bddade"/><rect x="116" y="254" width="248" height="67" rx="18" fill="#508e94"/><rect x="136" y="232" width="208" height="25" rx="9" fill="#a7c9ce"/>'+
      '<rect x="176" y="270" width="128" height="34" rx="7" fill="#214d54"/><text x="240" y="294" font-size="24" font-family="monospace" fill="#e0fff7" text-anchor="middle">'+g(weight)+'</text>'+cupSvg(535,326,null,'stock');
    }
    fallback.innerHTML=backdrop+content;
    fallback.setAttribute('aria-label',phase==='compare'?'A 杯 '+g(a?.mass)+'，B 杯 '+g(b?.mass)+' · '+bCaption():
      phase==='prepared'?(pureStock()?'称出的纯水 ':'配制好的盐水 ')+g(stock?.mass):'电子秤，食盐 '+g(draft.salt)+'，水 '+g(draft.water));
  }
  const duration={mix:2300,split:1700,water:1400,decant:1400};
  // Same visible-frame interval ceiling as the original independent free
  // transfer. A late callback cannot erase the physical animation between
  // two completed native frames. The 2D/reduced-motion path is unchanged.
  const MAX_NATIVE_PRESENTED_FRAME_MS=160;
  function finishEffect(done){
    effect=null;({stock,a,b}=done.after);phase=done.phase;note=done.note;
    if(done.kind==='split'){amtA=Math.min(25,maxA()||0);amtB=Math.min(25,b?.mass??0);}
    sync();
    const nextFocus={mix:'split',split:'amount-a',water:'add',decant:'decant'}[done.kind];
    const startControl={mix:'mix',split:'split',water:'add',decant:'decant'}[done.kind];
    if(done.startedBy==='salt-'+startControl&&nextFocus){
      const one=id(nextFocus);
      ((!one.disabled?one:id('compare-reset')))?.focus?.({preventScroll:true});
    }
  }
  function drawNativeEffect(ts){
    const move=effect,active=scene,request=samples?.data,eye=camera,mode=view,
      prior=state(),priorPhase=phase,elapsed=move.elapsed,progress=move.progress;
    // Measure only the interval between completed, visible native frames.
    // An omitted/mismatched draw cannot spend an animation interval or
    // publish the terminal vessel and its new classroom quantities.
    if(Number.isFinite(ts)){
      if(move.t!==null)move.elapsed+=Math.min(MAX_NATIVE_PRESENTED_FRAME_MS,Math.max(0,ts-move.t));
      move.t=ts;
    }else move.t=null;
    move.progress=clamp(move.elapsed/duration[move.kind],0,1);
    const at=move.t,complete=move.progress>=1,next=complete?move.after:prior;
    const rollback=()=>{if(effect===move){move.elapsed=elapsed;move.progress=progress;move.t=null;}};
    try{
      // At the terminal frame, render the original settled geometry and
      // exact future contents first, without changing the current ledger,
      // busy controls or original action focus.
      const ok=active.render({phase:complete?move.phase:move.kind==='mix'?'mixing':phase,
        draft,stock:next.stock,a:next.a,b:next.b,camera:eye,view:mode,
        effect:complete?null:move,weighItem,discarded:drain(next.stock,next.b),samples:request});
      const current=scene===active&&effect===move&&camera===eye&&view===mode&&
        stock===prior.stock&&a===prior.a&&b===prior.b&&phase===priorPhase&&move.t===at&&
        !document.hidden;
      const granted=!!(ok&&current);
      if(!(samples?samples.present(request,granted):granted)){
        rollback();if(effect)queue();return;
      }
      if(complete){
        const r=canvas.getBoundingClientRect(),width=canvas.clientWidth,height=canvas.clientHeight;
        finishEffect(move);
        const end=canvas.getBoundingClientRect();
        // A legitimate layout change after switching control panels needs
        // its own actual paint; don't keep pixels for the earlier extent.
        if(scene!==active||canvas.hidden||document.hidden||width!==canvas.clientWidth||
          height!==canvas.clientHeight||r.width!==end.width||r.height!==end.height){
          samples?.withdraw();queue();
        }
      }else queue();
    }catch(_){
      rollback();
      if(scene===active){try{active.destroy();}catch(__){}scene=null;view='side';sync();diagram();}
      if(effect)queue();
    }
  }
  function draw(ts){
    frame=0;
    // Page visibility may change before its queued lifecycle event. Never
    // advance the virtual transfer using a hidden-frame timestamp.
    if(document.hidden){if(effect)effect.t=null;return;}
    // The existing 2D explanatory diagram and explicit reduced-motion
    // immediate action are not required to produce a native 3D submission.
    if(effect&&scene&&!reduced?.matches){drawNativeEffect(ts);return;}
    if(effect){
      if(effect.t!==null)effect.elapsed+=Math.max(0,ts-effect.t);
      effect.t=ts;
      effect.progress=reduced?.matches?1:clamp(effect.elapsed/duration[effect.kind],0,1);
      if(effect.progress>=1)finishEffect(effect);
    }
    if(scene){
      try{
        const active=scene,request=samples?.data;
        const ok=active.render({phase:effect?.kind==='mix'?'mixing':phase,draft,stock,a,b,camera,view,effect,weighItem,discarded:drain(),samples:request});
        samples?.present(request,scene===active&&ok);
      }
      catch(_){try{scene.destroy();}catch(__){}scene=null;view='side';sync();diagram();}
    }else diagram();
    if(effect)queue();
  }
  function queue(){if(!frame&&!document.hidden)frame=requestAnimationFrame(draw);}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(frame)cancelAnimationFrame(frame);
      frame=0;if(effect)effect.t=null;samples?.withdraw();
    }else queue();
  });
  function transition(kind,next,nextPhase,resultText){
    if(effect||!next)return;
    effect={kind,progress:0,t:null,elapsed:0,before:state(),after:next,phase:nextPhase,note:resultText,startedBy:document.activeElement?.id};
    sync();queue();
  }
  function reset(all=true){
    effect=null;touches.clear();vp.classList.remove('active');
    if(all){draft={...defaultDraft};weighItem='salt';stock=a=b=null;phase='weigh';amtA=amtB=25;note='先称盐和水，想一想混合后的总质量。';}
    else if(phase==='compare'&&stock){
      const pair=C.split(stock); if(pair){({a,b}=pair);amtA=Math.min(25,maxA());amtB=Math.min(25,b.mass);note='已恢复等分时的两杯。现在可以换一个倒出或加水的质量。';}
    }
    sync();queue();
  }
  for(const key of ['salt','water'])id('draft-'+key).addEventListener('input',e=>{
    if(phase!=='weigh'||effect||!Number.isFinite(e.target.valueAsNumber))return;
    draft={...draft,[key]:e.target.valueAsNumber};weighItem=key;sync();queue();
  });
  id('mix').addEventListener('click',()=>{
    if(phase!=='weigh'||effect)return;
    const mixed=C.prepare(draft.salt,draft.water);
    if(mixed)transition('mix',{stock:mixed,a:null,b:null},'prepared',mixed.salt>0?'搅匀后，盐仍在溶液里。猜一猜，等分后质量分数会不会变？':'这次没加盐，得到的是水。也可以把水等分再比较。');
  });
  id('split').addEventListener('click',()=>{
    if(phase!=='prepared'||effect)return;const pair=C.split(stock);
    if(pair)transition('split',{stock,...pair},'compare',stock.salt>0?'两杯来自同一份盐水，开始时质量分数相同。':'两杯都没有食盐，质量分数均为 0%。');
  });
  id('amount-a').addEventListener('input',e=>{if(!effect&&Number.isFinite(e.target.valueAsNumber)){amtA=e.target.valueAsNumber;sync();}});
  id('amount-b').addEventListener('input',e=>{if(!effect&&Number.isFinite(e.target.valueAsNumber)){amtB=e.target.valueAsNumber;sync();}});
  id('add').addEventListener('click',()=>{
    if(phase!=='compare'||effect||amtA<=0||amtA>maxA())return;
    const next=C.addWater(a,amtA);
    if(next)transition('water',{stock,a:next,b},'compare',a.salt>0?'A 杯：盐质量不变，总质量增加，盐的质量分数降低。':'A 杯原本没有盐，加水后也没有盐。');
  });
  id('decant').addEventListener('click',()=>{
    if(phase!=='compare'||effect||!b||amtB<=0||amtB>b.mass)return;
    const next=C.decant(b,amtB);
    if(next)transition('decant',{stock,a,b:next},'compare',next.mass>0?(b.salt>0?'B 杯：倒掉的是混匀的盐水，盐和水按相同比例减少，质量分数不变。':'B 杯倒出一部分水，剩下的仍是水，质量分数为 0%。'):'B 杯已经倒空，不再有可计算的质量分数。');
  });
  id('reset').addEventListener('click',()=>reset(true));id('compare-reset').addEventListener('click',()=>reset(false));
  function direction(yaw,pitch){camera=orbit.turn(camera,yaw,pitch);sync();queue();}
  function mode(k){view=scene?k:'side';touches.clear();vp.classList.remove('active');sync();queue();}
  id('orbit').addEventListener('click',()=>mode('orbit'));id('side').addEventListener('click',()=>mode('side'));
  id('view-reset').addEventListener('click',()=>{camera={...START};mode('orbit');});
  id('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){text('status','当前浏览器不允许页面内全屏。');}});
  id('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{id('exit-full').hidden=!document.fullscreenElement;queue();});
  const point=e=>[e.clientX,e.clientY];
  vp.addEventListener('pointerdown',e=>{
    if(e.button!==0||!scene||view!=='orbit'||touches.size>=2)return;
    touches.set(e.pointerId,point(e));try{vp.setPointerCapture(e.pointerId);vp.focus({preventScroll:true});}catch(_){}
    vp.classList.add('active');e.preventDefault();
  });
  vp.addEventListener('pointermove',e=>{
    const prev=touches.get(e.pointerId);if(!prev)return;
    const p=point(e),second=[...touches].find(([key])=>key!==e.pointerId)?.[1];
    if(second){const d=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]);if(d(prev,second)>2){camera=O.magnify(camera,d(p,second)/d(prev,second));queue();}}
    else direction((p[0]-prev[0])*.5,(prev[1]-p[1])*.35);
    touches.set(e.pointerId,p);e.preventDefault();
  });
  function release(e){if(e)touches.delete(e.pointerId);else touches.clear();if(!touches.size)vp.classList.remove('active');}
  for(const k of ['pointerup','pointercancel','lostpointercapture'])vp.addEventListener(k,release);
  window.addEventListener('blur',()=>release());
  vp.addEventListener('keydown',e=>{
    if(!scene||view!=='orbit'||e.altKey||e.ctrlKey||e.metaKey)return;
    const dir={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
    if(dir)direction(...dir);else if(e.key==='+'||e.key==='-'){camera=O.magnify(camera,e.key==='+'?1.18:1/1.18);queue();}else return;
    e.preventDefault();
  });
  vp.addEventListener('wheel',e=>{if(document.activeElement!==vp||!scene||view!=='orbit'||e.ctrlKey)return;e.preventDefault();camera=O.magnify(camera,Math.exp(-clamp(e.deltaY,-195,195)*.002));queue();},{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();scene=null;view='side';sync();queue();});
  new ResizeObserver(queue).observe(vp);sync();queue();
})();
