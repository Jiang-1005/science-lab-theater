(function(g){'use strict';
function build(T,group,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Botanical conservatory • independent structure';group.add(root);
 const S=T.MeshStandardMaterial;
 const m={
 iron:new S({color:0x35554c,roughness:.65,metalness:.38}),
 frame:new S({color:0x506d5c,roughness:.6,metalness:.26}),
 dark:new S({color:0x253c35,roughness:.7,metalness:.32}),
 copper:new S({color:0xaa8650,roughness:.52,metalness:.56}),
 base:new S({color:0xcab897,roughness:.86}),
 cap:new S({color:0xe5d8ba,roughness:.76}),
 floor:new S({color:0xc5bda3,roughness:.9}),
 glove:new S({color:0xe6dabc,roughness:.78}),
 glassEdge:new S({color:0x628d7c,roughness:.32,metalness:.12})
 };
 const glass=[0x9bc4b7,0xa4c9bd,0xb5cebd].map(c=>new S({color:c,transparent:true,opacity:.26,roughness:.24,metalness:.06,side:T.FrontSide,depthWrite:false}));
 const X=w/2,Z=d/2,E=3.10,R=2.29,foot=.33;
 const opaque=new Set(Object.values(m));
 const glassEdgeThickness=.008;
 const put=(parent,geometry,material,x=0,y=0,z=0)=>{const o=new T.Mesh(geometry,material);o.position.set(x,y,z);o.castShadow=opaque.has(material);o.receiveShadow=opaque.has(material);parent.add(o);return o;};
 const box=(p,a,b,c,x,y,z,k)=>put(p,new T.BoxGeometry(a,b,c),k,x,y,z);
 function bar(p,a,b,width,depth,k){
  const va=new T.Vector3(...a),vb=new T.Vector3(...b),mid=va.clone().lerp(vb,.5),delta=vb.clone().sub(va); 
  const o=box(p,width,delta.length(),depth,mid.x,mid.y,mid.z,k);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
 }
 const profile=x=>E+R*Math.sqrt(Math.max(0,1-(x/X)**2));
 const curve=(a,z)=>[X*Math.cos(a),E+R*Math.sin(a),z];
 function pane(a,b,c,d,shade,reverse=false){return panePolygon(reverse?[a,d,c,b]:[a,b,c,d],shade);}
 function panePolygon(pts,shade){
  const center=new T.Vector3(),geo=new T.BufferGeometry();
  pts.forEach(v=>center.add(new T.Vector3(...v)));center.multiplyScalar(1/pts.length);
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(v=>v.map((k,i)=>k-center.getComponent(i))),3));
  const indices=[];for(let i=1;i+1<pts.length;i++)indices.push(0,i,i+1);
  geo.setIndex(indices);geo.computeVertexNormals();
  const q=put(root,geo,glass[shade%glass.length],center.x,center.y,center.z);q.name='single outward glazing panel';
  // 8 mm glazing edges on the front and side walls. Leave the optical
  // surface as one transparent sheet; the inward cut ends have solid depth.
  const glazingInFrame=(Math.abs(center.z-Z)<.001)||(Math.abs(Math.abs(center.x)-X)<.035);
  if(glazingInFrame){
   const n=new T.Vector3().fromBufferAttribute(geo.getAttribute('normal'),0).multiplyScalar(-glassEdgeThickness);
   const edge=[];
   for(let i=0;i<pts.length;i++){
    const a=new T.Vector3(...pts[i]),b=new T.Vector3(...pts[(i+1)%pts.length]);
    const c=b.clone().add(n),d=a.clone().add(n);
    edge.push(...a.toArray(),...d.toArray(),...b.toArray(),...b.toArray(),...d.toArray(),...c.toArray());
   }
   const end=new T.BufferGeometry();end.setAttribute('position',new T.Float32BufferAttribute(edge,3));end.computeVertexNormals();
   const rim=put(root,end,m.glassEdge);rim.castShadow=false;rim.name='8mm cut glazing edge';
  }
  return q;
 }
 const wallBase=(a,b,z)=>{box(root,b-a,foot,.28,(a+b)/2,foot/2,z,m.base);box(root,b-a+.035,.09,.34,(a+b)/2,foot+.04,z,m.cap);};
 const eight=Array.from({length:9},(_,i)=>-Z+i*d/8);
 const arch=[0,...Array.from({length:15},(_,i)=>(i+1)*Math.PI/16),Math.PI];
 box(root,w-.12,.09,d-.11,0,-.045,0,m.floor);
 for(const s of [-1,1]){
  box(root,.32,foot,d+.16,s*X,foot/2,0,m.base);box(root,.39,.09,d+.2,s*X,foot+.04,0,m.cap);
  for(let j=0;j<eight.length;j++){
   const z=eight[j];
   box(root,.22,.16,.26,s*X,.41,z,m.dark);
   box(root,.11,E-.40,.11,s*X,(E+.40)/2,z,m.iron);
  }
  for(const y of [.64,1.64,2.73,E])box(root,.096,.094,d+.06,s*X,y,0,y===E?m.iron:m.frame);
  const y=[.66,1.64,2.73,E];
  for(let j=0;j<8;j++)for(let k=0;k<3;k++){
   const z0=eight[j]+.05,z1=eight[j+1]-.05,x=s*(X-.027),lo=y[k]+.047,hi=y[k+1]-.047;
   pane([x,lo,z1],[x,lo,z0],[x,hi,z0],[x,hi,z1],j+k,s===-1);
  }
 }
 for(let b=0;b<eight.length;b++){
  const z=eight[b];
  for(let i=0;i<16;i++){
   const a=curve(arch[i],z),q=curve(arch[i+1],z);
   bar(root,a,q,b%2===0?.12:.075,b%2===0?.13:.085,m.iron);
  }
 }
 for(let i=0;i<arch.length;i++){
  const a=arch[i],v=curve(a,0); 
  box(root,i===8?.14:.064,i===8?.17:.068,d+.05,v[0],v[1],0,i===8?m.dark:m.frame);
 }
 for(let j=0;j<8;j++)for(let i=0;i<16;i++){
  const a=arch[i]+.008,b=arch[i+1]-.008,z0=eight[j]+.047,z1=eight[j+1]-.047;
  pane(curve(a,z0),curve(b,z0),curve(b,z1),curve(a,z1),j+i);
 }
 // Front and rear structural bays. Keep the existing 2.2 m front passage clear.
 const bays=[-X,-3.62,-2.54,-1.15,0,1.15,2.54,3.62,X];
 // Use the actual segmented arch, rather than its analytic ellipse, to
 // close only the gable lights where a horizontal band meets the ridge.
 const gableLine=arch.map(a=>curve(a,0)).reverse();
 function roofAt(x){
  for(let i=1;i<gableLine.length;i++)if(x<=gableLine[i][0]+1e-8){
   const a=gableLine[i-1],b=gableLine[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  }
  return E;
 }
 function gableBand(left,right,lo,hi,z,clear=.055){
  const xs=[left,...gableLine.map(p=>p[0]).filter(x=>x>left+1e-8&&x<right-1e-8),right];
  let p=[[left,0,z],[right,0,z],...xs.reverse().map(x=>[x,roofAt(x)-clear,z])];
  function clip(poly,y,above){
   const out=[];for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a[1]>=y:a[1]<=y,ib=above?b[1]>=y:b[1]<=y;
    if(ia)out.push(a);if(ia!==ib)out.push([a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]),y,z]);
   }return out;
  }
  p=clip(p,lo,true);if(Number.isFinite(hi))p=clip(p,hi,false);
  p=p.filter((a,i)=>!i||Math.hypot(a[0]-p[i-1][0],a[1]-p[i-1][1])>1e-7);
  if(p.length>1&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<1e-7)p.pop();
  // A clipped band can have collinear corners along a rail; drop only
  // redundant vertices to avoid zero-area fan triangles.
  for(let i=p.length-1;i>=0&&p.length>3;i--){
   const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];
   if(Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))<1e-8)p.splice(i,1);
  }
  let area=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];area+=a[0]*b[1]-a[1]*b[0];}
  return area>1e-6?p:[];
 }
 for(const dir of [-1,1]){
  const z=dir*Z,front=dir===1;
  if(front){wallBase(-X,-1.15,z);wallBase(1.15,X,z);}else wallBase(-X,X,z);
  for(const x of bays){
   const centre=front&&Math.abs(x)<1.151;
   const low=centre?(x===0?2.74:0):foot;
   const hi=profile(x)-.06;
   if(hi>low)bar(root,[x,low,z],[x,hi,z],centre?.12:.097,.11,m.iron);
  }
  for(let j=0;j<bays.length-1;j++){
   const a=bays[j],b=bays[j+1],door=front&&a>=-1.15&&b<=1.15;
   const levels=door?[2.73,E,3.93,4.66]:[foot+.11,1.34,2.29,E,3.93,4.66];
   for(let k=0;k<levels.length;k++){
    const y=levels[k],left=a+.050,right=b-.050;
    const qa=Math.min(profile(left)-.075,levels[k+1]??Infinity);
    const qb=Math.min(profile(right)-.075,levels[k+1]??Infinity);
    const upper=levels[k+1]??Infinity,oldFull=Math.min(qa,qb)>=y+.12;
    if(y>=E&&(!oldFull||Math.min(roofAt(left),roofAt(right))-.055<upper)){
     const p=gableBand(left,right,y+.041,upper-.025,z);
     if(oldFull)box(root,b-a,.069,.105,(a+b)/2,y,z,m.frame);
     else if(p.length){
      // Seat the shortened lower rail into the original vertical and
      // arched members, rather than spanning outside the roof outline.
      const bearing=gableBand(a,b,y+.035,Infinity,z,0);
      if(bearing.length){
       const ends=bearing.map(q=>q[0]),l=Math.min(...ends),r=Math.max(...ends);
       if(r-l>.03)box(root,r-l,.069,.105,(l+r)/2,y,z,m.frame);
      }
     }
     if(p.length)panePolygon(dir<0?p.slice().reverse():p,j+k);
     continue;
    }
    if(!oldFull)continue;
    box(root,b-a,.069,.105,(a+b)/2,y,z,m.frame);
    pane([left,y+.041,z],[right,y+.041,z],[right,qb-.025,z],[left,qa-.025,z],j+k,dir<0);
   }
  }
 }
 // Door assembly, front canopy, masonry pads and threshold. No plate across the passage.
 for(const s of [-1,1]){
  box(root,.19,.17,.30,s*1.16,.085,Z+.05,m.cap);
  box(root,.11,2.75,.18,s*1.14,1.37,Z+.06,m.iron);
  const leaf=new T.Group();leaf.name='open framed door leaf';leaf.position.set(s*1.084,.05,Z-.02);leaf.rotation.y=-s*1.32;root.add(leaf);
  const span=-s*.98;
  for(const y of [0,.94,2.29])box(leaf,.99,.061,.084,span/2,y+.06,0,m.iron);
  for(const x of [0,span])box(leaf,.060,2.30,.086,x,1.18,0,m.iron);
  box(leaf,.87,.65,.026,span/2,.42,0,m.frame);
  // Modest glass leaf insert; the frame faces remain real solid objects.
  put(leaf,new T.PlaneGeometry(.88,1.27),glass[1],span/2,1.66,.018).rotation.y=s===1?0:Math.PI;
  box(leaf,.034,.22,.075,span+s*.16,1.11,.047,m.copper);
  const py=Z+1.12;
  box(root,.34,.18,.35,s*1.57,.09,py,m.base);
  bar(root,[s*1.57,.18,py],[s*1.57,2.72,py],.11,.12,m.iron);
  // A short bearing plate seats the front post into the outer canopy rail.
  // Keep it behind the fascias and above the existing entrance clearance.
  box(root,.155,.075,.306,s*1.57,2.7175,Z+1.218,m.iron);
  box(root,.118,.035,.112,s*1.57,2.672,Z+1.114,m.iron);
  bar(root,[s*1.57,2.38,py],[s*1.57,2.72,Z+.64],.064,.072,m.frame);
 }
 // Continuous stone sill. Match the adjacent first paver's nominal 27 mm
 // surface and stop at its actual near edge; overlap only the buried inner bed.
 const sillHalf=1.2,sillIn=Z-.110,sillOut=Z+.0695,sillRaise=.027,sillBase=-.035;
 const sill=new T.BufferGeometry();
 sill.setAttribute('position',new T.Float32BufferAttribute([
  -sillHalf,0,sillIn,sillHalf,0,sillIn,sillHalf,sillRaise,sillOut,-sillHalf,sillRaise,sillOut,
  -sillHalf,sillBase,sillIn,sillHalf,sillBase,sillIn,sillHalf,sillBase,sillOut,-sillHalf,sillBase,sillOut
 ],3));
 sill.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]);
 const sharpSill=sill.toNonIndexed();sill.dispose();sharpSill.computeVertexNormals();
 put(root,sharpSill,m.cap).name='continuous natural stone entrance sill';
 box(root,2.31,.18,.21,0,2.64,Z+.09,m.iron);
 box(root,3.78,.13,.12,0,2.76,Z+1.32,m.dark);
 box(root,3.78,.09,.11,0,3.00,Z+.14,m.dark);
 for(let j=0;j<6;j++){
  const a=-1.86+j*.62,b=a+.62;
  bar(root,[a,3.00,Z+.14],[a,2.76,Z+1.32],.048,.064,m.frame);
  const canopy=pane([a+.035,3.00,Z+.16],[a+.035,2.77,Z+1.28],[b-.032,2.77,Z+1.28],[b-.032,3.00,Z+.16],j);
  // Only these six entrance canopy lights get a true closed 8 mm
  // section. Their existing outer face, bearings in the two rails,
  // open lateral seams and locally sorted FrontSide finish stay put.
  // A visitor beneath sees the inward face, never two blended broad faces.
  const outer=canopy.geometry,positions=outer.getAttribute('position'),normal=new T.Vector3().fromBufferAttribute(outer.getAttribute('normal'),0),points=[],faces=[0,1,2,0,2,3,4,6,5,4,7,6];
  for(let layer=0;layer<2;layer++)for(let i=0;i<4;i++){
   const p=new T.Vector3().fromBufferAttribute(positions,i);
   if(layer)p.addScaledVector(normal,-glassEdgeThickness);
   points.push(...p.toArray());
  }
  for(let i=0;i<4;i++){const k=(i+1)%4;faces.push(i,i+4,k,k,i+4,k+4);}
  const solid=new T.BufferGeometry();
  solid.setAttribute('position',new T.Float32BufferAttribute(points,3));solid.setIndex(faces);
  const closed=solid.toNonIndexed();solid.dispose();closed.computeVertexNormals();
  canopy.geometry=closed;outer.dispose();
 }
 bar(root,[1.86,3.00,Z+.14],[1.86,2.76,Z+1.32],.048,.064,m.frame);
 // Name the building on the actual fascia so the canopy never hides its own sign at eye level.
 for(const x of [-.36,.36])box(root,.082,.22,.11,x,2.77,Z+1.375,m.iron);
 box(root,1.04,.295,.073,0,2.77,Z+1.413,m.dark);
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=420;c.height=112;const f=c.getContext('2d');if(f){
   f.fillStyle='#324d40';f.fillRect(0,0,420,112);f.strokeStyle='#b99b62';f.lineWidth=3;f.strokeRect(8,8,404,96);f.fillStyle='#eee4cb';f.textAlign='center';f.font='700 53px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';f.fillText('生物馆',210,73);
   const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;put(root,new T.PlaneGeometry(1.00,.27),new T.MeshBasicMaterial({map:tx}),0,2.77,Z+1.453);
  }
 }
 root.updateMatrixWorld(true);
 const batches=new Map(),inv=new T.Matrix4().copy(root.matrixWorld).invert();
 root.traverse(o=>{
  if(!o.isMesh)return;
  let key=o.material;
  if(!opaque.has(o.material)){
   if(o.name!=='single outward glazing panel')return;
   const n=o.geometry.getAttribute('normal'),pose=o.position;
   // Separate front/rear and left/right roof/side cells; order independent
   // glazed batches by their spatial centers without double-sided overdraw.
   const nx=n.getX(0),ny=n.getY(0),nz=n.getZ(0);
   const surface=Math.abs(nz)>.75?(nz>0?'facade':'rear'):ny>.10?(nx>=0?'roof-east':'roof-west'):(nx>=0?'east':'west');
   key=[o.material.id,surface,Math.floor((pose.x+X)/2.6),Math.floor((pose.z+Z)/2.5)].join('/');
  }
  const b=batches.get(key)||[];b.push(o);batches.set(key,b);
 });
 for(const objects of batches.values()){
  const material=objects[0].material,isTransparent=material.transparent;
  const vertices=[],normals=[],indices=[];const s=new T.Vector3();let offset=0;
  for(const o of objects){
   const geo=o.geometry,mx=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),n=new T.Matrix3().getNormalMatrix(mx),p=geo.getAttribute('position'),q=geo.getAttribute('normal');
   for(let i=0;i<p.count;i++){s.fromBufferAttribute(p,i).applyMatrix4(mx);vertices.push(s.x,s.y,s.z);s.fromBufferAttribute(q,i).applyMatrix3(n).normalize();normals.push(s.x,s.y,s.z);}
   if(geo.index)for(let i=0;i<geo.index.count;i++)indices.push(offset+geo.index.getX(i));else for(let i=0;i<p.count;i++)indices.push(offset+i);
   offset+=p.count;o.removeFromParent();geo.dispose();
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(indices);
  if(isTransparent){
   geo.computeBoundingBox();const center=geo.boundingBox.getCenter(new T.Vector3());
   geo.translate(-center.x,-center.y,-center.z);geo.computeBoundingSphere();
   put(root,geo,material,center.x,center.y,center.z).name='locally depth-sorted outward glazing';
  }else{geo.computeBoundingSphere();const part=put(root,geo,material);if(material===m.glassEdge){part.name='8mm cut glazing edges in front/side grooves';part.castShadow=false;}}
 }
 return {root,eave:E,ridge:E+R,door:{x:0,z:Z,width:2.20,height:2.55},footprint:{width:w,depth:d}};
}
g.ScienceBotanicalStructure={build};
})(typeof window!=='undefined'?window:globalThis);
