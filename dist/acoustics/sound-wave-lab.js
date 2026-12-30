(() => {
'use strict';
const $=id=>document.getElementById('sw-'+id),C=globalThis.SoundWaveCore,D=globalThis.SoundWaveDiagram,A=globalThis.SoundWaveAudio;
const ids=['a-frequency','a-amplitude','b-frequency','b-amplitude'],keys=['a','b'];
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:4,useGrouping:false});
const printable=n=>{const f=fmt.format(n);return n!==0&&Math.abs(n)<.0001?n.toExponential(2):Number(f)!==n?'约 '+f:f;};
const text=(id,t)=>{const n=$(id);if(n.textContent!==t)n.textContent=t;};
const preset={frequency:{a:{frequency:220,amplitude:.35},b:{frequency:440,amplitude:.35},windowMs:10},
 amplitude:{a:{frequency:220,amplitude:.35},b:{frequency:220,amplitude:.60},windowMs:10}};
function raw(p){return {'a-frequency':String(p.a.frequency),'a-amplitude':String(p.a.amplitude),'b-frequency':String(p.b.frequency),'b-amplitude':String(p.b.amplitude),windowMs:String(p.windowMs)};}
let committed=raw(C.defaults),solution=C.solve(C.defaults),drawn=null,drawnWidth=0,playable=null,dirty=false,frame=0,full=false,lastTrack='',audio=null;
let beforeTimbre=null;
let instrument=null,view=null,mode='wave',requested='physical',available=false,audioVisual={status:'idle',track:'a',start:0};
let phaseActive=false,phaseDegrees=0,phaseTrack='a';
let coilFramed=false,ordinaryZoom=null,lastPresentedCoilZoom=null;
// Keep a camera-only observation of the exact last successful quiet frame.
// This is not a model/sample receipt and never authorizes an operation.
function retireCoilReturn(){lastPresentedCoilZoom=null;if(beforeTimbre)beforeTimbre.coilReturnZoom=null;}
function currentCoilZoom(){
 const a=lastPresentedCoilZoom,canvas=$('canvas');
 return a&&requested==='coil'&&coilFramed&&mode==='physical'&&available&&a.view===view&&a.source===solution&&
  lastQuietFrame?.source===solution&&lastPresentedFrameArgs===lastQuietFrame.args&&canvas?.dataset.rendered==='true'&&
  a.phaseActive===phaseActive&&a.phaseDegrees===phaseDegrees&&a.phaseTrack===phaseTrack&&a.pin===samplePin&&
  !document.hidden&&document.hasFocus?.()!==false&&view.getZoom()===a.zoom&&canvas.clientWidth===a.width&&canvas.clientHeight===a.height?a:null;
}
let samplePin=null,drawnPin=-2,drawnInspect=false;
// The optional quiet transport runs the already-solved observation samples.
// Switching A/B changes which source is inspected at *the same sample*.
// It never starts Web Audio, invents intervening data, or records a microphone.
let scope=null,quietMisses=0,quietAwaiting=false,lastQuietFrame=null,lastPresentedFrameArgs=null;
const scopeFactor=()=>globalThis.SoundWaveInstrument?.slowMotionFactor;
function scopeTools(){
 const button=$('scope-run'),read=$('scope-read');if(!button||!read)return;
 const enabled=available&&Number.isFinite(scopeFactor())&&!dirty&&mode==='physical';
 button.disabled=!enabled;
 const label=scope?.running?'暂停慢放':scope?.atEnd?'重放此窗':scope?'继续慢放':'慢放此窗';
 text('scope-run',label);
 const ms=solution.params.windowMs,key=phaseTrack,done=scope?.atEnd&&solution.tracks[key];
 const ending=done?(done.wholeCyclesInWindow===null?' · 零振幅，不计周期':' · '+done.wholeCyclesInWindow+' 个完整周期'):'';
 const pace=scope?.frameLimited?'无声 · 按显示帧慢放':'无声 1/'+scopeFactor()+' 速';
 text('scope-read',scopeFactor()?quietAwaiting?'无声 · 等待画面确认':pace+' · '+ms+' ms'+ending:'');
}
function parkScope(){if(scope?.running){scope.running=false;scope.last=null;scopeTools();}}
function releaseScope(){if(scope){scope=null;scopeTools();}}
function advanceScope(stamp){
 if(!scope||scope.source!==solution||!available||mode!=='physical')return false;
 if(document.hidden||dirty)parkScope();
 if(scope.running){
  const dt=scope.last===null?0:stamp-scope.last;scope.last=stamp;
  // One late paint can follow a blocked/background tab. Never spend that gap.
  // Consecutive late *visible* paints, however, are a running slow projector,
  // not a pause. Advance by at most an eighth-cycle of the fastest component
  // across A and B, so the same original sample clock works for either track.
  let add=0;
  if(dt>250&&Number.isFinite(dt)){
   if(scope.lateMs>0&&dt<=Math.max(1000,2*scope.lateMs)){add=scope.frameStep;scope.frameLimited=true;}
   scope.lateMs=dt;
  }else if(dt>0&&Number.isFinite(dt)){
   // A regular visible but slow projector may also land on the same
   // phase every frame (e.g. a half-cycle cadence shows only balance).
   // Keep each displayed step within an eighth of the fastest component
   // while retaining the exact solved samples and the requested end.
   add=Math.min(dt,scope.frameStep);scope.lateMs=0;scope.frameLimited=add<dt;
  }
  scope.shownMs=Math.min(scope.span,scope.shownMs+add);
  scope.atEnd=scope.shownMs>=scope.span;if(scope.atEnd){scope.running=false;scope.last=null;}
 }
 const end=solution.timesMs.length-1;
 const index=scope.atEnd?end:Math.max(0,Math.min(end,Math.floor(scope.shownMs*end/scope.span)));
 if(scope.index!==index||scope.track!==phaseTrack){
  scope.index=index;scope.track=phaseTrack;samplePin={source:solution,index};applySample(phaseTrack,index);
 }
 scopeTools();return true;
}
function toggleScope(){
 if(!available||mode!=='physical'||dirty||document.hidden||!Number.isFinite(scopeFactor()))return;
 if(scope?.running){parkScope();view.schedule();return;}
 if(['playing','starting'].includes(audioVisual.status))audio?.stop?.('manual');
 if(!scope||scope.source!==solution||scope.atEnd){
  const fastest=Math.max(...keys.map(k=>solution.tracks[k].signal?.highestFrequency??solution.tracks[k].frequency));
  scope={source:solution,span:solution.params.windowMs*scopeFactor(),frameStep:1000*scopeFactor()/(8*fastest),
    shownMs:0,index:-1,track:null,atEnd:false};
 }
 quietMisses=0;scope.running=true;scope.last=null;scope.lateMs=0;scope.frameLimited=false;scopeTools();view.schedule();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){parkScope();retireCoilReturn();}else if(quietAwaiting){quietMisses=0;view?.schedule();}});
