/* Shared left porcelain host transaction. Owns intent/frame/handback phases,
 * not the camera, scene, original model, route, DOM, source receipt or lease.
 * Inject actual live walker scope and original weak-acid receipt authority. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePorcelainHostFlow=api;})(globalThis,function(){'use strict';
const F=Object.freeze,eq=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const no=code=>F({ok:false,code});
const num=x=>Number.isFinite(x),rectValues=a=>Array.isArray(a)?a.flatMap(r=>[r?.minX,r?.maxX,r?.minZ,r?.maxZ]):null;
function surface(s){if(!s||s.renderer?.domElement!==s.canvas||!s.camera?.isPerspectiveCamera||!s.scene?.isScene)return null;
 const gl=s.renderer.getContext?.(),seq=s.renderer.info?.render?.frame,p=s.canvas.getBoundingClientRect?.();
 if(!gl||gl.canvas!==s.canvas||gl.isContextLost?.()!==false||s.renderer.getRenderTarget?.()!=null||s.renderer.getScissorTest?.()===true||!Number.isSafeInteger(seq)||!p||s.canvas.hidden||s.canvas.isConnected===false)return null;
 const layout=[p.left,p.top,p.width,p.height,s.canvas.width,s.canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight];if(!layout.every(num)||Math.min(p.width,p.height)<32||Math.min(...layout.slice(4))<=0)return null;
 return {gl,seq,layout};
}
function guarded(s,mode){return !!s&&s.room===s.station&&s.inRoom===true&&s.atSeat===true&&s.focused===true&&s.hidden===false&&s.moving===false&&s.traveling===false&&s.drag===false&&s.screenDrag===false&&s.inspection===false&&s.otherOverlay===false&&s.dirty===false&&s.oldBlocked===false&&s.labOpen===false&&s.destinationsOpen===false&&s.directoryOpen===(mode==='menu')&&s.busy===(mode==='menu');}
function oldCapture(s,f){const rects=s.door?.rects,values=Array.isArray(rects)&&rectValues(rects),p=s.position;
 if(!s.station||!s.holder||!s.door||!Array.isArray(rects)||!values?.every(num)||!p||![p.x,p.z].every(num)||!s.oldSolution||!s.oldData||!Array.isArray(s.oldRows)||s.oldMounted!==true||s.oldHealthy!==true)return null;
 return F({station:s.station,holder:s.holder,door:s.door,rects,rectValues:F(values),position:F([p.x,p.z]),solution:s.oldSolution,data:s.oldData,rows:s.oldRows,renderer:s.renderer,scene:s.scene,camera:s.camera,canvas:s.canvas,gl:f.gl,layout:F(f.layout.slice()),seq:f.seq});
}
function oldSame(s,c){return !!s&&s.station===c.station&&s.room===c.station&&s.holder===c.holder&&s.door===c.door&&s.door.rects===c.rects&&eq(rectValues(s.door.rects),c.rectValues)&&s.position?.x===c.position[0]&&s.position?.z===c.position[1]&&s.oldSolution===c.solution&&s.oldData===c.data&&s.oldRows===c.rows&&s.renderer===c.renderer&&s.scene===c.scene&&s.camera===c.camera&&s.canvas===c.canvas;}
function capturedSurface(s,c,f,relayout=false){return !!f&&oldSame(s,c)&&(relayout||f.gl===c.gl&&eq(f.layout,c.layout));}
function oldReceipt(r,s,c,f,floor,authority){if(!r||s.oldMounted!==true||s.oldHealthy!==true||!guarded(s,'ordinary')||!f||f.seq<=floor||r.seq!==f.seq||r.room!==c.station||r.model!==c.holder||r.camera!==c.camera||r.gl!==f.gl||r.solution!==c.solution||r.data!==c.data||r.wholeFrustum!==true||r.measurement!==false||!eq([...(r.layout??[]),...(r.extent??[])],f.layout))return false;
 // The production callback must return the original exact mount.read(true)
 // plus weak visit's actual visibleWhole authority, never a cloned receipt.
 return authority(r,s,c)===true;
}
function create({owner,channels,scope,authorizeChoice,authorizeOld,makeContext,closeDirectory,verifyHandback,blockOld}={}){
 if(!owner||['open','current','close','invalidate','active','blocked'].some(k=>typeof owner[k]!=='function')||!channels||typeof scope!=='function'||typeof authorizeChoice!=='function'||typeof authorizeOld!=='function'||typeof makeContext!=='function'||typeof closeDirectory!=='function'||typeof verifyHandback!=='function'||typeof blockOld!=='function')return null;
 const entries=new Map(Object.entries(channels));if(!entries.size||[...entries.values()].some(a=>!a||typeof a.prepare!=='function'||typeof a.present!=='function'||typeof a.action!=='function'||typeof a.read!=='function'))return null;
 let phase='idle',epoch=0,intent=null,current=null,returning=null,draw=null,lastFrame=null,inCall=false,cancelOpening=null,problem=null;
 const live=()=>{try{return scope();}catch(_){return null;}};
 const surf=s=>{try{return surface(s);}catch(_){return null;}};
 function snapshot(){return F({phase,epoch,slot:current?.slot??intent?.slot??null,reason:problem,waitingForOld:phase==='handback',active:phase==='active',submitted:phase==='active'&&!!lastFrame});}
 function report(code){problem=code;return no(code);}
 function poison(code,proof=returning){phase='blocked';intent=current=returning=draw=lastFrame=cancelOpening=null;try{blockOld(code,proof?.capture??null,proof?.context??null);}catch(_){}return report(code);}
 // The old source must remain blocked if its actual pre-retirement physical
 // support changes after successful structural restore but before its first
 // newly submitted original frame. Never take a fresh support snapshot here.
 // Root wrapper supplies original proof and sticky old source latch.
 function guardOld(){if(phase==='blocked')return false;if(phase!=='handback')return !['opening','active','closing'].includes(phase);
  const t=returning;if(!t){poison('missing-handback-proof');return false;}let verified=false;
  try{verified=verifyHandback(t.capture,live(),t.context)===true;}catch(_){}
  if(!verified){poison('handback-physical-invalid',t);return false;}return true;
 }
 function resetPending(code){intent=null;draw=lastFrame=cancelOpening=null;phase='idle';return report(code);}
 function beginHandback(c,reason,context=null){const f=surf(live());returning={capture:c,context,floor:f?.seq??c.seq};current=intent=draw=lastFrame=cancelOpening=null;phase='handback';problem=reason;return guardOld()?F({ok:true,waitingForOld:true}):no('handback-physical-invalid');}
 function handback(reason){const tx=current;if(!tx)return report('no-owner');draw=lastFrame=null;phase='closing';let ok=false;
  try{ok=owner.close(tx.ticket,reason)===true;}catch(_){ok=false;}
  if(!ok||owner.blocked()||owner.active()!==null)return poison('owner-restore-failed');return beginHandback(tx.capture,reason,tx.context);
 }
 function refusedHandback(c,reason,context=null){const b=beginHandback(c,reason,context);return b.ok?F({ok:false,code:reason,waitingForOld:true}):b;}
 function activeValid(s,f){return phase==='active'&&!!current&&guarded(s,'ordinary')&&s.oldMounted===false&&capturedSurface(s,current.capture,f)&&owner.active()===current.slot&&owner.current(current.ticket)===true;}
 function request(slot,choice){if(owner.blocked()&&phase!=='blocked')return poison('owner-blocked');if(inCall||phase!=='idle'||owner.active()!==null||!entries.has(slot))return report('not-idle');
  inCall=true;try{const s=live(),f=surf(s);if(!guarded(s,'menu')||!f||authorizeChoice(slot,choice,s)!==true)return report('choice');const c=oldCapture(s,f);if(!c)return report('old-unavailable');const t={slot,capture:c,choice,epoch:++epoch};intent=t;phase='directory';problem=null;
   // This closes the ordinary menu only. It MUST NOT mount or render a donor.
   if(closeDirectory(slot,choice,s)!==true||intent!==t){if(intent===t)resetPending('menu-close-failed');return report('menu-close-failed');}
   const next=live();if(!next||next.directoryOpen!==false||next.busy!==false){return resetPending('menu-still-open');}phase='pending';return F({ok:true,epoch:t.epoch});
  }catch(_){if(phase==='directory'||phase==='pending')return resetPending('choice-exception');return report('choice-exception');}finally{inCall=false;}}
 function oldOrdinary(receipt){if(inCall)return no('busy');if(phase!=='pending'&&phase!=='handback')return no('not-waiting');inCall=true;try{const s=live(),f=surf(s);
  if(phase==='handback'){if(!guardOld())return no('handback-physical-invalid');const t=returning;if(!t)return poison('missing-handback');if(!capturedSurface(s,t.capture,f,true)||!oldReceipt(receipt,s,t.capture,f,t.floor,authorizeOld))return no('waiting-old-frame');
   // The actual old authority callback is external; verify the same retained
   // table/door proof again before publishing idle, not only before the draw.
   if(!guardOld())return no('handback-physical-invalid');const end=live(),ef=surf(end);if(!guarded(end,'ordinary')||end.oldMounted!==true||end.oldHealthy!==true||!capturedSurface(end,t.capture,ef,true)||ef.seq!==f.seq||ef.gl!==f.gl||!eq(ef.layout,f.layout))return no('waiting-old-frame');
   returning=null;phase='idle';problem=null;return F({ok:true,restored:true});}
  const t=intent;if(!t||!guarded(s,'ordinary')||!capturedSurface(s,t.capture,f))return resetPending('intent-changed');
  // This entry point is only for the first completed ordinary render attempt
  // after closing the directory, not a polling API. A dropped/unsubmitted
  // render (unchanged frame count), or a skipped frame, consumes the intent.
  // No later draw is allowed to open the model from a stale click.
  if(f.seq!==t.capture.seq+1)return resetPending('first-old-frame-not-submitted');
  if(!oldReceipt(receipt,s,t.capture,f,t.capture.seq,authorizeOld))return resetPending('fresh-old-frame-required');
  phase='opening';const context=makeContext(t.slot,s,receipt,t.capture);if(context==null){return resetPending('context');}
  let ticket=null;try{ticket=owner.open(t.slot,context);}catch(_){}intent=null;
  if(owner.blocked())return poison('owner-open-rollback-failed');
  if(!ticket){if(owner.active()!==null)return poison('owner-inconsistent');return refusedHandback(t.capture,'activation-refused',context);}
  current={slot:t.slot,capture:t.capture,context,ticket,epoch:t.epoch};phase='active';
  if(cancelOpening){const why=cancelOpening;cancelOpening=null;return handback(why);}
  const n=live(),nf=surf(n);if(!activeValid(n,nf)){const r=handback('activation-context-changed');return r.ok?F({ok:false,code:'activation-context-changed',waitingForOld:true}):r;}problem=null;return F({ok:true,opened:true,slot:t.slot,epoch:t.epoch});
 }catch(_){if(current&&phase==='active'){const r=handback('activation-exception');return r.ok?F({ok:false,code:'activation-exception',waitingForOld:true}):r;}if(owner.blocked()||owner.active()!==null)return poison('owner-exception');const c=intent?.capture;intent=null;cancelOpening=null;return c?refusedHandback(c,'activation-exception'):report('activation-exception');}finally{inCall=false;}}
 function interrupt(reason='interrupt'){if(phase==='blocked')return no('blocked');if(phase==='opening'){cancelOpening=reason;return F({ok:true,deferred:true});}if(phase==='directory'||phase==='pending')return resetPending(reason);if(phase==='active')return handback(reason);
  if(phase==='handback'){if(!guardOld())return no('handback-physical-invalid');const f=surf(live());if(f)returning.floor=Math.max(returning.floor,f.seq);return F({ok:true,waitingForOld:true});}return F({ok:true});}
 // Explicit departure after structurally restored old slot. This never
 // grants a new model; a later same-seat request still needs a new old frame.
 function departed(){if(phase!=='handback')return no('not-handback');if(!guardOld())return no('handback-physical-invalid');const s=live();if(owner.active()!==null||owner.blocked()||!s||s.oldMounted!==true||s.station!==returning.capture.station||s.holder!==returning.capture.holder||s.oldHealthy!==true||s.oldSolution!==returning.capture.solution||s.oldData!==returning.capture.data||s.oldRows!==returning.capture.rows||s.room===s.station)return no('not-departed');returning=null;phase='idle';problem=null;return F({ok:true});}
 function beforeDraw(){if(inCall||phase!=='active')return null;const s=live(),f=surf(s);if(!activeValid(s,f)||draw){handback(draw?'unfinished-draw':'active-context-changed');return null;}lastFrame=null;
  const tx=current;let token=null;try{token=entries.get(tx.slot).prepare(s)??null;}catch(_){handback('prepare-exception');return null;}if(phase!=='active'||current!==tx)return null;
  // A valid local view can intentionally produce no record ticket (near,
  // hidden sources). It may be drawn, but it grants no ordinary receipt.
  draw={token,camera:s.camera,gl:f.gl,seq:f.seq,layout:f.layout.slice(),tx};return token;
 }
 function afterDraw(token){if(inCall||phase!=='active')return false;const d=draw,s=live(),f=surf(s);draw=null;
  if(!activeValid(s,f)){handback('active-context-changed');return false;}if(!d){handback('unexpected-frame-ticket');return false;}
  if(token!==d.token||d.tx!==current||s.camera!==d.camera||f.gl!==d.gl||f.seq!==d.seq+1||!eq(f.layout,d.layout)||!(s.renderer.info?.render?.triangles>0)){handback('frame-mismatch');return false;}
  if(d.token===null)return false;try{if(entries.get(current.slot).present(token,s)!==true)return false;lastFrame={seq:f.seq,tx:current,layout:f.layout.slice(),gl:f.gl};return true;}catch(_){handback('present-exception');return false;}
 }
 function read(){if(phase!=='active'||inCall||draw)return null;const s=live(),f=surf(s);if(!activeValid(s,f)){handback('read-context-changed');return null;}const z=lastFrame;if(!z||z.tx!==current||z.seq!==f.seq||z.gl!==f.gl||!eq(z.layout,f.layout))return null;
  try{return entries.get(current.slot).read();}catch(_){handback('read-exception');return null;}}
 function action(...args){if(phase!=='active'||inCall||draw)return no('inactive');const s=live(),f=surf(s);if(!activeValid(s,f)){handback('action-context-changed');return no('inactive');}
  // The actual local controller owns the semantic record/receipt gate;
  // this wrapper never reconstructs that receipt or declares measurement.
  try{const value=entries.get(current.slot).action(...args);lastFrame=null;return value;}catch(_){handback('action-exception');return no('action-exception');}}
 return F({request,oldOrdinary,guardOld,interrupt,departed,beforeDraw,afterDraw,read,action,snapshot});
}
function rateChannel(rate){return F({prepare:s=>rate.prepare(s.camera,s.renderer,s.scene),present:(t,s)=>rate.present(t,s.renderer,s.scene),read:()=>rate.getState(),action:(...a)=>rate.dispatch(...a)});}
function acetateChannel(ac){return F({prepare:s=>ac.prepare(s.renderer,s.scene,s.camera),present:(t,s)=>ac.present(t,s.renderer,s.scene,s.camera),read:()=>ac.read(),action:(...a)=>ac.action(...a)});}
return F({create,rateChannel,acetateChannel});});
