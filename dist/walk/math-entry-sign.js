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
   f.fillStyle='#193451';f.textAlign='center';f.font='bold 65px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';f.fillText(word,74,88);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.249,.215),new T.MeshBasicMaterial({map:tx}));face.name='cobalt ink on tile '+(i+1);face.position.set(x,y,z+.023);group.add(face);
 }
 // Keep the three original small inner tablets for close wayfinding.
 // The solid outer wall below the geometric arcade carries an independent
 // three-piece terracotta inscription with the same calm cobalt lettering.
 const streetY=3.02,clayHeight=.50,clayWidth=.502,ease=.008,clip=.025;
 const mineral=new T.MeshStandardMaterial({color:0xa79883,roughness:.91});
 const outline=new T.Shape([
  [-clayWidth/2+clip,-clayHeight/2],[clayWidth/2-clip,-clayHeight/2],
  [clayWidth/2,-clayHeight/2+clip],[clayWidth/2,clayHeight/2-clip],
  [clayWidth/2-clip,clayHeight/2],[-clayWidth/2+clip,clayHeight/2],
  [-clayWidth/2,clayHeight/2-clip],[-clayWidth/2,-clayHeight/2+clip]
 ].map(([a,b])=>new T.Vector2(a,b)));
 for(const [i,word]of [...'数学馆'].entries()){
  const x=(i-1)*.57;
  // The mortar bed seats on the original masonry; the ceramic back bevel
  // meets its outer plane. The actual arcade and doorway remain untouched.
  box(.47,.47,.008,x,streetY,Z+.004,mineral,'math exterior | seated mineral bed '+(i+1));
  const geometry=new T.ExtrudeGeometry(outline,{depth:.033,steps:1,bevelEnabled:true,bevelSize:ease,bevelThickness:ease,bevelSegments:2});
  const slab=new T.Mesh(geometry,tile);slab.position.set(x,streetY,Z+.016);slab.name='math exterior | eased real terracotta tablet '+(i+1);slab.castShadow=true;slab.receiveShadow=true;group.add(slab);
  if(typeof document==='undefined')continue;
  const c=document.createElement('canvas');c.width=384;c.height=384;const ctx=c.getContext('2d');if(!ctx)continue;
  ctx.fillStyle='#c88d69';ctx.fillRect(0,0,384,384);
  ctx.strokeStyle='#865b46';ctx.lineWidth=2;ctx.strokeRect(8,8,368,368);
  ctx.fillStyle='#193451';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.font='700 258px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const metric=ctx.measureText(word),y=(384+metric.actualBoundingBoxAscent-metric.actualBoundingBoxDescent)/2;
  ctx.fillText(word,192,Number.isFinite(y)?y:284);
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(.442,.440),new T.MeshBasicMaterial({map:tx}));face.name='Math | street-facing cobalt character '+(i+1);face.position.set(x,streetY,Z+.058);group.add(face);
 }
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMathEntrySign=api;
})(globalThis);