globalThis.addEventListener?.('pagehide',()=>{parkScope();retireCoilReturn();});
globalThis.addEventListener?.('freeze',()=>{parkScope();retireCoilReturn();});
globalThis.addEventListener?.('blur',retireCoilReturn);
const sampleIndex=()=>samplePin?.source===solution?samplePin.index:-1;
function applySample(key,index){
 const t=solution.timesMs[index],track=solution.tracks[key];
 if(!Number.isFinite(t)||!track||!available)return;
 phaseActive=true;phaseTrack=key;phaseDegrees=(t*track.frequency/1000%1)*360;
 $('phase-track').value=key;$('phase').value=String(Math.round(phaseDegrees));
}
function inspectSample(key,index,open){
 // Keep the actual solved sample, not a synthetic point at the nearest whole degree.
 if(dirty||drawn!==solution||document.hidden||!available||mode!=='wave'||
   !keys.includes(key)||!Number.isInteger(index)||index<0||index>=solution.timesMs.length)return;
 releaseScope();
 if(['playing','starting'].includes(audioVisual.status))audio?.stop?.('manual');
 samplePin={source:solution,index};applySample(key,index);paint();
 if(open){requested='physical';choose(requested);$('phase-track').focus();}
 else $('diagram').querySelector?.('[data-plot="'+key+'"]')?.focus();
}

