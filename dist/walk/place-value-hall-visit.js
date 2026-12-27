/* One exclusive native math-table visit, using the original PlaceValueCore. */
(function(g){'use strict';
function create({T,table,dock,viewport,read,exit}){
  if(!g.SciencePlaceValueHall?.build||!dock||!viewport||typeof read!=='function')return null;
  const d=g.document,make=(tag,text)=>{const e=d.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const el=make('section');el.className='place-value-hall-controls';el.hidden=true;el.setAttribute('aria-label','数学馆小棒位值');
  const row=()=>{const e=make('div');e.className='pv-hall-row';el.append(e);return e;};
  let lease=null,eye=null,press=null,onCanvas=false,free=null,optionKey='',pickKey='',recordsKey='',painted=null;
  const controls=[],head=row(),back=make('button','返回原数学台');head.append(make('strong','小棒位值'),back);back.type='button';back.dataset.pvHall='exit';
  const data=row(),readout=make('output');data.append(readout);
  const viewRow=row(),view=make('select'),selection=make('select');
  view.dataset.pvHall='near';view.setAttribute('aria-label','小棒实际观察位置');
  selection.dataset.pvHall='pick';selection.setAttribute('aria-label','选择实际小棒或一捆');viewRow.append(view,selection);controls.push(view,selection);
  const actions=row(),button=(p,key,name,fn)=>{const b=make('button',name);b.type='button';b.dataset.pvHall=key;p.append(b);b.addEventListener('click',e=>{if(e.defaultPrevented||b.disabled||b.hidden||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
    const cancel=key==='clear'&&app.snapshot().moving&&!!lease&&!el.hidden;if(!cancel&&!canAct())return;
    retirePress();if((cancel?app.cancelPending():fn())!==false)sync();});controls.push(b);return b;};
  const ten=button(actions,'ten','选十根',()=>app.fillTen()),tie=button(actions,'tie','扎一捆',()=>app.tie()),untie=button(actions,'untie','拆一捆',()=>app.untie()),clear=button(actions,'clear','取消选择',()=>app.clearSelection());
  const config=make('details'),summary=make('summary','摆法与手记'),setup=make('div');setup.className='pv-hall-row';config.append(summary,setup);el.append(config);
  const count=(label,key,max)=>{const l=make('label',label),i=make('input');i.type='number';i.min='0';i.max=String(max);i.step='1';i.dataset.pvHall=key;i.setAttribute('aria-label',label);l.append(i);setup.append(l);controls.push(i);return i;};
  const b=count('整捆','bundles',9),l=count('散根','loose',99),status=make('output');
  const apply=button(setup,'apply','摆一摆',()=>{const result=app.configure({bundles:b.value,loose:l.value});if(!result)status.textContent='请输入合计不超过99的整数。';return result;});
  const journal=make('div');journal.className='pv-hall-row';config.append(journal);
  const save=button(journal,'save','记下摆法',()=>{const q=app.save();status.textContent=q.ok?'已记下':q.code==='duplicate'?'这条已记下':q.code==='full'?'手记已满':'当前摆法尚未呈现';return q.ok;});
  const history=make('ol');history.className='pv-hall-history';config.append(status,history);
  function current(){try{return read()??null;}catch(_){return null;}}
  function host(){
    const h=current(),x=lease;if(!h||!x)return null;
    return {active:h.active===true&&h.room===x.room&&h.renderer===x.renderer&&h.scene===x.scene&&h.table===table,token:x.token,
      scene:h.scene,renderer:h.renderer,camera:eye??h.camera,table,legacyTool:h.tool,legacyState:h.session?.getState?.(),
      legacyControlsHidden:h.controls===x.controls&&h.controls.element.hidden===true,hidden:d.hidden===true||d.hasFocus?.()===false};
  }
  const app=g.SciencePlaceValueHall.build(T,table,{readHost:host});
  if(!app)return null;
  dock.append(el);
  function canAct(){return !free&&!!lease&&current()?.active===true&&!el.hidden&&app.ready();}

  // Free observation is read-only. The original near-reading focus and
  // scientific session stay intact until a fresh exact near frame returns.
  const TURN=Math.PI/12,wrap=v=>Math.atan2(Math.sin(v),Math.cos(v)),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const initialOrbit=()=>({yaw:0,pitch:Math.PI/6});
  function freeObstacles(h){
    table.updateWorldMatrix(true,true);h.scene.updateMatrixWorld(true);
    const inv=table.matrixWorld.clone().invert(),around=new T.Box3(V(-1.15,-.08,-1.15),V(1.15,1.88,1.15)),out=[];
    const region=b=>b.intersectsBox(around),components=new WeakMap();
    function componentBoxes(geo){
      if(components.has(geo))return components.get(geo);
      // Pooled posts, pads and crossbars can share one BufferGeometry;
      // their union AABB encloses real empty air. Recover disconnected
      // triangle components from its own authored vertices, including
      // coincident seam vertices, without modifying the original mesh.
      const a=geo.attributes.position,ind=geo.index,n=a.count,parents=new Int32Array(n),used=new Uint8Array(n);
      for(let i=0;i<n;i++)parents[i]=i;
      const head=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
      const join=(i,j)=>{const u=head(i),v=head(j);if(u!==v)parents[v]=u;};
      const total=ind?.count??n,from=Math.max(0,geo.drawRange.start),to=Math.min(total,from+geo.drawRange.count),at=i=>ind?ind.getX(i):i,seen=new Map();
      for(let i=from;i+2<to;i+=3){const x=at(i),y=at(i+1),z=at(i+2);used[x]=used[y]=used[z]=1;join(x,y);join(y,z);}
      for(let i=0;i<n;i++)if(used[i]){const k=[a.getX(i),a.getY(i),a.getZ(i)].map(v=>Math.round(v*1e6)).join('/');if(seen.has(k))join(i,seen.get(k));else seen.set(k,i);}
      const boxes=new Map();for(let i=0;i<n;i++)if(used[i]){const k=head(i);let b=boxes.get(k);if(!b)boxes.set(k,b=new T.Box3());b.expandByPoint(V(a.getX(i),a.getY(i),a.getZ(i)));}
      const value=[...boxes.values()];components.set(geo,value);return value;
    }
    const add=(o,m)=>{const transform=inv.clone().multiply(m),whole=o.geometry.boundingBox.clone().applyMatrix4(transform),size=whole.getSize(V());
      // A room-wide merged shell is not a solid obstacle AABB.
      if(whole.isEmpty()||!region(whole)||[size.x,size.y,size.z].filter(n=>n>2).length>=2)return;
      for(const part of componentBoxes(o.geometry)){const b=part.clone().applyMatrix4(transform);if(!b.isEmpty()&&region(b))out.push(b.expandByScalar(.038));}
    };
    h.scene.traverseVisible(o=>{
      if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||[].concat(o.material).every(m=>!m||m.visible===false||m.opacity<.98||m.transparent))return;
      for(let p=o;p;p=p.parent)if(p===app.root)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      if(!o.geometry.boundingBox)return;
      if(o.isInstancedMesh){const mat=new T.Matrix4();for(let j=0;j<o.count;j++){o.getMatrixAt(j,mat);add(o,o.matrixWorld.clone().multiply(mat));}}else add(o,o.matrixWorld);
    });
    return out;
  }

  // A close observation should not unexpectedly become a whole-table
  // view. Keep the authored subject and the same proven orbit around
  // the table; only the actual perspective eye aims/framed on it.
  function freeSubject(){
    const x=app.snapshot(),f=x.focus,q=x.model,A=app.root,rod=id=>app.rod(id),tray=k=>A.getObjectByName(k+'-tray');
    if(f.kind==='overview')return {kind:'overview',state:x.state,focus:f,nodes:null,witness:null,label:''};
    let nodes=[],witness=null,label='';
    if(f.kind==='bundle'){
      const i=q.bundles.findIndex(b=>b.id===f.id);if(i<0)return null;
      nodes=[A.getObjectByName('bundle-'+f.id)];witness=rod(q.bundles[i].stickIds[0]);label='第 '+(i+1)+' 捆';
    }else if(f.kind==='row'){
      const ids=app.rows()[f.id];if(!ids?.length)return null;
      nodes=ids.map(rod);witness=nodes[0];label='散棒第 '+(f.id+1)+' 排';
    }else if(f.kind==='bundles'){
      nodes=[tray('bundle'),...q.bundles.map(b=>A.getObjectByName('bundle-'+b.id))];
      witness=A.getObjectByName('clear-tray-floor-bundle');label='整捆区';
    }else if(f.kind==='loose'){
      nodes=[tray('loose'),...q.loose.map(rod)];witness=A.getObjectByName('clear-tray-floor-loose');label='散棒区';
    }else if(f.kind==='label'){
      const plate=A.getObjectByName('tray-name-'+f.id);nodes=[plate];
      witness=plate?.children.find(o=>o.isMesh&&o.geometry?.type==='BoxGeometry'&&o.visible);
      label=f.id==='bundle'?'整捆牌':'散棒牌';
    }else return null;
    if(nodes.some(o=>!o)||!witness?.isMesh)return null;
    return {kind:f.kind,state:x.state,focus:f,nodes,witness,label};
  }
  function subjectPoints(subject){
    const x=app.snapshot();if(!subject||x.state!==subject.state||x.focus!==subject.focus||!subject.nodes)return null;
    const belongs=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===app.root)return true;}return false;};
    if(!belongs(subject.witness)||subject.nodes.some(o=>!belongs(o)))return null;
    const points=[];
    for(const n of subject.nodes)n.traverseVisible(o=>{
      if(!o.isMesh||!o.geometry?.attributes?.position||o.name==='soft-background-shadow')return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;if(!b||b.isEmpty())return;
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(o.localToWorld(V(x,y,z)));
    });
    return points.length?points:null;
  }

  function startFree(){
    if(!canAct())return false;
    const h=current();if(!h)return false;
    retirePress();const obstacles=freeObstacles(h),subject=freeSubject();
    if(!obstacles.length||!subject)return false;
    app.cancelPending();free={pose:initialOrbit(),desired:null,receipt:null,obstacles,subject};sync();return true;
  }
  function returnFree(){
    if(!free)return false;retirePress();free=null;app.cancelPending();sync();return true;
  }
  function freePlan(h,w,height,safe,pose){
    const top=table.getObjectByName('matte wood stage top'),b=app.physicalBounds();if(!top?.isMesh||!b||w<=0||height<=0)return null;
    table.updateWorldMatrix(true,true);app.root.updateWorldMatrix(true,true);top.geometry.computeBoundingBox();
    const inv=table.matrixWorld.clone().invert(),tb=top.geometry.boundingBox.clone().applyMatrix4(inv.multiply(top.matrixWorld));
    const points=[],model=[];for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]])model.push(app.root.localToWorld(V(x,y,z)));
    // Fit the actual rods and trays, not the entire fixed classroom table.
    // Its original sides, apron and feet still naturally enter or occlude the view.
    const whole=new T.Box3().setFromPoints(model).getCenter(V()),center=table.worldToLocal(whole.clone());
    if(free.subject.kind==='overview')points.push(...model);
    else{const actual=subjectPoints(free.subject);if(!actual)return null;points.push(...actual);}
    const at=free.subject.kind==='overview'?whole:new T.Box3().setFromPoints(points).getCenter(V()),
      sy=Math.sin(pose.yaw),cy=Math.cos(pose.yaw),sp=Math.sin(pose.pitch),cp=Math.cos(pose.pitch),
      horizontal=Math.max(.94,Math.hypot(tb.max.x-tb.min.x,tb.max.z-tb.min.z)*.5+.16),
      vertical=sp<0?Math.min(.66,center.y-.15):.88,
      local=center.clone().add(V(horizontal*sy*cp,vertical*sp,horizontal*cy*cp));
    if(!(vertical>0))return null;
    // A finite teaching bench cannot be observed by putting the eye
    // inside a solid post. Use the closest free side of its real box.
    // The bench never moves or vanishes, including when observing below.
    for(let n=0;n<14;n++){
      const box=free.obstacles.find(x=>x.containsPoint(local));if(!box)break;
      const adj=[['x',box.min.x-.001],['x',box.max.x+.001],['y',box.min.y-.001],['y',box.max.y+.001],['z',box.min.z-.001],['z',box.max.z+.001]].filter(([axis,v])=>axis!=='y'||v>=.13);
      adj.sort((a,b)=>Math.abs(local[a[0]]-a[1])-Math.abs(local[b[0]]-b[1]));if(!adj.length)return null;
      local[adj[0][0]]=adj[0][1];
    }
    if(local.y<.13||free.obstacles.some(x=>x.containsPoint(local)))return null;
    const eye=h.camera.clone();eye.clearViewOffset();eye.near=Math.min(.020,eye.near);
    eye.position.copy(table.localToWorld(local));
    const up=V(-sy*sp,cp,-cy*sp),base=table.localToWorld(V());
    eye.up.copy(table.localToWorld(up).sub(base).normalize());eye.lookAt(at);eye.updateMatrixWorld(true);
    const p=points.map(q=>q.clone().applyMatrix4(eye.matrixWorldInverse));
    if(p.some(q=>q.z>=-eye.near))return null;
    const xx=p.map(q=>q.x/-q.z),yy=p.map(q=>q.y/-q.z),lx=Math.min(...xx),rx=Math.max(...xx),by=Math.min(...yy),ty=Math.max(...yy);
    const hy=Math.max(Math.tan(Math.PI/120),Math.max((rx-lx)*height/(2*(safe[2]-safe[0])),(ty-by)*height/(2*(safe[3]-safe[1])))*1.06),
      hx=hy*w/height,tx=(safe[0]+safe[2])/w-1,dy=1-(safe[1]+safe[3])/height,ox=(lx+rx)/2-tx*hx,oy=(by+ty)/2-dy*hy;
    if(!Number.isFinite(hy)||hy<=0||hy>Math.tan(Math.PI/3))return null;
    eye.fov=2*Math.atan(hy)*180/Math.PI;eye.aspect=w/height;eye.filmOffset=0;
    eye.setViewOffset(w,height,ox*w/(2*hx),-oy*height/(2*hy),w,height);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
    return {eye,witness:free.subject.witness??top,pose};
  }
  const volume=new T.Vector4();
  function freeSurface(h){
    try{const r=h.renderer,c=r.domElement,gl=r.getContext?.(),v=r.getCurrentViewport?.(volume),b=c.getBoundingClientRect();
      return gl&&gl.canvas===c&&!gl.isContextLost?.()&&!c.hidden&&r.getRenderTarget?.()===null&&r.getScissorTest?.()===false&&v&&v.x===0&&v.y===0&&v.z===c.width&&v.w===c.height&&
        gl.drawingBufferWidth===c.width&&gl.drawingBufferHeight===c.height&&Number.isSafeInteger(r.info?.render?.frame)&&
        [b.left,b.top,b.width,b.height,c.width,c.height].every(Number.isFinite)&&b.width>0&&b.height>0&&c.width>0&&c.height>0?
        {r,c,gl,frame:r.info.render.frame,rect:[b.left,b.top,b.width,b.height,c.width,c.height]}:null;
    }catch(_){return null;}
  }
  const sameFreeSurface=(a,b)=>!!a&&!!b&&a.r===b.r&&a.c===b.c&&a.gl===b.gl&&a.rect.every((v,i)=>v===b.rect[i]);
  function freeReady(){
    const h=current(),p=free?.receipt,s=h&&freeSurface(h);
    return !!(p&&h.active&&h.scene===p.scene&&sameFreeSurface(s,p.surface)&&s.frame===p.surface.frame&&
      p.eye===eye&&p.eye.matrixWorld.equals(p.world)&&p.eye.projectionMatrix.equals(p.lens));
  }
  function drawFree(h,w,height,safe){
    const x=free,s=freeSurface(h),owner=host();
    if(!owner?.active||!owner.legacyControlsHidden||!app.snapshot().active||app.root.parent!==table||!app.root.visible)return false;
    const p=s&&safe[2]-safe[0]>=100&&safe[3]-safe[1]>=100?freePlan(h,w,height,safe,x.desired??x.pose):null;
    if(!p){x.desired=null;x.receipt=null;retirePress();sync();return true;}
    const r=h.renderer,scene=h.scene,eye0=p.eye,o=p.witness,geom=o.geometry,material=o.material;
    const direct=r.renderBufferDirect,after=o.onAfterRender,sceneAfter=scene.onAfterRender,world=eye0.matrixWorld.clone(),lens=eye0.projectionMatrix.clone();let drawn=false,seen=false,ended=false,returned=false;
    const now=()=>{const a=freeSurface(h);return sameFreeSurface(a,s)&&a.frame===s.frame+1;};
    if(typeof direct!=='function'){x.receipt=null;return true;}
    const claim=function(c,ss,g,m,ob,...args){const n=r.info.render.triangles,valid=ob===o&&c===eye0&&ss===scene&&g===geom&&m===material&&this===r&&now();
      const v=direct.call(this,c,ss,g,m,ob,...args);if(valid&&now()&&r.info.render.triangles>n)drawn=true;return v;};
    const body=function(rr,ss,c,g,m,...args){after?.call(this,rr,ss,c,g,m,...args);if(rr===r&&ss===scene&&c===eye0&&g===geom&&m===material&&drawn&&now())seen=true;};
    const finish=function(rr,ss,c,...args){sceneAfter?.call(this,rr,ss,c,...args);if(rr===r&&ss===scene&&c===eye0&&now())ended=true;};
    r.renderBufferDirect=claim;o.onAfterRender=body;scene.onAfterRender=finish;
    onCanvas=true;
    try{r.render(scene,eye0);returned=true;}catch(_){}
    finally{if(r.renderBufferDirect===claim)r.renderBufferDirect=direct;if(o.onAfterRender===body)o.onAfterRender=after;if(scene.onAfterRender===finish)scene.onAfterRender=sceneAfter;}
    if(free!==x)return true;const end=freeSurface(h),live=current();
    if(returned&&drawn&&seen&&ended&&sameFreeSurface(s,end)&&end.frame===s.frame+1&&live?.active&&live.scene===scene&&live.renderer===r&&
       world.equals(eye0.matrixWorld)&&lens.equals(eye0.projectionMatrix)){
      eye=eye0;x.pose=p.pose;x.desired=null;x.receipt={eye,scene,surface:end,world,lens};
    }else{x.desired=null;x.receipt=null;retirePress();}
    sync();return true;
  }
  function orbitPacket(e,p,up=false){
    const valid=(a,release)=>a?.pointerId===p.id&&a.pointerType===p.type&&a.isPrimary===true&&Number.isFinite(a.clientX)&&Number.isFinite(a.clientY)&&Number.isFinite(a.timeStamp)&&!a.altKey&&!a.ctrlKey&&!a.metaKey&&!a.shiftKey&&(release?a.button===0&&a.buttons===0:a.buttons===1&&(a.button===-1||a.button===0));
    if(!valid(e,up)||e.timeStamp<p.last)return false;let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}if(!Array.isArray(samples))return false;
    let time=p.at;for(const a of samples){if(!valid(a,false)||a.timeStamp<time||a.timeStamp>e.timeStamp)return false;time=a.timeStamp;}return true;
  }
  function orbitMove(e,p){free.desired={yaw:wrap(p.start.yaw-(e.clientX-p.x)*Math.PI/220),pitch:wrap(p.start.pitch+(e.clientY-p.y)*Math.PI/220)};p.last=e.timeStamp;}

  function options(select,list,key,oldKey,wanted){
    if(key!==oldKey){select.replaceChildren(...list.map(([value,label])=>{const o=make('option',label);o.value=value;return o;}));}
    select.value=wanted;return key;
  }
  const keyOf=q=>q.bundleCount+' 捆 · '+q.looseCount+' 根散棒 · '+q.total+' 根';
  function sync(){
    const x=app.snapshot(),q=x.model,mode=x.focus.kind,available=canAct();
    const msg=x.moving?q.total+' 根 · 转移中':keyOf(q)+(x.selected.length?' · 已选 '+x.selected.length+' 根':x.bundleId?' · 已选一捆':'');
    if(readout.textContent!==msg)readout.textContent=msg;
    // No list or uncommitted count is repainted during the physical transfer.
    // Only the existing cancellation action is available, and the overview
    // selector reflects the stable real flight camera while controls are locked.
    if(x.moving){for(const n of controls)n.disabled=true;view.value='overview';
      clear.disabled=false;if(clear.textContent!=='取消转移')clear.textContent='取消转移';return;}
    if(painted!==q){painted=q;b.value=String(q.bundleCount);l.value=String(q.looseCount);}
    const list=free?[['free','自由观察'+(free.subject.label?' · '+free.subject.label:'')],['return','返回原观察']]:[['overview','看全台'],['bundles','看整捆区'],['loose','看散棒区'],['free','自由观察'],
      ...q.bundles.map((v,i)=>['bundle:'+v.id,'数第 '+(i+1)+' 捆']),
      ...app.rows().map((v,i)=>['row:'+i,'数散棒第 '+(i+1)+' 排']),
      ['label:bundle','读整捆牌'],['label:loose','读散棒牌']];
    const selectedMode=free?'free':mode+(x.focus.id===null?'':':'+x.focus.id);
    optionKey=options(view,list,JSON.stringify(list),optionKey,selectedMode);
    const ids=mode==='overview'||mode==='loose'?q.loose:mode==='row'?app.rows()[x.focus.id]??[]:[];
    const bundles=mode==='overview'||mode==='bundles'?q.bundles:mode==='bundle'?q.bundles.filter(v=>v.id===x.focus.id):[];
    const picks=[['','选择实物（键盘）'],...ids.map(id=>['loose:'+id,'第 '+(q.loose.indexOf(id)+1)+' 根散棒'+(x.selected.includes(id)?' ✓':'')]),...bundles.map(v=>['bundle:'+v.id,'第 '+(q.bundles.indexOf(v)+1)+' 捆'+(x.bundleId===v.id?' ✓':'')])];
    pickKey=options(selection,picks,JSON.stringify(picks),pickKey,'');
    for(const n of controls)n.disabled=!available;
    if(free)view.disabled=false;
    selection.disabled=!available||picks.length===1;ten.disabled=!available||!q.canBundle||!['overview','loose'].includes(mode);
    tie.disabled=!available||x.selected.length!==10||!['overview','loose'].includes(mode);
    untie.disabled=!available||!x.bundleId||!['overview','bundles','bundle'].includes(mode);
    clear.disabled=!available||!x.bundleId&&!x.selected.length;
    if(clear.textContent!=='取消选择')clear.textContent='取消选择';
    apply.disabled=b.disabled=l.disabled=save.disabled=!available||mode!=='overview';
    const rk=JSON.stringify(x.records);if(rk!==recordsKey){recordsKey=rk;history.replaceChildren(...x.records.map(rec=>{
      const t=rec.transition;return make('li',t?keyOf(t.before)+' → '+keyOf(t.after):keyOf(rec.current));
    }));}
  }
  view.addEventListener('change',e=>{if(free){if(view.value==='return')returnFree();return;}if(!canAct()||view.disabled)return;retirePress();const [k,id]=view.value.split(':');if(k==='free'){startFree();return;}app.setFocus(k,k==='row'?Number(id):id??null);sync();});
  selection.addEventListener('change',()=>{if(!canAct()||selection.disabled)return;retirePress();const [k,id]=selection.value.split(':');app.selectExact(k,id);sync();});
  back.addEventListener('click',e=>{if(!e.defaultPrevented&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&lease)exit();});
  function enter(){
    const h=current();
    if(lease||!h||!h.active||!h.room||!h.session||h.table!==table||!h.controls?.element||!h.camera||!h.renderer)return false;
    lease={token:Object.freeze({}),room:h.room,renderer:h.renderer,scene:h.scene,session:h.session,tool:h.tool,
      controls:h.controls,oldHidden:h.controls.element.hidden};eye=h.camera;
    h.controls.setVisible(false);el.hidden=false;
    if(!app.enter()){el.hidden=true;h.controls.setVisible(!lease.oldHidden);lease=null;eye=null;return false;}
    viewport.parentElement?.setAttribute('data-place-value-view','true');painted=null;sync();return true;
  }
  function leave(){
    if(!lease)return false;
    retirePress();free=null;const x=lease,h=current(),restored=app.leave();el.hidden=true;lease=null;eye=null;
    viewport.parentElement?.removeAttribute('data-place-value-view');
    if(h?.room===x.room&&h.session===x.session&&h.tool===x.tool&&h.controls===x.controls&&restored)x.controls.setVisible(!x.oldHidden);
    return restored;
  }
  function draw(){
    if(!lease)return false;
    const h=current();if(!h?.active)return false;
    const c=h.renderer.domElement,r=c.getBoundingClientRect(),w=r.width,height=r.height,
      safe=w<680?[12,52,w-12,height-132]:[20,55,w-304,height-22];
    if(free)return drawFree(h,w,height,safe);
    if(app.snapshot().moving)app.advanceTransfer(g.performance?.now?.());
    const plan=app.makeView(h.camera,{width:w,height,safeRect:safe});if(!plan){app.cancelPending();sync();return true;}
    eye=plan.camera;const token=app.prepareFrame();if(!token){sync();return true;}
    onCanvas=true;let ok=false;try{h.renderer.render(h.scene,eye);ok=app.finishFrame(token);}catch(_){app.cancelPending();}
    if(!ok)retirePress();sync();return true;
  }
  function retirePress(keepOrbit=false){const p=press;if(!p)return false;press=null;if(free&&p.orbit&&!keepOrbit)free.desired=null;try{if(viewport.hasPointerCapture?.(p.id))viewport.releasePointerCapture(p.id);}catch(_){}return true;}
  function packet(e,p,up=false){const good=(a,release)=>a?.pointerId===p.id&&a.pointerType===p.type&&a.isPrimary===true&&Number.isFinite(a.clientX)&&Number.isFinite(a.clientY)&&Number.isFinite(a.timeStamp)&&!a.altKey&&!a.ctrlKey&&!a.metaKey&&!a.shiftKey&&(release?a.button===0&&a.buttons===0:a.buttons===1&&(a.button===-1||a.button===0))&&Math.hypot(a.clientX-p.x,a.clientY-p.y)<=5;
    if(!good(e,up)||e.timeStamp<p.last)return false;
    let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}if(!Array.isArray(samples))return false;
    let t=p.at;for(const a of samples){if(!good(a,false)||a.timeStamp<t||a.timeStamp>e.timeStamp)return false;t=a.timeStamp;}return true;
  }
  function top(e){const n=d.elementFromPoint?.(e.clientX,e.clientY);return !!n&&(n===viewport||n===current()?.renderer?.domElement);}
  function down(e){
    if(!lease&&!onCanvas)return false;e.preventDefault();if(press&&press.id!==e.pointerId){retirePress();return true;}if(!lease||press||!top(e)||e.button!==0||!['mouse','pen','touch'].includes(e.pointerType))return true;
    if(free){
      if(!freeReady())return true;
      const p={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,at:e.timeStamp,last:e.timeStamp,start:free.pose,orbit:true};
      if(!orbitPacket(e,p))return true;
      try{viewport.setPointerCapture(e.pointerId);if(!viewport.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
      press=p;viewport.focus({preventScroll:true});return true;
    }
    if(!canAct())return true;
    const s=app.snapshot(),hit=app.actualPick(e.clientX,e.clientY),p={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,at:e.timeStamp,last:e.timeStamp,s,hit};
    if(!hit||!packet(e,p))return true;
    try{viewport.setPointerCapture(e.pointerId);if(!viewport.hasPointerCapture(e.pointerId))return true;}catch(_){return true;}
    press=p;viewport.focus({preventScroll:true});return true;
  }
  function move(e){if(!lease&&!onCanvas)return false;e.preventDefault();const p=press;if(p&&p.id===e.pointerId){if(p.orbit){if(!freeReady()||!orbitPacket(e,p)||!viewport.hasPointerCapture?.(p.id))retirePress();else orbitMove(e,p);}else if(!packet(e,p)||!viewport.hasPointerCapture?.(p.id)||!canAct())retirePress();else p.last=e.timeStamp;}return true;}
  function end(e,type){if(!lease&&!onCanvas)return false;e.preventDefault();const p=press;if(!p||e.pointerId!==p.id)return true;
    if(type==='lostpointercapture'&&viewport.hasPointerCapture?.(p.id)||Number.isFinite(e.timeStamp)&&e.timeStamp<p.last)return true;
    if(p.orbit){const ok=type==='pointerup'&&freeReady()&&orbitPacket(e,p,true)&&viewport.hasPointerCapture?.(p.id);if(ok)orbitMove(e,p);retirePress(ok);return true;}
    const s=app.snapshot(),up=type==='pointerup'&&packet(e,p,true)&&canAct()&&viewport.hasPointerCapture?.(p.id)&&top(e)&&s.state===p.s.state&&s.focus===p.s.focus&&s.selected===p.s.selected&&s.bundleId===p.s.bundleId&&app.actualPick(e.clientX,e.clientY);
    retirePress();if(up&&up.kind===p.hit.kind&&up.id===p.hit.id){app.selectAt(e.clientX,e.clientY);sync();}return true;
  }
  function competing(e){return !!press&&press.id!==e.pointerId&&retirePress();}
  function key(e,k){if(!lease)return false;if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return false;
    if(k==='escape'){e.preventDefault();if(app.snapshot().moving){retirePress();app.cancelPending();sync();return true;}if(!retirePress()){if(free)returnFree();else if(app.snapshot().focus.kind!=='overview'){app.setFocus('overview');sync();}else exit();}return true;}
    if(e.target?.matches('input,select,textarea,button,summary,[contenteditable]'))return false;
    if(free&&['arrowleft','arrowright','arrowup','arrowdown','home'].includes(k)){e.preventDefault();retirePress();if(freeReady()){const p=free.desired??free.pose;free.desired=k==='home'?initialOrbit():{yaw:wrap(p.yaw+(k==='arrowleft'?TURN:k==='arrowright'?-TURN:0)),pitch:wrap(p.pitch+(k==='arrowup'?TURN:k==='arrowdown'?-TURN:0))};}return true;}
    if(['w','a','s','d','e','arrowleft','arrowright','arrowup','arrowdown','home','end',' '].includes(k)){e.preventDefault();return true;}return false;
  }
  function cancelMotion(){if(app.snapshot().moving){app.cancelPending();sync();}}
  const onHidden=()=>{if(d.hidden)cancelMotion();};
  g.addEventListener?.('blur',cancelMotion);d.addEventListener?.('visibilitychange',onHidden);
  function dispose(){leave();g.removeEventListener?.('blur',cancelMotion);d.removeEventListener?.('visibilitychange',onHidden);app.dispose();el.remove();onCanvas=false;}
  return Object.freeze({enter,leave,draw,down,move,end,competing,key,dispose,active:()=>!!lease,
    canvasShown:()=>onCanvas,retireImage:()=>{onCanvas=false;},snapshot:()=>app.snapshot(),element:el});
}
g.SciencePlaceValueHallVisit=Object.freeze({create});
})(globalThis);
