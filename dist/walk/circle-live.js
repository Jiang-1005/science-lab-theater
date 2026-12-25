/* Native same-table rolling apparatus. No renderer, iframe or second model. */
(function(g){'use strict';
const freeze=Object.freeze,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),DEG=Math.PI/180,TAU=2*Math.PI;
function session(C,E){
 let state=freeze({kind:'circle-roll',q:C.solve(C.DEFAULTS),reference:null});
 function propose(action,value,s=state){
  if(!s?.q?.ok)return null;
  const q=s.q;
  if(action==='keep'){const ref=s.reference?null:E.reference(q);return s.reference||ref?freeze({kind:s.kind,q,reference:ref}):null;}
  if(!['diameterCm','mode','angleDeg','reset'].includes(action))return null;
  const key=action==='reset'?'angleDeg':action,v=action==='reset'?0:value;
  if(key!=='angleDeg'&&String(v)===String(q.params[key]))return s;
  const next=C.solve({...q.params,[key]:v,...(key==='angleDeg'?{}:{angleDeg:0})});
  if(!next.ok)return null;
  if(next.paramsExact.angleDeg===q.paramsExact.angleDeg&&next.paramsExact.diameterCm===q.paramsExact.diameterCm&&next.params.mode===q.params.mode)return s;
  return freeze({kind:s.kind,q:next,reference:s.reference});
 }
 return freeze({getState:()=>state,propose,commit(s){if(s?.kind!=='circle-roll'||!s.q?.ok)return false;state=s;return true;}});
}
function build(T,table,{C=g.CircleRollCore,E=g.CircleRollEvidence,A=g.CircleRollStage}={}){
 if(!T?.Box3||!table?.isObject3D||!C?.solve||!E?.reference||!A?.createApparatus)return null;
 const top=table.getObjectByName('matte wood stage top');
 if(!top?.isMesh)return null;
 table.updateWorldMatrix(true,true);top.geometry.computeBoundingBox();
 const tb=top.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().copy(table.matrixWorld).invert().multiply(top.matrixWorld));
 if(tb.min.x>-.6657||tb.max.x<.6657||tb.min.z>-.030||tb.max.z<.041)return null;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),y0=tb.max.y,root=new T.Group();
 root.name='native circle roll on the original math table';root.visible=false;table.add(root);
 const pads=new T.Group();pads.name='actual 8mm seated support rails';root.add(pads);
 const mat=new T.MeshStandardMaterial({color:0x435e52,roughness:.67,metalness:.13}),geo=new T.BoxGeometry(1.29,.008,.009);
 const x=-.5552866791720417;
 for(const z of [-.0231,.024]){const p=new T.Mesh(geo,mat);p.name='raised support under original track feet';p.position.set(x+.5353,y0+.004,z);p.receiveShadow=p.castShadow=true;pads.add(p);}
 const app=A.createApparatus(T,root,{doc:g.document});if(!app){root.removeFromParent();geo.dispose();mat.dispose();return null;}
 app.root.position.set(x,y0+.008+.009590000013709068,0);app.root.scale.setScalar(.01);
 const anchor=new T.Object3D();anchor.name='circle roll table anchor';anchor.position.set(0,y0+.10,0);root.add(anchor);
 let current=null;
 function update(s){if(!s?.q?.ok||!app.update(s.q,s.reference))return false;current=s;return true;}
 const slots=(w,h)=>w<680?[9,54,w-9,h-118]:[16,55,w-320,h-22];
 const corners=(b)=>[b[0],b[1]].flatMap(x=>[b[2],b[3]].flatMap(y=>[b[4],b[5]].map(z=>app.root.localToWorld(V(x,y,z)))));
 function makeView(walker,{width:w,height:h,mode='wheel',state=current}={}){
  if(!walker?.isPerspectiveCamera||!state?.q?.ok||![w,h].every(n=>Number.isFinite(n)&&n>0)||!['wheel','overview','live','saved'].includes(mode))return null;
  const slot=slots(w,h);if(slot[2]-slot[0]<75||slot[3]-slot[1]<75)return null;
  const q=state.q,r=q.radiusCm,cx=q.centerCm.x,rule=app.rule;
  if(mode==='saved'&&!state.reference)mode='live';
  let points,aim;
  if(mode==='overview'){points=corners([-11.04,122.1,-1.64,18,-3,4.08]);aim=app.root.localToWorld(V(55,9,0));}
  else if(mode==='wheel'){points=corners([cx-r*1.45,cx+r*1.45,-1.7,r*2+.5,-3.1,4.1]);aim=app.root.localToWorld(V(cx,r,0));}
  else{const cx=(mode==='saved'?state.reference.reportCm:q.travelCm)-rule.position.x,half=Math.max(5.35,(slot[2]-slot[0])/56);
   aim=rule.localToWorld(V(cx,mode==='saved'?-.10:0,0));
   points=[-half,half].flatMap(x=>(mode==='saved'?[-1.42,.85]:[-.72,1.02]).map(y=>rule.localToWorld(V(cx+x,y,0))));
  }
  const cam=walker.clone();cam.clearViewOffset();cam.up.set(0,1,0);cam.lookAt(aim);cam.updateMatrixWorld(true);
  const c=points.map(p=>p.clone().applyMatrix4(cam.matrixWorldInverse));if(c.some(p=>p.z>=-cam.near))return null;
  const xx=c.map(p=>p.x/-p.z),yy=c.map(p=>p.y/-p.z),loX=Math.min(...xx),hiX=Math.max(...xx),loY=Math.min(...yy),hiY=Math.max(...yy),
    hy=Math.max((hiX-loX)*h/((slot[2]-slot[0])*2),(hiY-loY)*h/((slot[3]-slot[1])*2))*1.09,hx=hy*w/h,
    tx=(slot[0]+slot[2])/w-1,ty=1-(slot[1]+slot[3])/h,ox=(loX+hiX)/2-tx*hx,oy=(loY+hiY)/2-ty*hy;
  if(!Number.isFinite(hy)||hy<=0)return null;
  cam.fov=2*Math.atan(hy)*180/Math.PI;cam.aspect=w/h;cam.filmOffset=0;cam.setViewOffset(w,h,ox*w/(2*hx),-oy*h/(2*hy),w,h);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  return {camera:cam,mode,slots:slot};
 }
 return freeze({root,active:root,anchor,app,update,makeView,getWorldAnchor:()=>anchor.getWorldPosition(V()),view:()=>({snapshot:current,app}),setVisible:v=>{root.visible=!!v;},dispose(){app.dispose();geo.dispose();mat.dispose();root.removeFromParent();}});
}
g.ScienceLiveCircle=freeze({build,session});
})(globalThis);
