(() => {
'use strict';
const $=id=>document.getElementById('cf-'+id),C=globalThis.ColdFrontCore,D=globalThis.ColdFrontDiagram,E=globalThis.ColdFrontEvidence;
const fields=['temperature','lift','dewA','dewB'],radios=[...document.querySelectorAll('input[name="cf-guess"]')];
const write=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
const set=(id,k,v)=>$(id).setAttribute(k,String(v));
const initial=()=>Object.fromEntries(Object.entries(C.defaults).map(([k,v])=>[k,String(v)]));
let committed=initial(),live=C.solve(committed),dirty=false,guess='',checked=false,direct=false,frame=0,full=false;
let model=null,view=null,requested='solid',available=false,mode='flat',prepared=null,frontGrip=null,levelPins=null;
let pageAway=false,draftChoice=null;
const visiblePage=()=>!pageAway&&!document.hidden&&document.visibilityState!=='hidden';
const peek=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
const checkedGuess=()=>checked&&!dirty&&!!guess;
const shown=()=>direct||checkedGuess();
const answer=()=>{const a=live.groups.a.status!=='below',b=live.groups.b.status!=='below';return a&&b?'both':a?'a':b?'b':'none';};
const queue=()=>{
 if(!visiblePage())return;
 frontGrip?.checkSize();
 if(mode!=='flat'){view?.schedule();return;}
 if(!frame)frame=requestAnimationFrame(draw);
};
function draw(){
 frame=0;
 const h=$('diagram');
 if(visiblePage()&&mode==='flat')D?.render?.(h,{solution:live,result:live,revealed:shown(),compact:h.clientWidth<530});
}
/* The blue ground-front teeth have a real position measured in km. Move that
 * very object, not its screen picture. The original slider remains the source
 * of the allowed 10–50 km steps and of the thermodynamic evidence. */
function installFrontGrip(canvas,volume){
 const T=globalThis.THREE,root=volume.group,rib=root.getObjectByName('ground-front-rib'),
   parcel=root.getObjectByName('warm-parcel-witness'),head=root.getObjectByName('warm-lift-head'),
   foot=root.getObjectByName('front-ground'),crown=root.getObjectByName('front-top'),
   metal=rib.parent,ray=new T.Raycaster(),tracks=[],ordinary=new Set(),f=volume.group.userData.frame,
   dewMarkers={a:root.getObjectByName('review-round-a'),b:root.getObjectByName('review-diamond-b')},
   kmPerUnit=(f.xMaxKm-f.xMinKm)/(f.xMax-f.xMin),[minKm,maxKm]=C.limits.front;
 root.traverse(o=>{if(o.isMesh)tracks.push(o);});
 let seen=null,active=null;
 const box=()=>{const q=canvas.getBoundingClientRect();return [q.left,q.top,q.width,q.height];};
 const sameSize=(a,b)=>a[2]===b[2]&&a[3]===b[3];
 const eq=(a,b)=>!!a&&!!b&&a.every((v,i)=>v===b[i]);
 const inside=(p,b)=>p.clientX>=b[0]&&p.clientX<=b[0]+b[2]&&p.clientY>=b[1]&&p.clientY<=b[1]+b[3];
 const fits=b=>availableCanvas()&&b[2]>2&&b[3]>2&&eq(b,box());
 const availableCanvas=()=>available&&mode!=='flat'&&!canvas.hidden&&visiblePage()&&
   !seen?.renderer?.getContext?.()?.isContextLost?.();
 const stopEvent=e=>{e.preventDefault();e.stopImmediatePropagation();};
 // This hook belongs only to this independent exhibit. It is called on a
 // genuine presented WebGL frame; before the first render no object is owned.
 const prior=rib.onAfterRender;
 rib.onAfterRender=function(renderer,scene,camera,...rest){
   prior?.call(this,renderer,scene,camera,...rest);
   if(!visiblePage()||!camera?.isCamera||renderer?.getContext?.()?.isContextLost?.())return;
   // The viewport reuses one mutable camera even when a scheduled render
   // cannot present a new frame. Keep the actually presented pose and the
   // context that presented it: delayed loss events cannot authorize a grip.
   const presentedCamera=camera.clone();presentedCamera.updateMatrixWorld(true);
   seen={camera:presentedCamera,renderer,box:box(),front:root.userData.frontKm,lift:root.userData.liftM,section:root.userData.section,solution:live,revealed:shown()};
 };
 function aim(p,b,camera){
   ray.setFromCamera(new T.Vector2((p.clientX-b[0])*2/b[2]-1,1-(p.clientY-b[1])*2/b[3]),camera);
 }
 function nearGrip(p,b,camera,object=metal,pad=6){
   // Tight bounds of the existing front bar and five teeth; never raycast
   // repeatedly across the full scene for an ordinary touch on empty land.
   const limits=new T.Box3().setFromObject(object),v=new T.Vector3();
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(const x of [limits.min.x,limits.max.x])for(const y of [limits.min.y,limits.max.y])for(const z of [limits.min.z,limits.max.z]){
     v.set(x,y,z).project(camera);const a=b[0]+(1+v.x)*b[2]/2,c=b[1]+(1-v.y)*b[3]/2;
     left=Math.min(left,a);right=Math.max(right,a);top=Math.min(top,c);bottom=Math.max(bottom,c);
   }
   return p.clientX>=left-pad&&p.clientX<=right+pad&&p.clientY>=top-pad&&p.clientY<=bottom+pad;
 }
 function hits(){
   for(const h of ray.intersectObjects(tracks,false)){
     const m=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;
     if(!m?.visible||m.transparent)continue; // air is tinted; land/parcel are solid
     let n=h.object;while(n&&n.visible)n=n.parent;if(!n)return h;
   }
   return null;
 }
 // Closest point on the actual horizontal rail to the pointer ray, preserving
 // the grabbed point's own elevation and depth even in the half section.
 function lineX(r,g){
   const o=r.origin,d=r.direction,den=d.y*d.y+d.z*d.z;
   if(den<.045)return null;
   const t=((g.y-o.y)*d.y+(g.z-o.z)*d.z)/den;
   return t>0?o.x+t*d.x:null;
 }
 // Closest points on the pointer ray and the *real sloping warm path*.
 // Measured in world units before converting to the two groups' shared metres.
 function pathCoordinate(r,g){
   const v=g.tmp.subVectors(r.origin,g.point),dot=g.axis.dot(r.direction),den=1-dot*dot;
   if(den<.055)return null; // end-on: leave this gesture to the original orbit
   const along=(g.axis.dot(v)-dot*r.direction.dot(v))/den;
   return dot*along-r.direction.dot(v)>0?along:null;
 }
 const isParcel=o=>o===parcel||o===head;
 const dewId=o=>o===dewMarkers.a?'a':o===dewMarkers.b?'b':null;
 // The lower *visible* dew point is exactly T−16°C (or zero): a
 // direct grip cannot drag a reference marker out of its chamber. Preserve
 // the applied decimal string at this endpoint, even very close to 16°C.
 // This is an input bound, not a second condensation-height calculator.
 function dewDecimal(raw){
   const m=/^([+-]?)((?:\d+)(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?$/.exec(String(raw).trim());
   if(!m)return null;
   const [integer='',fraction='']=m[2].split('.'),places=fraction.length-Number(m[3]??0),scale=Math.max(0,places);
   return {n:(m[1]==='-'?-1n:1n)*BigInt((integer||'0')+fraction)*10n**BigInt(scale-places),scale};
 }
 function sameDew(a,b){
   const x=dewDecimal(a),y=dewDecimal(b);if(!x||!y)return a===b;
   const scale=Math.max(x.scale,y.scale);
   return x.n*10n**BigInt(scale-x.scale)===y.n*10n**BigInt(scale-y.scale);
 }
 function lowerDew(raw){
   const x=dewDecimal(raw);if(!x)return '0';const {n,scale}=x,

     maxDep=BigInt((f.heightMaxM-f.heightMinM)/C.lclPerDegree),lower=n-maxDep*10n**BigInt(scale);
   if(lower<=0n)return '0';if(!scale)return String(lower);
   const chars=String(lower).padStart(scale+1,'0');return (chars.slice(0,-scale)+'.'+chars.slice(-scale)).replace(/0+$/,'').replace(/\.$/,'');
 }
 function dewReturn(g){
   g.applied=g.base;g.appliedRaw=g.saved.input;g.edited=false;live=g.saved.solution;$(g.field).value=g.saved.input;
   guess=g.saved.guess;checked=g.saved.checked;direct=g.saved.direct;
   $('method').checked=g.saved.method;write('input-note',g.saved.note);refresh();
 }
 function dewSet(g,delta){
   // Move the real tilted reference marker; convert the signed height
   // change into the manipulated INPUT (dew point in °C). The Core is the
   // sole authority for the new LCL and its relation to the warm lift.
   // A physical drag uses 0.1°C detents; a return/cancel preserves every
   // character of the teacher's previous exact answer and input.
   if(Math.abs(delta)<C.lclPerDegree*.05){if(g.edited)dewReturn(g);return;}
   const wanted=g.base-delta/C.lclPerDegree,rounded=Math.round(wanted*10)/10,
     lo=Number(g.lower),hi=Number(g.saved.condition.temperature);
   const raw=rounded<=lo?g.lower:rounded>=hi?g.saved.condition.temperature:String(rounded);
   if(sameDew(raw,g.appliedRaw))return;
   if(sameDew(raw,g.saved.input)){dewReturn(g);return;}
   const next=C.solve({...g.saved.condition,[g.field]:raw});
   if(!next.ok||!next.groups[g.site].lclInView)return;
   g.applied=next.params[g.field];g.appliedRaw=raw;g.edited=true;live=next;$(g.field).value=raw;
   // A former predicted answer belongs to its former conditions. A
   // successful direct manipulation moves to the existing direct-read mode,
   // not a hidden stale prediction. Keep the marker and method observable.
   direct=true;clearGuess();write('input-note','');refresh();
 }
 function liftSet(g,value){
   if(g.applied===value)return;
   if(value===g.base){liftReturn(g);return;}
   const raw=String(value),next=C.solve({...g.saved.condition,lift:raw});if(!next.ok)return;
   g.applied=value;g.edited=true;live=next;$('lift').value=raw;
   // A physically moved parcel needs a new answer, but not a second reveal.
   // Keep an already opened pair of gauges observable, as when dragging a
   // dew marker. An unanswered prediction still owns no visible threshold.
   // liftReturn restores the exact saved exposure/method on cancel or return.
   direct=g.saved.direct||(g.saved.checked&&!!g.saved.guess);
   clearGuess();write('input-note','');refresh();
 }
 function liftReturn(g){
   // Preserve exact pre-gesture strings (including a value just the other
   // side of a rounded threshold) and the teacher's original answer state.
   g.applied=g.base;g.edited=false;live=g.saved.solution;$('lift').value=g.saved.input;
   guess=g.saved.guess;checked=g.saved.checked;direct=g.saved.direct;
   $('method').checked=g.saved.method;write('input-note',g.saved.note);refresh();
 }
 function finish(undo){
   const g=active;if(!g)return;
   active=null;canvas.style.cursor=g.cursor;
   if(g.kind==='lift'||g.kind==='dew'){
     // If the direction was still undecided, drop the viewport's pending
     // ordinary contact too. Late motion can no longer acquire either path.
     if(g.nativePending&&available)view?.setActive(true);
     if(g.edited&&g.saved.condition===committed){
       if(g.kind==='dew'){if(undo)dewReturn(g);else committed={...committed,[g.field]:g.appliedRaw};}
       else if(undo)liftReturn(g);
       else committed={...committed,lift:String(g.applied)};
     }
   }else if(undo&&live.params.front===g.applied&&g.base!==g.applied)applyFront(g.base);
   try{if(canvas.hasPointerCapture(g.id))canvas.releasePointerCapture(g.id);}catch{}
 }
 const cancel=()=>{finish(true);ordinary.clear();};
 const forget=()=>{cancel();seen=null;};
 // This drag is a lease on the original physical contact, not merely on
 // a reusable pointerId. A delayed terminal event from the previous
 // contact must not commit (or cancel) the new teacher's preview.
 const staleContact=(g,e)=>!!g&&g.id===e.pointerId&&(
   (g.type&&e.pointerType&&g.type!==e.pointerType)||
   (Number.isFinite(g.stamp)&&Number.isFinite(e.timeStamp)&&e.timeStamp<g.stamp));
 // The sloping instrument and ordinary viewport share the initial
 // press. Keep the order of real samples when deciding that first move.
 function contactPath(g,e){
   const end=Number.isFinite(e.timeStamp)?e.timeStamp:null;
   if(e.isPrimary===false||e.timeStamp!==undefined&&end===null||e.type==='pointermove'&&
      (Number.isFinite(e.buttons)&&e.buttons!==1||Number.isFinite(e.button)&&e.button!==-1&&e.button!==0))return null;
   let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return null;}
   if(!Array.isArray(samples)||samples.length&&end===null)return null;
   const path=[];let stamp=-Infinity;
   for(const p of samples){
     if(!p||p.pointerId!==g.id||p.pointerType!==g.type||p.isPrimary!==true||
        p.buttons!==1||(p.button!==-1&&p.button!==0)||
        ![p.clientX,p.clientY,p.timeStamp].every(Number.isFinite)||p.timeStamp<stamp||p.timeStamp>end)return null;
     stamp=p.timeStamp;
     if(!Number.isFinite(g.stamp)||stamp>=g.stamp)path.push(p);
   }
   path.push(e);
   if(end!==null)g.stamp=end;
   return path;
 }
 function move(e){
   const g=active;
   if(!g||e.pointerId!==g.id)return;
   const pathGrip=g.kind==='lift'||g.kind==='dew';
   if(!canvas.hasPointerCapture?.(g.id)||!fits(g.box)||(!pathGrip&&!inside(e,g.box))||(pathGrip?
      (g.saved.condition!==committed||dirty||live.params[g.field??'lift']!==g.applied||g.kind==='dew'&&!shown()):live.params.front!==g.applied)){finish(true);return;}
   if(pathGrip){
     const path=contactPath(g,e);
     if(!path){finish(true);return;}
     let a=null;
     for(const p of path){
       if(!inside(p,g.box)){finish(true);return;}
       const dx=p.clientX-g.px,dy=p.clientY-g.py;
       if(!g.moved){
         if(Math.hypot(dx,dy)<3)continue;
         if(Math.abs(dx*g.ux+dy*g.uy)<.7*Math.abs(dy*g.ux-dx*g.uy)){
           // The generic orbit got the genuine pointerdown. A crosswise sweep
           // on the small marker is its gesture, not a (spurious) lift change.
           active=null;canvas.style.cursor=g.cursor;ordinary.add(g.id);return true;
         }
         g.nativePending=false;view?.setActive(true); // disarm only the parked orbit contact
       }
       aim({clientX:p.clientX+g.ox,clientY:p.clientY+g.oy},g.box,g.camera);
       a=pathCoordinate(ray.ray,g);if(a===null){finish(true);return;}
       g.moved=true;
     }
     if(a===null)return;
     // The final absolute number is still the original physical model.
     const delta=(a-g.at)*g.metresPerUnit;
     if(g.kind==='dew'){dewSet(g,delta);return;}
     const lo=C.limits.lift[0],hi=C.limits.lift[1];
     // Exact starting digits are returned on cancellation or when moved back
     // to the original contact. Typed values retain the original precision.
     const n=Math.abs(delta)<.50?g.base:Math.max(lo,Math.min(hi,Math.round(g.base+delta)));
     liftSet(g,n);return;
   }
   aim(e,g.box,g.camera);const x=lineX(ray.ray,g);if(x===null){finish(true);return;}
   if(!g.moved&&Math.hypot(e.clientX-g.px,e.clientY-g.py)<3)return;
   g.moved=true;
   const f=Math.max(minKm,Math.min(maxKm,g.base+Math.round((x-g.x)*kmPerUnit)));
   if(g.applied!==f){g.applied=f;applyFront(f);}
 }
 // Install before the generic viewport's handlers. Ordinary gestures still
 // belong to the original full-orbit/pinch controller; no transparent hitbox.
 canvas.addEventListener('pointerdown',e=>{
   if(active){
     if(e.pointerId!==active.id){finish(true);ordinary.add(e.pointerId);return;}
     stopEvent(e);return;
   }
   if(e.button!==0||(Number.isFinite(e.buttons)&&e.buttons!==1)||e.altKey||e.ctrlKey||e.metaKey)return;
   const bounds=box(); // Scrolling an unchanged canvas is not a new camera view.
   if(ordinary.size||e.isPrimary===false||!seen||!availableCanvas()||bounds[2]<=2||bounds[3]<=2||!sameSize(seen.box,bounds)||
      seen.front!==live.params.front||seen.lift!==live.params.lift||seen.section!==(mode==='cutaway'?'half':'full')||!inside(e,bounds)){
     ordinary.add(e.pointerId);return;
   }
   aim(e,bounds,seen.camera);let h=hits();
   if(e.pointerType==='touch'&&h?.object.name==='terrain-relief'&&ray.ray.direction.y<-.08&&nearGrip(e,bounds,seen.camera)){
     // Small-screen assistance still needs a genuine visible tooth/bar. Never
     // jump through the base, another instrument part or a hidden parcel.
     search:for(const d of [3,6])for(let i=0;i<8;i++){
       const a=i*Math.PI/4,p={clientX:e.clientX+d*Math.cos(a),clientY:e.clientY+d*Math.sin(a)};
       if(!inside(p,bounds))continue;
       aim(p,bounds,seen.camera);const around=hits();
       if(around?.object.parent===metal){h=around;break search;}
     }
     aim(e,bounds,seen.camera);
   }
   // An honest small-screen assist: require a second real, visible hit on
   // the white parcel/head, never through another opaque gauge or the tray.
   let assisted=false;
   if(!dirty&&e.pointerType==='touch'&&(!h||h.object.name==='warm-lift-shaft'||
      (h.object.name==='terrain-relief'&&ray.ray.direction.y<-.08))&&nearGrip(e,bounds,seen.camera,parcel,12)){
     const c=parcel.getWorldPosition(new T.Vector3()).project(seen.camera),
       pc={clientX:bounds[0]+(1+c.x)*bounds[2]/2,clientY:bounds[1]+(1-c.y)*bounds[3]/2};
     if(inside(pc,bounds)&&Math.hypot(pc.clientX-e.clientX,pc.clientY-e.clientY)<=12){
       aim(pc,bounds,seen.camera);const hit=hits();
       if(hit&&isParcel(hit.object)){h=hit;assisted=true;}
     }
     seek:for(const d of assisted?[]:[3,6,9,12])for(let i=0;i<8;i++){
       const a=i*Math.PI/4,p={clientX:e.clientX+d*Math.cos(a),clientY:e.clientY+d*Math.sin(a)};
       if(!inside(p,bounds))continue;aim(p,bounds,seen.camera);const hit=hits();
       if(hit&&isParcel(hit.object)){h=hit;assisted=true;break seek;}
     }aim(e,bounds,seen.camera);
   }
   if(!dirty&&h&&isParcel(h.object)){
     const here=seen.camera.clone();here.updateMatrixWorld(true);
     const axis=crown.getWorldPosition(new T.Vector3()).sub(foot.getWorldPosition(new T.Vector3())),
       length=axis.length(),g={kind:'lift',id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,camera:here,box:bounds,base:live.params.lift,applied:live.params.lift,
        axis:axis.normalize(),metresPerUnit:(f.heightMaxM-f.heightMinM)/length,point:assisted?parcel.getWorldPosition(new T.Vector3()):h.point.clone(),tmp:new T.Vector3(),
        px:e.clientX,py:e.clientY,cursor:canvas.style.cursor,moved:false,edited:false,
        saved:{condition:committed,solution:live,input:$('lift').value,guess,checked,direct,
          method:$('method').checked,note:$('input-note').textContent}};
     const a=g.point.clone().project(here),b=g.point.clone().add(g.axis).project(here),
       sx=(b.x-a.x)*bounds[2],sy=(a.y-b.y)*bounds[3],span=Math.hypot(sx,sy);
     g.ux=sx/span;g.uy=sy/span;
     // Preserve the finger-to-marker screen offset at an assisted start.
     // An assisted drag following the real tracer center is then as exact as
     // contact with a visible triangle; no depth guess from the background.
     g.ox=assisted?bounds[0]+(1+a.x)*bounds[2]/2-e.clientX:0;
     g.oy=assisted?bounds[1]+(1-a.y)*bounds[3]/2-e.clientY:0;
     aim({clientX:e.clientX+g.ox,clientY:e.clientY+g.oy},bounds,here);
     g.at=pathCoordinate(ray.ray,g);
     if(g.at===null||span<1e-8){ordinary.add(e.pointerId);return;}
     try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId)){ordinary.add(e.pointerId);return;}}catch{ordinary.add(e.pointerId);return;}
     g.nativePending=true;active=g;canvas.style.cursor='grabbing';canvas.focus({preventScroll:true});return;
   }
   // Only a genuinely presented comparison marker can adjust its own dew
   // point. The other group, the warm tracer, and the front teeth keep
   // their original identities even when projected onto nearby pixels.
   if(!dirty&&shown()&&seen.solution===live&&seen.revealed){
     let id=h?dewId(h.object):null,assistedDew=false;
     if(!id&&e.pointerType==='touch'&&(!h||h.object.name==='terrain-relief'||h.object.name==='warm-lift-shaft')){
       const contenders=new Map();let conflict=false;
       if(Object.values(dewMarkers).some(o=>o&&o.parent.visible&&nearGrip(e,bounds,seen.camera,o,9))){
         for(const d of [3,6,9])for(let i=0;i<8;i++){
           const t=i*Math.PI/4,p={clientX:e.clientX+d*Math.cos(t),clientY:e.clientY+d*Math.sin(t)};
           if(!inside(p,bounds))continue;aim(p,bounds,seen.camera);const hit=hits(),k=hit?dewId(hit.object):null;
           if(k&&!contenders.has(k))contenders.set(k,hit);
           if(hit&&(isParcel(hit.object)||hit.object.parent===metal))conflict=true;
         }
         if(!conflict&&contenders.size===1){[id,h]=contenders.entries().next().value;assistedDew=true;}
         aim(e,bounds,seen.camera);
       }
     }
     if(id&&h){
       const field=id==='a'?'dewA':'dewB',here=seen.camera.clone();here.updateMatrixWorld(true);
       const axis=crown.getWorldPosition(new T.Vector3()).sub(foot.getWorldPosition(new T.Vector3())),length=axis.length(),
         g={kind:'dew',site:id,field,id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,camera:here,box:bounds,
           base:live.params[field],applied:live.params[field],appliedRaw:$(field).value,lower:lowerDew(committed.temperature),
           axis:axis.normalize(),metresPerUnit:(f.heightMaxM-f.heightMinM)/length,point:h.point.clone(),tmp:new T.Vector3(),
           px:e.clientX,py:e.clientY,cursor:canvas.style.cursor,moved:false,edited:false,
           saved:{condition:committed,solution:live,input:$(field).value,guess,checked,direct,
             method:$('method').checked,note:$('input-note').textContent}};
       const a=g.point.clone().project(here),b=g.point.clone().add(g.axis).project(here),sx=(b.x-a.x)*bounds[2],sy=(a.y-b.y)*bounds[3],span=Math.hypot(sx,sy);
       g.ux=sx/span;g.uy=sy/span;
       g.ox=assistedDew?bounds[0]+(1+a.x)*bounds[2]/2-e.clientX:0;
       g.oy=assistedDew?bounds[1]+(1-a.y)*bounds[3]/2-e.clientY:0;
       aim({clientX:e.clientX+g.ox,clientY:e.clientY+g.oy},bounds,here);g.at=pathCoordinate(ray.ray,g);
       if(g.at===null||span<1e-8){ordinary.add(e.pointerId);return;}
       try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId)){ordinary.add(e.pointerId);return;}}catch{ordinary.add(e.pointerId);return;}
       g.nativePending=true;active=g;canvas.style.cursor='grabbing';canvas.focus({preventScroll:true});return;
     }
   }
   if(!h||h.object.parent!==metal){ordinary.add(e.pointerId);return;}
   const g={id:e.pointerId,type:e.pointerType,stamp:e.timeStamp,camera:seen.camera.clone(),box:bounds,base:live.params.front,applied:live.params.front,
     y:h.point.y,z:h.point.z,px:e.clientX,py:e.clientY,cursor:canvas.style.cursor,moved:false};
   g.camera.updateMatrixWorld(true);g.x=lineX(ray.ray,g);
   if(g.x===null){ordinary.add(e.pointerId);return;}
   try{canvas.setPointerCapture(e.pointerId);if(!canvas.hasPointerCapture?.(e.pointerId)){ordinary.add(e.pointerId);return;}}catch{ordinary.add(e.pointerId);return;}
   active=g;canvas.style.cursor='grabbing';canvas.focus({preventScroll:true});stopEvent(e);
 },true);
 // A second finger elsewhere on the lesson also ends a single-touch
 // measuring grip. Do not consume the outside control's own event.
 document.addEventListener('pointerdown',e=>{
   const g=active;
   if(g?.type==='touch'&&e.pointerType==='touch'&&Number.isInteger(e.pointerId)&&
      e.pointerId!==g.id&&canvas.hasPointerCapture?.(g.id)&&!canvas.contains(e.target))finish(true);
 },true);
 canvas.addEventListener('pointermove',e=>{
   if(!active||e.pointerId!==active.id)return;
   if(staleContact(active,e)){stopEvent(e);return;}
   // A mouse or pen adjustment owns only its original primary button.
   // Chords can arrive as pointermove (including coalesced samples), so
   // a later clean pointerup must not commit that changed grip.
   const auxiliary=p=>Number.isInteger(p.buttons)&&p.buttons!==1||Number.isInteger(p.button)&&p.button>0;
   const mouseOrPen=active.type==='mouse'||active.type==='pen',pathGrip=active.kind==='lift'||active.kind==='dew';
   if(Number.isFinite(e.buttons)&&!(e.buttons&1)||mouseOrPen&&(auxiliary(e)||!pathGrip&&e.getCoalescedEvents?.().some(auxiliary))){finish(true);stopEvent(e);return;}
   if(!move(e))stopEvent(e);
 },true);
 canvas.addEventListener('pointerup',e=>{
   if(active&&e.pointerId===active.id){
     if(staleContact(active,e)){stopEvent(e);return;}
     if((Number.isFinite(e.button)&&e.button!==0)||(Number.isFinite(e.buttons)&&e.buttons!==0)){finish(true);stopEvent(e);return;}
     const orbit=move(e);ordinary.delete(e.pointerId);if(!orbit){stopEvent(e);finish(false);}
   }else ordinary.delete(e.pointerId);
 },true);
 for(const kind of ['pointercancel','lostpointercapture'])canvas.addEventListener(kind,e=>{
   if(active&&e.pointerId===active.id){
     if(staleContact(active,e)||(kind==='lostpointercapture'&&canvas.hasPointerCapture?.(e.pointerId))){stopEvent(e);return;}
     finish(true);
   }
   ordinary.delete(e.pointerId);
 },true);
 canvas.addEventListener('keydown',e=>{
   if(!active||!['Escape','Home','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','+','=','-'].includes(e.key))return;
   finish(true);if(e.key==='Escape')stopEvent(e);
 },true);
 canvas.addEventListener('wheel',()=>{if(active)finish(true);},{capture:true,passive:true});
 canvas.addEventListener('blur',cancel);window.addEventListener('blur',cancel);

 return {cancel,forget,checkSize(){if(active&&!fits(active.box))finish(true);if(seen&&!sameSize(seen.box,box()))seen=null;}};
}

