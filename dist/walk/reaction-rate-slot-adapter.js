/* Native shared porcelain adapter for the original abstract virtual model.
 * Owner supplies actual route/camera/DOM lifecycle. No new renderer, routes,
 * substituted measurements, or real-world chemical procedure. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReactionRateSlotAdapter=api;})(globalThis,function(){'use strict';
const F=Object.freeze,near=(a,b,e=2e-6)=>Math.abs(a-b)<=e,shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return !!o;},within=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const visual=m=>!!m&&m.visible!==false&&m.colorWrite!==false,opaque=m=>visual(m)&&m.transparent!==true&&m.depthWrite!==false&&m.depthTest!==false;
function create({T,scene,renderer,canvas,document,wet,prior,rear,door,oldMount,oldHall,source,core,clockAPI,evidence,visitAPI,scope,host,clockOptions,pointVisible}={}){
 if(!T?.Triangle||!scene?.isScene||renderer?.domElement!==canvas||!wet||wet.name!=='chemistry pavilion'||!within(wet,scene)||!prior||prior!==oldMount?.holder||prior.name!=='Original weak-acid virtual comparison on rear porcelain'||prior.parent!==wet||!rear||rear.parent!==wet||rear.name!=='Wet Lab rear sink and storage'||oldHall?.station?.door!==door||!door?.rects?.includes(door.rearBench)||!source?.buildApparatus||!core?.solve||!visitAPI?.create||typeof scope!=='function'||typeof pointVisible!=='function'||['eligible','snapshot','retire','restore','onMounted'].some(k=>typeof host?.[k]!=='function'))return null;
 const V=(...a)=>new T.Vector3(...a),scale=.075,deck=.88,margin=.018;
 let tx=null,dead=false,root=null,model=null,visit=null,feet=null,envelope=null,lastFit=null,attached=false,active=false,fitStatic=null;
 const deny=code=>F({ok:false,code});
 const rectValues=items=>items.flatMap(r=>[r.minX,r.maxX,r.minZ,r.maxZ]);
 function staticState(){if(!root||!feet)return null;root.updateWorldMatrix(true,true);rear.updateWorldMatrix(true,true);const out=[...root.matrixWorld.elements,...rear.matrixWorld.elements];const supports=[];rear.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material??[]).every(opaque))supports.push(o);});for(const o of [...feet,...supports])out.push(o.id,o.geometry?.id??-1,o.geometry?.attributes?.position?.version??-1,o.geometry?.index?.version??-1,...o.matrixWorld.elements,o.visible,...[].concat(o.material??[]).map(m=>[m.id,m.visible,m.transparent,m.depthWrite,m.depthTest,m.colorWrite].join('/')));return out;}

 function sameHost(t){return prior.parent===wet&&prior.visible===t.visible&&same(wet.children,t.kids)&&same(rear.children,t.rearKids)&&door.rects===t.rects&&same(door.rects,t.rectItems)&&same(rectValues(door.rects),t.rectValues)&&same(prior.matrix.elements,t.pose)&&oldMount.solution===t.solution&&oldMount.data===t.data&&oldHall.journalRows()===t.rows&&JSON.stringify(t.rows)===t.rowsJSON&&oldMount.healthy()&&!oldMount.awaiting;}
 function capture(context){if(tx||!host.eligible(context)||!oldMount.healthy()||oldMount.awaiting||oldHall.blocked||!oldMount.read())return null;scene.updateMatrixWorld(true);const old=host.snapshot(context);if(old==null)return null;
  const snapshot=F({host:old,kids:wet.children.slice(),rearKids:rear.children.slice(),index:wet.children.indexOf(prior),visible:prior.visible,pose:prior.matrix.elements.slice(),rects:door.rects,rectItems:door.rects.slice(),rectValues:rectValues(door.rects),solution:oldMount.solution,data:oldMount.data,rows:oldHall.journalRows(),rowsJSON:JSON.stringify(oldHall.journalRows())});
  tx={context,snapshot,lease:null,retired:false,removed:false};return snapshot;
 }
 function eligible(context){return !dead&&!tx&&prior.parent===wet&&shown(prior)&&shown(rear)&&oldMount.healthy()&&!oldMount.awaiting&&!oldHall.blocked&&!!oldMount.read()&&host.eligible(context)===true;}
 function retire(context){if(!tx||tx.context!==context||tx.retired||!sameHost(tx.snapshot))return false;const ok=host.retire(context);tx.retired=true;return ok!==false&&oldMount.read()===null&&!oldMount.awaiting&&!oldHall.blocked;}
 function healthy(context,lease){const t=tx;if(dead||!t||t.context!==context||t.lease!==lease||!active)return false;let good=false;try{good=lease?.isCurrent?.()===true&&attached&&t.retired&&t.removed&&root?.parent===wet&&shown(root)&&!prior.parent&&oldMount.read()===null&&oldMount.solution===t.snapshot.solution&&oldMount.data===t.snapshot.data&&oldHall.journalRows()===t.snapshot.rows&&door.rects===t.snapshot.rects&&same(door.rects,t.snapshot.rectItems)&&same(rectValues(door.rects),t.snapshot.rectValues)&&same(rear.children,t.snapshot.rearKids)&&scene.getObjectById(root.id)===root&&scene.getObjectById(prior.id)===undefined&&same(staticState(),fitStatic)&&scope(context,lease)===true&&renderer.domElement===canvas&&renderer.getContext?.()?.isContextLost?.()===false;}catch(_){good=false;}
  // Fail closed on real context/static loss. Restoring the same pose/DOM
  // cannot resurrect an old record or clock lease; the owner must hand back
  // and explicitly reopen from a new genuine old source frame.
  if(!good){active=false;visit?.revoke();visit?.suspend();}return good;
 }
 // Activation occurs while owner is opening, before active is promoted.
 function admitted(){const t=tx;return !!t&&healthy(t.context,t.lease);}
 function whole(o){const b=new T.Box3();o.traverseVisible(m=>{if(m.isMesh&&[].concat(m.material??[]).some(visual))b.union(new T.Box3().setFromObject(m,true));});return b;}
 function destroyModel(){visit?.dispose();model?.dispose();root?.removeFromParent();root=model=visit=feet=envelope=fitStatic=null;attached=false;active=false;}
 function build(){root=new T.Group();root.name='Reaction rate: original virtual twin chambers on rear porcelain';root.position.copy(prior.position);root.position.y=0;root.rotation.copy(prior.rotation);root.scale.setScalar(scale);wet.add(root);attached=true;
  model=source.buildApparatus(T,root,{document,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});if(!model)return false;const q=core.solve();if(!q.ok||!model.apply({solution:q}))return false;scene.updateMatrixWorld(true);feet=[];
  for(const id of ['alpha','beta']){const c=model.root.getObjectByName('chamber-frame-'+id);if(!c)return false;for(const g of c.children.filter(o=>o.name===id+'-edge-foot')){const low=g.children.filter(o=>o.isMesh).map(o=>({o,y:new T.Box3().setFromObject(o,true).min.y})).sort((a,b)=>a.y-b.y)[0];if(!low)return false;feet.push(low.o);}}
  if(feet.length!==8)return false;root.position.y+=deck-Math.min(...feet.map(o=>new T.Box3().setFromObject(o,true).min.y));scene.updateMatrixWorld(true);envelope=new T.Box3();
  for(const cfg of [core.defaults,{alpha:{a0:1.5,b0:1.5,temperature:10},beta:{a0:1.5,b0:1.5,temperature:50},t:0},{alpha:{a0:1.5,b0:1.5,temperature:50},beta:{a0:1.5,b0:1.5,temperature:10},t:120},{alpha:{a0:0,b0:0,temperature:50},beta:{a0:.001,b0:.001,temperature:10},t:19.25}])for(const fineSymbols of [false,true]){const s=core.solve(cfg);if(!s.ok||!model.apply({solution:s,fineSymbols}))return false;scene.updateMatrixWorld(true);envelope.union(whole(root));}
  return model.apply({solution:q});
 }
 function checkFit(){scene.updateMatrixWorld(true);const occ=door.rearBench,b=envelope,current=whole(root),enc=F([F(b.min.toArray()),F(b.max.toArray())]);
  if(!near(b.min.y,deck)||b.min.x<occ.minX+margin||b.max.x>occ.maxX-margin||b.min.z<occ.minZ+margin||b.max.z>occ.maxZ-margin||current.min.toArray().some((x,i)=>x<b.min.toArray()[i]-2e-6)||current.max.toArray().some((x,i)=>x>b.max.toArray()[i]+2e-6))return deny('overhang');
  const support=[];rear.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material??[]).every(opaque))support.push(o);});const ray=new T.Raycaster(),points=[];
  for(const m of feet){const bb=new T.Box3().setFromObject(m,true),p=m.geometry.attributes.position,low=[];if(!near(bb.min.y,deck)||!p)return deny('sole');for(let j=0;j<p.count;j++){const v=V().fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld);if(near(v.y,bb.min.y,1e-7)&&!low.some(x=>x.distanceTo(v)<1e-7))low.push(v);}if(low.length<3)return deny('sole-sampling');const center=bb.getCenter(V());center.y=deck;
   for(const at of [center,...low.map(v=>v.clone().lerp(center,.09))]){ray.set(V(at.x,deck+.025,at.z),V(0,-1,0));ray.far=.045;const hit=ray.intersectObjects(support,false)[0],under=new T.Raycaster(V(at.x,deck-.025,at.z),V(0,1,0),0,.045).intersectObject(m,false)[0];if(!hit||!under||!near(hit.point.y,deck)||!near(under.point.y,deck))return deny('support');points.push(F({sole:m.parent.name,point:F(at.toArray()),top:hit.point.y,bottom:under.point.y}));}}
  const prism=b.clone();prism.min.y=deck+.00005;const tri=new T.Triangle(),gbox=new T.Box3();let blocker=null,triangles=0,meshes=0;
  scene.traverseVisible(o=>{if(blocker!==null||!o.isMesh||within(o,root)||o.material?.isShaderMaterial&&o.material.side===T.BackSide||![].concat(o.material??[]).some(visual))return;const name=o.name||o.parent?.name||'unnamed';if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox?.();if(!o.boundingBox||gbox.copy(o.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(prism))blocker=name;return;}
   const g=o.geometry;if(!g?.boundingBox)g?.computeBoundingBox?.();if(!g?.boundingBox||!gbox.copy(g.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(prism))return;const p=g.attributes.position,index=g.index;if(!p){blocker=name;return;}meshes++;
   for(let j=0,n=index?.count??p.count;j+2<n;j+=3){triangles++;tri.a.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(o.matrixWorld);tri.b.fromBufferAttribute(p,index?index.getX(j+1):j+1).applyMatrix4(o.matrixWorld);tri.c.fromBufferAttribute(p,index?index.getX(j+2):j+2).applyMatrix4(o.matrixWorld);if(prism.intersectsTriangle(tri)){blocker=name;break;}}});
  return F({ok:blocker===null,code:blocker===null?'physical-fit':'obstruction',blocker,scale,bounds:enc,feet:feet.length,points:F(points),triangles,meshes});
 }
 function activate(context,lease){const t=tx;if(!t||t.context!==context||!t.retired||t.lease||lease?.isCurrent?.()!==true||prior.parent!==wet||oldMount.read()!==null||oldMount.awaiting||oldHall.blocked)return false;t.lease=lease;
  prior.removeFromParent();t.removed=true;
  try{if(!root){if(!build()){destroyModel();return false;}}else{if(root.parent)return false;wet.add(root);attached=true;}
   lastFit=checkFit();if(!lastFit.ok)return false;const currentStatic=staticState();if(fitStatic&&!same(currentStatic,fitStatic))return false;fitStatic=currentStatic;
   if(!visit){visit=visitAPI.create({T,scene,renderer,canvas,model,core,clockAPI,evidence,scope:admitted,pointVisible,clockOptions});if(!visit){destroyModel();return false;}}
   if(host.onMounted({context,lease,geometry:root,envelope:envelope.clone(),fit:lastFit})!==true)return false;
   active=true;if(!visit.activate()){active=false;return false;}
   // This new physical visit begins at the host's verified whole comparison
   // eye. Prior selected near mode or unapplied draft never crosses ownership.
   // The original controller operations preserve committed conditions/sample,
   // exact clock time, notebook history, particle/fine display and revision.
   const clean=visit.dispatch('cancel-draft'),whole=visit.dispatch('view','compare');
   if(!clean?.ok||!whole?.ok||whole.view!=='compare'||!healthy(context,lease)){active=false;visit.suspend();return false;}return true;
  }catch(_){if(!visit)destroyModel();return false;}
 }
 function revoke(_reason,lease){if(!tx||tx.lease&&lease!==tx.lease)return false;active=false;visit?.revoke();visit?.suspend();return true;}
 function deactivate(context,lease){const t=tx;if(!t||t.context!==context||t.lease&&lease!==t.lease)return false;active=false;visit?.suspend();if(attached){if(root?.parent!==wet)return false;root.removeFromParent();attached=false;}
  if(t.removed){if(prior.parent)return false;wet.add(prior);const j=wet.children.indexOf(prior);wet.children.splice(j,1);wet.children.splice(t.snapshot.index,0,prior);t.removed=false;scene.updateMatrixWorld(true);}return true;}
 function restore(snapshot,lease){const t=tx;if(!t||snapshot!==t.snapshot||t.lease&&lease!==t.lease||active||attached||t.removed)return false;let ok=false;try{if(!sameHost(snapshot))return false;/* A partially refused retirement may leave the original old read lease live. Retire it explicitly; old data/pose remains untouched until the host's new genuine draw. */if(oldMount.read()!==null){oldHall.suspend();oldMount.revoke();}if(!sameHost(snapshot)||oldMount.read()!==null)return false;ok=host.restore(snapshot.host,lease)!==false&&sameHost(snapshot);return ok;}finally{tx=null;}}
 function prepare(camera,display=renderer,world=scene){return admitted()?visit.prepare(camera,display,world):null;}
 function present(ticket,display=renderer,world=scene){return admitted()&&visit.present(ticket,display,world)===true;}
 function dispatch(kind,value){return admitted()?visit.dispatch(kind,value):deny('retired');}
 function getState(){return visit?.getState()??null;}
 function interval(from,to,mode){return admitted()?visit.interval(from,to,mode):deny('retired');}
 function dispose(){if(dead||tx||attached)return false;dead=true;destroyModel();return true;}
 const adapter=F({eligible,snapshot:capture,retire,activate,healthy,revoke,deactivate,restore});return F({adapter,prepare,present,dispatch,getState,interval,dispose,get geometry(){return root;},get active(){return active&&admitted();},get fitProof(){return lastFit;}});
}
return F({create});});
