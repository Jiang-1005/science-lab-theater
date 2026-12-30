(() => {
  'use strict';
  const Core=globalThis.MicroscopeCore,O=globalThis.BuoyancyOrbit,
    Zoom=globalThis.OpticsOrbit,Slide=globalThis.MicroscopeSlide;
  const id=k=>document.getElementById('micro-'+k);
  const lab=id('experiment'),vp=id('viewport'),canvas=id('canvas'),schema=id('schematic'),ocular=id('slide');
  const put=(k,v)=>{const node=id(k);if(node.textContent!==v)node.textContent=v;};
  if(!Core||!O||!Zoom||!Slide){put('status','教具未加载完整，请刷新这一页。');return;}
  const START={azimuth:329,elevation:31,zoom:1};
  const DEPTH=76, MIN_READ_LIGHT=15, GLARE_LIGHT=94, MIN_RETICLE_PX=4, JOURNAL_LIMIT=6, COMPARISON_JOURNAL_LIMIT=9, axes=['x','y','z','light'];
  const SAVED_GUIDE='记录了这一刻。换一个倍率，看看同一处还有多少细胞留在视野里。',ROLLED_GUIDE=limit=>'已记录，替换最早一张；仅保留最近 '+limit+' 张。';
  const qs=[...document.querySelectorAll('button[data-micro-objective]')];
  const state={objective:4,x:0,y:0,z:DEPTH,light:64};
  let q=Core.solve(state),shownOcular=null,camera={...START},view='orbit',stage=null,instrumentUnavailable=false,labels=false,labelSession=0,frame=0,key='',records=[],journalLimit=JOURNAL_LIMIT,guide='';
  const pointers=new Map();let slideDrag=null,focusDrag=null,lensPress=null,parked=null,lossEpoch=0,shownMarks=[],instrumentPicture=null,instrumentAway=false,pupilPan=null,pupilPanFrame=0,pupilReceipt=null;
  const lensSlop=4,slideTouchSlop=3; // CSS pixels. Blank drags remain immediate.
  let lastMouseLensTap=null,sampleId='onion',shownSample=null,preparedSamples=null,exchangeMode=false,exchangePress=null,exchangeEpoch=0;
  const samples=()=>preparedSamples??=(globalThis.ScienceMicroscopeSamples?.create(Core,Slide)??null);
  const sampleName=()=>sampleId==='onion'?'洋葱表皮':sampleId==='cheek'?'口腔上皮':'空白玻片';
  const labelsActive=()=>labels&&sampleId!=='blank';
  let cheekPaintHidden=false,cheekPaintVisibility='',pupilContextLost=false,pupilWaiting=false;
  // A turret selection physically moves another barrel underneath the
  // just-used screen point. Treat only a rapid repeat at that old point
  // as the same mouse action, not as a second choice of a different lens.
  function repeatedMouseLensTap(e){
    const r=lastMouseLensTap,b=canvas.getBoundingClientRect?.();
    if(!r||e.pointerType!=='mouse'||e.pointerId!==r.pointer||r.stage!==stage||r.solution!==q||
        r.camera!==camera||r.view!==view||!b||!Number.isFinite(e.timeStamp)||
        b.left!==r.box.left||b.top!==r.box.top||b.width!==r.box.width||b.height!==r.box.height)return false;
    const dt=e.timeStamp-r.stamp,dist=Math.hypot(e.clientX-r.x,e.clientY-r.y),
      multi=Number.isInteger(e.detail)&&e.detail>1;
    return dt>=0&&dt<=(multi?500:250)&&dist<=(multi?lensSlop:2);
  }
  try{stage=globalThis.MicroscopeStage?.create(canvas,{samples})??null;}catch(_){}
  if(!stage)view='side';else instrumentUnavailable=!!stage.hasPresented;

  const signed=n=>(n>=0?'+':'')+n+' μm';
  const field=d=>Number.isFinite(d)?(d/1000).toFixed(2)+' mm':'—';
  function mood(){
    if(q.light===0)return ['dark','太暗','先打开照明；调焦不能让熄灯的视野变亮。'];
    if(q.light<MIN_READ_LIGHT)return ['dark','偏暗','光照太弱，调亮后再找细胞边界。'];
    if(q.light>=GLARE_LIGHT)return ['bright','偏亮','光太强时细胞边界不易辨认。可以把照明调低一点。'];
    if(sampleId==='blank')return ['sharp','空片','空白玻片没有示意细胞，可用来对照照明。',id('record')];
    if(q.sharp)return ['sharp','清晰','记录视野，再换物镜比较。',id('record')];
    // Point to an existing knob. Only the user can change focus.
    const knob=id((q.objective===4?'coarse':'fine')+(q.focusError>0?'-down':'-up'));
    const where=q.objective===10?'在精确调焦里点':'点';
    return ['blur','未调清',where+'「'+knob.textContent+'」看细胞边界。',knob];
  }
  function placeFocusControls(){
    const high=q.objective===40,fine=id('fine-pair'),coarse=id('coarse-pair'),
      slot=id(high?'focus-main':'focus-advanced'),active=document.activeElement;
    const limits=(name,lock=false)=>{
      id(name+'-down').disabled=lock||q.z<=-200;id(name+'-up').disabled=lock||q.z>=200;
    };
    limits('fine');
    if(!high){coarse.hidden=false;limits('coarse');}
    // One pair of actual fine controls: use it in the main row when high
    // power has disabled both coarse buttons. Keep the drawer independent.
    if(fine.parentElement!==slot){
      if(high)slot.append(fine);
      // Some activations leave the old knob focused. Transfer while both
      // source and destination are visible, in whichever direction changed.
      const from=high?'coarse':'fine',to=high?'fine':'coarse';
      const down=active===id(from+'-down'),up=active===id(from+'-up');
      if(down||up){
        const same=id(to+(down?'-down':'-up')),other=id(to+(down?'-up':'-down'));
        (same.disabled?other:same).focus({preventScroll:true});
      }
      if(!high)slot.prepend(fine);
    }
    if(high){coarse.hidden=true;limits('coarse',true);}
  }
  function refresh(){
    const [kind,label,tip,action]=pupilWaiting?['blur','目镜待恢复','目镜画面暂不可用，恢复后自动重绘。']:mood();
    put('quality',label);id('quality').dataset.status=kind;
    const waitingMarks=labelsActive()&&q.light<GLARE_LIGHT&&(!q.sharp||q.light<MIN_READ_LIGHT);
    const rolling=guide===ROLLED_GUIDE(journalLimit),savedGuide=guide===SAVED_GUIDE||rolling,
      correctiveSave=savedGuide&&kind!=='sharp'?(rolling?guide:'记录了这一刻。')+' '+tip:null;
    const waitingCheek=labelsActive()&&sampleId==='cheek'&&q.objective!==40&&q.sharp&&kind==='sharp'&&!guide;
    put('status',pupilWaiting?tip:waitingMarks?'标注已开启；把视野调亮并调清后才会显示结构。'+(correctiveSave?' '+correctiveSave:rolling?' '+guide:''):waitingCheek?'口腔上皮模拟核标注：换高倍、调清后观察。':correctiveSave??(guide||tip));put('objective-value',q.objective+'×');put('magnification',q.magnification+'×');put('field',field(q.fovUm));
    for(const k of axes){
      id(k).value=String(q[k]);
      const s=k==='light'?q[k]+'%':signed(q[k]);
      id(k).setAttribute('aria-valuetext',s);put(k+'-value',s);
    }
    for(const b of qs)b.setAttribute('aria-pressed',String(Number(b.dataset.microObjective)===q.objective));
    placeFocusControls();
    const previous=lab.querySelector('.suggested');
    const next=savedGuide&&kind==='sharp'?null:action;
    if(previous!==next){
      previous?.classList.remove('suggested');
      next?.classList.add('suggested');
    }
    for(const m of ['orbit','side'])id(m).setAttribute('aria-pressed',String(!exchangeMode&&m===view));
    const exchangeButton=id('sample-exchange');
    if(exchangeButton){
      const canExchange=q.objective===4&&!!stage?.preparedAvailable?.();
      // This is the original low-power action, next to the lens choices.
      // During the rack view the instrument's existing Return button is
      // already visible. Do not add a second cancellation control here.
      if(!canExchange&&document.activeElement===exchangeButton)
        qs.find(b=>Number(b.dataset.microObjective)===q.objective)?.focus({preventScroll:true});
      exchangeButton.hidden=!canExchange||exchangeMode;
      exchangeButton.disabled=instrumentUnavailable||!canExchange||exchangeMode;
      exchangeButton.textContent=exchangeMode?'返回显微镜':'换标本';
      id('orbit').textContent=exchangeMode?'返回显微镜':'自由 3D';
      id('record').disabled=exchangeMode;
      id('labels').checked=labelsActive();id('labels').disabled=sampleId==='blank';
      put('sample-title',sampleName()+'·模拟');
      lab.setAttribute('aria-label','用显微镜观察'+sampleName());
    }
    id('orbit').disabled=id('view-reset').disabled=!stage;
    const sight=O.angles(camera),visibleStage=instrumentUnavailable?null:stage,free=visibleStage&&view==='orbit';
    put('angle',visibleStage?(view==='orbit'?Math.round(sight.azimuth)%360+'° · 俯仰 '+Math.round(sight.elevation)+'°':'正侧'):'');
    const adjust=q.objective===40?'转细调轮':'转调焦轮',direct=!!visibleStage?.beginFocus,lamp=!!visibleStage?.beginIllumination;
    put('stage-note',free?(direct?adjust+(lamp?' · 转灯钮':'')+' · 拖玻片 · 空处转视角':'拖玻片移台 · 空白处转视角'):
      visibleStage?(direct?adjust+'看载物台升降':'对照物镜与载物台'):'设备使用二维示意，仍可观察标本');
    vp.setAttribute('aria-label',free?'显微镜。'+(direct?adjust+'可调焦；':'')+(lamp?'转灯钮可调照明；':'')+'可见玻片可拖动；拖空白处或按方向键转视角。':
      direct?'显微镜正侧。'+adjust+'可调焦。':'显微镜。使用移台滑条移动玻片。');
    canvas.hidden=!stage;canvas.style.visibility=stage&&instrumentUnavailable?'hidden':'';schema.toggleAttribute('hidden',!!visibleStage);
    ocular.setAttribute('aria-label',sampleName()+'模拟目镜。总放大 '+q.magnification+' 倍；视野直径 '+field(q.fovUm)+'；'+label+'。');
    id('stage-note').hidden=exchangeMode;
    if(exchangeMode){
      put('angle','备片俯视');put('status','低倍换片：点真实备片换入，返回可取消。');
      vp.setAttribute('aria-label','低倍模拟备片台。选择实际备片，或返回显微镜。');
    }
  }
  function update(next,tip='',sameWheel=false,sameSlide=false){
    endPupilPan();ocular.dataset.measurePan='false';
    lastMouseLensTap=null;
    if(exchangeMode)retireExchange();
    if(slideDrag&&!sameSlide)stop({pointerId:slideDrag.pointer});
    if(focusDrag&&!sameWheel)stop({pointerId:focusDrag.pointer});
    Object.assign(state,next);q=Core.solve(state);
    for(const k of axes)state[k]=q[k];
    state.objective=q.objective;guide=tip;refresh();queue();
  }
  function focus(delta){if(q.objective===40&&Math.abs(delta)>2)return;update({z:q.z+delta});}
  function xyStep(axis,value){
    const step=Number(id(axis).step)||10,limit=Core.limits[axis];
    return Math.max(-limit,Math.min(limit,Math.round(value/step)*step));
  }
  function presentMarks(marks,radius){
    const legend=id('mark-legend');
    if(!legend)return marks.map(m=>m.kind);
    const pupil=ocular.getBoundingClientRect(), bar=id('bar-scale');
    const blockers=bar.hidden?[]:[...bar.children].map(x=>x.getBoundingClientRect());
    const visible=marks.filter(m=>{
      const x=pupil.left+m.x*pupil.width,y=pupil.top+m.y*pupil.height;
      const r=(radius+.008)*pupil.width;
      return !blockers.some(b=>x+r>b.left&&x-r<b.right&&y+r>b.top&&y-r<b.bottom);
    }).map(m=>m.kind);
    for(const row of legend.children)row.hidden=!visible.includes(row.dataset.kind);
    legend.hidden=!labelsActive()||sampleId==='cheek'&&!visible.length;
    return visible;
  }
  function retirePupilBitmap(){
    endPupilPan();ocular.dataset.measurePan='false';
    shownOcular=shownSample=pupilReceipt=null;shownMarks=[];key='';presentMarks([],0);
    if(!cheekPaintHidden){cheekPaintVisibility=ocular.style.visibility??'';cheekPaintHidden=true;}
    ocular.style.visibility='hidden';
    if(!pupilWaiting){pupilWaiting=true;refresh();}
    renderMeasure();
  }
  function renderSlide(force=false){
    const backing=ocular.getContext?.('2d');
    if(pupilContextLost||!backing||backing.isContextLost?.()){retirePupilBitmap();return false;}
    const u=q.objective===4?1000:q.objective===10?500:100;
    const size=id('ocular').clientWidth||300;
    id('bar-scale').style.setProperty('--scale',(u/q.fovUm*size).toFixed(2)+'px');
    put('bar-label',u>=1000?u/1000+' mm':u+' μm');
    const activeLabels=labelsActive(),paintKey=[sampleId,q.objective,q.x,q.y,q.z,q.light,activeLabels,labelSession,activeLabels?[size,id('bar-scale').hidden]:''].join('|');
    if(force||paintKey!==key){
      const sample=q;
      let visible=[];
      const present=(marks,radius)=>(visible=presentMarks(marks,radius));
      const source=sampleId==='onion'?Slide:samples()?.provider(sampleId);
      const oldCheekMark=shownSample==='cheek'&&shownMarks.includes('nucleus');
      const guardedCheek=oldCheekMark||sampleId==='cheek'&&activeLabels||cheekPaintHidden;
      let shown=false;
      try{
        shown=!!source&&source.draw(ocular,sample,{labels:activeLabels,session:labelSession,
          ...(sampleId==='cheek'&&activeLabels?{cheekNucleus:true,cssDiameter:Math.min(ocular.clientWidth,ocular.clientHeight)}:{}),
          ...(id('mark-legend')?{present}:{})})!==false;
      }catch(error){if(!guardedCheek&&!pupilContextLost&&!backing.isContextLost?.()&&ocular.getContext('2d')===backing)throw error;}
      if(pupilContextLost||backing.isContextLost?.()||ocular.getContext('2d')!==backing){retirePupilBitmap();return false;}
      if(!shown&&guardedCheek){
        // Retire an invalid new annotation, never an ordinary valid raw
        // view. A genuine successful repaint restores the previous style.
        presentMarks([],0);
        if(!cheekPaintHidden){cheekPaintVisibility=ocular.style.visibility??'';cheekPaintHidden=true;}
        ocular.style.visibility='hidden';
      }else if(shown&&cheekPaintHidden){ocular.style.visibility=cheekPaintVisibility;cheekPaintHidden=false;}
      shownOcular=shown?sample:null;shownSample=shown?sampleId:null;
      pupilReceipt=shown&&pupilStampWanted()?capturePupil(sample):null;
      shownMarks=shown?visible:[];
      key=shown?paintKey:'';
      if(shown&&pupilWaiting){
        pupilWaiting=false;
        if(guide==='目镜画面暂不能记录。等当前视野恢复后，再点一次。')guide='';
        refresh();
      }
    }
    return shownOcular===q&&shownSample===sampleId;
  }
  function renderMeasure(){
    const guide=id('measure-guide'),bar=id('bar-scale');
    const syncBar=hidden=>{if(bar.hidden!==hidden){bar.hidden=hidden;if(labelsActive())queue();}};
    if(!id('measure').open){guide.hidden=true;syncBar(q.light<=8||pupilWaiting);syncPupilPan();return;}
    const dial=id('measure-range'),span=dial.valueAsNumber,axis=id('measure-axis').value==='y'?'y':'x';
    const eye=id('ocular'),D=axis==='y'?eye.clientHeight:eye.clientWidth;
    guide.dataset.axis=axis;
    const fraction=shownOcular?span/shownOcular.fovUm:NaN;
    const label=span+' μm';
    put('measure-value',label);dial.setAttribute('aria-valuetext',label);
    // The guides live in the object-side field, not the canvas pixel grid.
    // Do not squeeze a span into a smaller eye or onto an unreadable specimen.
    const issue=!shownOcular||shownSample!==sampleId?'当前目镜视野不可用。':
      sampleId==='blank'?'空白玻片没有示意细胞可测。':
      shownOcular.light<MIN_READ_LIGHT?'照明不足，先调亮再测距。':
      shownOcular.light>=GLARE_LIGHT?'照明过强，先调低再测距。':
      !shownOcular.sharp?'先调清标本再测距。':
      fraction>.96?'间距超出可读视野；请减小间距或换低倍。':
      !(D>0&&fraction*D>=MIN_RETICLE_PX)?'刻线太近；请增大间距或换高倍。':'';
    guide.hidden=!!issue;
    // A centered length stroke can intersect the fixed reference bar.
    // Keep the active calibrated measurement, and restore the reference
    // when it is no longer taking the same part of the ocular image.
    syncBar(q.light<=8||pupilWaiting||(!issue&&axis==='y'));
    if(!issue)guide.style.setProperty('--guide-span',100*fraction+'%');
    put('measure-note',issue||(axis==='y'?'用移台让两条刻线对齐上、下边界。':'用移台让两条刻线对齐左、右边界。'));
    syncPupilPan();
    return issue?null:{axis,span,fraction};
  }
  function fallback(){
    const lens=q.objective===4?34:q.objective===10?43:56;
    // Focus lifts the deck and the slide together. XY travel belongs only
    // to the slide carriage, not the deck or the fixed lamp and objective.
    const umPerSvgX=115,stageMoveX=q.x/umPerSvgX,stageMoveY=-q.z/18;
    const specimenWidth=Core.mount.widthScene/Core.mount.scenePerUm/umPerSvgX;
    const specimenLeft=335-specimenWidth/2;
    const bulb=q.light===0?'#bdcdd1':q.light<55?'#f3dca6':'#fff0b5';
    schema.innerHTML='<defs><linearGradient id="frame"><stop stop-color="#dcebef"/><stop offset=".6" stop-color="#f3f9fa"/><stop offset="1" stop-color="#a4c1c9"/></linearGradient></defs>'+
      '<rect width="650" height="480" fill="#eaf5f7"/><ellipse cx="330" cy="420" rx="174" ry="25" fill="#c6dae3"/><path d="M216 381q-32 0-48 31h291q-17-30-46-32H216Z" fill="#507d90"/><path d="M402 378c99-48 107-191 31-257q-13-11-36-10l-16 34c64 18 80 130 19 170l-21 55Z" fill="url(#frame)" stroke="#7295a0" stroke-width="3"/>'+
      '<path d="M287 77h91v111h-91z" fill="#d9e9ec" stroke="#527d8d" stroke-width="3"/><rect x="275" y="64" width="115" height="23" rx="7" fill="#234d5b"/><rect x="269" y="183" width="127" height="31" rx="9" fill="#2a6472"/><rect x="311" y="213" width="47" height="'+lens+'" rx="8" fill="#92b7c1" stroke="#45909c" stroke-width="3"/>'+
      '<g transform="translate(0 '+stageMoveY+')"><rect x="245" y="299" width="176" height="18" rx="5" fill="#2e6877"/></g>'+
      '<g transform="translate('+stageMoveX+' '+stageMoveY+')"><rect x="270" y="286" width="126" height="15" rx="4" fill="#c1e1e7" stroke="#5e9eae" stroke-width="2"/>'+(sampleId==='blank'?'':'<rect x="'+specimenLeft+'" y="286" width="'+specimenWidth+'" height="15" rx="3" fill="#dbadb7"/>')+'</g>'+
      '<ellipse cx="335" cy="356" rx="44" ry="13" fill="'+bulb+'" stroke="#8ea7a8" stroke-width="2"/><circle cx="445" cy="272" r="30" fill="#377786" stroke="#b6ccd2" stroke-width="5"/><circle cx="445" cy="272" r="13" fill="#59919c"/><text x="334" y="243" font-size="15" font-weight="680" fill="#244e5d" text-anchor="middle">'+q.objective+'×</text>';
    schema.setAttribute('aria-label',(sampleId==='onion'?'显微镜示意。':'显微镜示意。'+sampleName()+'·模拟。')+q.objective+' 倍物镜、调焦位置 '+signed(q.z)+'、载物台 '+signed(q.x)+' 与 '+signed(q.y)+'。');
  }
  function draw(){
    frame=0;renderSlide(pupilStampWanted()&&(shownOcular!==q||!pupilStampReady()));renderMeasure();drawInstrument();syncPupilPan();
  }
  function drawInstrument(){
    if(!stage){instrumentPicture=null;fallback();return;}
    try{
      // Record the exact ordinary instrument state that actually rendered.
      const picture={stage,solution:q,camera,view,rect:canvas.getBoundingClientRect?.(),exchange:exchangeMode};
      if(stage.render({solution:picture.solution,camera:picture.camera,view:picture.view,exchange:picture.exchange,
        measure:measureConditions()})===false){
        instrumentPicture=null;instrumentUnavailable=true;retireExchange();leaveInstrument();refresh();fallback();return;
      }
      if(exchangeMode&&!stage.preparedReady?.()){
        retireExchange();instrumentPicture=null;instrumentUnavailable=true;
        guide='备片画面未准备好，已返回原仪器。';refresh();queue();return;
      }
      if(exchangePress&&stage.pickPreparedSlide?.(exchangePress.x,exchangePress.y)?.id!==exchangePress.sample)releaseExchangePress();
      instrumentPicture=!document.hidden&&!instrumentAway?picture:null;
      if(instrumentUnavailable){instrumentUnavailable=false;refresh();}
    }
    catch(_){instrumentPicture=null;retireExchange();try{stage.destroy();}catch(__){}stage=null;view='side';leaveInstrument();refresh();fallback();}
  }
  function queue(){if(!frame)frame=requestAnimationFrame(draw);}
  function orbit(dx,dy){
    camera=O.turn(camera,dx,dy);refresh();queue();
  }
  function viewMode(next){endPupilPan();ocular.dataset.measurePan='false';lastMouseLensTap=null;retireExchange();view=stage?next:'side';stop();refresh();queue();}
  // The live ruler already requires four CSS pixels between ticks. Its
  // faithful scaled thumbnail can be too small to distinguish them: never
  // turn two exact measurement endpoints into a single apparent tick.
  const recordedReticles=new WeakMap();
  function syncRecordedReticle(preview){
    const record=recordedReticles.get(preview);if(!record)return;
    const r=preview.getBoundingClientRect(),D=record.reticle.axis==='y'?r.height:r.width;
    const fits=D>0&&record.reticle.fraction*D>=MIN_RETICLE_PX;
    record.holder.hidden=!fits;
    const text=record.text+(fits?'':' · 缩略图不显示刻线');
    if(record.setting.textContent!==text)record.setting.textContent=text;
  }
  const recordObserver=new ResizeObserver(entries=>{
    for(const entry of entries)syncRecordedReticle(entry.target);
  });
  function forgetRecord(cell){
    const preview=cell?.firstElementChild;
    if(preview&&recordedReticles.has(preview)){
      recordObserver.unobserve?.(preview);recordedReticles.delete(preview);
    }
  }
  function take(reticle,exposure){
    const preview=document.createElement('canvas');preview.width=preview.height=140;
    preview.getContext('2d').drawImage(ocular,0,0,140,140);preview.setAttribute('aria-hidden','true');
    const cell=document.createElement('figure'),label=document.createElement('figcaption');
    cell.dataset.sampleId=sampleId;cell.dataset.sampleLabel=sampleName()+'·模拟';
    const summary=document.createElement('div'),metrics=document.createElement('div'),position=document.createElement('div');
    const datum=text=>{const part=document.createElement('span');part.textContent=text;return part;};
    summary.className='observation-summary';metrics.className='observation-metrics';
    position.className='observation-position';position.setAttribute('role','group');position.setAttribute('aria-label','记录时移台位置');
    metrics.append(datum(q.magnification+'×'),datum(field(q.fovUm)));
    summary.append(metrics,datum(mood()[1]));
    position.append(datum('左右 '+signed(q.x)),datum('前后 '+signed(q.y)));
    label.append(summary,position);
    if(reticle){
      // Keep the raw ocular photograph untouched. The same calibrated guide
      // sits above the thumbnail, so the class can compare its two end marks.
      const holder=document.createElement('span'),ruler=document.createElement('span');
      holder.className='observation-reticle';holder.setAttribute('aria-hidden','true');holder.hidden=true;
      ruler.className='measure-guide';ruler.dataset.axis=reticle.axis;
      ruler.style.setProperty('--guide-span',(reticle.fraction*100)+'%');
      ruler.append(document.createElement('i'),document.createElement('i'));holder.append(ruler);
      const text=(reticle.axis==='y'?'纵向':'横向')+'刻线间距 '+reticle.span+' μm',setting=datum(text);
      setting.className='observation-measure';label.append(holder,setting);
      recordedReticles.set(preview,{reticle,holder,setting,text});
    }
    const markLegend=id('mark-legend');
    if(shownMarks.length&&markLegend){
      // Freeze the legend from this paint. A later preview can hide or move
      // the live markers, but not the marks already baked into this image.
      const legend=document.createElement('div');legend.className='mark-legend observation-marks';
      legend.setAttribute('role','group');legend.setAttribute('aria-label','记录时可见结构标记');
      for(const row of markLegend.children){
        const kind=row.dataset.kind;
        if(!shownMarks.includes(kind))continue;
        const part=datum(row.textContent),symbol=document.createElement('i');
        part.dataset.kind=kind;symbol.setAttribute('aria-hidden','true');part.prepend(symbol);legend.append(part);
      }
      label.append(legend);
    }
    // Save the settings of the painted exposure, not a later slider value.
    // Equal defocus either side of the focal plane can give identical pixels.
    const settings=document.createElement('div');settings.className='observation-metrics';
    settings.setAttribute('role','group');settings.setAttribute('aria-label','记录时调焦与照明');
    settings.append(datum('调焦 '+signed(exposure.z)),datum('照明 '+exposure.light+'%'));label.append(settings);
    cell.append(preview,label);
    // Three prepared samples at the three original magnifications fit in
    // one real comparison journal. Expand only after a recorded sample
    // differs from an existing record; otherwise keep the old six.
    if(records.some(n=>n.dataset.sampleId!==cell.dataset.sampleId))journalLimit=COMPARISON_JOURNAL_LIMIT;
    records.push(cell);const rolled=records.length>journalLimit;if(rolled)forgetRecord(records.shift());
    id('observations').replaceChildren(...records);id('journal').hidden=false;
    const mixed=records.some(n=>n.dataset.sampleId!=='onion');
    for(const n of records){
      let tag=n.querySelector('[data-prepared-sample]');
      if(mixed&&!tag){
        tag=datum(n.dataset.sampleLabel);tag.dataset.preparedSample='true';tag.className='observation-metrics';
        n.querySelector('figcaption').prepend(tag);
      }else if(!mixed)tag?.remove();
    }
    put('journal-title',(mixed?'模拟标本对照':'洋葱表皮·模拟对照')+' · 最近 '+journalLimit+' 张');
    if(reticle){recordObserver.observe(preview);syncRecordedReticle(preview);}
    guide=rolled?ROLLED_GUIDE(journalLimit):sampleId==='blank'?'已记录空白玻片模拟对照。':SAVED_GUIDE;refresh();
  }
  function pupilShown(){
    const r=ocular.getBoundingClientRect();
    return !document.hidden&&r.width>1&&r.height>1&&ocular.width>1&&ocular.height>1;
  }
  function recordView(){
    endPupilPan();
    if(exchangeMode)return;
    // A fresh diagram can share a canvas with the previous observation.
    // Neither stale pixels nor an unlaid-out pupil can certify this sample.
    try{
      if(pupilShown()){
        const ctx=ocular.getContext('2d');
        if(ctx&&!ctx.isContextLost?.()&&renderSlide(true)&&!ctx.isContextLost?.()&&pupilShown()){
          const bar=id('bar-scale'),priorBar=bar.hidden;
          const reticle=renderMeasure()??null;
          // A record can precede the scheduled frame: a new vertical guide
          // may hide the old scale, changing which tissue marks really show.
          if(labelsActive()&&priorBar!==bar.hidden&&!renderSlide(true))throw Error('ocular not painted');
          if(shownOcular===q&&shownSample===sampleId){take(reticle,shownOcular);return;}
        }
      }
    }catch(_){}
    guide='目镜画面暂不能记录。等当前视野恢复后，再点一次。';
    put('status',guide);
  }
  function selectObjective(objective){
    const readLight=q.light>=MIN_READ_LIGHT&&q.light<GLARE_LIGHT;
    update({objective},!readLight?'':sampleId==='blank'?'倍率已变；空白玻片没有示意细胞，可比较视野直径。':objective===40?'换上高倍后，请用细调看清。标本位置没变，视野变了吗？':'倍率已变，标本位置没变。视野变了吗？');
  }
  for(const b of qs)b.addEventListener('click',()=>selectObjective(Number(b.dataset.microObjective)));
  for(const k of axes)id(k).addEventListener('input',e=>{if(Number.isFinite(e.target.valueAsNumber))update({[k]:e.target.valueAsNumber});});
  for(const [which,d] of [['coarse-down',-20],['coarse-up',20],['fine-down',-2],['fine-up',2]])id(which).addEventListener('click',()=>focus(d));
  id('xy-reset').addEventListener('click',()=>update({x:0,y:0},'标本台已归中，倍率和调焦保持不变。'));
  id('labels').addEventListener('change',e=>{endPupilPan();if(sampleId==='blank')return;labels=e.target.checked;if(labels)labelSession++;guide='';refresh();queue();});
  id('measure').addEventListener('toggle',()=>{endPupilPan();if(!id('measure').open)pupilReceipt=null;renderMeasure();queue();});
  id('measure-range').addEventListener('input',()=>{endPupilPan();renderMeasure();queue();});
  id('measure-axis').addEventListener('change',()=>{endPupilPan();renderMeasure();queue();});
  id('record').addEventListener('click',recordView);
  id('clear').addEventListener('click',()=>{
    const rolledGuide=ROLLED_GUIDE(journalLimit);
    records.forEach(forgetRecord);records=[];journalLimit=JOURNAL_LIMIT;id('observations').replaceChildren();
    id('record').focus();id('journal').hidden=true;put('journal-title','视野对照');
    if(guide===SAVED_GUIDE||guide===rolledGuide){guide='';refresh();}
  });
  id('orbit').addEventListener('click',()=>{if(exchangeMode){retireExchange();refresh();queue();}else viewMode('orbit');});id('side').addEventListener('click',()=>viewMode('side'));
  id('sample-exchange')?.addEventListener('click',()=>{
    if(exchangeMode){retireExchange();refresh();queue();return;}
    if(q.objective!==4||!stage?.preparedAvailable?.()||!instrumentReady()||instrumentAway||document.hidden)return;
    leaveInstrument();exchangeMode=true;instrumentPicture=null;refresh();queue();
    vp.focus({preventScroll:true});vp.scrollIntoView?.({block:'nearest'});
  });
  id('view-reset').addEventListener('click',()=>{camera={...START};viewMode('orbit');});
  id('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await lab.requestFullscreen();}catch(_){put('status','当前浏览器不允许页面内全屏。');}});
  id('exit').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
  document.addEventListener('fullscreenchange',()=>{id('exit').hidden=!document.fullscreenElement;queue();});
  function instrumentReady(){
    if(stage&&!instrumentUnavailable&&stage.hasPresented?.()!==false)return true;
    if(stage){leaveInstrument();queue();}
    return false;
  }
  function releaseExchangePress(){
    const id=exchangePress?.id;exchangePress=null;
    if(id!==undefined)try{if(vp.hasPointerCapture?.(id))vp.releasePointerCapture(id);}catch(_){}
  }
  function retireExchange(){exchangeEpoch++;releaseExchangePress();exchangeMode=false;}
  const exchangeCurrent=()=>!!(exchangeMode&&stage&&q.objective===4&&!document.hidden&&!instrumentAway&&
    instrumentPicture?.exchange===true&&instrumentPicture.stage===stage&&instrumentPicture.solution===q&&
    instrumentPicture.camera===camera&&instrumentPicture.view===view&&stage.preparedReady?.()===true);
  const sameExchangeRect=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>a[k]===b[k]);
  function validExchangeSample(e,t,up=false){
    return !!t&&e.pointerId===t.id&&e.pointerType===t.kind&&e.isPrimary===true&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&
      Number.isFinite(e.timeStamp)&&e.timeStamp>=t.stamp&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
      Math.hypot(e.clientX-t.x,e.clientY-t.y)<=t.slop&&(up?e.button===0&&e.buttons===0:
        (e.button===0||e.button===-1)&&e.buttons===1);
  }
  function enterStockPress(e){
    if(exchangePress){releaseExchangePress();return;}
    if(!exchangeCurrent()||e.button!==0||e.buttons!==1||e.isPrimary!==true||
       !['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||
       e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const hit=stage.pickPreparedSlide(e.clientX,e.clientY);if(!hit)return;
    const t={id:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?7:3,
      sample:hit.id,epoch:exchangeEpoch,stamp:e.timeStamp,box:canvas.getBoundingClientRect?.(),q,stage,camera,view};
    exchangePress=t;try{vp.focus({preventScroll:true});vp.setPointerCapture(e.pointerId);}catch(_){}
    if(exchangePress!==t||!exchangeCurrent()||!vp.hasPointerCapture?.(t.id)){releaseExchangePress();return;}
    e.preventDefault();
  }
  function ownsStockPress(e,up=false){
    const t=exchangePress;
    if(!t||t.epoch!==exchangeEpoch||!exchangeCurrent()||q!==t.q||stage!==t.stage||camera!==t.camera||view!==t.view||
       !vp.hasPointerCapture?.(t.id)||!sameExchangeRect(t.box,canvas.getBoundingClientRect?.())||!validExchangeSample(e,t,up))return false;
    try{return !(e.getCoalescedEvents?.()||[]).some(a=>!validExchangeSample(a,t,false));}catch(_){return false;}
  }
  function finishStockPress(e){
    const t=exchangePress,ok=ownsStockPress(e,true),hit=ok?stage.pickPreparedSlide(e.clientX,e.clientY):null;
    releaseExchangePress();
    if(!ok||t.epoch!==exchangeEpoch||hit?.id!==t.sample||!exchangeCurrent()||stage.pickPreparedSlide(e.clientX,e.clientY)?.id!==t.sample)return;
    const tx=stage.beginPreparedExchange(hit,q);if(!tx)return;
    const previous=sampleId,session=labelSession;exchangeMode=false;instrumentPicture=null;
    let committed=false;
    try{
      if(stage.render({solution:q,camera,view,exchange:false})!==false&&tx.verified()){
        sampleId=tx.id;labelSession++;key='';shownOcular=null;shownSample=null;
        if(renderSlide(true)&&tx.commit())committed=true;
      }
    }catch(_){}
    if(!committed){
      tx.rollback();sampleId=previous;labelSession=session;key='';shownOcular=null;shownSample=null;
      try{renderSlide(true);}catch(_){}
      guide='换片未完成，保留上一份模拟标本。';refresh();queue();return;
    }
    instrumentPicture={stage,solution:q,camera,view,rect:canvas.getBoundingClientRect?.(),exchange:false};
    guide='已换入'+sampleName()+'模拟标本；原倍率、移台、调焦与照明保持。';refresh();renderMeasure();queue();
  }
  // The calibrated reticle stays fixed. Only explicitly measuring a
  // readable current simulated pupil can move the original mechanical
  // X/Y stage by dragging its inverse optical image.
  const measureConditions=()=>id('measure').open&&!id('measure-guide').hidden&&sampleId!=='blank'&&q.sharp&&
    q.light>=MIN_READ_LIGHT&&q.light<GLARE_LIGHT&&!exchangeMode&&!instrumentAway&&!document.hidden;
  function pupilBox(){
    const b=ocular.getBoundingClientRect?.();
    return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>=24&&b.height>=24&&
      Math.abs(b.width-b.height)<=1?{left:b.left,top:b.top,width:b.width,height:b.height}:null;
  }
  function inPupil(x,y,b){
    return !!b&&Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot((x-b.left)/b.width-.5,(y-b.top)/b.height-.5)<.49;
  }
  function pupilStampWanted(){
    return id('measure').open&&sampleId!=='blank'&&q.sharp&&q.light>=MIN_READ_LIGHT&&q.light<GLARE_LIGHT&&!exchangeMode;
  }
  function capturePupil(q0){
    if(!pupilStampWanted()||!pupilShown()||ocular.width!==ocular.height)return null;
    try{
      const ctx=ocular.getContext('2d'),size=ocular.width,side=Math.floor(size*.4),left=Math.floor((size-side)/2);
      if(!ctx||ctx.isContextLost?.()||side<8)return null;
      const bytes=ctx.getImageData(left,left,side,side).data;
      // Central actual tissue area, well inside the circular field: neither
      // the fixed outside rim nor the separate ruler/label DOM is evidence.
      let min=255,max=0;
      for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]>0){min=Math.min(min,bytes[i+1]);max=Math.max(max,bytes[i+1]);}
      if(!(max>4&&max-min>=2))return null;
      return {q:q0,sample:sampleId,ctx,size,side,left,bytes};
    }catch(_){return null;}
  }
  function pupilStampReady(ink=false){
    const p=pupilReceipt;
    try{
      if(p&&p.q===q&&p.sample===sampleId&&p.ctx===ocular.getContext?.('2d')&&!p.ctx.isContextLost?.()&&
        p.size===ocular.width&&p.size===ocular.height){
        if(!ink)return true;
        const current=p.ctx.getImageData(p.left,p.left,p.side,p.side).data;
        if(current.length===p.bytes.length&&p.bytes.every((v,i)=>v===current[i]))return true;
      }
    }catch(_){}
    if(ink){pupilReceipt=null;ocular.dataset.measurePan='false';queue();}
    return false;
  }
  function pupilReady(ink=false){
    if(!measureConditions()||!stage||instrumentUnavailable||ocular.hidden||ocular.isConnected===false||
      ocular.width!==ocular.height||!pupilShown()||!pupilBox())return false;
    const picture=instrumentPicture;
    return !!(shownOcular===q&&shownSample===sampleId&&pupilStampReady(ink)&&picture?.stage===stage&&picture.solution===q&&picture.camera===camera&&
      picture.view===view&&!picture.exchange&&sameExchangeRect(picture.rect,canvas.getBoundingClientRect?.())&&
      stage.measurementReady?.(q,sampleId)===true);
  }
  function syncPupilPan(){
    const ready=pupilReady();
    ocular.dataset.measurePan=String(ready);
    if(ready)put('measure-note',id('measure-axis').value==='y'?'拖视野或移台，对齐上下刻线；标本反向移动。':
      '拖视野或移台，对齐左右刻线；标本反向移动。');
    else {
      if(id('measure').open&&!id('measure-guide').hidden)put('measure-note',id('measure-axis').value==='y'?
        '用移台让两条刻线对齐上、下边界。':'用移台让两条刻线对齐左、右边界。');
      if(pupilPan)endPupilPan();
    }
  }
  function endPupilPan(){
    const g=pupilPan;pupilPan=null;
    if(pupilPanFrame)cancelAnimationFrame(pupilPanFrame);
    pupilPanFrame=0;
    if(g)try{if(ocular.hasPointerCapture?.(g.id))ocular.releasePointerCapture(g.id);}catch(_){}
  }
  function ownsPupil(g,ink=false){
    return !!g&&pupilPan===g&&g.q===q&&g.sample===sampleId&&g.stage===stage&&g.camera===camera&&g.view===view&&
      sameExchangeRect(g.box,pupilBox())&&ocular.hasPointerCapture?.(g.id)&&pupilReady(ink);
  }
  function flushPupilPan(g){
    if(!ownsPupil(g,true))return false;
    if(!g.dirty)return true;
    const {x,y}=g.target;g.dirty=false;
    if(x===q.x&&y===q.y)return true;
    const old=q,next=Core.solve({...state,x,y}),owner=stage,priorGuide=guide;
    let ok=false;
    try{
      if(owner.render({solution:next,camera,view,exchange:false,measure:true})===true&&owner.measurementReady?.(next,g.sample)===true&&
        g===pupilPan&&q===old&&g.camera===camera&&g.view===view&&stage===owner&&measureConditions()&&
        sameExchangeRect(g.box,pupilBox())&&ocular.hasPointerCapture?.(g.id)){
        q=next;state.x=next.x;state.y=next.y;
        if(renderSlide(true)&&shownOcular===next&&shownSample===g.sample&&pupilStampReady()&&!ocular.getContext('2d')?.isContextLost?.()&&
          pupilShown()&&sameExchangeRect(g.box,pupilBox())&&g===pupilPan&&stage===owner)ok=true;
      }
    }catch(_){}
    if(!ok){
      if(q===next){q=old;state.x=old.x;state.y=old.y;guide=priorGuide;key='';}
      instrumentPicture=null;endPupilPan();
      if(!document.hidden&&!instrumentAway){draw();refresh();syncPupilPan();}
      return false;
    }
    g.q=next;lastMouseLensTap=null;guide='';
    instrumentPicture={stage:owner,solution:next,camera,view,rect:canvas.getBoundingClientRect?.(),exchange:false};
    refresh();renderMeasure();
    return ownsPupil(g);
  }
  function steerPupil(e,release=false){
    const g=pupilPan;
    if(!g||e.pointerId!==g.id)return false;
    if(Number.isFinite(e.timeStamp)&&e.timeStamp<g.time)return false;
    const valid=(a,up=false)=>a.pointerId===g.id&&a.pointerType===g.kind&&a.isPrimary===true&&
      a.buttons===(up?0:1)&&(up?a.button===0:a.button===0||a.button===-1)&&
      !a.altKey&&!a.ctrlKey&&!a.metaKey&&!a.shiftKey&&Number.isFinite(a.timeStamp)&&inPupil(a.clientX,a.clientY,g.box);
    let packet;
    try{packet=e.getCoalescedEvents?.()??[];}catch(_){endPupilPan();return false;}
    if(!ownsPupil(g)||!valid(e,release)||!Array.isArray(packet)){endPupilPan();return false;}
    let stamp=g.time;
    for(const a of [...packet,e]){
      if(!valid(a,release&&a===e)||a.timeStamp<stamp||a.timeStamp>e.timeStamp){endPupilPan();return false;}
      stamp=a.timeStamp;
      if(!g.moved&&Math.hypot(a.clientX-g.cx,a.clientY-g.cy)<3)continue;
      g.moved=true;
      // Core's physical specimen has right/up positive; its ocular has
      // right/down positive. A right/up image motion is left/down glass.
      const rx=g.x0-(a.clientX-g.cx)*g.fov/g.box.width,ry=g.y0+(a.clientY-g.cy)*g.fov/g.box.height,
        x=xyStep('x',rx),y=xyStep('y',ry);
      // A physical travel stop does not accumulate unseen drag distance.
      if(Math.abs(rx)>Core.limits.x){g.x0=x;g.cx=a.clientX;}
      if(Math.abs(ry)>Core.limits.y){g.y0=y;g.cy=a.clientY;}
      g.target={x,y};g.dirty=true;
    }
    g.time=stamp;e.preventDefault();
    if(release){if(!flushPupilPan(g))endPupilPan();}
    else if(g.dirty&&!pupilPanFrame)pupilPanFrame=requestAnimationFrame(()=>{
      pupilPanFrame=0;if(pupilPan===g&&!flushPupilPan(g))endPupilPan();
    });
    return true;
  }
  ocular.addEventListener('pointerdown',e=>{
    if(pupilPan){endPupilPan();return;}
    const box=pupilBox();
    if(!pupilReady(true)){ocular.dataset.measurePan='false';return;}
    if(pointers.size||e.button!==0||e.buttons!==1||e.isPrimary!==true||
      !['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||
      e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!inPupil(e.clientX,e.clientY,box))return;
    const g={id:e.pointerId,kind:e.pointerType,stage,q,sample:sampleId,camera,view,box,time:e.timeStamp,
      cx:e.clientX,cy:e.clientY,x0:q.x,y0:q.y,fov:q.fovUm,target:{x:q.x,y:q.y},moved:false,dirty:false};
    pupilPan=g;try{ocular.setPointerCapture(g.id);}catch(_){endPupilPan();return;}
    if(!ownsPupil(g)){endPupilPan();return;}e.preventDefault();
  });
  ocular.addEventListener('pointermove',e=>{if(pupilPan)steerPupil(e);});
  ocular.addEventListener('pointerup',e=>{if(pupilPan?.id!==e.pointerId||Number.isFinite(e.timeStamp)&&e.timeStamp<pupilPan.time)return;steerPupil(e,true);endPupilPan();});
  for(const name of ['pointercancel','lostpointercapture'])ocular.addEventListener(name,e=>{if(pupilPan?.id===e.pointerId)endPupilPan();});
  // Scrolling can move the bench without resizing it. Retire the old drag
  // and require a fresh instrument frame at the new client coordinates.
  document.addEventListener('scroll',()=>{
    if(!measureConditions()||!instrumentPicture)return;
    if(sameExchangeRect(instrumentPicture.rect,canvas.getBoundingClientRect?.())&&
      (!pupilPan||sameExchangeRect(pupilPan.box,pupilBox())))return;
    endPupilPan();ocular.dataset.measurePan='false';queue();
  },{capture:true,passive:true});
  ocular.addEventListener('contextlost',()=>{pupilContextLost=true;retirePupilBitmap();});
  ocular.addEventListener('contextrestored',()=>{pupilContextLost=false;key='';queue();});
  window.addEventListener('pointerdown',e=>{if(pupilPan&&e.pointerId!==pupilPan.id)endPupilPan();},true);
  vp.addEventListener('pointerdown',e=>{
    endPupilPan();
    if(exchangeMode){enterStockPress(e);return;}
    if(e.button!==0||!stage||document.hidden||instrumentAway||pointers.size>=2||!instrumentReady())return;
    // Do not acquire a new physical grip from the previous camera/model
    // while the current legitimate controls are awaiting their first draw.
    // A held grip keeps its existing continuous travel contract.
    if(!pointers.size&&(!instrumentPicture||instrumentPicture.stage!==stage||
      instrumentPicture.solution!==q||instrumentPicture.camera!==camera||instrumentPicture.view!==view)){queue();return;}
    if(focusDrag?.wheel.kind==='light'){stop();return;}
    const first=!pointers.size,free=view==='orbit',map=first&&free&&stage.beginSlide?.(e.clientX,e.clientY);
    const lamp=first&&!map?stage.beginIllumination?.(e.clientX,e.clientY,q,camera,view):null;
    if(lamp===false)return; // An unpainted dial cannot start a grip or a redraw.
    let wheel=first&&!map&&(lamp||stage.beginFocus?.(e.clientX,e.clientY)||stage.beginTraverse?.(e.clientX,e.clientY));
    // Only the picture visible before this press can authorize a lens.
    const power=first&&free&&!map&&!wheel&&stage.pickObjective?.(e.clientX,e.clientY);
    const prior=first&&instrumentPicture.rect;
    if(prior&&!map&&!wheel&&!power&&stage.beginIllumination){
      const box=canvas.getBoundingClientRect();
      if(box.left!==prior.left||box.top!==prior.top){
        // Scrolling moved the lamp's painted bounds. Retry only its grip.
        drawInstrument();
        if(!instrumentPicture||!instrumentReady())return;
        wheel=stage.beginIllumination(e.clientX,e.clientY,q,camera,view);
        if(wheel===false)return;
      }
    }
    if(!free&&!wheel||wheel?.kind==='coarse'&&q.objective===40)return;
    slideDrag=map?{pointer:e.pointerId,map:slideTravel(map,e),x:q.x,y:q.y,box:canvas.getBoundingClientRect(),
      touchStart:e.pointerType==='touch'?[e.clientX,e.clientY]:null}:null;
    focusDrag=wheel?{pointer:e.pointerId,wheel,x:e.clientX,y:e.clientY,z:q.z,
      startXY:q[wheel.kind],stage,camera,solution:q,moved:false,kind:e.pointerType,stamp:e.timeStamp}:null;
    const buttonOnly=e.pointerType==='mouse'||e.pointerType==='pen',
      repeat=power&&power!==q.objective&&repeatedMouseLensTap(e);
    if(!repeat)lastMouseLensTap=null;
    lensPress=power&&power!==q.objective&&!repeat&&e.isPrimary!==false&&(!buttonOnly||!Number.isInteger(e.buttons)||e.buttons===1)?
      {pointer:e.pointerId,power,x:e.clientX,y:e.clientY,stage,camera,solution:q,buttonOnly,kind:e.pointerType}:null;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);try{vp.focus({preventScroll:true});vp.setPointerCapture(e.pointerId);}catch(_){}
    if(wheel?.kind==='light'&&!vp.hasPointerCapture?.(e.pointerId)){stop(e);return;}
    vp.classList.add('active');e.preventDefault();
  });
  function slideTravel(map,press){
    // The accepted glass grip supplies a linear projection. Its horizontal
    // unit gives the scale even when depth is foreshortened or unobservable.
    const unit=map(press.clientX+1,press.clientY),pitch=Math.hypot(unit.x,unit.y),
      diameter=ocular.getBoundingClientRect().width;
    if(!(pitch>0&&diameter>1))return map;
    const fine=q.fovUm/diameter;
    return (x,y)=>{
      const delta=map(x,y),distance=Math.hypot(delta.x,delta.y);
      if(!distance)return delta;
      // Match the ocular pitch for the first 24 equivalent lateral CSS px.
      // Ease into a full traverse by 100 px, preserving the projected
      // direction and the original anchor on a return stroke.
      const travel=distance/pitch,ramp=Math.max(0,(travel-24)/(100-24)),
        gain=Math.min(1,(fine*travel+2*Core.limits.x*ramp*ramp)/distance);
      return {x:delta.x*gain,y:delta.y*gain};
    };
  }
  function positionSlide(e){
    const drag=slideDrag,rect=canvas.getBoundingClientRect(),b=drag.box,xp=e.clientX,yp=e.clientY;
    if(document.hidden||!Number.isFinite(xp)||!Number.isFinite(yp)||
        rect.left!==b.left||rect.top!==b.top||rect.width!==b.width||rect.height!==b.height){stop(e);return false;}
    // At high power a two-pixel finger wobble can lose the entire field.
    // Once dragging, keep the original glass anchor even on a return stroke.
    if(drag.touchStart){
      const [x0,y0]=drag.touchStart;
      const moved=p=>Math.hypot(p.clientX-x0,p.clientY-y0)>=slideTouchSlop;
      if(!moved(e)&&!e.getCoalescedEvents?.().some(moved))return true;
      drag.touchStart=null;
    }
    // Measure the release against the same real glass triangle as the initial press.
    const delta=drag.map(xp,yp),x=xyStep('x',drag.x+delta.x),y=xyStep('y',drag.y+delta.y);
    if(q.x!==x||q.y!==y)update({x,y},'',false,true);
    return true;
  }
  function turnFocus(e){
    const d=focusDrag;
    if(stage!==d.stage||camera!==d.camera||q!==d.solution){stop(e);return false;}
    const {clientX:x,clientY:y}=e;
    if(d.wheel.kind==='light'){
      if(document.hidden||!vp.hasPointerCapture?.(e.pointerId)||d.kind!==e.pointerType){stop(e);return false;}
      if(!d.moved&&Math.hypot(x-d.x,y-d.y)<(d.kind==='touch'?2:1))return true;
      const value=d.wheel.travel(x,y);if(value===null){stop(e);return false;}
      d.moved=true;
      if(value!==q.light){update({light:value},'',true);d.solution=q;}
      return true;
    }
    if(!d.moved){
      const dx=x-d.x,dy=y-d.y,length=Math.hypot(dx,dy);
      if(length<3)return true;
      // Consume the tap tolerance. Applying it as wheel travel would
      // jump several detents at once on a real small-screen wheel.
      const edge=3/length;
      d.start=d.wheel.travel(d.x+dx*edge,d.y+dy*edge);
      if(d.start===null){stop(e);return false;}
      d.moved=true;
    }
    const travel=d.wheel.travel(x,y);
    if(travel===null){stop(e);return false;}
    const applied=travel-d.start,axis=d.wheel.kind;
    if(axis==='x'||axis==='y'){
      const value=xyStep(axis,d.startXY+applied),limit=Core.limits[axis];
      // Like the focus wheel, a stopped traverse drum cannot bank turns.
      // Keep the existing slide detents and absolute glass-drag mapping.
      if(Math.abs(value)===limit){
        const direction=Math.sign(value),end=limit-direction*d.startXY;
        if(direction*applied>end)d.start=travel-direction*end;
      }
      if(value!==q[axis]){update({[axis]:value},'',true);d.solution=q;}
      return true;
    }
    const step=axis==='coarse'?20:2,detents=Math.sign(applied)*Math.round(Math.abs(applied)/step),
      limit=Core.limits.z,value=Math.min(limit,Math.max(-limit,d.z+step*detents));
    // A stopped wheel cannot bank more turns. Keep the original detent
    // grid (a coarse drag may start between ticks after fine adjustment).
    if(Math.abs(value)===limit){
      const direction=Math.sign(value),end=step*Math.ceil((limit-direction*d.z)/step);
      if(direction*applied>end)d.start=travel-direction*end;
    }
    if(value!==q.z){update({z:value},'',true);d.solution=q;}
    return true;
  }
  const staleLamp=e=>focusDrag?.wheel.kind==='light'&&focusDrag.pointer===e.pointerId&&
    (focusDrag.kind!==e.pointerType||Number.isFinite(focusDrag.stamp)&&Number.isFinite(e.timeStamp)&&e.timeStamp<focusDrag.stamp);
  vp.addEventListener('pointermove',e=>{
    if(exchangeMode){if(exchangePress&&!ownsStockPress(e))releaseExchangePress();return;}
    if(staleLamp(e))return;
    if(!pointers.has(e.pointerId)||!instrumentReady())return;
    const last=pointers.get(e.pointerId),p=[e.clientX,e.clientY], other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
    if(other){const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);if(dist(last,other)>2){camera=Zoom.magnify(camera,dist(p,other)/dist(last,other));queue();}}
    else if(focusDrag?.pointer===e.pointerId){
      if(e.pointerType==='mouse'&&Number.isFinite(e.buttons)&&!(e.buttons&1)){stop(e);return;}
      if(!turnFocus(e))return;
    }else if(slideDrag?.pointer===e.pointerId){
      if(e.pointerType==='mouse'&&Number.isFinite(e.buttons)&&!(e.buttons&1)){stop(e);return;}
      if(!positionSlide(e))return;
    }else if(lensPress?.pointer===e.pointerId){
      const {x,y,buttonOnly}=lensPress,samples=e.getCoalescedEvents?.()??[];
      const chord=a=>a.button>0||(Number.isInteger(a.buttons)&&a.buttons!==1);
      const traveled=a=>Math.hypot(a.clientX-x,a.clientY-y)>lensSlop;
      if(buttonOnly&&(chord(e)||samples.some(chord))){lensPress=null;}
      else if(traveled(e)||samples.some(traveled)){
        lensPress=null;
        // Once this is a drag, deliver the whole motion to the original orbit.
        orbit((p[0]-x)*.5,(y-p[1])*.35);
      }
    }else orbit((p[0]-last[0])*.5,(last[1]-p[1])*.35);
    pointers.set(e.pointerId,p);e.preventDefault();
  });
  function stop(e){
    const glass=(!e||slideDrag?.pointer===e.pointerId)?slideDrag?.pointer:undefined;
    if(glass!==undefined)slideDrag=null;
    const leaving=(!e||focusDrag?.pointer===e.pointerId)?focusDrag?.pointer:undefined;
    if(leaving!==undefined)focusDrag=null;
    if(!e||lensPress?.pointer===e.pointerId)lensPress=null;
    if(e)pointers.delete(e.pointerId);else pointers.clear();if(!pointers.size)vp.classList.remove('active');
    for(const id of [glass,leaving])try{if(id!==undefined&&vp.hasPointerCapture?.(id))vp.releasePointerCapture(id);}catch(_){}
  }
  vp.addEventListener('pointerup',e=>{
    if(exchangeMode){finishStockPress(e);return;}
    if(staleLamp(e)||!pointers.has(e.pointerId)||!instrumentReady())return;
    const press=lensPress?.pointer===e.pointerId?lensPress:null;
    if(slideDrag?.pointer===e.pointerId&&e.button===0)positionSlide(e);
    if(focusDrag?.pointer===e.pointerId&&e.button===0)turnFocus(e);
    stop(e);
    if(!press||e.button!==0||e.isPrimary===false||(press.buttonOnly&&Number.isInteger(e.buttons)&&e.buttons!==0)||
        stage!==press.stage||view!=='orbit'||camera!==press.camera||q!==press.solution||
        Math.hypot(e.clientX-press.x,e.clientY-press.y)>lensSlop)return;
    if(stage.pickObjective(e.clientX,e.clientY)===press.power){
      selectObjective(press.power);
      const b=canvas.getBoundingClientRect?.();
      if(press.kind==='mouse'&&e.pointerType==='mouse'&&Number.isFinite(e.timeStamp)&&b&&q.objective===press.power)
        lastMouseLensTap={pointer:e.pointerId,x:e.clientX,y:e.clientY,stamp:e.timeStamp,box:{left:b.left,top:b.top,width:b.width,height:b.height},
          stage,solution:q,camera,view};
    }
  });
  for(const k of ['pointercancel','lostpointercapture'])vp.addEventListener(k,e=>{
    if(exchangeMode){if(exchangePress?.id===e.pointerId)releaseExchangePress();return;}
    if(staleLamp(e)||k==='lostpointercapture'&&focusDrag?.wheel.kind==='light'&&vp.hasPointerCapture?.(e.pointerId))return;
    if(pointers.has(e.pointerId))lastMouseLensTap=null;
    stop(e);
  });
  window.addEventListener('blur',()=>{endPupilPan();lastMouseLensTap=null;exchangeEpoch++;releaseExchangePress();stop();});
  // A page transition ends every physical instrument contact, including
  // a coarse/fine focus rim or objective waiting for its release sample.
  const leaveInstrument=()=>{
    endPupilPan();ocular.dataset.measurePan='false';
    exchangeEpoch++;releaseExchangePress();lastMouseLensTap=null;
    const owned=[...pointers.keys()];
    stop();
    for(const id of owned)try{
      if(vp.hasPointerCapture?.(id))vp.releasePointerCapture(id);
    }catch(_){}
  };
  window.addEventListener('pagehide',()=>{instrumentAway=true;instrumentPicture=null;retireExchange();leaveInstrument();});
  window.addEventListener('pageshow',()=>{instrumentAway=false;if(!document.hidden)queue();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){instrumentPicture=null;retireExchange();leaveInstrument();}
    else if(!instrumentAway)queue();
  });
  vp.addEventListener('keydown',e=>{
    if(exchangeMode){if(e.key==='Escape'){retireExchange();refresh();queue();e.preventDefault();}return;}
    if(e.key==='Escape'&&lensPress&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
      e.preventDefault();leaveInstrument();return;
    }
    if(!stage||view!=='orbit'||slideDrag||focusDrag||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    const d={ArrowRight:[15,0],ArrowLeft:[-15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
    if(d)orbit(...d);else if(e.key==='+'||e.key==='-'){camera=Zoom.magnify(camera,e.key==='+'?1.18:1/1.18);queue();}else return;
    e.preventDefault();
  });
  vp.addEventListener('wheel',e=>{if(exchangeMode)return;if(document.activeElement!==vp||!stage||view!=='orbit'||e.ctrlKey)return;e.preventDefault();if(slideDrag||focusDrag)return;camera=Zoom.magnify(camera,Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002));queue();},{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lossEpoch++;retireExchange();
    if(stage){stage.invalidatePresentation?.();parked={stage,view};}
    stage=null;view='side';leaveInstrument();refresh();queue();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!parked)return;
    const epoch=lossEpoch;
    // Let Three finish native context recovery before presenting the retained bench.
    requestAnimationFrame(()=>{
      if(epoch!==lossEpoch||!parked)return;
      ({stage,view}=parked);parked=null;instrumentUnavailable=!!stage.hasPresented;refresh();queue();
    });
  });
  const observer=new ResizeObserver(()=>{endPupilPan();queue();});observer.observe(vp);observer.observe(id('ocular'));
  refresh();queue();
})();
