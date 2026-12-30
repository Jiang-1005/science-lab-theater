/* Original double-slit apparatus on the existing prism stone table.
 * The one campus scene and renderer remain the drawing authority. */
(function(root,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceDoubleSlitHall=api;})(globalThis,function(){'use strict';
 const F=Object.freeze,same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]),finite=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),LIMIT=24;
 const KEEP=new Set(['original-envelope grounded stage foot','original-envelope real steel table leg','physical base apron','optical bench lower timber apron','continuous stone worktop']);
 const FRONT={azimuth:312,elevation:29,zoom:1},READ={azimuth:270,elevation:4,zoom:1},APERTURE={azimuth:275,elevation:8,zoom:1};
 const names={wavelengthNm:'模拟光源',screenDistanceM:'屏距',slitGapMm:'缝距',filterPercent:'单侧减光片',singleWidthMm:'单缝宽度',leftMm:'A 实线',rightMm:'B 虚线',intervals:'间隔数'};
 const diagnoses={'no-fringes':'挡住一缝，不能估读波长','off-peak':'把 A、B 对准亮纹中心','same-peak':'A、B 在同一条亮纹上','wrong-intervals':'数 A、B 之间的间隔，不数亮纹'};
 function install({T,C,G,E,O,scene,prism,workbench,host,canvas,renderer,controlsHost,scope,canEnter,onMode,onDirty,retireHost,returnFocus}={}){
  const old=prism?.stage,parent=old?.root,stone=parent?.getObjectByName('continuous stone worktop');
  if(!T||!C?.solve||!G?.createApparatus||!E?.render||!O?.turn||!scene||!stone||!host||!controlsHost?.ownerDocument||typeof scope!=='function'||typeof canEnter!=='function')return null;
  // Existing support, no new table footprint. Native donor scale is uniform.
  const holder=new T.Group();holder.name='Hall double slit original apparatus mount';holder.position.set(-.36036,.9087679994897843,-.055838998918533334);holder.scale.setScalar(.084);
  const d=controlsHost.ownerDocument,stage=G.createApparatus({THREE:T,orbit:O,scene,mount:holder,makeCanvas:()=>d.createElement('canvas'),maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()??1,opaqueRoots:[scene]});
  if(!stage){holder.removeFromParent();return null;}holder.visible=false;
  const eye=new T.OrthographicCamera();eye.name='Hall double slit shared inspection camera';
  let mode=false,dead=false,oldSession=null,oldVisibility=null,q=C.initial(),clearPercent=100,records=[],invalid=false,notice='',view='walk',orbit={...FRONT},shown=null,dirty=true,held=null,ui=null,frameOwner=null,fail=0,profileWanted=false;
  const active=()=>mode&&!dead,visible=()=>active()&&scope();
  // Optional model intensity cross-section of the original submitted
  // receiving screen. Use its same 601 solved source samples, never
  // infer irradiance from display RGB or create a second optical model.
  const profileNS='http://www.w3.org/2000/svg',profileSVG=(n,a={},text=null)=>{
   const x=d.createElementNS(profileNS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,String(v));if(text!==null)x.textContent=text;return x;
  };
  function clearProfile(reason='await-frame'){
   const y=ui?.profileSvg;if(!y)return;
   if(!y.hidden||y.children?.length)y.replaceChildren();
   y.hidden=true;y.setAttribute('hidden','');y.setAttribute('data-profile-state',reason);
   for(const k of ['data-frame','data-profile-points','data-profile-basis','data-profile-wavelength','data-profile-filter','data-profile-width'])y.removeAttribute(k);
  }
  function profileReady(){
   if(!visible()||view!=='screen'||!profileWanted||held||d.hidden||d.visibilityState==='hidden'||d.hasFocus?.()===false||!shown||shown.solution!==q||!frameOwner)return null;
   const s=stage.sharedStatus(q);if(!s||s.solution!==q||s.view!=='screen'||s.frame!==shown.frame||s.frame!==renderer.info?.render?.frame||
     !['shown','no-fringes','single-diffraction'].includes(s.status)||s.sight==='not-facing'||!overlayClear())return null;
   const paper=receiverNodes()[0],r=canvas.getBoundingClientRect();if(!paper?.isMesh||!r.width||!r.height)return null;
   paper.geometry.computeBoundingBox();const bounds=paper.geometry.boundingBox;if(!bounds)return null;
   const front=new T.Vector3(0,0,1).transformDirection(paper.matrixWorld),way=frameOwner.getWorldDirection(new T.Vector3());
   if(front.dot(way)>-.20)return null;
   // Verify actual nearest solid on the real paper across its width, not
   // an inferred 2D screen. The original built-in cursor may cross a ray;
   // it can use the other visible row. Any unrelated foreground hit
   // invalidates the graph, rather than seeking around a real obstruction.
   scene.updateMatrixWorld(true);frameOwner.updateMatrixWorld(true);
   const ray=new T.Raycaster(),solid=h=>{
    const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
    if(!o.isMesh||!m||m.transparent||m.visible===false||m.colorWrite===false||m.depthWrite===false||m.depthTest===false)return false;
    for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;
   };
   const isCursor=o=>{for(let n=o;n&&n!==stage.root;n=n.parent)if(/^slit-cursor-(?:a|b|solid|dash|tag|letter)/.test(n.name||''))return true;return false;};
   const points=[],height=bounds.max.y-bounds.min.y,midY=(bounds.max.y+bounds.min.y)/2;
   for(const mm of [-14,-7,0,7,14]){
    let hitPaper=false;
    for(const t of [0,.24,-.24]){
     const p=paper.localToWorld(new T.Vector3(bounds.min.x+(bounds.max.x-bounds.min.x)*(mm+15)/30,midY+t*height,(bounds.min.z+bounds.max.z)/2)),z=p.clone().project(frameOwner);
     if(![z.x,z.y,z.z].every(finite)||Math.max(Math.abs(z.x),Math.abs(z.y),Math.abs(z.z))>=1)return null;
     ray.setFromCamera({x:z.x,y:z.y},frameOwner);ray.near=frameOwner.near;ray.far=frameOwner.far;
     const h=ray.intersectObject(scene,true).find(solid);
     if(h?.object===paper){hitPaper=true;points.push(mm);break;}
     if(!h||!isCursor(h.object))return null;
    }
    if(!hitPaper)return null;
   }
   // The original shared receipt remains authoritative after the live
   // ray check. Different normalizations reflect the original model's
   // semantics, not texture light/color or invented measured values.
   const now=stage.sharedStatus(q);if(!now||now.frame!==s.frame||now.solution!==q)return null;
   if(!Array.isArray(q.profile)||q.profile.length!==601||q.profile.some((x,i)=>!finite(x.intensity)||x.intensity<0||x.intensity>1||Math.abs(x.xMm-(-15+i*.05))>1e-8))return null;
   return {receipt:s,solution:q,points};
  }
  function syncProfile(){
   if(!ui)return;
   const wanted=visible()&&view==='screen'&&profileWanted;ui.profileToggle.hidden=view!=='screen'||!visible();
   ui.profileToggle.disabled=ui.profileToggle.hidden||!profileWanted&&(!shown||!!held);
   ui.profileToggle.setAttribute('aria-pressed',String(profileWanted));
   // Reserve the identical fixed dock slot before the new real render,
   // never resize the view when publishing an actual profile.
   ui.profileBox.hidden=!wanted;
   if(!wanted){clearProfile('off');return;}
   const x=profileReady();
   if(!x){ui.profileToggle.title='等待当前真实可见光屏；不保留旧光强曲线。';clearProfile('await-visible-screen');return;}
   const Q=x.solution,s=x.receipt,y=ui.profileSvg,basis=Q.diffraction?'single-slit-peak':'unattenuated-double-peak',
    title=Q.diffraction?'模型光强 · 单缝各自峰=1':'模型光强 · 双缝无减光峰=1',X=28,X1=308,Y=16,Y1=63,
    xx=v=>X+(v+15)*(X1-X)/30,yy=v=>Y1-v*(Y1-Y),ink='#215b54';
   const nodes=[profileSVG('title',{},title+'；横轴是原光屏的毫米位置，相对模型光强而非实物测量。'),profileSVG('text',{x:160,y:11,'text-anchor':'middle','font-size':10.5,'font-weight':700,fill:ink},title)];
   for(const i of [0,.5,1]){nodes.push(profileSVG('line',{x1:X,x2:X1,y1:yy(i),y2:yy(i),stroke:i===0?'#657e73':'#d3e0d8','stroke-width':.65}));
    nodes.push(profileSVG('text',{x:24,y:yy(i)+3.6,'text-anchor':'end','font-size':10,fill:'#476a61'},String(i)));
   }
   for(const mm of [-15,0,15]){nodes.push(profileSVG('line',{x1:xx(mm),x2:xx(mm),y1:Y1,y2:Y1+4,stroke:'#657e73','stroke-width':.7}));
    nodes.push(profileSVG('text',{x:xx(mm),y:Y1+15,'text-anchor':mm===15?'end':'middle','font-size':10.5,fill:'#476a61'},mm===15?'15 mm':String(mm)));
   }
   const data=Q.profile.map(p=>xx(p.xMm)+','+yy(p.intensity)).join(' ');
   nodes.push(profileSVG('polyline',{points:data,fill:'none',stroke:'#146e68','stroke-width':1.3,'stroke-linecap':'round','stroke-linejoin':'round','data-slit-intensity-curve':'601'}));
   if(Q.filter?.percent!==0){
    const marks=[['A',Q.params.leftMm,'#9b5f26',''],['B',Q.params.rightMm,'#425b9b','3 2']];
    for(const [name,mm,color,dash] of marks){const a=xx(mm);
     nodes.push(profileSVG('line',{x1:a,x2:a,y1:Y,y2:Y1,stroke:color,'stroke-width':.85,'stroke-dasharray':dash,'data-profile-cursor':name,'data-mm':mm}));
     // Different baseline heights if A/B are close, keeping their letters
     // clear at both edges while retaining exact same-axis markers.
     const v=name==='A'?Y+9:Y1-3;
     nodes.push(profileSVG('text',{x:a+(a>X1-10?-3:3),y:v,'text-anchor':a>X1-10?'end':'start','font-size':10,'font-weight':700,fill:color,stroke:'#fffdf1','stroke-width':2,'paint-order':'stroke'},name));}
   }else if(Q.diffraction){
    for(const mm of Q.diffraction.firstMinimaOnScreen){const a=xx(mm);nodes.push(profileSVG('path',{d:'M'+(a-2.6)+' '+(Y1-4)+'L'+a+' '+Y1+' '+(a+2.6)+' '+(Y1-4),fill:'none',stroke:'#875629','stroke-width':1.35,'data-profile-first-minimum':mm}));}
   }
   y.setAttribute('data-frame',String(s.frame));y.setAttribute('data-profile-points','601');y.setAttribute('data-profile-basis',basis);y.setAttribute('data-profile-wavelength',String(Q.params.wavelengthNm));y.setAttribute('data-profile-filter',String(Q.filter?.percent??100));y.setAttribute('data-profile-width',String(Q.diffraction?.widthMm??0));
   y.setAttribute('data-profile-state','active');y.setAttribute('aria-label',title+'；原屏横轴−15至15毫米，601模型点，非真实物理测量。');
   y.replaceChildren(...nodes);y.hidden=false;y.removeAttribute('hidden');ui.profileToggle.title=title+'，同一实际光屏模型；非实测。';
  }

  function mark(){dirty=true;shown=null;fail=0;onDirty?.();sync();}
  function release(redraw=true){
   const p=held;held=null;if(!p)return false;
   if(p.source&&stage.pressSource(false)&&redraw)mark();
   try{if(host.hasPointerCapture?.(p.id))host.releasePointerCapture(p.id);}catch(_){}sync();return true;
  }
  function invalidate(){const changed=!!(held||shown||frameOwner||!dirty||fail);release(false);stage.retireShared();frameOwner=null;if(changed)mark();else if(ui){ui.element.hidden=!visible();syncProfile();}}
  function begin(){
   if(dead||active()||workbench?.active()||!canEnter()||!prism.session||!prism.controls)return false;
   const children=parent.children.filter(x=>x!==holder),kept=children.filter(o=>KEEP.has(o.name));
   if(kept.length!==12)return false;
   oldSession=prism.session;oldVisibility=new Map(children.map(o=>[o,o.visible]));retireHost?.();
   try{old.deactivate();for(const o of children)if(!KEEP.has(o.name)&&o!==prism.anchor)o.visible=false;parent.add(holder);holder.visible=true;mode=true;view='walk';orbit={...FRONT};prism.controls.setVisible(false);mark();return true;}
   catch(_){mode=false;holder.visible=false;holder.removeFromParent();for(const [o,v] of oldVisibility)o.visible=v;old.update(oldSession.getState());oldVisibility=oldSession=null;return false;}
  }
  function end({restoreControls=true}={}){
   if(!active())return false;profileWanted=false;release(false);stage.retireShared();mode=false;holder.visible=false;holder.removeFromParent();view='walk';shown=null;frameOwner=null;dirty=true;
   for(const [o,v] of oldVisibility??[])o.visible=v;const prior=oldSession;oldVisibility=oldSession=null;parent.updateWorldMatrix(true,true);
   if(prior&&prior===prism.session){old.update(prior.getState());prism.controls?.update?.(prior.getState());if(restoreControls)prism.controls?.setVisible?.(true);}
   sync();return true;
  }
  function dispose(){if(dead)return;end({restoreControls:false});dead=true;stage.destroy();holder.removeFromParent();ui?.element.remove();}
  function input(camera){const r=canvas.getBoundingClientRect(),gl=renderer.getContext?.(),dpi=renderer.getPixelRatio?.()??(gl?.drawingBufferWidth/r.width);return{renderer,scene,camera,canvas,dpi};}
  function applyPose(p){eye.position.fromArray(p.position);eye.up.fromArray(p.up);eye.left=p.left;eye.right=p.right;eye.top=p.top;eye.bottom=p.bottom;eye.near=p.near;eye.far=p.far;eye.lookAt(new T.Vector3(...p.target));eye.updateProjectionMatrix();eye.updateMatrixWorld(true);}
  function cameraFor(walker){
   if(view==='walk')return walker;
   const o={solution:q,clearPercent,view, camera:orbit},p=stage.poseShared(o,input(walker));if(!p)return null;
   // Orthographic overview: a nearby eye on the same viewing axis keeps
   // exactly the native projection, while staying inside this real hall.
   // The two measurement close-ups keep the donor's original eye exactly.
   let result=p;
   if(view==='orbit'||view==='top'||view==='front'){
    const target=new T.Vector3(...p.target),dir=new T.Vector3(...p.position).sub(target).normalize(),v=target.clone().addScaledVector(dir,1.65);
    result={...p,position:v.toArray()};
   }
   const [x,y,z]=result.position;if(y<.04||y>3.5||prism.door.classify({x,z})!=='inside')return null;
   applyPose(result);
   if(view==='screen')fitScreenAside();
   else if(view==='aperture')fitApertureAside();
   return eye;
  }
  const rectKey=r=>[r.left,r.top,r.width,r.height].join('|');
  function current(){
   if(!visible()||!shown||frameOwner===null||shown.solution!==q)return null;
   const s=stage.sharedStatus(q);if(!s||s.frame!==shown.frame){mark();return null;}
   return s;
  }
  function projectedBounds(nodes,cam,r,clip){
   if(!cam||nodes.some(n=>!n?.geometry?.attributes?.position))return null;
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(const n of nodes){const a=n.geometry.attributes.position;for(let i=0;i<a.count;i++){const v=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(n.matrixWorld).project(cam);if(![v.x,v.y,v.z].every(finite)||(clip&&(Math.abs(v.x)>1||Math.abs(v.y)>1)))return null;const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}
   return finite(left)&&finite(top)&&finite(right)&&finite(bottom)?{left,top,right,bottom}:null;
  }
  const receiverNodes=()=>['slit-fringe-screen','slit-screen-millimeter-scale'].map(n=>stage.root.getObjectByName(n));
  const rectOf=el=>!el||el.hidden?null:el.getBoundingClientRect();
  const intersects=(b,a)=>a&&a.width>0&&a.height>0&&b.left<a.left+a.width&&b.right>a.left&&b.top<a.top+a.height&&b.bottom>a.top;
  function overlayClear(){
   if(view!=='screen'||!ui)return true;
   // Read the real projected screen and scale, not an invented fixed box.
   // A dock/open overlay may not turn hidden marks into a valid observation.
   const b=projectedBounds(receiverNodes(),frameOwner,canvas.getBoundingClientRect(),true);
   return !!b&&![rectOf(ui.element),rectOf(d.querySelector('.topbar'))].some(a=>intersects(b,a));
  }
  function fitScreenAside(){
   if(!ui)return;
   const r=canvas.getBoundingClientRect(),panel=rectOf(ui.element),bar=rectOf(d.querySelector('.topbar')),b=projectedBounds(receiverNodes(),eye,r,true),tabs=[];
   for(const side of ['a','b'])stage.root.getObjectByName('slit-cursor-tag-'+side)?.traverseVisible(n=>{
    if(n.isMesh&&n.geometry?.attributes?.position)tabs.push(n);
   });
   const paper=receiverNodes()[0],tabsFacing=paper&&eye.getWorldDirection(new T.Vector3())
    .dot(new T.Vector3(0,0,1).transformDirection(paper.matrixWorld))<=-.10,
    tabBounds=tabs.map(n=>projectedBounds([n],eye,r,true)),
    tabCovered=tabsFacing&&tabBounds.some(b=>b&&[panel,bar].some(a=>intersects(b,a)));
   // Keep the original native projection exactly whenever the paper, ruler
   // and the real labelled cursor grips already clear the interface.
   if(!b||(![panel,bar].some(a=>intersects(b,a))&&!tabCovered))return;
   const middle=r.top+r.height/2;
   if((panel&&panel.height>0&&panel.top+panel.height/2<=middle)||(bar&&bar.height>0&&bar.top+bar.height/2>=middle))return;
   const top=Math.max(r.top,bar&&bar.height>0?bar.top+bar.height:r.top)+6,
    bottom=Math.min(r.top+r.height,panel&&panel.height>0?panel.top:r.top+r.height)-6;
   if(!(bottom>top))return;
   // Frame the entire existing receiver (including both physical grips),
   // not only the printed stripes. Its actual geometry supplies the fit;
   // the original optical pixel and visibility tests still decide validity.
   const stock=stage.root.getObjectByName('slit-screen-facing'),meshes=[];
   stock?.traverseVisible(n=>{if(n.isMesh&&n.geometry?.attributes?.position)meshes.push(n);});
   const full=projectedBounds(meshes,eye,r,false);
   if(!full||!(full.bottom>full.top&&full.right>full.left))return;
   const k=Math.min(1,(bottom-top)/(full.bottom-full.top),(r.width-12)/(full.right-full.left));
   if(!(k>0))return;
   const mid=(full.top+full.bottom)/2,half=(full.bottom-full.top)*k/2,
    target=clamp(mid,top+half,bottom-half),old={left:eye.left,right:eye.right,top:eye.top,bottom:eye.bottom},
    height=(old.top-old.bottom)/k,width=(old.right-old.left)/k,centerX=(old.left+old.right)/2,
    aimY=old.top-(mid-r.top)/r.height*(old.top-old.bottom);
   eye.left=centerX-width/2;eye.right=centerX+width/2;
   eye.top=aimY+(target-r.top)/r.height*height;eye.bottom=eye.top-height;eye.updateProjectionMatrix();
   const after=projectedBounds(receiverNodes(),eye,r,true),axis=receiverNodes()[1],attr=axis?.geometry?.attributes?.position;
   // Keep a readable physical ruler, not an enlarged claim about tiny
   // marks. Require a conservative 12 CSS-pixel physical scale face in
   // an adapted view. This guards display size, not glyph rendering.
   let rulerLength=0;
   if(attr?.count){
    let lo=Infinity,hi=-Infinity,x=0,z=0;
    for(let i=0;i<attr.count;i++){lo=Math.min(lo,attr.getY(i));hi=Math.max(hi,attr.getY(i));x+=attr.getX(i);z+=attr.getZ(i);}
    x/=attr.count;z/=attr.count;
    const u=new T.Vector3(x,lo,z).applyMatrix4(axis.matrixWorld).project(eye),
     v=new T.Vector3(x,hi,z).applyMatrix4(axis.matrixWorld).project(eye);
    rulerLength=Math.hypot((v.x-u.x)*r.width/2,(v.y-u.y)*r.height/2);
   }
   const tabFit=()=>{
    if(!tabCovered)return true;
    if(!tabs.length||tabs.some(n=>{const b=projectedBounds([n],eye,r,true);return !b||[panel,bar].some(a=>intersects(b,a));}))return false;
    // The existing label is itself a draggable solid. A fitted view
    // must retain meaningful physical label size, not just expose a sliver.
    for(const side of ['a','b']){
     const n=stage.root.getObjectByName('slit-cursor-letter-'+side),a=n?.geometry?.attributes?.position;
     if(!a?.count)return false;
     let lo=Infinity,hi=-Infinity,x=0,z=0;
     for(let i=0;i<a.count;i++){lo=Math.min(lo,a.getY(i));hi=Math.max(hi,a.getY(i));x+=a.getX(i);z+=a.getZ(i);}
     x/=a.count;z/=a.count;
     const u=new T.Vector3(x,lo,z).applyMatrix4(n.matrixWorld).project(eye),v=new T.Vector3(x,hi,z).applyMatrix4(n.matrixWorld).project(eye);
     if(!(Math.hypot((u.x-v.x)*r.width/2,(u.y-v.y)*r.height/2)>=12))return false;
    }
    return true;
   };
   if(!after||!(rulerLength>=12)||[panel,bar].some(a=>intersects(after,a))||!tabFit()){Object.assign(eye,old);eye.updateProjectionMatrix();}
  }
  function fitApertureAside(){
   if(!ui)return;
   const r=canvas.getBoundingClientRect(),panel=rectOf(ui.element),bar=rectOf(d.querySelector('.topbar')),
    stock=stage.root.getObjectByName('slit-aperture-facing'),legend=stage.root.getObjectByName('slit-drawing-scale-legend'),
    plate=stage.root.getObjectByName('slit-aperture-plate'),hand=stage.root.getObjectByName('slit-shutter-handle'),grips=[];
   hand?.traverseVisible(n=>{if(n.isMesh&&n.geometry?.attributes?.position)grips.push(n);});
   const critical=[legend,plate,...grips],oldBounds=critical.map(n=>projectedBounds([n],eye,r,true));
   if(!oldBounds.every(Boolean)||!oldBounds.some(b=>[panel,bar].some(a=>intersects(b,a))))return;
   const middle=r.top+r.height/2;
   if((panel&&panel.height>0&&panel.top+panel.height/2<=middle)||(bar&&bar.height>0&&bar.top+bar.height/2>=middle))return;
   const top=Math.max(r.top,bar&&bar.height>0?bar.top+bar.height:r.top)+6,
    bottom=Math.min(r.top+r.height,panel&&panel.height>0?panel.top:r.top+r.height)-6;
   if(!(bottom>top))return;
   const meshes=[];stock?.traverseVisible(n=>{if(n.isMesh&&n.geometry?.attributes?.position)meshes.push(n);});
   const full=projectedBounds(meshes,eye,r,false);
   if(!full||!(full.bottom>full.top&&full.right>full.left))return;
   const k=Math.min(1,(bottom-top)/(full.bottom-full.top),(r.width-12)/(full.right-full.left));
   if(!(k>0))return;
   const mid=(full.top+full.bottom)/2,half=(full.bottom-full.top)*k/2,
    target=clamp(mid,top+half,bottom-half),old={left:eye.left,right:eye.right,top:eye.top,bottom:eye.bottom},
    height=(old.top-old.bottom)/k,width=(old.right-old.left)/k,centerX=(old.left+old.right)/2,
    aimY=old.top-(mid-r.top)/r.height*(old.top-old.bottom);
   eye.left=centerX-width/2;eye.right=centerX+width/2;
   eye.top=aimY+(target-r.top)/r.height*height;eye.bottom=eye.top-height;eye.updateProjectionMatrix();
   // Existing virtual slit plate is magnified in the model. Do not turn
   // an obstructed view into a tiny, equally unhelpful one. Measure the
   // actual stock span and legend face, not a guessed model parameter.
   const span=(n,axis)=>{
    const a=n?.geometry?.attributes?.position;if(!a?.count)return 0;
    let lo=Infinity,hi=-Infinity;const mid=new T.Vector3();
    for(let i=0;i<a.count;i++){const v=new T.Vector3().fromBufferAttribute(a,i);lo=Math.min(lo,v.getComponent(axis));hi=Math.max(hi,v.getComponent(axis));mid.add(v);}
    mid.multiplyScalar(1/a.count);
    const u=mid.clone().setComponent(axis,lo).applyMatrix4(n.matrixWorld).project(eye),v=mid.clone().setComponent(axis,hi).applyMatrix4(n.matrixWorld).project(eye);
    return Math.hypot((v.x-u.x)*r.width/2,(v.y-u.y)*r.height/2);
   };
   if(!(span(legend,1)>=12&&span(plate,0)>=120)||critical.some(n=>{
    const b=projectedBounds([n],eye,r,true);return !b||[panel,bar].some(a=>intersects(b,a));
   })){Object.assign(eye,old);eye.updateProjectionMatrix();}
  }
  function frame(walker){
   if(!visible()){invalidate();return false;}
   const c0=view==='walk'?walker:eye;
   if(!dirty&&frameOwner===c0&&stage.sharedFrameUnchanged(q,input(c0)))return true;
   if(fail>=3)return true; // no unbounded failed proving loop
   shown=null;const camera=cameraFor(walker);if(!camera){stage.retireShared();fail++;sync();return true;}
   const o={solution:q,clearPercent,view:view==='walk'?'front':view,camera:orbit},i=input(camera),token=stage.prepareShared(o,i);
   if(!token){fail++;sync();return true;}
   const gl=renderer.getContext(),before=renderer.info?.render?.frame;
   try{renderer.render(scene,camera);}catch(_){stage.retireShared();fail++;sync();return true;}
   const count=renderer.info?.render;
   const committed=count?.triangles>0&&Number.isSafeInteger(before)&&count.frame>before&&stage.commitShared(token,{renderer,scene,camera,gl,frame:count.frame});
   if(!committed){stage.retireShared();fail++;sync();return true;}
   frameOwner=camera;shown=committed;dirty=false;fail=0;sync();return true;
  }
  function changeView(next,angle){
   if(!visible())return false;release(false);stage.retireShared();view=next;orbit={...(angle??(next==='screen'?READ:next==='aperture'?APERTURE:FRONT))};notice='';mark();returnFocus?.();return true;
  }
  function applyAdjustment(key,value){
   const raw={...q.params,[key]:Number(value)};if(key==='filterPercent'&&raw.filterPercent!==0)delete raw.singleWidthMm;
   const next=C.solve(raw);if(!next.ok){invalid=true;notice=next.code==='marker-order'?'A 必须在 B 左边，且两条线不能重合。':next.message;sync();return false;}
   invalid=false;if(key==='filterPercent'&&raw.filterPercent>0)clearPercent=raw.filterPercent;
   notice='';if(same(q.params,next.params)){sync();return true;}
   q=next;mark();return true;
  }
  function adjust(key,value){if(!visible()||!current())return false;release(false);return applyAdjustment(key,value);}
  function problem(s){
   if(invalid)return notice||'卡标次序无效';
   if(!q.measurement.reliable)return diagnoses[q.measurement.reason]??'请检查卡标与间隔数';
   if(!s)return fail?'当前真实视角不可用，请全台或对正':'等待仪器真实画面';
   if(view!=='screen')return '进入读屏近景，核对亮纹';
   if(!overlayClear())return '光屏或尺被界面遮挡，请扩大显示区域';
   return s.sight==='shown'?'':s.sight==='selected-obscured'?'A、B之间所选条纹不可辨，请对正':s.sight==='not-facing'?'当前看不到屏面，请对正':'条纹不可辨，请对正';
  }
  function save(){
   const s=current();if(problem(s)){sync();return false;}
   const x=C.capture(q);if(!x.ok||!x.eligible)return false;
   if(records.length&&same(records.at(-1).params,q.params))notice='设定未变，保留上一条';
   else if(records.length>=LIMIT)notice='记录已满24条，原记录保留';
   else{records=[...records,x.record];notice=records.length===LIMIT?'已记录 · 24条已满':'已记录';}sync();return true;
  }
  function reset(){if(!visible()||!current())return false;release(false);q=C.initial();clearPercent=100;invalid=false;notice='';return changeView('walk');}
  function clear(){if(!visible()||!current()||!records.length)return false;records=[];notice='';sync();return true;}
  function basis(){const r=canvas.getBoundingClientRect(),c=frameOwner;return {rect:rectKey(r),camera:c,projection:c?.projectionMatrix.clone(),world:c?.matrixWorld.clone(),left:r.left,top:r.top,right:r.left+r.width,bottom:r.top+r.height};}
  function good(e,p,released=false){
   if(!p||p.id!==e.pointerId||e.isPrimary===false||e.pointerType!==p.type||!finite(e.timeStamp)||e.timeStamp<p.at)return false;
   if(!visible()||!host.hasPointerCapture?.(p.id)||(!released&&e.buttons!==1)||(released&&(e.button!==0||e.buttons!==0))){release();return false;}
   if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||!finite(e.clientX)||!finite(e.clientY)){release();return false;}
   if(!current())return false;
   const b=basis();if(b.rect!==p.b.rect||b.camera!==p.b.camera||!b.projection?.equals(p.b.projection)||!b.world?.equals(p.b.world)){release();return false;}
   p.at=e.timeStamp;return true;
  }
  function pointAvailable(e){
   for(const el of [ui?.element,d.querySelector('.topbar')]){
    if(!el||el.hidden)continue;const r=el.getBoundingClientRect();if(r.width>0&&r.height>0&&e.clientX>=r.left&&e.clientX<=r.left+r.width&&e.clientY>=r.top&&e.clientY<=r.top+r.height)return false;
   }return true;
  }
  function down(e){
   if(!visible())return false;
   if(held){if(e.pointerId!==held.id)release();return true;}
   if(e.isPrimary===false||e.button!==0||e.buttons!==1||e.altKey||e.ctrlKey||e.shiftKey||e.metaKey||!finite(e.pointerId)||!finite(e.timeStamp)||!finite(e.clientX)||!finite(e.clientY)||!pointAvailable(e)||!current())return true;
   let target=null,source=false;
   if(view==='screen')target=stage.pickCursor(e.clientX,e.clientY);
   else{target=stage.pickCarriage(e.clientX,e.clientY)||stage.pickShutter(e.clientX,e.clientY);if(!target&&stage.pickSource(e.clientX,e.clientY)){target={part:'wavelengthNm'};source=true;}}
   if(invalid&&target)return true;
   try{host.setPointerCapture(e.pointerId);}catch(_){return true;}if(!host.hasPointerCapture?.(e.pointerId))return true;
   const b=basis();held={id:e.pointerId,type:e.pointerType,at:e.timeStamp,x:e.clientX,y:e.clientY,b,target,source,start:q,view,moved:false,origin:target?.part==='screenDistanceM'?C.limits.screenDistanceM.indexOf(q.params.screenDistanceM):target?Math.round(q.params[target.part]*20):0};
   held.idx=held.origin;
   if(source){if(!stage.pressSource(true)){release(false);return true;}mark();}sync();return true;
  }
  function move(e,released=false){
   const p=held;if(!p||p.id!==e.pointerId)return false;
   // A free orbit uses the last actual displayed camera; after a new image
   // its own camera is re-leased, never an old apparatus projection.
   if(!p.target&&p.moved&&shown&&frameOwner){p.b=basis();}
   if(!good(e,p,released))return true;
   const dx=e.clientX-p.x,dy=e.clientY-p.y,dist=Math.hypot(dx,dy),target=p.target,b=p.b;
   if(!target){if(released||(!p.moved&&dist<4))return true;p.moved=true;p.x=e.clientX;p.y=e.clientY;view=p.view==='screen'||p.view==='aperture'?p.view:'orbit';orbit=O.turn(orbit,-dx*.6,dy*.6);stage.retireShared();mark();return true;}
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom||!pointAvailable(e)){if(p.source||target.part==='filterPercent')release();return true;}
   if(p.source){if(q!==p.start||dist>6||!stage.pickSource(e.clientX,e.clientY,true)){release();return true;}if(released){const i=C.limits.wavelengthNm.indexOf(q.params.wavelengthNm);release(false); // release invalidates its physical pressed frame
      const v=C.limits.wavelengthNm[(i+1)%4],n=C.solve({...q.params,wavelengthNm:v});if(n.ok){q=n;invalid=false;notice='';mark();}}
     return true;}
   const n2=target.dx*target.dx+target.dy*target.dy;
   if(target.part==='filterPercent'){
    if(q!==p.start){release();return true;}if(dist>4)p.moved=true;
    const n=Math.sqrt(n2),along=n?(dx*target.dx+dy*target.dy)/n:0,across=n?Math.abs(dx*target.dy-dy*target.dx)/n:Infinity,towards=target.down?-along:along;
    if(p.moved&&(n<3||towards< -Math.max(6,n*.3)||across>Math.max(8,n*.38)||Math.abs(along)>n*1.65+5)){release();return true;}
    const can=p.moved?towards>=Math.max(4,n*.36)&&across<=Math.max(6,n*.32):!!stage.pickShutter(e.clientX,e.clientY);
    if(released&&can){const v=target.down?clearPercent:0;release(false);applyAdjustment('filterPercent',v);}return true;
   }
   if(target.part==='screenDistanceM'){
    if(q.params.screenDistanceM!==C.limits.screenDistanceM[p.idx]||!stage.carriagePresented(C.limits.screenDistanceM[p.idx])){release();return true;}
    const raw=p.origin+4*(dx*target.dx+dy*target.dy)/n2;if(Math.abs(raw-p.idx)<.56||!p.moved&&dist<4)return true;
    const i=clamp(Math.round(raw),0,3);if(i!==p.idx){p.idx=i;p.moved=true;applyAdjustment(target.part,C.limits.screenDistanceM[i]);}return true;
   }
   if(view!=='screen'){release();return true;}
   const along=(dx*target.dx+dy*target.dy)/Math.sqrt(n2),tick=clamp(Math.round(p.origin+20*along/Math.sqrt(n2)),-300,300);
   if(!p.moved&&Math.abs(along)<1||tick===p.idx)return true;p.moved=true;
   if(applyAdjustment(target.part,tick/20))p.idx=tick;return true;
  }
  function up(e,type){
   const p=held;if(!p||p.id!==e.pointerId)return false;
   if(type==='lostpointercapture'&&host.hasPointerCapture?.(p.id))return true;
   if(type==='pointerup'&&(!finite(e.timeStamp)||e.timeStamp<p.at||e.pointerType!==p.type||e.isPrimary===false))return true;
   if(type==='pointerup')move(e,true);release();return true;
  }
  function key(e,k){
   if(!visible())return false;
   if(ui.element.contains(e.target)&&e.target!==host)return false;
   if(e.altKey||e.ctrlKey||e.metaKey)return true;
   if(k==='escape'||k==='home'){release();changeView('walk');return true;}
   if(k==='+'||k==='='){changeView('screen');return true;}
   if(k==='-'){changeView('walk');return true;}
   const a={arrowleft:[-15,0],arrowright:[15,0],arrowup:[0,15],arrowdown:[0,-15]}[k];if(a){const v=view==='walk'?'orbit':view;changeView(v,O.turn(orbit,...a));return true;}
   return false;
  }
  function buildControls(){
   const el=d.createElement('section');el.id='slit-hall-controls';el.className='optical-hall-controls slit-hall-controls';el.hidden=true;el.setAttribute('aria-label','双缝干涉');
   const add=(tag,text,p=el,id)=>{const n=d.createElement(tag);if(id)n.id=id;if(text)n.textContent=text;p.append(n);return n;},
    button=(p,id,text,fn)=>{const n=add('button',text,p,id);n.type='button';n.addEventListener('click',fn);return n;};
   const row=add('div','',el,'slit-hall-mode');row.className='optical-hall-row';button(row,'slit-hall-prism','三棱镜',()=>onMode('prism'));button(row,'slit-hall-workbench','光路工坊',()=>onMode('workbench'));
   const views=add('div','',el,'slit-hall-views');views.className='optical-hall-row';const fullBtn=button(views,'slit-hall-full','全台',()=>changeView('walk')),apertureBtn=button(views,'slit-hall-aperture','缝片',()=>changeView('aperture')),readBtn=button(views,'slit-hall-read','读屏',()=>changeView('screen'));
   const count=add('select','',views,'slit-hall-near-intervals');count.setAttribute('aria-label','读屏间隔数');for(let i=1;i<=12;i++){const o=add('option',i+' 间隔',count);o.value=String(i);}count.addEventListener('change',()=>{if(!adjust('intervals',count.value))sync();});
   const saveBtn=button(views,'slit-hall-save','记一次',save);
   const profileToggle=button(views,'slit-hall-profile-toggle','光强',()=>{if(!visible()||view!=='screen'||!profileWanted&&!current())return;profileWanted=!profileWanted;mark();});profileToggle.hidden=true;profileToggle.setAttribute('aria-pressed','false');profileToggle.setAttribute('aria-label','显示原屏横向模型光强曲线');
   const live=add('output','',el,'slit-hall-diagnosis');live.setAttribute('aria-live','polite');
   const profileBox=add('div','',el,'slit-hall-profile-box');profileBox.hidden=true;const profileSvg=profileSVG('svg',{id:'slit-hall-profile-svg',viewBox:'0 0 320 82',role:'img',hidden:'','aria-label':'当前光屏模型相对光强'});profileSvg.id='slit-hall-profile-svg';profileSvg.hidden=true;profileBox.append(profileSvg);
   const drawer=add('details','',el,'slit-hall-params');drawer.className='optical-hall-drawer';add('summary','器材与参数',drawer);
   const fields=add('div','',drawer);fields.className='optical-hall-param';const inputs=new Map();
   const values={wavelengthNm:C.limits.wavelengthNm,screenDistanceM:C.limits.screenDistanceM,slitGapMm:C.limits.slitGapMm,filterPercent:[100,50,25,0],singleWidthMm:[0,.05,.08,.12],intervals:Array.from({length:12},(_,i)=>i+1)};
   const unit={wavelengthNm:' nm',screenDistanceM:' m',slitGapMm:' mm',filterPercent:'%',singleWidthMm:' mm'};
   for(const key of Object.keys(names)){const lab=add('label','',fields);add('span',names[key],lab);const n=add(values[key]?'select':'input','',lab,'slit-hall-'+key);n.setAttribute('aria-label',names[key]);if(values[key])for(const v of values[key]){const opt=add('option',key==='singleWidthMm'&&v===0?'仅比较双缝':String(v)+(unit[key]??''),n);opt.value=String(v);}
    else{n.type='range';n.min='-15';n.max='15';n.step='.05';}const val=add('output','',lab);n.addEventListener(values[key]?'change':'input',()=>{if(!adjust(key,n.value))sync();});inputs.set(key,{n,lab,val});}
   const modelRead=add('output','',drawer,'slit-hall-model-reading');modelRead.hidden=true;modelRead.setAttribute('aria-label','当前呈现模型的光学数据');modelRead.setAttribute('aria-live','polite');
   button(drawer,'slit-hall-reset','复位仪器',reset);
   const journal=add('details','',el,'slit-hall-journal');journal.className='optical-hall-drawer';const summary=add('summary','对照记录 0',journal),evidence=add('div','',journal,'slit-hall-evidence');evidence.className='optical-hall-evidence';const clearBtn=button(journal,'slit-hall-clear','清空记录',clear);
   controlsHost.append(el);return {element:el,row,views,fullBtn,apertureBtn,readBtn,count,saveBtn,live,drawer,fields,inputs,modelRead,journal,summary,evidence,clearBtn,profileToggle,profileBox,profileSvg};
  }
  const mm=v=>Number(v).toFixed(2).replace('-','−');
  function modelReading(solution){
   // Restore the original independent lesson's expressed scientific
   // quantities, read only from the same actual solved q. These are
   // model values, not a new or invented physical measurement.
   if(!solution.filter)return '';
   if(solution.diffraction){const f=solution.diffraction;return '中央亮带 '+mm(f.centralWidthMm)+' mm（相对各自峰值；首暗线 '+(f.firstMinimaOnScreen.length?f.firstMinimaOnScreen.map(mm).join(' / ')+' mm':'在屏外')+'）';}
   if(solution.filter.percent===0)return '双缝条纹消失 · 相对光强 0.25（忽略单缝衍射）';
   const f=solution.filter;return '条纹间距 '+Number(solution.spacingMm.toFixed(3))+' mm · 对比度 '+f.visibility.toFixed(3)+' · 亮峰 '+f.max.toFixed(4)+' / 暗谷 '+f.min.toFixed(4);
  }
  function observedReading(m){
   if(!m?.reliable||!finite(m.estimateNm))return '';
   const rounded=Number(m.estimateNm.toFixed(1)),approx=Math.abs(rounded-m.estimateNm)>1e-8?'约 ':'';
   return 'Δx '+mm(m.separationMm)+' mm／'+m.inputIntervals+' 间隔 · 估读 '+approx+rounded+' nm';
  }
  function placeApertureField(){
   // Keep the original single parameter control usable at its actual
   // apparatus. A blocked slit exposes the existing width instead of
   // the double-slit gap; the original drawer owns both on return.
   const near=visible()&&view==='aperture'?(q.filter?.percent===0?'singleWidthMm':'slitGapMm'):null;
   for(const [key,next] of [['slitGapMm','filterPercent'],['singleWidthMm','leftMm']]){
    const lab=ui.inputs.get(key).lab;
    if(key===near){if(lab.parentElement!==ui.views)ui.views.insertBefore(lab,ui.readBtn);}
    else if(lab.parentElement!==ui.fields)ui.fields.insertBefore(lab,ui.inputs.get(next).lab);
   }
  }
  function sync(){
   if(!ui)return;ui.element.hidden=!visible();placeApertureField();if(!active()){syncProfile();return;}
   const close=view!=='walk',screen=view==='screen';ui.row.hidden=close;ui.drawer.hidden=close;ui.journal.hidden=close;ui.element.toggleAttribute('data-near',close);
   ui.fullBtn.hidden=!close;ui.apertureBtn.hidden=close;ui.count.hidden=!screen;ui.saveBtn.hidden=!screen;ui.readBtn.textContent=screen?'对正':'读屏';ui.count.value=String(q.params.intervals);ui.count.disabled=!shown||!!held||q.filter?.percent===0;
   for(const [key,{n,lab,val}] of ui.inputs){const v=key==='filterPercent'?q.filter?.percent??100:key==='singleWidthMm'?q.diffraction?.widthMm??0:q.params[key];n.value=String(v);n.disabled=!shown||!!held||key==='intervals'&&q.filter?.percent===0;lab.hidden=key==='singleWidthMm'&&q.filter?.percent!==0;val.textContent=key==='leftMm'||key==='rightMm'?Number(v).toFixed(2)+' mm':'';}
   const msg=problem(shown),sameDraw=shown?.solution===q;
   const science=sameDraw?modelReading(q):'';ui.modelRead.hidden=!science;ui.modelRead.textContent=science?'模型：'+science:'';
   const observed=!msg&&sameDraw?observedReading(q.measurement):'';ui.saveBtn.disabled=!!msg||!!held;
   ui.live.textContent=msg||[observed,notice].filter(Boolean).join(' · ');ui.live.setAttribute('data-capture-state',msg?'blocked':'ready');
   ui.summary.textContent='对照记录 '+records.length;ui.clearBtn.hidden=!records.length;ui.clearBtn.disabled=!shown||!!held;
   if(view==='walk')try{E.render(ui.evidence,{solution:q,records:records.slice(),showResult:false});}catch(_){}
   syncProfile();
  }
  try{ui=buildControls();sync();}catch(_){stage.destroy();holder.removeFromParent();ui?.element.remove();return null;}
  return F({active,visible,begin,end,dispose,invalidate,frame,current,changeView,adjust,save,reset,clear,down,move,up,key,release,holder,stage,eye,controls:()=>ui,view:()=>view,isHeld:()=>!!held,get state(){return F({solution:q,clearPercent,records:records.slice(),view,invalid,notice,mode:active(),shown:shown?{frame:shown.frame,status:shown.status,sight:shown.sight}:null,dirty,fail});}});
 }
 return F({install});
});
