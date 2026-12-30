/* One actual original virtual classroom verification bench in the information pavilion.
 * Stage 4: original synthetic lesson states on this same physical seat.
 * Original Core and model updates only; no real AI score, observation, record or private renderer. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReliabilityHallMount=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,D=freeze({x:-3.62,z:-.25,scale:.21,turn:Math.PI/2,deck:1,sole:-.482999997317791,halfLong:1.79237,halfShort:0.728615,wideDistance:2.75,narrowDistance:3.75});
const belongs=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
const intersects=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
function install({T,scene,room,stage,core,source,renderer,canvas,document,scope,motion,bounds,radius=.38}={}){
 const hall=scene?.getObjectByName('information pavilion'),old=room?.door;
 if(!T?.Group||!hall||!belongs(hall,scene)||!stage?.root||!belongs(stage.root,hall)||!shown(stage.root)||!belongs(stage.anchor,hall)||
    room?.anchor!==stage.anchor||!Array.isArray(old?.rects)||!core?.solve||!source?.build||renderer?.domElement!==canvas||
    typeof scope!=='function'||typeof motion?.step!=='function'||hall.getObjectByName('reliability exhibit | original bench on open stand'))return null;
 const worldRect=(x,z,w,d)=>{const pts=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([i,j])=>old.toWorld(x+i*w,z+j*d));
   return freeze({minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minZ:Math.min(...pts.map(p=>p.z)),maxZ:Math.max(...pts.map(p=>p.z))});};
 const footprint=worldRect(D.x,D.z,D.halfShort,D.halfLong),colliders=freeze([...old.rects,footprint]);
 const wide=freeze(old.toWorld(D.x+D.wideDistance,D.z)),narrow=freeze(old.toWorld(D.x+D.narrowDistance,D.z));
 const clear=(p)=>point(p)&&old.classify(p)==='inside'&&!colliders.some(b=>p.x>b.minX-radius-.04&&p.x<b.maxX+radius+.04&&p.z>b.minZ-radius-.04&&p.z<b.maxZ+radius+.04);
 function route(points){for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.05));let p=a;
   for(let j=1;j<=steps;j++){const q={x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps},v=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},colliders,bounds,radius);
     if(Math.hypot(v.x-q.x,v.z-q.z)>1e-6)return false;p=v;}
 }return true;}
 const entry=old.toWorld(0,3.55),transfer=old.approach?.[0];
 if(old.rects.some(r=>intersects(footprint,r))||!clear(room.view)||!clear(wide)||!clear(narrow)||!point(transfer)||
    !route([entry,transfer,room.view])||!route([room.view,transfer,entry])||!route([room.view,wide])||!route([wide,room.view])||!route([room.view,narrow])||!route([narrow,wide]))return null;
 const holder=new T.Group();holder.name='reliability exhibit | original bench on open stand';holder.position.set(D.x,0,D.z);holder.rotation.y=D.turn;
 const stand=new T.Group();stand.name='original reliability frame | open continuous foot bearings';holder.add(stand);
 const carrier=new T.Group();carrier.name='original eleven-card apparatus | uniform 0.21 exhibit scale';carrier.position.set(0,D.deck-D.sole*D.scale,0);carrier.scale.setScalar(D.scale);holder.add(carrier);
 const anchor=new T.Object3D();anchor.name='reliability actual bench centre';anchor.position.set(0,1.34,0);holder.add(anchor);
 const assets=new Set(),geo=new Map(),keep=a=>(assets.add(a),a);let model=null,door=null,dead=false,pending=null,submitted=null,admitted=null,current=null,accepted=null,command=null;
 const prior={root:stage.root,parent:stage.root.parent,anchor:stage.anchor,anchorParent:stage.anchor.parent};
 const material=(color,roughness,metalness)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
 function box(name,w,h,d,x,y,z,mat){const k=[w,h,d].join('|');if(!geo.has(k))geo.set(k,keep(new T.BoxGeometry(w,h,d)));const mesh=new T.Mesh(geo.get(k),mat);mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;stand.add(mesh);return mesh;}
 function cleanup(){holder.removeFromParent();model?.dispose();for(const a of assets)a.dispose?.();assets.clear();geo.clear();holder.clear();}
 function revoke(){pending=submitted=null;}
 try{
   const metal=material(0x657a76,.53,.39),satin=material(0xa6b5b0,.51,.45),rubber=material(0x40544e,.82,.02);
   // The current donor's four real pads now centre on ±8.08, and their
   // outer corners reach ±1.74195 m at the unchanged exhibit scale.
   // Keep every load path centred on those soles and within the old
   // footprint. The strict measured foot-contact gate below is unchanged.
   const X=[-8.08*D.scale,8.08*D.scale],Z=[-2.73*D.scale,2.72*D.scale];
   // Actual donor four soles sit on the flat upper faces, not over a generic
   // picture desk. Two slender open beams carry the four support stacks.
   for(const z of Z){
     box('continuous rail bearing exactly at original foot sole',3.50,.10,.160,0,.95,z,metal);
     for(const x of X){
       box('floor seated elastomer base',.160,.014,.160,x,.007,z,rubber);
       box('machined load-spreader shoe',.140,.035,.140,x,.0315,z,satin);
       box('slender square upright',.065,.836,.065,x,.467,z,metal);
       box('top bearing saddle',.120,.015,.140,x,.8925,z,satin);
     }
     box('longitudinal open underbrace',3.38,.043,.043,0,.235,z,metal);
   }
   for(const x of X)box('low cross tie leaving original model underside open',.045,.043,(Z[1]-Z[0])+.052,x,.235,(Z[0]+Z[1])/2,metal);
   model=source.build(T,carrier,{document,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
   // Exact initial standalone lesson values. No actual AI service or score
   // claim, no selected case and no revealed instrument verdict.
   const solution=core.solve({dataset:'set1',missCost:3,blockCost:1});
   const state=(q,selected=null,predicted=null,revealed=false)=>freeze({solution:q,selected,predicted,revealed});
   const updateModel=q=>model.update({...q,checked:q.revealed,motion:null,interactive:false});
   current=accepted=state(solution);
   if(!model||!solution?.ok||!updateModel(current)){cleanup();return null;}
   const stock=[],readers=['a','b'].map(k=>model.root.getObjectByName('reliability-decision-'+k));
   model.root.traverseVisible(o=>{if((o.userData?.caseId&&o.name==='reliability-case-'+o.userData.caseId)||o.name==='reliability-gray-case')stock.push(o);});
   function consistent(q=current){const r=model.root,s=q?.solution,ids=new Set(s?.cases?.map(c=>c.id)),selected=s?.cases?.find(c=>c.id===q.selected)||null;
     if(!s?.ok||r.userData.datasetId!==s.dataset.id||r.userData.theme!==s.dataset.theme||stock.length!==11||new Set(stock.map(c=>c.userData.caseId)).size!==11)return false;
     if(q.selected!==null&&!selected||!stock.every(c=>{
       const id=c.userData.caseId,yes=id===q.selected,gray=id===s.unknown.id;
       return belongs(c,r)&&shown(c)&&ids.has(id)&&c.userData.selected===yes&&c.userData.isGray===gray&&
         Math.abs(c.position.y-((gray?.549:.551)+(yes?.094:0)))<1e-9;
     }))return false;
     return readers.every((m,i)=>{const tool=i?'b':'a',expected=q.revealed&&selected?selected.outputs[tool]:null;
       if(!m||!belongs(m,r)||!shown(m)||m.userData.caseId!==q.selected||m.userData.visibleDecision!==expected||m.userData.revealed!==q.revealed)return false;
       // A whole-deck reader must belong to this exact submitted scoring
       // configuration, not the previous weight or a fictitious card.
       const ov=m.userData.overview,t=s.tools[tool];
       return q.revealed&&!selected?!!ov&&ov.correct===t.correct&&ov.total===t.total&&ov.loss===t.loss&&
         ov.missCost===s.params.missCost&&ov.blockCost===s.params.blockCost:ov===undefined;});
   }
   if(!consistent()){cleanup();return null;}
   hall.add(holder);hall.updateWorldMatrix(true,true);
   const extent=new T.Box3().setFromObject(holder,true),feet=[];model.root.traverse(o=>{if(o.name==='gallery-rubber-foot')feet.push(o);});
   const rails=stand.children.filter(o=>o.name==='continuous rail bearing exactly at original foot sole');
   if(feet.length!==4||rails.length!==2||extent.min.x<footprint.minX-1e-6||extent.max.x>footprint.maxX+1e-6||extent.min.z<footprint.minZ-1e-6||extent.max.z>footprint.maxZ+1e-6||feet.some(f=>{
     const b=new T.Box3().setFromObject(f,true);return Math.abs(b.min.y-D.deck)>2e-7||!rails.some(r=>{const q=new T.Box3().setFromObject(r,true);return Math.abs(q.max.y-b.min.y)<2e-7&&b.min.x>=q.min.x-1e-7&&b.max.x<=q.max.x+1e-7&&b.min.z>=q.min.z-1e-7&&b.max.z<=q.max.z+1e-7;});})){cleanup();return null;}
   door=freeze({...old,rects:colliders});room.door=door;
   function healthy(){const h=room.door;return !dead&&holder.parent===hall&&stand.parent===holder&&carrier.parent===holder&&model.root.parent===carrier&&anchor.parent===holder&&
      belongs(hall,scene)&&shown(model.root)&&room.anchor===prior.anchor&&stage.root===prior.root&&stage.root.parent===prior.parent&&stage.anchor.parent===prior.anchorParent&&
      h?.toWorld===old.toWorld&&h?.toLocal===old.toLocal&&door.rects.every(a=>h?.rects?.includes(a))&&consistent();}
   const pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
   function context(display,world){const state=scope();if((state?.room!==room&&(!admitted||state?.room!==admitted))||state?.hidden||state?.busy||state?.renderer!==renderer||state?.scene!==scene||
      display!==renderer||world!==scene||renderer.domElement!==canvas||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||!healthy())return null;
      const gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||
       ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(v=>Number.isFinite(v)&&v>0))return null;
      const box=canvas.getBoundingClientRect?.(),layout=box&&[box.left,box.top,box.width,box.height];
      if(!layout||!layout.every(Number.isFinite)||layout[2]<32||layout[3]<32||current!==accepted&&state.room!==admitted)return null;
      return {gl,seq,extent:[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight],layout};}
   function receipt(){const c=context(renderer,scene);return c&&submitted&&submitted.state===current&&current===accepted&&c.gl===submitted.gl&&c.seq===submitted.seq&&equal(c.extent,submitted.extent)&&equal(c.layout,submitted.layout)&&equal(pose(submitted.camera),submitted.pose)?submitted:null;}
   // A command owns the exact actual view in which it was chosen. A new
   // camera, lens, CSS viewport or GL binding retires an unseen provisional model
   // rather than committing it to a unrelated scene submission.
   const admittedScope=s=>!!admitted&&s?.room===admitted&&s.atBench===true&&!s.traveling&&!s.inspection&&!s.drag&&!s.screenDrag&&!s.moving&&!s.hidden&&!s.busy;
   const sameCommandView=(c,p)=>current===accepted||admittedScope(scope())&&!!command&&c.gl===command.gl&&equal(c.extent,command.extent)&&equal(c.layout,command.layout)&&equal(p,command.pose);
   function prepare(camera,display,world){revoke();let c=context(display,world);if(!c||!camera?.isCamera)return null;camera.updateWorldMatrix(true,false);const p=freeze(pose(camera));
     if(!sameCommandView(c,p)){cancelPending();c=context(display,world);if(!c)return null;}
     pending=freeze({state:current,solution:current.solution,c,camera,pose:p});return pending;}
   function present(ticket,display,world){const c=context(display,world);if(!ticket||ticket!==pending||ticket.state!==current||!c||c.gl!==ticket.c.gl||c.seq!==ticket.c.seq+1||!equal(c.extent,ticket.c.extent)||!equal(c.layout,ticket.c.layout)||
      !(renderer.info?.render?.triangles>0)||!equal(pose(ticket.camera),ticket.pose)){revoke();return false;}
      if(!sameCommandView(c,ticket.pose)){cancelPending();return false;}
      accepted=current;command=null;submitted=freeze({state:accepted,solution:accepted.solution,gl:c.gl,seq:c.seq,extent:freeze(c.extent.slice()),layout:freeze(c.layout.slice()),camera:ticket.camera,pose:ticket.pose,observation:false,interaction:false});pending=null;return true;}
   // Only the accepted current actual submitted state can start one command.
   // Model changes are provisional until the next shared frame really submits;
   // the control panel uses accepted, never an unseen candidate or fabricated result.
   function apply(ticket,action,value){
     if(!admittedScope(scope())||!ticket||receipt()!==ticket||current!==accepted)return false;
     const q=accepted,params=q.solution.params;let next=null;
     if(action==='dataset'){
       if(params.dataset===value||!Object.hasOwn(core.DATASETS,value))return false;
       const v=core.solve({...params,dataset:value});if(v?.ok)next=state(v);
     }else if(action==='reset'){
       const v=core.solve({dataset:params.dataset,missCost:3,blockCost:1});if(v?.ok)next=state(v);
     }else if(action==='select'){
       if(value===''){
         if(!q.revealed||q.selected===null)return false;
         next=state(q.solution,null,q.predicted,true);
       }else{
         if(q.selected===value||!q.solution.cases.some(c=>c.id===value))return false;
         next=state(q.solution,value,q.predicted,q.revealed);
       }
     }else if(action==='predict'){
       if(q.revealed||!['a','b'].includes(value)||q.predicted===value)return false;next=state(q.solution,q.selected,value,false);
     }else if(action==='reveal'){
       if(q.revealed)return false;next=state(q.solution,q.selected,q.predicted,true);
     }else if(action==='missCost'||action==='blockCost'){
       if(!q.revealed||!Number.isInteger(value)||value<1||value>5||params[action]===value)return false;
       const v=core.solve({...params,[action]:value});if(v?.ok)next=state(v,q.selected,q.predicted,true);
     }
     if(!next)return false;revoke();
     try{if(!updateModel(next))throw Error('original model rejected');current=next;if(!consistent())throw Error('original apparatus mismatch');command=freeze({gl:ticket.gl,extent:ticket.extent,layout:ticket.layout,pose:ticket.pose});return true;}
     catch(_){current=q;command=null;try{updateModel(q);}catch(__){}return false;}
   }
   function cancelPending(){revoke();command=null;if(current!==accepted){current=accepted;try{return updateModel(accepted)&&consistent();}catch(_){return false;}}return true;}
   function admit(station){if(dead||admitted||station?.stationId!=='information-reliability'||station.stage?.root!==holder||station.anchor!==anchor||station.door!==room.door)return false;admitted=station;revoke();return true;}
   function releaseStation(station){if(admitted!==station)return false;admitted=null;cancelPending();return true;}
   function dispose(){if(dead)return false;dead=true;admitted=null;command=null;revoke();const h=room.door;if(h===door)room.door=old;else if(h?.rects?.includes(footprint)&&h.toWorld===old.toWorld){room.door=freeze({...h,rects:freeze(h.rects.filter(x=>x!==footprint))});}cleanup();return true;}
   return freeze({holder,stand,carrier,model,anchor,door,footprint,wide,narrow,core,healthy,admit,releaseStation,prepare,present,apply,cancelPending,revoke,dispose,get solution(){return accepted.solution;},get state(){return accepted;},get modelState(){return current;},get awaiting(){return current!==accepted;},get submission(){return receipt();}});
 }catch(error){if(room.door===door)room.door=old;cleanup();throw error;}
}
return freeze({install});
});
