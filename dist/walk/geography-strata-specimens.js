(function(g){
'use strict';
function build(T,parent,{w=9,d=6.2}={}){
 const root=new T.Group();root.name='Geography left aperture | sectional rock specimens';
 const openingLeft=Math.max(-4.12,-w/2+.31),openingRight=-1.64;
 root.position.set((openingLeft+openingRight)/2,0,d/2-1.68);parent.add(root);
 const material=(color,roughness=.89)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const dark=material('#51483e',.78), umber=material('#86604b'), sand=material('#b09470');
 const bins=new Map(),v=new T.Vector3();
 function put(label,g,m,x=0,y=0,z=0){
  let k=bins.get(m);if(!k){k={p:[],n:[],uv:[],f:[]};bins.set(m,k);}
  const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,offset=k.p.length/3;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);k.p.push(v.x+x,v.y+y,v.z+z);k.n.push(n.getX(i),n.getY(i),n.getZ(i));k.uv.push(u?u.getX(i):0,u?u.getY(i):0);}
  if(g.index){for(let i=0;i<g.index.count;i++)k.f.push(offset+g.index.getX(i));}else for(let i=0;i<p.count;i++)k.f.push(offset+i);
  g.dispose();return label;
 }
 const box=(label,m,x,y,z,a,b,c)=>put(label,new T.BoxGeometry(a,b,c),m,x,y,z);
 const top=.895;
 for(const x of [-.80,.80])for(const z of [-.192,.192]){
   box('recessed steel foot',dark,x,.025,z,.130,.050,.124);
   box('structural upright',dark,x,.431,z,.056,.774,.063);
 }
 for(const z of [-.192,.192]){
   box('lower stretcher',dark,0,.251,z,1.66,.047,.053);
   box('slab bearing',dark,0,.817,z,1.70,.059,.057);
 }
 box('structural specimen slab',dark,0,.866,0,1.84,.058,.58);
 const stoneTop=(x,high,k)=>high+.036*Math.cos(x*8+1.5*k)+.015*Math.sin(x*24-2*k);
 // These are uncalibrated blocks with physical interlocked layers on the cut face,
 // not a labelled formation, data contour or simulated geological chronology.
 function block(center,width,depth,high,k){
   const knots=Array.from({length:9},(_,i)=>-width/2+i*width/8), fractions=[0,.23,.49,.65,1];
   const seam=(i,x)=>i===0?0:i===4?stoneTop(x,high,k):
       high*fractions[i]+x*(k===1?-.25:k===2?.14:.20)+.020*Math.sin(x*17+1.58*k+i*.86);
   for(let i=0;i<4;i++){
     const shape=new T.Shape();
     knots.forEach((x,j)=>j?shape.lineTo(x,seam(i,x)):shape.moveTo(x,seam(i,x)));
     for(const x of [...knots].reverse())shape.lineTo(x,seam(i+1,x));
     shape.closePath();
     put('full-depth, interlocking stone bed',new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1}),[sand,umber,dark,umber][i],center,top,-depth/2);
   }
 }
 block(-.581,.397,.31,.426,0);block(-.005,.561,.376,.700,1);block(.606,.377,.298,.510,2);
 for(const [m,b] of bins){
   const h=new T.BufferGeometry();
   h.setAttribute('position',new T.Float32BufferAttribute(b.p,3));h.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));h.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));h.setIndex(b.f);h.computeBoundingSphere();
   const mesh=new T.Mesh(h,m);mesh.name='opaque three-dimensional specimen frame and beds';mesh.receiveShadow=true;root.add(mesh);
 }
 return {root,apertureCenter:root.position.x};
}
g.ScienceGeographyStrataSpecimens=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