function readPhase(shown,playing=false,track){
 // The parked manual scrub does not drive the membrane while the audio
 // route owns it. Use the model's actual slow-motion phase, never display
 // the stale manual phase or claim an unseen balance position during play.
 if(playing){
  if(shown?.playing&&Number.isFinite(shown.phase)){
   const degrees=shown.phase*180/Math.PI,rounded=Math.round(degrees);
   text('phase-angle',(keys.includes(track)?track.toUpperCase()+' 轨 · ':'')+'慢放相位 '+(Math.abs(degrees-rounded)>1e-6?'约 ':'')+(rounded%360)+'°');
  }else text('phase-angle','等待试听');
  text('phase-offset','试听中');
  $('phase')?.setAttribute('aria-valuetext',phaseTrack.toUpperCase()+' 轨手动设定 '+phaseDegrees+' 度；试听中，此设定未驱动膜片');
  return;
 }
 const value=shown?.value??0,signed=value===0?'平衡位':(value>0?'向前 +':'向后 −')+printable(Math.abs(value)).replace(/^约 /,'')+(shown?.membraneBelowGeometryPrecision===true?'（低于膜片网格精度）':'');
 const i=sampleIndex(),where=i<0?'':printable(solution.timesMs[i])+' ms · ';
 text('phase-angle',where+'相位 '+printable(phaseDegrees)+'°');
 text('phase-offset',signed);
 $('phase')?.setAttribute('aria-valuetext',where+printable(phaseDegrees)+' 度，'+signed);
}
function movePhase(){
 const degrees=Number($('phase').value),track=$('phase-track').value;
 if(mode!=='physical'||!available||!Number.isInteger(degrees)||degrees<0||degrees>360||!keys.includes(track))return;
 quietMisses=0;releaseScope();samplePin=null;phaseActive=true;phaseDegrees=degrees;phaseTrack=track;
 // A phase selection is quiet. If playback was in flight, park its routed voice first.
 if(['playing','starting'].includes(audioVisual.status))audio?.stop?.('manual');
 view?.schedule();
}
const shaped=r=>({a:{frequency:r['a-frequency'],amplitude:r['a-amplitude']},b:{frequency:r['b-frequency'],amplitude:r['b-amplitude']},windowMs:r.windowMs});
const sync=()=>{for(const f of ids)$(f).value=committed[f];$('windowMs').value=committed.windowMs;};
function paint(){
 const host=$('diagram'),width=host.clientWidth;
 const i=sampleIndex(),canPick=available;
 if(drawn===solution&&drawnWidth===width&&drawnPin===i&&drawnInspect===canPick)return;
 D?.render?.(host,{solution,compact:width<540,canPick,pin:i});drawn=solution;drawnWidth=width;drawnPin=i;drawnInspect=canPick;
}
const playback=()=>{for(const k of keys)$('play-'+k).disabled=dirty||playable!==solution;};
function draw(){frame=0;paint();playable=solution;playback();}
const queue=()=>{if(!frame)frame=requestAnimationFrame(draw);};
const dashes=state=>{
 const s=state?.status??state?.kind??'idle',track=String(state?.key??state?.track??lastTrack).toUpperCase();
 if(s==='starting'||s==='playing')releaseScope();
 audioVisual={status:s,track:track.toLowerCase(),amplitude:state?.amplitude,start:globalThis.performance?.now?.()??0};view?.schedule();
 const voice=solution.tracks[track.toLowerCase()]?.signal?.partials.length>1?'短合成音':'短纯音';
 const label={idle:'默认安静。先调低设备音量，点按只播一小段。',starting:'正在请求浏览器启动音频…',
 playing:'浏览器已开始播放 '+track+' 轨的'+voice+'。',silent:'这一轨的相对振幅为 0，没有启动声音。','too-small':'模型振幅仍非零，但低于播放精度，没有启动声音。',
 unsupported:'此浏览器不支持播放。仍可用波形和读数对照。',blocked:'浏览器没有允许播放。可再点一次，或直接用图对照。',
 error:'播放未开始。波形和参数仍可对照。',stopped:'播放已停止。',ended:'这次'+voice+'播放结束。'};
 text('audio-note',label[s]??label.idle);$('stop').disabled=s!=='playing'&&s!=='starting';
};
function refresh(){
 if(scope?.source!==solution)releaseScope();else if(dirty)parkScope();
 scopeTools();
 const {status,track,amplitude}=audioVisual;
 // These notices describe the last attempted amplitude, not a new setting.
 if((status==='silent'||status==='too-small')&&solution.tracks[track]?.amplitude!==amplitude)
   dashes({status:'idle',key:track});
 $('apply').disabled=!dirty;
 const timbre=Boolean(solution.timbre);
 text('f-label',timbre?'基频':'频率');text('a-label',timbre?'整周期 RMS':'相对振幅');
 for(const k of keys){
   const t=solution.tracks[k];
   text(k+'-fread',printable(t.frequency)+' Hz');
   text(k+'-aread',timbre?'约 '+fmt.format(t.signal.rms):printable(t.amplitude));
   text(k+'-period',t.periodObservable?'约 '+fmt.format(t.periodMs)+' ms':'振幅为 0，观察不到');
   text(k+'-window-cycles',t.wholeCyclesInWindow===null?'窗内不计周期':'窗内 '+t.wholeCyclesInWindow+' 个完整周期');
 }
 let why;
 if(timbre){
   const current=solution.tracks.b.signal,ratio=current.thirdRatio;
   why=ratio>0?'基频和周期没变。B 的 1320 Hz 振幅是其基频的 '+ratio*100+'%；两轨整周期 RMS 相同，不是按当前时窗估算，也不保证等响。'+
     (current.thirdPhase===180?' 反相改变了波形，不改变这条谐波的振幅。':''):
     '这时两轨都是 440 Hz 纯音。给 B 加入三次谐波，比较同一周期内的波形。';
 }else{
  const x=solution.comparison,flat=keys.some(k=>solution.tracks[k].status==='flat');
  why=x.sameFrequency&&x.sameAmplitude?'这两条当前设置相同。可只改一个量做对照。':
  x.sameFrequency?'两轨频率相同。非零波峰的时间间距不变，改变的是相对振幅。':
  x.sameAmplitude?'两轨相对振幅相同。频率更高的波，每个周期用时更短。':
  '两条轨道的频率和相对振幅都变了。要判断每个量的作用，可以只改一个。';
  if(keys.every(k=>solution.tracks[k].status==='flat'))why='两轨都是静音直线。不能从图上读出周期，也不能听到音调。';
  else if(flat)why+=' 有一轨为静音直线，不能用它听出音调或读出周期。';
  if(keys.some(k=>solution.tracks[k].periodObservable&&!solution.tracks[k].fullCycleInWindow))
    why+=' 有一轨的当前窗不足一整周期；周期由频率设置换算。';
  const a=solution.tracks.a,b=solution.tracks.b;
  if(!x.sameFrequency&&printable(a.frequency)===printable(b.frequency))why+=' 频率差小于此处显示精度。';
  if(a.periodObservable&&b.periodObservable&&a.periodMs!==b.periodMs&&fmt.format(a.periodMs)===fmt.format(b.periodMs))why+=' 周期差小于表格显示精度。';
  if(!x.sameAmplitude&&printable(a.amplitude)===printable(b.amplitude))why+=' 振幅差小于此处显示精度。';
 }
 text('reading',why);
 // The preview has its own clock. Remove the stale SVG at commit, and do
 // not allow the new preview until the matching graph gets a frame.
 if(samplePin&&samplePin.source!==solution){
  // A new committed dataset is a new experiment, never replay old coordinates.
  samplePin=null;phaseActive=false;phaseDegrees=0;if($('phase'))$('phase').value='0';view?.schedule();
 }
 $('diagram').setAttribute?.('aria-disabled',String(!available||dirty));
 if(drawn!==solution||drawnInspect!==available){paint();queue();}
 if(mode==='physical'&&phaseActive)view?.schedule();
 playback();
}
for(const f of ids)$(f).addEventListener('input',()=>{
 if(beforeTimbre)return;
 audio?.stop?.('parameters');dirty=ids.some(k=>$(k).value!==committed[k]);text('input-note',dirty?'还没应用。图和读数仍是上一组。':'');refresh();
});
// Reveal a submitted result in this scroll container only. Never scroll on typing.
function showInputResult(){
 if(!window.matchMedia('(orientation:portrait) and (min-width:320px) and (max-width:390px) and (min-height:667px) and (max-height:782px)').matches)return;
 const note=$('input-note');
 if(note.getBoundingClientRect().bottom>innerHeight)
   note.scrollIntoView({block:'nearest',inline:'nearest',container:'nearest'});
}
$('form').addEventListener('submit',e=>{
 e.preventDefault();if(beforeTimbre||!dirty)return;
 const r={...committed,...Object.fromEntries(ids.map(k=>[k,$(k).value]))},s=C.solve(shaped(r));
 if(!s.ok){
   text('input-note',s.message??'请核对该轨频率和振幅。');
   const id=String(s.field??'').replace('.','-');if(ids.includes(id))$(id).focus();showInputResult();return;
 }
 audio?.stop?.('parameters');committed=r;solution=s;dirty=false;text('input-note','已应用。想听时请重新点播放。');refresh();showInputResult();
});
// A window change is a different sample grid, not a different sound.
// Keep a quiet observation only at the identical solved time and values,
// never round to a nearby sample or carry a presented-frame receipt.
function windowPin(next){
 const i=sampleIndex(),canvas=$('canvas'),key=phaseTrack,old=solution;
 if(i<0||!phaseActive||!available||dirty||document.hidden||scope?.running||
    ['playing','starting'].includes(audioVisual.status)||!keys.includes(key)||!next?.ok)return -1;
 const time=old.timesMs[i],j=next.timesMs.indexOf(time);
 if(!Number.isFinite(time)||j<0||!keys.every(k=>{
  const a=old.tracks[k],b=next.tracks[k];
  return a.frequency===b.frequency&&a.amplitude===b.amplitude&&a.signal===b.signal&&Object.is(a.samples[i],b.samples[j]);
 }))return -1;
 if(mode==='wave')return drawn===old&&drawnPin===i&&drawnInspect?j:-1;
 const seen=lastQuietFrame;
 return mode==='physical'&&!quietAwaiting&&canvas?.dataset.rendered==='true'&&canvas.clientWidth>0&&canvas.clientHeight>0&&
  seen?.source===old&&seen.track===key&&seen.args===lastPresentedFrameArgs&&seen.args.status==='inspect'&&
  Object.is(seen.args.sampleValue,old.tracks[key].samples[i])&&seen.args.phase===phaseDegrees*Math.PI/180?j:-1;
}
function restoreWindowPin(index){
 if(index<0)return;
 samplePin={source:solution,index};applySample(phaseTrack,index);
}
$('windowMs').addEventListener('change',e=>{
 if(beforeTimbre){compareTimbre(e.target.value,true);return;}
 const r={...committed,windowMs:e.target.value},s=C.solve(shaped(r));if(!s.ok)return;
 const pin=windowPin(s);
 audio?.stop?.('window');committed=r;solution=s;restoreWindowPin(pin);refresh();
});
function compareTimbre(windowMs,windowOnly=false){
 const ratio=$('timbre-b').value, phase=$('timbre-phase');
 phase.disabled=ratio==='sine';
 if(phase.disabled)phase.value='0';
 const s=C.compareTimbre(windowMs,ratio,Number(phase.value));if(!s.ok)return;
 const pin=windowOnly?windowPin(s):-1;
 audio?.stop?.('parameters');solution=s;restoreWindowPin(pin);refresh();
}
function timbreTools(enabled){
 $('pure-fields').hidden=enabled;$('timbre-tools').hidden=!enabled;$('apply').hidden=enabled;
 $('timbre-case').setAttribute('aria-pressed',String(enabled));
}
function leaveTimbre(){
 if(!beforeTimbre)return;
 audio?.stop?.('parameters');
 const {previous,draft,note,wasDirty,previousView,observation,coilReturnZoom}=beforeTimbre;beforeTimbre=null;
 solution=previous;dirty=wasDirty;sync();
 // Return to the original observation, never a phase or sample from the other case.
 ({phaseActive,phaseDegrees,phaseTrack,samplePin,scope}=observation);
 $('phase-track').value=phaseTrack;$('phase').value=String(Math.round(phaseDegrees));
 for(const f of ids)$(f).value=draft[f];
 text('input-note',note);timbreTools(false);requested=previousView;choose(requested);
 // A temporary waveform comparison may return to the earlier close look;
 // an explicitly new coil visit still uses choose()'s original 1× fit.
 const canvas=$('canvas');
 if(coilReturnZoom&&previousView==='coil'&&coilFramed&&available&&view===coilReturnZoom.view&&solution===coilReturnZoom.source&&
  !document.hidden&&document.hasFocus?.()!==false&&canvas?.clientWidth===coilReturnZoom.width&&canvas?.clientHeight===coilReturnZoom.height)
  view.setZoom(coilReturnZoom.zoom);
 refresh();
}
$('timbre-case').addEventListener('click',()=>{
 if(beforeTimbre){leaveTimbre();return;}
 beforeTimbre={previous:solution,wasDirty:dirty,note:$('input-note').textContent,previousView:requested,coilReturnZoom:currentCoilZoom(),
   draft:Object.fromEntries(ids.map(f=>[f,$(f).value])),
   observation:{phaseActive,phaseDegrees,phaseTrack,samplePin,
     scope:scope?.source===solution?{...scope,running:false,last:null,lateMs:0}:null}};
 $('timbre-b').value='third';$('timbre-phase').value='0';$('windowMs').value='5';dirty=false;
 text('input-note','');timbreTools(true);requested='wave';choose(requested);compareTimbre('5');
});
for(const id of ['timbre-b','timbre-phase'])$(id).addEventListener('change',()=>{
 if(beforeTimbre)compareTimbre($('windowMs').value);
});
for(const name of ['frequency','amplitude'])$(name+'-case').addEventListener('click',()=>{
 if(document.hidden)return;
 if(beforeTimbre)leaveTimbre();
 if(dirty){text('input-note','先应用修改的参数，或还原原值。');return;}
 // Keep the teacher's exact committed A and observation window. Match
 // only the other B quantity; retain B's chosen target if it differs.
 const other=name==='frequency'?'amplitude':'frequency',
   same=name==='frequency'?'sameFrequency':'sameAmplitude',match=name==='frequency'?'sameAmplitude':'sameFrequency',
   r={...committed,['b-'+other]:committed['a-'+other]};
 let s=C.solve(shaped(r));
 if(s.ok&&s.comparison[same]){
  // The original classroom examples supply legal, distinct alternatives.
  for(const track of ['b','a']){
   r['b-'+name]=String(preset[name][track][name]);s=C.solve(shaped(r));
   if(s.ok&&!s.comparison[same])break;
  }
 }
 if(!s.ok||s.comparison[same]||!s.comparison[match])return;
 audio?.stop?.('parameters');committed=r;solution=s;dirty=false;sync();
 text('input-note',name==='frequency'?'保持 A 轨；B 只对照频率。':'保持 A 轨；B 只对照相对振幅。');refresh();
});
for(const k of keys)$('play-'+k).addEventListener('click',e=>{
 if(dirty||playable!==solution)return;
 lastTrack=k;
 if(!audio){dashes({status:'unsupported'});return;}
 const {frequency,amplitude,signal}=solution.tracks[k];
 const result=audio.play({frequency,amplitude,signal},e,k);
 if(result?.catch)result.catch(()=>dashes({status:'error',key:k}));
});
$('stop').addEventListener('click',()=>audio?.stop?.('manual'));
$('full').addEventListener('click',async()=>{text('full-note','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch{text('full-note','此浏览器不允许全屏，可以直接投屏或放大页面。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{const now=document.fullscreenElement===$('lab');$('exit-full').hidden=!now;if(now){full=true;$('exit-full').focus();}else if(full){full=false;$('full').focus();}queue();});
try{audio=A?.create?.({onState:dashes})??null;}catch{}
if(typeof ResizeObserver==='function'){
 const canvas=$('canvas'),ro=new ResizeObserver(entries=>{
  // The shared viewport skips an unmeasurable canvas without calling this lab.
  // Do not carry its previous slow cadence into the first paint after reflow.
  if(scope?.running&&canvas&&entries?.some(e=>e.target===canvas&&(e.contentRect.width<2||e.contentRect.height<2))){
   scope.last=null;scope.lateMs=0;
  }
  queue();
 });
 ro.observe($('diagram'));if(canvas)ro.observe(canvas);
}else window.addEventListener('resize',queue);
const chart=$('diagram');
function chartRail(e){
 const group=e.target?.closest?.('[data-track]'),key=group?.getAttribute('data-track');
 return group&&chart.contains?.(group)&&keys.includes(key)?{key,plot:group.querySelector('[data-plot]')}:null;
}
chart?.addEventListener?.('click',e=>{
 const rail=chartRail(e),box=rail?.plot?.getBoundingClientRect(),x=e.clientX,y=e.clientY;
 if(!box||!Number.isFinite(x)||!Number.isFinite(y)||!(box.width>0&&box.height>0)||
   x<box.left-.5||x>box.left+box.width+.5||y<box.top-.5||y>box.top+box.height+.5)return;
 inspectSample(rail.key,Math.round(Math.max(0,Math.min(1,(x-box.left)/box.width))*(solution.timesMs.length-1)),true);
});
chart?.addEventListener?.('keydown',e=>{
 const rail=chartRail(e);if(!rail||e.target!==rail.plot||e.ctrlKey||e.metaKey||e.altKey)return;
 const i=Math.max(0,sampleIndex()),end=solution.timesMs.length-1,step=e.shiftKey?16:1;
 const index={ArrowLeft:Math.max(0,i-step),ArrowRight:Math.min(end,i+step),Home:0,End:end,Enter:i,' ':i}[e.key];
 if(index===undefined)return;
 e.preventDefault();inspectSample(rail.key,index,e.key==='Enter'||e.key===' ');
});
function choose(next,recovering=false){
 lastPresentedCoilZoom=null;
 // A new physical/coil inspection within the comparison is deliberate;
 // its user-directed view is not a continuation of the parked close look.
 if(beforeTimbre&&next!=='wave')beforeTimbre.coilReturnZoom=null;
 quietMisses=0;
 const coil=available&&next==='coil'&&typeof instrument?.inspectCoil==='function';
 mode=available?(coil?'physical':next):'wave';
 // Automatic surface loss parks the current silent observation. An
 // intentional switch to the waveform still ends that transport.
 if(mode!=='physical'&&!recovering)releaseScope();scopeTools();
 if(!$('model'))return;
 // The isolated 3.6× assembly has its own fitted entry. Inheriting
 // the ordinary bench's zoom can clip the windings and terminal bridge.
 // Keep the actual bearing and phase, and restore the bench's own zoom.
 if(coil!==coilFramed){
  if(coil){ordinaryZoom=view?.getZoom?.()??null;view?.setZoom?.(1);}
  else{if(Number.isFinite(ordinaryZoom))view?.setZoom?.(ordinaryZoom);ordinaryZoom=null;}
  coilFramed=coil;
 }
 instrument?.inspectCoil?.(coil);
 const note=$('visual-note'),surface=$('canvas');
 if(note)note.textContent=coil?'音圈特写 · 磁路局部剖开，纸盆、弹波与外壳隐藏 · 示意绕组':'膜片慢动作示意 · 未录音';
 if(surface)surface.setAttribute('aria-label',coil?'同一扬声器的实际磁路局部剖面、音圈和软引线，可环视并手动调相位。':'扬声器和模型麦克风。可拖动环视，或用方向键旋转。');
 $('coil')?.setAttribute('aria-pressed',String(coil));
 $('model').hidden=mode!=='physical';$('diagram').hidden=mode!=='wave';$('view-tools').hidden=!available;
 if($('phase-tools'))$('phase-tools').hidden=mode!=='physical';
 for(const k of ['physical','wave'])$(k).setAttribute('aria-pressed',String(!coil&&mode===k));
 view?.setActive(mode==='physical');queue();
}
if($('canvas')&&globalThis.SoundWaveInstrument&&globalThis.ApparatusViewport){
 try{
  instrument=globalThis.SoundWaveInstrument.create(globalThis.THREE);
  view=globalThis.ApparatusViewport.create({canvas:$('canvas'),object:instrument.object,target:[0,.73,0],radius:3.35,initial:{azimuth:337,elevation:26,zoom:1},
    onNeeded:stamp=>{
      if(audioVisual.status==='playing')audio?.refreshPlayback?.();
      const {status,track,start}=audioVisual,busy=status==='playing'||status==='starting';
      const before=!busy&&scope?{scope:{...scope},phaseActive,phaseDegrees,phaseTrack,samplePin,
        degreesInput:$('phase').value,trackInput:$('phase-track').value}:null;
      if(!busy)advanceScope(stamp);
      const
        inspect=phaseActive&&!busy,t=solution.tracks[inspect?phaseTrack:track]??solution.tracks.a;
      const args={status:inspect?'inspect':status,frequency:t.frequency,amplitude:t.amplitude,signal:t.signal,
        sampleSignal:C.sampleTimbre,...(inspect?{phase:phaseDegrees*Math.PI/180,sampleValue:t.samples[sampleIndex()]}:{elapsed:Math.max(0,(stamp-start)/1000)})};
      const shown=instrument.setFrame(args);
      if(busy){
        lastPresentedCoilZoom=null;
        // The audio route is independent of the model's visual submission.
        // Its clock may advance, but a phase is not shown until the matching
        // membrane frame is actually presented by the same viewport.
        $('canvas').dataset.playback=status;
        return {afterFrame(presented){
          if(presented){
            lastPresentedFrameArgs=args;
            if($('phase-read'))readPhase(shown,true,track);
          }else{
            instrument.setFrame(lastPresentedFrameArgs??{});
            if($('phase-read')){
              text('phase-angle','画面尚未呈现');
              text('phase-offset','试听中');
              $('phase')?.setAttribute('aria-valuetext','试听中，画面尚未呈现，未确认膜片位置');
            }
          }
          return status==='playing'&&!document.hidden;
        }};
      }
      // Quiet visual observation uses the same receipt and can park its clock.
      // A solved model or an offscreen rendering is not an observed phase.
      return {afterFrame(presented){
        if(presented){
          quietMisses=0;quietAwaiting=false;lastPresentedFrameArgs=args;lastQuietFrame={source:solution,args,track:inspect?phaseTrack:track};scopeTools();
          const canvas=$('canvas'),zoom=view?.getZoom?.();
          lastPresentedCoilZoom=coilFramed&&available&&Number.isFinite(zoom)&&canvas?.clientWidth>0&&canvas.clientHeight>0?
            {view,source:solution,zoom,width:canvas.clientWidth,height:canvas.clientHeight,phaseActive,phaseDegrees,phaseTrack,pin:samplePin}:null;
          if($('phase-read'))readPhase(shown,false,track);
          $('canvas').dataset.playback=status;
          return scope?.running===true&&!document.hidden;
        }
        lastPresentedCoilZoom=null;
        if(before){
          ({scope,phaseActive,phaseDegrees,phaseTrack,samplePin}=before);scope.last=null;scope.lateMs=0;
          $('phase').value=before.degreesInput;$('phase-track').value=before.trackInput;
        }
        instrument.setFrame(lastPresentedFrameArgs??{});
        quietAwaiting=true;quietMisses++;
        if(quietMisses>=6||document.hidden||document.visibilityState==='hidden')parkScope();
        scopeTools();
        if(!lastQuietFrame||lastPresentedFrameArgs!==lastQuietFrame.args||lastQuietFrame.source!==solution||lastQuietFrame.track!==(inspect?phaseTrack:track)||
           (!before&&args.phase!==lastQuietFrame.args.phase)){
          text('phase-angle','画面尚未呈现');text('phase-offset','—');
          $('phase')?.setAttribute('aria-valuetext','画面尚未呈现，未确认膜片位置');
        }
        return quietMisses<6&&!document.hidden&&mode==='physical';
      }};
    },
    onLost:()=>{parkScope();retireCoilReturn();available=false;choose('wave',true);},onRestored:()=>{available=true;choose(requested);}
  });
  available=!!view;if(!available){instrument.dispose();instrument=null;}
 }catch{view=null;available=false;}
 $('scope-run')?.addEventListener('click',toggleScope);
 $('phase')?.addEventListener('input',movePhase);
 $('phase-track')?.addEventListener('change',()=>{
   quietMisses=0;const selected=$('phase-track').value;
   if(scope&&mode==='physical'&&available&&keys.includes(selected)){
    phaseTrack=selected;view.schedule();return;
   }
   const i=sampleIndex(),k=$('phase-track').value;if(i<0||mode!=='physical'||!available||!keys.includes(k)){movePhase();return;}
   if(['playing','starting'].includes(audioVisual.status))audio?.stop?.('manual');
   applySample(k,i);view?.schedule();
 });
 for(const k of ['physical','coil','wave'])$(k)?.addEventListener('click',()=>{requested=k;choose(k);});
 choose(requested);
}
sync();refresh();
})();
