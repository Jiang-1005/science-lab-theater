(function(g){'use strict';
function build(T,parent,{d=8}={}){
 const Z=d/2,y=2.69,z=Z-1.45;
 const group=new T.Group();group.name='Central science limestone fascia and dark bronze inlay';parent.add(group);
 const bronze=new T.MeshStandardMaterial({color:0x51483b,metalness:.54,roughness:.58});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 for(const x of [-.27,.27]){box(.035,.044,1.47,x,2.89,Z-.82,bronze,'dark bronze rails embedded into solid science doorway core');box(.035,.21,.04,x,2.785,z-.027,bronze,'short hanger behind limestone slab');}
 group.position.x=-.21;
 const slate=new T.MeshStandardMaterial({color:0x5c625e,roughness:.79});
 box(.88,.237,.026,0,y,z-.027,slate,'slate mounting back in contact with limestone');
 const sand=new T.MeshStandardMaterial({color:0xcac4ae,roughness:.88});
 box(.86,.231,.052,0,y,z,sand,'limestone slab with slate backing');
 for(const s of [-1,1])box(.012,.185,.016,s*.416,y,z+.023,bronze,'dark bronze edge fixing on limestone');
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=480;c.height=128;const x=c.getContext('2d');
  if(x){x.fillStyle='#d0c8b5';x.fillRect(0,0,480,128);
   let seed=129;for(let i=0;i<2300;i++){seed=(1664525*seed+1013904223)>>>0;const px=seed%480;seed=(1664525*seed+1013904223)>>>0;const py=seed%128;x.fillStyle=i%2?'rgba(72,48,33,.18)':'rgba(250,221,164,.20)';x.fillRect(px,py,1+i%3,1);}
   x.strokeStyle='#8c7c63';x.lineWidth=2;x.strokeRect(10,10,460,108);for(let j=0;j<9;j++){x.fillStyle='#8c7c63';x.fillRect(210+7*j,104,2,j%4===0?7:4); }
   x.textAlign='center';x.font='bold 59px sans-serif';x.fillStyle='#e4dac6';x.fillText('科学总馆',241,87);x.fillStyle='#4a3c28';x.fillText('科学总馆',240,85);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.817,.218),new T.MeshBasicMaterial({map:tx}));face.name='deep bronze science lettering on limestone';face.position.set(0,y,z+.027);group.add(face);}
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHallEntrySign=api;
})(globalThis);
