/* Real same-table circle-roll observation. No other renderer, second
 * apparatus or altered physical model. The camera can orbit the actual
 * wheel/runway or face the original engraved scale. */
(function(g){'use strict';
const F=Object.freeze,wrap=x=>((x+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const DEFAULT=F({mode:'wheel',yaw:-.12,pitch:.35,zoom:1}),modes=['wheel','overview','live','saved'];
function makeView(T,stage,state,w,h,opts=DEFAULT){
 if(!T?.OrthographicCamera||!stage?.app?.root||!state?.q?.ok||![w,h].every(Number.isFinite)||w<=0||h<=0)return null;
 let mode=modes.includes(opts.mode)?opts.mode:'wheel';
 if(mode==='saved'&&!state.reference)mode='live';
 const slots=w<680?[9,54,w-9,h-118]:[16,55,w-320,h-22],sw=slots[2]-slots[0],sh=slots[3]-slots[1];
 if(sw<75||sh<75)return null;
 const V=(...a)=>new T.Vector3(...a),app=stage.app,model=app.root,q=state.q,r=q.radiusCm,cx=q.centerCm.x,
  all=(b)=>[b[0],b[1]].flatMap(x=>[b[2],b[3]].flatMap(y=>[b[4],b[5]].map(z=>model.localToWorld(V(x,y,z)))));
 model.updateWorldMatrix(true,true);
 let axis,up,aim,points,dist,lower=false;
 const fixed=mode==='live'||mode==='saved',zoom=Math.max(.75,Math.min(1.6,Number.isFinite(opts.zoom)?opts.zoom:1));
 if(fixed){
  const rule=app.rule,x=(mode==='saved'?state.reference.reportCm:q.travelCm)-rule.position.x,
   half=Math.max(5.35,sw/56),raise=mode==='saved'?-.10:.13;
  aim=rule.localToWorld(V(x,raise,0));axis=V(0,0,1).transformDirection(rule.matrixWorld);
  up=V(0,1,0).transformDirection(rule.matrixWorld);
  points=[-half,half].flatMap(dx=>(mode==='saved'?[-1.42,.85]:[-.72,1.02]).map(y=>rule.localToWorld(V(x+dx,y,0))));
  dist=.48;
 }else{
  const overview=mode==='overview';
  aim=model.localToWorld(overview?V(55,9,0):V(cx,r,0));
  points=all(overview?[-11.04,122.1,-1.64,18,-3,4.08]:[cx-r*1.45,cx+r*1.45,-1.7,r*2+.5,-3.1,4.1]);
  const yaw=wrap(Number.isFinite(opts.yaw)?opts.yaw:DEFAULT.yaw),pitch=wrap(Number.isFinite(opts.pitch)?opts.pitch:DEFAULT.pitch);
  axis=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).transformDirection(model.matrixWorld);
  up=V(-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)).transformDirection(model.matrixWorld);
  // The orbit is around the physical local datum. Retain near clearance
  // for the real apparatus, without turning off table or hall occluders.
  dist=Math.max(overview?.61:.39,...points.map(p=>p.clone().sub(aim).dot(axis)+.13));
  if(axis.y<0){
   // A tabletop is real, not an obstacle that may be made invisible.
   // Bring a low observation eye into the open bay above its actual top,
   // so the negative elevation remains available without looking through
   // the wooden slab. The near clipping plane stays above that slab.
   const table=stage.root.parent?.getObjectByName('matte wood stage top'),floor=table?new T.Box3().setFromObject(table,true).max.y:.07;
   const cap=(aim.y-floor-.002)/(-axis.y);
   if(cap<dist){dist=cap;lower=true;}
  }
 }
 if(!(dist>(lower?.006:.05)&&Number.isFinite(dist)))return null;
 const cam=new T.OrthographicCamera(-1,1,1,-1,lower?.0008:.012,10);
 cam.position.copy(aim).addScaledVector(axis,dist);cam.up.copy(up);cam.lookAt(aim);cam.updateMatrixWorld(true);
 const coords=points.map(p=>p.clone().applyMatrix4(cam.matrixWorldInverse));if(!lower&&coords.some(p=>p.z>=-cam.near))return null;
 const minX=Math.min(...coords.map(p=>p.x)),maxX=Math.max(...coords.map(p=>p.x)),minY=Math.min(...coords.map(p=>p.y)),maxY=Math.max(...coords.map(p=>p.y));
 // Fit into the authored visible teaching slot, then allow existing wheel
 // close observation to zoom within the real scene. The ruler itself
 // remains at a fixed useful physical scale.
 const factor=fixed?1:zoom;
 let hh=Math.max((maxX-minX)*h/(2*sw),(maxY-minY)*h/(2*sh))*1.09/factor;
 if(!(hh>0&&Number.isFinite(hh)))return null;
 const hw=hh*w/h,tx=(slots[0]+slots[2])/w-1,ty=1-(slots[1]+slots[3])/h,
  x=(minX+maxX)/2-tx*hw,y=(minY+maxY)/2-ty*hh;
 cam.left=x-hw;cam.right=x+hw;cam.top=y+hh;cam.bottom=y-hh;cam.updateProjectionMatrix();
 return {camera:cam,mode,slots,zoom,aim,points};
}

function arm(stage,display,scene,camera){
 const names=['circle-roll-tire','circle-roll-ruler-face','circle-roll-reading-needle','circle-roll-reference-tip'],saved=[],submitted=new Set();
 for(const k of names){const o=stage.root.getObjectByName(k);if(!o?.isMesh)continue;const prior=o.onAfterRender;
  o.onAfterRender=function(r,s,c,...args){prior?.call(this,r,s,c,...args);if(r===display&&s===scene&&c===camera)submitted.add(k);};saved.push([o,prior]);}
 return F({submitted,finish(){for(const [o,prior] of saved)o.onAfterRender=prior;}});
}
const has=(r,...names)=>names.every(n=>r?.has(n));
function actualSubmission(mode,submitted){
 return mode==='live'?has(submitted,'circle-roll-ruler-face','circle-roll-reading-needle'):
   mode==='saved'?has(submitted,'circle-roll-ruler-face','circle-roll-reference-tip'):has(submitted,'circle-roll-tire');
}
function visibleSurface(T,frame,o,point,root,dom){
 if(!o?.isMesh||!frame?.view||!frame?.origin||!frame.rect)return null;
 const v=frame.rect,p=point.clone().project(frame.view),sx=(p.x+1)*v.width*.5,sy=(1-p.y)*v.height*.5,
  [l,t,r,b]=frame.slots;
 if(![sx,sy,p.z].every(Number.isFinite)||Math.abs(p.z)>=1||sx<l||sx>r||sy<t||sy>b)return null;
 const top=dom?.elementFromPoint?.(v.left+sx,v.top+sy);
 if(top&&root&&!root.contains(top))return null;
 const ray=new T.Raycaster();ray.setFromCamera({x:p.x,y:p.y},frame.view);ray.near=frame.view.near;ray.far=frame.view.far;
 const hit=ray.intersectObject(frame.origin,true).find(h=>{
  const z=h.object,m=Array.isArray(z.material)?z.material[h.face?.materialIndex??0]:z.material;
  if(!z.isMesh||m?.transparent||m?.visible===false||m?.colorWrite===false||m?.depthWrite===false||m?.depthTest===false)return false;
  for(let x=z;x;x=x.parent)if(!x.visible)return false;return true;
 });
 return hit?.object===o?{x:sx,y:sy}:null;
}
function readable(T,stage,state,frame,root,dom){
 if(frame.mode!=='live'||state?.q?.reportCm===null||!has(frame.submitted,'circle-roll-ruler-face','circle-roll-reading-needle'))return false;
 const V=(...p)=>new T.Vector3(...p),app=stage.app,r=app.rule,face=stage.root.getObjectByName('circle-roll-ruler-face'),needle=stage.root.getObjectByName('circle-roll-reading-needle'),
   x=state.q.travelCm-r.position.x;
 const p=visibleSurface(T,frame,needle,needle.localToWorld(V(0,.568,.009)),root,dom);
 const a=visibleSurface(T,frame,face,face.localToWorld(V(x-.45,.16,0)),root,dom),
   b=visibleSurface(T,frame,face,face.localToWorld(V(x+.45,.16,0)),root,dom);
 return !!(p&&a&&b&&Math.hypot(a.x-b.x,a.y-b.y)>=9);
}
const DEG=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wheelOutline=new Set(['circle-roll-tire','circle-roll-shoulder-ring','circle-roll-machined-rim']),
 wheelAxle=new Set(['circle-roll-center-axle-pin','circle-roll-center-hub-ring','circle-roll-center-hub']);
function gripBounds(g,x,y){const r=g.rect,s=g.slots;return x>=r.left+s[0]&&x<r.left+s[2]&&y>=r.top+s[1]&&y<r.top+s[3];}
function actualGrip(T,stage,state,frame,x,y,type){
 if(!frame?.actual||!['wheel','overview'].includes(frame.mode)||!state?.q?.ok||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const app=stage.app,model=app.root,q=state.q,r=frame.rect,slots=frame.slots,spin=q.params.mode==='spin',allowed=spin?wheelOutline:wheelAxle;
 const seed={rect:{...r},slots:[...slots]};if(!gripBounds(seed,x,y))return null;
 function cast(x,y){const a=new T.Raycaster();a.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},frame.view);a.near=frame.view.near;a.far=frame.view.far;
  return a.intersectObject(frame.origin,true).find(h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
   if(!o.isMesh||!m||m.transparent||m.visible===false||m.colorWrite===false||m.depthWrite===false||m.depthTest===false)return false;
   for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;});}
 let hit=cast(x,y);
 if(!allowed.has(hit?.object.name)&&type==='touch'&&!spin){
  let foreign=false;if(hit){let n=hit.object;while(n&&n!==app.wheel)n=n.parent;foreign=!n;}
  if(!foreign)for(const [ox,oy] of [[4,0],[-4,0],[0,4],[0,-4]]){if(!gripBounds(seed,x+ox,y+oy))continue;const a=cast(x+ox,y+oy);if(allowed.has(a?.object.name)){hit=a;break;}}
 }
 if(!allowed.has(hit?.object.name))return null;
 let owner=hit.object;while(owner&&owner!==app.wheel)owner=owner.parent;if(!owner)return null;
 const cam=frame.view.clone();cam.updateMatrixWorld(true);model.updateWorldMatrix(true,false);
 const g={...seed,model,world:model.matrixWorld.clone(),inverse:model.matrixWorld.clone().invert(),cam,spin,x,y,cx:q.centerCm.x,r:q.radiusCm,z:model.worldToLocal(hit.point.clone()).z,
  base:q.angleDeg,deg:q.angleDeg,trackDeg:0,hit:hit.object.name};
 if(spin){g.sector=gripSector(T,g,x,y);if(!g.sector)return null;}
 else{
  const a=model.localToWorld(new T.Vector3(0,0,0)).project(cam),b=model.localToWorld(new T.Vector3(1,0,0)).project(cam);
  g.dx=(b.x-a.x)*r.width/2;g.dy=(a.y-b.y)*r.height/2;g.d2=g.dx*g.dx+g.dy*g.dy;
  if(Math.sqrt(g.d2)*g.r<10)return null;
 }
 return g;
}
function gripSector(T,g,x,y){
 const a=new T.Raycaster(),r=g.rect;a.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},g.cam);
 const local=a.ray.clone().applyMatrix4(g.inverse),d=local.direction;
 if(Math.abs(d.z)<.22)return null;
 const p=local.at((g.z-local.origin.z)/d.z,new T.Vector3()),dx=p.x-g.cx,dy=p.y-g.r;
 return Math.hypot(dx,dy)<.30*g.r?null:{x:dx,y:dy,phi:Math.atan2(dy,dx)};
}
function gripAngle(T,g,x,y){
 if(!gripBounds(g,x,y)||!g.model.matrixWorld.equals(g.world))return null;
 if(g.spin){
  const next=gripSector(T,g,x,y),prev=g.sector;
  if(next&&prev){const dx=next.x-prev.x,dy=next.y-prev.y,d2=dx*dx+dy*dy,f=d2?clamp(-(prev.x*dx+prev.y*dy)/d2,0,1):0;
   if((prev.x+f*dx)**2+(prev.y+f*dy)**2>=(.30*g.r)**2)g.deg=clamp(g.deg-wrap(next.phi-prev.phi)/DEG,0,720);}
  g.sector=next;
 }else g.deg=clamp(g.base+g.trackDeg+((x-g.x)*g.dx+(y-g.y)*g.dy)/(g.d2*g.r*DEG),0,720);
 return Math.abs(g.deg-g.base)<.5?g.base:Math.round(g.deg);
}
function gripView(T,g,mode){
 if(!g.model.matrixWorld.equals(g.world))return null;
 const cam=g.cam.clone();
 if(!g.spin&&g.trackDeg){const a=g.model.localToWorld(new T.Vector3()),b=g.model.localToWorld(new T.Vector3(g.trackDeg*g.r*DEG,0,0));
  cam.position.add(b.sub(a));}cam.updateMatrixWorld(true);
 return {camera:cam,mode,slots:g.slots,zoom:1};
}
function edgePressure(g,x,y){
 if(g.spin||!gripBounds(g,x,y))return 0;
 const [sl,st,sr,sb]=g.slots,rect=g.rect,l=rect.left+sl,t=rect.top+st,w=sr-sl,h=sb-st,len=Math.sqrt(g.d2),ux=g.dx/len,uy=g.dy/len,
  advance=(x-g.x)*ux+(y-g.y)*uy;
 if(Math.abs(advance)<5)return 0;
 const dir=Math.sign(advance),a=dir*ux,b=dir*uy,
  span=Math.min(Math.abs(a)>1e-6?w/Math.abs(a):Infinity,Math.abs(b)>1e-6?h/Math.abs(b):Infinity),
  remain=Math.min(a>1e-6?(l+w-x)/a:a< -1e-6?(l-x)/a:Infinity,b>1e-6?(t+h-y)/b:b< -1e-6?(t-y)/b:Infinity),
  band=Math.min(.4*span,Math.max(48,g.r*len*1.4+22));
 return dir*clamp((band-remain)/band,0,1);
}
function carryWheel(T,g,x,y,pressure,dt,stop){
 if(!pressure||g.spin||!gripBounds(g,x,y))return null;
 const a=g.base+g.trackDeg+((x-g.x)*g.dx+(y-g.y)*g.dy)/(g.d2*g.r*DEG),gap=stop-a,step=pressure*150*clamp(dt,0,48)/1000;
 if(gap*pressure<=0)return {deg:gripAngle(T,g,x,y),done:true};
 const done=Math.abs(step)>=Math.abs(gap);g.trackDeg+=done?gap:step;
 return {deg:gripAngle(T,g,x,y),done};
}

