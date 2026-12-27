(() => {
'use strict';
const {DigestiveRouteCore:C,DigestiveRouteStage:G,DigestiveRouteProof:E}=globalThis;
const get=id=>document.getElementById(id);
const e=Object.fromEntries('digestive-viewport digestive-canvas digestive-diagram view-tools view-front view-top view-bottom route-progress current-organ route-message route-stop-list route-next route-prev restart organ-choices'.split(' ').map(k=>[k,get(k)]));
const v=e['digestive-viewport'],canvas=e['digestive-canvas'],diagram=e['digestive-diagram'],report=e['route-message'],slider=e['route-progress'],tools=e['view-tools'];
if(!C||!E){report.textContent='教具未完整加载，请刷新。';return;}
const model=C.buildModel(),stops=model.stops,labels=new Map([...model.organs,...model.helpers].map(o=>[o.id,o.label]));
const initial='点一个器官，猜食物下一站。';
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
let t=0,guess=null,stage=null,parked=null,frame=0,view='front',comment='',lastStop=-1,pageAway=false;
const plain=(el,x)=>{if(el.textContent!==x)el.textContent=x};
const data=(el,k,x)=>{const s=String(x);if(el.dataset[k]!==s)el.dataset[k]=s};
// Preserve native Home/End: the slider endpoints must belong only to
// the actual first and last route states, even inside the last rounded tick.
const sliderValue=()=>String(t===0?0:t===1?10000:Math.max(1,Math.min(9999,Math.round(t*10000))));
function labelsAndRoute(s){
  data(v,'foodT',t);data(v,'organ',s.organId);data(v,'guess',guess||'');data(v,'xyz',s.point.map(x=>x.toFixed(6)).join(','));
  plain(e['current-organ'],t===1?'消化道出口':labels.get(s.organId)||'');
  slider.value=sliderValue();slider.setAttribute('aria-valuetext',t===1?'消化道出口':labels.get(s.organId)||'');
  e['route-prev'].disabled=t===0;
  if(t===1&&document.activeElement===e['route-next'])e['route-prev'].focus({preventScroll:true});
  e['route-next'].disabled=t===1;
  const idx=Math.max(0,stops.findIndex(o=>o.id===s.organId));
  // The exit is not an additional organ, nor is the food still in the rectum.
  const current=t===1?stops.length:idx;
  if(current!==lastStop){
    lastStop=current;
    e['route-stop-list'].replaceChildren(...stops.slice(0,idx+1).map((o,i)=>{const li=document.createElement('li');li.textContent=o.label;if(i===current)li.setAttribute('aria-current','step');return li;}));
  }
  plain(report,comment||(t===1?'经过大肠末段直肠，到达肛门；残渣从肛门排出。':initial));
}
function paint(){
  const s=C.sample(model,t);if(!s)return;
  labelsAndRoute(s);
  if(stage){
    try{if(stage.update({t,guess})===false){fallback();return;}syncView();return;}catch(_){fallback();return;}
  }
  const active=document.activeElement;
  const fallbackFocus=diagram.contains(active)?active.closest('[data-organ]')?.getAttribute('data-organ'):null;
  diagram.innerHTML=E.render(model,{t,guess});
  if(fallbackFocus){const fresh=[...diagram.querySelectorAll('[data-organ]')].find(n=>n.getAttribute('data-organ')===fallbackFocus);fresh?.focus?.({preventScroll:true});}
}
function syncView(){
  const p=stage?.getView();if(!p)return;
  data(canvas,'yaw',p.yaw);data(canvas,'pitch',p.pitch);
  for(const k of ['front','top','bottom'])e['view-'+k].setAttribute('aria-pressed',String(view===k));
}
function fallback(keep=false){
  const before=stage;stage=null;
  if(before){if(keep)parked=before;else try{before.dispose();}catch(_){}}
  if(document.activeElement===canvas||tools.contains(document.activeElement))slider.focus();
  canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diagram.hidden=false;data(v,'renderMode','2d');paint();
}
function install(){
  if(!G?.create){fallback();return;}
  canvas.hidden=false;canvas.tabIndex=0;
  try{stage=parked||G.create(canvas,{model,onPick:choose,canZoom:()=>frame===0&&!pageAway&&!document.hidden,onOrbit(){view='';syncView();}});}catch(_){stage=null;}
  parked=null;
  if(!stage){fallback();return;}
  tools.hidden=false;data(v,'renderMode','3d');stage.resize?.();paint();
  if(!stage)return;
  // The SVG's keyboard actions disappear in 3D. Give a focused organ its
  // existing equivalent before hiding the SVG; do not choose it again.
  const focused=document.activeElement;
  if(document.hasFocus?.()!==false&&diagram.contains(focused)){
    const organ=focused.closest('[data-organ]')?.getAttribute('data-organ');
    const list=e['organ-choices'],peer=[...list.children].find(b=>b.dataset.organ===organ);
    if(peer){if(list.parentElement?.tagName==='DETAILS')list.parentElement.open=true;peer.focus();}
    else slider.focus();
  }
  diagram.hidden=true;
}
function stop(){if(frame){cancelAnimationFrame(frame);frame=0;}}
function presentStep(next,nextGuess,nextComment){
  const sample=C.sample(model,next);
  if(!sample||pageAway||document.hidden)return false;
  if(stage){
    const active=stage;
    try{
      if(active.update({t:next,guess:nextGuess})===false){fallback();return false;}
      if(stage!==active)return false;
      // A transient suspended stage deliberately returns true for its
      // recoverable surface. A clock step needs this frame's actual marker.
      if(!active.hasRoutePresented()){
        active.update({t,guess}); // restore the last committed real model
        return false;
      }
      t=next;guess=nextGuess;comment=nextComment;labelsAndRoute(sample);syncView();
      return true;
    }catch(_){fallback();return false;}
  }
  const r=diagram.getBoundingClientRect();
  if(diagram.hidden||!(r.width>1&&r.height>1))return false;
  t=next;guess=nextGuess;comment=nextComment;paint();return true;
}
function jump(plan){
  const {target,animate,guess:nextGuess,comment:nextComment}=plan;
  if(!Number.isFinite(target)||target<0||target>1)return;
  stop();const start=t,finish=target;
  if(stage?.ensureRouteView?.(start,finish,animate&&!motion.matches)===false)return;
  if(!animate||motion.matches||start===finish){t=finish;guess=nextGuess;comment=nextComment;paint();return;}
  if(pageAway||document.hidden)return;
  let last=null,elapsed=0;
  const duration=Math.min(1050,320+Math.abs(finish-start)*3000);
  function tick(ms){
    frame=0;
    if(pageAway||document.hidden||!Number.isFinite(ms)||(last!==null&&ms<last))return;
    // Do not bridge a missed wall-clock interval with an unseen leap.
    const nextElapsed=elapsed+(last===null?0:Math.min(120,ms-last));
    const f=Math.min(1,nextElapsed/duration),next=f===1?finish:start+(finish-start)*f;
    if(!presentStep(next,nextGuess,nextComment))return;
    last=ms;elapsed=nextElapsed;
    if(f<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
}
function run(action,value){
  const plan=C.routeCommand(model,t,action,value);
  if(!plan)return false;
  jump(plan);return true;
}
function choose(id){run('pick',id);}
e['route-next'].onclick=()=>{run('step',1);};
e['route-prev'].onclick=()=>{run('step',-1);};
e.restart.onclick=()=>{run('reset');};
slider.oninput=()=>{if(!run('seek',slider.value))slider.value=sliderValue();};
const pickOrder=['stomach','liver','esophagus','large','mouth','pancreas','rectum','small'];
for(const id of pickOrder){
  if(!labels.has(id))continue;
  const b=document.createElement('button');b.type='button';b.textContent=labels.get(id);b.dataset.organ=id;b.onclick=()=>choose(id);e['organ-choices'].append(b);
}
diagram.addEventListener('click',event=>{const id=event.target.closest('[data-organ]')?.getAttribute('data-organ');if(id)choose(id);});
diagram.addEventListener('keydown',event=>{
  if(event.key!=='Enter'&&event.key!==' ')return;
  const id=event.target.closest('[data-organ]')?.getAttribute('data-organ');
  if(id){event.preventDefault();choose(id);}
});
for(const k of ['front','top','bottom'])e['view-'+k].onclick=()=>{if(!stage)return;view=k;if(k==='front')stage.reset();else stage.preset(k);syncView();};
canvas.addEventListener('keydown',event=>{
  const deltas={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
  if(!stage)return;if(event.key==='Home'){event.preventDefault();stage.reset();view='front';}else if(deltas[event.key]){event.preventDefault();stage.rotate(...deltas[event.key]);view='';}else return;
  syncView();
});
window.addEventListener('pagehide',()=>{pageAway=true;stop();});
window.addEventListener('pageshow',()=>{pageAway=false;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();fallback(true);});
canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(install));
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{try{stage?.resize();}catch(_){fallback();}}).observe(v);
install();
})();
