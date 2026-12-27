/* Shared wet-hall left porcelain integration. Existing actual weak comparison,
 * original acetate/rate virtual donors, one renderer and one physical owner.
 * The walker supplies its actual scope/route/pose and the genuine source m/h.
 * No world chemistry procedure or physical measurement. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceLeftPorcelainHost=a;})(globalThis,function(){'use strict';
const F=Object.freeze,eq=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]),ok=x=>x===true,deny=code=>F({ok:false,code}),gates=new WeakMap();
const shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return !!o;};
const rects=d=>d?.rects?.flatMap(r=>[r.minX,r.maxX,r.minZ,r.maxZ]);
const point=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
function createGate(){const s={bound:false,killed:false};const gate=F({blocked:()=>s.killed});gates.set(gate,s);return gate;}
function create({T,scene,renderer,canvas,camera,document:d,wet,rear,door,mount:m,visit:h,gate,api,scope,authorizeChoice,closeDirectory,restoreWalker,placeDonor,placeRateView,pointVisible,clockOptions}={}){
 const latch=gates.get(gate),station=h?.station,prior=m?.holder;
 if(!latch||latch.bound||!T?.Raycaster||!scene?.isScene||!camera?.isPerspectiveCamera||renderer?.domElement!==canvas||!d||!wet||wet.name!=='chemistry pavilion'||!rear||rear.parent!==wet||rear.name!=='Wet Lab rear sink and storage'||!prior||prior.parent!==wet||station?.stationObject!==prior||station.door!==door||!door?.rects?.includes(door.rearBench)||
    ['read','prepare','present','healthy','revoke'].some(k=>typeof m[k]!=='function')||['handoverReceipt','prepareRecordFrame','presentRecordFrame','retireRecordFrame','ordinary','suspend','activate','journalRows'].some(k=>typeof h[k]!=='function')||
    !h.panel||!h.entry||!api?.support?.capture||!api?.support?.verify||!api?.owner?.create||!api?.flow?.create||!api?.flow?.rateChannel||!api?.flow?.acetateChannel||!api?.acetate?.adapter?.create||!api?.rate?.adapter?.create||!api?.salt?.adapter?.create||
    [scope,authorizeChoice,closeDirectory,restoreWalker,placeDonor,pointVisible].some(fn=>typeof fn!=='function'))return null;
 const requiredBooleans=['inRoom','atSeat','focused','hidden','traveling','moving','drag','screenDrag','inspection','otherOverlay','labOpen','destinationsOpen','directoryOpen','busy'];
 const minted=new WeakSet();let tx=null,staged=null,returnedProof=null,oldDraw=null,oldDelivery=null,oldAuthority=null,dead=false,owner=null,flow=null,ac=null,r=null,salt=null,foiled=false,poisonHandled=false;
 function actual(){try{const s=scope();if(!s||s.renderer!==renderer||s.camera!==camera||s.scene!==scene||s.canvas!==canvas||s.door!==station.door||!point(s.position)||!Number.isFinite(s.yaw)||!Number.isFinite(s.pitch)||requiredBooleans.some(k=>typeof s[k]!=='boolean'))return null;
   const mounted=prior.parent===wet&&scene.getObjectById(prior.id)===prior&&shown(prior),cancel=d.getElementById('weak-acid-model-cancel');
   return {...s,station,holder:prior,door:station.door,atSeat:s.atSeat&&Math.hypot(s.position.x-m.view.x,s.position.z-m.view.z)<.065,
    oldMounted:mounted,oldHealthy:m.healthy()===true,oldSolution:m.solution,oldData:m.data,oldRows:h.journalRows(),dirty:!cancel||cancel.disabled!==true,oldBlocked:!!(h.blocked||h.near||h.handback||h.historyOpen||m.awaiting)};
  }catch(_){return null;}}
 function ordinary(s){return !!s&&s.door===door&&s.room===station&&s.inRoom===true&&s.atSeat===true&&s.focused===true&&s.hidden===false&&s.traveling===false&&s.moving===false&&s.drag===false&&s.screenDrag===false&&s.inspection===false&&s.otherOverlay===false&&s.labOpen===false&&s.destinationsOpen===false&&s.directoryOpen===false&&s.busy===false&&s.dirty===false&&s.oldBlocked===false;}
 function physical(s=actual()){return s&&s.door===door?{scene,wet,rear,holder:prior,door:s.door}:null;}
 const camStamp=()=>F({position:F(camera.position.toArray()),quaternion:F(camera.quaternion.toArray()),up:F(camera.up.toArray()),fov:camera.fov,aspect:camera.aspect,near:camera.near,far:camera.far,zoom:camera.zoom,filmOffset:camera.filmOffset,view:camera.view?F({...camera.view}):null});
 function restoreCam(p){camera.position.fromArray(p.position);camera.quaternion.fromArray(p.quaternion);camera.up.fromArray(p.up);for(const k of ['fov','aspect','near','far','zoom','filmOffset'])camera[k]=p[k];camera.view=p.view?{...p.view}:null;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return JSON.stringify(camStamp())===JSON.stringify(p);}
 // Exact original holder graph, source mesh and material references, and
 // geometry versions (not raw GPU memory). This checks return, not every RAF.
 function holderStamp(){prior.updateWorldMatrix(true,true);const a=[];prior.traverse(o=>{a.push(o,o.parent,o.visible,o.children.length,...o.children,...o.matrixWorld.elements);if(!o.isMesh)return;
   const g=o.geometry,ks=Object.keys(g?.attributes??{}).sort();a.push(g,o.isInstancedMesh,o.count??null,o.instanceMatrix??null,o.instanceMatrix?.version??null,ks.length);for(const k of ks){const at=g.attributes[k];a.push(k,at,at.array??at.data?.array,at.count,at.version??at.data?.version??null);}
   a.push(g?.index??null,g?.index?.array??null,g?.index?.version??null);const materials=[].concat(o.material??[]);a.push(materials.length);for(const v of materials)a.push(v,v.visible,v.depthWrite,v.colorWrite,v.transparent,v.version,v.map??null,v.map?.version??null);
 });return a;}
 function poseStamp(s){return F({room:s.room,position:F({x:s.position.x,z:s.position.z}),yaw:s.yaw,pitch:s.pitch});}
 function samePose(s,p){return !!s&&s.room===p.room&&s.position.x===p.position.x&&s.position.z===p.position.z&&s.yaw===p.yaw&&s.pitch===p.pitch;}
 function sourceSame(s,p){return !!s&&s.door===door&&s.oldMounted&&s.oldHealthy&&s.oldSolution===p.solution&&s.oldData===p.data&&s.oldRows===p.rows&&JSON.stringify(s.oldRows)===p.rowsJSON&&!m.awaiting;}
 function fullDoor(s,p){return !!s&&s.door===door&&s.door.rects===p.rects&&eq(s.door.rects,p.rectItems)&&eq(rects(s.door),p.rectValues);}
 function suppressOld(){latch.killed=true;let done=true;try{h.suspend();}catch(_){done=false;}try{m.revoke();}catch(_){done=false;}try{h.retireRecordFrame();}catch(_){done=false;}h.panel.hidden=true;h.entry.hidden=true;h.entry.disabled=true;oldAuthority=null;return done;}
 function failClosed(){if(owner?.blocked()||flow?.snapshot().phase==='blocked'){if(!poisonHandled){poisonHandled=true;suppressOld();}else{latch.killed=true;h.panel.hidden=true;h.entry.hidden=true;h.entry.disabled=true;}}}
 function sourceReceipt(){try{const receipt=h.handoverReceipt();return receipt&&m.read(true)===receipt&&h.reading===receipt&&receipt.model===prior&&receipt.room===station&&receipt.camera===camera&&receipt.measurement===false?receipt:null;}catch(_){return null;}}
 function granted(receipt,s,capture){const a=oldAuthority;return !!a&&receipt===a.receipt&&receipt===sourceReceipt()&&s.renderer===renderer&&s.scene===scene&&s.camera===camera&&renderer.info?.render?.frame===a.seq&&(!capture||capture.holder===prior);}
 function eligible(c){const s=actual();return !dead&&!latch.killed&&!tx&&!owner?.blocked()&&minted.has(c)&&ordinary(s)&&s.oldMounted&&s.oldHealthy&&granted(c.receipt,s)&&s.oldSolution===c.solution&&s.oldData===c.data&&s.oldRows===c.rows;}
 function snapshot(c){if(!eligible(c))return null;const s=actual(),p=returnedProof;if(!s||!p||p.context!==c||!api.support.verify(p.physical,physical(s))||!eq(p.holderStamp,holderStamp())||!sourceSame(s,p))return null;
   const q=F({...p,camera:camStamp(),walker:poseStamp(s),panelHidden:h.panel.hidden,entryHidden:h.entry.hidden,entryDisabled:h.entry.disabled});staged=q;return q;}
 function retire(c){if(dead||tx||staged?.context!==c)return false;const p=staged;staged=null;tx={context:c,snapshot:p,retired:false,lease:null};
   const s=actual(),valid=ordinary(s)&&api.support.verify(p.physical,physical(s))&&sourceSame(s,p)&&eq(holderStamp(),p.holderStamp)&&samePose(s,p.walker);
   const retiredOld=suppressOld();tx.retired=valid&&retiredOld&&!m.read()&&!m.awaiting&&!h.blocked;return tx.retired;
 }
 function retired(c,lease){return !!tx&&tx.context===c&&tx.retired&&latch.killed&&lease?.isCurrent?.()===true&&!m.read()&&!m.awaiting&&!h.blocked;}
 function donorContext(c,lease){const s=actual();return retired(c,lease)&&ordinary(s)&&samePose(s,tx.snapshot.walker)&&fullDoor(s,tx.snapshot.physical)?s:null;}
 function acScope(c,lease){const s=donorContext(c,lease);if(!s)return null;return {atBench:s.atSeat,hidden:s.hidden,busy:s.busy,moving:s.moving,drag:s.drag,screenDrag:s.screenDrag,otherOverlay:s.otherOverlay,renderer,scene,camera,screenHit:(x,y,target)=>pointVisible(x,y,target)===true};}
 function sameStructure(p){const s=actual();return !!s&&sourceSame(s,p)&&api.support.verify(p.physical,physical(s))&&eq(holderStamp(),p.holderStamp);}
 function restore(p,lease){if(!tx||p!==tx.snapshot||tx.lease&&lease!==tx.lease)return false;
   // Geometry/door first; never move an unowned obstruction/support silently.
   if(!sameStructure(p)){suppressOld();return false;}
   try{if(restoreWalker(p.walker)!==true||!samePose(actual(),p.walker)||!restoreCam(p.camera)||!sameStructure(p)){suppressOld();return false;}
     h.suspend();m.revoke();if(m.read()!==null||!sameStructure(p)){suppressOld();return false;}
     latch.killed=false;const s=actual();if(!samePose(s,p.walker)||!sameStructure(p)){suppressOld();return false;}
     // Structural restore is not new observation. A later original RAF is
     // solely responsible for receipt/record authorization.
     if(s.room===station&&s.atSeat&&s.inRoom&&!s.hidden&&!s.busy){if(h.activate()!==true){suppressOld();return false;}}
     else h.panel.hidden=true;
     if(!sameStructure(p)||m.read()!==null){suppressOld();return false;}
     returnedProof=p;tx=null;oldAuthority=null;oldDelivery=null;oldDraw=null;return true;
   }catch(_){suppressOld();return false;}}
 function mounted(slot,x){if(!tx||tx.context!==x.context||!tx.retired||!x.lease?.isCurrent?.()||!x.geometry||!donorContext(x.context,x.lease))return false;
   tx.lease=x.lease;return placeDonor(slot,{geometry:x.geometry,envelope:x.envelope??null,fit:x.fit??null,camera,scene,renderer,station,door,position:tx.snapshot.walker.position})===true&&!!donorContext(x.context,x.lease);}
 // The actual common structural return has happened, but not yet the first
 // newly submitted old source. Keep the pre-retirement support/door snapshot
 // until old frame completion; no fresh snapshot of a drifted table.
 function verifyHandback(capture,_scope,context){const p=returnedProof;try{return !!p&&p.context===context&&capture?.holder===prior&&prior.parent===wet&&m.healthy()===true&&!m.awaiting&&m.solution===p.solution&&m.data===p.data&&h.journalRows()===p.rows&&JSON.stringify(h.journalRows())===p.rowsJSON&&api.support.verify(p.physical,{scene,wet,rear,holder:prior,door:station.door});}catch(_){return false;}}
 function blockOld(){oldDraw=oldDelivery=oldAuthority=null;suppressOld();poisonHandled=true;}
 const host={eligible,snapshot,retire,retired,restore};
 ac=api.acetate.adapter.create({T,scene,renderer,canvas,camera,document:d,table:rear,prior,bounds:door.rearBench,source:api.acetate.source,core:api.acetate.core,fitAPI:api.acetate.fit,controlAPI:api.acetate.control,scope:acScope,host:{...host,onMounted:x=>mounted('acetate',x)}});
 r=api.rate.adapter.create({T,scene,renderer,canvas,camera,document:d,wet,prior,rear,door,oldMount:m,oldHall:h,source:api.rate.source,core:api.rate.core,clockAPI:api.rate.clock,evidence:api.rate.evidence,visitAPI:api.rate.visit,scope:(c,l)=>!!donorContext(c,l),host:{...host,onMounted:x=>mounted('rate',x)},clockOptions,pointVisible:(x,y)=>pointVisible(x,y,canvas)===true});
 salt=api.salt.adapter.create({T,scene,renderer,canvas,camera,document:d,wet,rear,door,prior,oldMount:m,oldHall:h,source:api.salt.source,core:api.salt.core,scope:(c,l)=>!!donorContext(c,l),host:{...host,onMounted:x=>mounted('salt',x)},pointVisible:(x,y)=>pointVisible(x,y,canvas)===true});
 if(!ac||!r||!salt){ac?.dispose();r?.dispose();salt?.dispose();return null;}
 owner=api.owner.create({acetate:ac.adapter,rate:r.adapter,salt:salt.adapter});
 const acBase=api.flow.acetateChannel(ac),rBase=api.flow.rateChannel(r);
 const channels={salt:F({prepare:()=>salt.prepare(),present:t=>salt.present(t),read:()=>salt.read(),action:(...a)=>salt.action(...a)}),acetate:F({...acBase,action:(receipt,action)=>{if(action?.kind==='near')return ac.beginNear(receipt)?F({ok:true}):deny('near');if(action?.kind==='whole')return ac.endNear()?F({ok:true}):deny('whole');return acBase.action(receipt,action);}}),
 rate:F({...rBase,action:(kind,value)=>{if(kind!=='view')return rBase.action(kind,value);if(typeof placeRateView!=='function'||!['compare','alpha','beta'].includes(value))return deny('view-unavailable');
   const result=rBase.action(kind,value);if(!result?.ok)return result;
   if(placeRateView(value,{camera,scene,renderer,geometry:r.geometry,fit:r.fitProof,station,door})!==true){foiled=true;return deny('view-unavailable');}return result;}})};
 flow=api.flow.create({owner,channels,scope:actual,authorizeChoice:(slot,choice,s)=>!latch.killed&&authorizeChoice(slot,choice,s)===true,
  authorizeOld:granted,makeContext:(slot,s,receipt,capture)=>{if(!granted(receipt,s,capture)||!Array.isArray(s.oldRows))return null;const c=F({slot,receipt,solution:s.oldSolution,data:s.oldData,rows:s.oldRows});const actualProof=api.support.capture(physical(s));if(!actualProof)return null;returnedProof=F({context:c,physical:actualProof,holderStamp:F(holderStamp()),solution:c.solution,data:c.data,rows:c.rows,rowsJSON:JSON.stringify(c.rows)});minted.add(c);return c;},closeDirectory,verifyHandback,blockOld});
 if(!flow||typeof flow.guardOld!=='function'){ac.dispose();r.dispose();salt.dispose();return null;}latch.bound=true;
 // Wrap original ordinary source callbacks, preserving their exact order.
 // The caller performs the one original display.render between prepare and
 // present, then calls finishOld only at the completed walker frame boundary.
 function beforeOld(){if(!flow.guardOld()){failClosed();return false;}return true;}
 function prepareOld(eye,display,world){if(dead||!beforeOld())return null;oldAuthority=oldDelivery=null;if(oldDraw){oldDraw=null;flow.interrupt('unfinished-old-draw');failClosed();}
   const t=F({});let md=null,rd=null;try{md=m.prepare(eye,display,world);rd=h.prepareRecordFrame(md);}catch(error){m.revoke();h.retireRecordFrame();flow.interrupt('old-prepare-error');failClosed();throw error;}
   oldDraw={token:t,md,rd,eye,display,world,seq:display?.info?.render?.frame};return t;}
 function presentOld(token,display,world){if(dead||!beforeOld()){oldDraw=oldDelivery=oldAuthority=null;m.revoke();h.retireRecordFrame();return false;}const t=oldDraw;oldDraw=null;oldAuthority=oldDelivery=null;
   if(dead||!t||token!==t.token||display!==t.display||world!==t.world){m.revoke();h.retireRecordFrame();flow.interrupt('old-frame-mismatch');failClosed();return false;}
   try{const mp=!!t.md&&m.present(t.md,display,world)===true,rp=h.presentRecordFrame(t.rd)===true;h.ordinary();const seq=display?.info?.render?.frame;
     const phase=flow.snapshot().phase;
     if((phase==='pending'||phase==='handback')&&mp&&rp&&t.eye===camera&&display===renderer&&world===scene&&seq===t.seq+1){const receipt=sourceReceipt();if(receipt&&receipt.seq===seq)oldDelivery={receipt,seq};}
     return mp&&rp;
   }catch(error){m.revoke();h.retireRecordFrame();flow.interrupt('old-present-error');failClosed();throw error;}}
 function finishOld(){if(dead)return deny('disposed');if(!beforeOld()){oldDelivery=oldAuthority=null;return deny('handback-physical-invalid');}const phase=flow.snapshot().phase;const proof=oldDelivery;oldDelivery=null;if(phase!=='pending'&&phase!=='handback'){return deny('not-waiting');}
   oldAuthority=proof;try{const result=flow.oldOrdinary(proof?.receipt??null);failClosed();if(flow.snapshot().phase==='idle')returnedProof=null;return result;}finally{oldAuthority=null;staged=null;}}
 function request(slot,choice){if(dead)return deny('disposed');if(flow.snapshot().phase==='blocked'){failClosed();return deny('blocked');}if(flow.snapshot().phase==='idle')returnedProof=null;const result=flow.request(slot,choice);failClosed();return result;}
 function interrupt(reason){if(dead)return deny('disposed');oldDraw=oldDelivery=oldAuthority=null;m.revoke();h.retireRecordFrame();try{const result=flow.interrupt(reason);failClosed();if(flow.snapshot().phase==='idle')returnedProof=null;return result;}catch(_){failClosed();return deny('interrupt-error');}}
 function beforeDraw(){if(dead)return null;const token=flow.beforeDraw();failClosed();return token;}
 function afterDraw(token){if(dead)return false;const result=flow.afterDraw(token);failClosed();return result;}
 function read(){if(dead)return null;const result=flow.read();failClosed();return result;}
 function action(slot,...args){if(dead||flow.snapshot().slot!==slot)return deny('wrong-slot');foiled=false;const result=flow.action(...args);if(foiled)interrupt('actual-view-refused');failClosed();return result;}
 function rateInterval(from,to,mode){if(dead||flow.snapshot().slot!=='rate')return deny('wrong-slot');const sample=flow.read();failClosed();if(!sample||sample.recordReady!==true||sample.view!=='compare'||flow.snapshot().phase!=='active')return deny('unsubmitted');return r.interval(from,to,mode);}
 function departed(){if(dead)return deny('disposed');const result=flow.departed();failClosed();if(flow.snapshot().phase==='idle')returnedProof=null;return result;}
 function dispose(){if(dead)return false;const phase=flow.snapshot().phase;if(!['idle','handback'].includes(phase))interrupt('dispose');if(owner.active()!==null||owner.blocked()||tx){suppressOld();return false;}
   if(!r.dispose()||!ac.dispose()||!salt.dispose())return false;dead=true;return true;}
 return F({request,interrupt,departed,prepareOld,presentOld,finishOld,beforeDraw,afterDraw,read,action,rateInterval,dispose,snapshot:()=>flow.snapshot(),blocksOld:()=>latch.killed});
}
return F({createGate,create});});
