(function(g){'use strict';
function build(T,parent,{d=6.2}={}){
 const Z=d/2,y=2.69,z=Z-1.19;
 const group=new T.Group();group.name='Three terracotta and cobalt wayfinding tablets';parent.add(group);
 const iron=new T.MeshStandardMaterial({color:0x50463d,metalness:.43,roughness:.58});
 const tile=new T.MeshStandardMaterial({color:0xbe805e,roughness:.85});
 function box(w,h,l,x,y,z,m,name){const o=new T.Mesh(new T.BoxGeometry(w,h,l),m);o.position.set(x,y,z);o.name=name;group.add(o);return o;}
 for(const x of [-.27,.27])box(.038,.044,1.13,x,2.87,Z-.66,iron,'blackened rail seated in stone transom');
 for(const x of [-.27,.27])box(.038,.21,.04,x,2.765,z-.027,iron,'short hangers behind tablets');
 box(.84,.046,.052,0,2.655,z-.036,iron,'continuous square-section tablet carrier');
 for(const [i,word] of [...'数学馆'].entries()){
   const x=(i-1)*.276;
   box(.263,.228,.044,x,y,z,tile,'solid terracotta tablet '+(i+1));
   if(typeof document==='undefined')continue;
   const c=document.createElement('canvas');c.width=148;c.height=128;const f=c.getContext('2d');if(!f)continue;
   f.fillStyle='#c88d69';f.fillRect(0,0,148,128);f.strokeStyle='#714532';f.lineWidth=2;f.strokeRect(8,8,132,112);
   f.strokeStyle='#e3ac87';f.lineWidth=1;f.strokeRect(13,13,122,102);
   f.fillStyle='#193451';f.textAlign='center';f.font='bold 65px sans-serif';f.fillText(word,74,88);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.249,.215),new T.MeshBasicMaterial({map:tx}));face.name='cobalt ink on tile '+(i+1);face.position.set(x,y,z+.023);group.add(face);
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMathEntrySign=api;
})(globalThis);