function build({parent,onAction,onExitFocus,E}={}){
 if(!parent?.ownerDocument||typeof onAction!=='function'||!E?.reading)return null;
 const d=parent.ownerDocument,el=d.createElement('section');el.className='circle-hall-controls';el.hidden=true;el.setAttribute('aria-label','车轮滚动教具');
 const make=(k,t)=>{const x=d.createElement(k);if(t!=null)x.textContent=t;return x;};
 const row=()=>{const x=make('div');x.className='circle-hall-row';return x;};
 const b=(text,act,arg,aria)=>{const x=make('button',text);x.type='button';if(aria)x.setAttribute('aria-label',aria);x.addEventListener('click',()=>{if(!x.disabled)onAction(act,arg);});return x;};
 const head=row(),title=make('strong','车轮滚动'),exit=b('返回漫游','exit',null,'返回原来漫游位置');head.className='circle-hall-head';head.append(title,exit);
 const views=row(),camera=row(),read=row();
 const buttons={wheel:b('看轮','view','wheel'),overview:b('全轨','view','overview'),live:b('读尺','view','live'),saved:b('对照尺','view','saved')};buttons.saved.hidden=true;
 views.append(...Object.values(buttons));
 const front=b('正视','fixed','front'),top=b('俯看','fixed','top'),bottom=b('仰看','fixed','bottom'),minus=b('−','zoom',-.15,'缩小观察'),plus=b('+','zoom',.15,'放大观察');
 camera.append(front,top,bottom,minus,plus);
 let current=null,mode='wheel',zoom=1,presented=false,keepReady=false,running=false,holding=false;
 const say=(o,v)=>{if(o.textContent!==v)o.textContent=v;};
 const range=(aria,min,max,value,key)=>{const x=make('input');x.type='range';x.min=String(min);x.max=String(max);x.step='1';x.value=String(value);x.setAttribute('aria-label',aria);x.addEventListener('input',()=>{if(!x.disabled&&onAction('model',{key,value:x.value})===false&&current)update(current);});return x;};
 const settings=make('details'),summary=make('summary','调整条件'),params=row(),diam=range('车轮直径（厘米）',6,18,10,'diameterCm'),diamText=make('output','10 cm'),diamLabel=make('label','直径');diamLabel.append(diam,diamText);
 const kind=make('select');kind.setAttribute('aria-label','运动方式');for(const [v,t] of [['roll','沿轨滚动'],['spin','原地转动']]){const o=make('option',t);o.value=v;kind.append(o);}kind.value='roll';kind.addEventListener('change',()=>{if(!kind.disabled&&onAction('model',{key:'mode',value:kind.value})===false&&current)update(current);});params.append(diamLabel,kind);settings.append(summary,params);
 const angleRow=row(),angle=range('转角（度）',0,720,0,'angleDeg'),angleValue=make('output','0°'),angleLabel=make('label','转角');angleLabel.append(angle,angleValue);angleRow.append(angleLabel);
 angle.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||angle.disabled||!current)return;
  const forward=e.key==='ArrowRight'||e.key==='ArrowUp';if(!forward&&e.key!=='ArrowLeft'&&e.key!=='ArrowDown')return;
  const [whole,fraction]=current.q.paramsExact.angleDeg.split('.');if(!fraction)return;
  e.preventDefault();onAction('model',{key:'angleDeg',value:String(Number(whole)+(forward?1:0))});
 });
 const actions=row(),run=b('转一圈','run'),reset=b('复位','model',{key:'reset',value:0}),keep=b('保留一圈','keep');actions.append(run,reset,keep);
 const travel=make('output','—'),report=make('output','—'),ratio=make('output','—');travel.setAttribute('aria-label','总路程');report.setAttribute('aria-label','一圈周长');ratio.setAttribute('aria-label','周长与直径比');
 read.append(travel,report,ratio);read.className='circle-hall-readings';
 const ref=make('output','');ref.className='circle-hall-reference';ref.hidden=true;ref.setAttribute('aria-label','保留的一圈对照');
 el.append(head,views,camera,angleRow,actions,settings,read,ref);parent.append(el);
 function refresh(){const fixed=mode==='live'||mode==='saved';for(const [k,o] of Object.entries(buttons))o.setAttribute('aria-pressed',String(mode===k));
  for(const o of [front,top,bottom])o.disabled=fixed;minus.disabled=fixed||zoom<=.75;plus.disabled=fixed||zoom>=1.6;
  for(const o of [angle,diam,kind,reset])o.disabled=!presented;
  const q=current?.q;
  run.disabled=!running&&(!presented||!q||q.angleDeg>=720);
  say(run,running?'暂停':q?.angleDeg>=720?'已转两圈':q&&q.angleDeg%360!==0?'转到整圈':'转一圈');
  keep.disabled=holding||running||!presented||!current?.reference&&!keepReady;say(keep,current?.reference?'清除对照':'保留一圈');
  keep.title=keep.disabled&&!current?.reference&&q?.reportCm!==null&&!running?'先用读尺查看当前真实指针':'';
  buttons.saved.hidden=!current?.reference;el.setAttribute('data-circle-presented',String(presented));el.setAttribute('data-circle-view-mode',mode);
  el.setAttribute('data-circle-keep-ready',String(keepReady));el.setAttribute('data-circle-running',String(running));el.setAttribute('data-circle-holding',String(holding));
 }
 function update(state){if(!state?.q?.ok)return;current=state;const q=state.q,x=E.reading(q),a=q.paramsExact.angleDeg.split('.'),part=a[1]?.slice(0,2).replace(/0+$/u,'');
  say(travel,'路程 '+x.travel+' cm');say(report,'周长 '+x.report+(x.report==='—'?'':' cm'));say(ratio,'比值 '+x.ratio);
  const text=a.length===1?a[0]:part?'约 '+a[0]+'.'+part:'略大于 '+a[0];
  if(diam.value!==String(q.params.diameterCm))diam.value=String(q.params.diameterCm);if(kind.value!==q.params.mode)kind.value=q.params.mode;if(angle.value!==String(Math.floor(q.angleDeg)))angle.value=String(Math.floor(q.angleDeg));
  say(diamText,q.params.diameterCm+' cm');say(angleValue,text+'°');angle.setAttribute('aria-valuetext',text+' 度');diam.setAttribute('aria-valuetext',q.params.diameterCm+' 厘米');
  const old=state.reference;ref.hidden=!old;say(ref,old?'对照 '+old.diameterCm+' cm · 一圈 '+old.reportCm.toFixed(2)+' cm · 比值 '+old.ratio.toFixed(3):'');
  el.setAttribute('data-circle-angle',q.paramsExact.angleDeg);el.setAttribute('data-circle-diameter',q.paramsExact.diameterCm);el.setAttribute('data-circle-mode',q.params.mode);
  el.setAttribute('data-circle-travel',String(q.travelCm));el.setAttribute('data-circle-reference',old?String(old.reportCm):'');refresh();
 }
 function setView(v){mode=v.mode;zoom=v.zoom;refresh();}
 function setPresented(v,flags={}){presented=v===true;keepReady=presented&&flags.keep===true;running=flags.running===true;holding=flags.holding===true;refresh();}
 function setVisible(v){const visible=v===true;if(!visible){presented=false;keepReady=false;running=false;holding=false;if(el.contains(d.activeElement))onExitFocus?.();}el.hidden=!visible;refresh();}
 return F({element:el,update,setView,setPresented,setVisible});
}
g.ScienceCircleHallView=F({makeView,build,DEFAULT,wrap,arm,actualSubmission,readable,visibleSurface,actualGrip,gripBounds,gripAngle,gripView,edgePressure,carryWheel});
})(globalThis);
