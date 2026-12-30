(function(g){'use strict';
function build(T,parent,{d=6.8}={}){
 const Z=d/2, plateZ=Z-1.06, plateY=2.69;
 const holder=new T.Group();holder.name='Recessed optical laboratory nameplate';parent.add(holder);
 const steel=new T.MeshStandardMaterial({color:0x3f5851,roughness:.61,metalness:.35});
 function box(w,h,t,x,y,z,name){const m=new T.Mesh(new T.BoxGeometry(w,h,t),steel);m.position.set(x,y,z);m.name=name;holder.add(m);return m;}
 // Transfer to the back of the original lintel; clear aperture remains 2.55 m high.
 // Rise clear of the face and turn down onto the 46 mm top edge.
 const cap=plateY+.115,front=Z-plateZ-.023,back=front+.046;
 const arm=new T.Shape();
 arm.moveTo(.18,2.717);arm.lineTo(.33,2.717);
 arm.bezierCurveTo(.50,2.717,.66,cap+.048,.83,cap+.048);
 arm.lineTo(front-.024,cap+.048);
 arm.quadraticCurveTo(front,cap+.048,front,cap+.024);
 arm.lineTo(front,cap);arm.lineTo(back,cap);arm.lineTo(back,cap+.024);
 arm.quadraticCurveTo(back,cap+.094,front-.024,cap+.094);
 arm.lineTo(.83,cap+.094);
 arm.bezierCurveTo(.66,cap+.094,.50,2.763,.33,2.763);
 arm.lineTo(.18,2.763);arm.closePath();
 for(const x of [-.29,.29]){
  const g=new T.ExtrudeGeometry(arm,{depth:.037,curveSegments:6,bevelEnabled:false});
  g.rotateY(Math.PI/2);
  const beam=new T.Mesh(g,steel);
  beam.position.set(x-.0185,0,Z);
  beam.name='steel cantilever seated in the original lintel';
  holder.add(beam);
 }
 box(.81,.23,.046,0,plateY,plateZ,'engraved panel backing');
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=456;c.height=124;const f=c.getContext('2d');
  if(f){f.fillStyle='#354e46';f.fillRect(0,0,456,124);f.strokeStyle='#b5a47d';f.lineWidth=2;f.strokeRect(9,9,438,106);f.textAlign='center';f.fillStyle='#eee7d6';f.font='bold 56px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';f.fillText('物理馆',228,81);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const plaque=new T.Mesh(new T.PlaneGeometry(.78,.21),new T.MeshBasicMaterial({map:tx}));plaque.name='Entry plate ink plane';plaque.position.set(0,plateY,plateZ+.024);holder.add(plaque);}
 }
 return holder;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePhysicsEntryPlate=api;
})(globalThis);
