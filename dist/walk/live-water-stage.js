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
  const streamGeo=new T.CylinderGeometry(1,1,1,12,1,true);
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
   strip.position.set(outside+direction*(glassGap+width*.5),bottom,front.position.z+.020);
   const put=(name,g,m,x,y,z=0)=>{
    const obj=new T.Mesh(g,m);obj.name=name;obj.position.set(x,y,z);strip.add(obj);return obj;
   };
   const body=put(key+' two-sided fixed centimeter engraving',
    new T.BoxGeometry(width,span+lower+upper,depth),
    [metal,metal,metal,metal,printFace(direction>0,span),printFace(direction<0,span)],0,(span+upper-lower)*.5);
   body.userData={axis:'heightCm',zeroY:bottom,limitY:brim,limitCm:80,ends:[0,80]};
   // The shoe spans just the clearance from the glass to the blade.
   // Both vertical contact faces meet; neither solid pierces the other.
   for(const y of [.036,span-.045]){
    put(key+' ruler mounting shoe touching original glass',
     new T.BoxGeometry(glassGap,.022,.028),metal,
     -direction*(width*.5+glassGap*.5),y,-.012);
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
    const stream=new T.Mesh(streamGeo,flowInk);
    stream.name=key+' physical inlet water column';
    stream.visible=false;stream.renderOrder=model.renderOrder+.25;
    hold(stream);active.add(stream);
    return {key,model,nozzle,stream,bottom,brim,outlet,initial,height0,minY:box.min.y,ruler};
  });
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
  function update({timerHeight,feedbackHeight,timerPump,feedbackPump,flow:sharedFlow,timerFlow=timerPump?sharedFlow:sharedFlow===undefined?undefined:0,feedbackFlow=feedbackPump?sharedFlow:sharedFlow===undefined?undefined:0,target}={}){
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
      }
      readouts[e.key]=Object.freeze({heightCm:h[i],liquidY,brimY:e.brim,bottomY:e.bottom,inflowOn,inflowRate:Number.isFinite(flow[i])?flow[i]:null});
    });
    last=Object.freeze(readouts);
    return true;
  }
  function updateFromCore(solved){
    if(!solved?.ok||!solved.groups?.open||!solved.groups?.feedback)return false;
    const {open,feedback}=solved.groups;
    return update({timerHeight:open.height,feedbackHeight:feedback.height,timerPump:open.pumpOn,feedbackPump:feedback.pumpOn,
      timerFlow:open.inflowRate,feedbackFlow:feedback.inflowRate,target:solved.params?.target});
  }
  function deactivate(){
    for(const e of exhibits){
      e.model.scale.y=e.initial.height;e.model.position.y=e.initial.center;e.model.visible=e.initial.visible;
      e.stream.visible=false;
      if(e.ruler.target){e.ruler.target.visible=false;delete e.ruler.target.userData.targetCm;}
    }
    last=null;
  }
  return {root,anchor,pickables:Object.freeze(pickables),update,updateFromCore,deactivate,planTarget,snapshot:()=>last,getWorldAnchor:(out)=>anchor.getWorldPosition(out??new T.Vector3())};
}
global.ScienceLiveWaterStage=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
