(function(g){'use strict';
function build(T,parent,{d=6.1}={}){
 const Z=d/2,y=2.69,z=Z-1.20;
 const group=new T.Group();group.name='Recessed precision porcelain maker plate';parent.add(group);
 const bronze=new T.MeshStandardMaterial({color:0x7e9090,metalness:.54,roughness:.58});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 for(const x of [-.27,.27]){
  box(.035,.044,1.22,x,2.89,Z-.695,bronze,'upper satin nickel carrier socketed in full door backing');
  box(.035,.21,.04,x,2.785,z-.027,bronze,'short rear hanger connecting the porcelain backing');
 }
 const sand=new T.MeshPhysicalMaterial({color:0xe5ede8,roughness:.32,clearcoat:.53,clearcoatRoughness:.28});
 box(.86,.231,.052,0,y,z,sand,'porcelain-backed precision instrument nameplate');
 for(const s of [-1,1])box(.012,.185,.016,s*.416,y,z+.023,bronze,'satin nickel bezel return');
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=480;c.height=128;const x=c.getContext('2d');
  if(x){x.fillStyle='#e4ede9';x.fillRect(0,0,480,128);
   let seed=129;for(let i=0;i<2300;i++){seed=(1664525*seed+1013904223)>>>0;const px=seed%480;seed=(1664525*seed+1013904223)>>>0;const py=seed%128;x.fillStyle=i%2?'rgba(12,16,14,.15)':'rgba(190,162,111,.12)';x.fillRect(px,py,1+i%3,1);}
   x.strokeStyle='#799698';x.lineWidth=2;x.strokeRect(12,10,456,108);x.fillStyle='#5b8284';x.fillRect(25,108,31,2);x.fillRect(59,108,5,2);
   x.textAlign='center';x.font='700 58px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';x.fillStyle='#233e52';x.fillText('信息科技馆',240,85);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.817,.218),new T.MeshBasicMaterial({map:tx}));face.name='glazed slate-blue writing on porcelain';face.position.set(0,y,z+.027);group.add(face);}
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInformationEntrySign=api;
})(globalThis);
