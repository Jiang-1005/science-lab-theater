(function(g){'use strict';
function build(T,parent,{d=6.2}={}){
 const Z=d/2,y=2.69,z=Z-1.20;
 const group=new T.Group();group.name='Recessed sandstone and bronze geography nameplate';parent.add(group);
 const bronze=new T.MeshStandardMaterial({color:0x6d5338,metalness:.54,roughness:.58});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 for(const x of [-.27,.27])box(.035,.044,1.15,x,2.69,Z-.66,bronze,'bronze carrier socketed in stone lintel');
 const sand=new T.MeshStandardMaterial({color:0xbda789,roughness:.88});
 box(.86,.231,.052,0,y,z,sand,'sandstone slab with visible thickness');
 for(const s of [-1,1])box(.012,.185,.016,s*.416,y,z+.023,bronze,'bronze return clasp hugging stone');
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=480;c.height=128;const x=c.getContext('2d');
  if(x){x.fillStyle='#c7ab83';x.fillRect(0,0,480,128);
   let seed=129;for(let i=0;i<2300;i++){seed=(1664525*seed+1013904223)>>>0;const px=seed%480;seed=(1664525*seed+1013904223)>>>0;const py=seed%128;x.fillStyle=i%2?'rgba(72,48,33,.18)':'rgba(250,221,164,.20)';x.fillRect(px,py,1+i%3,1);}
   x.strokeStyle='#805e42';x.lineWidth=2;x.beginPath();x.moveTo(14,103);x.bezierCurveTo(122,121,286,95,466,111);x.stroke();
   x.textAlign='center';x.font='bold 59px sans-serif';x.fillStyle='#e7cda4';x.fillText('地理馆',241,87);x.fillStyle='#3c2d20';x.fillText('地理馆',240,85);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.817,.218),new T.MeshBasicMaterial({map:tx}));face.name='textured recessed lettering on sandstone plane';face.position.set(0,y,z+.027);group.add(face);}
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceGeographyEntrySign=api;
})(globalThis);
