/* Optional physical timer refit for the original open-loop enclosure.
 * Install before static campus batching. No simulator, workflow or wiring. */
(function(g){'use strict';
const degrees={0:145,2:90,4:35},stops=[0,2,4];
function build(T,display){
 const root=display?.root, names=['open-loop mechanical timer face, no display values','timer face central spindle','timer selector paddle'];
 const [face,spindle,paddle]=names.map(n=>root?.getObjectByName(n));
 if(!root||[face,spindle,paddle].some(o=>!o||o.parent!==root))return null;
 const original=[face,spindle,paddle].map(o=>({o,position:o.position.clone(),rotation:o.rotation.clone(),scale:o.scale.clone(),keep:o.userData.keepInstanceTransform}));
 const fulcrum=new T.Group();fulcrum.name='original timer spindle pivot for programmed duration';
 fulcrum.position.set(spindle.position.x,spindle.position.y,spindle.position.z);
 root.add(fulcrum);
 const pointerPlate=new T.Group();pointerPlate.name='clockwise three-stop indexed mechanical timer pointer';fulcrum.add(pointerPlate);
 pointerPlate.add(paddle);paddle.position.set(.032,0,0);paddle.rotation.set(0,0,0);paddle.scale.x*=1.54;paddle.scale.y*=1.18;
 face.scale.x*=.096/.049;face.scale.z*=.096/.049;
 [face,spindle,paddle].forEach(o=>o.userData.keepInstanceTransform=true);
 const faceEdge=face.position.z+.0055,zMark=faceEdge+.00055;
 // Set the actual back of the rotary paddle above the fixed enamel, not
 // its centre. The spindle still passes through the root; the original
 // sweep, scale positions and detent angles do not move.
 paddle.geometry.computeBoundingBox();
 paddle.position.z=faceEdge+.00050-fulcrum.position.z-paddle.geometry.boundingBox.min.z*paddle.scale.z;
 const marking=new T.MeshStandardMaterial({color:'#293e3b',roughness:.76,metalness:.06});
 const tickInk=new T.MeshStandardMaterial({color:'#705846',roughness:.66,metalness:.08});
 const fixed=new T.Group();fixed.name='fixed molded enamel timer marks; not clickable proxy volume';root.add(fixed);
 fixed.position.set(fulcrum.position.x,fulcrum.position.y,zMark);
 function inset(name,x,y,width,height,m,angle=0){
  const q=new T.Mesh(new T.BoxGeometry(width,height,.0011),m);q.name=name;q.position.set(x,y,0);
  q.rotation.z=angle;q.userData.keepInstanceTransform=true;fixed.add(q);return q;
 }
 const segments={a:[0,.009,.011,.0022],b:[.006,.0044,.0022,.006],c:[.006,-.0044,.0022,.006],
  d:[0,-.009,.011,.0022],e:[-.006,-.0044,.0022,.006],f:[-.006,.0044,.0022,.006],g:[0,0,.011,.0022]};
 for(const n of stops){
   const a=degrees[n]*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a);
   inset('fixed index mark for '+n+' s',ux*.066,uy*.066,.009,.0035,tickInk,a);
   for(const part of ({0:'abcdef',2:'abged',4:'fgbc'}[n])){
    const [x,y,w,h]=segments[part];
    inset('matte embossed '+n+' sec '+part,ux*.077+x*1.25,uy*.077+y*1.50,w*1.25,h*1.50,marking);
   }
 }
 let current=0;
 function select(n){
  if(typeof n!=='number'||!stops.includes(n))return false;
  current=n;pointerPlate.rotation.z=degrees[n]*Math.PI/180;return true;
 }
 function pick(ray,{opaqueRoots=[]}={}){
  if(!ray?.ray)return null;
  root.updateWorldMatrix(true,true);
  const part=[face,spindle,paddle,...fixed.children];
  const hit=ray.intersectObjects(part,false)[0];
  if(!hit||!shown(hit.object))return null;
  if(ray.ray.direction.dot(new T.Vector3(0,0,1).transformDirection(face.parent.matrixWorld))>-.30)return null;
  const point=root.worldToLocal(hit.point.clone()).sub(fulcrum.position);
  const r=Math.hypot(point.x,point.y);
  if(r<.023||r>.097||point.y<0)return null;
  const theta=Math.atan2(point.y,point.x)*180/Math.PI;
  const n=stops.reduce((a,b)=>Math.abs(theta-degrees[b])<Math.abs(theta-degrees[a])?b:a,0);
  if(Math.abs(theta-degrees[n])>28)return null;
  const opaque=new Set();
  for(const p of [root,...opaqueRoots])p?.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||part.includes(o)||!shown(o))return;
   if((Array.isArray(o.material)?o.material:[o.material]).some(m=>m&&m.depthWrite!==false&&m.transparent!==true&&m.visible!==false))opaque.add(o);
  });
  return ray.intersectObjects([...opaque],false).some(h=>h.distance<hit.distance-.00045)?null:n;
 }
 function destroy(){
  for(const {o,position,rotation,scale,keep} of original){
   if(o.parent!==root)root.add(o);
   o.position.copy(position);o.rotation.copy(rotation);o.scale.copy(scale);
   if(keep===undefined)delete o.userData.keepInstanceTransform;else o.userData.keepInstanceTransform=keep;
  }
  for(const o of fixed.children)o.geometry.dispose();
  marking.dispose();tickInk.dispose();fulcrum.removeFromParent();fixed.removeFromParent();
 }
 select(0);
 return {root,face,spindle,paddle,fulcrum,fixed,select,pick,destroy,getValue:()=>current};
}
function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
g.ScienceWaterTimerSelector=Object.freeze({build});
})(globalThis);
