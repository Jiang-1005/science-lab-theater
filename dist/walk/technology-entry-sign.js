(function(g){'use strict';
function build(T,parent,{d=6.8}={}){
 const Z=d/2,y=2.69,z=Z-1.20;
 const group=new T.Group();group.name='Recessed timber and black enamel workshop nameplate';parent.add(group);
 const bronze=new T.MeshStandardMaterial({color:0x6d5338,metalness:.54,roughness:.58});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 for(const x of [-.27,.27])box(.035,.044,1.15,x,2.69,Z-.66,bronze,'bronze carrier socketed in workshop timber header');
 const sand=new T.MeshStandardMaterial({color:0x8e6242,roughness:.78});
 box(.86,.231,.052,0,y,z,sand,'end-grain oak sign carrier with real thickness');
 for(const s of [-1,1])box(.012,.185,.016,s*.416,y,z+.023,bronze,'bronze return clasp keyed to oak');
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=480;c.height=128;const x=c.getContext('2d');
  if(x){x.fillStyle='#213132';x.fillRect(0,0,480,128);
   let seed=129;for(let i=0;i<2300;i++){seed=(1664525*seed+1013904223)>>>0;const px=seed%480;seed=(1664525*seed+1013904223)>>>0;const py=seed%128;x.fillStyle=i%2?'rgba(12,16,14,.15)':'rgba(190,162,111,.12)';x.fillRect(px,py,1+i%3,1);}
   x.strokeStyle='#a68a53';x.lineWidth=2;x.strokeRect(12,10,456,108);
   x.textAlign='center';x.font='bold 58px sans-serif';x.fillStyle='#f0e5c9';x.fillText('通用技术馆',240,85);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.817,.218),new T.MeshBasicMaterial({map:tx}));face.name='cream lettering on dark enamel plane';face.position.set(0,y,z+.027);group.add(face);}
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTechnologyEntrySign=api;
})(globalThis);
