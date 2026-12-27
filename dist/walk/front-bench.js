(function(g){
 'use strict';
 const freeze=Object.freeze;
 function createSession(core){
  if(typeof core?.solve!=='function'||core.defaults?.lift!==700)throw new TypeError('Original ColdFrontCore required');
  let exact=freeze({...core.defaults}),solution=core.solve(exact),state;
  const show=(feedback='')=>state=freeze({solution,inputs:exact,feedback});
  show();
  return freeze({getState:()=>state,restoreRecord(value){
   const keys=Object.keys(core.defaults);
   if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||
      !keys.every(k=>Object.hasOwn(value,k)&&typeof value[k]==='string'))return state;
   const next=Object.fromEntries(keys.map(k=>[k,value[k]])),candidate=core.solve(next);
   if(!candidate.ok)return state;
   if(!state.feedback&&keys.every(k=>String(exact[k])===next[k]))return state;
   // One original model validation, no partial temperature/dewpoint state.
   exact=freeze(next);solution=candidate;return show();
  },dispatch(action,value){
   if(action!=='reset'&&!Object.hasOwn(core.defaults,action))return state;
   const next=action==='reset'?{...core.defaults}:{...exact,[action]:value},candidate=core.solve(next);
   if(!candidate.ok)return show(candidate.message);
   exact=freeze(next);solution=candidate;return show();
  }});
 }
 function build(T,parent,{core,volume}){
  if(volume?.frame?.exaggeration!==10||typeof volume.create!=='function')throw new TypeError('Original ColdFrontVolume required');
  const model=volume.create(T),root=new T.Group(),anchor=new T.Object3D(),s=.252,y=.87;
  root.name='Cold front transect | original classroom cross section';
  // Original worktop/door envelope and the scientific model's y=.87 seat
  // are invariant. Real rounded laminate and powder-coated trestles replace
  // the two monolithic support blocks; this is not another measurement model.
  const railMat=new T.MeshLambertMaterial({color:0x6f817b});
  const finish=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const worktop=finish(0xb8c1b5,.68,.02),edgeFinish=finish(0x52635d,.53,.04),
   frameFinish=finish(0x61736d,.46,.05),rubber=finish(0x353c3a,.90,0);
  function roundMember(w,h,d,r,b,{layered=false,samples=3}={}){
   const X=w/2,Y=h/2,Z=d/2;
   const levels=layered?[[-Y,b],[-Y+b,0],[-Y+.022,0],[Y-b,0],[Y,b]]:
    [[-Y,b],[-Y+b,0],[Y-b,0],[Y,b]];
   const pos=[],idx=[],uv=[],groups=[];
   function ring(level){
    const [y,inset]=level,c=r-inset,x=X-inset,z=Z-inset,a=[];
    for(let k=0;k<4;k++){
     const cx=(k===0||k===3?1:-1)*(x-c),cz=(k<2?1:-1)*(z-c);
     for(let i=0;i<samples;i++){
      const t=(k+i/(samples-1))*Math.PI/2,px=cx+c*Math.cos(t),pz=cz+c*Math.sin(t);
      a.push(pos.length/3);pos.push(px,y,pz);uv.push((px+X)/w,(pz+Z)/d);
     }
    }
    return a;
   }
   function cap(level,top,material){
    const a=ring(level),center=pos.length/3,start=idx.length;
    pos.push(0,level[0],0);uv.push(.5,.5);
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;idx.push(center,a[top?j:i],a[top?i:j]);}
    groups.push([start,idx.length-start,material]);
   }
   cap(levels[0],false,layered?1:0);
   for(let k=0;k<levels.length-1;k++){
    const a=ring(levels[k]),b=ring(levels[k+1]),start=idx.length;
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;idx.push(a[i],b[i],a[j],a[j],b[i],b[j]);}
    groups.push([start,idx.length-start,layered&&k<2?1:0]);
   }
   cap(levels.at(-1),true,0);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
   for(const [start,count,material] of groups){
    const last=g.groups.at(-1);if(last?.materialIndex===material&&last.start+last.count===start)last.count+=count;else g.addGroup(start,count,material);
   }
   return g;
  }
  function solidMember(name,geometry,material,x,y,z){
   const o=new T.Mesh(geometry,material);o.name=name;o.position.set(x,y,z);
   o.castShadow=true;o.receiveShadow=true;root.add(o);return o;
  }
  const table=solidMember('Cold front support table',roundMember(2.66,.12,1.42,.016,.008,{layered:true,samples:5}),
   [worktop,edgeFinish],0,y-.06,0);
  const shoe=roundMember(.15,.032,.135,.009,.004),leg=roundMember(.112,.672,.108,.009,.004),
   topRail=roundMember(.145,.078,1.11,.010,.004),sideRail=roundMember(.075,.066,.97,.007,.003),
   crossTop=roundMember(2.28,.070,.086,.008,.003),crossLow=roundMember(2.28,.070,.065,.008,.003);
  for(const side of [-1,1]){
   const x=side*1.14,tag=side<0?'left':'right';
   for(const direction of [-1,1]){
    const z=direction*.470,end=direction<0?'rear':'front';
    solidMember('Cold front trestle '+tag+' '+end+' rubber foot',shoe,rubber,x,.016,z);
    solidMember('Cold front trestle '+tag+' '+end+' steel upright',leg,frameFinish,x,.362,z);
   }
   solidMember('Cold front trestle '+tag+' worktop load rail',topRail,frameFinish,x,y-.159,0);
   solidMember('Cold front trestle '+tag+' low side tie',sideRail,frameFinish,x,.205,0);
  }
  for(const direction of [-1,1])solidMember('Cold front trestle '+(direction<0?'rear':'front')+' under-worktop beam',crossTop,frameFinish,0,y-.155,direction*.470);
  solidMember('Cold front trestle rear anti-racking tie',crossLow,frameFinish,0,.215,-.470);
  const foot=model.group.getObjectByName('terrain-foot');
  if(!foot?.geometry)throw new Error('Original diorama base missing');
  foot.geometry.computeBoundingBox();
  const seat=foot.position.y+foot.geometry.boundingBox.min.y;
  model.group.scale.setScalar(s);model.group.position.set(0,y-seat*s,0);
  root.add(model.group);anchor.position.set(0,y,-.08);root.add(anchor);
  parent.add(root);
  // Real horizontal transect datum on the original table apron. This is
  // a reading instrument, not another handle or a weather prediction.
  // It deliberately belongs to the normal whole-bench view; neither
  // existing near camera is moved to reveal it.
  const horizontal=new T.Group();horizontal.name='Cold front | physical horizontal km scale';root.add(horizontal);
  const fx=volume.frame,kmX=k=>model.group.position.x+s*(fx.xMin+(fx.xMax-fx.xMin)*(k-fx.xMinKm)/(fx.xMaxKm-fx.xMinKm));
  const scaleW=2.64,scaleH=.170,scaleY=.841,scaleFaceZ=.714;
  const paper=new T.MeshLambertMaterial({color:0xeee8d6}),trim=new T.MeshBasicMaterial({color:0x3b5660});
  const scalePlate=new T.Mesh(new T.BoxGeometry(scaleW,scaleH,.006),paper);
  scalePlate.name='horizontal scale | original table front apron plate';scalePlate.position.set(0,scaleY,.7105);horizontal.add(scalePlate);
  for(let k=fx.xMinKm;k<=fx.xMaxKm;k+=5){
   const major=k%10===0,mark=new T.Mesh(new T.BoxGeometry(major?.008:.004,major?.035:.019,.0015),trim);
   mark.name='horizontal true km tick '+k;mark.position.set(kmX(k),major?.895:.903,scaleFaceZ+.0012);
   mark.userData.km=k;horizontal.add(mark);
  }
  const sheet=g.document?.createElement('canvas');
  if(sheet){
   sheet.width=2400;sheet.height=160;const ctx=sheet.getContext?.('2d');
   if(ctx){
    ctx.fillStyle='#eee8d6';ctx.fillRect(0,0,sheet.width,sheet.height);
    ctx.strokeStyle='#b7ad94';ctx.lineWidth=5;ctx.strokeRect(4,4,sheet.width-8,sheet.height-8);
    ctx.fillStyle='#263e48';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 112px sans-serif';
    const faceW=2.632,faceH=.164;
    for(let k=fx.xMinKm;k<=fx.xMaxKm;k+=10)ctx.fillText(String(k),(kmX(k)/faceW+.5)*sheet.width,112);
    ctx.font='700 68px sans-serif';ctx.fillText('km',45,26);
    const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(faceW,faceH),new T.MeshBasicMaterial({map:tex}));
    face.name='horizontal scale | printed km numbers';face.position.set(0,scaleY,scaleFaceZ);horizontal.add(face);
   }
  }
  const topTrack=new T.Mesh(new T.BoxGeometry(scaleW,.012,.006),railMat);
  topTrack.name='horizontal scale | seated slide track';topTrack.position.set(0,.928,.713);horizontal.add(topTrack);
  const frontIndex=new T.Group();frontIndex.name='horizontal scale | actual blue front position index';frontIndex.position.set(0,.940,.716);horizontal.add(frontIndex);
  const indexMat=new T.MeshBasicMaterial({color:0x316f8d});
  const tab=new T.Mesh(new T.BoxGeometry(.045,.014,.008),indexMat);tab.position.set(0,-.012,-.002);
  tab.name='horizontal front index | seated track collar';frontIndex.add(tab);
  const arrowShape=new T.Shape();arrowShape.moveTo(-.033,.026);arrowShape.lineTo(0,-.026);arrowShape.lineTo(.033,.026);arrowShape.closePath();
  const pointer=new T.Mesh(new T.ExtrudeGeometry(arrowShape,{depth:.004,bevelEnabled:false,curveSegments:1}),indexMat);
  pointer.name='horizontal front index | true point at current km';frontIndex.add(pointer);
  // Three independent runners on the parcel's vertical datum. The outer runners are thresholds, not parcels.
  const datum=model.group.position.y+s*volume.frame.y0;
  const span=s*(volume.frame.yTop-volume.frame.y0),meters=volume.frame.heightMaxM;
  const rack=new T.Group();rack.name='Cold front | common height rack';rack.position.set(.93,datum,.644);root.add(rack);
  const ivory=new T.MeshBasicMaterial({color:0xf4edd6}),dark=new T.MeshLambertMaterial({color:0x294552});
  const tags=[
   {key:'a',x:-.074,tint:0x88470a,label:'A'},
   {key:'lift',x:.020,tint:0x104a54,label:'↑'},
   {key:'b',x:.113,tint:0x4e3b90,label:'B'}
  ];
  function bar(w,h,d,mat,x,y,z,owner=rack){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);owner.add(m);return m;}
  // The fixed identifiers sit below the runners, not above their max
  // marks where the proud lift bead can cover its own arrow. Extend only
  // the original face below its zero; the scale, support and rails stay put.
  const lower=.124,upper=.0775,plateH=span+lower+upper,plateY=(span+upper-lower)/2;
  bar(.43,plateH,.033,ivory,0,plateY,0);
  bar(.22,datum-y-.045,.034,dark,0,(y-datum-.035)/2,-.003);
  bar(.28,.024,.116,railMat,0,y+.012-datum,-.025);
  for(let i=0;i<=4;i++)bar(i%2===0?.052:.034,.008,.005,dark,-.150,span*i/4,.022);
  const railOffset=.035;
  for(const tag of tags){
   // A seated guide runs past each end mark just far enough to hold the
   // moving shoe at zero and full height. Its visible front stays put.
   const guide=bar(.004,span+.024,.008,dark,tag.x+railOffset,span/2,.0205);
   guide.name='cold-front-height-guide-'+tag.key;
   const tint=new T.MeshBasicMaterial({color:tag.tint});
   // The rounded handle has a 28 mm radius. Let its back clear the
   // solid scale plate, while the two thin A/B flags keep their old depth.
   const round=tag.key==='lift',markerZ=round?.054:.034;
   const marker=round?new T.Mesh(new T.SphereGeometry(.028,20,12),tint):bar(.065,.025,.014,tint,tag.x,0,markerZ);
   if(round){marker.position.set(tag.x,0,markerZ);rack.add(marker);}
   marker.name='cold-front-height-'+tag.key;tag.marker=marker;
   // The colored witness is joined to a small open slider, not hovering
   // beside the track. Its two jaws leave genuine radial clearance and
   // follow its exact height/visibility without touching the ruler.
   // Maintain both jaw positions; only extend the existing rounded
   // handle's neck forward to meet the exposed sphere with solid overlap.
   const neckDepth=round?.015:.006;
   bar(.024,.012,neckDepth,railMat,railOffset-.006,0,.025+neckDepth/2-markerZ,marker).name='cold-front-runner-bridge';
   for(const [side,label] of [[-1,'left'],[1,'right']]){
    bar(.0032,.012,.011,railMat,railOffset+side*.004,0,.0242-markerZ,marker).name='cold-front-runner-'+label+'-jaw';
   }
  }
  let letterFace=null,shownState=null;const inkLabels=[];
  const lettering=g.document?.createElement('canvas');
  if(lettering){
   lettering.width=256;lettering.height=768;
   const ink=lettering.getContext('2d');
   if(ink){
    const px=x=>(x/.43+.5)*256,py=height=>768*(.5-(height-plateY)/plateH);
    ink.textAlign='center';ink.textBaseline='middle';ink.font='bold 78px sans-serif';
    function engrave(text,x,y,width){
     const bounds=ink.measureText?.(text),factor=width&&bounds?.width>width?width/bounds.width:1;
     if(width)ink.fillText(text,x,y,width);else ink.fillText(text,x,y);
     if(bounds&&['actualBoundingBoxLeft','actualBoundingBoxRight','actualBoundingBoxAscent','actualBoundingBoxDescent']
       .every(k=>Number.isFinite(bounds[k]))){
      inkLabels.push({l:x-factor*bounds.actualBoundingBoxLeft,r:x+factor*bounds.actualBoundingBoxRight,
        t:y-bounds.actualBoundingBoxAscent,b:y+bounds.actualBoundingBoxDescent});
     }
    }
    // Fit the actual font's ink into authored physical clear bands, not
    // guessed baseline offsets. Preserve runner/tick clearance and the
    // full plate edge even if the fallback glyph is taller than expected.
    function fitInk(text,x,top,bottom,size,width){
     let baseline=(top+bottom)/2;
     for(let pass=0;pass<8;pass++){
      ink.font='bold '+size+'px sans-serif';
      const b=ink.measureText?.(text),height=b?.actualBoundingBoxAscent+b?.actualBoundingBoxDescent;
      if(!Number.isFinite(height)||height<=0)break;
      baseline=(top+bottom+b.actualBoundingBoxAscent-b.actualBoundingBoxDescent)/2;
      if(height<=bottom-top||size<=24)break;
      size=Math.max(24,Math.min(size-1,Math.floor(size*(bottom-top)/height)));
     }
     engrave(text,x,baseline,width);
    }
    // The round lift handle extends down to -.028 at zero.
    for(const t of tags){
     ink.fillStyle='#'+t.tint.toString(16).padStart(6,'0');
     fitInk(t.label,px(t.x),py(-.036),py(-lower+.006),78);
    }
    // True ticks are .008 m thick; leave their tops at least .006 m below
    // the text, and keep 6 mm clear of the plate at the upper 2 km end.
    ink.textAlign='left';ink.fillStyle='#263b45';
    for(const h of [0,1000,2000]){
     const mark=span*h/meters;
     fitInk(h?String(h/1000)+'km':'0',px(-.205),py(mark+upper-.006),py(mark+.010),68,50);
    }
    const texture=new T.CanvasTexture(lettering);texture.colorSpace=T.SRGBColorSpace;
    letterFace=new T.Mesh(new T.PlaneGeometry(.43,plateH),new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.2,depthWrite:false}));
    letterFace.name='Original common datum | scale and runner engraving';
    letterFace.position.set(0,plateY,.024);rack.add(letterFace);
   }
  }
  let rulerFit=null;
  function rulerView(state,{w,h,area,inside}={}){
   if(!letterFace||inkLabels.length!==6||state!==shownState||!area||!inside||!(w>=320&&h>=380))return null;
   const [x0,x1,y0,y1]=area;
   if(!(x1-x0>=104&&y1-y0>=148))return null;
   const key=[w,h,...area,state.solution.params.lift,state.solution.groups.a.lcl,state.solution.groups.b.lcl].join('|');
   if(rulerFit?.key===key)return rulerFit.view;
   const keep=view=>{rulerFit={key,view};return view;};
   root.updateWorldMatrix(true,true);
   const V=(a=0,b=0,c=0)=>new T.Vector3(a,b,c),
     world=(u,v)=>letterFace.localToWorld(V((u/256-.5)*.43,(.5-v/768)*plateH,0)),
     center=letterFace.getWorldPosition(V()),Q=letterFace.getWorldQuaternion(new T.Quaternion()),normal=V(0,0,1).applyQuaternion(Q),
     side=V(1).applyQuaternion(Q),vertical=V(0,1).applyQuaternion(Q),camera=new T.PerspectiveCamera(57,w/h,.055,120);
   const corners=[world(0,0),world(0,768),world(256,0),world(256,768)];
   const quads=inkLabels.map(p=>[world(p.l,p.t),world(p.l,p.b),world(p.r,p.t),world(p.r,p.b)]);
   const solid=o=>(Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.visible!==false&&m?.depthWrite!==false&&!m?.transparent&&m?.opacity>0);
   const obstacles=[];
   root.traverseVisible(o=>{
    if(o.isMesh&&o!==letterFace&&solid(o)){
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     obstacles.push({o,box:o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)});
    }
   });
   const ray=new T.Raycaster(),edge=V();
   function visible(p,target){
    const vec=p.clone().sub(camera.position),d=vec.length();ray.set(camera.position,vec.normalize());ray.near=camera.near;ray.far=d+.001;
    const own=ray.intersectObject(target,false)[0];if(!own)return false;
    ray.far=own.distance-.00008;
    for(const b of obstacles){
     if(b.o===target)continue;
     const hit=ray.ray.intersectBox(b.box,edge);
     if(hit&&hit.distanceToSquared(camera.position)<own.distance*own.distance&&ray.intersectObject(b.o,false).length)return false;
    }
    return true;
   }
   for(const [depth,dx,dy] of [[1.18,0,0],[1.28,0,.018],[1.36,-.085,.025],[1.38,.075,-.025]]){
    camera.position.copy(center).addScaledVector(normal,depth).addScaledVector(side,dx).addScaledVector(vertical,dy);
    if(!inside(camera.position)||obstacles.some(({box})=>box.distanceToPoint(camera.position)<.065))continue;
    camera.clearViewOffset();camera.up.copy(vertical);camera.lookAt(center);camera.updateMatrixWorld(true);
    const xy=corners.map(p=>p.clone().applyMatrix4(camera.matrixWorldInverse)).map(p=>[-p.x/p.z,-p.y/p.z]);
    const [l,r,t,b]=[Math.min(...xy.map(p=>p[0])),Math.max(...xy.map(p=>p[0])),Math.min(...xy.map(p=>p[1])),Math.max(...xy.map(p=>p[1]))],
     f=Math.min(h*1.85,(x1-x0-20)/(r-l),(y1-y0-16)/(b-t)),fov=Math.atan(h*.5/f)*360/Math.PI;
    if(!Number.isFinite(fov)||fov<24||fov>90)continue;
    camera.fov=fov;camera.setViewOffset(w,h,w*.5+f*(l+r)*.5-(x0+x1)*.5,h*.5-f*(t+b)*.5-(y0+y1)*.5,w,h);
    const coord=p=>{const v=p.clone().project(camera);return [(v.x+1)*w*.5,(1-v.y)*h*.5,v.z];};
    function located([x,y,z]){return x>=x0&&x<=x1&&y>=y0&&y<=y1&&Math.abs(z)<1;}
    if(!quads.every(points=>{
     const pp=points.map(coord), yy=pp.map(x=>x[1]),xx=pp.map(x=>x[0]);
     if(!pp.every(located)||Math.max(...yy)-Math.min(...yy)<8||Math.max(...xx)-Math.min(...xx)<4)return false;
     return points.map(p=>p.clone().lerp(points.at(-1),.15)).every(p=>visible(p,letterFace));
    }))continue;
    if(!tags.every(({marker})=>{
     if(!marker.visible)return true;
     const p=marker.getWorldPosition(V());return located(coord(p))&&visible(p,marker);
    }))continue;
    return keep(camera);
   }
   return keep(null);
  }
  // A second genuinely local view of the original sloping air interface.
  // Frame the physical central section/parcel, not the whole landscape nor
  // an independent scene. Nothing is sliced, hidden or moved for the camera.
  let sectionFit=null;
  function sectionView(state,{w,h,area,inside}={}){
   if(state!==shownState||!area||!inside||!(w>=320&&h>=380))return null;
   const [x0,x1,y0,y1]=area;if(!(x1-x0>=172&&y1-y0>=148))return null;
   const {front:F,lift:H}=state.solution.params;
   const key=[w,h,...area,F,H].join('|');if(sectionFit?.key===key)return sectionFit.view;
   const keep=view=>{sectionFit={key,view};return view;};
   root.updateWorldMatrix(true,true);
   const V=(a=0,b=0,c=0)=>new T.Vector3(a,b,c),
    sheet=model.group.getObjectByName('front-inclined-sheet'),parcel=model.group.getObjectByName('warm-parcel-witness'),
    cold=model.group.getObjectByName('cold-air-solid'),warm=model.group.getObjectByName('warm-air-solid'),
    start=model.group.getObjectByName('warm-parcel-start'),end=model.group.getObjectByName('warm-parcel-end');
   if(!sheet?.visible||!parcel?.visible||!cold?.visible||!warm?.visible||!start||!end)return keep(null);
   const a=sheet.geometry.attributes.position,verts=Array.from({length:a.count},(_,i)=>V().fromBufferAttribute(a,i).applyMatrix4(sheet.matrixWorld)),
    p=parcel.getWorldPosition(V()),a0=start.getWorldPosition(V()),a1=end.getWorldPosition(V()),
    q=model.group.getWorldQuaternion(new T.Quaternion()),up=V(0,1,0).applyQuaternion(q),side=V(1,0,0).applyQuaternion(q),normal=V(0,0,1).applyQuaternion(q);
   const localMid=V(volume.frame.xMin+.16*(F-3.8),(volume.frame.y0+volume.frame.yTop)*.5,0);
   const nearby=(offset)=>model.group.localToWorld(localMid.clone().add(V(offset,0,0))),
    left=nearby(-.52),right=nearby(.52),center=nearby(0);
   // Mesh bounding corners establish whole parcel extent (not just a point).
   parcel.geometry.computeBoundingBox();const pb=parcel.geometry.boundingBox,parcelCorners=[];
   for(const x of [pb.min.x,pb.max.x])for(const y of [pb.min.y,pb.max.y])for(const z of [pb.min.z,pb.max.z])
    parcelCorners.push(parcel.localToWorld(V(x,y,z)));
   const points=[...verts,...parcelCorners,a0,a1,left,right];
   const triangles=[];for(let i=0;i<verts.length;i+=3)triangles.push(verts[i].clone().add(verts[i+1]).add(verts[i+2]).multiplyScalar(1/3));
   const camera=new T.PerspectiveCamera(57,w/h,.055,120),ray=new T.Raycaster(),container=root.parent?.parent??root;
   container.updateWorldMatrix(true,true);
   const isShown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
   function opaque(k){const m=Array.isArray(k.object.material)?k.object.material[k.face?.materialIndex]:k.object.material;
    return k.object.isMesh&&isShown(k.object)&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&m?.transparent!==true&&(m?.opacity??0)>=.999;}
   function rayVisible(point,target){
    const d=point.clone().sub(camera.position),distance=d.length();ray.set(camera.position,d.normalize());ray.camera=camera;
    ray.near=camera.near;ray.far=distance+.1;
    const own=ray.intersectObject(target,false).find(k=>{const m=Array.isArray(target.material)?target.material[k.face?.materialIndex]:target.material;return m?.visible!==false;});
    if(!own)return false;
    ray.far=own.distance-.00008;
    return !ray.intersectObject(container,true).some(opaque);
   }
   for(const [depth,dx,dy] of [[1.26,.52,.12],[1.36,-.48,.10],[1.42,.66,.20],[1.52,-.62,.20],[1.66,.55,.03],
      [1.13,-.42,-.18],[1.14,-.52,-.30],[1.10,.43,-.18],[1.20,-.58,.34],[1.18,-.60,.02],[1.32,-.75,-.20]]){
    camera.position.copy(center).addScaledVector(normal,depth).addScaledVector(side,dx).addScaledVector(up,dy);
    if(!inside(camera.position)||root.worldToLocal(camera.position.clone()).z<.78)continue;
    camera.clearViewOffset();camera.up.copy(up);camera.lookAt(center);camera.updateMatrixWorld(true);
    const xy=points.map(p=>p.clone().applyMatrix4(camera.matrixWorldInverse)).map(p=>[-p.x/p.z,-p.y/p.z]);
    const l=Math.min(...xy.map(p=>p[0])),r=Math.max(...xy.map(p=>p[0])),t=Math.max(...xy.map(p=>p[1])),b=Math.min(...xy.map(p=>p[1]));
    const f=Math.min(h*1.85,(x1-x0-20)/(r-l),(y1-y0-16)/(t-b)),fov=Math.atan(h*.5/f)*360/Math.PI;
    if(!Number.isFinite(fov)||fov<20||fov>90)continue;
    camera.fov=fov;camera.setViewOffset(w,h,w*.5+f*(l+r)*.5-(x0+x1)*.5,h*.5-f*(t+b)*.5-(y0+y1)*.5,w,h);
    const coord=p=>{const v=p.clone().project(camera);return [(v.x+1)*w*.5,(1-v.y)*h*.5,v.z];};
    const located=([x,y,z])=>x>=x0&&x<=x1&&y>=y0&&y<=y1&&Math.abs(z)<1;
    const extent=points=>{const px=points.map(coord);return [Math.max(...px.map(p=>p[0]))-Math.min(...px.map(p=>p[0])),Math.max(...px.map(p=>p[1]))-Math.min(...px.map(p=>p[1]))];};
    const [sw,sh]=extent(verts),[pw,ph]=extent(parcelCorners);
    if(!points.map(coord).every(located)||sw<28||sh<90||pw<7||ph<7)continue;
    if(!rayVisible(p,parcel)||!triangles.some(pt=>rayVisible(pt,sheet))||!rayVisible(left,cold)||!rayVisible(right,warm))continue;
    return keep(camera);
   }
   return keep(null);
  }
  const update=state=>{
   shownState=state;
   model.update(state.solution,{section:'half'});
   const solved=state.solution;
   frontIndex.position.x=kmX(solved.params.front);
   frontIndex.userData.frontKm=solved.params.front;
   for(const t of tags){
    const h=t.key==='lift'?solved.params.lift:solved.groups[t.key].lcl;
    t.marker.visible=t.key==='lift'||solved.groups[t.key].lclInView;
    if(t.marker.visible)t.marker.position.y=span*h/meters;
   }
  };
  // Direct manipulation of the same solid lift slider, never the parcel
  // itself, the two LCL flags or a projected label. The existing numeric
  // input remains the precision/keyboard path, with the same solver.
  function planLift(state,{camera,rect,scene,x,y}){
   const origin=state?.solution?.params?.lift, exact=String(state?.inputs?.lift), marker=tags[1].marker;
   const {left,top,width:w,height:h}=rect;
   if(state!==shownState||!Number.isFinite(origin)||!marker.visible||!camera?.isPerspectiveCamera||
      !scene?.isScene||x<left||x>=left+w||y<top||y>=top+h)return null;
   const cast=new T.Raycaster(),ndc=new T.Vector2(2*(x-left)/w-1,1-2*(y-top)/h);
   cast.layers.mask=camera.layers.mask;cast.setFromCamera(ndc,camera);
   const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   function solid(k){
    for(let o=k.object;o;o=o.parent)if(o.visible===false)return false;
    const m=Array.isArray(k.object.material)?k.object.material[k.face?.materialIndex]:k.object.material;
    const point=new T.Vector4(k.point.x,k.point.y,k.point.z,1).applyMatrix4(clip);
    return k.object.isMesh&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&
      m?.transparent!==true&&(m?.opacity??0)>=.999&&point.w>0&&Math.abs(point.z)<=point.w;
   }
   const near=cast.intersectObject(marker,true).find(solid);if(!near)return null;
   cast.far=near.distance-.00001;
   if(cast.far>0&&cast.intersectObject(scene,true).some(solid))return null;
   // Perspective inverse of the rail line through the grabbed contact;
   // unlike CSS-delta guesses it reaches the actual 0 and 2,000 m stops.
   const o=near.point,v=new T.Vector3().setFromMatrixColumn(rack.matrixWorld,1).multiplyScalar(span/meters),
    p=new T.Vector4(o.x,o.y,o.z,1).applyMatrix4(clip),q=new T.Vector4(v.x,v.y,v.z,0).applyMatrix4(clip),
    ux=(q.x-p.x/p.w*q.w)*w/2,uy=-(q.y-p.y/p.w*q.w)*h/2,n=Math.hypot(ux,uy);
   if(!(p.w>0&&p.w-origin*q.w>0&&p.w+(meters-origin)*q.w>0&&n/p.w>=.014))return null;
   function sampleAt(nextX,nextY,active,asExact=false){
    const dx=nextX-x,dy=nextY-y,along=(dx*ux+dy*uy)/n;
    if((!active&&Math.abs(along)<4)||Math.abs((dx*uy-dy*ux)/n)>16+Math.abs(along)*.6)return null;
    // Returning to the original physical rail position must restore the
    // input itself, not its Number projection (which can round to the LCL).
    if(Math.abs(along)<1e-7)return asExact?exact:origin;
    const denom=n-along*q.w;
    if(!(denom>0))return null;
    const target=origin+along*p.w/denom;
    if(!Number.isFinite(target))return null;
    const v=Math.max(0,Math.min(meters,Math.round(target)));
    return asExact?String(v):v;
   }
   return freeze({sample:(nx,ny,active)=>sampleAt(nx,ny,active),
    sampleExact:(nx,ny,active)=>sampleAt(nx,ny,active,true)});
  }
  // A section-only grip on the original rigid blue ground-front group.
  // The physical x datum is the donor's km scale; neither parcel height nor
  // an LCL flag becomes a front-position handle.
  function planFront(state,{camera,rect,scene,x,y}){
   const origin=state?.solution?.params?.front,exact=String(state?.inputs?.front),rib=model.group.getObjectByName('ground-front-rib'),ground=rib?.parent;
   const {left,top,width:w,height:h}=rect,[lo,hi]=core.limits.front;
   if(state!==shownState||state.feedback||!Number.isFinite(origin)||!ground||!camera?.isPerspectiveCamera||
      !scene?.isScene||x<left||x>=left+w||y<top||y>=top+h)return null;
   const targets=ground.children.filter(n=>n.isMesh&&(n.name==='ground-front-rib'||n.name==='front-direction-tooth'));
   if(targets.length!==6)return null;
   const cast=new T.Raycaster(),ndc=new T.Vector2(),clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   function solid(k){
    for(let o=k.object;o;o=o.parent)if(o.visible===false)return false;
    const m=Array.isArray(k.object.material)?k.object.material[k.face?.materialIndex]:k.object.material;
    const point=new T.Vector4(k.point.x,k.point.y,k.point.z,1).applyMatrix4(clip);
    return k.object.isMesh&&m?.visible!==false&&m?.depthWrite!==false&&m?.depthTest!==false&&m?.colorWrite!==false&&
      m?.transparent!==true&&(m?.opacity??0)>=.999&&point.w>0&&Math.abs(point.z)<=point.w;
   }
   function hitAt(sx,sy){
    if(![sx,sy].every(Number.isFinite)||sx<left||sx>=left+w||sy<top||sy>=top+h)return null;
    cast.layers.mask=camera.layers.mask;cast.far=Infinity;
    cast.setFromCamera(ndc.set(2*(sx-left)/w-1,1-2*(sy-top)/h),camera);
    const own=cast.intersectObjects(targets,false).find(solid);if(!own)return null;
    cast.far=own.distance-.00001;const blocked=cast.far>0&&cast.intersectObject(scene,true).some(solid);cast.far=Infinity;
    return blocked?null:own;
   }
   scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   const hit=hitAt(x,y);if(!hit)return null;
   const contact=hit.object.worldToLocal(hit.point.clone()),o=hit.point,
    kmScale=(volume.frame.xMax-volume.frame.xMin)/(volume.frame.xMaxKm-volume.frame.xMinKm),
    v=new T.Vector3().setFromMatrixColumn(model.group.matrixWorld,0).multiplyScalar(kmScale),
    p=new T.Vector4(o.x,o.y,o.z,1).applyMatrix4(clip),q=new T.Vector4(v.x,v.y,v.z,0).applyMatrix4(clip),
    ux=(q.x-p.x/p.w*q.w)*w/2,uy=-(q.y-p.y/p.w*q.w)*h/2,n=Math.hypot(ux,uy);
   if(!(p.w>0&&p.w+(lo-origin)*q.w>0&&p.w+(hi-origin)*q.w>0&&n/p.w>=.1))return null;
   return freeze({parameter:'front',visiblePoint(current){
    if(current!==shownState||!targets.includes(hit.object)||!hit.object.visible)return null;
    scene.updateMatrixWorld(true);const world=hit.object.localToWorld(contact.clone()),a=world.project(camera);
    if(![a.x,a.y,a.z].every(Number.isFinite)||Math.abs(a.z)>=1)return null;
    const sx=left+(a.x+1)*w/2,sy=top+(1-a.y)*h/2;
    return hitAt(sx,sy)?{x:sx,y:sy}:null;
   },sample(nx,ny,active){
    const dx=nx-x,dy=ny-y,along=(dx*ux+dy*uy)/n;
    if((!active&&Math.abs(along)<4)||Math.abs((dx*uy-dy*ux)/n)>16+Math.abs(along)*.6)return null;
    if(Math.abs(along)<1e-7)return exact;
    const denom=n-along*q.w;if(!(denom>0))return null;
    const target=origin+along*p.w/denom;
    return Number.isFinite(target)?String(Math.max(lo,Math.min(hi,Math.round(target)))):null;
   }});
  }
  update(createSession(core).getState());
  return freeze({root,anchor,model,update,rulerView,sectionView,planLift,planFront,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3())});
 }
 const api=freeze({createSession,build});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFrontBench=api;
})(globalThis);
