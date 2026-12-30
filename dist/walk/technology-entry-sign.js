(function(g){'use strict';
function build(T,parent,{d=6.8}={}){
 const Z=d/2,y=2.69,z=Z-1.20;
 const group=new T.Group();group.name='Recessed timber and black enamel workshop nameplate';parent.add(group);
 const bronze=new T.MeshStandardMaterial({color:0x6d5338,metalness:.54,roughness:.58});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 // Keep the 165 mm header socket. Bend the 35 x 44 mm bronze arm over
 // the enamel, then bear on the back of the 52 mm board.
 const back=Z-z+.026,inner=back-.039,top=y+.214,shoulder=top-.039;
 const arm=new T.Shape();
 arm.moveTo(.085,top);arm.lineTo(inner,top);
 arm.quadraticCurveTo(back,top,back,shoulder);
 arm.lineTo(back,y-.075);arm.lineTo(back+.044,y-.075);
 arm.lineTo(back+.044,shoulder);
 arm.quadraticCurveTo(back+.044,top+.044,inner,top+.044);
 arm.lineTo(.085,top+.044);arm.closePath();
 for(const x of [-.27,.27]){
  const geo=new T.ExtrudeGeometry(arm,{depth:.035,curveSegments:5,bevelEnabled:false});
  geo.rotateY(Math.PI/2);
  const hanger=new T.Mesh(geo,bronze);
  hanger.position.set(x-.0175,0,Z);
  hanger.name='bronze carrier socketed in workshop timber header';
  group.add(hanger);
 }
 const sand=new T.MeshStandardMaterial({color:0x8e6242,roughness:.78});
 box(.86,.231,.052,0,y,z,sand,'end-grain oak sign carrier with real thickness');
 for(const s of [-1,1])box(.012,.185,.016,s*.416,y,z+.023,bronze,'bronze return clasp keyed to oak');
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=480;c.height=128;const x=c.getContext('2d');
  if(x){x.fillStyle='#213132';x.fillRect(0,0,480,128);
   let seed=129;for(let i=0;i<2300;i++){seed=(1664525*seed+1013904223)>>>0;const px=seed%480;seed=(1664525*seed+1013904223)>>>0;const py=seed%128;x.fillStyle=i%2?'rgba(12,16,14,.15)':'rgba(190,162,111,.12)';x.fillRect(px,py,1+i%3,1);}
   x.strokeStyle='#a68a53';x.lineWidth=2;x.strokeRect(12,10,456,108);
   x.textAlign='center';x.font='700 58px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';x.fillStyle='#f0e5c9';x.fillText('通用技术馆',240,85);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.817,.218),new T.MeshBasicMaterial({map:tx}));face.name='cream lettering on dark enamel plane';face.position.set(0,y,z+.027);group.add(face);}
 }
 // The small recessed sign remains the close entrance guide. Give the
 // existing solid header its own quiet street-facing name, below the
 // original high end-light rail and entirely above the clear opening.
 const headerY=2.945;
 function roundRect(w,h,r){
  const a=w/2,b=h/2,s=new T.Shape();
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
  s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
  s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
  s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);s.closePath();return s;
 }
 function headerPart(shape,depth,z,material,name,bevel=0){
  const g=new T.ExtrudeGeometry(shape,{depth,curveSegments:5,steps:1,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
  const m=new T.Mesh(g,material);m.position.set(0,headerY,z);m.name=name;m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
 }
 // The 6 mm back bevel ends exactly at the existing solid timber header.
 // Real shallow face components share their mating planes.
 const bodyFront=Z+.064,trimFace=bodyFront+.010;
 headerPart(roundRect(2.084,.602,.046),.052,Z+.006,sand,'street nameplate | solid eased oak carrier',.006);
 const edge=new T.MeshStandardMaterial({color:0xa38453,metalness:.41,roughness:.53});
 headerPart(roundRect(1.994,.532,.034),.010,bodyFront,edge,'street nameplate | seated bronze fascia');
 const enamel=new T.MeshStandardMaterial({color:0x243434,metalness:.09,roughness:.68});
 headerPart(roundRect(1.936,.474,.023),.006,trimFace,enamel,'street nameplate | actual dark enamel inset');
 // Flush small bronze pin heads retain the raised face on its oak backing.
 for(const px of [-1.023,1.023])for(const py of [-.183,.183]){
  const pin=new T.Mesh(new T.CylinderGeometry(.015,.015,.008,14),edge);
  pin.position.set(px,headerY+py,bodyFront+.003);pin.rotation.x=Math.PI/2;pin.name='street nameplate | seated bronze pin';group.add(pin);
 }
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=1152;c.height=270;const ctx=c.getContext('2d');
  if(ctx){
   ctx.fillStyle='#263737';ctx.fillRect(0,0,c.width,c.height);
   ctx.fillStyle='#f0e5c9';ctx.textAlign='center';ctx.textBaseline='alphabetic';
   ctx.font='700 166px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
   const ink=ctx.measureText('技'),center=(c.height+ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)/2;
   [...'通用技术馆'].forEach((ch,i)=>ctx.fillText(ch,c.width/2+(i-2)*200,Number.isFinite(center)?center:182));
   const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
   const face=new T.Mesh(new T.PlaneGeometry(1.88,.438),new T.MeshBasicMaterial({map:texture}));
   face.name='Technology | street-facing cream enamel inscription';face.position.set(0,headerY,trimFace+.007);group.add(face);
  }
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTechnologyEntrySign=api;
})(globalThis);
