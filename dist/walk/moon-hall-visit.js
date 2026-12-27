/* Native Moon visit in the authored geography room. The near/free controllers
 * keep their separate actual frame leases. This adapter owns only installed
 * station, shared physical floor route, ordinary return, and real UI routing. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMoonHallVisit=api;})(globalThis,function(){'use strict';
 const freeze=Object.freeze,dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z),finite=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
 const live=(scene,o)=>{if(!o||scene.getObjectById(o.id)!==o)return false;for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
 const under=(o,p)=>{for(let n=o;n;n=n.parent)if(n===p)return true;return false;};
 function install({T,scene,renderer,canvas,walkerCamera,root,document:doc,controlsHost,home,front,source,core,evidence,apparatusAPI,nearAPI,freeAPI,motion,bounds,radius=.38,scope,onModal=()=>{},onExit=()=>{}}={}){
   if(!T||!scene?.isScene||renderer?.domElement!==canvas||!home||!front||home.otherStation!==front||home.door!==front.door||
     !apparatusAPI?.build||!nearAPI?.create||!freeAPI?.create||!motion?.step||typeof scope!=='function'||!root||!controlsHost)return null;
   const hall=scene.getObjectByName('geography pavilion'),oldDoor=home.door;
   if(!live(scene,hall))return null;
   const mount=apparatusAPI.build(T,hall,{core,source,door:oldDoor,makeCanvas:()=>doc.createElement('canvas'),maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
   if(!mount)return null;
   const shared=freeze({...oldDoor,rects:mount.placement.rects}),anchor=new T.Group();anchor.name='Moon hall physical table observation anchor';
   anchor.position.set(0,1.18,0);mount.root.add(anchor);
   const station={stationId:'geography-moon',name:home.name,labName:'月相观察',door:shared,view:mount.placement.seat,transfer:mount.placement.link,
      approach:home.approach,anchor,pitch:-.17,narrowFov:68,otherStation:home,stationObject:mount.root,resumeMountedControls:true,
      benchReach:p=>oldDoor.classify(p)==='inside'&&Math.min(dist(p,mount.placement.seat),dist(p,mount.placement.link))<=.34};
   const stage=freeze({root:mount.root,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3())});station.stage=stage;
   let near=null,free=null,page=true,dead=false,handback=false,ordinary=null,epoch=0;
   const ours=r=>r===station;
   const peers=r=>r===home||r===front||r===station;
   const connected=(a,b)=>peers(a)&&peers(b)&&a!==b&&(ours(a)||ours(b));
   function healthy(a=station,b=a){
     const m=mount.apparatus,root0=mount.root;
     return !dead&&peers(a)&&peers(b)&&home.door===shared&&front.door===shared&&station.door===shared&&shared.rects===mount.placement.rects&&
       root0.parent===hall&&anchor.parent===root0&&live(scene,root0)&&live(scene,m.root)&&live(scene,m.moonBody)&&
       live(scene,m.actors.earth)&&live(scene,m.actors.sun)&&live(scene,home.stationObject||home.anchor)&&live(scene,front.stationObject||front.anchor);
   }
   function walkScope(){try{return scope()??{};}catch(_){return {};}}
   function actual(){const s=walkScope();return !dead&&page&&!doc.hidden&&doc.hasFocus?.()!==false&&healthy()&&s.room===station&&s.renderer===renderer&&s.scene===scene&&
     s.atBench===true&&!s.traveling&&!s.modal&&!s.busy&&!s.moving&&!s.drag&&!s.screenDrag;}
   const modelScope=()=>{const s=walkScope(),ok=actual();return {owner:ok?mount:null,renderer,scene,canvas,atBench:ok,canEnter:ok&&!handback,
     traveling:s.traveling,hidden:!page||doc.hidden,busy:s.modal||s.busy||s.moving||s.drag||s.screenDrag};};
   const livePanel=()=>free?.active()?free.element:near?.element;
   function layout(){
     const r=canvas.getBoundingClientRect(),p=livePanel()?.getBoundingClientRect(),head=doc.querySelector('.topbar')?.getBoundingClientRect();
     if(!r||!p||!head)return null;
     const top=Math.max(8,Math.min(r.height,head.bottom-r.top+5)),bottom=Math.min(r.height-8,p.top-r.top-6);
     return {left:8,right:r.width-8,top,bottom};
   }
   function setMode(mode){
     const main=root.parentElement;
     if(mode)main?.setAttribute('data-moon-hall-view',mode);else main?.removeAttribute('data-moon-hall-view');
   }
   function leftNear(){handback=true;ordinary=null;epoch++;setMode(null);onExit();}
   function leftFree(back){if(back){setMode('near');onModal();}else{setMode(null);handback=true;ordinary=null;epoch++;}}
   near=nearAPI.create({T,mount,core,evidence,renderer,scene,canvas,walkerCamera,pointerTarget:root,scope:modelScope,readLayout:layout,controlsHost,document:doc,onExit:leftNear});
   if(near)free=freeAPI.create({T,mount,near,renderer,scene,canvas,walkerCamera,pointerTarget:root,scope:modelScope,readLayout:layout,controlsHost,document:doc,onReturn:leftFree});
   if(!near||!free){near?.destroy();mount.dispose();return null;}
   const extra=doc.createElement('button');extra.type='button';extra.textContent='自由观察';extra.setAttribute('data-moon-native-free','');near.element.querySelector('.moon-hall-actions').append(extra);
   extra.addEventListener('click',()=>{if(actual()&&near.getState().available&&free.enter()){setMode('free');onModal();}});
   home.door=front.door=shared;
   station.session=freeze({getState:()=>near.getState()});
   const active=()=>near.active()||free.active();
   const blocks=()=>active()||handback;
   function activate(){return actual()&&!active();}
   function seatVisible(){const box=canvas.getBoundingClientRect(),ray=new T.Raycaster();
     for(const o of [mount.apparatus.moonBody,mount.apparatus.actors.earth,mount.apparatus.actors.sun]){
       const q=o.getWorldPosition(new T.Vector3()).project(walkerCamera);if(![q.x,q.y,q.z].every(Number.isFinite)||Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>=.99)continue;
       const top=doc.elementFromPoint?.(box.left+(q.x+1)*box.width/2,box.top+(1-q.y)*box.height/2);
       if(top&&top!==root&&top!==canvas)continue;ray.setFromCamera({x:q.x,y:q.y},walkerCamera);if(hit(ray))return true;
     }return false;
   }
   function ordinaryCurrent(){const s=ordinary,gl=renderer.getContext?.(),r=canvas.getBoundingClientRect();
     return !!(actual()&&!handback&&s&&s.epoch===epoch&&s.gl===gl&&gl?.isContextLost?.()===false&&renderer.info?.render?.frame===s.frame&&
       s.pose.equals(walkerCamera.matrixWorld)&&s.lens.equals(walkerCamera.projectionMatrix)&&r.width===s.width&&r.height===s.height&&seatVisible());
   }
   function requestNear(){
     if(active()||!ordinaryCurrent())return false;
     if(!near.enter())return false;
     ordinary=null;setMode('near');onModal();return true;
   }
   function depart(){const was=active();if(free.active())free.abandon();else if(near.active())near.exit();
     ordinary=null;if(was){handback=true;epoch++;setMode(null);}return was;}
   function park(){page=false;depart();}
   function resume(){page=true;ordinary=null;epoch++;}
   function canRoute(){return page&&!doc.hidden&&doc.hasFocus?.()!==false&&!blocks()&&healthy();}
   function nearPeer(r,p){
     if(!healthy()||!peers(r)||!finite(p))return null;
     if(!ours(r))return dist(p,station.view)<.78?station:null;
     if(dist(p,front.view)<.82)return front;
     if(dist(p,home.view)<.82&&(!home.globeReach||home.globeReach(p)))return home;
     return null;
   }
   function plan(from,to,start){
     if(!connected(from,to)||!healthy(from,to)||!finite(start)||shared.classify(start)!=='inside')return null;
     const p=mount.placement,link=p.link,goal=to.view;
     if(!finite(goal)||shared.classify(goal)!=='inside')return null;
     function checked(points){
       if(!points.length||points.some(q=>!finite(q)||shared.classify(q)!=='inside'))return false;
       const budgets=[[2.8/60],[2.8*.38],[2.8/60,2.8*.38,2.8/15]];
       return budgets.every(seq=>{let at={...start},i=0;
         for(let frame=0;frame<960&&i<points.length;frame++){let budget=seq[frame%seq.length];
           while(i<points.length&&budget>.001){const q=points[i],d=dist(at,q);if(d<.06){i++;continue;}
             const use=Math.min(budget,d),dx=(q.x-at.x)*use/d,dz=(q.z-at.z)*use/d,want={x:at.x+dx,z:at.z+dz};
             const next=motion.step(at,{dx,dz},shared.rects,bounds,radius);if(dist(want,next)>1e-7||shared.classify(next)!=='inside')return false;
             at=next;budget-=use;
           }
         }return i===points.length&&dist(at,goal)<=.061;});
     }
     const a=ours(to)?[{x:link.x,z:start.z},link,goal]:[link,{x:link.x,z:goal.z},goal],opts=[[goal],a];
     const frontA=shared.toWorld(-.70,2.10);
     opts.push([{x:start.x,z:frontA.z},frontA,link,...(ours(to)?[goal]:[{x:link.x,z:goal.z},goal])]);
     return opts.find(checked)?.map(q=>({...q}))??null;
   }
   function hit(ray){if(!healthy()||!ray)return false;
     const o=ray.intersectObject(hall,true).find(h=>{const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
       return h.object.isMesh&&live(scene,h.object)&&m?.visible!==false&&!m.transparent&&m.depthWrite!==false;})?.object;
     return !!o&&under(o,mount.root);
   }
   // Gate the ordinary seat through the original single renderer's actual
   // scene/camera completion. A new 3D teaching observation is never signed
   // by this gate: near V6 independently witnesses all three full primitives.
   function prepareOrdinary(display,origin,eye){
     // An unsuccessful new ordinary attempt must retire the old seat receipt.
     ordinary=null;
     if(active()||display!==renderer||origin!==scene||eye!==walkerCamera||!(actual()||handback))return null;
     const gl=display.getContext?.(),before=display.info?.render?.frame,box=canvas.getBoundingClientRect(),w=eye.matrixWorld.clone(),l=eye.projectionMatrix.clone(),e=epoch;
     if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isFinite(before)||box.width<2||box.height<2)return null;
     const old=Object.getOwnPropertyDescriptor(origin,'onAfterRender'),original=origin.onAfterRender;if(typeof original!=='function'||old&&!Object.hasOwn(old,'value'))return null;
     let frame=null,good=true;const fn=function(...a){const result=original.apply(this,a);
       if(this!==origin||a[0]!==display||a[1]!==origin||a[2]!==eye||frame!==null)good=false;else frame=display.info.render.frame;return result;};
     try{Object.defineProperty(origin,'onAfterRender',old?{...old,value:fn}:{value:fn,writable:true,configurable:true,enumerable:false});}catch(_){return null;}
     return ()=>{try{if(origin.onAfterRender!==fn)good=false;if(old)Object.defineProperty(origin,'onAfterRender',old);else delete origin.onAfterRender;}catch(_){good=false;}
       const r=canvas.getBoundingClientRect(),s=display.info?.render;
       if(!good||e!==epoch||frame!==before+1||s.frame!==frame||!(s.triangles>0)||renderer.getContext?.()!==gl||gl.isContextLost?.()!==false||
         !w.equals(eye.matrixWorld)||!l.equals(eye.projectionMatrix)||box.width!==r.width||box.height!==r.height)return false;
       if(handback){handback=false;setMode(null);}
       if(actual())ordinary={epoch:e,gl,frame,pose:w,lens:l,width:r.width,height:r.height};else ordinary=null;
       return true;};
   }
   function draw(t){
     if(!active())return false;
     if(!actual()){depart();return false;}
     if(free.active()){setMode('free');free.draw(t);}
     else if(near.active()){setMode('near');near.draw(t);}
     extra.disabled=!near.getState().available||near.getState().holding;
     return true;
   }
   function key(e,k){
     if(!blocks())return false;
     if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return true;
     if(k==='escape'){e.preventDefault();if(free.active())free.requestReturn();else if(near.active())near.exit();return true;}
     const panel=free.active()?free.element:near.element;
     if(panel.contains(e.target)&&e.target?.matches('input,select,textarea,button,[contenteditable]'))return true;
     const turn={arrowleft:[-15,0],arrowright:[15,0],arrowup:[0,15],arrowdown:[0,-15]}[k];
     if(turn&&e.target===root){e.preventDefault();if(free.active())free.turn(turn[0],turn[1]);else if(near.active()){const q=near.getState();near.changeCamera(q.yaw+turn[0],q.pitch+turn[1]);}return true;}
     if(['w','a','s','d','e',' ','home','arrowleft','arrowright','arrowup','arrowdown'].includes(k))e.preventDefault();return true;
   }
   const inputOwner=()=>free.active()?free:near.active()?near:null;
   function down(e){const a=inputOwner();if(a)a.beginPointer(e);if(blocks()){e.preventDefault?.();return true;}return false;}
   function external(e){const a=inputOwner();if(a&&!root.contains(e.target))a.beginPointer(e);return false;}
   function move(e){const a=inputOwner();if(a)a.movePointer(e);if(blocks()){e.preventDefault?.();return true;}return false;}
   function end(e,type){const a=inputOwner();if(a){if(type==='pointerup')a.endPointer(e);else if(type==='lostpointercapture')a.lostPointer(e);else a.cancelPointer();}
     if(blocks()){e.preventDefault?.();return true;}return false;}
   function wheel(e){if(!blocks())return false;e.preventDefault();if(free.active()&&Number.isFinite(e.deltaY)&&e.deltaY!==0)free.turn(0,0,e.deltaY<0?-8:8);return true;}
   const matches=item=>item?.id==='moon-phase'&&item.href==='/astronomy/moon-phase-lab.html';
   function target(t){return t?.itemId==='moon-phase'&&t.station===station&&t.base===home&&healthy();}
   function dispose(){if(dead)return;depart();dead=true;near.destroy();free.destroy();mount.dispose();if(home.door===shared)home.door=oldDoor;if(front.door===shared)front.door=oldDoor;}
   return freeze({station,home,front,mount,near,free,healthy,owns:ours,peers,connected,nearPeer,plan,hit,activate,requestNear,depart,park,resume,canRoute,active,blocks,
     prepareOrdinary,draw,key,down,external,move,end,wheel,matches,target,ordinaryCurrent,dispose,
     stamp:()=>[mount.root.id,anchor.id,mount.root.visible,mount.apparatus.root.visible,...anchor.getWorldPosition(new T.Vector3()).toArray(),healthy()]});
 }
 return freeze({install});
});