// Independent 3D lesson only. These are reference gauges for the two
// hypothetical warm parcels, not clouds or two new masses of air. Both use
// the same committed core and the existing front-ground/front-top/parcel datum.
function comparisonPins(volume){
 const T=globalThis.THREE,r=volume.group,f=r.userData.frame,rack=new T.Group(),
   foot=r.getObjectByName('front-ground'),crown=r.getObjectByName('front-top'),start=r.getObjectByName('warm-parcel-start'),
   note=$('science-note'),ordinary=note.textContent,assets=[];
 rack.name='cold-front-comparison-gauges';rack.visible=false;r.add(rack);
 function own(o){assets.push(o);return o;}
 const pins=[['a',.38,-.38,0x167479],['b',.88,-.76,0xa55131]].map(([id,dx,dz,color])=>{
   const group=new T.Group(),A=id==='a',size=.132,
     geo=own(A?new T.SphereGeometry(size,18,12):new T.OctahedronGeometry(size*1.13,0)),
     mat=own(new T.MeshLambertMaterial({color,emissive:color,emissiveIntensity:.10})),
     shape=new T.Mesh(geo,mat),pos=geo.getAttribute('position'),initial=pos.array.slice(),
     path=own(new T.BufferGeometry().setFromPoints([new T.Vector3(.045,0,0),new T.Vector3(dx,0,dz)])),
     arm=new T.Line(path,own(new T.LineBasicMaterial({color})));
   group.name='review-height-'+id;shape.name='review-'+(A?'round':'diamond')+'-'+id;arm.name='review-height-rule-'+id;
   shape.position.set(dx,0,dz);group.add(shape,arm);rack.add(group);
   // A fixed vertical measuring rod spans only the difference between the
   // condensation level and actual lift. Its horizontal cap follows the parcel.
   const measure=own(new T.MeshBasicMaterial({color}));
   const gauge=new T.Mesh(own(new T.CylinderGeometry(.02,.02,1,12)),measure);
   const cap=new T.Mesh(own(new T.BoxGeometry(.24,.035,.06)),measure);
   gauge.name='height-gap-'+id;cap.name='parcel-level-'+id;
   gauge.position.set(dx+.22,0,dz);cap.position.set(dx+.22,0,dz);
   group.add(gauge,cap);
   return {id,group,shape,pos,initial,gauge,cap,lo:NaN,hi:NaN};
 });
 return {set(solution,show){
   rack.visible=!!show;
   if(!show){if(note.textContent!==ordinary)note.textContent=ordinary;return;}
   const section=r.userData.section,limits=f.heightMaxM-f.heightMinM,offset=start.position.x-foot.position.x,
     outside=[];
   for(const pin of pins){
     const th=solution.groups[pin.id];pin.group.visible=th.lclInView;
     if(!th.lclInView){outside.push(pin.id.toUpperCase());continue;} // Never pin an off-scale level to 2000 m.
     const t=(th.lcl-f.heightMinM)/limits,level=foot.position.y+(crown.position.y-foot.position.y)*t;
     pin.group.position.set(foot.position.x+(crown.position.x-foot.position.x)*t+offset,
       level,section==='half'?-0.18:-0.10);
     // At the two physical edges keep the gauge in the chamber; the pointer
     // and its exact datum never move. A room-temperature saturation can be at 0 m.
     const gap=th.margin*(crown.position.y-foot.position.y)/limits;
     pin.gauge.visible=Math.abs(gap)>1e-7;
     pin.gauge.position.y=gap/2;
     pin.gauge.scale.y=Math.abs(gap);
     pin.cap.position.y=gap;
     const lo=Math.max(-.16,f.y0-level),hi=Math.min(.16,f.yTop-level);
     if(lo!==pin.lo||hi!==pin.hi){
       for(let i=0;i<pin.pos.count;i++)pin.pos.setY(i,Math.max(lo,Math.min(hi,pin.initial[3*i+1])));
       pin.pos.needsUpdate=true;const g=pin.shape.geometry;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
       pin.lo=lo;pin.hi=hi;
     }
   }
   const text='拖示踪点调抬升 · 拖圆 A / 菱 B 调露点 · 短横线指当前抬升，竖线量到凝结高度的差 · 竖向放大 10 倍'+(outside.length?'（'+outside.join('、')+' 在图外）':'');
   if(note.textContent!==text)note.textContent=text;
 },dispose(){rack.removeFromParent();assets.forEach(o=>o.dispose());}};
}
function prepareVolume(){
 // An orbit, view swap or WebGL restore can win the next frame. Fill that
 // frame from the currently applied plot coordinates, never the old model.
 const {front,lift}=live.params,section=mode==='cutaway'?'half':'full';
 if(prepared?.front!==front||prepared?.lift!==lift||prepared?.section!==section){
   if(!model?.update(live,{section}))return;
   prepared={front,lift,section};
 }
 levelPins?.set(live,shown());
}
function restoreConditions(data){
 if(dirty)return;
 frontGrip?.cancel();
 const next=C.solve(data);if(!next.ok)return;
 committed={...data};live=next;direct=true;clearGuess();fill();
 write('input-note','已按记录或所选高度更新两组读数。');refresh();
}
for(const id of ['a','b'])$('to-'+id).addEventListener('click',()=>{
 if(dirty||!shown())return;
 // End the physical preview before reading its threshold. The restored
 // temperature, dew points and target lift now belong to the same trial.
 frontGrip?.cancel();
 if(dirty||!shown())return;
 const lift=C.threshold(live.params,id);if(lift===null)return;
 restoreConditions({...committed,lift});
});
$('save').addEventListener('click',()=>{
 if(dirty||!shown())return;
 frontGrip?.cancel();
 const data={...committed},li=document.createElement('li'),button=document.createElement('button');
 const line=(tag,s)=>{const text=document.createElement(tag);text.textContent=s;button.append(text)};
 button.type='button';
 line('b','抬升 '+data.lift+' m · 锋线 '+data.front+' km');
 line('span','气温 '+data.temperature+' °C · 露点 A '+data.dewA+' / B '+data.dewB+' °C');
 for(const id of ['a','b']){
   const g=live.groups[id],label={below:'未达到',at:'刚好达到',above:'超过','initially-saturated':'起初已饱和'}[g.status];
   line('span',id.toUpperCase()+'　'+(C.threshold(live.params,id)??(g.lcl+'（图外）'))+' m · '+label);
 }
 button.addEventListener('click',()=>restoreConditions(data));li.append(button);$('log').prepend(li);
 if($('log').children.length>6)$('log').lastElementChild.remove();
 $('notes').hidden=false;write('note','已保存温度、露点、锋线与抬升。保留最近六次。');
});
$('erase').addEventListener('click',()=>{$('log').replaceChildren();$('notes').hidden=true;write('note','已清空记录。')});
function refresh(){
 $('observe').hidden=!shown();$('save').disabled=dirty;
 for(const id of ['a','b']){
  const lift=C.threshold(live.params,id),label=id.toUpperCase();
  $('to-'+id).disabled=dirty||lift===null;
  if(shown())write('to-'+id,lift===null?label+' 凝结高度在图外':'移到 '+label+' 的凝结高度 '+lift+' m');
  else write('to-'+id,'移到 '+label+' 的凝结高度');
 }
 for(const b of $('log').querySelectorAll('button'))b.disabled=dirty;
 $('apply').disabled=!dirty;$('check').disabled=dirty;$('method-toggle').hidden=!shown();
 write('check',guess?(checkedGuess()?'收起核对':'核对我的判断'):direct?'收起读数':'看两组读数');
 set('check','aria-expanded',shown());
 for(const e of radios){e.checked=e.value===guess;e.disabled=dirty;}
 $('front').value=String(live.params.front);write('front-read',String(live.params.front)+' km');set('front','aria-valuetext',String(live.params.front)+' 千米');
 const feedback=dirty?(direct?'读数仍是上一组。请先应用新条件。':'先应用新的空气条件。'):
    checkedGuess()?(answer()===guess?'你的判断与核对一致。':'核对结果与你的判断不同。')+'这里只判断近似饱和条件，不预报雨。':
    direct?'两组读数对应当前已应用条件。':
    guess?'已选判断，点核对看两组的阈值。':'可先判断再核对，也可直接看两组读数。';
 write('note',feedback);
 E?.render?.($('evidence'),{result:live,prediction:guess,checked:checkedGuess(),direct,showMethod:$('method').checked});
 queue();
}
function clearGuess(){guess='';checked=false;if(!direct)$('method').checked=false;}
function fill(){for(const f of fields)$(f).value=committed[f];}
for(const f of fields)$(f).addEventListener('input',()=>{
 const typed=$(f).value;frontGrip?.cancel();$(f).value=typed;
 const changed=fields.some(k=>$(k).value!==committed[k]);
 // Draft conditions hide the old prediction just as before. Returning
 // every field to its exact applied text restores only that old choice.
 if(changed){
   if(!dirty)draftChoice={guess,checked,method:$('method').checked};
   clearGuess();
 }else if(draftChoice){
   guess=draftChoice.guess;checked=draftChoice.checked;
   if(!direct)$('method').checked=draftChoice.method;
   draftChoice=null;
 }
 dirty=changed;
 write('input-note',dirty?'还没应用，图仍显示这一轮已应用的条件。':'');refresh();
});
$('form').addEventListener('submit',e=>{
 e.preventDefault();frontGrip?.cancel();if(!dirty)return;
 const raw={...committed,...peek()},sol=C.solve(raw);
 if(!sol.ok){write('input-note',sol.message??'请核对温度、露点和抬升值。');if(fields.includes(sol.field))$(sol.field).focus();return;}
 committed=raw;live=sol;dirty=false;draftChoice=null;clearGuess();write('input-note','已应用新条件。');refresh();
});
function applyFront(value){
 const next={...committed,front:String(value)},sol=C.solve(next);
 if(!sol.ok)return;
 committed=next;live=sol;refresh();
}
$('front').addEventListener('input',e=>{const value=e.target.value;frontGrip?.cancel();applyFront(value);});
$('reset').addEventListener('click',()=>{frontGrip?.cancel();committed=initial();live=C.solve(committed);dirty=false;draftChoice=null;direct=false;clearGuess();fill();write('input-note','已恢复默认。');refresh();});
for(const e of radios)e.addEventListener('change',()=>{const picked=e.checked;frontGrip?.cancel();if(!dirty&&picked){guess=e.value;direct=false;checked=false;$('method').checked=false;refresh();}});
$('check').addEventListener('click',()=>{
 frontGrip?.cancel();if(dirty)return;
 if(guess){checked=!checked;if(!checked)$('method').checked=false;}
 else{direct=!direct;if(!direct)$('method').checked=false;}
 refresh();
});
$('method').addEventListener('change',()=>{const chosen=$('method').checked;frontGrip?.cancel();$('method').checked=chosen;refresh();});
$('full').addEventListener('click',async()=>{frontGrip?.forget();write('full-note','');try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen();}catch{write('full-note','此浏览器不允许全屏。可以直接投屏或放大页面。');}});
$('exit-full').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();});
document.addEventListener('fullscreenchange',()=>{frontGrip?.forget();const now=document.fullscreenElement===$('lab');$('exit-full').hidden=!now;if(now){full=true;$('exit-full').focus();}else if(full){full=false;$('full').focus();}queue();});
if(typeof ResizeObserver==='function')new ResizeObserver(queue).observe($('diagram'));else window.addEventListener('resize',queue);
function choose(next){
 frontGrip?.forget();mode=available?next:'flat';
 if(!$('model'))return;
 $('model').hidden=mode==='flat';$('diagram').hidden=mode!=='flat';
 $('diagram-note').hidden=mode!=='flat';$('views').hidden=!available;
 for(const k of ['solid','cutaway','flat'])set(k,'aria-pressed',k===mode);
 view?.setActive(mode!=='flat'&&visiblePage());queue();
}
// Page history can depart before the visibility callback. End the old
// physical grip and retire its frame before a reusable pointer ID arrives.
function suspendPageView(){
 frontGrip?.forget();view?.setActive(false);
 if(frame){cancelAnimationFrame(frame);frame=0;}
}
document.addEventListener('visibilitychange',()=>{
 if(!visiblePage())suspendPageView();
 else{view?.setActive(available&&mode!=='flat');queue();}
});
window.addEventListener('pagehide',()=>{pageAway=true;suspendPageView();});
window.addEventListener('pageshow',()=>{
 if(!pageAway)return;
 pageAway=false;frontGrip?.forget();view?.setActive(available&&mode!=='flat'&&visiblePage());queue();
});
if($('canvas')&&globalThis.ColdFrontVolume&&globalThis.ApparatusViewport){
 try{
  model=globalThis.ColdFrontVolume.create(globalThis.THREE);
  levelPins=comparisonPins(model);
  frontGrip=installFrontGrip($('canvas'),model);
  // Frame the complete real diorama, not only the 60 km transect.
  // At the old 5.36 radius, the nearer roof and geological cut corners
  // left the viewport during ordinary 1× yaw or pitch, even before zoom.
  // The independent page needs its whole model at Home; zoom remains
  // available for an intentional close look without changing the data.
  view=globalThis.ApparatusViewport.create({canvas:$('canvas'),object:model.group,target:[0,1.17,-.22],radius:6.52,onNeeded:prepareVolume,
    onLost:()=>{available=false;choose('flat');},onRestored:()=>{available=true;choose(requested);}});
  available=!!view;
  if(!available){levelPins.dispose();levelPins=null;model.dispose();model=null;}
 }catch{view=null;available=false;}
 for(const k of ['solid','cutaway','flat'])$(k).addEventListener('click',()=>{requested=k;choose(k);});
 choose(requested);
}
fill();refresh();
})();
