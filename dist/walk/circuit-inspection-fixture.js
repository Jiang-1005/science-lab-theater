(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCircuitInspectionFixture=a;})(globalThis,function(){
'use strict';
// Prototype only. Host accesses this injected factory; it has no production entry or input listener.
function create(T,root){
 const board=root?.getObjectByName('Original series board coordinate scale'),plate=root?.getObjectByName('Inset nonconductive board'),
       desk=root?.getObjectByName('Bakelite circuit worktop');
 if(!board?.isGroup||!plate?.isMesh||!desk?.isMesh||[board,plate,desk].some(n=>n.parent!==root)||
    plate.geometry.parameters.width!==1.21||plate.position.y!==.906)return null;
 const support=new T.Group(),turn=new T.Group(),roll=new T.Group(),g=[],m=[];
 support.name='Trial inspection fixture | anchored tabletop yaw base';turn.name='Physical yaw cradle';roll.name='Retained insulating carrier | longitudinal roll';
 support.add(turn);turn.add(roll);roll.position.y=1.65;
 const steel=new T.MeshStandardMaterial({color:0x647678,roughness:.47,metalness:.49}),
       brass=new T.MeshStandardMaterial({color:0xb99254,roughness:.45,metalness:.38}),
       polymer=new T.MeshStandardMaterial({color:0x383b36,roughness:.74});
 m.push(steel,brass,polymer);
 function mesh(parent,name,shape,mat,x,y,z){
  g.push(shape);const o=new T.Mesh(shape,mat);o.name=name;o.position.set(x,y,z);parent.add(o);return o;
 }
 function cyl(parent,name,r,h,mat,x,y,z){return mesh(parent,name,new T.CylinderGeometry(r,r,h,64),mat,x,y,z);}
 cyl(support,'Anchored insulated base against old tabletop',.23,.055,polymer,0,.9275,0);
 cyl(turn,'Visible yaw thrust bearing and moving foot',.19,.055,brass,0,.9825,0);
 mesh(turn,'Cross member fixed to yaw bearing',new T.BoxGeometry(1.56,.08,.18),steel,0,1.045,0);
 for(const sign of [-1,1]){
  mesh(turn,'Bearing stanchion',new T.BoxGeometry(.078,.58,.15),steel,sign*.75,1.368,0);
  // A true machined annulus with an open axial bore, not an opaque disc.
  const s=new T.Shape();s.absarc(0,0,.064,0,Math.PI*2,false);
  const h=new T.Path();h.absarc(0,0,.030,0,Math.PI*2,true);s.holes.push(h);
  const b=mesh(turn,'Open roll bearing bore',new T.ExtrudeGeometry(s,{depth:.07,bevelEnabled:false,curveSegments:30}),brass,sign*.75,1.65,0);
  b.geometry.translate(0,0,-.035);b.rotation.y=Math.PI*.5;
  const pin=cyl(roll,'Through shaft seated inside real bore',.027,.154,steel,sign*.682,0,0);pin.rotation.z=Math.PI*.5;
  // The retainer cups the *insulating carrier* at its actual long end (x=.605),
  // at the tested axial z=0 opening away from every lead and attachment.
  mesh(roll,'Insulating carrier end clamp',new T.BoxGeometry(.025,.034,.061),polymer,sign*.603,0,0);
 }
 let saved=null;
 const remember=n=>({n,originalIndex:root.children.indexOf(n),position:n.position.clone(),quat:n.quaternion.clone(),scale:n.scale.clone(),matrix:n.matrix.clone(),auto:n.matrixAutoUpdate});
 function begin(){
  if(saved||[board,plate,desk].some(n=>n.parent!==root))return false;
  saved=[board,plate].map(remember);turn.rotation.set(0,0,0);roll.rotation.set(0,0,0);
  root.add(support);
  for(const {n,position} of saved){roll.add(n);n.position.copy(position);n.position.y-=.906;n.matrixAutoUpdate=true;n.updateMatrix();}
  root.updateWorldMatrix(true,true);return true;
 }
 function orient(yaw,vertical){
  if(!saved||![yaw,vertical].every(Number.isFinite))return false;
  turn.rotation.y=yaw%(2*Math.PI);roll.rotation.x=vertical%(2*Math.PI);root.updateWorldMatrix(true,true);return true;
 }
 function restore(){
  if(!saved)return false;
  for(const s of saved){root.add(s.n);s.n.position.copy(s.position);s.n.quaternion.copy(s.quat);s.n.scale.copy(s.scale);s.n.matrix.copy(s.matrix);s.n.matrixAutoUpdate=s.auto;}
  support.removeFromParent(); for(const s of [...saved].sort((a,b)=>a.originalIndex-b.originalIndex)){const i=root.children.indexOf(s.n);root.children.splice(i,1);root.children.splice(s.originalIndex,0,s.n);}saved=null;root.updateWorldMatrix(true,true);return true;
 }
 return Object.freeze({begin,orient,restore,support,turn,roll,active:()=>!!saved,
  dispose(){restore();for(const o of [...g,...m])o.dispose();}});
}
return Object.freeze({create});
});
