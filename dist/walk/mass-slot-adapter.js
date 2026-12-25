/* Host adapter for the original molecule-table's exclusive physical slot.
 * No new route, renderer, scene, model mathematics or fabricated receipt.
 * A genuine current original receipt is consumed before activating the
 * managed mass visit. The outer slot owner alone owns its ticket.
 */
(function(g,f){'use strict';let a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceMassSlotAdapter=a;})(globalThis,function(){'use strict';
const F=Object.freeze;
function install({visitModule,slot='mass-conservation',requestClose,onRestored=()=>{},...host}={}){
 const {owner,scene,renderer,camera,scope,oldReceipt}=host;
 if(!visitModule?.install||typeof requestClose!=='function'||typeof scope!=='function'||typeof oldReceipt!=='function'||
    !owner?.station||!owner?.state||!owner?.records||!owner?.revoke||!camera?.isPerspectiveCamera)return null;
 const claims=new WeakMap();let tx=null,visit=null,phase='idle',lease=null,returned=false,dead=false;
 const controls=()=>owner.station.controls;
 const outer=()=>{const s=scope();return !!s&&s.room===owner.station&&s.scene===scene&&s.renderer===renderer&&s.inRoom===true&&s.atBench===true&&s.hidden!==true&&s.focused!==false&&s.traveling!==true&&s.busy!==true&&s.moving!==true&&s.drag!==true&&s.screenDrag!==true&&s.inspection!==true;};
 function ready(){
   const c=controls(),r=oldReceipt();
   return !dead&&phase==='idle'&&!visit?.active&&outer()&&owner.holding()===false&&c?.element?.hidden===false&&
    c.configOpen?.()===false&&c.historyOpen?.()===false&&r&&r.near===false&&r.s===owner.state()&&r.display===renderer&&r.origin===scene&&r.eye===camera?r:null;
 }
 function claim(){
  const old=ready();if(!old)return null;
  const key=F({kind:'mass-host-intent'});claims.set(key,{old,state:owner.state(),rows:owner.records()});return key;
 }
 function original(c){return c&&owner.state()===c.state&&owner.records()===c.rows;}
 function verify(key){
  const c=key&&claims.get(key);return c&&original(c)&&ready()===c.old?c:null;
 }
 const camValues=()=>[...camera.position.toArray(),...camera.quaternion.toArray(),...camera.up.toArray(),camera.near,camera.far,camera.fov,camera.aspect,camera.zoom,camera.filmOffset,JSON.stringify(camera.view),...camera.matrixWorld.elements,...camera.projectionMatrix.elements];
 const eq=(a,b)=>a?.length===b?.length&&a.every((v,i)=>v===b[i]);
 const oldObjects=()=>visit.trial.oldObjects.map(x=>[x,x.visible,x.parent]);
 const sameObjects=(a,b)=>a.length===b.length&&a.every((v,i)=>eq(v,b[i]));
 const auth=step=>!!tx&&!!lease&&!returned&&lease.slot===slot&&lease.isCurrent()===true&&original(tx)&&
   (step==='opening'?phase==='opening':step==='active'&&(phase==='opening'||phase==='active'));
 function onVisitReturn(){returned=true;}
 visit=visitModule.install({...host,hostAuthority:auth,requestReturn:reason=>requestClose(reason),returnFocus:onVisitReturn});
 if(!visit)return null;
 const adapter=F({
  eligible:key=>!!verify(key),
  snapshot(key){
   const c=verify(key);if(!c)return null;
   const s=F({...c,key,camera: F(camValues()),clipping:renderer.localClippingEnabled,children:F(owner.table.children.slice()),objects:F(oldObjects().map(F)),visible:controls().element.hidden===false});
   tx=s;phase='snapshot';returned=false;return s;
  },
  retire(key){
   if(!tx||phase!=='snapshot'||tx.key!==key||!original(tx)||!outer()||oldReceipt()!==tx.old)return false;
   claims.delete(key);phase='retired';
   owner.cancelPointer?.();owner.revoke();
   // Old observations have been invalidated; the original entities are
   // still on the real table until the visit accepts the opening lease.
   return oldReceipt()===null&&controls().element.hidden===false&&sameObjects(oldObjects(),tx.objects);
  },
  activate(key,l){
   if(!tx||tx.key!==key||phase!=='retired'||l?.slot!==slot||typeof l.isCurrent!=='function'||l.isCurrent()!==true||
     oldReceipt()!==null||!outer()||!original(tx))return false;
   lease=l;phase='opening';renderer.localClippingEnabled=true;
   if(!visit.activate()||!visit.active||!visit.healthy())return false;
   phase='active';return true;
  },
  healthy:(key,l)=>!!tx&&key===tx.key&&l===lease&&phase==='active'&&auth('active')&&visit.active&&visit.healthy(),
  revoke(){visit.revoke();return true;},
  deactivate(){return visit.active?visit.deactivate():true;},
  restore(s){
   if(!tx||s!==tx)return false;
   // visit restores the saved original perspective camera itself. Verify
   // exact restoration and do not mask a failed physical rollback.
   renderer.localClippingEnabled=s.clipping;
   const intact=original(s)&&eq(camValues(),s.camera)&&eq(owner.table.children,s.children)&&sameObjects(oldObjects(),s.objects)&&
    visit.trial.carrier.parent===null&&scene.getObjectById(visit.trial.root.id)==null&&controls().element.hidden===!s.visible&&
    controls().configOpen?.()===false&&controls().historyOpen?.()===false&&owner.holding()===false&&!visit.active;
   claims.delete(s.key);tx=null;lease=null;phase='idle';returned=false;
   if(intact)onRestored();return intact;
  }
 });
 function destroy(){
   if(dead||phase!=='idle')return false;dead=true;return visit.destroy();
 }
 return F({adapter,claim,destroy,visit,needsRestore:()=>returned,get phase(){return phase;}});
}
return F({install});
});
