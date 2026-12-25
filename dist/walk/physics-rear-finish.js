(function(g){
'use strict';
function build(T,parent,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Light Lab rear wall | ceramic acoustic relief';parent.add(root);
 const face=-d/2+.27, half=Math.min(3.23,w/2-.78);
 const S=(color,roughness=.81)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const backing=S('#8b8174'), rails=S('#777d76',.72), field=[S('#d8d0bc'),S('#d1c8b5')];
 const bins=new Map(),m=new T.Matrix4();
 function solid(which,x,y,z,a,b,c){
  let batch=bins.get(which);if(!batch){batch={p:[],n:[],uv:[],f:[]};bins.set(which,batch);}
  const geo=new T.BoxGeometry(a,b,c),p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv,k=batch.p.length/3;
  m.makeTranslation(x,y,z);
  const v=new T.Vector3();
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m);batch.p.push(v.x,v.y,v.z);
   batch.n.push(n.getX(i),n.getY(i),n.getZ(i));batch.uv.push(uv.getX(i),uv.getY(i));
  }
  for(let i=0;i<geo.index.count;i++)batch.f.push(k+geo.index.getX(i));geo.dispose();
 }
 // Backing begins 4 mm into the interior face. All ceramic is mechanically
 // seated against the same backing; retain the physically dark milled gaps.
 solid(backing,0,1.535,face+.012,half*2,2.17,.032);
 const pitch=(half*2-.182)/40;
 for(let i=0;i<40;i++){
  const x=(i-19.5)*pitch, mat=field[(i%11===2||i%11===7)?1:0];
  // Relief web and shallow rib are continuous and do not use a drawn stripe.
  solid(mat,x,1.535,face+.039,pitch-.014,2.06,.025);
  solid(mat,x,1.535,face+.059,.035,2.06,.022);
 }
 // Continuous sill/head trim and two actual end returns enclose the field.
 for(const y of [.476,2.594])solid(rails,0,y,face+.035,half*2,.056,.078);
 for(const x of [-half+.034,half-.034])solid(rails,x,1.535,face+.035,.068,2.07,.078);
 for(const [material,b] of bins){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setIndex(b.f);
  geo.computeBoundingSphere();
  const draw=new T.Mesh(geo,material);draw.name='rear relief – opaque merged finish';draw.receiveShadow=true;root.add(draw);
 }
 return {root,wallFace:face,projection:.074};
}
g.SciencePhysicsRearFinish=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
