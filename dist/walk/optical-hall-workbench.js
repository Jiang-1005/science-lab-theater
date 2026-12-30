/* Same-table optical workbench mode, with the real original model and
 * dependency-injected hall owner. The hall retains its scene, renderer,
 * walker, existing prism session and the original stone table. */
(function(root,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceOpticalHallWorkbench=api;})(typeof globalThis==='object'?globalThis:this,function(){'use strict';
 const freeze=Object.freeze,clone=x=>JSON.parse(JSON.stringify(x)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),finite=Number.isFinite;
 const names={source:'光源',lens:'薄透镜',prism:'三棱镜',glass:'平行玻璃',mirror:'平面镜',screen:'光屏',slit:'狭缝'},presets={reflection:'平面镜反射',slab:'平行玻璃折射',tir:'全反射',focus:'会聚成像',dispersion:'三棱镜色散',workbench:'自由搭建'};
 const sizeLabels={source:'平行束宽度',lens:'镜片直径',prism:'棱边长度',glass:'玻璃长度',mirror:'镜面宽度',screen:'光屏宽度',slit:'挡板宽度'};
 const controls={angle:['朝向','°',-180,180],x:['X','cm',-24,24],y:['Y','cm',-16,16],size:['尺寸','cm',.5,22],f:['焦距','cm',-24,24],nm:['波长','nm',400,700],spread:['张角','°',0,110],index:['折射率 n₅₈₉','',1.01,2.15],dispersion:['色散系数','μm²',0,.025],thickness:['厚度','cm',.5,18],aperture:['缝宽','cm',0,22]};
 function keys(o){if(!o)return [];if(o.type==='source')return [...(o.mode==='fan'?['mode','angle','nm','size','spread']:['mode','angle']),'x','y'];if(o.type==='lens')return ['angle','size','f','x','y'];if(o.type==='prism')return ['angle','size','index','dispersion','x','y'];if(o.type==='glass')return ['angle','size','thickness','index','dispersion','x','y'];if(o.type==='slit')return ['angle','size','aperture','x','y'];return ['angle','size','x','y'];}
 function install({T,E,Factory,Support,sourceAssembly,observation,prism,makeCanvas,canEnter=()=>false,scope=()=>false,onDirty=()=>{},retireHost=()=>{},returnFocus=()=>{}}={}){
  const old=prism?.stage,stone=old?.root?.getObjectByName('continuous stone worktop'),parent=old?.root;
  if(!T||!E?.normalize||!Factory?.create||!Support?.mount||!stone||!parent||typeof makeCanvas!=='function')return null;
  const kept=new Set(['original-envelope grounded stage foot','original-envelope real steel table leg','physical base apron','optical bench lower timber apron','continuous stone worktop']);
  const originalChildren=parent.children.slice(),tableChildren=originalChildren.filter(o=>kept.has(o.name));if(tableChildren.length!==12)return null;
  const stage=Factory.create({T,E,sourceAssembly,observation,makeCanvas}),holder=new T.Group();holder.name='Hall optical workbench actual original model mount';holder.position.x=Support.shift;holder.scale.setScalar(Support.scale);parent.add(holder);
  try{if(!stage.attach(holder,{maxAnisotropy:4}))throw Error('model attach');parent.updateWorldMatrix(true,true);holder.position.y=new T.Box3().setFromObject(stone,true).max.y-new T.Box3().setFromObject(stage.board(),true).min.y;parent.updateWorldMatrix(true,true);}catch(_){stage.dispose();holder.removeFromParent();return null;}
  const support=Support.mount(T,parent,stone,stage,holder);if(!support){stage.dispose();holder.removeFromParent();return null;}
  let mode='prism',retired=false,session=null,oldVisibility=null,preset='reflection',model=E.normalize(E.presets.reflection()),selected=model.objects[1]?.id??model.objects[0]?.id??null,result=null,history=[],revision=0,receipt=null,press=null,nearId=null,nearMemo=null,ui=null,nearFace=null,nearOwner=null,nearCapture=null,nearProof=null,nearReading=null,nearMessage='';
  let highPartId=Math.max(0,...model.objects.map(o=>o.id)),operationMessage='',placementType=null,placementHint='',motionHint='',gridTrial=null,gridDraw=null;
  const chosen=()=>model.objects.find(o=>o.id===selected)??null;
  const active=()=>mode==='workbench'&&!retired;
  const fieldText=(o,k)=>{const v=o?.[k];if(k==='angle'&&o&&['glass','prism','slit','lens'].includes(o.type)&&finite(v)){for(let d=0;d<=15;d++){const n=Number(v.toFixed(d));if(((n%360+540)%360)-180===v)return String(n);}}return String(v??'');};
  const visible=()=>active()&&scope();
  const clear=()=>{receipt=null;nearMemo=null;retireReadCapture();nearProof=null;nearReading=null;nearMessage='';if(placementType||motionHint)operationMessage='';placementType=null;placementHint=motionHint='';gridTrial=gridDraw=null;revision++;};
  const invalidate=()=>{clear();retirePointer(true);refresh();};
  function drawModel(){operationMessage='';result=stage.apply(model,preset,selected);parent.updateWorldMatrix(true,true);clear();onDirty();refresh();return result;}
  try{drawModel();stage.setVisible(false);support.show(false);}catch(_){support.dispose();stage.dispose();holder.removeFromParent();return null;}
  // A new part can only be placed on the actual original printed worktop.
  // Track that one existing mesh's own complete main-view submission.
  // Do not borrow the ordinary scene's unrelated positive triangles.
  const placementGrid=stage.board()?.children.find(o=>o.isMesh&&o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters.width===E.bounds.maxX-E.bounds.minX&&o.geometry.parameters.height===E.bounds.maxY-E.bounds.minY);
  const oldGridBefore=placementGrid?.onBeforeRender,oldGridAfter=placementGrid?.onAfterRender;
  const wholeGrid=(g,m)=>g===placementGrid?.geometry&&m===placementGrid?.material&&g?.index?.count===6&&g.attributes?.position?.count===4&&g.drawRange.start===0&&g.drawRange.count>=6&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&m.opacity>0;
  function gridSurface(draw){
   try{
    const gl=draw.getContext(),canvas=draw.domElement,viewport=Array.from(gl.getParameter(gl.VIEWPORT)),mask=Array.from(gl.getParameter(gl.COLOR_WRITEMASK));
    if(!canvas||draw.getRenderTarget?.()||gl.getParameter(gl.FRAMEBUFFER_BINDING)||gl.getParameter(gl.SCISSOR_TEST)||mask.length!==4||mask.some(x=>x!==true)||viewport.length!==4||viewport[0]!==0||viewport[1]!==0||viewport[2]!==gl.drawingBufferWidth||viewport[3]!==gl.drawingBufferHeight||viewport[2]!==canvas.width||viewport[3]!==canvas.height||viewport[2]<=0||viewport[3]<=0)return null;
    return {gl,canvas,width:viewport[2],height:viewport[3]};
   }catch(_){return null;}
  }
  const gridStamp=()=>[placementGrid,placementGrid?.parent,placementGrid?.geometry,placementGrid?.geometry?.index,placementGrid?.geometry?.index?.version,placementGrid?.geometry?.attributes.position,placementGrid?.geometry?.attributes.position?.version,placementGrid?.material,placementGrid?.material?.map,placementGrid?.material?.map?.version,...(placementGrid?.matrixWorld.elements??[])];
  const stampMatches=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(placementGrid){
   placementGrid.onBeforeRender=function(draw,origin,camera,g,m,group){
    oldGridBefore?.call(this,draw,origin,camera,g,m,group);gridTrial=null;
    if(!placementType||!visible()||nearId!==null||!wholeGrid(g,m)||group!=null)return;
    const surface=gridSurface(draw),stats=draw.info?.render;
    if(!surface||!Number.isSafeInteger(stats?.frame)||!Number.isFinite(stats.triangles))return;
    gridTrial={draw,origin,camera,g,m,surface,frame:stats.frame,triangles:stats.triangles,stamp:gridStamp(),revision,stageRevision:stage.revision(),world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone()};
   };
   placementGrid.onAfterRender=function(draw,origin,camera,g,m,group){
    oldGridAfter?.call(this,draw,origin,camera,g,m,group);const q=gridTrial;gridTrial=null;if(!q)return;
    const surface=gridSurface(draw),stats=draw.info?.render;
    if(q&&surface&&surface.gl===q.surface.gl&&surface.canvas===q.surface.canvas&&surface.width===q.surface.width&&surface.height===q.surface.height&&q.draw===draw&&q.origin===origin&&q.camera===camera&&q.frame===stats?.frame&&stats.triangles===q.triangles+2&&q.g===g&&q.m===m&&wholeGrid(g,m)&&group==null&&q.revision===revision&&q.stageRevision===stage.revision()&&q.world.equals(camera.matrixWorld)&&q.lens.equals(camera.projectionMatrix)&&stampMatches(q.stamp,gridStamp()))gridDraw=q;
   };
  }
  const gridShown=()=>{for(let o=placementGrid;o;o=o.parent)if(!o.visible)return false;return !!placementGrid;};
  function gridActual(w){
   const q=gridDraw,surface=q&&gridSurface(w.renderer);
   return !!(q&&surface&&q.draw===w.renderer&&q.origin===w.scene&&q.camera===w.camera&&q.frame===w.frame&&q.surface.gl===w.gl&&surface.gl===w.gl&&q.surface.canvas===w.canvas&&surface.canvas===w.canvas&&q.surface.width===surface.width&&q.surface.height===surface.height&&q.revision===revision&&q.stageRevision===stage.revision()&&q.world.equals(w.camera.matrixWorld)&&q.lens.equals(w.camera.projectionMatrix)&&gridShown()&&wholeGrid(placementGrid.geometry,placementGrid.material)&&stampMatches(q.stamp,gridStamp())&&w.scene.getObjectById(placementGrid.id)===placementGrid);
  }
  function snapshots(){return {preset,model:clone(model),selected};}
  function push(s){history.push(s);if(history.length>40)history.shift();}
  function update(value,nextPreset=preset,id=selected,record=true){
   const next=E.normalize(value),nextId=next.objects.some(o=>o.id===id)?id:next.objects[0]?.id??null;
   if(equal(next,model)&&nextPreset===preset&&nextId===selected)return false;
   if(record)push(snapshots());model=next;preset=nextPreset;selected=nextId;highPartId=Math.max(highPartId,...next.objects.map(o=>o.id));
   if(nearId!==null&&!model.objects.some(o=>o.id===nearId&&o.type==='screen')){nearId=null;nearFace=nearOwner=null;}
   drawModel();return true;
  }
  function safe(p,door,r=.42){if(!p||door?.classify(p)!=='inside')return false;const q=support.rect;return !(p.x>q.minX-r&&p.x<q.maxX+r&&p.z>q.minZ-r&&p.z<q.maxZ+r);}
  function activeColliders(rects,bench){if(!active()||!Array.isArray(rects))return rects;if(!bench||!rects.some(q=>q===bench||equal(q,bench)))return [...rects,support.rect];return rects.map(q=>q===bench||equal(q,bench)?support.rect:q);}
  function begin({walker,door}={}){
   if(retired||active()||!prism.session||!prism.controls||!canEnter()||!door?.bench||!Array.isArray(door.rects)||!door.rects.some(q=>q===door.bench||equal(q,door.bench))||!safe(walker,door)||!originalChildren.every(o=>o.parent===parent))return false;
   retireHost();retirePointer(false);clear();session=prism.session;oldVisibility=new Map(originalChildren.map(o=>[o,o.visible]));
   try{old.deactivate();for(const o of originalChildren)if(!kept.has(o.name)&&o!==prism.anchor)o.visible=false;support.show(true);stage.setVisible(true);mode='workbench';drawModel();}
   catch(_){mode='prism';support.show(false);stage.setVisible(false);for(const [o,v] of oldVisibility)o.visible=v;old.update(session.getState());session=null;oldVisibility=null;return false;}
   prism.controls.setVisible(false);refresh();return true;
  }
  function end({restoreControls=true}={}){
   if(!active())return false;retirePointer(true);nearId=null;nearFace=nearOwner=null;clear();mode='prism';stage.setVisible(false);support.show(false);
   // The old teacher session and every original physical object stay the
   // same object. Retire the held workbench interaction before restoring.
   if(oldVisibility)for(const [o,v] of oldVisibility)o.visible=v;
   const prior=session;session=null;oldVisibility=null;parent.updateWorldMatrix(true,true);
   if(prior===prism.session){old.update(prior.getState());prism.controls?.update?.(prior.getState());if(restoreControls)prism.controls?.setVisible?.(true);}
   refresh();onDirty();return true;
  }
  function dispose(){if(retired)return;end({restoreControls:false});retired=true;ui?.disposeKey?.();if(placementGrid){placementGrid.onBeforeRender=oldGridBefore;placementGrid.onAfterRender=oldGridAfter;}support.dispose();stage.dispose();holder.removeFromParent();ui?.element.remove();}
  function surfaceKey(r){return r&&[r.left,r.top,r.width,r.height].join('|');}
  function frameInput(w){
   if(!w)return null;const {renderer,scene,camera,rect,gl,canvas,frame}=w;
   if(!visible()||!renderer||renderer.domElement!==canvas||!scene?.isScene||!camera?.isPerspectiveCamera||!gl||!rect||!(rect.width>0&&rect.height>0)||!Number.isSafeInteger(frame)||renderer.info?.render?.frame!==frame)return null;
   camera.updateMatrixWorld(true);return{revision,stageRevision:stage.revision(),renderer,scene,camera,rect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},gl,canvas,frame,world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),near:nearId};
  }
  function present(w){const f=frameInput(w);if(!f){receipt=null;retireReadCapture();nearProof=nearReading=null;refresh();return false;}receipt=f;
   if(nearId!==null)finishReadCapture(f);else{retireReadCapture();nearProof=nearReading=null;}
   refresh();return true;}
  function actual(w){const r=receipt,f=frameInput(w);return !!(r&&f&&r.revision===f.revision&&r.stageRevision===f.stageRevision&&r.renderer===f.renderer&&r.scene===f.scene&&r.camera===f.camera&&r.gl===f.gl&&r.canvas===f.canvas&&r.frame===f.frame&&r.near===f.near&&surfaceKey(r.rect)===surfaceKey(f.rect)&&r.world.equals(f.world)&&r.lens.equals(f.lens));}
  function applyField(key,value){const o=chosen();if(!o||!keys(o).includes(key)||!receipt||!visible())return false;
   if(key==='mode'){if(!['white','red','violet','fan'].includes(value))return false;}else{const c=controls[key];if(!c||!finite(value)||value<c[2]||value>c[3]||(key==='f'&&Math.abs(value)<1)||(key==='aperture'&&value>o.size))return false;if(o.type==='source'&&key==='size'&&E.sourceLaunches(o).every((v,_,a)=>v.p[0]===a[0].p[0]&&v.p[1]===a[0].p[1]))return false;}
   if(['x','y','angle'].includes(key))return commitRigid(o,{[key]:value},true);
   const next={...model,objects:model.objects.map(v=>v.id===o.id?{...v,[key]:value}:v)};
   if(['size','thickness'].includes(key)){
    const part=E.normalize(next).objects.find(v=>v.id===o.id);
    if(part&&part[key]!==o[key]){
     const bad=resizedStockConflict(o,part);if(bad)return blockedRigid(bad);
    }
   }
   return update(next);
  }
  // Check the actual original part meshes in bench-local coordinates. A
  // conservative convex envelope per actual model mesh, not an ideal optical line:
  // bases, glass, housings and controls all occupy real table space.
  // This is a virtual clearance policy, not a manufacturing tolerance.
  const fitEps=1e-7,clearance=.015;
  function footprint(group,base,ignore){
   base.updateWorldMatrix(true,true);
   const inverse=base.matrixWorld.clone().invert(),out=[];
   group.traverse(o=>{
    // Hidden or temporarily unpainted physical surfaces still reserve room.
    // Only the original non-physical selection ring is deliberately omitted.
    if(o===ignore||!o.isMesh||!o.geometry?.attributes.position)return;
    const a=o.geometry.attributes.position,mat=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld),v=new T.Vector3(),points=[];
    let minY=Infinity,maxY=-Infinity;
    for(let i=0;i<a.count;i++){
     v.fromBufferAttribute(a,i).applyMatrix4(mat);
     if(![v.x,v.y,v.z].every(finite))throw Error('invalid part geometry');
     minY=Math.min(minY,v.y);maxY=Math.max(maxY,v.y);points.push([v.x,v.z]);
    }
    if(!points.length)return;
    const box={minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minZ:Math.min(...points.map(p=>p[1])),maxZ:Math.max(...points.map(p=>p[1])),minY,maxY};
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),chain=seq=>{
     const h=[];
     for(const p of seq){
      if(h.length&&Math.hypot(p[0]-h.at(-1)[0],p[1]-h.at(-1)[1])<=fitEps)continue;
      while(h.length>1&&turn(h.at(-2),h.at(-1),p)<=fitEps)h.pop();
      h.push(p);
     }
     return h;
    };
    const lo=chain(points),hi=chain(points.slice().reverse()),hull=lo.length===1?lo:[...lo.slice(0,-1),...hi.slice(0,-1)];
    out.push({box,hull});
   });
   return out;
  }
  function occupied(a,b){
   const x=a.box,y=b.box;
   if(x.maxX+clearance<=y.minX||y.maxX+clearance<=x.minX||x.maxZ+clearance<=y.minZ||y.maxZ+clearance<=x.minZ||
      x.maxY+clearance<=y.minY||y.maxY+clearance<=x.minY)return false;
   // Separating axes from the real projected mesh envelopes. Include
   // line-shaped film edges as well as solid base footprints.
   for(const p of [a.hull,b.hull])for(let i=0;i<p.length;i++){
    const q=p[(i+1)%p.length],r=p[i],dx=q[0]-r[0],dz=q[1]-r[1],l=Math.hypot(dx,dz);
    if(l<=fitEps)continue;
    const ax=-dz/l,az=dx/l,va=a.hull.map(c=>ax*c[0]+az*c[1]),vb=b.hull.map(c=>ax*c[0]+az*c[1]);
    if(Math.max(...va)+clearance<=Math.min(...vb)||Math.max(...vb)+clearance<=Math.min(...va))return false;
   }
   return true;
  }
  function replacementFit(next,oldId){
   // Generate only the proposed part using the same real renderer-neutral
   // Factory and current optical scale. Nothing is mounted to the hall or
   // submitted and no measurement receipt can come from this preview.
   let preview=null;
   try{
    const temporary=new T.Group(),e=Support.envelope;
    preview=Factory.create({T,E,sourceAssembly,observation,makeCanvas});
    preview.attach(temporary,{maxAnisotropy:4});
    preview.apply(E.normalize({objects:[next]}),preset,next.id);
    const base=preview.root(),part=preview.shapes.get(next.id);
    if(!part?.g)return '器材未能装配';
    const proposed=footprint(part.g,base,part.ring);
    if(!proposed.length)return '器材未能装配';
    // Include actual outboard shoes created by the original model. The
    // native hall has a real fixed support-table envelope beyond its grid.
    const leaves=['optical-outboard-source-seats','optical-outboard-stock-seats'].flatMap(n=>{
     const g=base.getObjectByName(n);return g?footprint(g,base,null):[];
    });
    for(const {box:b} of [...proposed,...leaves]){
     if(holder.position.x+b.minX*holder.scale.x<e.minX-fitEps||holder.position.x+b.maxX*holder.scale.x>e.maxX+fitEps||
        holder.position.z+b.minZ*holder.scale.z<e.minZ-fitEps||holder.position.z+b.maxZ*holder.scale.z>e.maxZ+fitEps)return '原位超出台面支撑范围，先移动所选器材';
    }
    const actualRoot=stage.root();
    for(const o of model.objects){
     if(o.id===oldId)continue;
     const mounted=stage.shapes.get(o.id);
     if(!mounted?.g||mounted.g.parent!==actualRoot)return '等待真实器材';
     const neighbors=footprint(mounted.g,actualRoot,mounted.ring);
     if(!neighbors.length)return '等待真实器材';
     if(proposed.some(a=>neighbors.some(b=>occupied(a,b))))return '原位空间不足，邻近 '+names[o.type]+' '+o.id+'；先移开器材';
    }
    return '';
   }catch(_){return '器材未能装配，原位不变';}
   finally{preview?.dispose();}
  }
  // Existing parts can be moved freely on the printed grid. Only reject
  // a new, physically proven overlap of their real seated stock (not the
  // optical planes, ray tubes, selection rings or a whole-object envelope).
  // Exact adjacent/tangent stock and previously authored model states remain
  // usable. The tiny tolerance is in virtual model cm, not a real tolerance.
  const stockPenetration=.015,sectionEps=1e-7,footCache=new WeakMap();
  function supportStock(o,owner=stage){
   const part=owner.shapes.get(o.id),g=part?.g;
   if(!g||g.parent!==owner.root()||g.position.x!==o.x||g.position.z!==-o.y||g.position.y!==0||
      g.rotation.x!==0||g.rotation.z!==0||Math.abs(g.rotation.y-o.angle*rad)>1e-10||
      g.scale.x!==1||g.scale.z!==1||!(g.scale.y>0))return [];
   const feet=[part.supportFoot,...part.supportFeet].filter(Boolean);
   if(o.type==='source')g.traverse(m=>{if(m.isMesh&&['source-isolating-foot','source-base','source-satin-bed'].includes(m.name))feet.push(m);});
   return [...new Set(feet)].map(m=>stockMesh(m,g)).filter(Boolean);
  }
  function stockMesh(o,g){
   const geo=o.geometry,p=geo?.attributes?.position,i=geo?.index,m=o.material;
   const total=i?.count??p?.count;
   if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!['BoxGeometry','ExtrudeGeometry'].includes(geo?.type)||
      !p?.isBufferAttribute||p.itemSize!==3||p.normalized||p.array.length!==p.count*3||
      !Number.isSafeInteger(total)||total<=0||total%3||geo.drawRange.start!==0||geo.drawRange.count<total||
      (i&&(!i.isBufferAttribute||i.itemSize!==1||i.array.length!==i.count))||geo.morphAttributes?.position?.length||
      !m||Array.isArray(m)||m.transparent||m.opacity!==1||m.wireframe||!m.visible||!m.depthWrite)return null;
   const matrix=new T.Matrix4();
   let n=o;for(;n&&n!==g;n=n.parent){if(!n.visible||!n.matrixAutoUpdate)return null;n.updateMatrix();matrix.premultiply(n.matrix);}
   if(n!==g)return null;matrix.premultiply(new T.Matrix4().makeScale(g.scale.x,g.scale.y,g.scale.z));
   // The stock is normally immutable within rigid movement. Verify the
   // actual buffer contents (not a stale bounding-box or version only) before
   // reusing its precise local cross-section. Unknown geometry never blocks.
   const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,k)=>v===b[k]),old=footCache.get(o);
   if(old?.geo===geo&&old.position===p&&old.index===i&&old.matrix.equals(matrix)&&same(old.raw,p.array)&&(!i||same(old.indices,i.array)))return old;
   const vertices=[],v=new T.Vector3(),bounds=new T.Box3();
   for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k).applyMatrix4(matrix);if(![v.x,v.y,v.z].every(finite))return null;vertices.push(v.toArray());bounds.expandByPoint(v);}
   const indices=i?Array.from(i.array):Array.from({length:total},(_,j)=>j);
   if(indices.some(j=>!Number.isInteger(j)||j<0||j>=p.count)||bounds.isEmpty())return null;
   const value={geo,position:p,index:i,matrix,raw:p.array.slice(),indices,vertices,bounds,sections:new Map()};footCache.set(o,value);return value;
  }
  function stockSection(a,y){
   if(a.sections.has(y))return a.sections.get(y);
   const seal=v=>{if(a.sections.size>=48)a.sections.clear();a.sections.set(y,v);return v;},eps=sectionEps,points=[],segments=[];
   if(a.vertices.some(v=>Math.abs(v[1]-y)<=eps))return seal(null);
   for(let j=0;j<a.indices.length;j+=3){
    const tri=a.indices.slice(j,j+3).map(i=>a.vertices[i]),cuts=[];
    for(let k=0;k<3;k++){
     const u=tri[k],v=tri[(k+1)%3];
     if((u[1]<y)===(v[1]<y))continue;
     const t=(y-u[1])/(v[1]-u[1]);cuts.push([u[0]+t*(v[0]-u[0]),u[2]+t*(v[2]-u[2])]);
    }
    if(!cuts.length)continue;
    if(cuts.length!==2)return seal(null);
    if(Math.hypot(cuts[0][0]-cuts[1][0],cuts[0][1]-cuts[1][1])<=eps)continue;
    segments.push(cuts);points.push(...cuts);
   }
   if(segments.length<3)return seal(null);
   // Verify the actual triangle slice closes and its segments occupy exactly
   // the boundary of a convex polygon. A concave/holed/custom foot must not
   // be converted into a solid bounding hull.
   const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   function chain(q){const h=[];for(const p of q){if(h.length&&Math.hypot(p[0]-h.at(-1)[0],p[1]-h.at(-1)[1])<=eps)continue;while(h.length>1&&turn(h.at(-2),h.at(-1),p)<=eps*eps)h.pop();h.push(p);}return h;}
   const lo=chain(sorted),hi=chain(sorted.slice().reverse()),hull=[...lo.slice(0,-1),...hi.slice(0,-1)];
   if(hull.length<3)return seal(null);
   let perimeter=0,length=0;const degrees=[];
   function endpoint(p){let r=degrees.find(q=>Math.hypot(p[0]-q.p[0],p[1]-q.p[1])<=eps*4);if(!r){r={p,n:0};degrees.push(r);}r.n++;}
   const edges=hull.map((p,i)=>{const q=hull[(i+1)%hull.length],n=Math.hypot(q[0]-p[0],q[1]-p[1]);perimeter+=n;return [p,q,n];});
   const on=(p,[u,v,n])=>{if(n<=eps)return false;const dx=v[0]-u[0],dz=v[1]-u[1],s=((p[0]-u[0])*dx+(p[1]-u[1])*dz)/(n*n);return Math.abs(turn(u,v,p))/n<=eps*4&&s>=-eps&&s<=1+eps;};
   for(const [p,q] of segments){endpoint(p);endpoint(q);length+=Math.hypot(p[0]-q[0],p[1]-q[1]);if(!edges.some(e=>on(p,e)&&on(q,e)))return seal(null);}
   if(degrees.some(q=>q.n!==2)||Math.abs(length-perimeter)>eps*40*Math.max(1,perimeter))return seal(null);
   return seal(hull);
  }
  function stockAt(points,o){
   const a=o.angle*rad,c=Math.cos(a),s=Math.sin(a);
   return points.map(([x,z])=>[o.x+c*x+s*z,-o.y-s*x+c*z]);
  }
  function stockBox(a,o){const {min,max}=a.bounds,p=stockAt([[min.x,min.z],[min.x,max.z],[max.x,min.z],[max.x,max.z]],o);
   return [Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];}
  function stockOverlap(a,pose,b,other){
   const x=stockBox(a,pose),z=stockBox(b,other),cut=stockPenetration;
   if(x[1]-z[0]<=cut||z[1]-x[0]<=cut||x[3]-z[2]<=cut||z[3]-x[2]<=cut)return 0;
   const low=Math.max(a.bounds.min.y,b.bounds.min.y),high=Math.min(a.bounds.max.y,b.bounds.max.y);
   if(high-low<=cut)return 0;
   // Slice through a common interior plane, avoiding coincident vertex
   // layers. Positive penetration in every axis is an actual shared area
   // in solid stock at this height, not a plan-view projection.
   let pa=null,pb=null;
   for(const f of [.537,.413,.631,.293,.769]){
    const y=low+(high-low)*f;pa=stockSection(a,y);pb=stockSection(b,y);if(pa&&pb)break;
   }
   if(!pa||!pb)return 0;
   const p=stockAt(pa,pose),q=stockAt(pb,other);let depth=Infinity;
   for(const poly of [p,q])for(let j=0;j<poly.length;j++){
    const [u,v]=poly[j],w=poly[(j+1)%poly.length],dx=w[0]-u,dz=w[1]-v,n=Math.hypot(dx,dz);
    if(n<=sectionEps)continue;const ax=-dz/n,az=dx/n;
    const pp=p.map(v=>ax*v[0]+az*v[1]),qq=q.map(v=>ax*v[0]+az*v[1]),overlap=Math.min(Math.max(...pp),Math.max(...qq))-Math.max(Math.min(...pp),Math.min(...qq));
    if(overlap<=cut)return 0;depth=Math.min(depth,overlap);
   }
   return Number.isFinite(depth)?depth:0;
  }
  function rigidStockConflict(old,next){
   if(old.x===next.x&&old.y===next.y&&old.angle===next.angle)return '';
   const feet=supportStock(old);if(!feet.length)return '';
   for(const other of model.objects){
    if(other.id===old.id)continue;const neighbors=supportStock(other);
    for(const f of feet)for(const s of neighbors){
     const proposed=stockOverlap(f,next,s,other);
     if(proposed>stockPenetration&&proposed>stockOverlap(f,old,s,other)+sectionEps*8)return '支座相碰：'+names[other.type]+' '+other.id+'，保留原位置';
    }
   }
   return '';
  }
  function resizedStockConflict(old,next){
   // A dimension edit rebuilds the physical stock. Compare the existing
   // proven closed support sections with a detached original-model part.
   // Existing authored overlaps (e.g. the source inside TIR glass) are
   // not newly disallowed; only increased proven penetration is blocked.
   const original=supportStock(old);
   if(!original.length||model.objects.length<2)return '';
   const peers=model.objects.filter(o=>o.id!==old.id).map(o=>({o,feet:supportStock(o)})).filter(p=>p.feet.length);
   if(!peers.length)return '';
   let preview=null;
   try{
    preview=Factory.create({T,E,sourceAssembly,observation,makeCanvas});
    if(!preview.attach(new T.Group(),{maxAnisotropy:4}))return '';
    preview.apply(E.normalize({objects:[next]}),preset,next.id);
    const proposed=supportStock(next,preview);if(!proposed.length)return '';
    const depth=(items,pose,peer)=>{let max=0;for(const f of items)for(const g of peer.feet)max=Math.max(max,stockOverlap(f,pose,g,peer.o));return max;};
    for(const peer of peers){
     const after=depth(proposed,next,peer);
     if(after>stockPenetration&&after>depth(original,old,peer)+sectionEps*8)return '支座相碰：'+names[peer.o.type]+' '+peer.o.id+'，保留原尺寸';
    }
    return '';
   }catch(_){return '';}
   finally{preview?.dispose();}
  }
  function blockedRigid(message){motionHint=message;operationMessage=message;refresh();return false;}
  function commitRigid(o,fields,record){
   const next=E.normalize({...model,objects:model.objects.map(v=>v.id===o.id?{...v,...fields}:v)}),part=next.objects.find(v=>v.id===o.id);
   if(!part)return false;
   const bad=rigidStockConflict(o,part);if(bad)return blockedRigid(bad);
   if(motionHint){motionHint='';operationMessage='';refresh();}
   return update(next,preset,o.id,record);
  }
  function replacePart(type){
   const old=chosen();
   if(!old||!Object.hasOwn(names,type)||old.type===type)return false;
   const id=highPartId+1;
   if(!Number.isSafeInteger(id))return false;
   const next=E.normalize({objects:[{type,id,x:old.x,y:old.y,angle:old.angle}]}).objects[0];
   const reject=replacementFit(next,old.id);
   if(reject){operationMessage=reject;refresh();return false;}
   if(!update({...model,objects:model.objects.map(o=>o.id===old.id?next:o)},preset,id))return false;
   operationMessage='已在原位换成 '+names[type];if(type==='screen')ui?.focusScreen(id);refresh();return true;
  }
  function command(action,value,w){
   if(!actual(w)||!visible()||press||nearId!==null)return false;
   if(action==='preset'&&Object.hasOwn(presets,value)){const m=value==='workbench'?E.normalize({objects:[]}):E.normalize(E.presets[value]());return update(m,value,m.objects[1]?.id??m.objects[0]?.id??null);}
   if(action==='select'&&model.objects.some(o=>o.id===+value))return update(model,preset,+value,false);
   if(action==='field')return applyField(value?.key,value?.value);
   if(action==='add'&&Object.hasOwn(names,value)&&model.objects.length<E.limits.objects&&placementGrid){motionHint='';placementType=value;placementHint='';gridTrial=gridDraw=null;operationMessage='点台面空位放置 '+names[value];onDirty();refresh();return true;}
   if(action==='cancel-add'&&placementType){placementType=null;placementHint='';gridTrial=gridDraw=null;operationMessage='已取消放置';refresh();return true;}
   if(action==='replace'){if(placementType){placementType=null;placementHint='';gridTrial=gridDraw=null;operationMessage='';}return replacePart(value);}
   if(action==='delete'&&chosen())return update({...model,objects:model.objects.filter(o=>o.id!==selected)});
   if(action==='undo'&&history.length){const h=history.pop();return update(h.model,h.preset,h.selected,false);}
   if(action==='reset'){const m=preset==='workbench'?E.normalize({objects:[]}):E.normalize(E.presets[preset]());return update(m,preset,m.objects[1]?.id??m.objects[0]?.id??null);}
   return false;
  }
  const ray=new T.Raycaster(),native=stage.root(),rad=Math.PI/180;
  const point=(e,w)=>{const r=w?.rect;if(!r||!finite(e.clientX)||!finite(e.clientY)||e.clientX<r.left||e.clientX>=r.left+r.width||e.clientY<r.top||e.clientY>=r.top+r.height)return null;ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),w.camera);const d=ray.ray.direction.dot(w.camera.getWorldDirection(new T.Vector3()));if(!(d>0))return null;ray.near=w.camera.near/d;ray.far=w.camera.far/d;return ray;};
  const beneath=(o,g)=>{for(let n=o;n;n=n.parent)if(n===g)return true;return false;};
  function placementAt(cast,w){
   if(!placementGrid||!gridActual(w))return {blocked:true,hint:'等待台面画面',message:'等待实际台面画面'};
   const hit=cast.intersectObject(placementGrid,false)[0];
   if(!hit)return null;
   // Compare the actual worktop first hit with every actual native part
   // (including transparent glass), the board and its original extensions,
   // and the hall's opaque scene, not ideal optical rays or the selection ring.
   const solids=new Set(),r=stage.root(),board=stage.board(),rings=new Set([...stage.shapes.values()].map(q=>q.ring));
   const materialOK=(m,opaque=false)=>m&&m.visible!==false&&m.colorWrite!==false&&m.opacity>0&&(!opaque||!m.transparent&&m.depthWrite!==false);
   const collect=(g,opaque=false,skipNative=false)=>g?.traverseVisible(o=>{
    if(!o.isMesh||o===placementGrid||rings.has(o)||skipNative&&beneath(o,r))return;
    if((Array.isArray(o.material)?o.material:[o.material]).some(m=>materialOK(m,opaque)))solids.add(o);
   });
   collect(board);for(const name of ['optical-outboard-source-seats','optical-outboard-stock-seats'])collect(r.getObjectByName(name));
   for(const q of stage.shapes.values())collect(q.g);
   collect(w.scene,true,true);
   const oldFar=cast.far;
   try{
    cast.far=Math.min(oldFar,hit.distance-1e-6);
    if(cast.intersectObjects([...solids],false).some(v=>materialOK(Array.isArray(v.object.material)?v.object.material[v.face?.materialIndex??0]:v.object.material)))return {blocked:true,hint:'此处被挡，换个空位',message:'这里已有器材或被挡住，请点台面空位'};
   }finally{cast.far=oldFar;}
   const p=native.worldToLocal(hit.point.clone()),x=p.x,y=-p.z;
   if(!finite(x)||!finite(y)||x<E.bounds.minX-fitEps||x>E.bounds.maxX+fitEps||y<E.bounds.minY-fitEps||y>E.bounds.maxY+fitEps)return {blocked:true,hint:'点网格内空位',message:'请选择台面网格内的位置'};
   return {x,y};
  }
  function placePart(p){
   const type=placementType,id=highPartId+1;if(!type||!Number.isSafeInteger(id)||model.objects.length>=E.limits.objects)return false;
   const next=E.normalize({objects:[{type,id,x:p.x,y:p.y}]}).objects[0],reject=replacementFit(next,null);
   if(reject){operationMessage=reject.replace('原位','此处');placementHint=reject.includes('空间不足')?'空间不足，换个空位':'无法放置，换个空位';refresh();return false;}
   if(!update({...model,objects:[...model.objects,next]},preset,id))return false;
   operationMessage='已放置 '+names[type];if(type==='screen')ui?.focusScreen(id);refresh();return true;
  }
  function startPlace(e,w,capture,cast){
   const where=placementAt(cast,w);
   // A pointer outside the grid remains an ordinary camera gesture.
   if(!where){placementHint='点网格内空位';refresh();return false;}
   if(where.blocked){operationMessage=where.message;placementHint=where.hint;refresh();return true;}
   try{capture.setPointerCapture(e.pointerId);}catch(_){return false;}if(!capture.hasPointerCapture?.(e.pointerId))return false;
   press={id:e.pointerId,device:e.pointerType,time:e.timeStamp,kind:'place',type:placementType,scene:w.scene,canvas:w.canvas,revision,stageRevision:stage.revision(),start:[e.clientX,e.clientY],moved:false,world:receipt.world.clone(),lens:receipt.lens.clone(),rect:surfaceKey(w.rect),renderer:w.renderer,gl:w.gl,camera:w.camera,capture,changed:false};refresh();return true;
  }
  function placeSamples(p,e,release){
   let samples=[];try{samples=typeof e.getCoalescedEvents==='function'?Array.from(e.getCoalescedEvents()):[];}catch(_){return false;}
   let t=p.time;
   for(const s of [...samples,e]){
    const outer=s===e,up=outer&&release;
    if(!s||!sameEvent(p,s)||s.timeStamp<t||s.timeStamp>e.timeStamp||!finite(s.clientX)||!finite(s.clientY)||(up?s.button!==0||s.buttons!==0:s.buttons!==1||s.button!==-1&&s.button!==0))return false;
    t=s.timeStamp;if(Math.hypot(s.clientX-p.start[0],s.clientY-p.start[1])>5)p.moved=true;
   }
   return true;
  }
  function movePlace(p,e,w,release){
   if(placementType!==p.type||revision!==p.revision||stage.revision()!==p.stageRevision||w.scene!==p.scene||w.canvas!==p.canvas){retirePointer(false);return true;}
   // Movement is a cancelled placement, not a model drag. Never commit a
   // tap whose down/up are from different points or an unsubmitted frame.
   if(!release)return true;
   if(p.moved){operationMessage='请轻点空台面放置，拖动未添加';placementHint='轻点空台面';refresh();return true;}
   const cast=point(e,w),where=cast?placementAt(cast,w):null;
   if(!where||where.blocked){operationMessage=where?.message??'请选择台面空位';placementHint=where?.hint??'点网格内空位';refresh();return true;}
   placePart(where);return true;
  }
  const sameEvent=(p,e)=>e.pointerId===p.id&&e.pointerType===p.device&&e.isPrimary===true&&finite(e.timeStamp)&&e.timeStamp>=p.time&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
  function pointerDown(e,w,capture){if(!actual(w)||nearId!==null||press||!e.isPrimary||e.button!==0||e.buttons!==1||!finite(e.timeStamp)||!finite(e.pointerId)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return false;const cast=point(e,w);if(!cast)return false;
   if(placementType)return startPlace(e,w,capture,cast);
   const hit=stage.pick(cast,{opaqueRoots:[w.scene]});if(!hit||!stage.currentPick(hit))return false;
   const o=model.objects.find(o=>o.id===hit.id),part=stage.shapes.get(hit.id);if(!o||!part)return false;
   if(motionHint){motionHint='';operationMessage='';}
   const local=native.worldToLocal(hit.point.clone()),level=local.y,plane=new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0,1,0).transformDirection(native.matrixWorld),hit.point.clone());
   const kind=part.slitGrips.has(hit.object)?'aperture':part.turnTargets.includes(hit.object)?'angle':'move',at={x:local.x,y:-local.z},side=part.slitGrips.get(hit.object),world=receipt.world.clone(),lens=receipt.lens.clone();
   try{capture.setPointerCapture(e.pointerId);}catch(_){return false;}if(!capture.hasPointerCapture?.(e.pointerId))return false;
   press={id:e.pointerId,device:e.pointerType,time:e.timeStamp,part:o.id,origin:clone(o),snapshot:snapshots(),plane,at,level,kind,side,world,lens,rect:surfaceKey(w.rect),renderer:w.renderer,gl:w.gl,camera:w.camera,capture,changed:false};
   if(selected!==o.id)update(model,preset,o.id,false);refresh();return true;
  }
  function retirePointer(record=true){const p=press;press=null;if(!p)return false;if(record&&p.changed)push(p.snapshot);try{if(p.capture.hasPointerCapture?.(p.id))p.capture.releasePointerCapture(p.id);}catch(_){}refresh();return true;}
  // A new pointer-down is a competing contact even outside the apparatus
  // viewport. The older grab cannot authorize scientific motion after it.
  // Ignore delayed/duplicate contact notices; keep any already legal move.
  function competing(e){const p=press;if(!p||!finite(e?.pointerId)||e.pointerId===p.id||!finite(e.timeStamp)||e.timeStamp<p.time)return false;return retirePointer(true);}
  function pointerMove(e,w,release=false){const p=press;if(!p||e.pointerId!==p.id)return false;
   // A delayed event cannot retire or change the newer physical contact.
   if(finite(e.timeStamp)&&e.timeStamp<p.time)return true;
   // Once the current contact becomes a chord, modified or no longer
   // primary, its old grab no longer owns another scientific move. Retain
   // the last genuinely submitted model (and its single undo transaction).
   if(!sameEvent(p,e)||(release?(e.button!==0||e.buttons!==0):(e.buttons!==1||e.button!==-1&&e.button!==0))){retirePointer(true);return true;}
   const same=w&&w.renderer===p.renderer&&w.gl===p.gl&&w.camera===p.camera&&surfaceKey(w.rect)===p.rect&&w.camera.matrixWorld.equals(p.world)&&w.camera.projectionMatrix.equals(p.lens);
   if(!visible()||!p.capture.hasPointerCapture?.(p.id)||!same){retirePointer(true);return true;}
   if(p.kind==='place'){
    if(!placeSamples(p,e,release)||!actual(w)||!gridActual(w)){retirePointer(false);operationMessage='放置已取消，请重新点台面';placementHint='请重新点空位';refresh();return true;}
    p.time=e.timeStamp;return movePlace(p,e,w,release);
   }
   if(!actual(w))return true; // no unpresented intervening native state may be moved again
   p.time=e.timeStamp;const cast=point(e,w),v=cast?.ray.intersectPlane(p.plane,new T.Vector3());if(!v)return true;
   const q=native.worldToLocal(v),dx=q.x-p.at.x,dy=-q.z-p.at.y,o=p.origin;let fields;
   if(p.kind==='aperture'){const a=o.angle*rad,d=-Math.sin(a)*dx+Math.cos(a)*dy;fields={aperture:Math.min(o.size,Math.max(0,o.aperture+p.side*2*d))};}
   else if(p.kind==='angle'){const a=Math.atan2(p.at.y-o.y,p.at.x-o.x),b=Math.atan2(-q.z-o.y,q.x-o.x);fields={angle:o.angle+Math.atan2(Math.sin(b-a),Math.cos(b-a))/rad};}
   else fields={x:Math.max(E.bounds.minX,Math.min(E.bounds.maxX,o.x+dx)),y:Math.max(E.bounds.minY,Math.min(E.bounds.maxY,o.y+dy))};
   const current=model.objects.find(v=>v.id===o.id);if(!current){retirePointer(true);return true;}
   const changed=p.kind==='aperture'?update({...model,objects:model.objects.map(v=>v.id===o.id?{...v,...fields}:v)},preset,o.id,false):commitRigid(current,fields,false);
   if(changed)p.changed=true;
   return true;
  }
  function pointerEnd(e,w,type){if(!press||e.pointerId!==press.id)return false;if(type==='lostpointercapture'&&press.capture.hasPointerCapture?.(press.id))return true;if(type==='pointerup'&&sameEvent(press,e))pointerMove(e,w,true);retirePointer(true);return true;}
  function near(w,id){if(!actual(w)||press||!visible())return null;const target=+id;if(!model.objects.some(o=>o.id===target&&o.type==='screen'))return null;return stage.nearReceiver(w.camera,{id:target,width:w.rect.width,height:w.rect.height,opaqueRoots:[w.scene],inside:p=>prism.door.classify(p)==='inside'});}
  function rememberNear(proposal,camera,rect,scene){
   if(!proposal)return null;parent.updateWorldMatrix(true,true);nearMemo={proposal,id:nearId,stageRevision:stage.revision(),scene,width:rect.width,height:rect.height,far:camera.far,root:parent.matrixWorld.clone(),support:support.root.matrixWorld.clone()};return proposal;
  }
  function requestNear(id,w){if(nearId!==null)return leaveNear();const proposal=near(w,id);if(!proposal)return false;
   const face=faceAt(+id,proposal);if(!face)return false;
   nearId=+id;nearFace=face.name;nearOwner=freeze({renderer:w.renderer,scene:w.scene,gl:w.gl,canvas:w.canvas});invalidate();rememberNear(proposal,w.camera,w.rect,w.scene);onDirty();return true;}
  function closeView({camera,rect,scene}={}){
   if(nearId===null||!visible()||!camera||!rect||!scene)return null;parent.updateWorldMatrix(true,true);
   const m=nearMemo;const proposal=m&&m.id===nearId&&m.stageRevision===stage.revision()&&m.scene===scene&&m.width===rect.width&&m.height===rect.height&&m.far===camera.far&&m.root.equals(parent.matrixWorld)&&m.support.equals(support.root.matrixWorld)&&support.root.visible?m.proposal:
     rememberNear(stage.nearReceiver(camera,{id:nearId,width:rect.width,height:rect.height,opaqueRoots:[scene],inside:p=>prism.door.classify(p)==='inside',faceName:nearFace}),camera,rect,scene);
   if(proposal)armReadCapture(proposal,scene);return proposal;
  }
  function leaveNear(){if(nearId===null)return false;nearId=null;nearFace=nearOwner=null;invalidate();onDirty();return true;}
  // Read the actual receiving plane selected by the original physical
  // camera proposal, not a screen-space colour chart or the opposite side.
  const V=(a=0,b=0,z=0)=>new T.Vector3(a,b,z),shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return !!o;},
   norm=o=>stage.receiverSurfaceNormal(o),
   centre=o=>{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();return o.localToWorld(o.geometry.boundingBox.getCenter(V()));};
  function faceAt(id,p){const r=stage.receiver(id);if(!r||!p?.position)return null;parent.updateWorldMatrix(true,true);const eye=V(...p.position);
   const faces=r.faces.filter(f=>{const n=norm(f);return shown(f)&&n&&eye.clone().sub(centre(f)).dot(n)>0;});return faces.length===1?faces[0]:null;}
  function faceParts(id,name){const r=stage.receiver(id);if(!r)return null;const face=r.faces.find(f=>f.name===name&&shown(f));if(!face)return null;
   const n=norm(face),c=centre(face);if(!n)return null;const marks=r.spots.filter(m=>shown(m)&&norm(m)?.dot(n)>.90&&centre(m).sub(c).dot(n)>-1e-5);
   const ruler=stage.shapes.get(id)?.g.children.find(o=>o.receiverRulerTexture&&shown(o)&&norm(o)?.dot(n)>.90);return {face,marks,ruler};}
  function otherNearFace(){const r=stage.receiver(nearId);if(!r)return null;const other=r.faces.find(f=>f.name!==nearFace),parts=other&&faceParts(nearId,other.name);return parts?.marks.length?other.name:null;}
  function retireReadCapture(){const a=nearCapture;nearCapture=null;if(!a)return;for(const x of a.hooks)if(x.o.onAfterRender===x.hook)x.o.onAfterRender=x.old;}
  const posStamp=o=>[o,o.parent,o.geometry,o.geometry?.attributes?.position?.version,o.geometry?.attributes?.normal?.version,o.geometry?.index?.version,o.material,o.material?.map,o.material?.map?.version,...o.matrixWorld.elements];
  const sameStamp=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  function armReadCapture(proposal,scene){
   retireReadCapture();const host=nearOwner,parts=faceParts(nearId,nearFace),seq=host?.renderer?.info?.render?.frame;
   if(!host||host.scene!==scene||!parts?.marks.length||!parts.ruler||!Number.isSafeInteger(seq)||faceAt(nearId,proposal)!==parts.face)return;
   const objects=[parts.face,parts.ruler,...parts.marks];const a={host,parts,proposal,before:seq,stageRevision:stage.revision(),revision,objects,stamps:objects.map(posStamp),hooks:[],seen:new Map()};
   for(const o of objects){const old=o.onAfterRender,hook=function(draw,origin,cam,...extra){
     old?.call(this,draw,origin,cam,...extra);if(nearCapture===a&&draw===host.renderer&&origin===host.scene&&shown(o))a.seen.set(o,cam);
    };a.hooks.push({o,old,hook});o.onAfterRender=hook;}nearCapture=a;
  }
  function cameraPoseMatches(camera,p,rect){
   if(!camera?.isPerspectiveCamera||!p||!rect)return false;
   const q=camera.clone();q.position.fromArray(p.position);q.up.fromArray(p.up);q.fov=p.fov;q.aspect=rect.width/rect.height;q.near=p.near;q.far=p.far;q.clearViewOffset();q.lookAt(V(...p.target));q.updateMatrixWorld(true);q.updateProjectionMatrix();
   const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-9);
   return same(camera.matrixWorld.elements,q.matrixWorld.elements)&&same(camera.projectionMatrix.elements,q.projectionMatrix.elements);
  }
  function finishReadCapture(f){
   const a=nearCapture;retireReadCapture();const r=receipt;
   const ok=a&&r===f&&a.revision===revision&&a.stageRevision===stage.revision()&&a.host===nearOwner&&f.renderer===a.host.renderer&&f.scene===a.host.scene&&f.gl===a.host.gl&&f.canvas===a.host.canvas&&f.frame===a.before+1&&
     cameraPoseMatches(f.camera,a.proposal,f.rect)&&a.objects.every((o,i)=>a.seen.get(o)===f.camera&&shown(o)&&sameStamp(posStamp(o),a.stamps[i]));
   if(!ok){nearProof=nearReading=null;return;}
   if(nearReading&&(nearReading.face!==nearFace||nearReading.stageRevision!==a.stageRevision||!nearReading.world.equals(f.world)||!nearReading.lens.equals(f.lens)||surfaceKey(nearReading.rect)!==surfaceKey(f.rect)))nearReading=null;
   nearProof={...a,frame:f.frame,camera:f.camera};
  }
  function turnNear(w){
   if(!actual(w)||nearId===null||!nearProof||nearProof.frame!==w.frame)return false;
   const other=otherNearFace();if(!other)return false;
   const proposal=stage.nearReceiver(w.camera,{id:nearId,width:w.rect.width,height:w.rect.height,opaqueRoots:[w.scene],inside:p=>prism.door.classify(p)==='inside',faceName:other});
   if(!proposal||faceAt(nearId,proposal)?.name!==other){nearReading=null;nearMessage='另一面不可见';refresh();return false;}
   nearFace=other;invalidate();rememberNear(proposal,w.camera,w.rect,w.scene);onDirty();return true;
  }
  function pictureRows(parts){
   const screen=model.objects.find(o=>o.id===nearId&&o.type==='screen');if(!screen)return null;
   const {u}=stage.directions(screen),tolerance=32*Number.EPSILON*Math.max(1,...Object.values(E.bounds).map(Math.abs)),native=stage.root();
   const painted=stage.receiverSurfaceMarks(result).filter(v=>v.h.id===nearId);
   const faceDirection=norm(parts.face),used=new Set(),rows=[];if(!faceDirection)return null;
   // Retain all original wavelength samples of a coincident mark. Never
   // infer brightness, multiply a ray, or combine opposite incident faces.
   const candidates=(result.rays||[]).flatMap((r,index)=>{
     const h=r.segments.at(-1);if(h?.event!=='screen'||h.id!==nearId)return[];
     const facing=Math.sign((h.a[0]-h.b[0])*u[0]+(h.a[1]-h.b[1])*u[1]);return facing?[{r,h,index,facing}]:[];
   });
   for(const mark of parts.marks){
     const worldLocal=native.worldToLocal(mark.getWorldPosition(V())),pos=mark.position,meta=mark.userData;
     // The original flare layer is an untransformed child of the model.
     // Use the exact solver-authored anchor for coincidence (avoid world
     // coordinate cancellation); the actual world transform must agree.
     if(mark.parent?.parent!==native||mark.parent.position.lengthSq()!==0||mark.parent.quaternion.x!==0||mark.parent.quaternion.y!==0||mark.parent.quaternion.z!==0||mark.parent.quaternion.w!==1||mark.parent.scale.x!==1||mark.parent.scale.y!==1||mark.parent.scale.z!==1||worldLocal.distanceTo(pos)>1e-8||meta.screen!==nearId||!(norm(mark)?.dot(faceDirection)>=.90))return null;
     const matches=painted.filter(v=>Math.abs(pos.x-v.h.b[0])<=tolerance*4&&Math.abs(pos.z+v.h.b[1])<=tolerance*4&&
       (v.mixed?meta.source===null&&equal(meta.mixed,v.mixed):meta.source===v.r.source&&(v.white?meta.nm===null&&equal(meta.wavelengths,v.waves):meta.nm===v.r.nm))&&
       V(u[0],0,-u[1]).multiplyScalar(v.facing).transformDirection(native.matrixWorld).dot(faceDirection)>.90);
     if(matches.length!==1)return null;const p=matches[0],lamps=p.mixed?.sources??null;
     const all=candidates.filter(v=>v.facing===p.facing&&Math.abs(v.h.offset-p.h.offset)<=tolerance&&
        (lamps?lamps.some(l=>l.id===v.r.source&&l.waves.includes(v.r.nm)):v.r.source===p.r.source&&(p.white?p.waves.includes(v.r.nm):v.r.nm===p.r.nm)));
     if(!all.length||all.some(v=>used.has(v.index)))return null;
     for(const a of all){used.add(a.index);rows.push(freeze({spotId:mark.id,source:a.r.source,nm:a.r.nm,offsetCm:a.h.offset,point:freeze(a.h.b.slice()),face:parts.face.name,illustration:p.mixed?'mixed':p.white?'white':'single'}));}
   }
   return freeze(rows.sort((a,b)=>a.offsetCm-b.offsetCm||a.source-b.source||a.nm-b.nm));
  }
  function readableLayout(parts,q,w){
   // No new dock may cover the actual point or the original signed print.
   // Check real DOM boxes, not guessed CSS or a fabricated ruler preview.
   const el=ui?.element,d=el?.ownerDocument,r=w.rect;
   if(!el||!d||el.hidden||typeof el.getBoundingClientRect!=='function')return false;
   const boxes=[el,d.querySelector?.('.topbar')].filter(n=>n&&!n.hidden).map(n=>n.getBoundingClientRect()).filter(b=>b&&finite(b.left)&&finite(b.top)&&b.width>0&&b.height>0);
   if(!boxes.length)return false;
   const xy=v=>{const p=v.clone().project(w.camera);return [r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2];};
   const clearBox=(x0,y0,x1,y1)=>[x0,y0,x1,y1].every(finite)&&!boxes.some(b=>x1+1>=b.left&&x0-1<=b.left+b.width&&y1+1>=b.top&&y0-1<=b.top+b.height);
   for(const m of parts.marks){const a=m.geometry.attributes.position,ps=[];for(let i=0;i<a.count;i++)ps.push(xy(m.localToWorld(V().fromBufferAttribute(a,i))));if(!ps.length||!clearBox(Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))))return false;}
   const ruler=parts.ruler,image=ruler?.receiverRulerTexture?.image,geo=ruler?.geometry?.parameters;
   if(q.labelPixels.length&&(!image||!geo||!ruler.userData?.ticks))return false;
   const toWorld=(x,y)=>ruler.localToWorld(V((x/image.width-.5)*geo.width,(.5-y/image.height)*geo.height,0));
   for(const v of q.labelPixels){
    const tick=ruler.userData.ticks.find(t=>t.label===v.label&&t.offsetCm===v.offsetCm);if(!tick)return false;
    const p=xy(toWorld(tick.pixelX,62)),s=xy(toWorld(tick.pixelX,image.height*(133/188))),t=xy(toWorld(tick.pixelX,image.height*(181/188)));
    if(!clearBox(p[0]-v.pixels[0]/2,p[1]-v.pixels[1]/2,p[0]+v.pixels[0]/2,p[1]+v.pixels[1]/2)||!clearBox(Math.min(s[0],t[0]),Math.min(s[1],t[1]),Math.max(s[0],t[0]),Math.max(s[1],t[1])))return false;
   }
   return true;
  }
  function readNear(w){
   nearMessage='';nearReading=null;
   if(!actual(w)||nearId===null||!nearProof||nearProof.frame!==w.frame||nearProof.camera!==w.camera){nearMessage='等待实际光屏画面';refresh();return false;}
   const p=nearProof;
   // Re-run the original complete physical film/mark/ink ray proof at the
   // actual current pose. A new obstruction may find another feasible
   // camera, but that camera has not been submitted: refuse this reading.
   const q=stage.nearReceiver(w.camera,{id:nearId,width:w.rect.width,height:w.rect.height,opaqueRoots:[w.scene],inside:v=>prism.door.classify(v)==='inside',faceName:nearFace});
   if(!q||!cameraPoseMatches(w.camera,q,w.rect)||!actual(w)||!p.objects.every((o,i)=>shown(o)&&sameStamp(posStamp(o),p.stamps[i]))){nearMessage='当前受光面被遮挡或尚未显示';refresh();return false;}
   if(!readableLayout(p.parts,q,w)){nearMessage='读数区域被界面遮住';refresh();return false;}
   const rows=pictureRows(p.parts);if(!rows?.length){nearMessage='当前落点无有效读数';refresh();return false;}
   nearReading=freeze({screenId:nearId,face:nearFace,submittedFrame:w.frame,stageRevision:stage.revision(),rows,measurement:false,model:true,world:receipt.world.clone(),lens:receipt.lens.clone(),rect:freeze({...receipt.rect})});
   refresh();return true;
  }
  const frontFace=name=>name==='optical-receiving-film-front';
  const signed=n=>n===0?'0':Math.abs(n)<.001?(n<0?'−':'＋')+'＜0.001':(n<0?'−':'＋')+String(Number(Math.abs(n).toFixed(3)));
  // The compact dock uses the native current model, no independent canvas
  // or fake data. Build ordinary DOM controls only once; keep old prism UI.
  function mountControls(parent,onRequest,witness){if(ui)return ui;if(!parent?.ownerDocument||typeof onRequest!=='function'||typeof witness!=='function')return null;
   const d=parent.ownerDocument,el=d.createElement('section');el.className='optical-hall-controls';el.hidden=true;el.setAttribute('aria-label','光路工坊');
   const add=(tag,label,p=el)=>{const n=d.createElement(tag);if(label)n.textContent=label;p.append(n);return n;};
   const row=add('div');row.className='optical-hall-row';const back=add('button','返回三棱镜',row);back.type='button';back.addEventListener('click',()=>onRequest('prism'));
   const presetSelect=add('select','',row);presetSelect.setAttribute('aria-label','光路实验预设');for(const [key,label] of Object.entries(presets)){const o=add('option',label,presetSelect);o.value=key;}
   presetSelect.addEventListener('change',()=>{if(!command('preset',presetSelect.value,witness()))refresh();});
   const drawer=add('details');drawer.className='optical-hall-drawer';const drawerTitle=add('summary','器材与参数',drawer);const row2=add('div','',drawer);row2.className='optical-hall-row';const parts=add('select','',row2);parts.setAttribute('aria-label','选择实体器材');parts.addEventListener('change',()=>{if(!command('select',parts.value,witness()))refresh();});
   const plus=add('select','',row2);plus.setAttribute('aria-label','添加或原位替换实体器材');const blank=add('option','添加／原位替换',plus);blank.value='';
   const added=new Map(),replaced=new Map();for(const [key,label] of Object.entries(names)){const opt=add('option','添加 '+label,plus);opt.value=key;added.set(key,opt);}
   for(const [key,label] of Object.entries(names)){const opt=add('option','原位换成 '+label,plus);opt.value='replace:'+key;replaced.set(key,opt);}
   const cancelAdd=add('option','取消放置',plus);cancelAdd.value='cancel-add';cancelAdd.hidden=true;cancelAdd.disabled=true;
   plus.addEventListener('change',()=>{const v=plus.value;if(v==='cancel-add')command('cancel-add',null,witness());else if(v.startsWith('replace:'))command('replace',v.slice(8),witness());else if(v&&command('add',v,witness())){drawer.open=false;returnFocus();}plus.value='';refresh();});
   const cancelKey=e=>{if(e.key==='Escape'&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&placementType&&visible()&&(!press||press.kind==='place')){if(press)retirePointer(false);placementType=null;placementHint='';gridTrial=gridDraw=null;operationMessage='已取消放置';refresh();e.preventDefault();e.stopPropagation();returnFocus();}};
   d.addEventListener('keydown',cancelKey,true);
   const undo=add('button','撤销',row2),remove=add('button','移除',row2);for(const x of [undo,remove])x.type='button';undo.addEventListener('click',()=>command('undo',null,witness()));remove.addEventListener('click',()=>command('delete',null,witness()));
   const detail=add('details','',drawer);add('summary','调节所选器材',detail);const params=add('div','',detail);params.className='optical-hall-param';
   const row3=add('div','',drawer);row3.className='optical-hall-row';const screen=add('select','',row3);screen.setAttribute('aria-label','实际光屏');const closer=add('button','看光屏',row3);closer.type='button';closer.addEventListener('click',()=>requestNear(screen.value,witness()));
   const reset=add('button','复位',row3);reset.type='button';reset.addEventListener('click',()=>command('reset',null,witness()));
   const live=add('div','',drawer);live.className='optical-hall-evidence';const nearRow=add('div');nearRow.className='optical-hall-near-row';nearRow.hidden=true;
   const nearBack=add('button','回原台',nearRow);nearBack.type='button';nearBack.className='optical-hall-near-return';nearBack.hidden=true;nearBack.addEventListener('click',()=>{leaveNear();returnFocus();});
   const swap=add('button','看另一面',nearRow);swap.id='optical-near-face-swap';swap.type='button';swap.addEventListener('click',()=>{turnNear(witness());});
   const read=add('button','读此面',nearRow);read.id='optical-near-face-read';read.type='button';read.addEventListener('click',()=>{readNear(witness());});
   const nearChip=add('label','',nearRow);nearChip.className='optical-hall-near-chip';nearChip.setAttribute('data-empty','');
   const nearOffset=add('strong','未读取',nearChip);nearOffset.id='optical-near-face-offset';
   const nearMeta=add('span','',nearChip);nearMeta.className='optical-hall-near-chip-meta';
   const nearWave=add('span','',nearMeta);nearWave.id='optical-near-face-wave';
   const nearSource=add('span','',nearMeta);nearSource.id='optical-near-face-source';
   // Transparent native select covers the full 44px chip: ordinary keyboard
   // or touch picker, no faux list or extra overlay on the optical film.
   const nearValues=add('select','',nearChip);nearValues.id='optical-near-face-values';nearValues.setAttribute('aria-label','本次模型计算落点（非实测）');
   const nearSpeech=add('span','',nearRow);nearSpeech.className='optical-hall-sr';nearSpeech.setAttribute('role','status');nearSpeech.setAttribute('aria-live','polite');
   const text=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
   function paintChip(rows,summary){
    const n=Number(nearValues.value),r=rows[Number.isInteger(n)?n:0];
    if(!r){nearChip.setAttribute('data-empty','');text(nearOffset,summary);text(nearWave,'');text(nearSource,'');return;}
    nearChip.removeAttribute('data-empty');const wave=Number(r.nm.toFixed(1));
    text(nearOffset,signed(r.offsetCm)+' cm');text(nearWave,(wave!==r.nm?'≈':'')+String(wave)+' nm');text(nearSource,'光源 '+r.source);
   }
   nearValues.addEventListener('change',()=>{const rows=nearReading?.rows??[];paintChip(rows,nearMessage||'未读取');const n=nearValues.options?.[Number(nearValues.value)];if(n)nearSpeech.textContent=n.textContent;});
   live.setAttribute('aria-live','polite');
   let stamp='',partsKey='',screenKey='',nearKey='';const fields=new Map();
   function sync(){el.hidden=!visible();if(!active())return;const isNear=nearId!==null;row.hidden=isNear;drawer.hidden=isNear;nearRow.hidden=nearBack.hidden=!isNear;if(isNear)el.setAttribute('data-near','');else el.removeAttribute('data-near');if(isNear&&drawer.contains(d.activeElement))nearBack.focus({preventScroll:true});const ready=!!receipt&&visible(),o=chosen(),ps=model.objects.map(v=>[v.id,v.type]);
    if(isNear){
     const proof=!!nearProof&&nearProof.frame===receipt?.frame,other=otherNearFace();
     swap.disabled=!ready||!proof||!other;swap.textContent=other?(frontFace(other)?'看正面':'看背面'):'无另一面';
     read.disabled=!ready||!proof;read.textContent=frontFace(nearFace)?'读正面':'读背面';
     const rows=nearReading?.rows??[],summary=nearMessage||(!proof?'待实际画面':'未读取'),k=JSON.stringify([nearReading?.submittedFrame??null,nearFace,summary,rows]);
     if(k!==nearKey){nearValues.replaceChildren();if(rows.length){rows.forEach((r,i)=>{const opt=add('option',signed(r.offsetCm)+' cm · '+r.nm+' nm · 光源 '+r.source,nearValues);opt.value=String(i);opt.setAttribute('title','实际受光面落点 · 台面坐标 ('+r.point.map(signed).join(', ')+') cm · 模型计算');});nearValues.value='0';nearSpeech.textContent='已读取当前受光面的 '+rows.length+' 个模型光线样本';}
      else{const opt=add('option',summary,nearValues);opt.value='';nearValues.value='';nearSpeech.textContent=summary;}
      nearKey=k;
     }
     paintChip(rows,summary);nearValues.disabled=!rows.length;nearValues.setAttribute('data-face',nearFace??'');nearValues.setAttribute('data-submitted-frame',nearReading?String(nearReading.submittedFrame):'');
    }const pKey=JSON.stringify(ps),sKey=JSON.stringify(ps.filter(v=>v[1]==='screen'));
    drawerTitle.textContent=placementType?'放置 '+names[placementType]+' · '+(placementHint||'点台面空位'):motionHint?'支座相碰 · 保留原设定':'器材与参数';cancelAdd.hidden=cancelAdd.disabled=!placementType;
    presetSelect.value=preset;presetSelect.disabled=!ready||!!press;
    if(partsKey!==pKey){parts.replaceChildren();for(const v of model.objects){const opt=add('option',`${names[v.type]} ${v.id}`,parts);opt.value=String(v.id);}partsKey=pKey;}parts.value=String(selected??'');parts.disabled=!ready||!!press;plus.disabled=!ready||!!press||(!o&&model.objects.length>=E.limits.objects);for(const v of added.values())v.disabled=model.objects.length>=E.limits.objects;for(const [k,v] of replaced)v.disabled=!o||o.type===k;
    undo.disabled=!ready||!!press||!history.length;remove.disabled=!ready||!!press||!o;reset.disabled=!ready||!!press;
    const next=JSON.stringify([o?.id,keys(o)]);if(stamp!==next){params.replaceChildren();fields.clear();stamp=next;for(const k of keys(o)){const label=add('label','',params);add('span',k==='mode'?'光源类型':(k==='size'?sizeLabels[o.type]:controls[k][0])+(controls[k][1]?' '+controls[k][1]:''),label);const input=add(k==='mode'?'select':'input','',label);input.setAttribute('aria-label',k==='mode'?'光源类型':controls[k][0]);if(k==='mode')for(const [m,txt] of Object.entries({white:'白光',red:'红光',violet:'紫光',fan:'可调光束'})){const opt=add('option',txt,input);opt.value=m;}else{input.type='number';input.min=String(controls[k][2]);input.max=String(controls[k][3]);input.step='any';}
      input.addEventListener('change',()=>{const value=k==='mode'?input.value:input.value.trim()===''?NaN:Number(input.value);if(!command('field',{key:k,value},witness())){input.value=fieldText(chosen(),k);sync();}});fields.set(k,input);}}
    for(const [k,input] of fields){if(d.activeElement!==input||!ready)input.value=fieldText(o,k);if(k==='aperture')input.max=String(o?.size??22);const inactive=k==='size'&&o?.type==='source'&&o.mode==='fan'&&E.sourceLaunches(o).every((v,_,a)=>v.p[0]===a[0].p[0]&&v.p[1]===a[0].p[1]);input.disabled=!ready||!!press||inactive;if(inactive)input.title='张角为 0° 的平行束才可调宽度';else input.removeAttribute?.('title');}
    if(screenKey!==sKey){screen.replaceChildren();for(const v of model.objects.filter(o=>o.type==='screen')){const opt=add('option',`光屏 ${v.id}`,screen);opt.value=String(v.id);}screenKey=sKey;}
    screen.disabled=!ready||!!press||nearId!==null;closer.textContent=nearId!==null?'回原台':'看光屏';closer.setAttribute('aria-pressed',String(nearId!==null));closer.disabled=nearId===null&&(!ready||!!press||!screen.value||!(result?.hits?.some(x=>x.id===+screen.value)));const hits=(result?.hits||[]).filter(x=>x.id===+screen.value);
    const spots=hits.length?hits.map(x=>`${x.nm} nm · ${Number(x.offset.toFixed(3))} cm`).join('；'):'当前光屏未落光点';
    const readDesc=ready&&preset!=='workbench'?observation?.describe?.({result,preset,screenId:+screen.value,selectedId:selected}):null;
    const msg=(operationMessage?operationMessage+'\n':'')+(readDesc?.text?readDesc.text+'\n'+spots:spots);if(live.textContent!==msg)live.textContent=msg;
   }
   screen.addEventListener('change',sync);parent.append(el);ui={element:el,sync,focusScreen:id=>{screen.value=String(id);},disposeKey:()=>d.removeEventListener('keydown',cancelKey,true)};sync();return ui;
  }
  function refresh(){ui?.sync();}
  return freeze({active,visible,safe,activeColliders,begin,end,dispose,invalidate,present,actual,command,pointerDown,pointerMove,pointerEnd,retirePointer,competing,requestNear,closeView,leaveNear,nearId:()=>nearId,nearFace:()=>nearFace,nearReading:()=>nearReading?freeze({screenId:nearReading.screenId,face:nearReading.face,rows:nearReading.rows,submittedFrame:nearReading.submittedFrame,measurement:false,model:true}):null,mountControls,stage,support,holder,root:parent,get state(){return freeze({preset,model:clone(model),selected,result,history:history.length,mode,revision});},isHeld:()=>!!press,receipt:()=>receipt,controls:()=>ui});
 }
 return freeze({install,names,presets,keys});
});
