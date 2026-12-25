(function(g){'use strict';
 // Unapplied proposal: only the existing ordinary Perspective camera owns
 // this reversible optical view; the actual stage/solver and old capture flow
 // remain authoritative. No duplicate model, renderer, canvas or hitbox.
 function install({T,room,ctl,shot,structureEntry,root,canvas,scope,surface,receipt,objectiveReceipt,drawCommitted,planAt,pointVisible,revoke,focus}){
  const doc=root.ownerDocument,model=room.stage.root,anchor=room.anchor,V=(...v)=>new T.Vector3(...v),wheels=['x','y'].map(a=>model.getObjectByName('traverse-'+a));
  const reticle=doc.getElementById('micro-reticle-toggle');if(!wheels.every(Boolean)||!structureEntry||!reticle||!scope||!surface||!receipt||!objectiveReceipt||!drawCommitted||!planAt||!pointVisible||!revoke||!focus)return null;
  const row=doc.createElement('div');row.className='micro-bench-detail-row';row.setAttribute('data-micro-traverse-detail','true');
  const entry=doc.createElement('button');entry.id='micro-traverse-near';entry.type='button';entry.textContent='移片近观';entry.setAttribute('aria-pressed','false');entry.title='在原侧位看见两个移片轮后近观；再次点击返回';
  row.append(reticle,structureEntry,entry);ctl.element.append(row);entry.disabled=true;
  let phase='idle',owner=null,token=null,fit=null,attempt=0,pageActive=true,pose=null,restored=false,layoutReturn=false,lastReason='',retiring=false,diagnostic=null,departed=null;
  const active=()=>phase==='entering'||phase==='near-ready';
  const owns=r=>r===room&&(phase!=='idle'||!pageActive),blocksCanvas=r=>!!departed||owns(r);
  const sameRoom=s=>s?.room===room&&s.camera===owner?.camera&&s.renderer===owner?.renderer&&s.scene===owner?.scene;
  const finite=(...a)=>a.every(Number.isFinite),layoutBox=()=>{const b=root.getBoundingClientRect();return finite(b.left,b.top,b.right,b.bottom,b.width,b.height)&&b.width>0&&b.height>0?b:null;},viewbox=()=>{const b=layoutBox();return b&&b.width>=300&&b.height>=360?b:null;};
  const visible=o=>{if(!o||o.isConnected===false)return false;for(let p=o;p&&p!==doc;p=p.parentElement){const t=g.getComputedStyle?.(p);if(p.hidden||!t||t.display==='none'||['hidden','collapse'].includes(t.visibility)||Number(t.opacity)<=0)return false;}return true;};
  const sameVec=(a,b)=>a&&b&&finite(a.x,a.z,b.x,b.z)&&Math.hypot(a.x-b.x,a.z-b.z)<1e-8;
  const scopeGood=s=>!!(pageActive&&s&&s.room===room&&s.inRoom&&s.atBench&&!s.busy&&!s.hidden&&s.focused&&!s.traveling&&!s.other&&!s.drag&&!s.moving&&s.camera?.isPerspectiveCamera&&s.renderer&&s.scene&&visible(root)&&visible(canvas)&&visible(ctl.element)&&model.parent===anchor&&s.scene.getObjectById(model.id)===model&&model.visible&&anchor.visible);
  const sameModel=()=>!!(owner&&model.parent===anchor&&model.matrixWorld.equals(owner.modelMatrix)&&anchor.matrixWorld.equals(owner.anchorMatrix));
  const cleanScope=s=>scopeGood(s)&&!s.screenDrag;
  function samePose(s){return !!(owner&&sameRoom(s)&&sameVec(s.position,owner.position)&&s.yaw===owner.yaw&&s.pitch===owner.pitch&&sameModel());}
  function ui(){
   const s=scope(),open=phase!=='idle';const label=open?'回操作位':'移片近观';if(entry.textContent!==label)entry.textContent=label;entry.setAttribute('aria-pressed',String(open));
   entry.disabled=open?phase==='returning':!cleanScope(s)||!viewbox()||!receipt();
   // Existing structural inspector already has its own scope guard. Revoke
   // the visible affordance synchronously too, before its next actual redraw.
   if(active()||phase==='returning'&&!restored)structureEntry.disabled=true;
   root.classList.toggle('micro-traverse-near',open);
  }
  function rectangles(){
   const items=[ctl.element,shot,ctl.element.querySelector('.micro-bench-illumination'),doc.getElementById('micro-ocular-journal-menu'),doc.getElementById('micro-ocular-journal'),doc.getElementById('micro-reticle-controls'),doc.querySelector('.movement'),doc.querySelector('.statusWidget'),doc.querySelector('.keys'),doc.getElementById('enter-hall'),doc.getElementById('stop-travel')];
   const top=doc.querySelector('.topbar');if(top)items.push(...top.children);
   return items.filter(visible).map(o=>o.getBoundingClientRect()).filter(b=>finite(b.left,b.top,b.right,b.bottom,b.width,b.height)&&b.width>0&&b.height>0);
  }
  const layout=b=>[b.left,b.top,b.width,b.height,...rectangles().flatMap(z=>[z.left,z.top,z.right,z.bottom])].join('/');
  const safe=(e,b,covers)=>finite(e.clientX,e.clientY)&&e.clientX>=b.left&&e.clientX<b.right&&e.clientY>=b.top&&e.clientY<b.bottom&&!covers.some(z=>e.clientX>=z.left&&e.clientX<z.right&&e.clientY>=z.top&&e.clientY<z.bottom)&&pointVisible(e);
  function pixel(world,b,c){const z=world.clone().project(c);return {clientX:b.left+(z.x+1)*b.width*.5,clientY:b.top+(1-z.y)*b.height*.5,depth:z.z,timeStamp:0};}
  function projectNode(node,b,c){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,valid=0;
   node.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position||!o.layers.test(c.layers))return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){const p=pixel(V().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld),b,c);if(!finite(p.clientX,p.clientY,p.depth)||p.depth<-1||p.depth>1)continue;x0=Math.min(x0,p.clientX);x1=Math.max(x1,p.clientX);y0=Math.min(y0,p.clientY);y1=Math.max(y1,p.clientY);valid++;}});
   return valid?{x0,y0,x1,y1,w:x1-x0,h:y1-y0}:null;
  }
  function rayAt(e,b,c){const r=new T.Raycaster();r.setFromCamera({x:(e.clientX-b.left)*2/b.width-1,y:1-(e.clientY-b.top)*2/b.height},c);return r;}
  function probeArc(p,axis,b,c,covers,initial=planAt(p)){if(initial?.axis!==axis||!initial.mesh)return false;
   const node=wheels[axis==='x'?0:1],ray=rayAt(p,b,c),hit=ray.intersectObject(initial.mesh,false)[0];if(!hit)return false;
   const contact=node.parent.worldToLocal(hit.point.clone()).sub(node.position),rho=Math.hypot(contact.x,contact.z),a=Math.atan2(contact.x,contact.z);
   for(const sign of [1,-1]){const v=a+sign*.65,to=pixel(node.parent.localToWorld(V(node.position.x+rho*Math.sin(v),node.position.y+contact.y,node.position.z+rho*Math.cos(v))),b,c),dx=to.clientX-p.clientX,dy=to.clientY-p.clientY,len=Math.hypot(dx,dy);
    if(len<4||!safe(to,b,covers))continue;
    const edge={clientX:p.clientX+dx*3/len,clientY:p.clientY+dy*3/len,timeStamp:0};if(!safe(edge,b,covers))continue;
    const plan=planAt(p);if(plan?.axis!==axis)continue;const v1=plan.sample(rayAt(edge,b,c).ray,edge.clientX,edge.clientY),v2=plan.sample(rayAt(to,b,c).ray,to.clientX,to.clientY);
    if(finite(v1,v2)&&Math.abs(v2-v1)>=10)return {to,deltaUm:v2-v1};
   }
   return false;
  }
  function fitVisible(large,b,c){
   const covers=rectangles(),result=[];diagnostic={large,rects:covers.map(x=>[x.left,x.top,x.right,x.bottom]),axes:[]};
   for(const [i,axis] of ['x','y'].entries()){
    const r=projectNode(wheels[i],b,c),trace={axis,bounds:r,safe:0,actualPlan:0,arc:0};diagnostic.axes.push(trace);if(!r||large&&(Math.min(r.w,r.h)<32||r.x0<b.left||r.y0<b.top||r.x1>b.right||r.y1>b.bottom)){trace.failed="projection";return null;}
    const found=[];let done=false;
    // Sample exact actual near-rim plans, not a synthetic area. Two real
    // useful arc starts separated in CSS pixels, not a 44px target claim.
    for(let y=0;y<7&&!done;y++)for(let x=0;x<7&&!done;x++){
     const e={clientX:r.x0+(x+.5)*r.w/7,clientY:r.y0+(y+.5)*r.h/7,timeStamp:0};if(!safe(e,b,covers))continue;trace.safe++;
     const initial=planAt(e);if(initial?.axis!==axis)continue;trace.actualPlan++;const arc=large?probeArc(e,axis,b,c,covers,initial):null;if(large&&!arc)continue;trace.arc++;
     const witness={...e,...(arc?{to:arc.to,deltaUm:arc.deltaUm}:{})};
     if(!large||found.some(v=>Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)>=6)){found.push(witness);done=true;}else found.push(witness);
    }
    if(!done){trace.failed="rim-arc";return null;}result.push({axis,visual:[r.w,r.h],sampleStarts:found.length,witness:large?found.at(-1):null});
   }
   return result;
  }
  function ownerCameraCurrent(){const s=scope();return !!(owner&&sameRoom(s)&&sameVec(s.position,owner.position)&&s.yaw===owner.yaw&&s.pitch===owner.pitch);}
  function restoreCamera(resizing=false){
   if(!owner)return false;
   // Only the exact same owner and original walker position may receive its
   // saved camera; a new renderer/room/camera is not ours to overwrite.
   const host=scope();if(!sameRoom(host))return false;
   const c=owner.camera,viewportAspect=c.aspect;
   if(ownerCameraCurrent()){c.copy(owner.saved);if(resizing){c.clearViewOffset();c.aspect=viewportAspect;c.updateProjectionMatrix();}}
   else{
    // An external walk changed the ordinary pose without an ownership handoff.
    // It is still the same room/camera; release ONLY our optical offset. Never
    // put the old camera position/yaw over the new legitimate walker pose.
    c.clearViewOffset();c.fov=owner.saved.fov;c.filmOffset=owner.saved.filmOffset;c.zoom=owner.saved.zoom;c.aspect=viewportAspect;c.updateProjectionMatrix();layoutReturn=true;
   }
   c.updateMatrixWorld(true);return true;
  }
  function clearAuthority(reason){token=null;fit=null;if(!retiring){retiring=true;try{revoke(reason);}finally{retiring=false;}}}
  function begin(){
   const s=scope(),b=viewbox(),r=receipt();if(phase!=='idle'||!cleanScope(s)||!b||!r||s.camera.view?.enabled)return false;
   model.updateWorldMatrix(true,true);anchor.updateWorldMatrix(true,true);
   // Old normal source-frame authority permits asking for an optical close
   // view, not taking an interaction. The old tiny wheel is allowed to be
   // hard to hit. Actual *new* two-axis first-hit/arc fit is mandatory later.
   const submitted=r.proof?.submitted,belongs=(o,n)=>{for(let v=o;v;v=v.parent)if(v===n)return true;return false;};
   if(!submitted||!wheels.every(n=>[...submitted].some(o=>belongs(o,n)))){lastReason='original source wheel pair not submitted';return false;}
   owner={camera:s.camera,renderer:s.renderer,scene:s.scene,saved:s.camera.clone(),position:{...s.position},yaw:s.yaw,pitch:s.pitch,modelMatrix:model.matrixWorld.clone(),anchorMatrix:anchor.matrixWorld.clone(),initialLayout:[b.width,b.height].join('/')};
   attempt=0;restored=false;layoutReturn=false;pose=null;phase='entering';lastReason='entry';clearAuthority('entry');focus();ui();return true;
  }
  function park(reason='return',opts={}){
   if(reason==='pagehide')pageActive=false;
   if(phase==='idle'){if(!pageActive)ui();return false;}
   if(phase==='returning'&&!opts.resize){if(!pageActive||['contextlost','ordinary-render-failure','held-frame-failure','blur','hidden','unavailable'].includes(reason))clearAuthority(reason);ui();return true;}
   lastReason=reason;phase='returning';clearAuthority(reason);layoutReturn=layoutReturn||!!opts.resize;
   restored=restoreCamera(layoutReturn);pose=null;ui();return true;
  }
  function depart(){if(departed)return;
   if(!owner)return;
   const prior=owner;clearAuthority('departure');restoreCamera(layoutReturn);
   // Camera restoration is not a new presentation. Keep the old canvas
   // globally retired until a real ordinary draw from the same world.
   departed={display:prior.renderer,origin:prior.scene,camera:prior.camera};
   owner=token=fit=pose=null;phase='returning';restored=false;layoutReturn=false;lastReason='departing';ui();}
  function pageShow(){pageActive=true;if(phase!=='idle'){clearAuthority('pageshow');phase='returning';if(!departed)restored=restoreCamera(layoutReturn);}ui();}
  function dirty(reason){if(!active())return;phase='entering';attempt=0;lastReason=reason;clearAuthority(reason);ui();}
  const excludesStructure=()=>active()||phase==='returning'&&!restored||!pageActive;
  function cameraSpec(b){
   const narrow=b.width<=650,k=b.height/(narrow?430:720),base=narrow?11:9;
   const fov=Math.max(7,Math.min(20,2*Math.atan(k*Math.tan(base*Math.PI/360))*180/Math.PI));
   const trials=narrow?[[fov,.594203,.627907],[fov*1.16,.536232,.693023],[fov*1.16,.55,.60]]:[[fov,.51,.37],[fov*1.18,.48,.42],[fov*1.18,.57,.36]];
   return trials[Math.min(attempt,trials.length-1)];
  }
  function applyPose(r,c){
   if(!owner||r!==room)return;
   const s=scope(),b=viewbox();
   if(phase==='returning'){
    if(!sameRoom(s)){depart();return;}
    if(!restored)restored=restoreCamera(layoutReturn);
    // Same viewport: exact old matrix after the normal pose seam. Resized:
    // original resize/controller owns new aspect, not the old saved lens.
    if(!layoutReturn&&restored)restoreCamera(false);
    return;
   }
   if(!active())return;
   if(!b||!cleanScope(s)||!samePose(s)){park('scope-change');return;}
   const [fov,cx,cy]=cameraSpec(b),target=wheels[0].getWorldPosition(V()).add(wheels[1].getWorldPosition(V())).multiplyScalar(.5);
   c.clearViewOffset();c.fov=fov;c.filmOffset=0;c.lookAt(target);c.updateProjectionMatrix();c.setViewOffset(b.width,b.height,b.width*(.5-cx),b.height*(.5-cy),b.width,b.height);c.updateMatrixWorld(true);
   pose={world:c.matrixWorld.clone(),projection:c.projectionMatrix.clone(),fov};
  }
  function prepare(r,display,origin,c){
   token=null;
   if(departed){
    const s=scope(),b=layoutBox(),f=b&&surface(display);
    if(!pageActive||!b||!f||s.hidden||!s.focused||s.busy||display!==s.renderer||origin!==s.scene||c!==s.camera||display!==departed.display||origin!==departed.origin||c!==departed.camera||c.view?.enabled)return null;
    return token={outside:departed,r,display,origin,c,surface:f,world:c.matrixWorld.clone(),projection:c.projectionMatrix.clone()};
   }
   if(r!==room||phase==='idle'||!owner)return null;
   const s=scope(),b=phase==='returning'?layoutBox():viewbox(),f=b&&surface(display);
   if(!pageActive||!b||!f||!sameRoom(s)||display!==s.renderer||origin!==s.scene||c!==s.camera||!scopeGood(s)||s.screenDrag)return null;
   const q=room.session.getState().solution;
   return token={phase,r,display,origin,c,surface:f,world:c.matrixWorld.clone(),projection:c.projectionMatrix.clone(),q,layout:layout(b),model:model.matrixWorld.clone()};
  }
  function presentedCurrent(t,frame){const s=scope(),b=t.phase==='returning'?layoutBox():viewbox(),o=objectiveReceipt(),f=surface(t.display);return t===token&&pageActive&&b&&sameRoom(s)&&scopeGood(s)&&!s.screenDrag&&f&&f.gl===t.surface.gl&&f.layout===t.surface.layout&&f.frame===t.surface.frame+1&&drawCommitted(t.display,t.origin,t.surface.gl,t.surface.frame)&&t.c===s.camera&&t.world.equals(t.c.matrixWorld)&&t.projection.equals(t.c.projectionMatrix)&&t.q===room.session.getState().solution&&t.q===room.stage.view().state&&t.model.equals(model.matrixWorld)&&o&&o.r===room&&o.camera===t.c&&o.gl===f.gl&&o.solution===t.q&&o.world.equals(t.world)&&o.lens.equals(t.projection)&&frame===f.frame;}
  function present(t,r){
   if(departed){
    const s=scope(),b=layoutBox(),f=t&&surface(t.display),current=t&&t===token&&t.outside===departed&&t.r===r&&r===s.room&&pageActive&&b&&f&&!s.hidden&&s.focused&&!s.busy&&t.display===s.renderer&&t.origin===s.scene&&t.c===s.camera&&t.display===departed.display&&t.origin===departed.origin&&t.c===departed.camera&&!t.c.view?.enabled&&f.gl===t.surface.gl&&f.layout===t.surface.layout&&f.frame===t.surface.frame+1&&drawCommitted(t.display,t.origin,t.surface.gl,t.surface.frame)&&t.world.equals(t.c.matrixWorld)&&t.projection.equals(t.c.projectionMatrix);
    token=null;if(current){departed=null;phase='idle';lastReason='departed-frame';}ui();return;
   }
   if(r!==room){token=null;return;}if(phase==='idle'){token=null;ui();return;}
   if(!t){token=null;ui();return;}
   const f=surface(t.display),valid=!!(f&&presentedCurrent(t,f.frame));token=null;
   if(!valid){if(active()){fit=null;phase='entering';if(++attempt>=3)park('no-current-frame');}ui();return;}
   if(phase==='returning'){
    if(restored){owner=pose=fit=null;phase='idle';restored=false;layoutReturn=false;lastReason='returned';}ui();return;
   }
   const b=viewbox(),nowLayout=layout(b),wheelProof=receipt();if(!wheelProof||wheelProof.surface.frame!==f.frame||!pose||!pose.world.equals(t.world)||!pose.projection.equals(t.projection)){fit=null;phase='entering';if(++attempt>=3)park('missing-source-wheel');ui();return;}
   // The original eye/record controls can become visible in this same draw.
   // Use the actual final DOM layout; if it changed, wait for a fresh frame.
   if(t.layout!==nowLayout){fit=null;phase='entering';ui();return;}
   const key=[t.q.x,t.q.y,t.q.z,t.q.objective,t.q.light,nowLayout,...t.world.elements,...t.projection.elements].join('/');
   if(!fit||fit.key!==key){const found=fitVisible(true,b,t.c);if(!found){fit=null;phase='entering';if(++attempt>=3)park('wheel-fit');ui();return;}fit={key,layout:nowLayout,sourceSamples:found};}
   phase='near-ready';attempt=0;ui();
  }
  function ready(r,e){const s=scope(),b=viewbox();return r===room&&phase==='near-ready'&&pageActive&&b&&fit&&samePose(s)&&scopeGood(s)&&(!s.screenDrag||s.screenDrag.station===room&&s.screenDrag.plan.kind==='microscopeTraverse')&&pose?.world.equals(s.camera.matrixWorld)&&pose?.projection.equals(s.camera.projectionMatrix)&&fit.layout===layout(b)&&(!e||safe(e,b,rectangles()));}
  function key(e,k){if(!blocksCanvas(scope().room)||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;
   if(k==='escape'){e.preventDefault();park('escape');focus();return true;}
   if(e.target?.matches?.('input,select,textarea,button,a,[contenteditable]'))return false;
   if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','shift','e','home'].includes(k)){e.preventDefault();park('manual-walk');focus();return true;}return false;
  }
  entry.addEventListener('click',()=>{if(entry.disabled)return;if(phase==='idle')begin();else {park('button');focus();}});ui();
  return Object.freeze({entry,owns,blocksCanvas,ready,key,park,depart,pageShow,dirty,excludesStructure,applyPose,prepare,present,get phase(){return phase},get reason(){return lastReason},get fit(){return fit?.sourceSamples??null},get pageActive(){return pageActive},get departurePending(){return !!departed},get diagnostic(){return diagnostic}});
 }
 g.ScienceMicroscopeTraverseNear=Object.freeze({install});
})(globalThis);
