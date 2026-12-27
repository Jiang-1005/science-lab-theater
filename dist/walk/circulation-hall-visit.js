/* Production owner for the staged fifth biology station. No duplicate
 * circulation science, apparatus, renderer, scene or virtual record. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCirculationHallVisit=a;})(globalThis,function(){'use strict';
 const F=Object.freeze,finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const live=(scene,o)=>{if(!o||scene.getObjectById(o.id)!==o)return false;for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
 function install({T,scene,hall,micro,flower,leaf,cell,motion,bounds,radius,renderer,canvas,walkerCamera,root,controlsHost,
   core,donor,orbit,session,evidence,mountApi,nearApi,scope,requestRoute,returnFocus,now=()=>performance.now()}={}){
   if(!T||!scene?.isScene||!hall?.isGroup||renderer?.domElement!==canvas||!walkerCamera?.isCamera||
      !cell?.extendHull||!mountApi?.build||!nearApi?.install||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function')return null;
   const doc=controlsHost?.ownerDocument,main=root?.parentElement;if(!doc||!main)return null;
   const mount=mountApi.build({T,scene,hall,micro,flower,leaf,cell,motion,bounds,radius,renderer,canvas,core,donor,orbit});
   if(!mount)return null;
   const peers=mount.placement.peers,oldDoor=mount.placement.door,view=mount.placement.view;
   const station={stationId:'biology-circulation',name:'生物馆',labName:'血液循环',door:oldDoor,view,transfer:mount.placement.via,
     approach:[],anchor:mount.anchor,stage:F({root:mount.model.root,getWorldAnchor:mount.getWorldAnchor,update:()=>true}),
     stationObject:mount.root,transactionalTransfer:true,otherStation:micro,resumeMountedControls:true,returnAimOnEarlyAbort:true,narrowFov:mount.narrowFov,
     benchReach:p=>finite(p)&&dist(p,view)<.25,
     get pitch(){const a=mount.getWorldAnchor();return Math.atan2(a.y-1.65,dist(view,a));}};
   let lease=null,runtime=null,entry=null,nav=null,activated=false,page=true,dead=false,handback=false,lastNear=false;
   function cleanUp(){runtime?.dispose();entry?.remove();nav?.remove();lease?.release();mount.dispose();}
   const owns=r=>r===station,peer=r=>peers.includes(r)||owns(r);
   const matches=i=>i?.id==='circulation'&&i.href==='/biology/circulation-lab.html';
   const connected=(a,b)=>peer(a)&&peer(b)&&a!==b&&(owns(a)||owns(b));
   function healthy(a=station,b=a){
     const door=lease?.door;
     return !dead&&!!door&&peer(a)&&peer(b)&&station.door===door&&mount.root.parent===hall&&mount.anchor.parent===mount.root&&
       live(scene,mount.root)&&live(scene,mount.anchor)&&live(scene,mount.model.root)&&
       door.rects.length===mount.placement.rects.length&&door.rects.every((r,i)=>r===mount.placement.rects[i])&&
       peers.every(p=>p.door===door&&cell.mounted(p));
   }
   function outer(){try{return scope()??{};}catch(_){return {};}}
   function available(s,allowDirectory=false){
     return healthy()&&page&&!doc.hidden&&doc.visibilityState!=='hidden'&&doc.hasFocus?.()!==false&&s.renderer===renderer&&s.scene===scene&&
       s.inRoom===true&&!s.hidden&&!s.traveling&&!s.moving&&!s.drag&&!s.screenDrag&&!s.inspection&&!s.destination&&
       (!s.busy||allowDirectory&&s.directory&&!s.lab);
   }
   function seated(s){return available(s)&&owns(s.room)&&s.atBench===true&&finite(s.position)&&dist(s.position,view)<.251;}
   function nearScope(){const s=outer(),ok=seated(s);return {...s,registered:ok,rects:station.door.rects,atBench:ok,inRoom:ok};}
   function block(){return !!runtime?.near||handback;}
   function setMark(){const n=!!runtime?.near;if(lastNear&&!n)handback=true;lastNear=n;
     if(n||handback)main.setAttribute('data-circulation-hall-view',n?'near':'returning');
     else main.removeAttribute('data-circulation-hall-view');if(nav)nav.hidden=n||handback;}
   function focus(){setMark();returnFocus();}
   function clearMark(){handback=false;lastNear=false;setMark();}
   function depart(){if(!runtime||!activated&&!runtime.near)return false;const was=runtime.near;runtime.park();activated=false;setMark();if(was)returnFocus();return was;}
   function park(){page=false;depart();}
   function resume(){page=true;activated=false;}
   function canRoute(fromFinder=false){const s=outer();return !block()&&available(s,fromFinder)&&peer(s.room);}
   function plan(a,b,at){return connected(a,b)&&healthy(a,b)&&finite(at)&&mount.placement.free(at)?mount.placement.planPath(at,b.view):null;}
   function nearPeer(a,p){
     if(!peer(a)||!healthy(a)||!finite(p)||!mount.placement.free(p)||dist(p,a.view)<(a===station?.25:.36))return null;
     return [station,...peers].filter(b=>connected(a,b)&&healthy(a,b)&&dist(p,b.view)<(b===station?.25:.32)).sort((x,y)=>dist(p,x.view)-dist(p,y.view))[0]??null;
   }
   function go(to){const s=outer();if(!canRoute()||!connected(s.room,to)||!plan(s.room,to,s.position))return false;
     returnFocus();return requestRoute(to)===true;}
   function activate(){const s=outer();if(!runtime||!seated(s))return false;if(activated)return true;activated=runtime.activate()===true;setMark();return activated;}
   function requestNear(){if(!activated||!seated(outer())||block()||!runtime.current())return false;const ok=runtime.setNear(true);setMark();return ok;}
   function target(t){return t?.itemId==='circulation'&&t.station===station&&t.base===micro&&t.hallId==='biology'&&healthy();}
   function navState(){if(!runtime||dead)return;const s=outer(),ok=canRoute(),show=ok&&!owns(s.room)&&s.atBench===true&&healthy(s.room,station)&&!!plan(s.room,station,s.position);
     if(!show&&doc.activeElement===entry)returnFocus();entry.hidden=!show;entry.disabled=!show;
     for(const n of nav.children){const r=peers[Number(n.dataset.peer)];n.disabled=!ok||!owns(s.room)||!s.atBench||!healthy(station,r);}
     setMark();}
   function renderOrdinary(display,origin,eye,t){
     if(!runtime||dead||runtime.near||display!==renderer||origin!==scene||eye!==walkerCamera||!seated(outer()))return null;
     if(!activate())return null;
     const before=renderer.info?.render?.frame;
     if(!handback&&!runtime.needsFrame&&runtime.current()){navState();return {owned:true,drawn:false,ready:true};}
     const ok=runtime.frame(eye,t),drawn=renderer.info?.render?.frame!==before;
     if(ok){clearMark();navState();return {owned:true,drawn,ready:true};}
     // No current local proof: never turn the generic frame into a science
     // receipt. The real ordinary scene may still render and remain navigable.
     navState();return {owned:drawn,drawn,ready:false};
   }
   function nearDraw(t){
     if(!runtime?.near)return false;
     if(!seated(outer())){depart();return false;}
     if(runtime.needsFrame){
       const ok=runtime.frame(walkerCamera,t);
       if(!ok){
         // No stale labelled near-view survives an unobservable/failed draw.
         // A real clear is presentation-only, not an accepted experiment.
         try{const gl=renderer.getContext?.();if(gl?.isContextLost?.()===false&&renderer.getRenderTarget?.()===null&&!renderer.getScissorTest?.())renderer.clear();}catch(_){}
       }
     }
     setMark();return true;
   }
   function key(e,k){
     if(!block())return false;if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return true;
     if(runtime.near&&k==='escape'){runtime.key(e);setMark();return true;}
     if(e.target!==root&&runtime.panel.contains(e.target)&&e.target?.matches('input,select,textarea,button,summary,a'))return true;
     if(runtime.near&&e.target===root&&runtime.key(e)){setMark();return true;}
     if(['w','a','s','d','e','home','arrowleft','arrowright','arrowup','arrowdown',' ','+','-'].includes(k))e.preventDefault?.();return true;
   }
   function pointer(e,k,type){if(!block())return false;if(runtime.near)runtime[k](e,type);e.preventDefault?.();return true;}
   const down=e=>pointer(e,'pointerDown'),move=e=>pointer(e,'pointerMove'),end=(e,k)=>pointer(e,'pointerEnd',k);
   function external(e){if(runtime?.near&&!root.contains(e.target))runtime.pointerDown(e);}
   function wheel(e){if(!block())return false;e.preventDefault?.();return true;}
   function hit(ray){if(!ray||!healthy())return false;
     const first=ray.intersectObject(hall,true).find(h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
       return o.isMesh&&live(scene,o)&&m?.visible!==false&&!m.transparent&&m.depthWrite!==false;})?.object;
     for(let p=first;p;p=p.parent)if(p===mount.root)return true;return false;
   }
   function dispose(){if(dead)return;depart();dead=true;handback=false;lastNear=false;main.removeAttribute('data-circulation-hall-view');cleanUp();}
   try{
     hall.add(mount.root);scene.updateMatrixWorld(true);
     lease=cell.extendHull(mount.placement.rect,station);if(!lease||!healthy()){cleanUp();return null;}
     runtime=nearApi.install({T,scene,renderer,canvas,root,controlsHost,mount,station,core,session,evidence,orbit,scope:nearScope,returnFocus:focus,now});
     if(!runtime){cleanUp();return null;}
     station.controls=F({element:runtime.panel,setVisible:v=>v?activate():depart(),update:()=>{}});
     station.session=F({getState:()=>runtime.snapshot.state});station.cancelBenchAction=()=>depart();
     entry=doc.createElement('button');entry.id='biology-circulation-entry';entry.type='button';entry.textContent='前往心脏台';entry.hidden=true;
     entry.addEventListener('click',()=>go(station));main.append(entry);
     nav=doc.createElement('nav');nav.className='circulation-hall-neighbors';
     const titles=['显微镜','十字花','叶光台','细胞台'];
     for(let i=0;i<peers.length;i++){const n=doc.createElement('button');n.type='button';n.dataset.peer=String(i);n.textContent=titles[i];n.addEventListener('click',()=>go(peers[i]));nav.append(n);}
     runtime.panel.append(nav);navState();
     return F({station,mount,runtime,owns,peer,connected,healthy,plan,nearPeer,canRoute,activate,requestNear,depart,park,resume,navState,blocks:block,active:()=>runtime.near,
       renderOrdinary,nearDraw,key,down,move,end,external,wheel,hit,matches,target,dispose,
       stamp:()=>[mount.root.id,mount.anchor.id,healthy(),...mount.anchor.getWorldPosition(new T.Vector3()).toArray(),station.door.rects.length]});
   }catch(_){cleanUp();return null;}
 }
 return F({install});
});
