(function(g){'use strict';
function build(T,parent,{d=6.8}={}){
 const Z=d/2,y=2.69,z=Z-1;
 const group=new T.Group();group.name='Recessed cobalt-blue porcelain wayfinding plate';parent.add(group);
 const metal=new T.MeshStandardMaterial({color:0x415b62,metalness:.45,roughness:.52});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 for(const x of [-.27,.27])box(.034,.043,.96,x,2.68,Z-.58,metal,'two steel carriers socketed into ceramic lintel');
 const enamel=new T.MeshPhysicalMaterial({color:0xf0f3eb,clearcoat:.73,clearcoatRoughness:.26,roughness:.38});
 const plate=box(.81,.226,.035,0,y,z,enamel,'cream porcelain edge and fired backing');
 plate.castShadow=true;plate.receiveShadow=true;
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=432;c.height=120;const x=c.getContext('2d');
  if(x){x.fillStyle='#f2f3e9';x.fillRect(0,0,432,120);x.strokeStyle='#214a77';x.lineWidth=3;x.strokeRect(10,10,412,100);
   x.fillStyle='#214a77';x.textAlign='center';x.font='bold 59px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';x.fillText('化学馆',216,83);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.795,.213),new T.MeshBasicMaterial({map:tx}));face.name='blue lettering fired on porcelain plane';face.position.set(0,y,z+.018);group.add(face);}
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceChemistryEntrySign=api;
})(globalThis);
