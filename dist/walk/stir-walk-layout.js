/* Geometry only. Feed this result to the original Stir Inspector and Scope.
 * CSS positions and which controls are shown always come from the live DOM. */
(function(g,make){'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirWalkLayout=api;
})(globalThis,function(){'use strict';
 const F=Object.freeze,PRECISE=F({width:302,height:170}),WHOLE=F({width:100,height:88}),
  EDGE=9,GAP=6,EPS=1e-7,clip=new Set(['hidden','clip','auto','scroll']),
  HUD=['.topbar','.statusWidget','.keys','.movement','#enter-hall','#stop-travel'];
 const finite=(...v)=>v.every(Number.isFinite);
 const r=(left,top,right,bottom)=>({left,top,right,bottom});
 const complete=b=>!!b&&finite(b.left,b.top,b.right,b.bottom)&&b.right>b.left&&b.bottom>b.top;
 const w=b=>b.right-b.left,h=b=>b.bottom-b.top;
 const contain=(a,b)=>complete(a)&&complete(b)&&b.left>=a.left-EPS&&b.top>=a.top-EPS&&b.right<=a.right+EPS&&b.bottom<=a.bottom+EPS;
 const intersect=(a,b)=>r(Math.max(a.left,b.left),Math.max(a.top,b.top),Math.min(a.right,b.right),Math.min(a.bottom,b.bottom));
 const axes=b=>[b.left,b.top,b.right,b.bottom];
 const equal=(a,b)=>complete(a)&&complete(b)&&a.width===b.width&&a.height===b.height&&axes(a).every((v,i)=>v===axes(b)[i]);
 const size=(b,need)=>complete(b)&&w(b)>=need.width&&h(b)>=need.height;
 function measure({viewport,canvas,dock,status,extras=[]}={}){
  const doc=canvas?.ownerDocument,win=doc?.defaultView,main=viewport?.parentElement;
  const boxes=new Map(),styles=new Map(),seen=new Map();
  function box(n){
   if(!n)return null;
   if(!boxes.has(n)){
    const e=n.getBoundingClientRect?.(),b=e&&{...r(e.left,e.top,e.left+e.width,e.top+e.height),width:e.width,height:e.height};
    boxes.set(n,complete(b)?b:null);
   }
   return boxes.get(n);
  }
  function css(n){
   if(!styles.has(n))styles.set(n,win.getComputedStyle(n));
   return styles.get(n);
  }
  function shown(n){
   if(!n||n.ownerDocument!==doc||n.isConnected!==true)return false;
   if(!seen.has(n)){
    const s=css(n);
    // Visibility is computed on the node; a visible child can override a
    // parent's CSS visibility. display/hidden suppress the entire subtree.
    let ok=s?.visibility!=='hidden'&&s?.visibility!=='collapse';
    for(let p=n;ok&&p;p=p.parentElement){
     const style=p===n?s:css(p);
     if(p.hidden||style?.display==='none')ok=false;
    }
    seen.set(n,!!s&&ok);
   }
   return seen.get(n);
  }
  function clippingBox(n,bounds,outer){
   let b=outer;
   for(let a=n.parentElement;a;a=a.parentElement){
    const c=css(a);
    if(!c||c.display==='contents')continue;
    const horizontal=clip.has(c.overflowX||c.overflow),vertical=clip.has(c.overflowY||c.overflow);
    if(!horizontal&&!vertical)continue;
    const x=box(a);if(!x)return null;
    // When available, use the scroll/clip area's real inner bounds
    // rather than giving the border or vertical scrollbar to the stage.
    const sx=a.offsetWidth>0?w(x)/a.offsetWidth:1,sy=a.offsetHeight>0?h(x)/a.offsetHeight:1;
    const hasX=Number.isFinite(a.clientLeft)&&Number.isFinite(a.clientWidth)&&a.clientWidth>=0;
    const hasY=Number.isFinite(a.clientTop)&&Number.isFinite(a.clientHeight)&&a.clientHeight>=0;
    const left=hasX?Math.max(x.left,x.left+a.clientLeft*sx):x.left,top=hasY?Math.max(x.top,x.top+a.clientTop*sy):x.top;
    const right=hasX?Math.min(x.right,left+a.clientWidth*sx):x.right,bottom=hasY?Math.min(x.bottom,top+a.clientHeight*sy):x.bottom;
    const parent=r(horizontal?left:-Infinity,vertical?top:-Infinity,horizontal?right:Infinity,vertical?bottom:Infinity);
    b=intersect(b,parent);
    if(!complete(b)||bounds&&!contain(b,bounds))return null;
   }
   return b;
  }
  let rect=null;
  const result=(reason,safeRegion=null)=>F({width:rect?.width??0,height:rect?.height??0,rect,
   safeRegion:safeRegion&&F(safeRegion),wholeSpace:size(safeRegion,WHOLE),precisionSpace:size(safeRegion,PRECISE),reason});
  try{
   if(!doc||!main?.contains?.(viewport)||!viewport.contains?.(canvas)||canvas.tagName!=='CANVAS'||
     typeof win?.getComputedStyle!=='function'||!Array.isArray(extras))return result('dom-unavailable');
   const area=box(canvas),vp=box(viewport);
   if(!area||!vp)return result('invalid-viewport');
   // Preserve the DOM's exact width/height, not re-subtracted translated
   // endpoints; Scope requires identical CSS pixel dimensions.
   rect=F({...area});
   if(!equal(area,vp)||!shown(viewport)||!shown(canvas))return result('canvas-viewport-mismatch');
   if(doc.hidden===true||doc.visibilityState&&doc.visibilityState!=='visible')return result('hidden-document');
   if(['directory','lab','destinations'].some(id=>doc.getElementById(id)?.open===true))return result('menu-open');
   const fallback=doc.getElementById('no-webgl');
   if(shown(fallback)&&box(fallback))return result('webgl-fallback');
   if(!dock||!main.contains(dock)||!shown(dock))return result('dock-unavailable');
   for(let a=dock;a;a=a.parentElement){
    const s=css(a);
    if(a.inert||s?.contentVisibility==='hidden'||s?.opacity!==undefined&&s.opacity!==''&&Number(s.opacity)===0)
     return result('dock-unavailable');
   }
   let visual=area;
   if(win.visualViewport){
    const v=win.visualViewport,part=r(v.offsetLeft,v.offsetTop,v.offsetLeft+v.width,v.offsetTop+v.height);
    if(!complete(part))return result('invalid-visual-viewport');
    visual=intersect(area,part);
   }
   // A valid visible scene remains within its CSS canvas coordinate space.
   // A cropped dock is not a licence to hide unusable teaching controls.
   visual=clippingBox(canvas,null,visual);
   if(!complete(visual))return result('canvas-clipped');
   const dockBox=box(dock);
   if(!contain(visual,dockBox)||!clippingBox(dock,dockBox,visual))return result('dock-clipped');
   // Its accessible short-screen guidance replaces, not certifies, the dock.
   // This CSS profile does not depend on any data or current camera receipt.
   if(css(dock)?.getPropertyValue?.('--stir-aisle-unavailable')?.trim()==='1')return result('dock-too-short');
   const optional=HUD.map(q=>main.querySelector(q));
   const statusBox=status??dock.querySelector('.stir-hall-observation')??main.querySelector('.stir-hall-observation');
   const known=Array.from(new Set([dock,statusBox,...optional,...extras])).filter(shown);
   for(const el of known){
    const b=box(el);
    if(el===statusBox&&b&&(!contain(visual,b)||!clippingBox(el,b,visual)))return result('status-clipped');
    if(extras.includes(el)&&(!b||!contain(visual,b)||!clippingBox(el,b,visual)))return result('extra-controls-clipped');
   }
   // Protect actual hit targets if a broken dock used overflow:visible
   // without increasing the section bounds. Hidden controls don't consume
   // space, but clipped visible controls cannot be called usable.
   const part=Array.from(dock.querySelectorAll('button,select,input,textarea,a')).filter(shown);
   for(const el of part){
    const b=box(el);
    if(!b||!contain(visual,b)||!clippingBox(el,b,visual))return result('dock-control-clipped');
    if(!contain(dockBox,b))known.push(el);
   }
   const rel=b=>r(b.left-area.left,b.top-area.top,b.right-area.left,b.bottom-area.top),
    base=intersect(rel(visual),r(EDGE,EDGE,area.width-EDGE,area.height-EDGE));
   if(!size(base,WHOLE))return result('too-small');
   const occupied=known.map(box).filter(Boolean).map(rel).map(b=>intersect(base,r(
    Math.floor(b.left-GAP),Math.floor(b.top-GAP),Math.ceil(b.right+GAP),Math.ceil(b.bottom+GAP)
   ))).filter(complete);
   const safe=free(base,occupied);
   return safe?result(size(safe,PRECISE)?'ok':'whole-only',safe):result('too-small');
  }catch(_){return result('dom-unavailable');}
 }
 function free(base,blocks){
  // Sweep exact blocked x-edges, merging their occupied y-intervals.
  // A maximal surviving rectangle ends at a canvas or obstacle edge.
  const xs=[...new Set([base.left,base.right,...blocks.flatMap(b=>[b.left,b.right])])].sort((a,b)=>a-b);
  const cy=(base.top+base.bottom)/2,cx=(base.left+base.right)/2;
  let best=null,memo=null;
  function offer(next){
   if(!size(next,WHOLE))return;
   const a=w(next),b=h(next);
   // Extra unused width cannot compensate for a low-height unreadable
   // slit. Actual shaft and sightline precision are the optics layer's job.
   const rank=[+size(next,PRECISE),Math.min(a/PRECISE.width,b/PRECISE.height),a*b,
    -Math.hypot((next.left+next.right)/2-cx,(next.top+next.bottom)/2-cy)];
   const i=memo?rank.findIndex((x,j)=>Math.abs(x-memo[j])>EPS):-1;
   if(!best||i>=0&&rank[i]>memo[i]){best=next;memo=rank;}
  }
  for(let a=0;a<xs.length-1;a++)for(let b=a+1;b<xs.length;b++){
   const x=xs[a],y=xs[b];if(y-x<WHOLE.width)continue;
   let top=base.top;
   for(const q of blocks.filter(n=>n.left<y&&n.right>x).sort((l,r0)=>l.top-r0.top)){
    if(q.top>top)offer(r(x,top,y,q.top));
    top=Math.max(top,q.bottom);
   }
   offer(r(x,top,y,base.bottom));
  }
  return best;
 }
 return F({measure,thresholds:F({whole:WHOLE,precision:PRECISE})});
});
