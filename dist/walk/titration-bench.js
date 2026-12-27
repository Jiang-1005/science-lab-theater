(function(g){
 'use strict';
 const freeze=Object.freeze;
 function build(T,parent,{source,core,dims}){
  const root=new T.Group(),anchor=new T.Object3D(),support=new T.Group();
  root.name='In-hall acid–base titration workbench';
  const porcelain=new T.MeshStandardMaterial({color:0xc2c4b5,roughness:.69,metalness:0});
  const steel=new T.MeshStandardMaterial({color:0x617879,roughness:.62,metalness:.18});
  const {width,depth,deck,scale}=dims,h=.083;
  function box(w,h0,d,mat,x,y,z){const o=new T.Mesh(new T.BoxGeometry(w,h0,d),mat);o.position.set(x,y,z);root.add(o);return o;}
  // One solid low-glare lab work surface. The calibrated support plane
  // is still deck. Exposed edges ease into the original envelope;
  // the shallow, continuous under-edge recess is an actual open groove,
  // outside both steel supporting side panels, not an ink stripe.
  const bottom=deck-h,profile=[
   [.020,deck],[.012,deck-.003],[.005,deck-.010],[0,deck-.020],
   [0,bottom+.013],[.004,bottom+.006],[.012,bottom+.002],[.019,bottom],
   [.029,bottom],[.034,bottom+.004],[.038,bottom+.010],
   [.043,bottom+.010],[.048,bottom+.004],[.052,bottom]
  ],steps=8,loop=4*(steps+1),workP=[],workI=[];
  for(const [inset,y] of profile){
   const a=width*.5-inset,b=depth*.5-inset,r=.058-inset;
   for(let side=0;side<4;side++){
    const cx=side===0||side===3?a-r:-a+r,cz=side===0||side===1?b-r:-b+r;
    for(let i=0;i<=steps;i++){
     const t=side*Math.PI*.5+i*Math.PI/(2*steps);
     workP.push(cx+r*Math.cos(t),y-(deck-h*.5),cz+r*Math.sin(t));
    }
   }
  }
  for(let k=0;k<profile.length-1;k++)for(let i=0;i<loop;i++){
   const j=(i+1)%loop,a=k*loop+i,b=k*loop+j,c=(k+1)*loop+i,d=(k+1)*loop+j;
   workI.push(a,b,c,b,d,c);
  }
  // Distinct planar face normals at the true uninterrupted bearing
  // surfaces. Both caps join the same physical perimeter.
  for(const k of [0,profile.length-1]){
   const offset=workP.length/3;
   for(let i=0;i<loop;i++){const j=3*(k*loop+i);workP.push(workP[j],workP[j+1],workP[j+2]);}
   const center=workP.length/3;workP.push(0,profile[k][1]-(deck-h*.5),0);
   for(let i=0;i<loop;i++){
    const a=offset+i,b=offset+(i+1)%loop;
    if(k===0)workI.push(center,b,a);else workI.push(center,a,b);
   }
  }
  const workGeo=new T.BufferGeometry();workGeo.setAttribute('position',new T.Float32BufferAttribute(workP,3));
  workGeo.setIndex(workI);workGeo.computeVertexNormals();workGeo.computeBoundingBox();workGeo.computeBoundingSphere();
  const worktop=new T.Mesh(workGeo,porcelain);worktop.position.y=deck-h*.5;worktop.name='Titration worktop';root.add(worktop);
  for(const side of [-1,1])box(.09,deck-h,depth-.12,steel,side*(width/2-.11),(deck-h)/2,0);
  box(width-.29,.075,.075,steel,0,.40,-depth/2+.115);
  anchor.position.set(-.012,1.66,-.02);root.add(anchor,support);parent.add(root);
  let native=null;
  function mount(){
   if(native)return native;
   const stage=source.buildInHall(T,support);if(!stage)return null;
   stage.update(core.solve());
   let foot=Infinity;
   stage.root.updateWorldMatrix(true,true);
   const frameY=support.getWorldPosition(new T.Vector3()).y;
   stage.root.traverseVisible(o=>{if(o.isMesh)foot=Math.min(foot,new T.Box3().setFromObject(o).min.y-frameY);});
   if(!Number.isFinite(foot)){stage.destroy();return null;}
   stage.root.scale.setScalar(scale);stage.root.position.set(.033,deck-foot*scale,.018);native=stage;return stage;
  }
  let readEye=null,readCache=null,valveCamera=null,valvePose=null,valveW=0,valveH=0;
  function valveView(w,h){
   if(!native||!Number.isFinite(w)||!Number.isFinite(h)||w<320||h<320)return null;
   const rig=native.root,pivot=rig.getObjectByName('virtual-stopcock');
   if(!pivot||!native.held)return null;rig.updateWorldMatrix(true,false);
   if(valveCamera&&valveW===w&&valveH===h&&valvePose?.equals(rig.matrixWorld))return valveCamera;
   valveW=w;valveH=h;valvePose=rig.matrixWorld.clone();
   const V=(...p)=>new T.Vector3(...p),y=rig.worldToLocal(pivot.getWorldPosition(V())).y;
   const c=valveCamera??=new T.PerspectiveCamera(39,w/h,.012,100);
   c.name='Native burette stopcock | real working aisle';c.aspect=w/h;c.zoom=Math.min(1,1.5*w/h);
   c.position.copy(rig.localToWorld(V(-2.9,y+.85,3.7)));c.up.set(0,1,0);c.lookAt(rig.localToWorld(V(-.35,y-.20,0)));
   c.updateProjectionMatrix();c.updateMatrixWorld(true);return c;
  }
  const valveHit=(scene,c,r,x,y)=>{
   if(!native||!scene?.isScene||!c||!r||!Number.isFinite(x)||!Number.isFinite(y))return false;
   const rig=native.root,key=rig.getObjectByName('stopcock-gold-tab'),grip=rig.getObjectByName('stopcock-side-handle'),
    xx=(x-r.left)/r.width,yy=(y-r.top)/r.height;
   if(!key||!grip||xx<0||yy<0||xx>=1||yy>=1)return false;
   const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(xx*2-1,1-yy*2),c);
   const intended=ray.intersectObjects([key,grip],false)[0];if(!intended)return false;
   ray.far=intended.distance+1e-6;
   for(const hit of ray.intersectObject(scene,true)){
    const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex]:o.material;
    if(!o.isMesh||!m||m.visible===false||m.transparent||m.colorWrite===false||m.depthWrite===false||m.opacity<.999)continue;
    let hidden=false;for(let n=o;n;n=n.parent)if(!n.visible){hidden=true;break;}
    if(!hidden)return o===key||o===grip;
   }return false;
  };
  function meniscusEye(state,{width:w,height:h,top,bottom,left=0,right=w}={}){
   const q=state?.solution,level=q?.addedVolume;
   if(!native||!Number.isFinite(level)||level<0||level>=60||native.root.userData.doseMl!==level||
      ![w,h,top,bottom,left,right].every(Number.isFinite)||w<300||h<320||top<0||bottom>h||bottom-top<105||
      left<0||right>w||right-left<110)return null;
   const rig=native.root,lip=rig.getObjectByName('burette-meniscus'),liquid=rig.getObjectByName('burette-liquid'),
     datum=rig.getObjectByName('lower-meniscus-index');
   if(!lip?.visible||!liquid?.visible||datum?.userData.modelDeliveredMl!==level)return null;
   rig.updateWorldMatrix(true,false);
   const key=[level,w,h,top,bottom,left,right,...rig.matrixWorld.elements].join('|');
   if(readCache?.key===key)return readCache.view;
   const keep=view=>{readCache={key,view};return view;};
   rig.updateWorldMatrix(false,true);
   const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),levelPoint=lip.getWorldPosition(V()),
     mark=datum.getWorldPosition(V()),mid=rig.worldToLocal(levelPoint.clone().lerp(mark,.47));
   // An eye in the original working aisle, in the true bottom-of-meniscus
   // plane. Moving the projection does not move the glass, scale or visitor.
   const aim=rig.localToWorld(mid.clone().setY(lip.position.y));
   const c=readEye??=new T.PerspectiveCamera(52,w/h,.055,75);
   c.position.copy(rig.localToWorld(mid.clone().setY(lip.position.y).setZ(16)));
   c.up.set(0,1,0);c.aspect=w/h;c.clearViewOffset();
   aim.y=c.position.y=levelPoint.y;
   c.lookAt(aim);c.updateMatrixWorld(true);
   const at=dose=>rig.getObjectByName('burette-graduation-'+dose+'ml')?.getWorldPosition(V());
   const start=at(0),finish=at(60);
   if(!start||!finish)return keep(null);
   // Slide a continuous real-scale window: going past an engraved tens
   // line must not make the image jump by ten graduations.
   const lo=Math.min(46,Math.max(0,level-7)),onScale=n=>start.clone().lerp(finish,n/60),
     first=onScale(lo),last=onScale(lo+14),one=onScale(lo+1);
   const reference=[first,last,mark,levelPoint];
   // Retain the real glass side and the full printed label, not just
   // the scale's internal point, on either side of the reading.
   for(const y of [first.y,last.y]){
    for(const x of [-1.1,1.88]){
     const p=rig.localToWorld(V(x,lip.position.y,.18));p.y=y;reference.push(p);
    }
   }
   let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
   const toEye=p=>p.clone().applyMatrix4(c.matrixWorldInverse);
   for(const world of reference){
    const p=toEye(world),z=-p.z;if(z<=.18)return keep(null);
    x0=Math.min(x0,p.x/z);x1=Math.max(x1,p.x/z);y0=Math.min(y0,p.y/z);y1=Math.max(y1,p.y/z);
   }
   const px=Math.min((right-left-42)/(x1-x0),(bottom-top-31)/(y1-y0),h*1.26);
   if(!Number.isFinite(px)||px<=0)return keep(null);
   const a=toEye(first),b=toEye(one);
   if(px*Math.abs(a.y/a.z-b.y/b.z)<4.5)return keep(null);
   c.fov=Math.atan(h*.5/px)*360/Math.PI;
   c.setViewOffset(w,h,(w-left-right)*.5+px*(x0+x1)*.5,h*.5-px*(y0+y1)*.5-(top+bottom)*.5,w,h);
   // The same actual zero-height ray must not hit a solid clamp
   // before reaching the pupil plane. Never mask an opaque obstruction.
   const direction=levelPoint.clone().sub(c.position),distance=direction.length();
   const ray=new T.Raycaster(c.position,direction.normalize(),.06,distance-.002);
   if(ray.intersectObject(rig,true).some(hit=>{
    for(let o=hit.object;o&&o!==rig;o=o.parent)if(!o.visible)return false;
    return hit.object.isMesh&&!hit.object.material.transparent&&hit.object.material.opacity>0;
   }))return keep(null);
   return keep(c);
  }
  return freeze({root,anchor,mount,meniscusEye,valveView,valveHit,held:(q,open,ms,epoch)=>native?.held?.(q,open,ms,epoch)===true,update(state){return mount()?.update(state.solution)===true;},getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3())});
 }
 function createSession(core){
  const inputs=freeze({...core.defaults});let exact=inputs.addedVolume,solution=core.solve(inputs),state;
  const show=(feedback='')=>state=freeze({dose:exact,solution,feedback});
  show();
  // The source transport uses t × 0.5 mL/s. This is its slow **virtual**
  // playback, not a physical valve flow constant or an assumed drop volume.
  // Add to the exact initial dose without rounding an entered endpoint.
  function heldDose(start,us){
   if(typeof start!=='string'||!Number.isSafeInteger(us)||us<0)return null;
   const m=/^(\d+)(?:\.(\d+)|\/(\d+))?$/.exec(start);if(!m)return null;
   const n=BigInt(m[1]+(m[2]||'')),d=m[3]?BigInt(m[3]):10n**BigInt((m[2]||'').length),time=2000000n;
   if(!d)return null;const a=n*time+BigInt(us)*d,b=d*time;
   const out=core.solve({...inputs,addedVolume:a>=60n*b?'60':String(a)+'/'+String(b)});
   return out?.ok?out:null;
  }
  return freeze({getState:()=>state,heldDose,dispatch(action,value){
   if(action==='resume-readout')return state.feedback?show():state;
   if(action!=='dose'&&action!=='reset')return state;
   const next=action==='reset'?inputs.addedVolume:value,q=core.solve({...inputs,addedVolume:next});
   if(!q.ok)return show(q.message);
   exact=next;solution=q;return show();
  }});
 }
 const api=freeze({build,createSession});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTitrationHallBench=api;
})(globalThis);
