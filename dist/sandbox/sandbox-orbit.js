/* Isolated Three r160 camera/placement prototype. This never owns or updates
   scene data, Rapier state, graph points, or the renderer's drawing buffer. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SandboxOrbitStage = api;
})(globalThis, function (root) {
  'use strict';
  const DEG = Math.PI / 180, EPS = 1e-7;
  const BASE = Object.freeze({azimuth: 24.0642274, elevation: 24.0642274, radius: 14, target: Object.freeze([-.7, 1, 0])});
  const FLOOR = Object.freeze({minX:-22,maxX:22,minZ:-22,maxZ:22,top:0,bottom:-.5});
  const AREA = Object.freeze({minX:-20,maxX:20,minZ:-20,maxZ:20});
  const PRESETS = Object.freeze({front:{azimuth:0,elevation:0},top:{azimuth:0,elevation:90},bottom:{azimuth:0,elevation:-90}});
  const finite = (n,d) => typeof n === 'number' && Number.isFinite(n) ? n : d;
  const clamp = (x,a,b) => Math.min(Math.max(x,a),b);
  const fail = (reason) => ({ok:false,reason});
  const normal = (n,d) => {
    const v = Array.isArray(n) ? n : n?.isVector3 ? n.toArray() : null;
    return v?.length===3 && v.every(Number.isFinite) ? v.slice() : d.slice();
  };
  function create(canvas, camera, opts = {}) {
    const T=opts.Three || root.THREE, Orbit=opts.Orbit || root.BuoyancyOrbit;
    if (!T || !Orbit?.pose || !Orbit?.turn || !canvas?.getBoundingClientRect || !camera?.isPerspectiveCamera) return null;
    const floor={...FLOOR,...opts.floor}, area={...AREA,...opts.area}, theta=clamp(finite(opts.minEditAngle,12),1,55);
    const minCos=Math.sin(theta*DEG), minRadius=Math.max(.15,finite(opts.minRadius,3.3));
    const maxRadius=Math.max(minRadius,finite(opts.maxRadius,105));
    const collider = new T.Box3(new T.Vector3(floor.minX,floor.bottom,floor.minZ),new T.Vector3(floor.maxX,floor.top,floor.maxZ));
    const reset = absorb(opts.home || {}, BASE); let cfg = absorb(reset, BASE), free = cfg, mode='orbit';
    let spec=null, revision=0, ratio=0;
    const raycaster=new T.Raycaster(), ndc=new T.Vector2(), look=new T.Vector3(), axis=new T.Vector3(), scratch=new T.Vector3();
    function absorb(next, older) {
      return {...Orbit.turn({azimuth:finite(next.azimuth,older.azimuth),elevation:finite(next.elevation,older.elevation)}),
        radius:clamp(finite(next.radius,older.radius),minRadius,maxRadius),target:normal(next.target,older.target)};
    }
    function rect() {
      const r=canvas.getBoundingClientRect();
      return r && [r.width,r.height,r.left,r.top].every(Number.isFinite) && r.width>=2 && r.height>=2 ? r:null;
    }
    function apply() {
      const pose=Orbit.pose(cfg,cfg.target,cfg.radius);
      camera.position.fromArray(pose.position);camera.up.fromArray(pose.up);look.fromArray(cfg.target);
      camera.lookAt(look);camera.updateMatrixWorld(true);revision++;
      return snapshot();
    }
    function snapshot() {
      return {...cfg,target:cfg.target.slice(),mode,angles:Orbit.angles(cfg),revision,placement:placeStatus()};
    }
    function setPose(next={}) {
      spec=null; mode='orbit';cfg=absorb(next,cfg);free=cfg;return apply();
    }
    function turn(yaw=0,pitch=0) {
      // The fixed camera is a pose, not a different transform. The first drag
      // continues from that camera through the pole without jumping to saved orbit.
      if (!yaw&&!pitch) return snapshot();
      mode='orbit';cfg={...cfg,...Orbit.turn(cfg,yaw,pitch)};free=cfg;return apply();
    }
    function fixed(name, options={}) {
      if (name==='orbit') {
        if(mode==='orbit') return snapshot();
        mode='orbit';cfg=free;spec=null;return apply();
      }
      if (name==='overview') {
        mode='orbit';cfg=absorb(options,reset);free=cfg;spec=null;return apply();
      }
      if (!Object.hasOwn(PRESETS,name)) return snapshot();
      if (mode==='orbit') free=cfg;
      mode=name;spec=null;cfg=absorb({...options,...PRESETS[name]},cfg);return apply();
    }
    function frameValues(data) {
      const {box,pad}=data, center=box.getCenter(new T.Vector3()), sphere=box.getBoundingSphere(new T.Sphere());
      const vertical=2*Math.atan(Math.tan(camera.fov*DEG/2)/camera.zoom),
        horizontal=2*Math.atan(Math.tan(vertical/2)*camera.aspect);
      const half=Math.min(vertical,horizontal)/2;
      return {target:center.toArray(),radius:Math.max(minRadius,sphere.radius*pad/Math.sin(half))};
    }
    function frame(box,pad=1.13) {
      if (!box?.isBox3 || box.isEmpty() || ![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)) return snapshot();
      spec={box:box.clone(),pad:clamp(finite(pad,1.13),1.01,2)};
      cfg=absorb(frameValues(spec),cfg);if (mode==='orbit') free=cfg;return apply();
    }
    function resize() {
      const r=rect();if(!r)return false;
      const a=r.width/r.height;
      if (a!==ratio) {
        ratio=a;camera.aspect=a;camera.updateProjectionMatrix();
        if(spec) {cfg=absorb(frameValues(spec),cfg);if(mode==='orbit')free=cfg;}
        apply();
      }
      return true;
    }
    function zoom(factor) {
      if (!(Number.isFinite(factor) && factor>0)) return snapshot();
      spec=null;cfg=absorb({radius:cfg.radius*factor},cfg);if(mode==='orbit')free=cfg;return apply();
    }
    function pan(dx,dy) {
      const r=rect();if(!r||![dx,dy].every(Number.isFinite)||(!dx&&!dy))return snapshot();
      // Intersection scale for the focal plane and physical screen-right. Pan
      // re-centers XZ only (height remains the original workbench reference).
      const scale=2*cfg.radius*Math.tan(camera.fov*DEG/2)/(camera.zoom*r.height);
      const spin=cfg.azimuth*DEG, x=Math.cos(spin), z=Math.sin(spin);
      const vertical=Math.sin(cfg.elevation*DEG), {target}=cfg;
      spec=null;cfg=absorb({target:[target[0]-dx*scale*x-dy*scale*z*vertical,target[1],target[2]+dx*scale*z-dy*scale*x*vertical]},cfg);
      if(mode==='orbit')free=cfg;return apply();
    }
    function ray(x,y) {
      const r=rect();
      if (!r||![x,y].every(Number.isFinite)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height) return null;
      ndc.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      camera.updateMatrixWorld();raycaster.setFromCamera(ndc,camera);
      return raycaster.ray.clone();
    }
    function project(x,y,z) {
      const r=rect();if(!r)return null;
      const a=typeof x==='number'?[x,y,z]:normal(x,[]);
      if (a.length!==3 || !a.every(Number.isFinite)) return null;
      const v=new T.Vector3(...a);scratch.copy(v).applyMatrix4(camera.matrixWorldInverse);v.project(camera);
      if (![v.x,v.y,v.z].every(Number.isFinite))return null;
      return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2,ndcX:v.x,ndcY:v.y,depth:v.z,
        visible:scratch.z<0&&Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&Math.abs(v.z)<=1};
    }
    function placeStatus(r=null) {
      const eye = r?.origin || camera.position;
      if (eye.y<=floor.top+EPS) return fail('below-floor');
      camera.getWorldDirection(axis);
      if (-axis.y<minCos-EPS) return fail('shallow-view');
      if (r && -r.direction.y<minCos-EPS) return fail('shallow-ray');
      return {ok:true};
    }
    function inVisibleDepth(r,t) {
      const depth=t*r.direction.dot(camera.getWorldDirection(axis));
      return depth>=camera.near-EPS&&depth<=camera.far+EPS;
    }
    function entry(ray) {
      if (collider.containsPoint(ray.origin)) return 0;
      const p=ray.intersectBox(collider,new T.Vector3());return p ? p.distanceTo(ray.origin):Infinity;
    }
    function visible(o) {
      for (let n=o;n;n=n.parent) if (!n.visible || n.userData?.placementIgnore) return false;
      return true;
    }
    function nearest(r,objects,exclude) {
      const passed=Array.from(objects||[]).filter(o=>o?.isObject3D&&o!==exclude&&visible(o));
      if (!passed.length) return null;
      raycaster.ray.copy(r);raycaster.near=0;raycaster.far=Infinity;
      const hits=[];
      for(const o of passed) {
        o.updateWorldMatrix(true,true);
        for(const hit of raycaster.intersectObject(o,true)) {
          if (hit.object.isMesh && visible(hit.object) && inVisibleDepth(r,hit.distance)) {hits.push({...hit,object:o});break;}
        }
      }
      return hits.sort((a,b)=>a.distance-b.distance)[0]||null;
    }
    function pick(x,y,objects,occluders) {
      const r=ray(x,y);if (!r)return fail('outside-canvas');
      const hit=nearest(r,objects);
      if (!hit)return fail('none');
      const other=nearest(r,occluders);
      if (entry(r)<hit.distance-EPS || (other&&other.distance<hit.distance-EPS)) return fail('occluded');
      return {ok:true,id:hit.object.userData?.id??null,...hit};
    }
    const within = (x,z,b) => x>=b.minX-EPS&&x<=b.maxX+EPS&&z>=b.minZ-EPS&&z<=b.maxZ+EPS;
    function footprintAt(x,z,f) {
      if (!f)return true;
      const vals=[f.minX,f.maxX,f.minZ,f.maxZ];
      return vals.every(Number.isFinite)&&f.minX<=f.maxX&&f.minZ<=f.maxZ&&
        within(x+f.minX,z+f.minZ,floor)&&within(x+f.maxX,z+f.maxZ,floor);
    }
    function ground(x,y, options={}) {
      const r=ray(x,y);if(!r)return fail('outside-canvas');
      const avail=placeStatus(r);if(!avail.ok)return avail;
      const t=(floor.top-r.origin.y)/r.direction.y;
      if (!(t>EPS&&Number.isFinite(t)))return fail('below-floor');
      if(!inVisibleDepth(r,t))return fail('outside-clip');
      const p=r.at(t,new T.Vector3());p.y=floor.top;
      if(!within(p.x,p.z,floor))return fail('outside-floor');
      if(!within(p.x,p.z,area))return fail('outside-workspace');
      if(!footprintAt(p.x,p.z,options.footprint))return fail('footprint-outside');
      const hit=nearest(r,[...options.objects||[],...options.occluders||[]]);
      if(hit && hit.distance<t-EPS)return fail('occluded');
      return {ok:true,point:p,x:p.x,z:p.z};
    }
    function beginDrag(x,y,hit,options={}) {
      const r=ray(x,y);if(!r)return fail('outside-canvas');
      const avail=placeStatus(r);if(!avail.ok)return avail;
      if(!hit?.ok||!hit.object?.isObject3D||!hit.point?.isVector3)return fail('none');
      const fresh=pick(x,y,options.objects||[hit.object],options.occluders);
      if(!fresh.ok)return fresh;
      if(fresh.object!==hit.object)return fail('occluded');
      const p=fresh.point, c=hit.object.getWorldPosition(new T.Vector3());
      if(p.y<floor.top-EPS||p.y>=r.origin.y-EPS)return fail('height-above-eye');
      return {ok:true,id:hit.id,object:hit.object,y:p.y,offsetX:c.x-p.x,offsetZ:c.z-p.z,revision,
        footprint:options.footprint||footprint(T,hit.object,c)};
    }
    function dragPoint(drag,x,y,options={}) {
      if(!drag?.ok||drag.revision!==revision)return fail('camera-changed');
      if(options.objects && !Array.from(options.objects).includes(drag.object))return fail('object-changed');
      if(!visible(drag.object))return fail('object-changed');
      const r=ray(x,y);if(!r)return fail('outside-canvas');
      const avail=placeStatus(r);if(!avail.ok)return avail;
      const t=(drag.y-r.origin.y)/r.direction.y;
      if(!(t>EPS&&Number.isFinite(t)))return fail('height-above-eye');
      if(!inVisibleDepth(r,t))return fail('outside-clip');
      const p=r.at(t,new T.Vector3()), cx=p.x+drag.offsetX,cz=p.z+drag.offsetZ;
      if(!within(p.x,p.z,floor)||entry(r)<t-EPS)return fail('outside-floor');
      if(!within(cx,cz,area))return fail('outside-workspace');
      if(!footprintAt(cx,cz,drag.footprint))return fail('footprint-outside');
      const hit=nearest(r,[...options.objects||[],...options.occluders||[]],drag.object);
      if(hit&&hit.distance<t-EPS)return fail('occluded');
      return {ok:true,point:p,x:cx,z:cz,id:drag.id};
    }
    apply(); // also valid before the first ResizeObserver callback
    resize();
    return Object.freeze({setPose,turn,fixed,frame,resize,zoom,pan,ray,project,ground,pick,placeStatus,beginDrag,dragPoint,snapshot});
  }
  function footprint(T, rootObj, center=rootObj.getWorldPosition(new T.Vector3())) {
    rootObj.updateWorldMatrix(true,true);
    const b=new T.Box3().setFromObject(rootObj,true);
    return {minX:b.min.x-center.x,maxX:b.max.x-center.x,minZ:b.min.z-center.z,maxZ:b.max.z-center.z};
  }
  function floorMesh(T, spec={}) {
    const f={...FLOOR,...spec}, w=f.maxX-f.minX,z=f.maxZ-f.minZ,h=f.top-f.bottom;
    const side=new T.MeshStandardMaterial({color:0x729794,roughness:.91});
    const top=new T.MeshStandardMaterial({color:0xb8d0c6,roughness:.91});
    const bottom=new T.MeshStandardMaterial({color:0x7a9990,roughness:.89,emissive:0x203a34,emissiveIntensity:.37});
    const floor=new T.Mesh(new T.BoxGeometry(w,h,z),[side,side,top,bottom,side,side]);
    floor.position.set((f.minX+f.maxX)/2,(f.top+f.bottom)/2,(f.minZ+f.maxZ)/2);floor.name='sandbox-opaque-floor';
    const seams=[], ly=-h/2-.001;
    for(let x=-w/2+4;x<w/2-.1;x+=4)seams.push(new T.Vector3(x,ly,-z/2),new T.Vector3(x,ly,z/2));
    for(let i=-z/2+4;i<z/2-.1;i+=4)seams.push(new T.Vector3(-w/2,ly,i),new T.Vector3(w/2,ly,i));
    const seamsMesh=new T.LineSegments(new T.BufferGeometry().setFromPoints(seams),new T.LineBasicMaterial({color:0x56746d,transparent:true,opacity:.60,depthWrite:false}));
    seamsMesh.name='underside-panel-seams';seamsMesh.userData.placementIgnore=true;floor.add(seamsMesh);
    return floor;
  }
  function mount(canvas,view, hooks={}) {
    if (!canvas?.addEventListener||!view?.ground)return null;
    let pointer=null,multi=null,disposed=false;const handlers=[];
    const rate=clamp(finite(hooks.degPerPixel,.345),.06,2.5);
    function use(name,fn,opt){canvas.addEventListener(name,fn,opt);handlers.push([name,fn,opt]);}
    const context=()=>hooks.context?.()||{};
    const notice=(name,...a)=>hooks[name]?.(...a);
    const pointerKind=(e)=>e.button===2?'pan':e.button===0?'pending':null;
    const point=e=>[e.clientX,e.clientY],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const boxKey=()=>{const r=canvas.getBoundingClientRect();return [r.left,r.top,r.width,r.height].join(':');};
    const capture=id=>{try{canvas.setPointerCapture?.(id)}catch(_){}};
    const release=id=>{try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture?.(id)}catch(_){}};
    const multiMinimum=12;
    function dropMulti(){
      const current=multi;multi=null;
      if(current)for(const id of current.points.keys())release(id);
    }
    function down(e) {
      const touch=e.pointerType==='touch',id=e.pointerId;
      // After a view/scene interruption, a fresh primary touch or mouse
      // can start again even if the browser did not deliver the old ups.
      if(multi?.external&&!multi.points.has(id)&&(touch?e.isPrimary===true:!!pointerKind(e)))dropMulti();
      if(multi){
        if(touch&&!multi.points.has(id)){
          multi.live=false;multi.points.set(id,point(e));capture(id);
        }
        if(touch)e.preventDefault?.();
        return;
      }
      if(touch&&pointer?.touch&&id!==pointer.id&&e.button===0){
        const p=pointer,next=point(e),span=distance(p.touch,next);
        // A near-coincident duplicate is not evidence of a second
        // finger. Close but distinct fingers first reserve the scene;
        // they only resize it once a measurable span is established.
        if(Number.isFinite(span)&&span>1){
          multi={points:new Map([[p.id,p.touch],[id,next]]),span,live:true,session:p.session,
            revision:view.snapshot().revision,layout:boxKey()};
          // Retire the held object and its preview without releasing the
          // original finger's capture; both contacts now belong to the view.
          finish({pointerId:p.id},true,'multitouch',true);capture(id);
          e.preventDefault?.();
        }
        return;
      }
      const kind=pointerKind(e);if (!kind||pointer||e.isPrimary===false)return;
      const ctx=context(), picked=kind==='pending'&&!ctx.adding?view.pick(e.clientX,e.clientY,ctx.objects,ctx.occluders):null;
      pointer={id,kind,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,picked,touch:touch?point(e):null,
        adding:ctx.adding||null,session:ctx.session,revision:view.snapshot().revision,moved:false,drag:null,applied:false,last:null,
        threshold:touch?7:5};
      capture(id);
      try{canvas.focus?.({preventScroll:true})}catch(_){}
      e.preventDefault?.();
    }
    function preview(p,destination,e) {
      if(p.last && p.last.x===destination.x && p.last.z===destination.z)return;
      if(!p.applied){notice('onDragStart',destination,e);p.applied=true;}
      p.last={x:destination.x,z:destination.z};
      notice('onDrag',destination,e);
    }
    function move(e) {
      if(multi){
        const p=multi,id=e.pointerId;
        if(e.pointerType!=='touch'||!p.points.has(id))return;
        e.preventDefault?.();
        if(!p.live)return;
        if(context().session!==p.session||view.snapshot().revision!==p.revision||boxKey()!==p.layout){
          p.live=false;p.external=true;return;
        }
        p.points.set(id,point(e));
        const span=distance(...p.points.values()),previous=p.span;p.span=span;
        if(span>=multiMinimum&&previous>=multiMinimum&&span!==previous){
          const camera=view.zoom(previous/span);p.revision=camera.revision;
          notice('onCamera',camera,e);
        }
        return;
      }
      const p=pointer;if(!p||e.pointerId!==p.id)return;
      if(p.touch&&e.pointerType==='touch')p.touch=point(e);
      if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<p.threshold)return;
      const ctx=context();
      if(ctx.session!==p.session)return finish(e,true,'scene-changed');
      if(!p.moved) {
        p.moved=true;
        if(p.kind==='pending'){
          const press=p.picked;
          if(!p.adding&&!ctx.adding&&ctx.editable!==false&&press?.ok&&view.snapshot().revision===p.revision){
            const start=view.beginDrag(p.x,p.y,press,{objects:ctx.objects,occluders:ctx.occluders});
            if(start.ok){p.drag=start;p.kind='object';notice('onSelect',press,e);}
          }
          if(p.kind==='pending')p.kind='orbit';
        }
      }
      const dx=e.clientX-p.px,dy=e.clientY-p.py;p.px=e.clientX;p.py=e.clientY;
      if(p.kind==='object') {
        if(ctx.editable===false||ctx.adding)return;
        const destination=view.dragPoint(p.drag,e.clientX,e.clientY,ctx);
        if(destination.ok)preview(p,destination,e);
        else {p.last=null;notice('onBlocked',{operation:'drag',...destination},e);}
      } else if(p.kind==='pan') notice('onCamera',view.pan(dx,dy),e);
      else notice('onCamera',view.turn(-dx*rate,dy*rate),e);
      e.preventDefault?.();
    }
    function finish(e,cancelled,reason=null,keepCapture=false) {
      const p=pointer;if(!p||e.pointerId!==p.id)return false;pointer=null;
      if(p.kind==='object') {
        if(!cancelled) {
          const ctx=context();
          const destination=ctx.session!==p.session?fail('scene-changed'):ctx.editable===false||ctx.adding?fail('edit-closed'):
            view.dragPoint(p.drag,e.clientX,e.clientY,ctx);
          if(destination.ok)preview(p,destination,e);
          else {cancelled=true;reason=destination.reason;notice('onBlocked',{operation:'drag',...destination},e);}
        }
        notice('onDragEnd',{id:p.drag.id,applied:p.applied,cancelled,reason,lost:reason==='lost-capture'},e);
      }
      // Release without a delivered move (e.g. a native interruption) must
      // still not place; measure release against the original CSS position.
      if(!cancelled&&p.kind==='pending'&&!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<p.threshold&&view.snapshot().revision===p.revision) {
        const ctx=context();
        if (ctx.session===p.session && p.adding && p.adding===ctx.adding && ctx.editable!==false) {
          const spot=view.ground(e.clientX,e.clientY,ctx);
          if(spot.ok)notice('onPlace',{type:p.adding,...spot},e);
          else notice('onBlocked',{operation:'place',...spot},e);
        } else if (ctx.session===p.session&&!p.adding&&!ctx.adding&&p.picked?.ok) {
          const hit=view.pick(e.clientX,e.clientY,ctx.objects,ctx.occluders);
          if(hit.ok&&hit.object===p.picked.object)notice('onSelect',hit,e);
        }
      }
      if(!keepCapture)release(p.id);
      return true;
    }
    function end(e,cancelled,reason){
      if(!multi)return finish(e,cancelled,reason);
      const p=multi;
      if(!p.points.delete(e.pointerId))return false;
      // A remaining finger is not a fresh drag, even if it crosses a part.
      p.live=false;
      if(!p.points.size)multi=null;
      release(e.pointerId);return true;
    }
    function cancel(reason='external') {
      if(multi){
        const live=multi.live;multi.live=false;multi.external=true;return live;
      }
      return pointer ? finish({pointerId:pointer.id},true,reason):false;
    }
    function focused() {
      return canvas.getRootNode?.()?.activeElement===canvas || canvas.ownerDocument?.activeElement===canvas ||
        canvas.matches?.(':focus')===true;
    }
    function wheel(e) {
      // Ctrl+wheel is also a browser pinch gesture. Do not claim native page
      // scrolling or shortcuts just because the pointer is over the canvas.
      if(pointer||multi||!focused()||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!Number.isFinite(e.deltaY)||
        !e.deltaY||Math.abs(e.deltaX||0)>Math.abs(e.deltaY))return;
      const unit=e.deltaMode===1?16:e.deltaMode===2?(canvas.getBoundingClientRect()?.height||400):1;
      e.preventDefault?.();notice('onCamera',view.zoom(Math.exp(clamp(e.deltaY*unit,-700,700)*.00085)),e);
    }
    function key(e) {
      if(pointer||multi||e.altKey||e.ctrlKey||e.metaKey)return;
      let a=0,b=0,step=e.shiftKey?24:12;
      if(e.key==='ArrowLeft')a=-step;
      else if(e.key==='ArrowRight')a=step;
      else if(e.key==='ArrowUp')b=step;
      else if(e.key==='ArrowDown')b=-step;
      else return;
      e.preventDefault?.();notice('onCamera',view.turn(a,b),e);
    }
    use('pointerdown',down);use('pointermove',move);use('pointerup',e=>end(e,false));
    use('pointercancel',e=>end(e,true,'pointer-cancel'));use('lostpointercapture',e=>end(e,true,'lost-capture'));
    use('blur',()=>cancel('canvas-blur'));use('keydown',key);use('wheel',wheel,{passive:false});
    use('contextmenu',e=>e.preventDefault?.());
    return Object.freeze({cancel,destroy(){if(disposed)return;disposed=true;cancel('destroy');dropMulti();
      for(const h of handlers)canvas.removeEventListener(...h);}});
  }
  return Object.freeze({create,mount,floorMesh,footprint,FLOOR,AREA});
});
