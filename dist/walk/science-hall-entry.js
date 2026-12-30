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
   // The exact same four authored solid glyphs as the street sign are seated below; this stone texture is the decorative backing only.
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
   const face=new T.Mesh(new T.PlaneGeometry(.817,.218),new T.MeshBasicMaterial({map:tx}));face.name='deep bronze science lettering on limestone';face.position.set(0,y,z+.027);group.add(face);}
 }
 // The recessed sign is readable at the door. Seat a cast nameplate on the
 // outer stone band for the approach, with raised strokes on a 24-unit grid.
 const relief=(shape,depth,bevel,color,offset,name)=>{
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.57,metalness:.14}));
  m.position.set(-group.position.x,3.25,Z+offset);m.name=name;group.add(m);return m;
 };
 const blank=[[-1.46,-.29],[-1.41,-.34],[1.41,-.34],[1.46,-.29],[1.46,.29],[1.41,.34],[-1.41,.34],[-1.46,.29]];
 relief(new T.Shape(blank.map(([a,b])=>new T.Vector2(a,b))),.046,.008,0x22443f,.1275,'patinated bronze on the stone sign band');
 const letters=[];
 function cut(i,outline,...holes){
  const path=a=>a.map(([x,y])=>new T.Vector2((i-1.5)*.65+(x-12)*.021,(12-y)*.021));
  const s=new T.Shape(path(outline));s.holes=holes.map(a=>new T.Path(path(a)));letters.push(s);
 }
 // 科
 cut(0,[[1,4],[9,1],[10,3],[7,4],[7,8],[10,8],[10,10],[7,10],[7,11],[11,14],[9,16],[7,14],[7,23],[4.6,23],[4.6,15],[2,19],[0,17],[4,10],[1,10],[1,8],[4.6,8],[4.6,5],[2,6]]);
 cut(0,[[18,1],[20.5,1],[20.5,12.5],[23,12],[23.5,14.5],[20.5,15],[20.5,23],[18,23],[18,15.5],[11,17],[10.5,14.6],[18,13]]);
 for(const y0 of [2,8])cut(0,[[11,y0+1],[12.5,y0-1],[17,y0+2],[15.5,y0+4]]);
 // 学
 cut(1,[[1,6],[15.5,6],[19,1],[21.5,2],[18.5,6],[23,6],[23,12],[20.5,12],[20.5,8.3],[3.5,8.3],[3.5,12],[1,12]]);
 for(const a of [3,9])cut(1,[[a,2],[a+2.5,1],[a+4.5,4.5],[a+2,5.5]]);
 cut(1,[[5,10],[19,10],[19,12],[13.3,15.5],[13.3,16],[23,16],[23,18.3],[13.3,18.3],[13.3,21.6],[12,23],[7.6,23],[7,20.7],[10.8,20.7],[10.8,18.3],[1,18.3],[1,16],[10.8,16],[10.8,14.5],[14.5,12.2],[5,12.2]]);
 // 总
 cut(2,[[4,5],[7,5],[5,2],[7.5,1],[10,5],[14,5],[16.5,1],[19,2],[17,5],[20,5],[20,13],[4,13]],[[6.5,7.3],[6.5,10.7],[17.5,10.7],[17.5,7.3]]);
 cut(2,[[3,15],[5.5,16],[3,22],[.5,21]]);cut(2,[[6.5,15],[9,15],[9,20.5],[15,20.5],[15.5,18],[18,19],[17.3,22],[16,23],[8,23],[6.5,21.5]]);
 cut(2,[[10,15],[12,13.5],[15,17],[13,18.5]]);cut(2,[[18,16],[20,14.5],[24,20],[21.7,21.5]]);
 // 馆
 cut(3,[[0,9],[3.5,1],[6,1.5],[5,4],[9,4],[9,6],[7.5,10],[5.5,9],[6.5,6.3],[4,6.3],[2,10]]);
 cut(3,[[3,9],[5.4,9],[5.4,18],[8.5,15.5],[9.5,18],[4,22.5],[2.5,20.5],[3,19]]);
 cut(3,[[10,4],[15,4],[14,1.5],[16.5,.7],[18,4],[23,4],[23,7.8],[20.8,7.8],[20.8,6.2],[12.2,6.2],[12.2,7.8],[10,7.8]]);
 cut(3,[[11,8],[20,8],[20,14],[13.3,14],[13.3,15.7],[22,15.7],[22,23],[19.6,23],[19.6,22],[13.3,22],[13.3,23],[11,23]],[[13.3,10],[13.3,12],[17.7,12],[17.7,10]],[[13.3,17.8],[13.3,19.9],[19.6,19.9],[19.6,17.8]]);
 const streetGlyphs=relief(letters,.014,0,0xffefc7,.1815,'raised ivory science hall lettering');
 // Use identical authored outlines on the original small stone carrier, not
 // a system font (which can be absent in an offline teaching environment).
 // One additional solid metal-carved draw shares the existing glyph geometry.
 // The base sits into the old .052-thick stone slab; its raised front clears
 // the old decorative backing texture without moving the plate or frame.
 const recessedGlyphs=new T.Mesh(streetGlyphs.geometry,new T.MeshStandardMaterial({color:0x4a3c28,metalness:.17,roughness:.64}));
 recessedGlyphs.scale.setScalar(.285);recessedGlyphs.position.set(0,y,z+.0255);
 recessedGlyphs.name='raised dark bronze recessed science hall lettering';group.add(recessedGlyphs);
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHallEntrySign=api;
})(globalThis);
