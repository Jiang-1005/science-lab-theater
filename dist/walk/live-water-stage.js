/* Native visual projection of the original WaterFeedbackCore snapshot.
 * The original core is the only source of heights and commanded/measured inflows. */
(function(global){
'use strict';
function build(T,parent,{display,makeCanvas=()=>global.document?.createElement?.('canvas')}={}){
  const fixture=display??global.ScienceWaterControlDisplay?.build(T,parent);
  const root=fixture?.root??fixture;
  if(!root?.isObject3D)throw new TypeError('Original dual-tank display is required');
  const keys=['timer','feedback'],pickables=[];
  const active=new T.Group();active.name='live dual water effects (actual solved state)';root.add(active);
  const anchor=new T.Object3D();anchor.name='live physical water bench approach anchor';anchor.position.set(0,1.09,.356);root.add(anchor);
  const flowInk=new T.MeshPhysicalMaterial({color:'#a4d2d5',roughness:.29,metalness:0,opacity:.47,transparent:true,depthWrite:false,clearcoat:.26});
  // Independent open jets. The pump and water level still come only from Core.
  const sectors=12,layers=24;
  function shapeJet(e,q,length){
    if(e.jetRate===q&&e.jetLength===length)return;
    const {position,normal}=e.stream.geometry.attributes;
    // Same illustrative effective outlet as the standalone bench. Q is cm³/s.
    // Recover fall in cm from THIS vessel; the visible mouth width stays enlarged.
    const fall=length*80/(e.brim-e.bottom),a=.48+.25*Math.sqrt(q/300),v0=q/(Math.PI*a*a);
    // Steady free fall, neglecting air drag and breakup. The radius ratio is
    // sqrt(v0/v) by continuity. Concentrate sections near the steepest change.
    for(let i=0;i<=layers;i++){
      const u=(i/layers)**3,v=Math.hypot(v0,Math.sqrt(2*980.665*fall*u));
      const k=i===0?1:Math.sqrt(v0/v);
      const slope=Math.atan2(.5*980.665*fall*k,v*v),radial=Math.cos(slope),ny=-Math.sin(slope);
      for(let j=0;j<=sectors;j++){
        const p=i*(sectors+1)+j,x=position.getX(j),z=position.getZ(j);
        position.setXYZ(p,x*k,.5-u,z*k);
        normal.setXYZ(p,x*radial,ny,z*radial);
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
    e.jetRate=q;e.jetLength=length;
  }
  const B=(o)=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox;};
  const hold=(o)=>{
    // Stay an actual separately pickable runtime object. Preserve newly
    // scaled geometry instead of letting campus bake it into static material.
    o.userData.keepInstanceTransform=true;
    o.userData.liveWaterManaged=true;
  };
  // The classroom readings belong to the real water walls, not to
  // floating camera labels. Both inner glass edges carry the same
  // calibrated two-sided instrument. Keep all hardware outside the wet
  // cross-section, including the independent feedback target clip.
  const width=.128,glassGap=.008,lower=.048,upper=.064,depth=.007;
  const metal=new T.MeshStandardMaterial({color:'#647c75',roughness:.52,metalness:.22});
  const targetMaterial=new T.MeshStandardMaterial({color:'#24705f',roughness:.44,metalness:.09});
  const viewEnamel=new T.MeshBasicMaterial({color:'#f1f4e5'});
  const printFaces=new Map();
  function printFace(left,span){
   const key=left+'|'+span;
   if(printFaces.has(key))return printFaces.get(key);
   const img=makeCanvas?.();
   if(!img)return viewEnamel;
   img.width=256;img.height=1280;
   const ctx=img.getContext?.('2d');
   if(!ctx)return viewEnamel;
   const W=img.width,H=img.height,height=span+lower+upper,unit=n=>H*(1-(lower+span*n/80)/height);
   ctx.fillStyle='#edf2e9';ctx.fillRect(0,0,W,H);
   ctx.fillStyle='#d4e0d6';ctx.fillRect(left?4:W-11,0,7,H);
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.font='700 130px Arial,sans-serif';
   const point=left?17:W-17,sign=left?1:-1;
   for(let n=0;n<=80;n+=5){
    const y=unit(n),number=n===0||n===20||n===40||n===50||n===60||n===80;
    ctx.fillStyle=n%10===0?'#273e3a':'#5f7469';
    const length=number?45:n%10===0?33:21;
    ctx.fillRect(Math.min(point,point+sign*length),y-(number?5:3),length,number?10:6);
    if(number)ctx.fillText(String(n),left?153:W-153,y+3,164);
   }
   ctx.font='700 72px Arial,sans-serif';ctx.fillStyle='#486055';
   ctx.fillText('cm',left?155:W-155,H*.043,138);
   const map=new T.CanvasTexture(img);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
   const material=new T.MeshBasicMaterial({color:'#ffffff',map});printFaces.set(key,material);
   return material;
  }
  function measure(key,bottom,brim,front,side){
   const direction=key==='timer'?1:-1,
    wall=side.reduce((a,b)=>direction*b.position.x>direction*a.position.x?b:a),
    outside=wall.position.x+direction*B(wall).max.x,span=brim-bottom;
   const strip=new T.Group();strip.name=key+' real paired glass height rule';root.add(strip);
   // The original plate front was flush with the steel cradle. Move
   // the whole 7 mm blade clear, retaining 3 mm behind its lower end.
   const standOff=.010;
   strip.position.set(outside+direction*(glassGap+width*.5),bottom,front.position.z+.020+standOff);
   const put=(name,g,m,x,y,z=0)=>{
    const obj=new T.Mesh(g,m);obj.name=name;obj.position.set(x,y,z);strip.add(obj);return obj;
   };
   const body=put(key+' two-sided fixed centimeter engraving',
    new T.BoxGeometry(width,span+lower+upper,depth),
    [metal,metal,metal,metal,printFace(direction>0,span),printFace(direction<0,span)],0,(span+upper-lower)*.5);
   body.userData={axis:'heightCm',zeroY:bottom,limitY:brim,limitCm:80,ends:[0,80]};
   // Lengthen each shoe toward the blade only. Keep the back edge and
   // the original glass contact fixed while the plate moves forward.
   for(const y of [.036,span-.045]){
    put(key+' ruler mounting shoe touching original glass',
     new T.BoxGeometry(glassGap,.022,.028+standOff),metal,
     -direction*(width*.5+glassGap*.5),y,-.012-standOff*.5);
   }
   let target=null;
   if(key==='feedback'){
    const shape=new T.Shape();shape.moveTo(0,-.005);shape.lineTo(0,.005);
    shape.lineTo(direction*.023,.014);shape.lineTo(direction*.023,-.014);shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth:.019,bevelEnabled:false}).translate(0,0,-.0095);
    target=put('physical feedback reference clip',g,targetMaterial,direction*width*.5,0);
    // The two jaws cradle the real plate's outside faces; the web is
    // entirely outside its edge. Preserve an actual open slot.
    for(const side of [-1,1]){
     const jaw=new T.Mesh(new T.BoxGeometry(.014,.024,.004),targetMaterial);
     jaw.name='reference clip actual external jaw';
     jaw.position.set(-direction*.002,0,side*(depth*.5+.002));target.add(jaw);
    }
    target.visible=false;
   }
   return {target,span};
  }
  const exhibits=keys.map(key=>{
    const model=root.getObjectByName(key+' equal static water body');
    const nozzle=root.getObjectByName(key+' open outlet lip above tank');
    const glassFloor=root.getObjectByName(key+' thick glass floor');
    const front=root.children.filter(o=>o.name===key+' full-height front and back glass').sort((a,b)=>b.position.z-a.position.z)[0];
    const side=root.children.filter(o=>o.name===key+' full-height side glass');
    if(!model||!nozzle||!glassFloor||!front||side.length!==2)throw new TypeError('Missing named original tank geometry: '+key);
    const box=B(model),bottom=glassFloor.position.y+B(glassFloor).max.y,brim=front.position.y+B(front).max.y;
    const outlet=nozzle.position.y+B(nozzle).min.y;
    if(!(bottom<brim&&brim<outlet))throw new RangeError('Original tank cannot fit visual water between its floor and outlet');
    const initial={height:model.scale.y,center:model.position.y,visible:model.visible,renderOrder:model.renderOrder};
    const height0=box.max.y-box.min.y;
    for(const o of [front,...side,model]){
      hold(o);o.userData.liveWaterTank=key;pickables.push(o);
    }
    const ruler=measure(key,bottom,brim,front,side);
    const stream=new T.Mesh(new T.CylinderGeometry(1,1,1,sectors,layers,true),flowInk);
    stream.name=key+' physical inlet water column';
    stream.visible=false;stream.renderOrder=model.renderOrder+.25;
    hold(stream);active.add(stream);
    return {key,model,nozzle,stream,bottom,brim,outlet,initial,height0,minY:box.min.y,ruler};
  });
  // The original feedback enclosure at x=.356-.119 has its actual flat
  // front at z=.278+.104/2. The campus's opaque surface can be batched,
  // so retain the native fixture's authored datum, not a new console.
  const reader=new T.Group();reader.name='feedback original control box held sample display';reader.position.set(.237,.903,.3300004);active.add(reader);
  const trim=new T.Mesh(new T.BoxGeometry(.125,.112,.004),new T.MeshStandardMaterial({color:'#263c3b',metalness:.17,roughness:.36}));
  trim.name='feedback enclosure flush mounted LCD trim';trim.position.z=.002;reader.add(trim);
  const img=makeCanvas?.(),ctx=img?.getContext?.('2d'),sw=.113,sh=.100;
  let face=null,ink=null,held=null,heldKey=null,viewKey=null,view=null;
  if(ctx){
   img.width=560;img.height=496;
   ink=new T.CanvasTexture(img);ink.colorSpace=T.SRGBColorSpace;ink.anisotropy=2;
   face=new T.Mesh(new T.PlaneGeometry(sw,sh),new T.MeshBasicMaterial({map:ink,color:'#ffffff'}));
   face.name='feedback held sample actual LCD face';face.position.z=.0041;reader.add(face);
  }
  function paintHeld(sensor){
   let sample=null;
   if(sensor?.status==='connected'&&cm(sensor.height)&&Number.isFinite(sensor.sampledAt)&&sensor.sampledAt>=0)
    sample=Object.freeze({status:'connected',height:sensor.height,sampledAt:sensor.sampledAt});
   else if(sensor?.status==='disconnected')sample=Object.freeze({status:'disconnected',height:null,sampledAt:null});
   const key=sample?JSON.stringify(sample):'unknown';
   if(key===heldKey)return;
   heldKey=key;held=sample;
   if(!ctx)return;
   ctx.fillStyle='#142a2b';ctx.fillRect(0,0,img.width,img.height);
   const text=(msg,x,y,size,color,weight=700)=>{
    ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillStyle=color;
    ctx.font=weight+' '+size+'px "Noto Sans CJK SC","Microsoft YaHei",Arial,sans-serif';ctx.fillText(msg,x,y,img.width-30);
   };
   text('闭环 · 探头采样',280,72,42,'#bcddce');
   if(sample?.status==='connected'){
    text(sample.height.toFixed(2)+' cm',280,244,91,'#f0fff2');
    text('采样时刻',280,326,42,'#bcddce');
    text(sample.sampledAt.toFixed(2)+' s',280,426,76,'#f0fff2');
   }else{
    text(sample?.status==='disconnected'?'探头断线':'暂无采样',280,254,70,'#ffcf93');
    text('— cm  /  — s',280,394,57,'#dbded2');
   }
   ink.needsUpdate=true;
  }
  paintHeld(null);
  function readerView({w,h,zones,inside,opaqueRoot}={}){
   if(!face||!reader.visible||!inside||!opaqueRoot||!(w>=320&&h>=380)||!zones?.length)return null;
   root.updateWorldMatrix(true,true);
   const key=[w,h,...root.matrixWorld.elements,...zones.flatMap(z=>[z.left,z.right,z.top,z.bottom])].join('|');
   if(key===viewKey)return view;
   viewKey=key;view=null;
   const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),world=(x,y,z)=>reader.localToWorld(V(x,y,z)),
    center=world(0,0,.0041),orientation=reader.getWorldQuaternion(new T.Quaternion()),
    normal=V(0,0,1).applyQuaternion(orientation),up=V(0,1,0).applyQuaternion(orientation),
    eye=center.clone().addScaledVector(normal,.46);
   if(!inside(eye))return null;
   const testCamera=new T.PerspectiveCamera(40,w/h,.025,30);
   testCamera.position.copy(eye);testCamera.up.copy(up);testCamera.lookAt(center);testCamera.updateMatrixWorld(true);
   opaqueRoot.updateWorldMatrix(true,true);
   const solid=hit=>{const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex]:o.material;
    for(let p=o;p;p=p.parent)if(!p.visible)return false;
    return o.isMesh&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&!m?.transparent&&(m?.opacity??0)>=.999;};
   const ray=new T.Raycaster(),pixels=[];
   ray.camera=testCamera;
   for(const x of [-sw*.48,0,sw*.48])for(const y of [-sh*.48,0,sh*.48]){
    const p=world(x,y,.0041);pixels.push(p);ray.set(eye,p.clone().sub(eye).normalize());ray.far=eye.distanceTo(p)+.001;
    if(ray.intersectObject(opaqueRoot,true).find(solid)?.object!==face)return null;
   }
   // Screen front and the actual original enclosure must fit wholly in an
   // exposed zone. No independent canvas or billboarding/scale is used.
   const chassis=[];
   for(const x of [-.0685,.0685])for(const y of [-.0735,.0735])for(const z of [-.104,.0041])chassis.push(world(x,y,z));
   function bounds(cam,ps){
    const b={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
    for(const p of ps){const a=p.clone().project(cam);if(Math.abs(a.z)>=1)return null;
     const px=(a.x+1)*w/2,py=(1-a.y)*h/2;
     b.left=Math.min(b.left,px);b.right=Math.max(b.right,px);b.top=Math.min(b.top,py);b.bottom=Math.max(b.bottom,py);
    }return b;
   }
   for(const z of zones){
    const ww=z.right-z.left,hh=z.bottom-z.top;
    if(ww<175||hh<165)continue;
    const mx=(z.left+z.right)/2,my=(z.top+z.bottom)/2;
    for(let fov=16;fov<=68;fov+=1){
     const c=new T.PerspectiveCamera(fov,w/h,.025,30);c.position.copy(eye);c.up.copy(up);c.lookAt(center);c.updateMatrixWorld(true);
     c.setViewOffset(w,h,w/2-mx,h/2-my,w,h);
     const body=bounds(c,chassis),p=bounds(c,pixels);
     if(!body||body.left<z.left+4||body.right>z.right-4||body.top<z.top+4||body.bottom>z.bottom-4)continue;
     if(!p||p.right-p.left<127||p.bottom-p.top<110)break;
     return view=c;
    }
   }
   return null;
  }
  let last=null;
  // Only the real spring clip and its open jaws are handles. The
  // graduated metal strip, glass and room never become enlarged proxies.
  function planTarget(ray,scene,state,limits){
    const e=exhibits[1],clip=e.ruler.target;
    if(!ray?.ray||!scene?.isScene||!clip?.visible||!last||!state?.durationAdjustmentAllowed||
       !Array.isArray(limits)||clip.userData.targetCm!==state.target)return null;
    let owner=root;while(owner.parent)owner=owner.parent;
    if(owner!==scene)return null;
    const solid=h=>{
      const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
      for(let a=o;a;a=a.parent)if(!a.visible)return false;
      return o.isMesh&&m?.visible&&m.depthWrite!==false&&m.colorWrite!==false&&m.depthTest!==false&&!m.transparent;
    };
    const grip=o=>{for(;o;o=o.parent)if(o===clip)return true;return false;};
    const claimed=ray.intersectObject(clip,true).find(solid);
    if(!claimed)return null;
    const far=ray.far;
    try{
      ray.far=Math.min(far,claimed.distance+1e-7);
      const first=ray.intersectObject(scene,true).find(solid);
      if(!first||!grip(first.object))return null;
      const parent=clip.parent,xf=parent.matrixWorld.clone(),inverse=xf.clone().invert(),
        local=new T.Ray(),contact=first.point.clone().applyMatrix4(inverse),point=new T.Vector3(),
        plane=new T.Plane(new T.Vector3(0,0,1),-contact.z),start=state.target;
      if(Math.abs(local.copy(ray.ray).applyMatrix4(inverse).direction.z)<.23)return null;
      return Object.freeze({origin:start,sample(r){
        if(!clip.visible||!xf.equals(parent.matrixWorld))return null;
        local.copy(r).applyMatrix4(inverse);
        if(Math.abs(local.direction.z)<.23||!local.intersectPlane(plane,point)||
           Math.abs(point.x-contact.x)>.12)return null;
        const value=start+80*(point.y-contact.y)/e.ruler.span;
        return Math.max(limits[0],Math.min(limits[1],Math.round(value)));
      }});
    }finally{ray.far=far;}
  }
  const cm=(x)=>Number.isFinite(x)&&x>=0&&x<=80;
  const optFlow=x=>x===undefined||Number.isFinite(x)&&x>=0&&x<=300;
  function update({timerHeight,feedbackHeight,timerPump,feedbackPump,flow:sharedFlow,timerFlow=timerPump?sharedFlow:sharedFlow===undefined?undefined:0,feedbackFlow=feedbackPump?sharedFlow:sharedFlow===undefined?undefined:0,target,feedbackSensor}={}){
    if(!cm(timerHeight)||!cm(feedbackHeight)||typeof timerPump!=='boolean'||typeof feedbackPump!=='boolean'||!optFlow(sharedFlow)||!optFlow(timerFlow)||!optFlow(feedbackFlow))return false;
    const h=[timerHeight,feedbackHeight],pump=[timerPump,feedbackPump],flow=[timerFlow,feedbackFlow];
    const readouts={};
    exhibits.forEach((e,i)=>{
      const rise=(e.brim-e.bottom)*h[i]/80;
      const liquidY=e.bottom+rise;
      const clip=e.ruler.target;
      if(clip){
        clip.visible=cm(target);
        if(clip.visible){
          clip.position.y=e.ruler.span*target/80;
          clip.userData.targetCm=target;
        }else delete clip.userData.targetCm;
      }
      e.model.visible=h[i]>0;
      // Preserve the supplied static glass geometry and exact horizontal
      // footprints. Avoid epsilon water at 0 and don't divide by Y scale.
      if(h[i]>0){
        e.model.scale.y=rise/e.height0;
        e.model.position.y=e.bottom-e.minY*e.model.scale.y;
      }
      // Command alone is not sufficient: 0 mL/s means no visible stream.
      // Missing flow arrives for legacy caller compatibility only; don't
      // invent actual movement when this evidence has not been supplied.
      const inflowOn=pump[i]&&flow[i]>0;
      e.stream.visible=inflowOn;
      if(inflowOn){
        const length=e.outlet-liquidY;
        const r=Math.min(.011,.0042+.0058*Math.sqrt(flow[i]/300));
        e.stream.position.set(e.nozzle.position.x,(e.outlet+liquidY)*.5,e.nozzle.position.z);
        e.stream.scale.set(r,length,r);
        shapeJet(e,flow[i],length);
      }
      readouts[e.key]=Object.freeze({heightCm:h[i],liquidY,brimY:e.brim,bottomY:e.bottom,inflowOn,inflowRate:Number.isFinite(flow[i])?flow[i]:null});
    });
    paintHeld(feedbackSensor);
    last=Object.freeze(readouts);
    return true;
  }
  function updateFromCore(solved){
    if(!solved?.ok||!solved.groups?.open||!solved.groups?.feedback)return false;
    const {open,feedback}=solved.groups;
    return update({timerHeight:open.height,feedbackHeight:feedback.height,timerPump:open.pumpOn,feedbackPump:feedback.pumpOn,
      timerFlow:open.inflowRate,feedbackFlow:feedback.inflowRate,target:solved.params?.target,feedbackSensor:feedback.sensor});
  }
  function deactivate(){
    for(const e of exhibits){
      e.model.scale.y=e.initial.height;e.model.position.y=e.initial.center;e.model.visible=e.initial.visible;
      e.stream.visible=false;
      if(e.ruler.target){e.ruler.target.visible=false;delete e.ruler.target.userData.targetCm;}
    }
    paintHeld(null);last=null;
  }
  return {root,anchor,pickables:Object.freeze(pickables),update,updateFromCore,deactivate,planTarget,readerView,readerFace:face,sampleReaderSnapshot:()=>held,snapshot:()=>last,getWorldAnchor:(out)=>anchor.getWorldPosition(out??new T.Vector3())};
}
global.ScienceLiveWaterStage=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
