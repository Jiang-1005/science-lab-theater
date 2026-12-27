/* Attach a small, local journal to the original physical desk. A row belongs
 * to the equinox teaching model, not a measurement taken outdoors. */
(function(g){
'use strict';
function attach({T,dock,r,onAction,surface,scope,front,viewport}){
 const root=r?.stage?.root,d=dock?.element?.ownerDocument;
 const cast=root?.getObjectByName('day-shadow-cast'),tip=root?.getObjectByName('day-shadow-tip'),
  ink=tip?.getObjectByName('day-shadow-tip-open-ink'),rod=root?.getObjectByName('day-shadow-gnomon'),shaft=rod?.getObjectByName('day-shadow-gnomon-brass-rod');
 const actions=dock?.element?.querySelector('.day-shadow-hall-actions');
 if(!d||!actions||!cast?.isMesh||!ink?.isMesh||!rod||!r.session||typeof onAction!=='function')return dock;
 let drawing=null,lease=null,opened=false,cache=null,lastRecords=null,tipOK=false,pageActive=true;
 let playDraw=null,playLease=null;
 // Original standalone confirmed-ink colour and radius, in the existing
 // rig's centimetres. Never offset a measured location to improve layout.
 // The ink does not write depth or hide the live dark cast/outer tip ring.
 let marks=null;
 function replaceMarks(records){
  if(marks){
   marks.removeFromParent();marks.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
   marks=null;
  }
  if(!records.length)return;
  const points=records.map(row=>({time:row.timeLabel,x:row.solution.shadow.eastCm,n:row.solution.shadow.northCm})).sort((a,b)=>a.x-b.x);
  marks=new T.Group();marks.name='day-shadow-confirmed-marks';root.add(marks);
  points.forEach((p,i)=>{
   const closest=Math.min(Math.abs(p.x-(points[i-1]?.x??Infinity)),Math.abs(p.x-(points[i+1]?.x??Infinity)));
   const radius=Math.min(.36,.29*closest);
   const ring=new T.Mesh(new T.RingGeometry(radius*.52,radius,40),
    new T.MeshBasicMaterial({color:0xa24629,toneMapped:false,side:T.FrontSide,transparent:true,opacity:.95,depthWrite:false}));
   ring.name='day-shadow-confirmed-point';ring.userData.recordedTime=p.time;
   ring.userData.pointCm={eastCm:p.x,northCm:p.n};ring.position.set(p.x,.003,-p.n);
   ring.rotation.x=-Math.PI/2;ring.renderOrder=0;
   marks.add(ring);
  });
  marks.updateWorldMatrix(true,true);
 }

 const txt=(n,s)=>{if(n.textContent!==s)n.textContent=s;};
 const attr=(n,k,v)=>{if(n.getAttribute(k)!==v)n.setAttribute(k,v);};
 const add=(tag,parent,label)=>{const e=d.createElement(tag);if(tag==='button')e.type='button';if(label)txt(e,label);parent.append(e);return e;};
 const save=add('button',actions,'记影'),book=add('button',actions,'0/3'),panel=add('section',dock.element),rows=add('ol',panel),clear=add('button',panel,'清空记录');
 save.setAttribute('data-day-journal','record');book.setAttribute('data-day-journal','open');clear.setAttribute('data-day-journal','clear');
 save.setAttribute('aria-label','记录本次模型杆影');panel.id='day-shadow-hall-journal';panel.className='day-shadow-hall-journal';panel.hidden=true;panel.setAttribute('aria-label','同一地点、同一杆高的模型影长与方向');
 book.setAttribute('aria-controls',panel.id);rows.setAttribute('aria-label','按地方真太阳时排列');
 const spoken=add('span',dock.element);spoken.className='day-shadow-journal-spoken';spoken.setAttribute('role','status');
 const fail=()=>{lease=null;tipOK=false;};
 const current=()=>r.session.getState();
 const setting=()=>dock.element.querySelector('form')?.hidden!==true;
 function show(){
  const s=current(),n=s.records.length,readable=!dock.element.hidden&&!setting();
  if(!readable||!n)opened=false;
  if(panel.hidden===opened)panel.hidden=!opened;attr(book,'aria-expanded',String(opened));txt(book,n+'/3');if(book.title!=='查看记录')book.title='查看记录';attr(book,'aria-label','查看模型记录，已有 '+n+' 组');
  // Keep the underlying time controls, latitude, rod and native ready state
  // unchanged. The history is only unfolded deliberately, never after save.
  const b=!n||!readable,c=!opened||!n; if(book.disabled!==b)book.disabled=b;if(clear.disabled!==c)clear.disabled=c;
  const playing=dock.isPlaying?.()===true,disabled=playing||!s.canRecord||!tipOK||opened||!readable;if(save.disabled!==disabled)save.disabled=disabled;
  const help=playing?'暂停日影后记录':!s.canRecord?(s.recordStatus==='full'?'已记满三组':'这个时刻已记过'):opened?'先收起记录':tipOK?'记录当前画面中影尖的模型读数':'近看刻度并让影尖完整显示后记录';if(save.title!==help)save.title=help;
  txt(spoken,s.notice||'');
  if(lastRecords!==s.records){
   const elements=s.records.map(row=>{const e=d.createElement('li');e.textContent=row.timeLabel+' · '+row.reading.length+' cm · '+row.reading.direction;return e;});
   rows.replaceChildren(...elements);replaceMarks(s.records);lastRecords=s.records;
  }
 }
 function fold(v){if(v&&dock.isPlaying?.())onAction('play-stop');opened=v;playLease=null;fail();cache=null;show();}
 function same(x,y){return x?.display===y?.display&&x?.scene===y?.scene&&x?.gl===y?.gl&&x?.layout===y?.layout;}
 function footprintOK(q){
  const p=cast.geometry?.attributes?.position,k=cast.geometry?.index;
  if(!p||p.count<4||!k||cast.geometry.drawRange.count<3||tip.parent!==root||ink.parent!==tip||cast.parent!==root||!q?.shadow)return false;
  const x=q.shadow.eastCm,z=-q.shadow.northCm;
  return Math.abs(tip.position.x-x)<1e-7&&Math.abs(tip.position.z-z)<1e-7&&Math.abs(p.getX(3)-x)<1e-5&&Math.abs(p.getZ(3)-z)<1e-5&&Math.abs(rod.userData.heightCm-q.params.rodCm)<1e-7;
 }
 const chain=(obj,scene)=>{for(let o=obj;o;o=o.parent){if(!o.visible)return false;if(o===scene)return true;}return false;};
 function visible(o,eye,scene){
  return o?.isMesh&&chain(o,scene)&&eye.layers.test(o.layers)&&
   (Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.visible!==false&&m?.colorWrite!==false&&(!m?.transparent||m.opacity>0));
 }
 const exact=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 function matrix(o){return [...o.matrixWorld.elements];}
 function imagePose(eye){return [...eye.matrixWorld.elements,...eye.projectionMatrix.elements,...matrix(root),...matrix(cast),...matrix(tip),...matrix(ink)];}
 const ray=new T.Raycaster(),v=new T.Vector3(),pix=new T.Vector2();
 function see(t){
  const {state:s,eye,from}=t,q=s.solution,x=q.shadow.eastCm,z=-q.shadow.northCm,length=q.shadow.lengthCm,scene=from.scene;
  if(!front()||!eye.isOrthographicCamera||eye.getWorldDirection(v).y>=-1e-6||!footprintOK(q)||
     !visible(cast,eye,scene)||!visible(ink,eye,scene))return false;
  const rect=from.canvas.getBoundingClientRect(),h=rect.height,w=rect.width;
  const onCanvas=n=>{if(![n.x,n.y,n.z].every(z=>Number.isFinite(z)&&Math.abs(z)<1))return false;
   const a=rect.left+(n.x+1)*w*.5,b=rect.top+(1-n.y)*h*.5;
   return typeof d.elementFromPoint==='function'&&d.elementFromPoint(a,b)===from.canvas;};
  if(!onCanvas(tip.getWorldPosition(v).project(eye)))return false;
  // Hit the original tapered footprint, not the hollow comparison ring.
  // Stop at opaque solids in this room along the *same* view ray; no
  // collision body, projected DOM label or solver-only shortcut is sampled.
  ray.layers.mask=eye.layers.mask;
  for(const f of [.985,.958,.925])for(const side of [0,-.78,.78]){
   const off=side*.292*Math.min(1,(1-f)*q.params.rodCm/.525);
   v.set(f*x-z*off/length,0,f*z+x*off/length);root.localToWorld(v);v.project(eye);
   if(!onCanvas(v))continue;
   ray.setFromCamera(pix.set(v.x,v.y),eye);ray.near=0;ray.far=Infinity;
   const hit=ray.intersectObject(cast,false)[0];if(!hit)continue;
   ray.far=Math.max(0,hit.distance-1e-8);
   // Skip invisible branches early, and skip expensive sprites/lines. Test
   // geometry only for opaque meshes and only in the short eye→tip segment.
   const blocks=o=>{
    if(!o.visible)return false;
    if(o!==cast&&o.isMesh&&o.layers.test(ray.layers)){
     const mats=Array.isArray(o.material)?o.material:[o.material];
     const solid=m=>m&&m.visible!==false&&m.colorWrite!==false&&(!m.transparent||m.opacity>=.96);
     if(mats.some(solid)&&ray.intersectObject(o,false).some(h=>solid(mats[h.face?.materialIndex??0])))return true;
    }
    for(const child of o.children)if(blocks(child))return true;
    return false;
   };
   if(!blocks(scene))return true;
  }
  return false;
 }
 function eligible(s){return pageActive&&scope()&&dock.rodReady?.()===true&&!opened&&!dock.isPlaying?.()&&s===current()&&s.canRecord;}
 // Playback borrows these same authored optical witnesses, but never the
 // recording lease. A trial minute is not yet part of the session.
 const playPose=eye=>[...imagePose(eye),...matrix(shaft)];
 const playAssets=()=>[cast,ink,shaft].map(o=>o.geometry);
 const playScope=before=>pageActive&&scope()&&!opened&&dock.rodReady?.()===true&&before===current()&&!before.error&&shaft?.isMesh;
 function beginPlay(eye,before,preview=before){
  playDraw=playLease=null;const from=surface();
  if(!from||!playScope(before)||!front()||!eye?.isOrthographicCamera||!preview?.solution?.ok)return null;
  return playDraw={eye,state:preview,before,from,mask:0,assets:playAssets()};
 }
 function endPlay(t,drawn){
  const was=playDraw;playDraw=null;const now=surface();
  if(!t||was!==t||!drawn||t.mask!==7||!playScope(t.before)||!now||!same(t.from,now)||now.frame!==t.from.frame+1||
     !front()||!footprintOK(t.state.solution)||!exact(t.assets,playAssets())||![cast,ink,shaft].every(o=>visible(o,t.eye,now.scene)&&o.geometry.drawRange.count>=3))return false;
  const pose=playPose(t.eye);playLease={...t,after:now,pose};
  // A moving minute is accepted only after the actual footprint's ray is
  // visible at that frame. Recordability and record count play no role.
  if(dock.isPlaying?.()&&!see(t)){playLease=null;return false;}
  return true;
 }
 function playCanStart(){
  const t=playLease,now=surface();return !!(t&&now&&same(t.after,now)&&t.after.frame===now.frame&&
   t.state===t.before&&playScope(t.before)&&front()&&exact(t.assets,playAssets())&&
   visible(shaft,t.eye,now.scene)&&shaft.geometry.drawRange.count>=3&&exact(playPose(t.eye),t.pose)&&see(t));
 }
 function begin(eye){
  fail();drawing=null;const state=current(),from=surface();
  if(!from||!eligible(state)||!front()||!eye?.isOrthographicCamera){show();return null;}
  return drawing={eye,state,from,mask:0};
 }
 for(const [o,bit] of [[cast,1],[ink,2]]){
  const prior=o.onAfterRender;
  o.onAfterRender=function(display,scene,eye,...args){
   prior?.call(this,display,scene,eye,...args);
   const q=drawing;if(q&&q.from.display===display&&q.from.scene===scene&&q.eye===eye)q.mask|=bit;
   const p=playDraw;if(p&&p.from.display===display&&p.from.scene===scene&&p.eye===eye)p.mask|=bit;
  };
 }
 if(shaft?.isMesh){const prior=shaft.onAfterRender;shaft.onAfterRender=function(display,scene,eye,...args){
  prior?.call(this,display,scene,eye,...args);const p=playDraw;if(p&&p.from.display===display&&p.from.scene===scene&&p.eye===eye)p.mask|=4;
 };}
 function end(t,drawn){
  const was=drawing;drawing=null;const now=surface();
  if(t&&was===t&&drawn&&t.mask===3&&eligible(t.state)&&now&&same(t.from,now)&&now.frame>t.from.frame&&front()&&footprintOK(t.state.solution)&&visible(cast,t.eye,now.scene)&&visible(ink,t.eye,now.scene)){
   const pose=imagePose(t.eye);
   // Visibility may change even when the camera is still (an overlay or another solid).
   // Recheck at least every eight submissions; saving always recasts immediately.
   const ck=cache&&now.frame-cache.frame<8&&cache.solution===t.state.solution&&same(cache.from,now)&&cache.eye===t.eye&&exact(cache.pose,pose);
   tipOK=ck?cache.visible:see(t);
   if(!ck)cache={solution:t.state.solution,from:now,frame:now.frame,eye:t.eye,pose,visible:tipOK};
   if(tipOK)lease={...t,after:now,pose};
  } else cache=null;
  show();
 }
 function saveable(){
  const t=lease,now=surface();if(!t||!now||!same(t.after,now)||t.after.frame!==now.frame||!eligible(t.state)||!front()||
   !exact(imagePose(t.eye),t.pose)||!see(t)){fail();cache=null;show();return false;}
  fail();return true;
 }
 function clearable(){return pageActive&&scope()&&opened&&!panel.hidden&&!setting()&&current().records.length>0;}
 function expire(){playDraw=playLease=null;if(dock.isPlaying?.())onAction('play-stop');if(!lease&&!drawing&&!tipOK)return;drawing=null;cache=null;fail();show();}
 function suspend(){pageActive=false;expire();}
 function resume(){pageActive=true;expire();}
 const win=d.defaultView;
 win?.addEventListener?.('pagehide',suspend);win?.addEventListener?.('pageshow',resume);
 win?.addEventListener?.('blur',suspend);win?.addEventListener?.('focus',resume);
 win?.addEventListener?.('resize',expire);
 d.addEventListener?.('visibilitychange',()=>{if(d.hidden)suspend();else resume();});
 const canv=viewport?.querySelector('canvas');
 canv?.addEventListener?.('webglcontextlost',expire);canv?.addEventListener?.('webglcontextrestored',expire);
 function retireGesture(e){if(e.target===viewport||e.target===canv)expire();}
 viewport?.addEventListener?.('pointerdown',retireGesture,true);
 viewport?.addEventListener?.('pointermove',e=>{if(e.buttons)retireGesture(e);},true);
 win?.addEventListener?.('keydown',e=>{if(!dock.element.contains(e.target)&&
  ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Escape'].includes(e.key))expire();},true);
 // The dispatcher enforces the same gates even for synthetic clicks.
 save.addEventListener('click',()=>{if(!save.disabled)onAction('record');});
 book.addEventListener('click',()=>{if(!book.disabled)fold(!opened);});
 clear.addEventListener('click',()=>{if(clearable())onAction('clear-records');});
 dock.element.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();fold(false);book.focus?.({preventScroll:true});}},true);
 show();
 return {...dock,journalBegin:begin,journalEnd:end,journalSaveable:saveable,journalClearable:clearable,beginPlay,endPlay,playCanStart,
  setPlayback(a){dock.setPlayback(a);if(a.running){fail();cache=null;drawing=null;}show();},
  setInspection(a){dock.setInspection(a);if(!a.active||a.blocked){cache=null;playDraw=playLease=null;fail();}show();},
  update(s){fail();cache=null;playLease=null;const result=dock.update(s);show();return result;},
  setVisible(v){if(!v){opened=false;drawing=null;playDraw=playLease=null;cache=null;fail();}dock.setVisible(v);show();}};
}
g.ScienceDayShadowHallJournal=Object.freeze({attach});
})(globalThis);
